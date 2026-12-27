import { strict as assert } from 'node:assert';
import test from 'node:test';
import { batchReuse, queueReuse } from './queue-reuse.mjs';

const base = '1'.repeat(40);
const head = '2'.repeat(40);
const tip = '3'.repeat(40);
const tree = '4'.repeat(40);
const branch = 'gh-readonly-queue/main/pr-950-' + base;
const now = Date.parse('2026-12-26T20:20:00Z');
const all = 'heavy=true\nstack=true\napp=true\nnative=true\nfastlane=true\nemails=true\ndb=true\n';
const names = ['changes', 'lint', 'site', 'ci-ok', 'ios', 'ios-storekit', 'android', 'flutter (full)',
  'web-prod', 'db', 'deno', 'e2e (1)', 'e2e (2)', 'e2e (3)', 'e2e (4)', 'fastlane', 'emails'];

function fixture() {
  const repo = { id: 1429864759 };
  const env = {
    GITHUB_EVENT_NAME: 'merge_group', GITHUB_REF: 'refs/heads/' + branch, GITHUB_RUN_ID: '101',
    GITHUB_REPOSITORY: 'trost-systems/snacklist', GITHUB_REPOSITORY_ID: String(repo.id),
    GITHUB_SHA: tip, GROUP_BASE: base, GITHUB_RUN_ATTEMPT: '1',
  };
  const pr = { number: 950, state: 'open', draft: false, commits: 1, labels: [],
    head: { repo, ref: 'topic', sha: head }, base: { repo, ref: 'main', sha: base } };
  const revision = { sha: head, tree: { sha: tree }, parents: [{ sha: base }] };
  const run = { id: 100, event: 'pull_request', path: '.github/workflows/ci.yml', repository: repo,
    'created_at': new Date(now - 600000).toISOString(), status: 'completed', conclusion: 'success',
    'run_attempt': 1, 'workflow_id': 393139098, 'head_repository': repo, 'run_number': 55,
    'head_sha': head, 'head_branch': 'topic' };
  const group = { ...run, id: 101, event: 'merge_group', 'head_sha': tip, 'head_branch': branch,
    status: 'in_progress', conclusion: null };
  const jobs = [...names, 'nightly-report'].map(name => ({
    name, 'head_sha': head, 'run_attempt': 1, 'run_id': run.id, status: 'completed',
    conclusion: name === 'nightly-report' ? 'skipped' : 'success',
  }));
  const marker = { name: ['PR range', 950, base, head, tree].join(' '), conclusion: 'success' };
  jobs[0].steps = [marker];
  const groups = { 'total_count': 1, 'workflow_runs': [group] };
  const runs = { 'total_count': 2, 'workflow_runs': [run, { ...run, id: 90, 'run_number': 54, conclusion: 'skipped' }] };
  const result = { jobs, 'total_count': jobs.length };
  const root = '/actions/workflows/393139098/runs?event=';
  const responses = new Map([
    ['/pulls/950', pr], ['/git/commits/' + head, revision],
    [root + 'merge_group&branch=' + encodeURIComponent(branch) + '&per_page=2', groups],
    [root + 'pull_request&head_sha=' + head + '&per_page=100', runs],
    ['/actions/runs/100/attempts/1/jobs?per_page=100', result],
  ]);
  const read = path => {
    assert(responses.has(path), path);
    return responses.get(path);
  };
  const f = { env, pr, revision, run, marker, group, groups, runs, result,
    checkout: [tip, base, tree].join(' '), selection: all };
  return { ...f, async check() { return await queueReuse(env, this.checkout, this.selection, read, now); } };
}

test('one fresh identical range reuses a complete successful PR and ignores an older draft run', async () => {
  assert.equal(await fixture().check(), 100);
});

