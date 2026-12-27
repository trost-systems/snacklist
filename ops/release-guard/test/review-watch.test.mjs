import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import process from 'node:process';
import { finishWatch, startWatch, watching } from '../lib/review-watch.mjs';
import { advance, releaseDecision } from '../lib/publication.mjs';

const now = 1797804484000;
const identity = 'a'.repeat(64);
const who = { 'event_name': 'repository_dispatch', 'actor_id': '371076044', sha: 'b'.repeat(40),
  'run_id': '100100', 'run_attempt': '1' };
const protocol = 'watch-v1';
const pair = { identity, apple: 'ready', play: 'managed' };

function state() {
  process.env.GUARD_MODE = 'ship';
  process.env.STORE_REVIEW_WATCH = 'enabled';
  return { active: '101', releases: { 101: {
    identity, version: '1.0.6', build: 1717, status: 'approved', phase: 'submit-play',
    approvedAt: now - 100, attemptedAt: now - 50, store: { app_store: { de: 'Neu', en: 'New' },
      play: { de: 'Neu', en: 'New' } },
    pushed: 123, seen: 123, reminded: 123, fallback: 123,
  } } };
}

test('a single-candidate watch stops on another identity, even with the same build', () => {
  const s = state();
  for (const setting of [identity.slice(1), 'b'.repeat(64), '1717', identity + ' ', '']) {
    process.env.STORE_REVIEW_WATCH = setting;
    assert.equal(startWatch(s, who, protocol, now), null);
    assert.equal(s.releases[101].probe, undefined);
  }
  process.env.STORE_REVIEW_WATCH = identity;
  assert.equal(startWatch(s, who, protocol, now).identity, identity);
  s.releases[101].identity = 'b'.repeat(64);
  assert.equal(watching(s), null);
  assert.throws(() => finishWatch(s, who, pair, now + 1), /expired/);
  s.releases[101].identity = identity;
  assert.equal(finishWatch(s, who, { identity, apple: 'review', play: 'managed' }, now + 2).paused, false);
  process.env.GUARD_MODE = 'gate';
  assert.equal(watching(s), null);
});

test('only an opted-in, guard-dispatched check after the Play write can begin a watch', () => {
  for (const change of [
    { phase: 'qualified' }, { phase: 'submit-apple' }, { phase: 'release-apple' },
    { status: 'pending' }, { status: 'complete' }, { attemptedAt: null },
    { pausedAt: now }, { retryRequired: true }, { retryAllowed: 'submit-play' },
    { approvedAt: now }, { rollout: {} },
  ]) {
    const s = state();
    Object.assign(s.releases[101], change);
    assert.equal(startWatch(s, who, protocol, now), null);
  }
  for (const change of [{ 'run_attempt': '' }, { 'actor_id': '17020705' }, { 'event_name': 'workflow_run' },
    { 'event_name': 'schedule' }, { 'run_id': '-1' }]) {
    assert.equal(startWatch(state(), { ...who, ...change }, protocol, now), null);
  }
  const s = state();
  assert.throws(() => startWatch(s, who, undefined, now), /current review monitor/);
  process.env.GUARD_MODE = 'gate';
  assert.equal(watching(s), null);
  process.env.GUARD_MODE = 'ship';
  delete process.env.STORE_REVIEW_WATCH;
  assert.equal(watching(s), null);
});

