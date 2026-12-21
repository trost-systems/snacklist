// Native GitHub stack operations. Only REST decides whether a PR belongs
// to a stack. gh-stack owns local tracking and conflict resolution.
import process from 'node:process';
import { execFileSync } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { repoId, Refusal } from '../../ops/release-guard/lib/github.mjs';
import { sha, validNumber } from '../../ops/release-guard/lib/policy.mjs';
import { inspectPrefix, readLayout, requireStack } from '../../ops/release-guard/lib/stack.mjs';
import { confirmedPrefix, mergeOptions, mergeResult, receipts, reservation,
  stackPath } from '../../ops/release-guard/lib/stack-merge.mjs';

const exec = (command, args, input) => execFileSync(command, args, {
  encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'pipe'], maxBuffer: 24000000,
}).trim();
const git = (...args) => exec('git', args);
function api(path, body) {
  const version = path.includes('merge-async') || path.startsWith('/stacks/') ? '2026-03-10' : '2022-11-28';
  const args = ['api', '-H', 'X-GitHub-Api-Version: ' + version, 'repos/{owner}/{repo}' + (path === '/' ? '' : path)];
  if (body) args.push('--method', 'PUT', '--input', '-');
  try {
    return JSON.parse(exec('gh', args, body && JSON.stringify(body)));
  } catch (error) {
    // A competing guard request can return HTTP 409 with its UUID.
    if (body && error.stdout && error.stderr?.includes('409')) {
      const current = JSON.parse(error.stdout);
      if (current.status === 'pending') return current;
    }
    throw new Error('GitHub request failed for ' + path + '. Check access and the current revision.');
  }
}

export async function describe(number, read = api) {
  requireStack(validNumber(number), 'Expected a PR number');
  const p = await read('/pulls/' + number);
  requireStack(p.number === number && p.base?.repo?.id === repoId && p.state === 'open', 'Unexpected repository or PR');
  if (p.stack === undefined || p.stack === null) {
    requireStack(p.base.ref === 'main', 'A dependent PR must belong to a native GitHub stack on main');
    return { kind: 'ordinary' };
  }
  const active = await readLayout(read, p);
  return {
    kind: 'stack', number, stack: p.stack.number, branch: p.head.ref, head: p.head.sha,
    parent: p.base.ref, base: p.base.sha, trunk: p.stack.base.sha,
    layers: active.map(({ row }) => ({
      number: row.number, branch: row.head.ref, head: row.head.sha, parent: row.base.sha,
    })),
  };
}

function checkTracking(plan) {
  const local = JSON.parse(exec('gh', ['stack', 'view', '--json']));
  const active = local.branches.filter(b => !b.isMerged);
  requireStack(local.trunk === 'main' && local.currentBranch === plan.branch &&
    active.length === plan.layers.length && active.every((b, i) => !b.isQueued &&
      b.name === plan.layers[i].branch && b.pr?.number === plan.layers[i].number),
  'Local stack differs from GitHub. Use gh stack checkout and scripts/stack-pr.sh rebase');
}
const tip = branch => git('rev-parse', '--verify', 'refs/heads/' + branch);
function verifySync() {
  // gh stack sync can return success after warning that an atomic push
  // failed. Compare the active tips directly, including any newly added PR.
  const local = JSON.parse(exec('gh', ['stack', 'view', '--json']));
  const active = local.branches.filter(b => !b.isMerged);
  requireStack(local.trunk === 'main' && active.every(b => !b.isQueued &&
    b.name !== 'release' && b.name !== 'main'), 'Unexpected stack after sync');
  if (!active.length) return;
  const refs = ['main', ...active.map(b => b.name)].map(b => 'refs/heads/' + b);
  const tips = new Map(git('ls-remote', '--heads', 'origin', ...refs).split('\n').map(line => {
    const [oid, ref] = line.split('\t');
    return [ref, oid];
  }));
  let base = tips.get('refs/heads/main');
  requireStack(sha(base), 'Cannot verify the remote trunk');
  for (const { name } of active) {
    const head = tip(name);
    requireStack(head === tips.get('refs/heads/' + name), 'Unpublished stack branch: ' + name);
    requireStack(head !== base && git('merge-base', base, head) === base,
      'Stack parent moved. Review the remaining diffs and rebase again');
    base = head;
  }
}
function patch(parent, head) {
  // Keep exact bytes, including whitespace-only edits and binary patches.
  // Drop only the line offsets and unrelated surrounding context.
  const diff = execFileSync('git', ['diff', '--binary', '--no-ext-diff', '--no-textconv',
    '--no-renames', '--unified=0', parent, head], { maxBuffer: 24000000 });
  const id = exec('git', ['patch-id', '--verbatim'], diff);
  requireStack(id, 'Empty child diff. Inspect the restack before pushing');
  return id;
}
async function push(number, expected) {
  const plan = await describe(number);
  requireStack(plan.kind === 'stack' && JSON.stringify(plan) === expected, 'Stack changed before push');
  checkTracking(plan);
  const position = plan.layers.findIndex(r => r.number === number);
  requireStack(position >= 0 && git('symbolic-ref', '--short', 'HEAD') === plan.branch,
    'Wrong local stack branch');
  for (const r of plan.layers) {
    requireStack(r.number === number || tip(r.branch) === r.head,
      'Another layer has local changes. Sync it independently first');
  }
  if (position + 1 < plan.layers.length) {
    // The extension remembers the old fork points, even when the lower
    // commit was amended. Never guess a boundary with merge-base after that.
    // Merged entries keep their slots. --no-trunk alone would start at
    // slot two and can replay the selected layer onto a stale local main.
    const child = plan.layers[position + 1].branch;
    execFileSync('gh', ['stack', 'rebase', '--no-trunk', '--upstack', '--', child], { stdio: 'inherit' });
    checkTracking(plan);
  }
  const leases = [];
  const refs = [];
  let parent = plan.base;
  for (const r of plan.layers.slice(position)) {
    const head = tip(r.branch);
    requireStack(sha(head) && git('merge-base', parent, head) === parent && parent !== head,
      'Stack rebase did not preserve the parent');
    if (r.number !== number) {
      requireStack(!git('rev-list', '--min-parents=2', parent + '..' + head) &&
        patch(r.parent, r.head) === patch(parent, head), 'Child diff changed. Inspect the restack before pushing');
    } else {
      requireStack(git('rev-list', '-1', '--parents', head) === head + ' ' + parent,
        'The selected layer must have exactly one commit');
    }
    const ref = 'refs/heads/' + r.branch;
    leases.push('--force-with-lease=' + ref + ':' + r.head);
    refs.push(head + ':' + ref);
    parent = head;
  }
  requireStack(JSON.stringify(await describe(number)) === expected, 'Remote stack moved while rebasing');
  execFileSync('git', ['push', '--atomic', ...leases, 'origin', ...refs], { stdio: 'inherit' });
}

