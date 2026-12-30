// Installed on the Mac separately. No code, configuration or commands
// supplied by a workflow are evaluated on the host.
import { owner, repoId, sha, validId, workflow } from './receipt.mjs';
import { confirmedMissingMacs, retryOffer } from '../retry-native.mjs';

const authors = [owner, 341616691];
const dependabot = 49699333;
const dependencyBranch = branch => typeof branch === 'string' && branch.startsWith('dependabot/');
const officialUpdate = p => p.user?.id === dependabot && p.user.login === 'dependabot[bot]' &&
  p.user.type === 'Bot' && dependencyBranch(p.head?.ref);
const guard = 6298472;
const period = 72 * 3600000;
const queue = /^gh-readonly-queue\/main\/pr-([1-9]\d*)-([a-f0-9]{40})$/;
export function protectedTrunk(trunk, rules) {
  const checks = rules.filter(r => r.type === 'required_status_checks')
    .flatMap(r => r.parameters.required_status_checks);
  return trunk.protected === true && trunk.name === 'main' && sha(trunk.commit?.sha) &&
    rules.some(r => r.type === 'pull_request') &&
    checks.some(c => c.context === 'ci-ok' && c.integration_id === 15368) &&
    checks.some(c => c.context === 'Snacklist release authorization' && c.integration_id === guard);
}
// Bot identity is only an eligibility filter. An independent, current
// owner decision for the same revision is still mandatory on every path.
const supportedPull = p => (authors.includes(p.user?.id) || officialUpdate(p)) && p.head?.repo?.id === repoId &&
  p.base?.repo?.id === repoId && p.base.ref === 'main' && sha(p.head.sha) &&
  p.draft === false && !p.stack && p.commits === 1 &&
  Array.isArray(p.labels) && !p.labels.some(l => l.name === 'do-not-merge');

export function eligible(run) {
  const retry = run.run_attempt === 2 && run.event === 'pull_request' &&
    (run.triggering_actor?.id === owner || run.triggering_actor?.id === 41898282);
  if (!validId(run.id) || !(run.run_attempt === 1 || retry) || run.status !== 'in_progress' ||
      run.workflow_id !== workflow || run.path !== '.github/workflows/ci.yml' ||
      run.repository?.id !== repoId || run.head_repository?.id !== repoId || !sha(run.head_sha)) return false;
  if (run.event === 'pull_request') {
    const pr = run.pull_requests?.[0];
    return run.pull_requests?.length === 1 && validId(pr?.number) &&
      pr.head?.sha === run.head_sha && pr.head.ref === run.head_branch && pr.base?.ref === 'main';
  }
  if (run.event === 'merge_group') return queue.test(run.head_branch);
  return run.head_branch === 'main' && (['push', 'schedule'].includes(run.event) ||
    run.event === 'workflow_dispatch' && run.actor?.id === owner);
}

export function offered(run, page) {
  if (!eligible(run) || !Array.isArray(page.jobs) || page.total_count !== page.jobs.length) return;
  const jobs = page.jobs.filter(j => j.name === 'mac');
  const broker = jobs[0];
  if (jobs.length !== 1 || broker.run_id !== run.id || broker.run_attempt !== run.run_attempt ||
      broker.head_sha !== run.head_sha || broker.status !== 'in_progress' ||
      broker.labels?.length !== 1 || broker.labels[0] !== 'ubuntu-24.04') return;
  const offers = broker.steps?.filter(s => s.status === 'in_progress' && s.name.startsWith('Offer native CI '));
  const tip = offers?.[0]?.name.slice('Offer native CI '.length);
  if (offers?.length === 1 && sha(tip)) return { id: run.id, attempt: run.run_attempt, sha: tip, event: run.event };
}

function approved(row, time) {
  return row.approvedBy === owner && validId(row.approvedAt) && row.approvedAt <= time &&
    time < row.approvedAt + period;
}

