import { strict as assert } from 'node:assert';
import test from 'node:test';
import { queueReuse } from './queue-reuse.mjs';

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
