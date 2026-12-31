import { strict as assert } from 'node:assert';
import { Buffer } from 'node:buffer';
import process from 'node:process';
import { test } from 'node:test';
import { Refusal } from '../lib/github.mjs';
import { verifyOwnerReview } from '../lib/owner-review.mjs';
import { settings } from './github-settings.mjs';
import { reserve } from '../lib/dispatch.mjs';
import { nextDispatch } from '../lib/attention.mjs';
import { releaseDecision } from '../lib/publication.mjs';
import { startWatch, finishWatch, watching } from '../lib/review-watch.mjs';
import { requestRollout } from '../lib/rollout.mjs';
import { ownerTarget, reserveOwner, stopOwner, ownerPlan, acceptOwner, requireOwnerJob } from '../lib/owner-rollout.mjs';

const at = 1797804484567;
const now = at + 7 * 60000;
const stamp = t => new Date(Math.floor(t / 1000) * 1000).toISOString().replace('.000Z', 'Z');
const head = 'c'.repeat(40);
const pin = 'a'.repeat(40);
const path = '.github/workflows/production.yml';
const label = 'Publish Snacklist 1.0.6+1717 (070d924abd7c)';
const root = '/actions/runs/40001000001';
const ciPath = '/actions/workflows/393139098/runs?event=push&branch=main&head_sha=' + head + '&per_page=1';

function fixture(controller = pin) {
  const who = { environment: 'release', 'event_name': 'repository_dispatch', 'actor_id': '371076044',
    'run_id': '40001000001', 'run_attempt': '1', sha: head };
  const binding = { job: who.run_id, head, controller, label, at };
  const run = { id: Number(who.run_id), 'run_attempt': 1, 'workflow_id': 461050580, path,
    'created_at': stamp(at - 60000), 'head_sha': head, 'head_branch': 'main', event: 'repository_dispatch',
    actor: { id: 371076044 }, 'triggering_actor': { id: 371076044 }, status: 'in_progress', conclusion: null,
    repository: { id: 1429864759 }, 'head_repository': { id: 1429864759 } };
  const ci = { 'workflow_id': 393139098, 'head_sha': head, 'head_branch': 'main', event: 'push',
    repository: { id: 1429864759 }, 'head_repository': { id: 1429864759 }, status: 'completed', conclusion: 'success' };
  const common = { 'run_id': run.id, 'head_sha': head, 'run_attempt': 1, status: 'completed' };
  const health = { ...common, id: 10, name: 'health', conclusion: 'success', 'completed_at': stamp(at + 20000) };
  const publisher = { ...common, id: 11, name: label, status: 'in_progress', conclusion: null, 'started_at': stamp(at + 30000) };
  const skipped = { ...common, id: 12, name: 'review-quality', conclusion: 'skipped' };
  const page = { 'total_count': 4, jobs: [health, skipped, { ...skipped, id: 13, name: 'submit-review' }, publisher] };
  const review = { state: 'approved', user: { id: 17020705 }, environments: [{ id: 25284647694, name: 'release' }] };
  const history = [review];
  const file = { type: 'file', path, sha: 'b'.repeat(40) };
  const base = { ...file };
  const comparison = { status: controller === head ? 'identical' : 'ahead' };
  const routes = { ...settings(), [root]: run, [root + '/approvals']: history,
    [root + '/attempts/1/jobs?per_page=100']: page, '/commits/main': { sha: head },
    ['/contents/' + path + '?ref=' + controller]: base, ['/contents/' + path + '?ref=' + head]: file,
    ['/compare/' + controller + '...' + head + '?per_page=1']: comparison, [ciPath]: { 'workflow_runs': [ci] } };
  const seen = new Set();
  const read = (url, ...args) => {
    assert.equal(args.length, 0);
    assert(!seen.has(url));
    seen.add(url);
    const key = url.startsWith('/rules/branches/') ? url.split('?')[0] : url;
    assert(Object.hasOwn(routes, key));
    return Promise.resolve(routes[key]);
  };
  return { who, binding, run, ci, page, health, publisher, skipped, review, history, file, base, comparison,
    routes, seen, read, verify: (time = now) => verifyOwnerReview(read, who, binding, time) };
}

test('one owner review for one first-attempt job, with no dependency on the comment or skipped siblings', async () => {
  for (const controller of [pin, head]) {
    const f = fixture(controller);
    if (controller === head) {
      f.page.jobs = [f.publisher, f.health];
      f.page.total_count = 2;
    }
    Object.defineProperty(f.review, 'comment', { get: () => assert.fail('Never consult comments') });
    f.health.completed_at = stamp(at);
    assert.equal(await f.verify(at + 20 * 60000 - 1), true);
    assert.equal(f.seen.size, Object.keys(f.routes).length);
  }
});

