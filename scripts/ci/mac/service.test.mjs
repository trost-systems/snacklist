import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Duplex } from 'node:stream';
import test from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { capacity, execute, fill, helper, localArchive, repositoryReader, usableLink } from './service.mjs';

const job = { id: 1 };

function installerFixture(t) {
  const home = mkdtempSync(join(tmpdir(), 'mac-stop-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const agents = join(home, 'Library/LaunchAgents');
  const root = join(home, 'Library/Application Support/SnacklistNativeCI');
  const unit = join(agents, 'app.snacklist.native-ci.plist');
  mkdirSync(agents, { recursive: true });
  mkdirSync(root, { recursive: true });
  writeFileSync(join(home, 'node'), '#!/bin/sh\necho 24\n', { mode: 0o700 });
  // Run the installer in a temporary home without invoking system services.
  const installer = readFileSync(new URL('./install.sh', import.meta.url), 'utf8')
    .replaceAll('/bin/launchctl', 'mock_launchctl').replaceAll('/usr/bin/plutil', 'mock_plutil');
  const script = `
    uname() { echo Darwin; }
    id() { echo 501; }
    node() { echo "$HOME/node"; }
    mock_plutil() { echo "$worker"; }
    ticks=0
    sleep() { ticks=$((ticks + 1)); echo wait; }
    mock_launchctl() {
      [[ $2 == gui/501/app.snacklist.native-ci ]] || exit 2
      case $1 in
        print)
          if (( ticks == FAIL_AT )); then echo 'Permission denied' >&2; return 1; fi
          if (( ticks < DELAY )); then return 0; fi
          echo 'Could not find specified service' >&2
          return 113 ;;
        bootout) echo bootout; return "$BOOTOUT" ;;
        *) exit 2 ;;
      esac
    }
  ` + installer;
  const run = (delay, failAt = -1, bootout = 0, mode = '--stop') => spawnSync('/bin/bash', ['-c', script, 'install.sh', mode], {
    cwd: home, env: { HOME: home, DELAY: String(delay), FAIL_AT: String(failAt), BOOTOUT: String(bootout) },
    encoding: 'utf8', timeout: 5000,
  });
  writeFileSync(unit, 'agent');
  return { unit, disabled: join(root, 'disabled.plist'), run };
}

test('--stop waits for launchd, tolerates repeated stops and leaves the plist on timeout', t => {
  const { unit, disabled, run: stop } = installerFixture(t);
  const delayed = stop(2);
  assert.equal(delayed.status, 0, delayed.stderr);
  assert.equal(delayed.stdout, 'bootout\nwait\nwait\n');
  assert.equal(existsSync(unit), false);
  assert.equal(readFileSync(disabled, 'utf8'), 'agent');
  const idle = stop(0);
  assert.equal(idle.status, 0, idle.stderr);
  assert.equal(idle.stdout, '');
  writeFileSync(unit, 'agent');
  const stuck = stop(1000);
  assert.equal(stuck.status, 1);
  assert.match(stuck.stderr, /Timed out waiting for launchd/);
  assert.equal(existsSync(unit), true);
});

test('--stop can disable an already unloaded service with a plist still present', t => {
  const { unit, disabled, run } = installerFixture(t);
  const result = run(0);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, '');
  assert.equal(existsSync(unit), false);
  assert.equal(readFileSync(disabled, 'utf8'), 'agent');
});

test('a failed launchctl print cannot confirm an idle or unloaded service', t => {
  const { unit, disabled, run } = installerFixture(t);
  for (const [mode, failAt, output] of [
    ['--stop', 0, ''], ['--stop', 1, 'bootout\nwait\n'], ['--install', 0, ''],
  ]) {
    const result = run(2, failAt, 0, mode);
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, /launchctl print/);
    assert.equal(result.stdout, output);
    assert.equal(readFileSync(unit, 'utf8'), 'agent');
    assert.equal(existsSync(disabled), false);
  }
  assert.equal(run(2, -1, 1).status, 1);
  assert.equal(existsSync(unit), true);
});

test('a recheck refreshes every page of branch activity and live refs, including after a failed lookup', async () => {
  const activity = '/activity?ref=refs%2Fheads%2Fwork&direction=desc&per_page=100';
  const compare = '/compare/' + 'a'.repeat(40) + '...' + 'b'.repeat(40) + '?per_page=100&page=1';
  const pages = [[{ id: 2 }], [{ id: 1 }]];
  const calls = [];
  let offline = false;
  const read = repositoryReader((path, ...args) => {
    calls.push([path, ...args]);
    if (offline) throw new Error('offline');
    if (path === activity) return structuredClone(pages);
    return { status: 'ahead' };
  });
  const updates = () => read(activity, { paginate: true });
  const all = [activity, '--paginate', '--slurp'];
  assert.deepEqual(await updates(), pages.flat());
  pages.push([{ id: 0 }]);
  assert.deepEqual(await updates(), pages.flat());
  offline = true;
  await assert.rejects(updates(), /offline/);
  offline = false;
  pages.unshift([{ id: 3 }]);
  assert.deepEqual(await updates(), pages.flat());
  assert.deepEqual(calls, [all, all, all, all]);
  calls.length = 0;
  for (let i = 0; i < 2; i++) {
    await read(compare);
    await read('/git/ref/heads/work');
  }
  assert.deepEqual(calls, [[compare], ['/git/ref/heads/work'], ['/git/ref/heads/work']]);
});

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

test('one stale branch ref cannot block the other slots or authorize the stale run', async () => {
  const active = new Map();
  const assigned = [];
  let release;
  const slow = new Promise(resolve => { release = resolve; });
  const tasks = fill(active, 3, [8, 8, 7, 6, 5], async id => {
    if (id === 8) { await slow; throw new Error('branch ref expired'); }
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
