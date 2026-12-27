import { strict as assert } from 'node:assert';
import process from 'node:process';
import { test } from 'node:test';
import { inboxReleases } from '../api/inbox.js';
import { planSignals } from '../api/signals.js';
import { nextDispatch } from '../lib/attention.mjs';
import { reserve } from '../lib/dispatch.mjs';
import { owner } from '../lib/github.mjs';
import { deliverPush, fallbackNotice, notices, recordNotices, reserveNotices } from '../lib/notify.mjs';
import { ownerExpired, stopOwner } from '../lib/owner-rollout.mjs';
import { progress } from '../lib/progress.mjs';
import { advance, planWork, releaseDecision } from '../lib/publication.mjs';
import { expireRead, finishWatch, readExpired, readTicket, retryRead, startWatch, watching } from '../lib/review-watch.mjs';
import { rolloutAllowed, scope } from '../lib/rollout.mjs';

const now = 1798401892575;
const minute = 60000;
const identity = 'a'.repeat(64);
const notes = 'd'.repeat(64);
const held = { apple: 'review', play: 'managed' };
const failed = failure => ({ unavailable: true, failure });
const job = n => ({ 'actor_id': '371076044', 'event_name': 'repository_dispatch',
  'run_id': String(n), 'run_attempt': '1', sha: 'b'.repeat(40) });
function fixture() {
  process.env.GUARD_MODE = 'ship';
  process.env.STORE_REVIEW_WATCH = 'enabled';
  const row = { identity, notes, run: '101', sha: 'c'.repeat(40), version: '1.0.7', build: 1748,
    status: 'approved', reviewOnly: true, phase: 'submit-play', started: now - 60 * minute,
    approvedAt: now - 45 * minute, approvedBy: owner, attemptedAt: now - 43 * minute,
    store: { app_store: { de: 'Neu', en: 'New' }, play: { de: 'Neu', en: 'New' } },
    observed: { ...held, at: now - 4 * minute } };
  const s = { active: row.run, releases: { 101: row }, requests: {}, incidents: {}, devices: [] };
  function send(n, at, report) {
    assert.equal(startWatch(s, job(n), 'watch-v1', at).identity, identity);
    return finishWatch(s, job(n), { identity, ...report }, at);
  }
  return { s, row, send };
}

for (const [failure, offsets] of [['temporary', [2, 5, 10]], ['forbidden', [5, 15, 30]]]) {
  test(failure + ' checks use three deadlines and one actionable alert, without publication rights', async () => {
    const { s, row, send } = fixture();
    let at = now;
    for (const [i, offset] of offsets.entries()) {
      const due = now + offset * minute;
      assert.deepEqual(send(i + 1, at, failed(failure)), { received: true, paused: false, retryAt: due });
      assert.equal(progress(s, at)[0].nextRead, due);
      assert.equal(planWork(s), null);
      assert.equal(rolloutAllowed(row), false);
      assert.throws(() => advance(s, { ...held, quality: true, identity, notes }, at), /Approval required/);
      assert.equal(reserveNotices(s, null, at), null);
      assert.equal(nextDispatch(s, due - 1), false);
      assert.throws(() => startWatch(s, job(i + 2), 'watch-v1', due - 1), /Wait for/);
      assert(reserve(s, row, due));
      assert.equal(reserve(s, row, due), false);
      at = due;
    }
    assert.deepEqual(send(4, at, failed(failure)), { received: true, paused: true });
    assert.equal(row.status, 'pending');
    assert.equal(nextDispatch(s, at + 60 * minute), false);
    assert.equal(row.retryAllowed, undefined);
    const { batch } = reserveNotices(s, null, at);
    const alerts = notices(batch);
    assert.equal(alerts.length, 1);
    assert.match(alerts[0].title, /1748.*Store checks paused/);
    assert.match(alerts[0].body, /Retry store checks/);
    recordNotices(s, batch, [], at);
    assert.equal(reserveNotices(s, null, at + 180 * minute), null);
    const [card] = await inboxReleases(s, () => assert.fail(), () => at);
    assert.equal(card.readTicket, '4-1-' + at);
    assert.equal(card.playForm, undefined);
  });
}

test('a slower failure cannot be shortened by another kind, and recovery keeps the original approval', () => {
  const { s, row, send } = fixture();
  const initial = structuredClone(row);
  send(1, now, failed('forbidden'));
  assert.equal(send(2, now + 5 * minute, failed('temporary')).retryAt, now + 15 * minute);
  assert.deepEqual(send(3, now + 15 * minute, held), { received: true, paused: false });
  assert.equal(watching(s), row);
  assert.equal(row.status, initial.status);
  assert.equal(row.approvedAt, initial.approvedAt);
  assert.equal(row.attemptedAt, initial.attemptedAt);
  assert.equal(row.watchFailures, undefined);
  assert.equal(row.reader, undefined);
  assert.equal(row.rollout, undefined);
  assert.equal(row.reviewMs, undefined);
  assert.equal(send(4, now + 19 * minute, failed('temporary')).retryAt, now + 21 * minute);
});