test('reject invalid private bindings, expired reservations and wrong signed callers before reading GitHub', async () => {
  for (const [field, value] of [
    ['job', '../other'], ['job', 40001000001], ['job', '9007199254740992'], ['job', '040001000001'],
    ['head', 'z'.repeat(40)], ['controller', '0'.repeat(40)], ['controller', 'main'], ['label', 'reconcile'],
    ['label', label + ' '], ['at', String(at)], ['at', now + 1], ['at', now - 20 * 60000],
  ]) {
    const f = fixture();
    f.binding[field] = value;
    if (field === 'job') f.who.run_id = value;
    if (field === 'head') f.who.sha = value;
    await assert.rejects(f.verify(), Refusal);
    assert.equal(f.seen.size, 0);
  }
  for (const patch of [{ environment: 'ops' }, { 'run_id': '77' }, { 'run_attempt': '2' }, { sha: pin },
    { 'event_name': 'workflow_dispatch' }, { 'actor_id': '17020705' }]) {
    const f = fixture();
    Object.assign(f.who, patch);
    await assert.rejects(f.verify(), Refusal);
    assert.equal(f.seen.size, 0);
  }
});

test('require the protected main, pinned workflow, exact dispatch and successful push CI', async () => {
  for (const edit of [
    f => f.run.id++, f => f.run.run_attempt++, f => f.run.workflow_id++, f => f.run.path += 'x',
    f => f.run.event = 'workflow_run', f => f.run.actor.id++, f => f.run.triggering_actor.id = 17020705,
    f => f.run.head_branch = 'other', f => f.run.head_sha = pin, f => f.run.head_repository.id++,
    f => f.run.repository.id++, f => f.run.status = 'waiting', f => f.run.conclusion = 'cancelled',
    f => f.run.created_at = stamp(at + 2000), f => f.run.created_at = stamp(at - 301000),
    f => delete f.run.created_at, f => f.run.created_at = 'yesterday', f => f.routes['/commits/main'].sha = pin,
    f => f.file.sha = head, f => f.file.path += 'x', f => f.base.type = 'symlink',
    f => f.comparison.status = 'diverged', f => f.comparison.status = 'identical',
    f => f.ci.workflow_id++, f => f.ci.head_sha = pin, f => f.ci.head_branch = 'other', f => f.ci.repository.id++,
    f => f.ci.head_repository.id++, f => f.ci.event = 'pull_request', f => f.ci.conclusion = 'skipped',
    f => f.ci.status = 'queued', f => f.routes[ciPath].workflow_runs.push(f.ci),
    f => f.routes['/rules/branches/main'].splice(2, 1), f => f.routes['/environments/release'].id++,
    f => f.routes['/environments/release'].protection_rules[0].prevent_self_review = false,
    f => f.routes['/environments/release'].can_admins_bypass = true,
  ]) {
    const f = fixture();
    edit(f);
    await assert.rejects(f.verify(), Refusal, String(edit));
  }
});

test('no other reviewer, environment, running job or incomplete inventory can authorize rollout', async () => {
  for (const edit of [
    f => f.history.pop(), f => f.history.push(f.review), f => f.review.state = 'rejected',
    f => f.review.user.id = 371076044, f => f.review.environments[0].name = 'store-review',
    f => f.review.environments[0].id++, f => f.review.environments.push(f.review.environments[0]),
    f => f.page.total_count++, f => f.publisher.id = f.health.id, f => f.publisher.run_id++,
    f => f.publisher.run_attempt++, f => f.publisher.head_sha = pin, f => f.publisher.status = 'waiting',
    f => f.publisher.conclusion = 'success', f => f.publisher.name = label.replace('1717', '1718'),
    f => f.publisher.name = label.replace('070d', 'ffff'), f => f.skipped.name = label,
    f => Object.assign(f.skipped, { status: 'in_progress', conclusion: null }),
    f => f.skipped.conclusion = 'success', f => f.skipped.name = 'other',
    f => f.health.conclusion = 'skipped', f => f.health.status = 'queued', f => f.health.run_attempt++,
    f => f.health.completed_at = stamp(at - 1000), f => f.health.completed_at = stamp(now),
    f => f.publisher.started_at = stamp(now + 1000), f => delete f.publisher.started_at,
    f => f.page.jobs.push(f.publisher), f => f.page.jobs[0] = null,
  ]) {
    const f = fixture();
    edit(f);
    await assert.rejects(f.verify(), Refusal, String(edit));
  }
});

