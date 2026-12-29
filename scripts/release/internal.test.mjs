import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { playAvailability } from './play-availability.mjs';

const script = fileURLToPath(new URL('./internal.mjs', import.meta.url));
function checkBuild(env, file = script) {
  const result = execFileSync(process.execPath, [file], { encoding: 'utf8', env, stdio: 'pipe' });
  assert.equal(result, 'allowed\n');
}

const target = 'a'.repeat(40);
test('the internal job uses a read-only request with the Guard audience and never follows a redirect', async t => {
  const origin = 'https://snacklist-release-guard.vercel.app';
  const env = { GITHUB_RUN_ID: '123', GITHUB_RUN_ATTEMPT: '2', GITHUB_SHA: target };
  for (const [key, value] of Object.entries({ ACTIONS_ID_TOKEN_REQUEST_URL: 'https://runner.invalid/identity?test=1',
    ACTIONS_ID_TOKEN_REQUEST_TOKEN: 'runner-only' })) {
    const old = process.env[key];
    t.after(() => {
      if (old === undefined) delete process.env[key];
      else process.env[key] = old;
    });
    process.env[key] = value;
  }
  let requests = 0;
  t.mock.method(globalThis, 'fetch', (input, options) => {
    requests++;
    const url = new URL(input);
    assert.equal(options.redirect, 'error');
    assert.equal(options.body, undefined);
    if (requests === 1) {
      assert.equal(url.origin, 'https://runner.invalid');
      assert.equal(url.searchParams.get('audience'), origin);
      assert.equal(options.headers.Authorization, 'Bearer runner-only');
      return Response.json({ value: 'guard-only' });
    }
    assert.equal(url.href, origin + '/api/signals');
    assert.equal(options.method, 'GET');
    assert.equal(options.headers.Authorization, 'Bearer guard-only');
    return Response.json({ run: '123', attempt: '2', sha: target, allowed: false });
  });
  assert.equal(await playAvailability(env), 'held');
  assert.equal(requests, 2);
});

test('check the current attempt each time and fail closed on missing or stale Play availability', async () => {
  const env = { GITHUB_RUN_ID: '123', GITHUB_RUN_ATTEMPT: '2', GITHUB_SHA: target };
  const answer = { run: '123', attempt: '2', sha: target, allowed: true };
  const check = (body, target) => {
    assert.deepEqual(body, { action: 'internal-play' });
    assert.equal(target, 'signals');
    return answer;
  };
  assert.equal(await playAvailability(env, check), 'available');
  answer.allowed = false;
  assert.equal(await playAvailability(env, check), 'held');
  for (const change of [{ run: '124' }, { attempt: '1' }, { sha: 'b'.repeat(40) }, { allowed: 'true' },
    { allowed: undefined }, { run: undefined }]) {
    await assert.rejects(playAvailability(env, () => ({ ...answer, allowed: true, ...change })), /Unverified Play/);
  }
  await assert.rejects(playAvailability(env, () => null), /Unverified Play/);
  await assert.rejects(playAvailability(env, () => { throw new Error('offline'); }), /offline/);
});

const owner = {
  PIN: 'upload:' + target + ':708', TARGET: target, PLATFORM: 'both', UPLOAD: 'true', PURCHASES: 'true',
  GITHUB_RUN_NUMBER: '708',
  ATTEMPT: '1', GITHUB_RUN_ATTEMPT: '1', GITHUB_SHA: target,
  GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_ACTOR_ID: '17020705',
};

test('a linked checkout must enforce the same hold and return an explicit success', t => {
  const dir = mkdtempSync(join(tmpdir(), 'internal-gate-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const link = join(dir, 'internal.mjs');
  symlinkSync(script, link);
  assert.throws(() => checkBuild({ ...owner, PIN: 'hold' }, link), /on hold/);
  checkBuild(owner, link);
});

test('a freeze exception binds operation, revision, owner, platform and first attempt', () => {
  checkBuild(owner);
  checkBuild({ ...owner, PIN: 'validate:' + target + ':708', UPLOAD: 'false' });
  for (const change of [
    { PIN: 'hold' }, { PIN: '' }, { PIN: undefined }, { PIN: 'Automatic' },
    { PIN: target }, { PIN: 'validate:' + target + ':708' },
    { PIN: 'upload:' + target }, { GITHUB_RUN_NUMBER: '709' }, { GITHUB_RUN_NUMBER: '' },
    { GITHUB_ACTOR_ID: '341616691' }, { GITHUB_SHA: 'b'.repeat(40) }, { TARGET: 'b'.repeat(40) },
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
