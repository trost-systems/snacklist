import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { allocation, holdEdit, inventory, uploadFinished, uploadSlot, waitFor } from './rendezvous.mjs';

const target = 'a'.repeat(40);
const context = { run: '701', attempt: '2', head: 'b'.repeat(40) };
const build = '1.0.6 1717 false true';
const digest = '3'.repeat(64);
const job = (name, status = 'completed', conclusion = 'success') =>
  ({ name, status, conclusion, 'run_id': 701, 'run_attempt': 2, 'head_sha': context.head });
const plan = job('plan');
const ready = job('Allocated ' + target + ' ' + build);
const signing = job('android-build');
const slot = { ...job('Play edit 7654321 ' + digest, 'in_progress', null), 'started_at': new Date().toISOString(),
  steps: [{ name: 'Hold the edit until the publisher finishes', status: 'in_progress' }] };
const page = (...jobs) => ({ jobs, 'total_count': jobs.length });

test('only the current attempt, complete inventory and exact workflow revision are accepted', () => {
  assert.deepEqual(inventory(page(plan, ready), context), [plan, ready]);
  for (const patch of [{ run: '1' }, { attempt: '1' }, { head: target }]) {
    assert.throws(() => inventory(page(plan), { ...context, ...patch }));
  }
  assert.throws(() => inventory({ ...page(plan), 'total_count': 2 }, context));
});

test('each builder and the publisher wait for the same successful plan', async () => {
  for (const platform of ['ios', 'android-build', 'web', 'android']) {
    const sequence = [[], [plan], [plan, { ...ready, status: 'queued' }], [plan, ready]];
    const selected = await waitFor(() => sequence.shift(), jobs => allocation(jobs, target, platform),
      1, () => 1, () => {});
    assert.deepEqual(selected, { enabled: 'true', version: '1.0.6', build: '1717', purchases: 'true' });
    assert.equal(sequence.length, 0);
    assert.deepEqual(allocation([plan, job('Allocated ' + target + ' skip')], target, platform), { enabled: 'false' });
  }
  const refresh = job('Allocated ' + target + ' 1.0.6 1717 true false');
  assert.equal(allocation([plan, refresh], target, 'web').enabled, 'false');
  assert.equal(allocation([plan, refresh], target, 'ios').enabled, 'true');
});

test('an aborted plan, retarget, duplicate or malformed allocation cannot enable a step', () => {
  for (const jobs of [[{ ...plan, conclusion: 'failure' }, ready], [plan, ready, ready],
    [plan, { ...ready, conclusion: 'cancelled' }], [plan, job('Allocated ' + context.head + ' ' + build)],
    [plan, job('Allocated ' + target + ' ' + build + '\nINJECT=true')],
    [plan, job('Allocated ' + target + ' 1.0.6 2100000001 false true')]]) {
    assert.throws(() => allocation(jobs, target, 'android-build'));
  }
});

test('only a live Play lock on a verified signed artifact enables upload', () => {
  assert.equal(uploadSlot([slot]), undefined);
  assert.equal(uploadSlot([signing, { ...slot, steps: [] }]), undefined);
  assert.equal(uploadSlot([signing, { ...slot, status: 'queued' }]), undefined);
  assert.deepEqual(uploadSlot([signing, slot]), { artifact: '7654321', digest });
  assert.throws(() => uploadSlot([signing, slot], Date.now() + 8 * 60000));
  assert.equal(uploadFinished([signing, slot]), false);
  assert.equal(uploadFinished([signing, slot, job('android')]), true);
  assert.throws(() => uploadFinished([job('android', 'completed', 'failure')]));
  for (const jobs of [[signing, slot, slot], [signing, { ...slot, status: 'completed' }],
    [signing, { ...slot, name: 'Play edit ../artifact ' + digest }],
    [signing, { ...slot, name: 'Play edit 1 BAD' }], [{ ...signing, conclusion: 'cancelled' }, slot]]) {
    assert.throws(() => uploadSlot(jobs));
  }
});

test('a read outage while Play may be writing never releases the lock early', async () => {
  let time = 0;
  const unavailable = () => { throw new Error('GitHub unavailable'); };
  const advance = ms => { time += ms; };
  await holdEdit(() => time < 40000 ? unavailable() : [job('android')], () => time, advance);
  assert.equal(time, 40000);
  time = 0;
  await assert.rejects(() => holdEdit(unavailable, () => time, advance), /Timed out/);
  assert.equal(time, 20 * 60000);
  await assert.rejects(() => holdEdit(() => [job('android', 'completed', 'failure')]), /did not pass/);
});

test('an unobserved, expired or unreadable prerequisite times out closed', async () => {
  let clock = 0;
  await assert.rejects(() => waitFor(() => [], uploadSlot, 1, () => clock, ms => { clock += ms; }), /Timed out/);
  assert.equal(clock, 60000);
  await assert.rejects(() => waitFor(() => { throw new Error('denied'); }, uploadSlot, 1), /denied/);
});