test('both review orders wait without changing authority, then alert once and stop', () => {
  for (const states of [
    [['review', 'review'], ['review', 'managed']],
    [['ready', 'absent'], ['ready', 'review']],
  ]) {
    const s = state();
    const row = s.releases[101];
    let i = 0;
    for (const [apple, play] of [...states, ['ready', 'managed']]) {
      const current = { ...who, 'run_id': String(100100 + i++) };
      const at = now + i * 120000;
      assert.deepEqual(startWatch(s, current, protocol, at),
        { identity, version: row.version, build: row.build, notes: row.store.app_store });
      const response = finishWatch(s, current, { identity, apple, play, operation: 'web', grant: identity }, at + 1);
      assert.deepEqual(response, { received: true, paused: play === 'managed' && apple === 'ready' });
      assert.equal(row.phase, 'submit-play');
      assert.equal(row.attemptedAt, now - 50);
      assert.equal(row.approvedAt, now - 100);
      assert.equal(s.web, undefined);
      assert.equal(row.retryAllowed, undefined);
    }
    assert.equal(row.status, 'pending');
    // A missing Play submission after Apple is ready counts against our
    // own budget. Only measured review intervals can be deducted.
    assert.equal(row.reviewMs, states[0][1] === 'absent' ? 120000 : 240000);
    assert.equal(watching(s), null);
    assert.match(row.attention[0], /Both stores approved/);
    assert.match(row.rolloutRequest.challenge, /^[\w-]{32}$/);
    assert.equal(row.rollout, undefined);
    for (const key of ['pushed', 'seen', 'reminded', 'fallback']) assert.equal(row[key], undefined);
    assert.throws(() => finishWatch(s, who, pair, now+400000), /expired/);
  }
});

test('observations expire and are bound to one candidate, run, attempt, workflow and phase', () => {
  const s = state();
  startWatch(s, who, protocol, now);
  for (const change of [{ 'run_id': '100099' }, { 'run_attempt': '2' }, { sha: 'd'.repeat(40) }, { 'actor_id': '17020705' }]) {
    assert.throws(() => finishWatch(s, { ...who, ...change }, pair, now), /expired/);
  }
  assert.throws(() => finishWatch(s, who, { ...pair, identity: 'other' }, now), /expired/);
  assert.throws(() => finishWatch(s, who, pair, now - 1), /expired/);
  assert.throws(() => finishWatch(s, who, pair, now + 360001), /expired/);
  assert.throws(() => finishWatch(s, who, { ...pair, play: 'live' }, now), /Invalid/);
  assert.throws(() => startWatch(s, who, protocol, now), /already started/);
  const retry = { ...who, 'run_attempt': '2' };
  startWatch(s, retry, protocol, now);
  assert.throws(() => startWatch(s, who, protocol, now), /already started/);
  assert.throws(() => finishWatch(s, who, pair, now), /expired/);
  finishWatch(s, retry, { ...pair, play: 'review' }, now);
  assert.throws(() => finishWatch(s, retry, pair, now), /expired/);
  const next = { ...who, 'run_id': '100101' };
  startWatch(s, next, protocol, now + 1);
  s.releases[101].attemptedAt++;
  assert.throws(() => finishWatch(s, next, pair, now + 1), /expired/);
  s.releases[101].status = 'pending';
  assert.throws(() => finishWatch(s, next, pair, now + 1), /expired/);
  assert.equal(s.web, undefined);
});

function approved() {
  const s = state();
  const row = s.releases[101];
  row.notes = 'd'.repeat(64);
  startWatch(s, who, protocol, now);
  assert.throws(() => finishWatch(s, who, { ...pair, play: 'reported' }, now + 1), /Invalid/);
  finishWatch(s, who, pair, now + 2);
  releaseDecision(s, { action: 'approve', identity, rollout: row.rolloutRequest.challenge }, now + 3);
  return { s, row };
}
const job = n => ({ ...who, 'run_id': String(Number(who.run_id) + n) });
function distributing() {
  const { s, row } = approved();
  Object.assign(row, { phase: 'release-apple', attemptedAt: now + 5, playReportedAt: now + 4, publicCheck: {} });
  return { s, row };
}
test('slow Apple distribution only wakes the publisher when both providers report the release', () => {
  const { s, row } = distributing();
  const consent = structuredClone(row.rollout);
  const result = { identity, play: 'reported', apple: 'processing' };
  const target = startWatch(s, job(1), protocol, now + 6);
  assert.equal(target.awaitingPlay, true);
  assert.equal(target.awaitingApple, true);
  assert.equal(finishWatch(s, job(1), result, now + 7).paused, false);
  assert.equal(row.publicCheck, undefined);
  assert.equal(watching(s), row);
  assert.equal(s.web, undefined);
  startWatch(s, job(2), protocol, now + 10);
  assert.throws(() => finishWatch(s, job(2), { ...result, apple: 'live' }, now + 11));
  assert.equal(finishWatch(s, job(2), { ...result, apple: 'reported' }, now + 12).paused, false);
  assert.equal(watching(s), null);
  assert.equal(row.phase, 'release-apple');
  assert.deepEqual(row.rollout, consent);
  assert.equal(s.web, undefined);
  assert.throws(() => finishWatch(s, job(2), result, now + 13));
});