// Guard retains an unchanged patch's merge approval across rebases. For
// local execution, match the actual pending -> approved transition in
// Guard's private history. Cache immutable evidence only. Live holds,
// current heads, membership and the latest Guard row are always rechecked.
export function decisionVerifier(history, snapshot) {
  const found = new Set();
  return async (row, base) => {
    if (!sha(row.head) || !sha(base) || !/^[a-f0-9]{64}$/.test(row.identity) ||
        !validId(row.number) || !validId(row.approvedAt) || row.approvedBy !== owner) return false;
    const key = [row.number, row.identity, row.head, base, row.approvedAt].join('/');
    if (found.has(key)) return true;
    const matches = r => r?.number === row.number && r.identity === row.identity && r.head === row.head &&
      r.base === base && r.open === true && r.hold === false && !r.layer && r.commits === 1;
    for (const change of await history(row.approvedAt)) {
      if (change.author?.id !== 371076044 || change.commit?.verification?.verified !== true ||
          !sha(change.sha) || change.parents?.length !== 1 || !sha(change.parents[0].sha)) continue;
      const after = (await snapshot(change.sha)).requests[row.number];
      if (!matches(after) || after.status !== 'approved' || after.approvedBy !== owner ||
          after.approvedAt !== row.approvedAt) continue;
      const before = (await snapshot(change.parents[0].sha)).requests[row.number];
      if (!matches(before) || before.status !== 'pending') continue;
      found.add(key);
      return true;
    }
    return false;
  };
}

// For main, require the exact merged receipt as well as today's protected
// tip. There is no "any commit reachable from main" authorization.
export async function merged(main, state, read, tip) {
  const rows = Object.values(state.requests).filter(r => r.merged === main);
  const row = rows[0];
  if (rows.length !== 1 || !validId(row.number) || !sha(row.head) || row.status !== 'closed' ||
      row.previous !== 'approved' || !approved(row, row.mergedAt + 999)) return;
  const pr = await read('/pulls/' + row.number);
  if (!supportedPull(pr) || pr.number !== row.number || pr.state !== 'closed' || pr.merged !== true ||
      pr.merge_commit_sha !== main || pr.head.sha !== row.head ||
      Date.parse(pr.merged_at) !== row.mergedAt) return;
  // Closing a PR can change its base. Never run a combined queue tree or
  // new conflict resolution just because one PR has a merged receipt.
  const landed = tip ?? await read('/git/commits/' + main);
  const reviewed = await read('/git/commits/' + row.head);
  if (landed.sha !== main || reviewed.sha !== row.head || !sha(landed.tree?.sha) ||
      landed.tree.sha !== reviewed.tree?.sha || landed.parents?.length !== 1 ||
      reviewed.parents?.length !== 1 || !sha(landed.parents[0].sha) ||
      landed.parents[0].sha !== reviewed.parents[0].sha) return;
  if (await state.verify(row, reviewed.parents[0].sha)) return row.number;
}

async function open(run, tip, main, state, read, now) {
  const group = run.event === 'merge_group' ? queue.exec(run.head_branch) : null;
  const number = group ? Number(group[1]) : run.pull_requests[0].number;
  const row = state.requests[number];
  if (!validId(number) || row?.number !== number || row.status !== 'approved' || !approved(row, now) ||
      row.open !== true || row.hold !== false || row.layer || row.base !== main || !sha(row.head) ||
      row.commits !== 1 || !(authors.includes(row.author) || row.author === dependabot)) return;
  if (group ? group[2] !== main || tip.sha !== run.head_sha :
    run.head_sha !== row.head || run.head_branch !== row.branch || run.pull_requests[0].base.sha !== main) return;
  const pr = await read('/pulls/' + number);
  if (!supportedPull(pr) || !group && run.actor?.id === dependabot && !officialUpdate(pr) ||
      pr.state !== 'open' || pr.number !== number || pr.head.sha !== row.head ||
      pr.head.ref !== row.branch || pr.user.id !== row.author || pr.base.sha !== main) return;
  // Only an up-to-date single-layer tree can be sent to this machine.
  // Neither a synthetic ref nor an approved upper layer authorizes more code.
  const revision = await read('/git/commits/' + row.head);
  if (revision.sha !== row.head || revision.parents?.length !== 1 || revision.parents[0].sha !== main ||
      revision.tree?.sha !== tip.tree.sha || tip.parents?.[0]?.sha !== main) return;
  if (group) {
    if (tip.parents.length !== 1) return;
    const ref = await read('/git/ref/heads/' + run.head_branch);
    if (ref.ref !== 'refs/heads/' + run.head_branch || ref.object?.sha !== tip.sha) return;
    const checks = await read('/commits/' + tip.sha +
      '/check-runs?check_name=Snacklist%20release%20authorization&filter=all&per_page=2');
    const check = checks.check_runs?.[0];
    if (checks.total_count !== 1 || checks.check_runs?.length !== 1 || check.app?.id !== guard ||
        check.name !== 'Snacklist release authorization' || check.head_sha !== tip.sha ||
        check.status !== 'completed' || check.conclusion !== 'success') return;
  } else if (pr.merge_commit_sha !== tip.sha || tip.parents.length !== 2 ||
      tip.parents[1].sha !== row.head) return;
  if (await state.verify(row, main)) return number;
}

