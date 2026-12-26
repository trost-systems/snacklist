// Only skip duplicate jobs on a first, single-PR queue run. CI runs
// independently of Release Guard, which still checks every group member.
import { execFileSync } from 'node:child_process';
import process from 'node:process';
import { pathToFileURL } from 'node:url';

const repo = 'trost-systems/snacklist';
const repositoryId = 1429864759;
const workflow = 393139098;
const runs = '/actions/workflows/' + workflow + '/runs?event=';
const sha = value => typeof value === 'string' && /^[a-f0-9]{40}$/.test(value);
const id = value => Number.isSafeInteger(value) && value > 0;
const complete = (page, rows) => Array.isArray(rows) && rows.length > 0 && rows.length === page.total_count;

function source(run, event, head, branch) {
  return id(run.id) && run.run_attempt === 1 && run.event === event && run.workflow_id === workflow &&
    run.repository?.id === repositoryId && run.head_repository?.id === repositoryId &&
    run.path === '.github/workflows/ci.yml' && run.head_sha === head && run.head_branch === branch;
}

// Require the successful jobs for the *current* selection, including all
// matrix members. A green rollup alone cannot prove that a runner started.
function required(selection) {
  const keys = ['heavy', 'stack', 'app', 'native', 'fastlane', 'emails', 'db'];
  const lines = selection.trim().split('\n');
  const selected = key => lines.includes(key + '=true');
  if (lines.length !== keys.length || !keys.every(key => selected(key) || lines.includes(key + '=false'))) return;
  const names = ['changes', 'lint', 'site', 'ci-ok'];
  if (selected('heavy')) names.push('deno');
  if (selected('stack')) names.push(...[1, 2, 3, 4].map(n => 'e2e (' + n + ')'));
  if (selected('app')) {
    const parts = selected('stack') || selected('native') ? ['full'] : ['checks', 'tests-1', 'tests-2', 'tests-3'];
    names.push('web-prod', ...parts.map(part => 'flutter (' + part + ')'));
  }
  if (selected('native')) names.push('android', 'ios', 'ios-storekit');
  return names.concat(['fastlane', 'emails', 'db'].filter(selected));
}

export async function queueReuse(env, checkout, selection, read, now = Date.now()) {
  const { GITHUB_SHA: tip, GROUP_BASE: base, GITHUB_REF: ref } = env;
  const match = /^refs\/heads\/(gh-readonly-queue\/main\/pr-([1-9]\d*)-([a-f0-9]{40}))$/.exec(ref);
  if (!match || match[3] !== base || !sha(tip) || env.GITHUB_EVENT_NAME !== 'merge_group' ||
      env.GITHUB_REPOSITORY !== repo || env.GITHUB_REPOSITORY_ID !== String(repositoryId) ||
      env.GITHUB_RUN_ATTEMPT !== '1') return;
  const [, branch, number] = match;
  const [commit, parent, tree, extra] = checkout.split(' ');
  if (commit !== tip || parent !== base || !sha(tree) || extra !== undefined) return;
  const expected = required(selection);
  if (!expected || expected.length === 4) return;
  const pr = await read('/pulls/' + number);
  const head = pr.head?.sha;
  if (pr.number !== Number(number) || pr.state !== 'open' || pr.draft !== false || pr.stack ||
      pr.commits !== 1 || pr.base?.repo?.id !== repositoryId || pr.base.ref !== 'main' ||
      pr.base.sha !== base || pr.head?.repo?.id !== repositoryId || !sha(head) || !pr.head.ref ||
      !Array.isArray(pr.labels) || pr.labels.some(label => label.name === 'do-not-merge')) return;
  const revision = await read('/git/commits/' + head);
  if (revision.sha !== head || revision.tree?.sha !== tree ||
      revision.parents?.length !== 1 || revision.parents[0].sha !== base) return;

  // The same queue ref is used again after a failure or removal. Never
  // mask that result with a prior successful PR run.
  const groups = await read(runs + 'merge_group&branch=' + encodeURIComponent(branch) + '&per_page=2');
  const group = groups.workflow_runs?.[0];
  if (groups.total_count !== 1 || groups.workflow_runs?.length !== 1 ||
      !source(group, 'merge_group', tip, branch) || String(group.id) !== env.GITHUB_RUN_ID) return;
  const page = await read(runs + 'pull_request&head_sha=' + head + '&per_page=100');
  const list = page.workflow_runs;
  if (!complete(page, list) || !list.every(r => id(r.run_number)) ||
      new Set(list.map(r => r.run_number)).size !== list.length) return;
  const run = list.reduce((a, b) => a.run_number > b.run_number ? a : b);
  const age = now - Date.parse(run.created_at);
  if (!source(run, 'pull_request', head, pr.head.ref) || run.status !== 'completed' ||
      run.conclusion !== 'success' || !(age >= 0 && age < 86400000)) return;
  const result = await read('/actions/runs/' + run.id + '/attempts/1/jobs?per_page=100');
  const jobs = result.jobs;
  if (!complete(result, jobs) || !jobs.every(j => j.run_id === run.id && j.run_attempt === 1 &&
      j.head_sha === head && j.status === 'completed' && ['success', 'skipped'].includes(j.conclusion))) return;
  if (!expected.every(name => jobs.filter(j => j.name === name).length === 1 &&
      jobs.some(j => j.name === name && j.conclusion === 'success'))) return;
  const marker = ['PR range', number, base, head, tree].join(' ');
  if (!jobs.find(j => j.name === 'changes').steps?.some(s => s.name === marker && s.conclusion === 'success')) return;
  return run.id;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  // Every error (including timeout, stale evidence or missing token) takes
  // the normal group path. Never expose an API response in the workflow log.
  process.exitCode = 1;
  try {
    const signal = AbortSignal.timeout(15000);
    const read = async path => {
      const response = await fetch('https://api.github.com/repos/' + repo + path, {
        signal, redirect: 'error', headers: { authorization: 'Bearer ' + process.env.GH_TOKEN },
      });
      if (!response.ok) throw new Error('GitHub read failed');
      return response.json();
    };
    const checkout = execFileSync('git', ['show', '-s', '--format=%H %P %T', 'HEAD'], { encoding: 'utf8' }).trim();
    const selection = execFileSync('scripts/ci-changes.sh', [process.env.GROUP_BASE, 'HEAD'], { encoding: 'utf8' });
    const run = await queueReuse(process.env, checkout, selection, read);
    if (run) {
      console.log('queue-reuse: identical range covered by PR run ' + run);
      process.exitCode = 0;
    } else console.log('queue-reuse: running normal group checks');
  } catch {
    console.log('queue-reuse: evidence unavailable, running normal group checks');
  }
}