test('missing evidence and provider errors fail closed without reflecting provider text', async () => {
  const f = fixture();
  for (const input of [null, {}, undefined]) {
    await assert.rejects(verifyOwnerReview(() => input, f.who, f.binding, now), Refusal);
  }
  for (const error of [new Error('provider text'), new Refusal(403, 'provider text')]) {
    await assert.rejects(verifyOwnerReview(() => Promise.reject(error), f.who, f.binding, now),
      e => e instanceof Refusal && !e.message.includes('provider text'));
  }
});

function setup(t) {
  process.env.GUARD_MODE = 'ship';
  process.env.STORE_REVIEW_WATCH = 'enabled';
  process.env.GITHUB_ROLLOUT_CONTROLLER = pin;
  t.after(() => {
    delete process.env.GUARD_MODE;
    delete process.env.STORE_REVIEW_WATCH;
    delete process.env.GITHUB_ROLLOUT_CONTROLLER;
  });
}

function held() {
  const f = fixture();
  const prior = { sha: 'd'.repeat(40), version: '1.0.4', build: 1701, purchases: true };
  const notes = 'd'.repeat(64);
  const store = { play: { en: 'Sync', de: 'Listen' }, 'app_store': { en: 'Update', de: 'Neu' } };
  const row = { version: '1.0.6', build: 1717, sha: '070d924abd7c'.padEnd(40, '1'), from: prior.sha, store,
    identity: '8'.repeat(64), attempt: '1', run: '40000000707', purchases: true, artifact: '801',
    ipa: '1'.repeat(64), aab: '2'.repeat(64), startup: '3'.repeat(64), web: '4'.repeat(64), archive: '5'.repeat(64),
    notes, observed: { at, apple: 'ready', play: 'managed' }, phase: 'submit-play', attemptedAt: at - 600000,
    probe: { job: '40001000000', done: true }, pushed: at, seen: at, fallback: at, lease: at, reminded: at };
  row.verification = '40000000707:1:' + row.sha;
  const state = { schema: 1, active: row.run, last: prior, releases: { [row.run]: row },
    requests: {}, incidents: {}, health: { checked: ['1.0.6+1717'], at, issues: 0 } };
  const input = { action: 'owner-rollout', run: row.run, identity: row.identity, quality: true, notes, rollout: label,
    evidence: { store: structuredClone(store), from: prior.sha, notes, commits: [row.sha] },
    snapshot: { apple: { state: 'ready', live: prior.version, 'live_build': prior.build },
      play: { state: 'managed', 'live_build': null } } };
  const client = key => key === 'state' ? () => ({ encoding: 'base64', content: Buffer.from(JSON.stringify(state)).toString('base64') }) : f.read;
  const ops = { ...f.who, environment: 'ops' };
  const accept = (before = () => {}) => acceptOwner(f.who, input, client, (_, apply) => {
    before(row, state);
    return apply(state);
  }, () => now);
  requestRollout(row, at);
  return { ...f, input, row, state, ops, accept };
}

test('only an eligible first-attempt health check reserves one pending rollout', t => {
  setup(t);
  const { row, state, who, ops } = held();
  assert.equal(ownerTarget(state, at), row);
  assert.equal(nextDispatch(state, at), true);
  assert.equal(reserve(state, row, at), true);
  assert.equal(nextDispatch(state, at + 1), false);
  for (const key of ['pushed', 'seen', 'fallback', 'reminded', 'lease']) assert(!row[key]);
  for (const patch of [{ 'actor_id': '17020705' }, { 'run_id': row.probe.job }, { 'run_attempt': '2' },
    { environment: 'release' }, { 'event_name': 'workflow_run' }, { sha: 'not-main' }]) {
    assert.equal(reserveOwner(state, { ...ops, ...patch }, 'watch-v1', at), undefined);
  }
  assert.equal(reserveOwner(state, ops, 'other', at), undefined);
  state.incidents.crash = { kind: 'error', status: 'pending', version: row.version, build: row.build };
  assert.equal(reserveOwner(state, ops, 'watch-v1', at), undefined);
  delete state.incidents.crash;
  assert.equal(reserveOwner(state, ops, 'watch-v1', at), label);
  assert.equal(reserveOwner(state, ops, 'watch-v1', at), undefined);
  assert.equal(nextDispatch(state, now), false);
  assert.equal(ownerPlan(state, who, label, now).candidate.launchPrices, false);
  assert.throws(() => releaseDecision(state, { action: 'approve', identity: row.identity,
    rollout: row.rolloutRequest.challenge }, now), Refusal);
  assert.equal(row.status, 'pending');
  assert(!row.rollout);
});