// The offered SHA is the Actions checkout, not necessarily the PR head.
// Verify the branch independently, then bind both merge parents to trusted history.
async function openPull(run, tip, main, read) {
  const number = run.pull_requests[0].number;
  const pr = await read('/pulls/' + number);
  const trusted = pr.user?.id === owner && pr.user.login === 'peter-trost' ||
    pr.user?.id === 341616691 && pr.user.login === 'petertrost-bot';
  if (!trusted || pr.number !== number || pr.state !== 'open' || pr.draft !== false || pr.stack ||
      pr.base?.repo?.id !== repoId || pr.base.ref !== 'main' || pr.head?.repo?.id !== repoId ||
      !sha(pr.head.sha) || typeof pr.head.ref !== 'string' || !pr.head.ref ||
      pr.head.sha !== run.head_sha || pr.head.ref !== run.head_branch ||
      !Array.isArray(pr.labels) || pr.labels.some(l => l.name === 'do-not-merge')) return;
  const branch = pr.head.ref.split('/').map(encodeURIComponent).join('/');
  const ref = await read('/git/ref/heads/' + branch);
  if (!ref || ref.ref !== 'refs/heads/' + pr.head.ref || ref.object?.sha !== pr.head.sha ||
      ref.object?.type !== 'commit') return;
  if (tip.sha === pr.head.sha) return number;
  if (tip.parents?.length !== 2 ||
      tip.parents[1]?.sha !== pr.head.sha || !sha(tip.parents[0]?.sha)) return;
  const base = tip.parents[0].sha;
  if (base !== main) {
    const comparison = await read('/compare/' + base + '...' + main);
    if (!comparison || comparison.status !== 'ahead' && comparison.status !== 'identical') return;
  }
  return number;
}

async function authorizeRun(id, read, readGuard, now) {
  if (!validId(id)) return;
  const path = '/actions/runs/' + id;
  const run = await read(path);
  if (run.id !== id || !eligible(run)) return;
  const jobs = attempt => read(path + '/attempts/' + attempt + '/jobs?per_page=100');
  const job = offered(run, await jobs(run.run_attempt));
  if (!job) return;
  if (job.attempt === 2) {
    const first = { ...run, 'run_attempt': 1 };
    const page = await jobs(1);
    const missing = await confirmedMissingMacs(first, page, read);
    if (!retryOffer(first, page, missing, job.sha)) return;
  }
  const [trunk, rules] = await Promise.all([read('/branches/main'), read('/rules/branches/main?per_page=100')]);
  const main = trunk.commit?.sha;
  if (!protectedTrunk(trunk, rules)) return;
  const review = ['pull_request', 'merge_group'].includes(job.event);
  if (!review && (job.sha !== main || run.head_sha !== main)) return;
  const tip = await read('/git/commits/' + job.sha);
  if (tip.sha !== job.sha || !sha(tip.tree?.sha)) return;
  const number = job.event === 'pull_request' ? await openPull(run, tip, main, read) :
    await (async () => {
      const state = await readGuard();
      return review ? open(run, tip, main, state, read, now) : merged(main, state, read, tip);
    })();
  if (number) return { ...job, number, tree: tip.tree.sha };
}

export async function authorize(id, read, readGuard, now = Date.now()) {
  const missing = Symbol('missing GitHub object');
  const readLive = async path => {
    try {
      return await read(path);
    } catch (error) {
      // gh api reports HTTP errors on stderr. A missing object is a denial;
      // connectivity, rate limits and server errors are not decisions.
      if (error?.status === 404 || /^gh: .*\(HTTP 404\)\s*$/m.test(error?.stderr ?? '')) throw missing;
      throw error;
    }
  };
  try {
    return await authorizeRun(id, readLive, readGuard, now);
  } catch (error) {
    if (error === missing) return;
    throw error;
  }
}