test('a distribution outage needs a protected check of the same rollout before monitoring resumes', () => {
  const { s, row } = distributing();
  const consent = structuredClone(row.rollout);
  for (const n of [1, 2]) {
    startWatch(s, job(n), protocol, now + 5 + n);
    assert.equal(finishWatch(s, job(n), { identity, unavailable: true }, now + 6 + n).paused, n === 2);
  }
  const report = { identity, notes: row.notes, quality: true, apple: 'processing', play: 'live' };
  assert.throws(() => advance(s, report, now + 9), /Approval/);
  assert.throws(() => releaseDecision(s, { action: 'approve', identity }, now + 10), /pause/);
  releaseDecision(s, { action: 'approve', identity, resume: row.resume }, now + 11);
  assert.equal(watching(s), null);
  assert.throws(() => advance(s, { ...report, quality: false }, now + 12), /Quality/);
  for (const changed of [{ done: false }, { attempt: now }, { phase: 'submit-play' }, { rolloutAt: now }]) {
    const copy = structuredClone(s);
    Object.assign(copy.releases[101].probe, changed);
    advance(copy, report, now + 12);
    assert.equal(watching(copy), null);
  }
  for (const changed of [{ apple: 'ready' }, { play: 'managed' }, { apple: 'blocked' }]) {
    const copy = structuredClone(s);
    advance(copy, { ...report, ...changed }, now + 12);
    assert.equal(watching(copy), null);
  }
  assert.deepEqual(advance(s, report, now + 13), { step: 'wait' });
  assert.equal(watching(s), row);
  assert.equal(row.watchFailures, undefined);
  assert.equal(row.attemptedAt, now + 5);
  assert.equal(row.retryAllowed, undefined);
  assert.equal(startWatch(s, job(3), protocol, now + 14).awaitingApple, true);
  finishWatch(s, job(3), { identity, apple: 'reported', play: 'reported' }, now + 15);
  assert.equal(watching(s), null);
  assert.equal(row.phase, 'release-apple');
  assert.deepEqual(row.rollout, consent);
  assert.equal(s.web, undefined);
});

test('one confirmed access failure during distribution needs the same protected recovery', () => {
  const { s, row } = distributing();
  startWatch(s, job(1), protocol, now + 6);
  const denied = { identity, unavailable: true, failure: 'access' };
  assert.equal(finishWatch(s, job(1), denied, now + 7).paused, true);
  assert.equal(row.watchFailures, 1);
  assert.equal(watching(s), null);
  assert.throws(() => releaseDecision(s, { action: 'approve', identity }, now + 8), /pause/);
  releaseDecision(s, { action: 'approve', identity, resume: row.resume }, now + 9);
  assert.equal(watching(s), null);
  const report = { identity, notes: row.notes, quality: true, apple: 'processing', play: 'live' };
  assert.deepEqual(advance(s, report, now + 10), { step: 'wait' });
  assert.equal(watching(s), row);
  assert.equal(row.probe.readFailed, undefined);
  assert.equal(row.retryAllowed, undefined);
  assert.equal(s.web, undefined);
});

test('an unconfirmed release or conflicting Play status pauses without authorizing another write', () => {
  for (const [apple, play] of [['ready', 'reported'], ['processing', 'managed'], ['blocked', 'reported']]) {
    const { s, row } = distributing();
    const after = row.attemptedAt + 30 * 60000;
    startWatch(s, job(1), protocol, after);
    assert.equal(finishWatch(s, job(1), { identity, apple, play }, after + 1).paused, true);
    assert.equal(row.status, 'pending');
    assert.equal(row.retryAllowed, undefined);
    assert.equal(row.phase, 'release-apple');
    assert.equal(s.web, undefined);
  }
  const { s, row } = approved();
  startWatch(s, job(1), protocol, now + 4);
  assert.throws(() => finishWatch(s, job(1), { identity, apple: 'reported', play: 'reported' }, now + 5));
  row.phase = 'release-apple';
  row.attemptedAt = now + 6;
  assert.throws(() => finishWatch(s, job(1), { identity, apple: 'reported', play: 'reported' }, now + 7));
});

