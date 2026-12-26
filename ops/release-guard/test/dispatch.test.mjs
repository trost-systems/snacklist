import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import process from 'node:process';
import { dispatchWork, reserve, retryReady } from '../lib/dispatch.mjs';
import { releaseDecision } from '../lib/publication.mjs';

const identity = 'c'.repeat(64);
const pending = () => ({
  active: '78', releases: { 78: { run: '78', identity, phase: 'qualified', status: 'pending' } },
  incidents: {}, dispatched: { run: '78', at: Date.now() },
});
const approve = s => releaseDecision(s, { identity, action: 'approve' }, Date.now());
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
