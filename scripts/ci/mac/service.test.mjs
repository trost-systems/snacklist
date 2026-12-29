import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Duplex } from 'node:stream';
import test from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { capacity, execute, fill, helper, localArchive, usableLink } from './service.mjs';

const job = { id: 1 };

test('local source uses only the approved tree, ignoring worktree, hooks and private files', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mac-source-'));
  const path = join(dir, 'job.tar.gz');
  const git = (...args) => execFileSync('/usr/bin/git', args, { cwd: dir, encoding: 'utf8' }).trim();
  try {
    git('init', '-q', '--template=');
    writeFileSync(join(dir, 'public'), 'reviewed');
    git('add', 'public');
    const tree = git('write-tree');
    writeFileSync(join(dir, 'public'), 'modified');
    writeFileSync(join(dir, 'private'), 'not part of this tree');
    // Any use of the working repository for archive would omit this file.
    mkdirSync(join(dir, '.git', 'info'), { recursive: true });
    writeFileSync(join(dir, '.git', 'info', 'attributes'), 'public export-ignore\n');
    assert.equal(await localArchive(tree, path, dir), false);
    writeFileSync(join(dir, 'objects.path'), join(dir, '.git/objects') + '\n', { mode: 0o600 });
    await assert.rejects(localArchive('HEAD', path, dir), /Invalid source tree/);
    assert.equal(await localArchive('c'.repeat(40), path, dir), false);
    assert.equal(existsSync(path), false);
    assert.equal(await localArchive(tree, path, dir), true);
    const tar = mode => execFileSync('/usr/bin/tar', [mode, path], { encoding: 'utf8' });
    assert.equal(tar('-tzf'), 'source/\nsource/public\n');
    assert.equal(tar('-xOzf'), 'reviewed');
    assert.equal(readdirSync(dir).some(f => f.startsWith('export-')), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('one slot per approved run, even on overlapping scans and a duplicate ID', async () => {
  const active = new Map();
  const runs = [];
  const barriers = new Map();
  const scan = limit => fill(active, limit, [9, 8, 8, 7, 6, 5, 4], id => {
    if (id === 9) return;
    if (id === 7) return { id: 8 };
    return { id };
  }, (slot, { id }) => {
    runs.push([slot, id]);
    return new Promise(resolve => barriers.set(id, resolve));
  });
  await scan(3);
  assert.deepEqual(runs, [[1, 8], [2, 6], [3, 5]]);
  await scan(3);
  assert.equal(runs.length, 3);
  barriers.get(6)();
  await active.get(2).done;
  assert.equal(active.size, 2);
  await scan(1);
  assert.equal(runs.length, 3);
  await fill(active, 3, [8, 5, 4], id => ({ id }), (slot, { id }) => runs.push([slot, id]));
  assert.deepEqual(runs.at(-1), [2, 4]);
  for (const resolve of barriers.values()) resolve();
  await Promise.all([...active.values()].map(item => item.done));
  assert.equal(active.size, 0);
});

test('one stale queue ref cannot block the other slots or authorize the stale run', async () => {
  const active = new Map();
  const assigned = [];
  let release;
  const slow = new Promise(resolve => { release = resolve; });
  const tasks = fill(active, 3, [8, 8, 7, 6, 5], async id => {
    if (id === 8) { await slow; throw new Error('queue ref expired'); }
    return { id };
  }, (slot, job) => {
    assigned.push([slot, job.id]);
    return slow;
  });
  await setImmediate();
  assert.deepEqual(assigned, [[1, 7], [2, 6]]);
  release();
  await tasks;
  assert.deepEqual(assigned.map(pair => pair[1]), [7, 6, 5]);
});

test('resource limits reduce new work and refuse unknown pressure readings', () => {
  const healthy = { ac: true, network: true, pressure: 1, memory: 44, free: 164 };
  assert.equal(capacity(healthy), 3);
  for (const [free, memory, count] of [[105, 40, 3], [104, 60, 2], [150, 39, 2],
    [79, 45, 1], [55, 20, 1], [54, 95, 0], [120, 19, 0], [120, NaN, 0], [NaN, 60, 0]]) {
    assert.equal(capacity({ ...healthy, memory, free }), count);
  }
  for (const change of [{ ac: false }, { network: false }, { pressure: 2 }, { pressure: undefined }]) {
    assert.equal(capacity({ ...healthy, ...change }), 0);
  }
});

test('skip restricted networks and unconfirmed links', () => {
  const network = 'en0: flags=8863<UP,BROADCAST>\n\tstatus: active\n';
  assert.equal(usableLink(network), true);
  for (const flags of [' constrained', 'xflags=4<WOL,CONSTRAINED>', 'eflags=4<EXPENSIVE,UP>']) {
    assert.equal(usableLink(network + flags), false);
  }
  assert.equal(usableLink('status: inactive'), false);
  assert.equal(usableLink(''), false);
});

async function protocol(replies, permit = () => true, tree = 'd'.repeat(40)) {
  const temp = mkdtempSync(join(tmpdir(), 'mac-test-'));
  const source = join(temp, 'archive');
  const writes = [];
  const connect = () => {
    const socket = new Duplex({
      read() {},
      write(data, _encoding, done) {
        writes.push(data.toString());
        const reply = replies.shift();
        if (reply) this.push(reply + '\n');
        else this.push(null);
        done();
      },
    });
    queueMicrotask(() => socket.emit('connect'));
    return socket;
  };
  try {
    writeFileSync(source, 'source');
    const ok = await helper({ tree }, permit, () => true, connect, source);
    return { writes, ok };
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

test('the helper receives only the declared archive and explicit authorization in order', async () => {
  const result = await protocol(['ready', 'checked', 'passed']);
  const frame = 'run ' + 'd'.repeat(40) + ' 6\n';
  assert.deepEqual(result, { ok: true, writes: [frame, 'source', 'approved\n'] });
  assert.deepEqual(await protocol(['ready'], () => false), { ok: false, writes: [frame] });
  assert.deepEqual(await protocol(['ready', 'checked'], s => s !== 'checked'),
    { ok: false, writes: [frame, 'source'] });
  assert.deepEqual(await protocol([], () => true, 'd'.repeat(39)), { ok: false, writes: [] });
  assert.deepEqual(await protocol([], () => true, '../source'), { ok: false, writes: [] });
  for (const replies of [['passed'], ['ready', 'passed'], ['ready', 'checked'], ['ready', 'bad']]) {
    assert.equal((await protocol(replies)).ok, false);
  }
});

async function harness({ valid = [true, true, true], outcome = true, stages = ['ready', 'checked'], fetch,
  error = false } = {}) {
  const events = [];
  let checks = 0;
  try {
    await execute(job, () => {
      events.push('recheck');
      return valid[checks++];
    }, fetch ?? (() => events.push('download')), async (assigned, permit) => {
      assert.equal(assigned, job);
      for (const stage of stages) {
        if (!await permit(stage)) return false;
        events.push(stage);
      }
      if (error) throw new Error('helper lost');
      return outcome;
    }, state => events.push(state));
  } catch (e) {
    events.push(e.message);
  }
  return events;
}

test('rechecks before extraction, test execution and success', async () => {
  assert.deepEqual(await harness(), [
    'pending', 'download', 'recheck', 'ready', 'recheck', 'checked', 'recheck', 'success',
  ]);
});

test('refuses to feed a withdrawn change to the helper', async () => {
  assert.deepEqual(await harness({ valid: [false] }), ['pending', 'download', 'recheck', 'error']);
});

test('a late hold stops execution, including after receipt of the archive', async () => {
  assert.deepEqual(await harness({ valid: [true, false] }),
    ['pending', 'download', 'recheck', 'ready', 'recheck', 'error']);
  assert.equal((await harness({ valid: [true, true, false] })).at(-1), 'failure');
});

test('missing input, lost agent or reordered protocol cannot issue a proof', async () => {
  assert.deepEqual(await harness({ fetch: () => { throw new Error('archive'); } }), ['pending', 'error', 'archive']);
  for (const stages of [[], ['checked'], ['ready'], ['ready', 'ready'], ['unknown']]) {
    assert.equal((await harness({ stages })).at(-1), 'error');
  }
  assert.equal((await harness({ stages: ['ready', 'checked', 'checked'] })).at(-1), 'failure');
});

test('a test failure or interrupted execution never falls through to a second attempt', async () => {
  assert.equal((await harness({ outcome: false })).at(-1), 'failure');
  assert.deepEqual((await harness({ error: true })).slice(-2), ['failure', 'helper lost']);
});
