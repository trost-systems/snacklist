import { strict as assert } from 'node:assert';
import process from 'node:process';
import { test } from 'node:test';
import { owner, repoId } from '../lib/github.mjs';
import { pendingReviews, syncReviews, retireFailures, visibleReview } from '../lib/workflow-reviews.mjs';
import { fallbackNotice, notices, reserveNotices, recordNotices } from '../lib/notify.mjs';
import { inboxReleases, reviewTarget, GET } from '../api/inbox.js';
import { reviewSignal } from '../lib/attention.mjs';
import { scope } from '../lib/rollout.mjs';
import listing from '../lib/store-listing.json' with { type: 'json' };

const guard = { id: 371076044 };
const release = { id: 50001, 'run_number': 707, 'run_attempt': 1, 'workflow_id': 393725273,
  path: '.github/workflows/release.yml', repository: { id: repoId }, 'head_repository': { id: repoId },
  'head_sha': 'a'.repeat(40), 'head_branch': 'main', event: 'workflow_run', status: 'waiting',
  actor: guard, 'triggering_actor': guard };
const environment = { id: 25284647694, name: 'release' };
const reviewer = { type: 'User', reviewer: { id: owner } };
const pending = { environment, reviewers: [reviewer], 'current_user_can_approve': false };
function fixture({ run = release, waits = [pending], jobs = ['plan'], rule = true,
  main = run.head_sha, reviewers = [reviewer], bypass = false } = {}) {
  return path => {
    if (path === '/actions/runs/50001') return run;
    if (path === '/git/ref/heads/main') return { object: { sha: main } };
    if (path === '/environments/release/deployment-branch-policies') {
      return { 'total_count': 1, 'branch_policies': [{ name: 'main', type: 'branch' }] };
    }
    if (path === '/actions/runs?branch=main&status=waiting&per_page=100' ||
        path === '/actions/runs?branch=main&status=in_progress&per_page=100') {
      const entries = path.includes('status=' + run.status + '&') ? [run] : [];
      return { 'total_count': entries.length, 'workflow_runs': entries };
    }
    if (path === '/environments/release') return { ...environment, 'can_admins_bypass': bypass,
      'deployment_branch_policy': { 'custom_branch_policies': true, 'protected_branches': false },
      'protection_rules': [{ type: 'required_reviewers', 'prevent_self_review': rule, reviewers }] };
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

test('only the queued preflight failure waits behind the selected listing review', () => {
  const state = { active: listing.run, releases: { [listing.run]: { ...listing, status: 'pending', phase: 'qualified' } },
    queued: { run: '13', build: listing.build + 1 } };
  const failure = { kind: 'failure', run: '13' };
  assert.equal(visibleReview(state, failure), false);
  assert.equal(visibleReview(state, { ...failure, run: listing.run }), true);
  assert.equal(visibleReview(state, { ...failure, kind: 'error' }), true);
  assert.equal(visibleReview(state, { ...failure, check: 'incident' }), true);
  delete state.active;
  assert.equal(visibleReview(state, failure), true);
});

test('a completed release retires its own stale checkout alert with an empty queue', () => {
  const last = { run: '617', sha: 'a'.repeat(40), build: 1756 };
  const failure = { kind: 'failure', status: 'pending', run: last.run, build: last.build };
  const state = { last, releases: { 617: { ...last, status: 'complete', phase: 'complete' } },
    incidents: { 'blocked-617': failure, 'blocked-618': { ...failure, run: '618' } } };
  for (const patch of [{ phase: 'record' }, { status: 'pending' }, { sha: 'other' }, { build: 1757 }]) {
    const copy = structuredClone(state);
    Object.assign(copy.releases[617], patch);
    retireFailures(copy);
    assert.equal(copy.incidents['blocked-617'].status, 'pending');
  }
  retireFailures(state);
  assert.equal(failure.status, 'resolved');
  assert.equal(state.incidents['blocked-618'].status, 'pending');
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

const now = 1800000000000;
const controller = 'c'.repeat(40);
const source = '070d924abd7c171c6bae43ccea4d7e25df2e2033';
const label = 'Publish Snacklist 1.0.6+1717 (070d924abd7c)';
const production = { ...release, 'workflow_id': 461050580, path: '.github/workflows/production.yml',
  event: 'repository_dispatch' };
const inspect = options => fixture({ run: production, jobs: [label], ...options });
function held(t) {
  process.env.GITHUB_ROLLOUT_CONTROLLER = controller;
  process.env.GUARD_MODE = 'ship';
  process.env.STORE_REVIEW_WATCH = 'enabled';
  t.after(() => {
    delete process.env.GITHUB_ROLLOUT_CONTROLLER;
    delete process.env.GUARD_MODE;
    delete process.env.STORE_REVIEW_WATCH;
  });
  const row = { identity: 'tested', firstSeen: now, run: '123', version: '1.0.6', build: 1717,
    sha: source, from: 'd'.repeat(40), store: { play: { en: 'News' }, 'app_store': { de: 'Neu' } },
    phase: 'submit-play', status: 'pending', observed: { apple: 'ready', play: 'managed', at: now },
    rolloutRequest: { github: true, controller, challenge: 'private'.padEnd(32, 'r'), at: now },
    ownerReview: { job: '50001', head: production.head_sha, controller, label, at: now } };
  row.rolloutRequest.scope = scope(row);
  row.ownerReview.scope = scope(row);
  row.ownerReview.challenge = row.rolloutRequest.challenge;
  const state = { active: row.run, releases: { 123: row }, requests: {}, incidents: {}, devices: [] };
  return { state, row };
}

test('the bound release is the only decision, with its source revision and no controller or challenge', async t => {
  const { state, row } = held(t);
  const [card] = await inboxReleases(state, inspect, () => now);
  assert.deepEqual(card.rolloutRequest, { github: true, job: '50001' });
  assert.equal(card.sha, source);
  assert.deepEqual(card.store, row.store);
  assert.equal(card.from, row.from);
  for (const hidden of ['private', controller, production.head_sha, 'ownerReview', 'challenge']) {
    assert(!JSON.stringify(card).includes(hidden));
  }
  const entries = await pendingReviews(inspect());
  const legacy = await pendingReviews(inspect({ jobs: ['reconcile'] }));
  row.firstSeen -= 18 * 60000; // An earlier wait for a runner does not consume the reminder interval.
  state.incidents.old = { ...legacy[0], status: 'pending' };
  assert(!visibleReview(state, state.incidents.old));
  assert.equal(reserveNotices(state, undefined, now), null);
  const { batch } = reserveNotices(state, entries, now);
  assert.equal(Object.keys(state.incidents).length, 1);
  assert.equal(state.incidents.old.status, 'resolved');
  assert.equal(batch.length, 1);
  const messages = notices(batch);
  assert.equal(messages.length, 1);
  assert.match(messages[0].title, /1717.*070d924abd7c/);
  assert.match(messages[0].body, /One GitHub approval/);
  assert.equal(messages[0].expires, now + 20 * 60000);
  assert.equal(messages[0].review, undefined);
  assert.equal(messages[0].rolloutJob, '50001');
  assert.equal(reserveNotices(state, entries, now + 1), null);
  recordNotices(state, batch, [], now);
  assert.equal(reserveNotices(state, entries, now + 60000), null);
  const later = now + 15 * 60000;
  const fallback = reserveNotices(state, entries, later).batch;
  assert.deepEqual(notices(fallback), []);
  assert.match(fallbackNotice(fallback), /1717.*070d924abd7c.*one GitHub approval/);
  row.seen = later;
  recordNotices(state, fallback, [], later);
  assert.equal(reserveNotices(state, entries, later + 1), null);
});

test('reject wrong job, run, actor, attempt, title, reviewer, main and environment without a production fallback', async t => {
  const { state } = held(t);
  for (const options of [{ jobs: ['reconcile'] }, { jobs: [label, 'reconcile'] }, { jobs: [label, label] },
    { jobs: [label, { name: label, status: 'completed' }] }, { jobs: [label + '\n'] },
    { jobs: [label + ' @owner'] }, { jobs: [label.replace('1717', '1718')] },
    { jobs: [{ name: label, status: 'waiting', 'run_attempt': 2 }] },
    { jobs: [{ name: label, status: 'waiting', 'run_id': 50002 }] },
    { jobs: [{ name: label, status: 'waiting', 'head_sha': source }] },
    { main: source }, { rule: false }, { bypass: true }, { reviewers: [] },
    { waits: [{ ...pending, environment: { ...environment, id: 2 } }] },
    { waits: [{ ...pending, reviewers: [reviewer, reviewer] }] }, { waits: [pending, pending] },
    ...[{ event: 'workflow_run' }, { actor: { id: owner } }, { 'triggering_actor': { id: owner } },
      { 'run_attempt': 2 }, { 'head_sha': source }, { status: 'completed' }].map(patch => ({ run: { ...production, ...patch } }))]) {
    const read = inspect(options);
    const [card] = await inboxReleases(state, () => read, () => now);
    assert.deepEqual(card.rolloutRequest, { github: true });
    assert.equal(reserveNotices(state, await pendingReviews(read), now), null);
  }
  const [offline] = await inboxReleases(state, () => { throw new Error('offline'); }, () => now);
  assert.deepEqual(offline.rolloutRequest, { github: true });
});

test('a stale, expired or unbound run is never actionable and a pause offers only a recheck', async t => {
  const entries = await pendingReviews(inspect());
  const { state, row } = held(t);
  const review = row.ownerReview;
  for (const change of [{ ownerReview: undefined }, { rolloutRequest: undefined },
    { version: '1.0.7' }, { build: 1718 }, { sha: 'b'.repeat(40) },
    { phase: 'qualified' }, { run: '124' }, { observed: { apple: 'ready', play: 'live' } },
    ...[{ job: '50002' }, { job: '50001?next' }, { head: source }, { controller: source }, { at: now + 1 },
      { at: now - 1 }, { label: label + '!' }].map(patch => ({ ownerReview: { ...review, ...patch } }))]) {
    const stale = { ...state, releases: { 123: { ...row, ...change } } };
    const [card] = await inboxReleases(stale, inspect, () => now);
    assert.deepEqual(card.rolloutRequest, { github: true });
    assert.equal(reserveNotices(stale, entries, now), null);
  }
  const expiry = now + 20 * 60000;
  const [fresh] = await inboxReleases(state, inspect, () => expiry - 1);
  assert.equal(fresh.rolloutRequest.job, '50001');
  const times = [expiry - 1, expiry];
  const [expired] = await inboxReleases(state, inspect, () => times.shift());
  assert.deepEqual(expired.rolloutRequest, { github: true });
  assert.equal(reserveNotices(state, entries, expiry), null);
  delete process.env.GITHUB_ROLLOUT_CONTROLLER;
  assert.equal(reserveNotices(state, entries, now), null);
  Object.assign(row, { pausedAt: expiry, resume: 'r'.repeat(32) });
  delete row.ownerReview;
  const [paused] = await inboxReleases(state, inspect, () => expiry);
  assert.equal(paused.resume, row.resume);
  assert.deepEqual(paused.rolloutRequest, { github: true });
  assert.equal(reserveNotices(state, entries, expiry), null);
});

test('after acceptance Play gets one check, even for a seen release, and no new approval', t => {
  const { state, row } = held(t);
  delete row.rolloutRequest;
  delete row.ownerReview;
  Object.assign(row, { rollout: { github: '50001', controller, reservedAt: now, scope: scope(row), at: now, by: 17020705 },
    status: 'approved', seen: now, playBatchPendingAt: now });
  for (const patch of [{ pausedAt: now }, { playBatchPendingAt: undefined }, { phase: 'release-apple' },
    { observed: { apple: 'ready', play: 'live' } }, { rollout: { github: 'bad' } }]) {
    assert.equal(reserveNotices({ ...state, releases: { 123: { ...row, ...patch } } }, [], now), null);
  }
  const { batch } = reserveNotices(state, [], now);
  const messages = notices(batch);
  assert.equal(messages.length, 1);
  assert.match(messages[0].title, /1717.*Check Play/);
  assert.match(messages[0].body, /Publishing overview/);
  assert.doesNotMatch(JSON.stringify(messages), /approval|private|50001/);
  assert.equal(reserveNotices(state, [], now + 1), null);
  recordNotices(state, batch, [], now);
  assert.equal(reserveNotices(state, [], now + 3 * 3600000), null);
  assert.deepEqual(notices([{ publication: true, type: 'play', build: '1717 @owner' }]), []);
  assert.deepEqual(notices([{ type: 'push', publication: true, github: { build: 1717, source: '<untrusted!>' } }]), []);
});

test('a rollout push resolves to the exact GitHub review and otherwise opens the inbox', async t => {
  const { state, row } = held(t);
  const target = (ids, options, time = now) => reviewTarget(ids, () => state, () => inspect(options), () => time);
  assert.equal(await target(['50001']), 'https://github.com/trost-systems/snacklist/actions/runs/50001');
  for (const ids of [[], ['50001', '50001'], ['50002'], ['50001/other'], ['050001'], ['https://other.invalid']]) {
    assert.equal(await target(ids), '/');
  }
  assert.equal(await target(['50001'], { jobs: ['reconcile'] }), '/');
  assert.equal(await target(['50001'], { waits: [] }), '/');
  assert.equal(await target(['50001'], {}, now + 20 * 60000), '/');
  row.aab = 'd'.repeat(64);
  assert.equal(await target(['50001']), '/');
  const res = await GET(new Request('https://snacklist-release-guard.vercel.app/api/inbox?githubRollout=50001'));
  assert.equal(res.status, 303);
  assert.equal(res.headers.get('location'), '/');
  assert.equal(res.headers.get('referrer-policy'), 'no-referrer');
  assert.equal(res.headers.get('cache-control'), 'private, no-store');
});
