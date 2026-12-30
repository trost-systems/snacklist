// Verify the work done on the way into the queue or on a queue batch
// landing on main. Release Guard still authorizes each member independently.
import { execFileSync } from 'node:child_process';
import process from 'node:process';
import { pathToFileURL } from 'node:url';
import { confirmedMissingMacs } from './retry-native.mjs';

const repo = 'trost-systems/snacklist';
const repositoryId = 1429864759;
const workflow = 393139098;
const guard = 6298472;
const basic = ['changes', 'lint', 'site', 'ci-ok'];
const iosJobs = ['ios', 'ios-storekit'];
const runs = '/actions/workflows/' + workflow + '/runs?event=';
const sha = value => typeof value === 'string' && /^[a-f0-9]{40}$/.test(value);
const id = value => Number.isSafeInteger(value) && value > 0;
const complete = (page, rows) => Array.isArray(rows) && rows.length > 0 && rows.length === page.total_count;

function source(run, event, head, branch, attempt = 1) {
  return id(run.id) && run.run_attempt === attempt && run.event === event && run.workflow_id === workflow &&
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
  const names = [...basic];
  if (selected('heavy')) names.push('deno');
  if (selected('stack')) names.push(...[1, 2, 3, 4].map(n => 'e2e (' + n + ')'));
  if (selected('app')) {
    const parts = selected('stack') || selected('native') ? ['full'] : ['checks', 'tests-1', 'tests-2', 'tests-3'];
    names.push('web-prod', ...parts.map(part => 'flutter (' + part + ')'));
  }
  if (selected('native')) names.push('android', ...iosJobs);
  return names.concat(['fastlane', 'emails', 'db'].filter(selected));
}

function covered(page, run, expected) {
  const jobs = page.jobs;
  return complete(page, jobs) && jobs.every(j => j.run_id === run.id && j.run_attempt === run.run_attempt &&
    j.head_sha === run.head_sha && j.status === 'completed' && ['success', 'skipped'].includes(j.conclusion)) &&
    new Set(jobs.map(j => j.name)).size === jobs.length &&
    expected.every(name => jobs.some(j => j.name === name && j.conclusion === 'success'));
}

// GitHub can advance main several squash commits in a single push. The
// last queue run selected gates against its immediate parent, so compare
// its actual jobs with the selection for the entire before..HEAD range.
export async function batchReuse(env, history, selection, read, now = Date.now()) {
  const { BEFORE: before, GITHUB_SHA: tip } = env;
  if (env.GITHUB_EVENT_NAME !== 'push' || env.GITHUB_REF !== 'refs/heads/main' ||
      env.GITHUB_REF_PROTECTED !== 'true' || env.GITHUB_RUN_ATTEMPT !== '1' ||
      env.GITHUB_REPOSITORY !== repo || env.GITHUB_REPOSITORY_ID !== String(repositoryId) ||
      !sha(before) || before === '0'.repeat(40) || !sha(tip) || tip === before) return;
  const expected = required(selection);
  const rows = history.trim().split('\n').map(line => line.split(' '));
  if (!expected || rows.length < 2 || rows.length > 5 || rows[0][0] !== tip ||
      rows.some(([commit, parent, extra], i) => !sha(commit) || extra !== undefined ||
        parent !== (rows[i + 1]?.[0] ?? before)) ||
      new Set([...rows.map(row => row[0]), before]).size !== rows.length + 1) return;

  const verified = [];
  const members = new Set();
  for (const [i, [commit, parent]] of rows.entries()) {
    const groups = await read(runs + 'merge_group&head_sha=' + commit + '&per_page=2');
    const group = groups.workflow_runs?.[0];
    const branch = /^gh-readonly-queue\/main\/pr-([1-9]\d*)-([a-f0-9]{40})$/.exec(group?.head_branch);
    if (!branch || branch[2] !== parent || members.has(branch[1]) || groups.total_count !== 1 ||
        groups.workflow_runs.length !== 1 || !source(group, 'merge_group', commit, branch[0]) ||
        group.status !== 'completed' || group.conclusion !== 'success') return;
    const age = now - Date.parse(group.created_at);
    if (!(age >= 0 && age < 86400000)) return;
    const [jobs, checks] = await Promise.all([
      read('/actions/runs/' + group.id + '/attempts/1/jobs?per_page=100'),
      read('/commits/' + commit + '/check-runs?check_name=Snacklist%20release%20authorization&filter=all&per_page=2'),
    ]);
    const auth = checks.check_runs?.[0];
    if (!covered(jobs, group, i === 0 ? expected : basic) ||
        checks.total_count !== 1 || checks.check_runs?.length !== 1 || auth?.app?.id !== guard ||
        auth.name !== 'Snacklist release authorization' || auth.head_sha !== commit ||
        auth.status !== 'completed' || auth.conclusion !== 'success') return;
    members.add(branch[1]);
    verified.push(group.id);
  }
  return verified;
}