test('after owner approval wait for Play to report publication before requesting the full protected check', () => {
  const { s, row } = approved();
  const consent = structuredClone(row.rollout);
  assert.equal(startWatch(s, job(1), protocol, now + 4).awaitingPlay, true);
  assert.equal(finishWatch(s, job(1), pair, now + 5).paused, false);
  assert.equal(watching(s), row);
  assert.equal(row.playReportedAt, undefined);
  startWatch(s, job(2), protocol, now + 6);
  assert.throws(() => finishWatch(s, job(2), { ...pair, play: 'live' }, now + 7));
  assert.equal(finishWatch(s, job(2), { ...pair, play: 'reported' }, now + 8).paused, false);
  assert.equal(row.playReportedAt, now + 8);
  assert.equal(watching(s), null);
  assert.equal(row.phase, 'submit-play');
  assert.equal(row.observed.play, 'reported');
  assert.deepEqual(row.rollout, consent);
  assert.equal(s.web, undefined);
});
test('a regression invalidates rollout and a probe started before a pause cannot confirm publication', () => {
  for (const change of [{ apple: 'review' }, { play: 'absent' }, { play: 'blocked' }, { play: 'review' }]) {
    const { s, row } = approved();
    startWatch(s, job(1), protocol, now + 4);
    assert.equal(finishWatch(s, job(1), { ...pair, ...change }, now + 5).paused, true);
    assert.equal(row.status, 'pending');
    assert.equal(row.rollout, undefined);
    assert.equal(row.playReportedAt, undefined);
  }
  const { s, row } = approved();
  startWatch(s, job(1), protocol, now + 4);
  releaseDecision(s, { action: 'pause', identity }, now + 5);
  releaseDecision(s, { action: 'approve', identity, resume: row.resume }, now + 6);
  assert.throws(() => finishWatch(s, job(1), { ...pair, play: 'reported' }, now + 7), /expired/);
  assert.equal(row.playReportedAt, undefined);
});
test('a transient outage can be retried after rollout only by confirming the current pause', () => {
  const { s, row } = approved();
  for (let n = 1; n <= 2; n++) {
    startWatch(s, job(n), protocol, now + 2*n + 3);
    finishWatch(s, job(n), { identity, unavailable: true }, now + 2*n + 4);
  }
  assert.equal(row.status, 'pending');
  assert.throws(() => releaseDecision(s, { action: 'approve', identity }, now + 9), /pause/);
  releaseDecision(s, { action: 'approve', identity, resume: row.resume }, now + 10);
  assert.equal(watching(s), row);
});

test('one outage recovers, repeated failures pause, a resumed check re-reads both stores', () => {
  const s = state();
  const row = s.releases[101];
  const send = (n, data) => {
    const job = { ...who, 'run_id': String(n) };
    startWatch(s, job, protocol, now + n);
    return finishWatch(s, job, { ...pair, ...data }, now + n).paused;
  };
  assert.equal(send(1, { unavailable: true }), false);
  assert.equal(send(2, { apple: 'review' }), false);
  assert.equal(send(3, { unavailable: true }), false);
  assert.equal(send(4, { unavailable: true }), true);
  assert.match(row.attention[0], /Two review/);
  releaseDecision(s, { action: 'approve', identity }, now + 20);
  assert.equal(startWatch(s, who, protocol, now + 21), null);
  assert.equal(row.retryAllowed, undefined);
});