test('an explicit denial stops on the first read, and a manual recheck can only observe once', () => {
  const { s, row, send } = fixture();
  assert.equal(send(1, now, failed('access')).paused, true);
  assert.match(notices(reserveNotices(s, null, now).batch)[0].body, /permissions/);
  const body = { action: 'retry-read', identity, ticket: readTicket(s) };
  assert.throws(() => releaseDecision(s, { action: 'approve', identity }, now), /Retry store checks/);
  for (const patch of [{ ticket: 'stale' }, { identity: 'other' }, { action: 'approve' }, { play: {} },
    { rollout: 'x' }, { resume: 'x' }]) {
    assert.throws(() => retryRead(s, { ...body, ...patch }, now), /Refresh/);
  }
  assert.deepEqual(retryRead(s, body, now + 1), { status: 'checking' });
  assert.equal(nextDispatch(s, now + 1), true);
  assert.throws(() => retryRead(s, body, now + 2), /Refresh/);
  assert.equal(send(2, now + 3, failed('temporary')).paused, true);
  assert.equal(row.reader, undefined);
  assert.throws(() => retryRead(s, body, now + 4), /Refresh/);
  retryRead(s, { ...body, ticket: readTicket(s) }, now + 5);
  assert.equal(send(3, now + 6, held).paused, false);
  assert.equal(watching(s), row);
  assert.equal(row.rollout, undefined);
  assert.equal(row.retryAllowed, undefined);
});

test('the earlier two-failure pause needs an exact owner click and cannot turn into a rollout approval', () => {
  const { s, row, send } = fixture();
  send(1, now - 4 * minute, { unavailable: true });
  send(2, now, { unavailable: true });
  delete row.probe.scope;
  delete row.probe.by;
  assert.equal(readTicket(s), '2-1-' + now);
  const { batch } = reserveNotices(s, null, now);
  assert.match(notices(batch)[0].body, /Retry store checks/);
  recordNotices(s, batch, [], now);
  assert.equal(reserveNotices(s, null, now + 150 * minute), null);
  for (const patch of [{ approvedBy: 1 }, { pausedAt: now }, { watchFailures: 1 }, { retryRequired: true },
    { observed: { apple: 'ready', play: 'absent' } }, { attention: ['Rejected'] }, { attemptedAt: now },
    { rolloutRequest: {} }, { rollout: {} }, { reviewOnly: false }, { probe: {} }]) {
    assert.equal(readTicket({ ...s, releases: { 101: { ...row, ...patch } } }), undefined);
  }
  retryRead(s, { action: 'retry-read', identity, ticket: readTicket(s) }, now + 1);
  assert.equal(send(3, now + 2, { apple: 'ready', play: 'managed' }).paused, true);
  assert(row.rolloutRequest);
  assert.equal(row.rollout, undefined);
  assert.equal(readTicket(s), undefined);
  assert.equal(s.web, undefined);
});

test('a lost dispatch or missing callback charges one attempt and expires the old job', () => {
  for (const started of [false, true]) {
    const { s, row, send } = fixture();
    const { retryAt } = send(1, now, failed('forbidden'));
    assert(reserve(s, row, retryAt));
    if (started) startWatch(s, job(2), 'watch-v1', retryAt);
    const last = retryAt + 6 * minute;
    assert.equal(reserve(s, row, last), false);
    assert.equal(readExpired(s, last), false);
    assert.equal(readExpired(s, last + 1), true);
    assert.equal(expireRead(s, last + 1).retryAt, now + 15 * minute);
    assert.equal(expireRead(s, last + 1), undefined);
    assert.equal(row.watchFailures, 2);
    assert.throws(() => finishWatch(s, job(2), { identity, ...held }, last + 1), /expired/);
    assert.equal(nextDispatch(s, last + 2), false);
    assert.equal(send(3, now + 15 * minute, held).paused, false);
    assert.equal(row.watchFailures, undefined);
  }
});