function hasRange(jobs, marker) {
  return jobs.find(j => j.name === 'changes')?.steps?.some(s => s.name === marker && s.conclusion === 'success');
}

function tested(job) {
  return id(job?.runner_id) && job.steps?.some(step =>
    step.name === 'Run scripts/gates/' + job.name + '.sh' && step.conclusion === 'success');
}

// A partial run must point back to the original Android pass and account
// for every Mac still outstanding. Never infer a pass from a skipped job.
async function outstanding(run, page, expected, androidFrom, pending, read) {
  const missing = await confirmedMissingMacs(run, page, read);
  if (!missing.length) return;
  const job = name => page.jobs.find(j => j.name === name);
  if (job('mac')?.conclusion !== 'success') return;
  const rollup = job('ci-ok');
  if (rollup?.conclusion !== 'failure' ||
      !rollup.steps?.some(s => s.name === 'Run exit 1' && s.conclusion === 'failure')) return;

  const android = job('android');
  const partial = android.steps?.some(s =>
    s.name === 'Reuse Android from queue run ' + androidFrom && s.conclusion === 'success');
  if (partial) {
    if (run.id === androidFrom || !id(android.runner_id) || tested(android)) return;
  } else if (!tested(android)) return;

  for (const name of expected) {
    if (name === 'ci-ok' || iosJobs.includes(name)) continue;
    // GitHub skips a matrix before expanding it into individual jobs.
    if (partial && !basic.includes(name) && name !== 'android') {
      if (job(name.split(' ')[0])?.conclusion !== 'skipped') return;
    } else if (job(name)?.conclusion !== 'success') return;
  }
  for (const name of iosJobs) {
    const gate = job(name);
    if (!gate) return;
    if (partial && !pending.includes(name)) {
      if (gate.conclusion !== 'skipped') return;
    } else if (!missing.includes(gate.id) && (gate.conclusion !== 'success' || !tested(gate))) return;
  }
  return iosJobs.filter(name => missing.includes(job(name).id));
}

async function requeued(groups, path, expected, base, tree, read, now) {
  const list = groups.workflow_runs;
  const [current, ...earlier] = list;
  if (!expected.includes('ios') || current.status !== 'in_progress' || current.conclusion !== null ||
      new Set(list.map(r => r.id)).size !== list.length || new Set(list.map(r => r.head_sha)).size !== list.length) return;
  for (const [i, run] of list.entries()) {
    const age = now - Date.parse(run.created_at);
    if (!id(run.run_number) || !sha(run.head_sha) || !(age >= 0 && age < 86400000) ||
        !source(run, 'merge_group', run.head_sha, current.head_branch)) return;
    const newer = list[i - 1];
    if (newer && (run.status !== 'completed' || run.conclusion !== 'failure' ||
        run.run_number >= newer.run_number || Date.parse(run.created_at) > Date.parse(newer.created_at))) return;
  }

  // Replay the complete queue history from the first full selection.
  const androidFrom = earlier.at(-1).id;
  let pending = iosJobs;
  for (const run of earlier.reverse()) {
    const [commit, page] = await Promise.all([
      read('/git/commits/' + run.head_sha),
      read('/actions/runs/' + run.id + '/attempts/1/jobs?per_page=100'),
    ]);
    if (commit.sha !== run.head_sha || commit.parents?.length !== 1 ||
        commit.parents[0].sha !== base || commit.tree?.sha !== tree) return;
    pending = await outstanding(run, page, expected, androidFrom, pending, read);
    if (!pending?.length) return;
  }

  // A new group or another attempt must invalidate the entire snapshot.
  const latest = await read(path);
  if (!complete(latest, latest.workflow_runs) || latest.total_count !== groups.total_count ||
      !latest.workflow_runs.every((run, i) => {
        const prior = list[i];
        return source(run, 'merge_group', prior.head_sha, current.head_branch) &&
          run.id === prior.id && run.run_number === prior.run_number && run.created_at === prior.created_at &&
          run.status === prior.status && run.conclusion === prior.conclusion;
      })) return;
  return { androidFrom, reusedIos: iosJobs.find(name => !pending.includes(name)) ?? 'none' };
}

// Each previous attempt must independently account for the entire range.
// A test failure followed by a green retry still needs full queue CI.
async function onlyMissingMac(run, attempt, expected, marker, read) {
  const path = '/actions/runs/' + run.id + '/attempts/' + attempt;
  const [prior, page] = await Promise.all([read(path), read(path + '/jobs?per_page=100')]);
  if (!source(prior, 'pull_request', run.head_sha, run.head_branch, attempt) ||
      prior.id !== run.id || prior.run_number !== run.run_number ||
      prior.status !== 'completed' || prior.conclusion !== 'failure') return false;
  const missing = await confirmedMissingMacs(prior, page, read);
  if (!missing.length || !hasRange(page.jobs, marker)) return false;
  return expected.every(name => page.jobs.some(job => job.name === name &&
    (name === 'ci-ok' ? job.conclusion === 'failure' :
      job.conclusion === 'success' || missing.includes(job.id))));
}

