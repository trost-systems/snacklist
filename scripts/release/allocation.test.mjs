import assert from 'node:assert/strict';
import test from 'node:test';
import { allocate } from './allocation.mjs';

const inventory = {
  requested: '1.0.4',
  firstBuild: 1706,
  last: { version: '1.0.3', build: 1684 },
  apple: { 'max_build': 1705, versions: [{ version: '1.0.4', state: 'READY_FOR_DISTRIBUTION' }] },
  play: {
    production: [{ state: 'PUBLISHED', builds: [1701] }],
    internal: [{ state: 'PUBLISHED', builds: [1705] }],
    alpha: [], beta: [],
  },
};
test('Apple closed 1.0.4 and the public record still says 1.0.3', () => {
  assert.deepEqual(allocate(inventory), { version: '1.0.5', build: 1706 });
});
test('maxima across stores, tracks, numeric version components and the ledger', () => {
  const snapshot = structuredClone(inventory);
  snapshot.play.alpha.push({ state: 'DRAFT', builds: [1754, 1790] });
  snapshot.apple.versions.push({ version: '1.0.10', state: 'IN_REVIEW' });
  assert.deepEqual(allocate(snapshot), { version: '1.0.11', build: 1791 });
  snapshot.last = { version: '1.1.0', build: 2000 };
  assert.deepEqual(allocate(snapshot), { version: '1.1.1', build: 2001 });
  snapshot.apple.max_build = 2010;
  assert.deepEqual(allocate({ ...snapshot, requested: '2.0.0' }), { version: '2.0.0', build: 2011 });
});
test('a later main commit cannot reuse the version of an earlier candidate still awaiting submission', () => {
  const prior = allocate(inventory);
  const apple = { 'max_build': prior.build, versions: [
    { version: prior.version, state: 'PREPARE_FOR_SUBMISSION' },
    { version: prior.version, state: 'TESTFLIGHT' },
  ] };
  assert.deepEqual(allocate({ ...inventory, apple }), { version: '1.0.6', build: 1707 });
});
test('draft can receive its own version, review and unknown states reserve it', () => {
  for (const state of ['PREPARE_FOR_SUBMISSION', 'PENDING_DEVELOPER_RELEASE', 'NEW_STATE']) {
    const apple = { 'max_build': 1712, versions: [{ state, version: '1.0.4' }] };
    assert.equal(allocate({ ...inventory, apple }).version, state === 'PREPARE_FOR_SUBMISSION' ? '1.0.4' : '1.0.5');
  }
});
test('invalid inputs never reach the job output', () => {
  for (const delta of [{ requested: '1.0.4\nbuild=5' }, { firstBuild: 1.5 }, { play: {} },
    { apple: { 'max_build': 2100000000, versions: [] } }, { apple: { 'max_build': 91 } }]) {
    assert.throws(() => allocate({ ...inventory, ...delta }));
  }
});
