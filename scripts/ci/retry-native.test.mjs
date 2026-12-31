import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { recovery } from './retry-native.mjs';

const now = Date.parse('2026-12-26T14:00:00Z');
const sha = 'a'.repeat(40);
const repo = { id: 1429864759 };
const pr = { number: 31, state: 'open', draft: false, labels: [],
  head: { sha, ref: 'agent/retry', repo }, base: { ref: 'main', sha: 'b'.repeat(40), repo } };
const missed = { 'runner_id': 0, steps: [], labels: ['xcode-27'], conclusion: 'cancelled' };
function setup(event = 'pull_request') {
  const internal = event === 'workflow_run';
  const run = { id: 123, 'workflow_id': internal ? 393725273 : 393139098,
    path: '.github/workflows/' + (internal ? 'release' : 'ci') + '.yml', event,
    status: 'completed', conclusion: 'failure', 'updated_at': new Date(now - 60000).toISOString(),
    'run_attempt': 1, repository: repo, 'head_repository': repo, 'head_sha': sha,
    'head_branch': event === 'pull_request' ? pr.head.ref : 'main', 'pull_requests': [pr] };
  const names = internal ?
    ['ios', 'select', 'plan', 'Internal ' + sha + ' both true', 'android-build', 'android', 'web', 'report',
      ...['changes', 'lint', 'db', 'deno', 'site', 'emails', 'flutter (full)', 'web-prod',
        'e2e (1)', 'e2e (2)', 'e2e (3)', 'e2e (4)', 'fastlane', 'android', 'mac', 'ios', 'ios-storekit', 'ci-ok']
        .map(job => 'Verify ' + sha + ' / ' + job), 'Uploaded ' + sha] :
    ['ios', 'ios-storekit', 'changes', 'lint', 'android', 'ci-ok'];
  const jobs = names.map((name, i) => ({ id: i + 10, 'run_id': 123, 'run_attempt': 1, status: 'completed',
    name, 'head_sha': sha, conclusion: name.startsWith('Uploaded') ? 'skipped' : name === 'ci-ok' ? 'failure' : 'success' }));
  Object.assign(jobs[0], missed);
  if (internal) Object.assign(jobs[5], { conclusion: 'skipped', runner_id: null, steps: [] });
  const rows = [{ 'annotation_level': 'failure',
    message: 'The job was not acquired by Runner of type hosted even after multiple attempts' }];
  const page = { 'total_count': jobs.length, jobs };
  const main = { object: { sha } };
  const latest = { ...run };
  const pull = structuredClone(pr);
  const read = path => {
    if (path === '/actions/runs/123') return run;
    if (path === '/actions/runs/123/attempts/1/jobs?per_page=100') return page;
    if (path === '/pulls/31') return pull;
    if (path === '/git/ref/heads/main') return main;
    if (/^\/check-runs\/1[01]\/annotations\?per_page=100$/.test(path)) return rows;
    if (path === '/actions/workflows/' + run.workflow_id + '/runs?head_sha=' + sha +
      '&event=' + event + '&per_page=1') return { 'workflow_runs': [latest] };
    assert.fail('Unexpected read ' + path);
  };
  return { run, jobs, rows, page, pull, main, latest, check: () => recovery(123, read, now) };
}

test('retries only the missing CI job and its dependents, or both unassigned Macs', async () => {
  for (const event of ['pull_request', 'push', 'schedule']) {
    const f = setup(event);
    assert.equal(await f.check(), '/actions/jobs/10/rerun');
    Object.assign(f.jobs[1], missed);
    assert.equal(await f.check(), '/actions/runs/123/rerun-failed-jobs');
  }
});