test('only a fresh protected wait after an outage can restore observation for this approval', () => {
  const s = state();
  const row = s.releases[101];
  row.notes = 'd'.repeat(64);
  const report = { identity, notes: row.notes, quality: true, apple: 'review', play: 'managed' };
  function unavailable(n) {
    const job = { ...who, 'run_id': String(n) };
    startWatch(s, job, protocol, now + n);
    return finishWatch(s, job, { identity, unavailable: true }, now + n).paused;
  }
  assert.equal(unavailable(1), false);
  assert.equal(unavailable(2), true);
  assert.throws(() => advance(s, report, now + 3), /Approval/);
  releaseDecision(s, { action: 'approve', identity }, now + 4);
  assert.equal(watching(s), null);
  assert.throws(() => advance(s, { ...report, quality: false }, now + 5), /Quality/);
  assert.throws(() => advance(s, { ...report, notes: 'other' }, now + 5), /Approval/);
  assert.equal(watching(s), null);
  for (const change of [{ play: 'absent' }, { apple: 'ready' }, { play: 'blocked' }]) {
    const copy = structuredClone(s);
    advance(copy, { ...report, ...change }, now + 5);
    assert.equal(watching(copy), null);
  }
  assert.deepEqual(advance(s, report, now + 6), { step: 'wait' });
  assert.equal(watching(s), row);
  assert.equal(row.phase, 'submit-play');
  assert.equal(row.approvedAt, now + 4);
  assert.equal(row.attemptedAt, now - 50);
  assert.equal(row.retryAllowed, undefined);
  assert.equal(s.web, undefined);
  assert.equal(unavailable(7), false);
  const next = { ...who, 'run_id': '8' };
  startWatch(s, next, protocol, now + 8);
  assert.equal(finishWatch(s, next, pair, now + 9).paused, true);
  assert.match(row.attention[0], /Both stores approved/);
  assert.equal(watching(s), null);
  // The earlier recovery confirmation cannot authorize this rollout.
  assert.equal(row.watchApproval, now + 4);
  assert.throws(() => releaseDecision(s, { action: 'approve', identity }, now + 10), /rollout request/);
  assert.equal(row.status, 'pending');
  assert.equal(row.rollout, undefined);
  assert.equal(watching(s), null);
  releaseDecision(s, { action: 'approve', identity, rollout: row.rolloutRequest.challenge }, now + 11);
  assert.equal(row.rollout.at, now + 11);
  assert.notEqual(row.watchApproval, row.approvedAt);
  assert.equal(watching(s), row);
  assert.equal(row.retryAllowed, undefined);
});

test('a late Play confirmation on a protected recheck returns to observation without a retry', () => {
  const s = state();
  const row = s.releases[101];
  row.notes = 'd'.repeat(64);
  const at = now + 30 * 60000;
  startWatch(s, who, protocol, at);
  assert.equal(finishWatch(s, who, { identity, apple: 'review', play: 'absent' }, at).paused, true);
  releaseDecision(s, { action: 'approve', identity }, at + 1);
  assert.equal(watching(s), null);
  assert.equal(row.retryAllowed, undefined);
  const report = { identity, notes: row.notes, quality: true, apple: 'review', play: 'review' };
  const absent = structuredClone(s);
  assert.equal(advance(absent, { ...report, play: 'absent' }, at + 2).step, 'blocked');
  assert.equal(absent.releases[101].retryRequired, true);
  assert.equal(absent.releases[101].retryAllowed, undefined);
  assert.equal(advance(s, report, at + 2).step, 'wait');
  assert.equal(watching(s), row);
  assert.equal(row.attemptedAt, now - 50);
  assert.equal(row.retryAllowed, undefined);
  assert.equal(row.rollout, undefined);
});

test('an unconfirmed Play write or either store blocking never arms a retry', () => {
  for (const change of [{ apple: 'blocked' }, { play: 'blocked' }, { play: 'absent' }]) {
    const s = state();
    const row = s.releases[101];
    const at = now + 30 * 60000;
    startWatch(s, who, protocol, at);
    assert.equal(finishWatch(s, who, { ...pair, ...change }, at).paused, true);
    assert.equal(row.retryRequired, undefined);
    assert.equal(row.retryAllowed, undefined);
    assert.equal(row.status, 'pending');
    assert(!row.attention[0].includes('Both stores approved'));
  }
});
