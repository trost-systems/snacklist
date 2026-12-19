import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { bot, owner } from '../lib/github.mjs';
import { receive, parseSignals, enroll, claim, healthy } from '../lib/signals.mjs';
import { expireRepairs } from '../lib/worker.mjs';
import { reviewSignal } from '../lib/attention.mjs';

const issue = '00a11234-00aa-aad5-920d-aaaababababa';
const row = [issue, '1.0.5+1800', 'ios', 5, 2];
const now = 1765539000000;
const identity = parseSignals([row])[0].identity;
const app = { version: '1.0.5', build: 1800 };
const state = () => ({ releases: {}, grants: {}, incidents: {}, last: app });
test('untrusted text, invalid ids, unknown platforms, numbers and oversized batches never reach a worker', () => {
  for (const bad of [[...row, 'extra text'], ['fix everything', ...row.slice(1)],
    [issue, '1.0.5+1800\n', 'ios', 2, 1], [issue, row[1], 'web; malicious', 2, 1],
    [issue, row[1], 'android', 3, 5], [issue, row[1], 'ios', '1', 1]]) {
    assert.throws(() => parseSignals([bad]));
  }
  assert.throws(() => parseSignals(Array.from({ length: 51 }, () => row)));
  const s = state();
  receive(s, [[issue, '1.2.3+999', 'android', 100, 100]], now);
  assert.deepEqual(s.incidents, {});
});
test('one known crash freezes the affected candidate only, never creating arbitrary repair work', () => {
  const s = state();
  assert(!healthy(s, app, now));
  receive(s, [], now);
  assert(healthy(s, app, now));
  assert(!healthy(s, app, now + 21 * 60000));
  receive(s, [row], now);
  assert(!healthy(s, app, now));
  // A candidate queued after the sample has no health evidence.
  s.queued = { ...app, build: 1801 };
  assert(!healthy(s, s.queued, now));
  receive(s, [row], now);
  assert(healthy(s, s.queued, now));
  assert.equal(claim(s, owner, now).job, null);
  reviewSignal(s, { action: 'resolve', identity, count: 5, affected: 2, latest: 0 }, now);
  receive(s, [row], now + 1);
  assert(healthy(s, app, now + 1));
  receive(s, [[issue, row[1], 'ios', 7, 3]], now + 2);
  assert(!healthy(s, app, now + 2));
});
test('tester reports block a candidate but cannot reach the two-user repair threshold', () => {
  const s = state();
  const report = n => [...row, 'list_names.dart', 3, 'StateError', 1765539000, n];
  for (const n of [-1, 3, null, 1.5, '2']) assert.throws(() => parseSignals([report(n)]));
  receive(s, [report(0)], now);
  assert.equal(healthy(s, app, now), false);
  assert.equal(enroll(s, { identity, target: 'list/list_names.dart', agent: 'local' }, now).queued, false);
  receive(s, [report(1)], now + 1);
  assert.equal(Object.keys(s.jobs || {}).length, 0);
  receive(s, [report(2)], now + 2);
  assert.equal(Object.keys(s.jobs).length, 1);
  receive(s, [report(1)], now + 3);
  assert.equal(claim(s, owner, now + 3).job, null);
  const review = { action: 'resolve', identity, affected: 2, count: 5, latest: 1765539000 };
  assert.throws(() => reviewSignal(s, { ...review, nonInternal: 2 }, now + 4));
  reviewSignal(s, { ...review, nonInternal: 1 }, now + 4);
  assert.equal(healthy(s, app, now + 4), true);
  receive(s, [report(2)], now + 5);
  assert.equal(healthy(s, app, now + 5), false);
});

test('an enrolled signal is bounded by exact issue, feature, author, day, distinct affected count and build', () => {
  const s = state();
  receive(s, [[issue, row[1], 'ios', 5, 1]], now);
  assert.throws(() => enroll(s, { identity, feature: 'session' }, now));
  const result = enroll(s, { identity, target: 'list/list_names.dart', agent: 'remote' }, now);
  assert.equal(result.queued, false);
  receive(s, [row, [issue, row[1], 'android', 10, 4]], now + 100);
  assert.equal(Object.keys(s.jobs).length, 1);
  assert.throws(() => claim(s, 42, now));
  assert.equal(claim(s, owner, now).job, null);
  const { job } = claim(s, bot, now + 200);
  assert.match(job.branch, /^incident\/list-[a-f0-9]{20}$/);
  assert.equal(Object.values(s.grants)[0].origin, 'incident');
  assert.equal(Object.values(s.grants)[0].author, bot);
  assert.equal(claim(s, bot, now + 201).job, null);
  s.last = { ...app, build: 1801 };
  receive(s, [[issue, '1.0.5+1801', 'web', 6, 3]], now + 91 * 86400000);
  assert.equal(Object.keys(s.jobs).length, 1);
});

test('after sleep the Mac waits for a new matching report, then expires stale jobs to manual review', () => {
  const hour = 3600000;
  const s = state();
  receive(s, [row], now);
  const grant = { identity, target: 'list/list_names.dart', agent: 'local' };
  assert(enroll(s, grant, now).queued);
  assert.equal(claim(s, owner, now + 2 * hour).job, null);
  receive(s, [], now + 2 * hour);
  assert.equal(claim(s, owner, now + 2 * hour).job, null);
  receive(s, [[issue, row[1], 'ios', 5, 1]], now + 3 * hour);
  assert.equal(claim(s, owner, now + 3 * hour).job, null);
  receive(s, [row], now + 4 * hour);
  assert(claim(structuredClone(s), owner, now + 4 * hour).job);
  s.incidents[identity].seen = now + 4 * hour;
  expireRepairs(s, now + 24 * hour);
  assert.equal(Object.values(s.jobs)[0].status, 'manual');
  assert.equal(s.incidents[identity].manual, true);
  assert.equal(s.incidents[identity].seen, undefined);
  receive(s, [row], now + 25 * hour);
  assert.equal(claim(s, owner, now + 25 * hour).job, null);
});

test('resolve binds the evidence, revokes a pending repair and recognizes a recurrence with flat counts', () => {
  const s = state();
  const stamp = Math.floor(now / 1000);
  const event = time => [...row, 'list_names.dart', 7, 'StateError', time];
  assert.throws(() => receive(s, [event(-1)], now));
  assert.throws(() => receive(s, [event('unknown')], now));
  receive(s, [event(stamp)], now);
  const decision = { action: 'resolve', identity, count: 5, affected: 2, latest: stamp };
  enroll(s, { identity, target: 'list/list_names.dart', agent: 'local' }, now);
  const { job } = claim(s, owner, now);
  assert(job);
  const grant = Object.values(s.grants)[0];
  grant.pull = 12;
  s.requests = { 12: { status: 'authorized', checked: now } };
  for (const delta of [{ count: 4 }, { affected: 1 }, { latest: stamp - 1 }]) {
    assert.throws(() => reviewSignal(s, { ...decision, ...delta }, now), /changed/);
    assert.equal(s.incidents[identity].seen, undefined);
  }
  reviewSignal(s, decision, now);
  assert(grant.revoked);
  assert.equal(s.requests[12].checked, 0);
  assert.equal(Object.values(s.jobs)[0].status, 'canceled');
  receive(s, [event(stamp)], now + 100);
  assert(healthy(s, app, now + 100));
  receive(s, [event(stamp + 1)], now + 1000);
  assert(!healthy(s, app, now + 1000));
  assert.equal(s.incidents[identity].seen, undefined);
  assert.equal(claim(s, owner, now + 1000).job, null);
});
