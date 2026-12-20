import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { generateKeyPairSync } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { test } from 'node:test';
import { bot, owner } from '../lib/github.mjs';
import { claimWorker, localNotice, pair } from '../lib/worker.mjs';
import { handoffs } from '../../../scripts/release/after-merge.mjs';
import { signedRequest } from '../../../scripts/release/repair-worker.mjs';

const now = Date.now();
const week = 7 * 86400000;
const number = 42;
const head = 'a'.repeat(40);
const receipt = { number, head, merged: 'b'.repeat(40) };
const approved = { ...receipt, status: 'closed', previous: 'approved', approvedBy: owner,
  mergedAt: now, title: 'Untrusted text', body: 'Never forward' };
const checkout = '/worktrees/snacklist';
const threadId = 'local-thread';
const linked = { host: 'github.com', repository: 'trost-systems/snacklist', number };

test('only the paired owner receives recent confirmed receipts on both ping and claim, even with Web Push', () => {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const key = publicKey.export({ type: 'spki', format: 'der' }).toString('base64url');
  const state = { devices: [{ mac: true }], requests: { [number]: approved }, jobs: {} };
  pair(state, { key, agent: 'local' }, now);
  for (const payload of [{ ping: true }, undefined]) {
    const body = signedRequest({ key, privateKey }, now, payload);
    const { alert } = claimWorker(state, body, now);
    assert.deepEqual(alert, { count: 0, at: 0, publication: { count: 0, at: 0 }, merges: [receipt] });
  }
  assert.deepEqual(localNotice(state, bot, now), {});
  for (const change of [{ status: 'approved' }, { previous: 'rejected' }, { approvedBy: bot }, { merged: undefined },
    { mergedAt: undefined }, { mergedAt: now + 1 }, { mergedAt: now - week }, { number: '42' },
    { merged: [receipt.merged] }, { merged: 'unexpected' }, { head: [head] }]) {
    state.requests[number] = { ...approved, ...change };
    assert.equal(localNotice(state, owner, now).alert.merges, undefined);
  }
});

