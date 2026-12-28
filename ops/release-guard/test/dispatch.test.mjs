import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import process from 'node:process';
import { dispatchWork, planAfterReview, reserve, retryReady } from '../lib/dispatch.mjs';
import { releaseDecision } from '../lib/publication.mjs';
import { planSignals } from '../api/signals.js';

const identity = 'c'.repeat(64);
const pending = () => ({
  active: '78', releases: { 78: { run: '78', identity, phase: 'qualified', status: 'pending' } },
  incidents: {}, dispatched: { run: '78', at: Date.now() },
});
const approve = s => releaseDecision(s, { identity, action: 'approve' }, Date.now());
test('one protected job can refresh old health once and only resume its unchanged candidate', async t => {
  const prior = process.env.GUARD_MODE;
  t.after(() => {
    if (prior === undefined) delete process.env.GUARD_MODE;
    else process.env.GUARD_MODE = prior;
  });
  process.env.GUARD_MODE = 'ship';
  const s = pending();
  approve(s);
  const c = s.releases[s.active];
  Object.assign(c, { version: '1.0.7', build: 1748 });
  const now = Date.now();
  const who = { 'run_id': '457', 'run_attempt': '1' };
  const sent = [];
  const client = purpose => {
    assert.equal(purpose, 'dispatch');
    return (...args) => sent.push(args);
  };
  const plan = (waitForHealth, job = who) => planAfterReview(job, { waitForHealth }, client, (_, fn) => fn(s), () => now);
  s.health = { at: now - 119999, checked: ['1.0.7+1748'] };
  assert.equal((await plan()).candidate.identity, c.identity);
  assert.equal(sent.length, 0);
  await assert.rejects(plan('78'), /changed/);
  await assert.rejects(plan(undefined, {}), /identity/);
  s.health.at = now - 36 * 60000;
  const held = { waitForHealth: '78' };
  assert.deepEqual(await Promise.all([plan(), plan()]), [held, held]);
  assert.deepEqual(await plan('78'), held);
  assert.deepEqual(sent, [['/dispatches', 'POST', { 'event_type': 'snacklist-refresh-health' }]]);
  await assert.rejects(plan('79'), /changed/);
  await assert.rejects(plan('78', { ...who, 'run_attempt': '2' }), /changed/);
  s.health = { at: now, checked: ['1.0.7+1747'] };
  assert.deepEqual(await plan('78'), held);
  s.health.checked.push('1.0.7+1748');
  s.incidents.crash = { kind: 'error', status: 'pending', version: c.version, build: c.build };
  await assert.rejects(plan('78'), /open crash/);
  s.incidents.crash.status = 'resolved';
  for (const patch of [{ status: 'pending' }, { identity: 'other' }, { phase: 'web' }, { approvedAt: now + 10 },
    { attempt: '2' }, { build: 1749 }, { pausedAt: now }, { rollout: { at: now } }]) {
    s.releases[s.active] = { ...c, ...patch };
    await assert.rejects(plan('78'), /changed/);
  }
  s.releases[s.active] = c;
  process.env.GUARD_MODE = 'gate';
  await assert.rejects(plan('78'), /changed/);
  process.env.GUARD_MODE = 'ship';
  assert.deepEqual(await plan('78'), { candidate: { ...c, launchPrices: false }, publication: true });
  assert.equal(sent.length, 1);
});

test('a later internal upload can queue without asking for access to the active build', async t => {
  const prior = process.env.GUARD_MODE;
  t.after(() => {
    if (prior === undefined) delete process.env.GUARD_MODE;
    else process.env.GUARD_MODE = prior;
  });
  process.env.GUARD_MODE = 'ship';
  const s = pending();
  approve(s);
  const current = s.releases[s.active];
  Object.assign(current, { version: '1.0.7', build: 1748, phase: 'submit-play' });
  s.queued = { version: '1.0.8', build: 1756, run: '79' };
  const who = { 'event_name': 'workflow_run', 'run_id': '457', 'run_attempt': '1' };
  const signals = run => planSignals(s, who, { rows: [], run }, Date.now());
  const plan = run => planAfterReview(who, { run }, () => assert.fail('Unexpected dispatch'), (_, fn) => fn(s));
  assert.equal(signals('79').requestReview, false);
  assert(s.health.checked.includes('1.0.7+1748'));
  assert.equal((await plan('79')).candidate, null);
  assert.equal(s.queued.build, 1756);
  assert.equal(current.phase, 'submit-play');
  delete s.active;
  assert.equal(signals('79').requestReview, true);
  assert.equal((await plan('79')).candidate.build, 1756);
  s.queued = { ...s.queued, run: '80', build: 1757 };
  assert.equal(signals('79').requestReview, false);
  assert.equal((await plan('79')).candidate, null);
});

test('a fresh approval wakes Production once even when the cron races it', async t => {
  const prior = process.env.GUARD_MODE;
  t.after(() => {
    if (prior === undefined) delete process.env.GUARD_MODE;
    else process.env.GUARD_MODE = prior;
  });
  const state = pending();
  const messages = [];
  let active = false;
  const client = purpose => {
    if (purpose === 'inspect') return path => {
      assert.equal(path, '/actions/workflows/production.yml/runs?branch=main&per_page=10');
      return { 'workflow_runs': [{ status: active ? 'in_progress' : 'completed' }] };
    };
    assert.equal(purpose, 'dispatch');
    return (...args) => messages.push(args);
  };
  const dispatch = () => dispatchWork(structuredClone(state), client, (_, fn) => fn(state));
  process.env.GUARD_MODE = 'ship';
  assert.equal(await dispatch(), false);
  approve(state);
  process.env.GUARD_MODE = 'gate';
  assert.equal(await dispatch(), false);
  process.env.GUARD_MODE = 'ship';
  active = true;
  assert.equal(await dispatch(), false);
  active = false;
  const results = await Promise.all([dispatch(), dispatch()]);
  assert.deepEqual(results.sort(), [false, true]);
  assert.deepEqual(messages, [['/dispatches', 'POST', { 'event_type': 'snacklist-reconcile' }]]);
  assert.equal(await dispatch(), false);
});

test('a stale cron observation cannot start a paused or replaced release', () => {
  const state = pending();
  approve(state);
  const old = structuredClone(state.releases[state.active]);
  const now = Date.now();
  assert.equal(reserve(state, { ...old, run: '79' }, now), false);
  assert.equal(reserve(state, { ...old, identity: 'other' }, now), false);
  releaseDecision(state, { identity, action: 'pause' }, now);
  assert.equal(reserve(state, old, now), false);
  assert.equal(state.dispatched, undefined);
});

test('a stale backend wait cannot wake a later failure or delay a replacement build', async () => {
  const state = pending();
  approve(state);
  const now = Date.parse('2026-12-26T14:00:00Z');
  const task = { run: '78', job: '610', stage: 'failed', waitFor: 'backend', at: now };
  state.submission = task;
  state.incidents['blocked-78'] = { status: 'pending' };
  const read = () => ({ 'workflow_runs': [] });
  assert.equal(await retryReady(task, read, now + 6 * 3600000 - 1), false);
  assert.equal(await retryReady(task, read, now + 6 * 3600000), true);
  assert.equal(reserve(state, state.releases[78], now, '609'), false);
  state.active = '79';
  state.releases[79] = { ...state.releases[78], run: '79', identity: 'new' };
  assert.equal(reserve(state, state.releases[79], now), true);
});
