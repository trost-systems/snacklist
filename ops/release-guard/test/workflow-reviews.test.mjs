import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { owner, repoId } from '../lib/github.mjs';
import { pendingReviews, syncReviews, retireFailures } from '../lib/workflow-reviews.mjs';
import { fallbackNotice, notices } from '../lib/notify.mjs';
import { reviewSignal } from '../lib/attention.mjs';

const guard = { id: 371076044 };
const release = { id: 50001, 'run_number': 707, 'run_attempt': 1, 'workflow_id': 393725273,
  path: '.github/workflows/release.yml', repository: { id: repoId }, 'head_repository': { id: repoId },
  'head_sha': 'a'.repeat(40), 'head_branch': 'main', event: 'workflow_run', status: 'waiting',
  actor: guard, 'triggering_actor': guard };
const environment = { id: 25284647694, name: 'release' };
const reviewer = { type: 'User', reviewer: { id: owner } };
const pending = { environment, reviewers: [reviewer], 'current_user_can_approve': false };
function fixture({ run = release, waits = [pending], jobs = ['plan'], rule = true } = {}) {
  return path => {
    if (path === '/actions/runs?branch=main&status=waiting&per_page=100' ||
        path === '/actions/runs?branch=main&status=in_progress&per_page=100') {
      const entries = path.includes('status=' + run.status + '&') ? [run] : [];
      return { 'total_count': entries.length, 'workflow_runs': entries };
    }
    if (path === '/environments/release') return { ...environment,
      'protection_rules': [{ type: 'required_reviewers', 'prevent_self_review': rule }] };
    assert.match(path, /^\/actions\/runs\/50001\//);
    if (path.endsWith('/pending_deployments')) return waits;
    assert.equal(path, '/actions/runs/50001/attempts/' + run.run_attempt + '/jobs?per_page=100');
    return { 'total_count': jobs.length, jobs: jobs.map((name, i) => ({ id: i + 10,
      'run_id': run.id, 'run_attempt': run.run_attempt, 'head_sha': run.head_sha,
      ...(typeof name === 'string' ? { name, status: 'waiting' } : name) })) };
  };
}

test('one prompt names the selected green revision only after the requested jobs arrive', async () => {
  const head = 'c'.repeat(40);
  const done = name => ({ name, status: 'completed', conclusion: 'success' });
  const group = (scope, names) => pendingReviews(fixture({ jobs: [
    done('select'), done('Internal ' + head + ' ' + scope), ...names,
  ] }));
  const names = ['plan', 'web', 'android-build', 'ios', 'android'];
  assert.deepEqual(await group('both true', names.slice(0, 4)), []);
  assert.deepEqual(await group('both true', [...names.slice(0, 4), { name: 'android', status: 'queued' }]), []);
  assert.deepEqual(await group('both true', [...names, 'a fake job']), []);
  const rows = await group('both true', names);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].head, head);
  assert.equal(rows[0].scope, 'both');
  assert.equal(rows[0].stage, 'candidate');
  const [notice] = notices([{ type: 'push', workflow: rows[0] }]);
  assert.match(notice.title, /Release #707/);
  assert.match(notice.body, /internal candidate/);
  assert.equal((await group('ios true', ['plan', 'ios']))[0].scope, 'ios');
  assert.equal((await group('android false', ['plan', 'android-build', 'android']))[0].scope, 'validation');
  assert.deepEqual(await group('both bad', names), []);
});

test('one alert per protected stage, even when three parallel jobs ask for the same environment', async () => {
  const state = { incidents: {} };
  const plan = await pendingReviews(fixture());
  syncReviews(state, plan, 10);
  const first = Object.values(state.incidents)[0];
  assert.equal(first.stage, 'plan');
  assert.equal(first.blocked, false); // current_user_can_approve describes the App, not Peter.
  reviewSignal(state, { action: 'acknowledge', identity: first.identity }, 11);
  syncReviews(state, plan, 12);
  assert.equal(first.seen, 11);
  const group = await pendingReviews(fixture({ jobs: ['web', 'android-build', 'ios'],
    waits: [{ ...pending, reviewers: [reviewer, reviewer, reviewer] }] }));
  syncReviews(state, group, 13);
  const builds = Object.values(state.incidents);
  assert.equal(builds.length, 1);
  assert.equal(builds[0].stage, 'build');
  assert.equal(builds[0].sequence, 707);
  assert.equal(builds[0].seen, undefined);
  assert.notEqual(first.identity, builds[0].identity);
  assert.throws(() => reviewSignal(state, { action: 'acknowledge', identity: first.identity }, 14));
  syncReviews(state, await pendingReviews(fixture({ jobs: ['ios'] })), 15);
  assert.equal(Object.values(state.incidents)[0].firstSeen, 13);
  const upload = await pendingReviews(fixture({ jobs: ['android'], run: { ...release, status: 'in_progress' } }));
  syncReviews(state, upload, 16);
  assert.equal(Object.values(state.incidents)[0].stage, 'upload');
  syncReviews(state, [], 17);
  assert.equal(Object.values(state.incidents)[0].status, 'resolved');
  assert.equal(state.grants, undefined);
});

