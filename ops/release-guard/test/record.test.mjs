import { strict as assert } from 'node:assert';
import { Buffer } from 'node:buffer';
import { test, afterEach } from 'node:test';
import process from 'node:process';
import { requestRollout } from '../lib/rollout.mjs';
import { releaseDecision } from '../lib/publication.mjs';
import { reconcileRecord } from '../lib/record.mjs';

const sha = 'a'.repeat(40);
const from = 'b'.repeat(40);
const head = 'c'.repeat(40);
const base = 'd'.repeat(40);
const merged = 'e'.repeat(40);
const tree = 'f'.repeat(40);
const hash = '1'.repeat(64);
const notes = { en: 'Sync after reconnecting.', de: 'Nach dem Verbinden abgleichen.' };
const store = { 'app_store': notes, play: notes };
const version = '1.0.6';
const build = 1717;
const run = '131';

afterEach(() => { delete process.env.GUARD_MODE; });

function fixture(t) {
  const now = Date.now();
  process.env.GUARD_MODE = 'ship';
  const row = { version, build, run, sha, from, identity: hash, attempt: '1', purchases: true,
    archive: hash, artifact: '34', ipa: hash, aab: hash, startup: hash, web: hash, notes: hash, store,
    started: now - 1900000, phase: 'submit-play', status: 'approved', reviewOnly: true,
    observed: { at: now - 15000, apple: 'ready', play: 'managed' } };
  const request = { number: 245, status: 'closed', head, previous: 'authorized', merged };
  const s = { active: run, releases: { [run]: row }, web: run, last: { sha: from },
    health: { at: now - 10000, checked: [version + '+' + build] }, incidents: {}, requests: { 245: request } };
  requestRollout(row, row.observed.at);
  releaseDecision(s, { action: 'approve', identity: row.identity, rollout: row.rolloutRequest.challenge }, now - 12000);
  Object.assign(row, { phase: 'record', verifiedWebAt: now - 5000, recordHead: head, recordBase: base,
    observed: { at: now - 8500, apple: 'live', play: 'live' } });
  const site = { sha, version, build, startup: hash };
  const ledger = { releases: [{ channel: 'public', version, build, sha, 'previous_sha': from,
    changelog: { store: structuredClone(store) }, stores: { 'app_store': true, play: true, web: true } }] };
  const commit = id => ({ sha: id, parents: [{ sha: base }], tree: { sha: tree } });
  const routes = {
    '/commits/main': { sha: merged },
    ['/git/commits/' + head]: commit(head),
    ['/git/commits/' + merged]: commit(merged),
    '/git/ref/heads/release': { object: { sha } },
  };
  const reads = [];
  const read = (path, method) => {
    assert.equal(method, undefined);
    reads.push(path);
    if (path === '/contents/releases/releases.json?ref=' + merged) {
      return { content: Buffer.from(JSON.stringify(ledger)).toString('base64') };
    }
    assert.ok(Object.hasOwn(routes, path), path);
    return routes[path];
  };
  t.mock.method(globalThis, 'fetch', (url, opts) => {
    assert.equal(url, 'https://app.snacklist.app/release.json?verify=' + sha);
    assert.equal(opts.redirect, 'error');
    assert.equal(opts.cache, 'no-store');
    return Promise.resolve(Response.json(site));
  });
  const confirm = (before = () => {}) => reconcileRecord(structuredClone(s), read, (_, update) => {
    before();
    return update(s);
  });
  return { s, row, request, site, ledger, routes, reads, confirm };
}

test('live origin, identical tree, recent both-live observation and protected merge retire the record once', async t => {
  const { s, row, confirm } = fixture(t);
  assert.equal(await confirm(), true);
  assert.equal(s.active, undefined);
  assert.equal(s.last.sha, sha);
  assert.equal(s.last.build, build);
  assert.equal(s.last.purchases, true);
  assert.equal(s.firstRelease, row.completedAt);
  assert.equal(row.status, 'complete');
  assert.equal(await confirm(), false);
});

test('recording a release retires queued tester builds of that version only', async t => {
  const { s, confirm } = fixture(t);
  s.queued = { run: '132', version, build: build + 1 };
  s.incidents['blocked-132'] = { status: 'pending' };
  assert.equal(await confirm(), true);
  assert.equal(s.queued, undefined);
  assert.equal(s.releases[132].status, 'superseded');
  assert.equal(s.incidents['blocked-132'].status, 'superseded');
});

test('recording an earlier version preserves the next version in the queue', async t => {
  const { s, confirm } = fixture(t);
  s.queued = { run: '132', version: '1.0.7', build: build + 1 };
  assert.equal(await confirm(), true);
  assert.equal(s.queued.run, '132');
  assert.equal(s.releases[132], undefined);
});

test('CI on the generated record needs no publisher, and a moved base requires fresh checks', async t => {
  const { s, row, request, routes, reads, confirm } = fixture(t);
  Object.assign(request, { status: 'authorized', source: 'release-record', base });
  delete request.merged;
  routes['/commits/main'].sha = base;
  assert.equal(await confirm(), true);
  assert.equal(row.phase, 'record');
  assert.deepEqual(reads, ['/commits/main']);
  assert.equal(s.active, run);
  routes['/commits/main'].sha = sha;
  assert.equal(await confirm(), false);
  assert.equal(s.active, run);
});

test('mismatched or old evidence never completes a release or changes the public branch', async t => {
  for (const change of [
    f => f.request.previous = 'pending', f => f.request.head = base, f => delete f.request.merged,
    f => f.request.merged = from, f => f.s.web = '99', f => f.row.status = 'pending',
    f => f.row.phase = 'web', f => delete f.row.rollout, f => f.row.observed.apple = 'processing',
    f => f.row.observed.play = 'reported', f => f.row.observed.at -= 21 * 60000,
    f => f.row.observed.at = f.row.verifiedWebAt + 1, f => f.s.health.checked = [],
    f => f.s.incidents.error = { kind: 'error', status: 'pending', version, build },
    f => f.routes['/git/commits/' + head].tree.sha = sha,
    f => f.routes['/git/commits/' + merged].parents.push({ sha: from }),
    f => f.routes['/git/ref/heads/release'].object.sha = from,
    f => f.ledger.releases[0].changelog.store.play.en = 'Wrong text',
    f => f.ledger.releases[0].stores.web = false, f => f.row.build++,
    () => process.env.GUARD_MODE = 'gate',
  ]) {
    const f = fixture(t);
    change(f);
    assert.equal(await f.confirm(), false);
    assert.equal(f.s.active, run);
    assert.equal(f.s.firstRelease, undefined);
    assert.equal(f.s.last.sha, from);
  }
});

test('an old origin or concurrent state change requires a fresh protected check', async t => {
  const { s, site, confirm } = fixture(t);
  site.startup = '2'.repeat(64);
  await assert.rejects(confirm(), /catching up/);
  site.startup = hash;
  assert.equal(await confirm(() => { s.releases[s.active].recordHead = from; }), false);
  assert.equal(s.active, run);
  assert.equal(s.firstRelease, undefined);
});