test('changed ranges, forks, stack layers and holds require normal checks', async () => {
  for (const change of [
    f => f.env.GITHUB_EVENT_NAME = 'push', f => f.env.GITHUB_REPOSITORY_ID = '1',
    f => f.env.GITHUB_RUN_ATTEMPT = '2', f => f.env.GITHUB_REF += '-other',
    f => f.env.GROUP_BASE = tip, f => f.checkout += ' ' + head, f => f.checkout = [tip, tree, base].join(' '),
    f => f.pr.number++, f => f.pr.state = 'closed', f => f.pr.draft = true, f => f.pr.commits++,
    f => f.pr.head.repo = { id: 7 }, f => f.pr.base.ref = 'next', f => f.pr.base.sha = tip,
    f => f.pr.stack = { position: 1 }, f => f.pr.labels.push({ name: 'do-not-merge' }),
    f => f.revision.parents.push({ sha: tip }), f => f.revision.parents[0].sha = tip,
    f => f.revision.tree.sha = base, f => f.revision.sha = tip,
    f => f.marker.name = f.marker.name.replace(base, tip), f => f.marker.name = f.marker.name.replace(head, tip),
    f => f.marker.name = f.marker.name.replace('950', '951'), f => f.marker.name = f.marker.name.replace(tree, tip),
    f => f.marker.conclusion = 'skipped',
  ]) {
    const f = fixture();
    change(f);
    assert.equal(await f.check(), undefined, String(change));
  }
});

test('a later red, repeated, incomplete or stale run cannot be hidden behind green evidence', async () => {
  for (const change of [
    f => f.groups.total_count++, f => f.group.id++, f => f.group.head_sha = head, f => f.group.run_attempt++,
    f => f.runs.total_count++, f => f.runs.workflow_runs[1].run_number = 56, f => f.run.run_number--,
    f => f.run.run_attempt++, f => f.run.workflow_id++, f => f.run.head_repository = { id: 8 },
    f => f.run.status = 'in_progress', f => f.run.conclusion = 'failure', f => f.run.head_sha = base,
    f => f.run.event = 'workflow_dispatch', f => f.run.head_branch = 'other',
    f => f.run.created_at = new Date(now - 86400000).toISOString(),
    f => f.result.total_count++, f => f.result.jobs[1].head_sha = base,
    f => f.result.jobs[0].run_attempt++, f => f.result.jobs[1].run_id++,
    f => f.result.jobs.at(-1).conclusion = 'cancelled', f => f.result.jobs.at(-1).name = 'ci-ok',
    f => f.selection += 'new_gate=true\n', f => f.selection = all.replace('db=true', ''),
  ]) {
    const f = fixture();
    change(f);
    assert.equal(await f.check(), undefined, String(change));
  }
  for (const name of names) {
    const f = fixture();
    f.result.jobs.find(j => j.name === name).conclusion = 'skipped';
    assert.equal(await f.check(), undefined, name);
  }
});

test('the split Flutter selection needs all shards, even when native jobs are skipped', async () => {
  const f = fixture();
  f.selection = all.replaceAll('true', 'false').replace('app=false', 'app=true');
  const jobs = f.result.jobs;
  for (const j of jobs.slice(4)) {
    if (j.name !== 'web-prod') j.conclusion = 'skipped';
  }
  assert.equal(await f.check(), undefined);
  for (const part of ['checks', 'tests-1', 'tests-2', 'tests-3']) {
    jobs.push({ ...jobs[1], name: 'flutter (' + part + ')' });
    f.result.total_count++;
  }
  assert.equal(await f.check(), 100);
  jobs.at(-1).conclusion = 'skipped';
  assert.equal(await f.check(), undefined);
});