test('an owner dispatch with self-review prevention is a blocker, never an approval prompt', async () => {
  const manual = { ...release, event: 'workflow_dispatch', actor: { id: owner }, 'triggering_actor': { id: owner } };
  const [blocked] = await pendingReviews(fixture({ run: manual }));
  assert.equal(blocked.blocked, true);
  const [allowed] = await pendingReviews(fixture({ run: manual, rule: false }));
  assert.equal(allowed.blocked, false);
  const [retry] = await pendingReviews(fixture({ run: { ...release, 'run_attempt': 2 } }));
  const [first] = await pendingReviews(fixture());
  assert.notEqual(retry.identity, first.identity);
  const [production] = await pendingReviews(fixture({ jobs: ['reconcile'], run: {
    ...release, 'workflow_id': 461050580, path: '.github/workflows/production.yml' } }));
  assert.equal(production.stage, 'production');
  const batch = [blocked, production].map(workflow => ({ type: 'push', workflow }));
  const messages = notices([...batch, { number: 31, type: 'push' }, { publication: true, type: 'push' }]);
  assert.equal(messages.length, 4);
  assert.equal(new Set(messages.map(m => m.tag)).size, 4);
  assert(messages.some(m => m.title.includes('Release #707') && m.title.includes('blocked')));
  assert(messages.some(m => m.title.includes('Production #707')));
  assert.match(fallbackNotice([{ type: 'fallback', workflow: production }]), /Production.*707/);
});

test('ignore empty queues, untrusted identities and jobs outside the release environment', async () => {
  for (const patch of [{ 'workflow_id': 1 }, { 'head_branch': 'topic' }, { event: 'pull_request' },
    { 'head_repository': { id: 55 } }, { repository: { id: 55 } }, { path: '.github/workflows/ci.yml' },
    { 'head_sha': 'malformed' }, { 'run_number': 'title' }, { status: 'queued' }, { 'run_attempt': 0 },
    { event: 'workflow_dispatch' }, { event: 'repository_dispatch' }]) {
    assert.deepEqual(await pendingReviews(fixture({ run: { ...release, ...patch } })), []);
  }
  for (const waits of [[], [{ ...pending, environment: { ...environment, id: 12 } }],
    [{ ...pending, reviewers: [] }], [{ ...pending, reviewers: [{ ...reviewer, type: 'Team' }] }]]) {
    assert.deepEqual(await pendingReviews(fixture({ waits })), []);
  }
  assert.deepEqual(await pendingReviews(fixture({ jobs: ['other'] })), []);
  await assert.rejects(() => pendingReviews(() => ({ 'workflow_runs': [], 'total_count': 101 })));
});

test('a replaced preflight alert retires without clearing a live failure, CI alert or crash', () => {
  const failure = run => ({ status: 'pending', kind: 'failure', run, build: Number(run) });
  const state = { incidents: { 'blocked-11': failure('11'), 'blocked-12': failure('12'),
    'blocked-13': failure('13'), 'blocked-14': failure('14'), 'ci-24': failure('24'),
    crash: { kind: 'error', status: 'pending', build: 10 } },
    active: '12', releases: { 12: { run: '12', build: 12 } }, queued: { run: '13', build: 13 } };
  retireFailures(state);
  assert.equal(state.incidents['blocked-11'].status, 'superseded');
  assert.equal(state.incidents['blocked-11'].supersededBy, '13');
  for (const key of ['blocked-12', 'blocked-13', 'blocked-14', 'ci-24', 'crash']) {
    assert.equal(state.incidents[key].status, 'pending');
  }
});
