import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { github } from './candidate.mjs';
import { playReservation, setPlayReservation } from './play-reservation.mjs';

const script = fileURLToPath(new URL('./internal.mjs', import.meta.url));
function checkBuild(env, file = script) {
  const result = execFileSync(process.execPath, [file], { encoding: 'utf8', env, stdio: 'pipe' });
  assert.equal(result, 'allowed\n');
}

const target = 'a'.repeat(40);
const owner = {
  PIN: 'upload:' + target + ':708', TARGET: target, PLATFORM: 'both', UPLOAD: 'true', PURCHASES: 'true',
  GITHUB_RUN_NUMBER: '708',
  ATTEMPT: '1', GITHUB_RUN_ATTEMPT: '1', GITHUB_SHA: target,
  GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_ACTOR_ID: '17020705',
};

test('Apple submission reserves the tested Play bundle across runs until that exact hold clears', async t => {
  const c = { build: 1770, sha: target };
  const ref = 'refs/tags/play-internal-hold/1770';
  const refs = [];
  t.mock.method(globalThis, 'fetch', (url, { method, headers, body }) => {
    const root = 'https://api.github.com/repos/trost-systems/snacklist/git/';
    if (method === 'GET') {
      assert.equal(url, root + 'matching-refs/tags/play-internal-hold');
      return Response.json(refs);
    }
    assert.equal(headers.Authorization, 'Bearer publisher');
    if (method === 'POST') {
      assert.equal(url, root + 'refs');
      assert.deepEqual(JSON.parse(body), { ref, sha: target });
      assert.equal(refs.length, 0);
      refs.push({ ref, object: { type: 'commit', sha: target } });
      return Response.json(refs[0], { status: 201 });
    }
    assert.equal(method, 'DELETE');
    assert.equal(url, root + 'refs/tags/play-internal-hold/1770');
    refs.pop();
    return new Response(null, { status: 204 });
  });
  const publisher = github('publisher');
  const check = () => playReservation(github('reader'));
  assert.equal(await check(), null); // Plan ran before submission.
  await setPlayReservation(publisher, c, true);
  await setPlayReservation(publisher, c, true); // Retry after a lost response.
  assert.deepEqual(await check(), c); // Recheck under play-edits.
  for (const other of [{ ...c, build: 1771 }, { ...c, sha: 'b'.repeat(40) }]) {
    await assert.rejects(setPlayReservation(publisher, other, true), /another release/);
    await assert.rejects(setPlayReservation(publisher, other, false), /another release/);
  }
  assert.deepEqual(await check(), c);
  await setPlayReservation(publisher, c, false);
  assert.equal(await check(), null);
});

test('an unavailable, ambiguous or malformed tag inventory never permits an upload', async () => {
  const tag = { ref: 'refs/tags/play-internal-hold/1770', object: { type: 'commit', sha: target } };
  for (const refs of [null, {}, [tag, tag], [{}], [{ ...tag, ref: tag.ref + '-other' }],
    [{ ...tag, object: { type: 'commit', sha: 'short' } }]]) {
    await assert.rejects(playReservation(() => refs), /Cannot verify/);
  }
  await assert.rejects(playReservation(() => { throw new Error('offline'); }), /offline/);
});

test('a linked checkout must enforce the same hold and return an explicit success', t => {
  const dir = mkdtempSync(join(tmpdir(), 'internal-gate-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const link = join(dir, 'internal.mjs');
  symlinkSync(script, link);
  assert.throws(() => checkBuild({ ...owner, PIN: 'hold' }, link), /on hold/);
  checkBuild(owner, link);
});

test('a freeze exception binds operation, revision, dispatcher, platform and first attempt', () => {
  checkBuild(owner);
  const bot = { ...owner, GITHUB_ACTOR_ID: '341616691' };
  checkBuild(bot);
  assert.throws(() => checkBuild({ ...bot, PIN: 'hold' }), /on hold/);
  assert.throws(() => checkBuild({ ...bot, PURCHASES: '' }), /Invalid internal/);
  checkBuild({ ...owner, PIN: 'validate:' + target + ':708', UPLOAD: 'false' });
  for (const change of [
    { PIN: 'hold' }, { PIN: '' }, { PIN: undefined }, { PIN: 'Automatic' },
    { PIN: target }, { PIN: 'validate:' + target + ':708' },
    { PIN: 'upload:' + target }, { GITHUB_RUN_NUMBER: '709' }, { GITHUB_RUN_NUMBER: '' },
    { GITHUB_ACTOR_ID: '123456789' }, { GITHUB_SHA: 'b'.repeat(40) }, { TARGET: 'b'.repeat(40) },
    { PLATFORM: 'ios' }, { PLATFORM: 'android' }, { UPLOAD: 'false' },
    { GITHUB_EVENT_NAME: 'schedule' }, { GITHUB_EVENT_NAME: 'workflow_run' },
    { ATTEMPT: '2', GITHUB_RUN_ATTEMPT: '2' },
  ]) assert.throws(() => checkBuild({ ...owner, ...change }), /on hold/);
});

test('routine builds are opt-in and reject stale selection, missing or malformed settings', () => {
  const routine = { ...owner, PIN: 'automatic', GITHUB_EVENT_NAME: 'workflow_run', GITHUB_SHA: 'b'.repeat(40) };
  checkBuild(routine);
  checkBuild({ ...routine, GITHUB_EVENT_NAME: 'schedule', ATTEMPT: '2', GITHUB_RUN_ATTEMPT: '2' });
  for (const change of [
    { ATTEMPT: '0' }, { GITHUB_RUN_ATTEMPT: '2' }, { PURCHASES: 'maybe' }, { TARGET: 'short' },
    { PLATFORM: 'unknown' }, { UPLOAD: '' }, { PURCHASES: '' }, { PURCHASES: undefined },
  ]) assert.throws(() => checkBuild({ ...routine, ...change }), /Invalid internal/);
});
