import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { generateKeyPairSync, sign } from 'node:crypto';
import { Buffer } from 'node:buffer';
import process from 'node:process';
import { sharedProbe } from '../lib/http.mjs';
import { appId, installation, origin, owner, stateRepo } from '../lib/github.mjs';
import { POST } from '../api/worker.js';

test('a concurrent health burst shares the same probe even during a provider outage', async () => {
  let checks = 0;
  const check = sharedProbe(() => {
    if (++checks === 1) throw new Error('offline');
    return 'ready';
  });
  const results = await Promise.allSettled(Array.from({ length: 10 }, () => check(1000)));
  assert(results.every(x => x.status === 'rejected'));
  await assert.rejects(check(60999), /offline/);
  assert.equal(checks, 1);
  assert.equal(await check(61000), 'ready');
  assert.equal(checks, 2);
});

test('reject invalid proofs locally, bound unpaired reads and always honor immediate revocation', async t => {
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  process.env.GUARD_GITHUB = JSON.stringify({ id: appId, pem: privateKey.export({ type: 'pkcs8', format: 'pem' }) });
  process.env.GUARD_MODE = 'ship';
  const client = () => {
    const keys = generateKeyPairSync('ed25519');
    const key = keys.publicKey.export({ format: 'der', type: 'spki' }).toString('base64url');
    return { key, ping: (valid = true) => {
      const at = Date.now();
      const payload = { ping: true };
      const path = origin + '/api/worker';
      const text = path + '\nreply\n' + at + '\n' + JSON.stringify(payload);
      const signature = sign(null, Buffer.from(text), keys.privateKey).toString('base64url');
      const body = JSON.stringify({ key, at: valid ? at : at + 1, signature, payload });
      return POST(new Request(path, { method: 'POST', body,
        headers: { 'Content-Type': 'application/json', 'Content-Length': String(Buffer.byteLength(body)) } }));
    } };
  };
  const mac = client();
  const unknown = client();
  const state = { schema: 1, workers: { [mac.key]: { author: owner, expires: Date.now() + 3600000 } } };
  let reads = 0;
  const requests = t.mock.method(globalThis, 'fetch', url => {
    const path = new URL(url).pathname;
    if (path === '/app/installations/' + installation + '/access_tokens') {
      return Response.json({ token: 'fixture', expires_at: new Date(Date.now() + 3600000).toISOString() });
    }
    assert.equal(path, '/repos/' + stateRepo + '/contents/guard.json');
    reads++;
    return Response.json({ sha: '1', encoding: 'base64', content: Buffer.from(JSON.stringify(state)).toString('base64') });
  });
  assert.equal((await mac.ping(false)).status, 403);
  assert.equal(requests.mock.callCount(), 0);
  const responses = await Promise.all(Array.from({ length: 8 }, () => unknown.ping()));
  assert(responses.every(response => response.status === 403));
  assert.equal(reads, 1);
  assert.equal((await mac.ping()).status, 200);
  delete state.workers[mac.key];
  assert.equal((await mac.ping()).status, 403);
  assert.equal(reads, 3);
});