test('only two confirmed PR shortages re-open a completed offer and both dependent gates', async () => {
  for (const event of ['pull_request', 'push', 'schedule']) {
    const f = setup(event);
    const offer = { name: 'Offer native CI ' + sha, conclusion: 'success' };
    f.jobs.push({ ...f.jobs[2], id: 44, name: 'mac', labels: ['ubuntu-24.04'], steps: [offer] });
    f.page.total_count++;
    assert.equal(await f.check(), '/actions/jobs/10/rerun');
    Object.assign(f.jobs[1], missed);
    const hosted = '/actions/runs/123/rerun-failed-jobs';
    assert.equal(await f.check(), event === 'pull_request' ? '/actions/jobs/44/rerun' : hosted);
    offer.conclusion = 'skipped';
    assert.equal(await f.check(), hosted);
    f.jobs[0].steps = [{ name: 'test' }];
    assert.equal(await f.check(), undefined);
  }
});

test('skip cancellations, runner or test failures, incomplete and stale results, forks and holds', async () => {
  for (const change of [
    f => { f.run.conclusion = 'cancelled'; }, f => { f.run.run_attempt++; },
    f => { f.run.updated_at = new Date(now - 3600000).toISOString(); },
    f => { f.run.head_repository = { id: 7 }; }, f => { f.pull.labels.push({ name: 'do-not-merge' }); },
    f => { f.pull.draft = true; }, f => { f.pull.head.sha = 'b'.repeat(40); }, f => { f.pull.base.ref = 'other'; },
    f => { f.jobs[0].runner_id = 102; }, f => { f.jobs[0].steps = [{}]; }, f => { f.jobs[1].conclusion = 'failure'; },
    f => { f.jobs[0].labels = ['self-hosted']; }, f => { f.page.total_count++; },
    f => { f.rows[0].message = 'Manually cancelled'; }, f => { f.rows.length = 0; },
    f => { f.latest.id++; }, f => { f.latest.run_attempt++; }, f => { f.latest.status = 'queued'; },
    f => { f.run.workflow_id = 461050580; }, f => { f.run.path = '.github/workflows/production.yml'; },
  ]) {
    const f = setup();
    change(f);
    assert.equal(await f.check(), undefined, String(change));
  }
  for (const event of ['workflow_dispatch', 'repository_dispatch', 'merge_group']) {
    assert.equal(await setup(event).check(), undefined);
  }
  assert.equal(await recovery('../other', () => assert.fail(), now), undefined);
});

test('only an automatic matched internal run can start over, never a partial rerun or existing candidate', async () => {
  const create = () => setup('workflow_run');
  assert.equal(await create().check(), '/actions/runs/123/rerun');
  for (const change of [
    f => { f.jobs.at(-1).conclusion = 'success'; }, f => { f.jobs[3].name = 'Internal ' + sha + ' ios true'; },
    f => { f.jobs.at(-2).name = 'Verify ' + 'b'.repeat(40) + ' / ci-ok'; },
    f => { f.jobs.at(-2).conclusion = 'skipped'; }, f => { f.jobs.at(-2).run_attempt++; },
    f => { Object.assign(f.jobs.at(-3), missed); },
    f => { f.jobs.splice(8, 18); f.page.total_count = f.jobs.length; },
    f => { f.jobs.push({ ...f.jobs[1], name: 'other', id: 900 }); f.page.total_count++; },
    f => { f.jobs[0].steps = [{ name: 'Upload' }]; }, f => { f.jobs[5].conclusion = 'failure'; },
    f => { f.jobs[4].conclusion = 'skipped'; }, f => { f.jobs[5].conclusion = 'success'; },
    f => { f.jobs[5].runner_id = 7; }, f => { f.jobs[5].steps = [{ name: 'Authenticate' }]; },
    f => { delete f.jobs[5].runner_id; }, f => { delete f.jobs[5].steps; },
    f => { f.jobs[5].name = 'unknown'; }, f => { f.jobs[5].conclusion = 'cancelled'; },
    f => { f.run.event = 'workflow_dispatch'; }, f => { f.main.object.sha = 'b'.repeat(40); },
    f => { f.run.run_attempt = 2; }, f => { f.jobs[4].head_sha = 'other'; },
  ]) {
    const f = create();
    change(f);
    assert.equal(await f.check(), undefined, String(change));
  }
});