test('the production plan cannot request submission or publisher credentials during an outage', () => {
  const { s, row, send } = fixture();
  const { retryAt } = send(1, now, failed('temporary'));
  const input = { rows: [], protocol: 'watch-v1' };
  const idle = { received: true, requestReview: false, watch: null };
  for (const kind of ['schedule', 'workflow_run', 'workflow_dispatch']) {
    assert.deepEqual(planSignals(s, { ...job(2), 'event_name': kind }, input, retryAt), idle);
  }
  for (const change of [{ approvedBy: 1 }, { approvedAt: now }, { attempt: 9 }, { notes: 'b'.repeat(64) },
    { sha: 'e'.repeat(40) }, { artifact: '10' }, { retryRequired: true }, { pausedAt: now }]) {
    const copy = structuredClone(s);
    Object.assign(copy.releases[101], change);
    assert.equal(nextDispatch(copy, retryAt), false);
    assert.deepEqual(planSignals(copy, job(2), input, retryAt), idle);
  }
  delete process.env.STORE_REVIEW_WATCH;
  assert.deepEqual(planSignals(s, job(2), input, retryAt), idle);
  process.env.STORE_REVIEW_WATCH = 'enabled';
  process.env.GUARD_MODE = 'gate';
  assert.deepEqual(planSignals(s, job(2), input, retryAt), idle);
  process.env.GUARD_MODE = 'ship';
  const plan = planSignals(s, job(2), input, retryAt);
  assert.deepEqual(plan, { ...idle, watch: { identity, version: row.version, build: row.build, notes: row.store.app_store } });
  assert.throws(() => planSignals(s, job(3), input, retryAt), /Wait for/);
  assert.throws(() => finishWatch(s, job(2), { identity, ...held, ...failed('temporary') }, retryAt), /Invalid/);
  assert.throws(() => finishWatch(s, job(2), { identity, ...failed('private text') }, retryAt), /Invalid/);
  finishWatch(s, job(2), { identity, ...failed('access') }, retryAt);
  assert.deepEqual(planSignals(s, job(3), input, retryAt + 1), idle);
});

test('an owner pause or regression stops monitoring, including a late signed result', () => {
  for (const changed of [null, { apple: 'review', play: 'absent' }, { apple: 'ready', play: 'review' },
    { apple: 'blocked', play: 'managed' }]) {
    const { s, row, send } = fixture();
    const { retryAt } = send(1, now, failed('temporary'));
    startWatch(s, job(2), 'watch-v1', retryAt);
    if (changed) {
      assert.equal(finishWatch(s, job(2), { identity, ...changed }, retryAt + 1).paused, true);
    } else {
      releaseDecision(s, { identity, action: 'pause' }, retryAt + 1);
      assert.throws(() => finishWatch(s, job(2), { identity, ...held }, retryAt + 2), /expired/);
    }
    assert.equal(row.status, 'pending');
    assert.equal(row.reader, undefined);
    assert.equal(readTicket(s), undefined);
    assert.equal(nextDispatch(s, retryAt + 600000), false);
    assert.equal(row.rolloutRequest, undefined);
  }
});

test('a retry cannot extend the GitHub rollout deadline', () => {
  const { s, row, send } = fixture();
  const reservedAt = now - 18 * minute;
  row.approvedAt = row.playBatchPendingAt = now - minute;
  row.rollout = { github: '111', by: owner, at: row.approvedAt, scope: scope(row), reservedAt };
  const { retryAt } = send(112, now, failed('forbidden'));
  assert.equal(rolloutAllowed(row), false);
  assert.equal(ownerExpired(row, now), false);
  assert.equal(ownerExpired(row, retryAt), true);
  assert.equal(stopOwner(s, retryAt), true);
  assert.equal(row.reader, undefined);
  assert.equal(row.status, 'pending');
  assert.equal(rolloutAllowed(row), false);
  assert.equal(readTicket(s), undefined);
  assert.equal(startWatch(s, job(113), 'watch-v1', retryAt), null);
});

test('a quota stop uses the private fallback only if every push failed or no device is paired', async () => {
  for (const devices of [[], [{ id: 'expired' }], [{ id: 'expired' }, { id: 'ok' }]]) {
    const { s, row, send } = fixture();
    s.devices = devices;
    assert.equal(send(1, now, failed('quota')).paused, true);
    const { batch } = reserveNotices(s, null, now);
    const failedIds = await deliverPush(batch, devices, d => d.id === 'expired' ?
      Promise.reject(Object.assign(new Error(), { statusCode: 410 })) : Promise.resolve());
    const accepted = devices.some(d => d.id === 'ok');
    assert.equal(batch[0].type, accepted ? 'push' : 'fallback');
    if (!accepted) assert.match(fallbackNotice(batch), /1748.*Play quota.*Retry store checks/);
    recordNotices(s, batch, failedIds, now);
    assert.equal(s.devices.length, Number(accepted));
    assert.equal(row.fallback === now, !accepted);
    assert.equal(reserveNotices(s, null, now + 150 * minute), null);
  }
});