async function newestPullRun(read, head) {
  const page = await read(runs + 'pull_request&head_sha=' + head + '&per_page=100');
  const list = page.workflow_runs;
  if (!complete(page, list) || !list.every(r => id(r.run_number)) ||
      new Set(list.map(r => r.run_number)).size !== list.length) return;
  return list.reduce((a, b) => a.run_number > b.run_number ? a : b);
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
  if (!expected || expected.length === basic.length) return;
  const pr = await read('/pulls/' + number);
  const head = pr.head?.sha;
  if (pr.number !== Number(number) || pr.state !== 'open' || pr.draft !== false || pr.stack ||
      pr.commits !== 1 || pr.base?.repo?.id !== repositoryId || pr.base.ref !== 'main' ||
      pr.base.sha !== base || pr.head?.repo?.id !== repositoryId || !sha(head) || !pr.head.ref ||
      !Array.isArray(pr.labels) || pr.labels.some(label => label.name === 'do-not-merge')) return;

  // The same queue ref is used again after a failure or removal. Never
  // mask that result with a prior successful PR run.
  const path = runs + 'merge_group&branch=' + encodeURIComponent(branch) + '&per_page=100';
  const groups = await read(path);
  const group = groups.workflow_runs?.[0];
  if (!complete(groups, groups.workflow_runs) ||
      !source(group, 'merge_group', tip, branch) || String(group.id) !== env.GITHUB_RUN_ID) return;
  if (groups.total_count > 1) return requeued(groups, path, expected, base, tree, read, now);
  const revision = await read('/git/commits/' + head);
  if (revision.sha !== head || revision.tree?.sha !== tree ||
      revision.parents?.length !== 1 || revision.parents[0].sha !== base) return;
  const run = await newestPullRun(read, head);
  if (!run) return;
  const attempt = run.run_attempt;
  const age = now - Date.parse(run.created_at);
  if (![1, 2, 3].includes(attempt) || (attempt > 1 && !expected.includes('ios')) ||
      !source(run, 'pull_request', head, pr.head.ref, attempt) || run.status !== 'completed' ||
      run.conclusion !== 'success' || !(age >= 0 && age < 86400000)) return;
  const result = await read('/actions/runs/' + run.id + '/attempts/' + attempt + '/jobs?per_page=100');
  const marker = ['PR range', number, base, head, tree].join(' ');
  if (!covered(result, run, expected) || !hasRange(result.jobs, marker)) return;
  if (attempt > 1) {
    // GitHub copies unaffected jobs into later attempts. Require the actual
    // native test steps on assigned runners in the successful job list.
    if (!iosJobs.every(name => tested(result.jobs.find(j => j.name === name)))) return;
    for (let i = 1; i < attempt; i++) {
      if (!await onlyMissingMac(run, i, expected, marker, read)) return;
    }
    // A rerun or a new workflow event may have superseded the evidence.
    const latest = await newestPullRun(read, head);
    if (latest?.id !== run.id || latest.run_number !== run.run_number ||
        !source(latest, 'pull_request', head, pr.head.ref, attempt) ||
        latest.status !== 'completed' || latest.conclusion !== 'success') return;
  }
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
    const options = { encoding: 'utf8', timeout: 30000 };
    if (process.argv[2] === '--main-batch') {
      const before = process.env.BEFORE;
      if (!sha(before)) throw new Error('Missing push base');
      // The selector deepens a shallow checkout at the immutable tip.
      const selection = execFileSync('scripts/ci-changes.sh', ['--main-push', before], options);
      const history = execFileSync('git', ['rev-list', '--parents', '-n', '6', before + '..HEAD'], options);
      const groupIds = await batchReuse(process.env, history, selection, read);
      if (groupIds) {
        console.log('queue-reuse: complete push covered by queue runs ' + groupIds.join(', '));
        process.exitCode = 0;
      } else console.log('queue-reuse: running normal push checks');
    } else {
      const checkout = execFileSync('git', ['show', '-s', '--format=%H %P %T', 'HEAD'], options).trim();
      const selection = execFileSync('scripts/ci-changes.sh', [process.env.GROUP_BASE, 'HEAD'], options);
      const run = await queueReuse(process.env, checkout, selection, read);
      if (id(run)) {
        console.error('queue-reuse: identical range covered by PR run ' + run);
        console.log('pr');
        process.exitCode = 0;
      } else if (run) {
        console.error('queue-reuse: verified queue history from run ' + run.androidFrom + ', reused iOS job: ' + run.reusedIos);
        console.log(run.androidFrom + ':' + run.reusedIos);
        process.exitCode = 0;
      } else console.error('queue-reuse: running normal group checks');
    }
  } catch {
    console.error('queue-reuse: evidence unavailable, running normal checks');
  }
}