test('refuse changes between the GitHub read and a concurrent state update', async t => {
  setup(t);
  for (const edit of [
    r => r.aab = '0'.repeat(64), r => r.ipa = '0'.repeat(64), r => r.startup = '0'.repeat(64),
    r => r.archive = '0'.repeat(64), r => r.web = '0'.repeat(64), r => r.store.play.de += '!',
    r => r.store.app_store.en += '!', r => r.from = head, r => r.purchases = false, r => r.run += '1',
    r => r.approvedAt = now + 1, r => r.phase = 'release-apple', r => r.retryAllowed = 'submit-play',
    r => r.observed.at++, r => r.pausedAt = now, r => r.ownerReview.scope = 'other',
    r => { r.ownerReview.challenge = r.rolloutRequest.challenge = 'z'.repeat(32); },
    r => r.ownerReview.at++, (_, s) => s.health.checked = [], (_, s) => s.active = 'other',
  ]) {
    const { state, row, ops, accept } = held();
    assert.equal(reserveOwner(state, ops, 'watch-v1', at), label);
    await assert.rejects(accept(edit), Refusal, String(edit));
    assert(!row.rollout);
    assert.equal(row.status, 'pending');
  }
});

test('expired, failed and rejected reservations require fresh observations before another GitHub run', t => {
  setup(t);
  for (const conclusion of ['cancelled', 'failure', 'timed_out', 'action_required', 'expired']) {
    const { state, row, who, ops, run } = held();
    assert.equal(reserveOwner(state, ops, 'watch-v1', at), label);
    const old = row.rolloutRequest.challenge;
    run.conclusion = conclusion;
    assert.equal(stopOwner(state, now, { ...run, 'run_attempt': 2 }), false);
    assert.equal(stopOwner(state, now, { ...run, 'head_sha': pin }), false);
    assert.equal(stopOwner(state, now, { ...run, conclusion: 'success' }), false);
    const expiry = at + 20 * 60000;
    assert.equal(stopOwner(state, expiry - 1), false);
    assert.equal(stopOwner(state, expiry, conclusion === 'expired' ? undefined : run), true);
    assert.notEqual(row.rolloutRequest.challenge, old);
    assert(!row.ownerReview && row.resume);
    assert.throws(() => ownerPlan(state, who, label, now), Refusal);
    const recheck = { action: 'approve', identity: row.identity, resume: row.resume };
    assert.throws(() => releaseDecision(state, { ...recheck, resume: old }, expiry), Refusal);
    releaseDecision(state, recheck, expiry);
    assert.equal(watching(state), row);
    assert(!row.rollout && !row.rolloutRequest && !row.resume);
    assert.throws(() => releaseDecision(state, recheck, expiry), Refusal);
  }
});

test('a stopped Play handoff can recheck both stores but cannot revive the spent approval', async t => {
  setup(t);
  const { state, row, ops, accept, who } = held();
  assert.equal(reserveOwner(state, ops, 'watch-v1', at), label);
  const original = row.ownerReview;
  await accept();
  const release = { action: 'advance', identity: row.identity, notes: row.notes, apple: 'ready', play: 'live' };
  assert.throws(() => requireOwnerJob(row, who, release, now), Refusal);
  requireOwnerJob(row, who, release, now, original);
  const end = at + 20 * 60000;
  assert.throws(() => requireOwnerJob(row, who, release, end, original), Refusal);
  assert.equal(stopOwner(state, end), true);
  assert(!row.playBatchPendingAt);
  releaseDecision(state, { action: 'approve', identity: row.identity, resume: row.resume }, end);
  assert.throws(() => requireOwnerJob(row, who, release, end), Refusal);
  const bot = { ...ops, 'run_id': '40001000002' };
  assert.equal(startWatch(state, bot, 'watch-v1', end).awaitingPlay, true);
  const report = finishWatch(state, bot, { identity: row.identity, apple: 'ready', play: 'managed' }, end);
  assert.equal(report.paused, true);
  assert(!row.rollout && !row.recheckHeld && !row.ownerReview);
  assert.equal(ownerTarget(state, end), row);
  assert.throws(() => ownerPlan(state, who, label, end), Refusal);
});

test('a malformed or removed controller cannot silently switch a decision to the inbox', t => {
  setup(t);
  process.env.GITHUB_ROLLOUT_CONTROLLER = 'invalid';
  const { state, row } = held();
  assert.equal(row.rolloutRequest.controller, null);
  delete process.env.GITHUB_ROLLOUT_CONTROLLER;
  assert(!ownerTarget(state, now));
  assert.throws(() => releaseDecision(state, { action: 'approve', identity: row.identity,
    rollout: row.rolloutRequest.challenge }, now), Refusal);
});