function batch(size = 2) {
  const { env, run, result } = fixture();
  const commits = Array.from({ length: size + 1 }, (_, i) => String(i + 1).repeat(40));
  const rows = commits.slice(1).map((commit, i) => [commit, commits[i]]).reverse();
  Object.assign(env, { GITHUB_EVENT_NAME: 'push', GITHUB_REF: 'refs/heads/main',
    GITHUB_REF_PROTECTED: 'true', BEFORE: commits[0], GITHUB_SHA: commits.at(-1) });
  const responses = new Map();
  const layers = rows.map(([commit, parent], i) => {
    const id = 200 + i;
    const group = { ...run, id, event: 'merge_group', 'head_sha': commit,
      'head_branch': 'gh-readonly-queue/main/pr-' + (953 - i) + '-' + parent };
    const page = { 'total_count': 1, 'workflow_runs': [group] };
    const jobs = { ...result, jobs: result.jobs.map(job => ({ ...job, 'run_id': id, 'head_sha': commit })) };
    const auth = { name: 'Snacklist release authorization', app: { id: 6298472 },
      'head_sha': commit, status: 'completed', conclusion: 'success' };
    const checks = { 'total_count': 1, 'check_runs': [auth] };
    responses.set('/actions/workflows/393139098/runs?event=merge_group&head_sha=' + commit + '&per_page=2', page);
    responses.set('/actions/runs/' + id + '/attempts/1/jobs?per_page=100', jobs);
    responses.set('/commits/' + commit + '/check-runs?check_name=Snacklist%20release%20authorization&filter=all&per_page=2', checks);
    return { page, group, jobs, checks, auth };
  });
  const read = path => {
    assert(responses.has(path), path);
    return responses.get(path);
  };
  return { env, layers, rows, selection: all, check() {
    return batchReuse(env, rows.map(row => row.join(' ')).join('\n'), this.selection, read, now);
  } };
}

test('a protected main batch needs the entire push selection on the last commit', async () => {
  assert.deepEqual(await batch().check(), [200, 201]);
  assert.deepEqual(await batch(5).check(), [200, 201, 202, 203, 204]);
  for (const name of names) {
    const f = batch();
    // Even a green lower job cannot cover the untested final tree.
    f.layers[0].jobs.jobs.find(j => j.name === name).conclusion = 'skipped';
    assert.equal(await f.check(), undefined, name);
  }
  const f = batch();
  f.layers[1].jobs.jobs.find(j => j.name === 'fastlane').conclusion = 'skipped';
  assert.deepEqual(await f.check(), [200, 201]);
});

test('a missing or untrusted queue run, failed job or withdrawn authorization at any layer stops reuse', async () => {
  for (const index of [0, 1]) {
    for (const change of [
      l => l.page.total_count++, l => l.page.workflow_runs.pop(), l => l.group.head_repository = { id: 1 },
      l => l.group.event = 'pull_request', l => l.group.path = 'other.yml', l => l.group.head_sha = tree,
      l => l.group.head_branch += '0', l => l.group.run_attempt++, l => l.group.conclusion = 'failure',
      l => l.group.created_at = new Date(now - 86400000).toISOString(),
      l => l.jobs.total_count++, l => l.jobs.jobs[1].conclusion = 'skipped', l => l.jobs.jobs[2].status = 'queued',
      l => l.jobs.jobs[0].run_id++, l => l.jobs.jobs[0].head_sha = tree, l => l.jobs.jobs.at(-1).conclusion = 'failure',
      l => l.checks.total_count++, l => l.checks.check_runs.pop(), l => l.auth.app.id++, l => l.auth.head_sha = tree,
      l => l.auth.status = 'pending', l => l.auth.conclusion = 'action_required', l => l.auth.name = 'ci-ok',
    ]) {
      const f = batch();
      change(f.layers[index]);
      assert.equal(await f.check(), undefined, index + ': ' + change);
    }
  }
});

test('only a bounded, contiguous queue on the actual protected push can reuse CI', async () => {
  for (const size of [1, 6]) assert.equal(await batch(size).check(), undefined);
  for (const change of [
    f => f.env.GITHUB_EVENT_NAME = 'merge_group', f => f.env.GITHUB_REF = 'refs/heads/other',
    f => f.env.GITHUB_REF_PROTECTED = 'false', f => f.env.GITHUB_RUN_ATTEMPT = '2',
    f => f.env.GITHUB_REPOSITORY_ID = '1', f => f.env.GITHUB_SHA = tree, f => f.env.BEFORE = head,
    f => f.rows[0][1] = base, f => f.rows[1].push(tree), f => f.rows[1].pop(),
    f => f.layers[1].group.head_branch = 'gh-readonly-queue/main/pr-953-' + base,
    f => f.selection += 'future=true\n',
  ]) {
    const f = batch();
    change(f);
    assert.equal(await f.check(), undefined, String(change));
  }
});