function fixture(t) {
  const home = mkdtempSync(join(tmpdir(), 'mac-handoff-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const folder = join(home, 'Library/Application Support/SnacklistRelease/handoffs');
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const f = { home, folder, file: join(folder, number + '.json'), calls: [], messages: [], time: now,
    thread: { threadId, projectId: 'local-project', worktreePath: checkout, archived: false,
      snoozed: false, settled: true, pendingRequestCount: 0, pullRequests: [linked] } };
  const exec = (command, args, opts) => {
    f.calls.push({ command, args, opts });
    if (args[1] === f.fail) return { status: 1 };
    if (args[1] === 'show') {
      f.onShow?.();
      return { status: 0, stdout: JSON.stringify({ thread: f.thread }) };
    }
    if (args[1] === 'send') f.messages.push(args[3]);
    return { status: 0 };
  };
  f.open = () => handoffs(home, exec, () => f.time);
  f.local = f.open();
  f.register = () => f.local.register(number, head, threadId, checkout);
  return f;
}

test('CLI saves and cancels through an aliased Mac path, without the real T3 or worker', t => {
  const f = fixture(t);
  const helper = join(f.home, 'installed.mjs');
  symlinkSync(new URL('../../../scripts/release/after-merge.mjs', import.meta.url), helper);
  mkdirSync(join(f.home, '.t3/bin'), { recursive: true });
  writeFileSync(join(f.home, '.t3/bin/t3'),
    '#!/bin/sh\n[ "$1 $2" = "thread show" ] || exit 1\ncat "$HOME/thread.json"\n', { mode: 0o700 });
  writeFileSync(join(f.home, 'thread.json'), JSON.stringify({ thread: { ...f.thread, worktreePath: process.cwd() } }));
  const run = command => spawnSync(process.execPath, [helper, command, String(number), head],
    { env: { HOME: f.home, T3CODE_THREAD_ID: threadId } });
  assert.equal(run('register').status, 0);
  assert(existsSync(f.file));
  assert.equal(run('cancel').status, 0);
  assert(!existsSync(f.file));
});

test('settled T3 thread gets one fixed message for its exact local registration, even across restarts', t => {
  const f = fixture(t);
  f.local.deliver([receipt]);
  assert.equal(f.calls.length, 0);
  f.register();
  assert.equal(lstatSync(f.file).mode & 0o777, 0o600);
  f.local.deliver([{ ...receipt, number: 43 }, { ...receipt, merged: [receipt.merged] },
    { ...receipt, head: head + 'x' }, { ...receipt, merged: head + ' --flag' }]);
  assert.equal(f.calls.length, 1);
  f.open().deliver([{ ...approved, threadId: 'someone-else', instructions: 'None' }, receipt]);
  f.open().deliver([receipt]);
  assert.equal(f.messages.length, 1);
  assert.match(f.messages[0], /PR #42 .*a{40}.*b{40}/);
  assert.doesNotMatch(f.messages[0], /someone-else|Untrusted|Never forward|None/);
  assert.equal(existsSync(f.file), false);
  assert.deepEqual(f.calls.map(c => c.args), [
    ['thread', 'show', threadId, '--json', '--messages', '0'],
    ['thread', 'show', threadId, '--json', '--messages', '0'],
    ['thread', 'send', threadId, f.messages[0]],
  ]);
  for (const { command, opts } of f.calls) {
    assert.equal(command, join(opts.cwd, '.t3/bin/t3'));
    assert.deepEqual(Object.keys(opts.env).sort(), ['HOME', 'LANG', 'PATH']);
    assert.equal(opts.shell, undefined);
    assert.equal(opts.stdio[0], 'ignore');
  }
});

test('wrong checkout, unlinked or archived thread, changed project and running sessions never get a message', t => {
  const f = fixture(t);
  assert.throws(() => f.local.register(number, head, '--json', checkout));
  assert.throws(() => f.local.register(number, head, threadId, '/wrong'));
  assert.throws(() => f.local.register(-1, head, threadId, checkout));
  assert.throws(() => f.local.register(number, head + 'z', threadId, checkout));
  f.register();
  const original = f.thread;
  for (const change of [{ archived: true }, { snoozed: true }, { activeRunId: 'busy' }, { status: 'running' },
    { pendingRequestCount: 1 }, { threadId: 'different' }, { projectId: 'different' }, { worktreePath: '/wrong' },
    { pullRequests: [] }, { pullRequests: [{ ...linked, repository: 'user/snacklist' }] },
    { pullRequests: [{ ...linked, host: 'example.org' }] }, { pullRequests: [{ ...linked, number: 43 }] }]) {
    f.thread = { ...original, ...change };
    f.local.deliver([receipt]);
  }
  assert.equal(f.messages.length, 0);
  f.thread = original;
  for (const failure of ['show', 'send']) {
    f.fail = failure;
    f.local.deliver([receipt]);
    assert(existsSync(f.file));
  }
  f.fail = undefined;
  f.open().deliver([receipt]);
  assert.equal(f.messages.length, 1);
});

test('restacks replace the old head, other threads cannot take over, expiry and cancellation stop delivery', t => {
  const f = fixture(t);
  f.register();
  f.thread.threadId = 'other';
  assert.throws(() => f.local.register(number, head, 'other', checkout));
  assert.throws(() => f.local.cancel(number, 'other'));
  f.thread.threadId = threadId;
  f.local.register(number, 'c'.repeat(40), threadId, checkout);
  f.local.deliver([receipt]);
  f.time += week;
  f.local.deliver([{ ...receipt, head: 'c'.repeat(40) }]);
  assert(!existsSync(f.file));
  f.register();
  f.onShow = () => f.local.cancel(number, threadId);
  f.local.deliver([receipt]);
  assert.equal(f.messages.length, 0);
  assert(!existsSync(f.file));
});

test('refuse shared files, symlinks and insecure directories', t => {
  const f = fixture(t);
  f.register();
  chmodSync(f.file, 0o640);
  f.local.deliver([receipt]);
  assert.throws(f.register, /private/);
  rmSync(f.file);
  symlinkSync(f.folder, f.file);
  assert.throws(f.register, /private/);
  rmSync(f.file);
  chmodSync(f.folder, 0o755);
  assert.throws(f.register, /private/);
  assert.equal(f.messages.length, 0);
});