export async function land(plan, dry, minutes, read = api, write = api) {
  const deadline = Date.now() + minutes * 60000;
  const n = plan.number;
  const initial = await inspectPrefix(read, await read('/pulls/' + n));
  requireStack(initial.at(-1).head === plan.head && JSON.stringify(await describe(n, read)) === JSON.stringify(plan),
    'Stack changed since it was selected');
  requireStack(initial.every(r => r.open && !r.hold), 'A lower or selected PR is a draft or on hold');
  for (;;) {
    try {
      await confirmedPrefix(read, initial);
      break;
    } catch (error) {
      if (!(error instanceof Refusal) || !/^Missing (?:trusted ci-ok|release authorization)/.test(error.message) ||
          Date.now() >= deadline) throw error;
      await delay(15000);
    }
  }
  if (dry) return 'Verified native stack prefix ' + initial.map(r => '#' + r.number).join(', ');
  const job = reservation(initial);
  const path = stackPath(n);
  const result = await write(path, mergeOptions(job.head));
  Object.assign(job, mergeResult(result, job.head));
  // Even without --wait for CI, give a submitted merge time to finish.
  // Follow the single request by UUID, never keep submitting it.
  const until = minutes ? deadline : Date.now() + 30000;
  while (job.phase === 'pending' && Date.now() < until) {
    Object.assign(job, mergeResult(await read(path + '/' + job.uuid), job.head, job.uuid));
    if (job.phase === 'pending') await delay(3000);
  }
  if (job.phase === 'failed') throw new Error('GitHub declined the stack merge. Review holds, rules and CI before retrying');
  if (job.phase === 'pending') throw new Error('Merge pending at ' + path + '/' + job.uuid + '. Check the result before retrying');
  const landed = await receipts(read, job);
  requireStack(landed, 'Queued or awaiting merge receipts. Do not retry the merge');
  return 'Verified landed stack commits ' + landed.join(' ');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [mode, input, plan, dry, minutes] = process.argv.slice(2);
  try {
    if (mode === 'describe') console.log(JSON.stringify(await describe(Number(input))));
    else if (mode === 'verify-sync') verifySync();
    else if (mode === 'push') await push(Number(input), plan);
    else if (mode === 'land') {
      const before = JSON.parse(plan);
      requireStack(before.kind === 'stack' && before.number === Number(input), 'Unexpected merge target');
      console.log(await land(before, dry === '1', Number(minutes)));
    } else throw new Error('Expected describe, verify-sync, push or land');
  } catch (error) {
    console.error('stack: ' + error.message);
    process.exitCode = 1;
  }
}
