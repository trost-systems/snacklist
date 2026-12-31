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
test('all Play edit tracks raise the build floor without deciding publication', () => {
  const snapshot = structuredClone(inventory);
  snapshot.play.alpha = [{ state: 'draft', builds: [1756] }, { state: 'completed', builds: [1478] }];
  snapshot.play.internal = [{ state: 'completed', builds: [1779] }];
  snapshot.play.production = [{ state: 'inProgress', builds: [1748, 1756] }];
  assert.deepEqual(allocate(snapshot), { version: '1.0.5', build: 1780 });
  snapshot.play['wear:production'] = [{ state: 'halted', builds: [1786, 1782] }];
  assert.deepEqual(allocate(snapshot), { version: '1.0.5', build: 1787 });
  snapshot.play['wear:production'][0].builds = [];
  assert.throws(() => allocate(snapshot), /Invalid Play track/);
  delete snapshot.play.beta;
  assert.throws(() => allocate(snapshot), /Incomplete Play inventory/);
});
test('App Store 1.0 and TestFlight 1.0.0 coexist in the history of 1.0.4', () => {
  const snapshot = structuredClone(inventory);
  snapshot.apple.versions.push(
    { version: '1.0', state: 'READY_FOR_DISTRIBUTION' },
    { version: '1.0.0', state: 'TESTFLIGHT' },
  );
  snapshot.apple.max_build = 1704;
  snapshot.play.internal[0].builds = [1712];
  assert.deepEqual(allocate(snapshot), { version: '1.0.5', build: 1713 });
});
test('a two-part Apple version only raises the floor once submitted or released', () => {
  const snapshot = structuredClone(inventory);
  snapshot.requested = '2.9.9';
  const row = { version: '2.10', state: 'READY_FOR_DISTRIBUTION' };
  snapshot.apple.versions.push(row);
  assert.equal(allocate(snapshot).version, '2.10.1');
  row.state = 'PREPARE_FOR_SUBMISSION';
  assert.equal(allocate(snapshot).version, '2.9.9');
  snapshot.apple.versions.push({ version: '2.10.0', state: 'TESTFLIGHT' });
  assert.equal(allocate(snapshot).version, '2.9.9');
  row.state = 'IN_REVIEW';
  assert.equal(allocate(snapshot).version, '2.10.1');
});
test('only Apple can omit the patch number and malformed history still blocks release', () => {
  assert.throws(() => allocate({ ...inventory, requested: '1.2' }), /Invalid marketing version/);
  const last = { ...inventory.last, version: '1.2' };
  assert.throws(() => allocate({ ...inventory, last }), /Invalid marketing version/);
  for (const version of ['1', '01.0', '1.00', '1.', '1.0.0.1', '1.0-beta', '1.0\nbuild=5',
    null, 1, ['1.0'], '9007199254740992.0']) {
    const snapshot = structuredClone(inventory);
    snapshot.apple.versions.push({ version, state: 'READY_FOR_DISTRIBUTION' });
    assert.throws(() => allocate(snapshot), /Invalid marketing version|Version overflow/);
  }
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
test('internal builds keep reusing the next unpublished marketing version', () => {
  const apple = { 'max_build': 1706, versions: [
    { version: '1.0.4', state: 'READY_FOR_DISTRIBUTION' },
    { version: '1.0.5', state: 'PREPARE_FOR_SUBMISSION' },
    { version: '1.0.5', state: 'TESTFLIGHT' },
  ] };
  assert.deepEqual(allocate({ ...inventory, apple }), { version: '1.0.5', build: 1707 });
});
test('draft and TestFlight stay open; review and unknown states consume the version', () => {
  for (const state of ['PREPARE_FOR_SUBMISSION', 'READY_FOR_REVIEW', 'TESTFLIGHT',
    'PENDING_DEVELOPER_RELEASE', 'NEW_STATE']) {
    const apple = { 'max_build': 1712, versions: [{ state, version: '1.0.4' }] };
    const open = state === 'PREPARE_FOR_SUBMISSION' || state === 'READY_FOR_REVIEW' || state === 'TESTFLIGHT';
    assert.equal(allocate({ ...inventory, apple }).version, open ? '1.0.4' : '1.0.5');
  }
});
test('public 1.0.6 with unpublished TestFlight 1.0.7 and 1.0.8 still allocates 1.0.7', () => {
  assert.deepEqual(allocate({
    requested: '1.0.4',
    firstBuild: 1729,
    last: { version: '1.0.6', build: 1717 },
    apple: {
      max_build: 1728,
      versions: [
        { version: '1.0.6', state: 'READY_FOR_DISTRIBUTION' },
        { version: '1.0.7', state: 'PREPARE_FOR_SUBMISSION' },
        { version: '1.0.7', state: 'TESTFLIGHT' },
        { version: '1.0.8', state: 'TESTFLIGHT' },
      ],
    },
    play: {
      production: [{ state: 'PUBLISHED', builds: [1717] }],
      internal: [{ state: 'PUBLISHED', builds: [1728] }],
      alpha: [], beta: [],
    },
  }), { version: '1.0.7', build: 1729 });
});
test('submitting 1.0.7 for review advances the next allocation to 1.0.8', () => {
  assert.equal(allocate({
    requested: '1.0.4',
    firstBuild: 1730,
    last: { version: '1.0.6', build: 1717 },
    apple: {
      max_build: 1729,
      versions: [
        { version: '1.0.6', state: 'READY_FOR_DISTRIBUTION' },
        { version: '1.0.7', state: 'WAITING_FOR_REVIEW' },
        { version: '1.0.8', state: 'TESTFLIGHT' },
      ],
    },
    play: {
      production: [{ state: 'PUBLISHED', builds: [1717] }],
      internal: [{ state: 'PUBLISHED', builds: [1729] }],
      alpha: [], beta: [],
    },
  }).version, '1.0.8');
});
test('invalid inputs never reach the job output', () => {
  for (const delta of [{ requested: '1.0.4\nbuild=5' }, { firstBuild: 1.5 }, { play: {} },
    { apple: { 'max_build': 2100000000, versions: [] } }, { apple: { 'max_build': 91 } }]) {
    assert.throws(() => allocate({ ...inventory, ...delta }));
  }
});
