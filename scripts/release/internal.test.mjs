import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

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
