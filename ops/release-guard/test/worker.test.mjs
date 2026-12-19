import { test } from 'node:test';
import { Buffer } from 'node:buffer';
import { generateKeyPairSync, sign } from 'node:crypto';
import { strict as assert } from 'node:assert';
import { compact, origin } from '../lib/github.mjs';
import { receive, parseSignals, enroll } from '../lib/signals.mjs';
import { claimWorker, pair, unpair } from '../lib/worker.mjs';

test('a paired worker can take only authorized repairs, with expiring, single-use signatures', () => {
  const keys = generateKeyPairSync('ed25519');
  const key = keys.publicKey.export({ type: 'spki', format: 'der' }).toString('base64url');
  const at = Date.now();
  function request(time) {
    const message = Buffer.from(origin + '/api/worker\nclaim\n' + time);
    return { key, at: time, signature: sign(null, message, keys.privateKey).toString('base64url') };
  }
  const state = { releases: {}, grants: {}, incidents: {}, last: { version: '1.0.5', build: 1800 } };
  const rows = [['0c1470c2-5217-400a-a5f7-28047ea358e8', '1.0.5+1800', 'ios', 5, 2]];
  receive(state, rows, at);
  assert.throws(() => claimWorker(state, request(at), at));
  assert.throws(() => pair(state, { key: 'secret', agent: 'local' }, at));
  pair(state, { key, agent: 'remote' }, at);
  assert.throws(() => pair(state, { key, agent: 'local' }, at));
  assert.equal(claimWorker(state, request(at), at).job, null);
  enroll(state, { identity: parseSignals(rows)[0].identity, target: 'list/list_names.dart', agent: 'remote' }, at);
  assert.throws(() => claimWorker(state, request(at - 31000), at));
  assert.throws(() => claimWorker(state, { ...request(at), at: at + 1 }, at));
  assert.throws(() => claimWorker(state, request(at + 91 * 86400000), at + 91 * 86400000));
  const result = claimWorker(state, { ...request(at + 1), feature: 'session' }, at + 1);
  assert.equal(result.job.feature, 'list');
  assert.match(result.job.branch, /^incident\/list-[a-f0-9]{20}$/);
  assert.throws(() => claimWorker(state, request(at + 1), at + 1));
  assert.equal(claimWorker(state, request(at + 2), at + 2).job, null);
  unpair(state, key);
  assert.equal(Object.values(state.grants)[0].revoked, true);
  assert.throws(() => claimWorker(state, request(at + 3), at + 3));
});

test('archive closed work only and preserve the last deployed release', () => {
  const state = { releases: {}, requests: { 7: { status: 'pending' } }, active: '8', web: '1' };
  for (let run = 1; run <= 100; run++) {
    state.releases[run] = { run: String(run), status: run === 8 ? 'authorized' : 'complete' };
  }
  compact(state, Date.now());
  assert.equal(Object.keys(state.releases).length, 32);
  assert.equal(state.releases[1].run, '1');
  assert.equal(state.releases[8].status, 'authorized');
  assert.equal(state.requests[7].status, 'pending');
});
