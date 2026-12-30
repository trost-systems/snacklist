// Run only from the private installed copy. GitHub never registers this host
// as a runner. The only write during normal operation is a signed CI status.
import { execFile } from 'node:child_process';
import { once } from 'node:events';
import { createConnection } from 'node:net';
import { createPrivateKey, createPublicKey, generateKeyPairSync, sign } from 'node:crypto';
import {
  appendFileSync, createReadStream, existsSync, lstatSync, readFileSync,
  mkdtempSync, rmSync, statfsSync, unlinkSync, writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import process from 'node:process';
import { createInterface } from 'node:readline';
import { setTimeout as pause } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isDeepStrictEqual, promisify } from 'node:util';
import { context, message, owner, receipt, repo, repoId, sha, target, workflow } from './receipt.mjs';
import { authorize, eligible, protectedTrunk } from './trust.mjs';

const root = join(homedir(), 'Library/Application Support/SnacklistNativeCI');
const lib = join(root, 'lib');
const file = join(root, 'mac.pem');
export const slots = [1, 2, 3];
const archive = slot => join(root, 'job-' + slot + '.tar.gz');
const marker = slot => join(root, 'rehearsed-' + slot);
const baseTree = '5a1c0f909d6bd6882e4c6e4046adb72630c7cd69';
const base = '/repos/' + repo;
const clean = { HOME: join(root, 'home'), PATH: '/usr/bin:/bin:/usr/sbin:/sbin', LANG: 'en_US.UTF-8' };
const space = () => {
  const disk = statfsSync(root);
  return disk.bavail * disk.bsize / (1024 ** 3);
};
const exec = promisify(execFile);
export function usableLink(info) {
  return /^\s*status: active\s*$/m.test(info) && !/\b(expensive|constrained)\b/i.test(info);
}

async function unmetered() {
  const options = { env: clean, timeout: 3000 };
  const route = await exec('/sbin/route', ['-n', 'get', 'default'], options);
  const name = /^\s*interface:\s*(en\d+)\s*$/m.exec(route.stdout)?.[1];
  if (!name) return false;
  return usableLink((await exec('/sbin/ifconfig', ['-v', name], options)).stdout);
}

// Check the host before taking on extra work. A busy Mac always leaves
// the normal hosted path available. Never evict a running test to make room.
export function capacity({ ac, network, free, pressure, memory }) {
  if (!ac || !network || pressure !== 1 || !Number.isFinite(memory) ||
      memory < 0 || memory > 100 || !Number.isFinite(free)) return 0;
  return slots.filter(n => free >= 55 + (n - 1) * 25 && memory >= 20 + (n - 1) * 10).length;
}

async function available() {
  const options = { env: clean, timeout: 5000 };
  const [power, network, pressure, memory] = await Promise.all([
    exec('/usr/bin/pmset', ['-g', 'batt'], options), unmetered(),
    exec('/usr/sbin/sysctl', ['-n', 'kern.memorystatus_vm_pressure_level'], options),
    exec('/usr/bin/memory_pressure', ['-Q'], options),
  ]);
  return capacity({ ac: power.stdout.includes("'AC Power'"), network, free: space(),
    pressure: Number(pressure.stdout), memory: Number(/memory free percentage: (\d+)%/.exec(memory.stdout)?.[1]) });
}

const gh = async (path, ...args) => JSON.parse((await exec('/opt/homebrew/bin/gh', [
  'api', '--hostname', 'github.com', path, ...args,
], { cwd: root, timeout: args.includes('--paginate') ? 90000 : 15000,
  maxBuffer: (args.includes('--paginate') ? 32 : 8) * 1024 * 1024,
  env: { ...clean, HOME: homedir(), GH_PROMPT_DISABLED: '1', GH_NO_UPDATE_NOTIFIER: '1' } })).stdout);

// Rechecks during a run must still see new pushes. Refresh the newest
// activity page every time and reuse the older pages only on an exact
// match. Comparisons between two full commit IDs are immutable.
export function repositoryReader(request) {
  let history;
  const comparisons = new Map();
  return async (path, { paginate = false } = {}) => {
    if (paginate) {
      if (history?.path === path && isDeepStrictEqual(await request(path), history.first)) return history.rows;
      const pages = await request(path, '--paginate', '--slurp');
      if (!Array.isArray(pages) || !pages.length || !pages.every(p => Array.isArray(p) && p.length)) {
        throw new Error('Invalid activity');
      }
      history = { path, first: pages[0], rows: pages.flat() };
      return history.rows;
    }
    if (!/^\/compare\/[a-f0-9]{40}\.\.\.[a-f0-9]{40}\?per_page=100&page=\d+$/.test(path)) return request(path);
    if (!comparisons.has(path)) {
      const result = await request(path);
      // Avoid retaining the patches for every historical push.
      comparisons.set(path, { ...result, files: undefined });
    }
    return comparisons.get(path);
  };
}
const read = repositoryReader((path, ...args) => gh(base + path, ...args));
const paired = async key => (await read('/actions/variables/SNACKLIST_MAC_CI_KEY')).value === encode(key);
const encode = key => createPublicKey(key).export({ type: 'spki', format: 'der' }).toString('base64url');

function log(line) {
  const path = join(root, 'logs/activity.log');
  if (existsSync(path) && lstatSync(path).size > 1024 * 1024) unlinkSync(path);
  appendFileSync(path, new Date().toISOString() + ' ' + line + '\n', { mode: 0o600 });
}

function privateFile(path, directory) {
  const attr = lstatSync(path);
  if (attr.uid !== process.getuid() || (attr.mode & 0o077) || !(directory ? attr.isDirectory() : attr.isFile())) {
    throw new Error('Unexpected installation permissions');
  }
}

async function preflight() {
  const [user, project, branch, rules] = await Promise.all([
    gh('/user'), gh(base), read('/branches/main'), read('/rules/branches/main?per_page=100'),
  ]);
  if (user.id !== owner || project.id !== repoId || project.full_name !== repo ||
      !protectedTrunk(branch, rules)) throw new Error('Unexpected identity or protections');
  return branch.commit.sha;
}

const descriptions = {
  pending: 'Verifying iOS and StoreKit on the isolated Mac',
  success: 'Both simulator gates passed on the isolated Mac',
  error: 'Mac unavailable before testing. Use GitHub-hosted CI.',
  failure: 'Missing or failed iOS or StoreKit result. Rerun on GitHub.',
};

const statuses = job => read('/commits/' + job.sha + '/statuses?per_page=100');

// A lost response to the claim must not strand a signed pending status
// for the entire test window. Read back the exact receipt before retrying.
export async function deliver(job, key, state, post, readBack) {
  for (let i = 0; i < 2; i++) {
    const posted = await post().catch(() => undefined);
    if (posted) {
      if (receipt([posted], job, key)?.state === state) return;
      break;
    }
    const latest = receipt(await readBack(job), job, key);
    if (latest?.state === state) return;
    if (latest?.state !== (state === 'pending' ? undefined : 'pending')) break;
  }
  throw new Error('Missing receipt');
}

async function send(key, job, state) {
  const signature = sign(null, message(job, state), key).toString('base64url');
  const post = () => gh(base + '/statuses/' + job.sha, '-X', 'POST', '-f', 'state=' + state,
    '-f', 'context=' + context(job), '-f', 'description=' + descriptions[state],
    '-f', 'target_url=' + target(job) + signature);
  await deliver(job, createPublicKey(key), state, post, statuses);
  log('run ' + job.id + ' ' + job.sha + ' ' + state);
}

// A public source tarball is hundreds of MB. On a Mac which already has
// the approved tree, read only Git objects, never the active worktree,
// its hooks or Git config. The worker independently reconstructs the tree.
export async function localArchive(tree, path, directory) {
  if (!sha(tree)) throw new Error('Invalid source tree');
  const file = join(directory, 'objects.path');
  if (!existsSync(file)) return false;
  privateFile(file, false);
  const objects = readFileSync(file, 'utf8').trimEnd();
  if (!isAbsolute(objects) || /[:\r\n]/.test(objects) || !existsSync(objects) ||
      !lstatSync(objects).isDirectory()) return false;
  const temp = mkdtempSync(join(directory, 'export-'));
  const options = { cwd: temp, timeout: 90000, env: { ...clean, GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1', GIT_NO_REPLACE_OBJECTS: '1', GIT_ALLOW_PROTOCOL: '', GIT_TERMINAL_PROMPT: '0',
    GIT_ALTERNATE_OBJECT_DIRECTORIES: objects } };
  try {
    await exec('/usr/bin/git', ['init', '-q', '--bare', '--template='], options);
    await exec('/usr/bin/git', ['archive', '--format=tar.gz', '-1', '--prefix=source/', '--output=' + path,
      tree], options);
    return true;
  } catch {
    if (existsSync(path)) unlinkSync(path);
    return false;
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

async function download(job, path) {
  if (await localArchive(job.tree, path, root)) {
    log('run ' + job.id + ' source from verified local tree');
    return;
  }
  log('run ' + job.id + ' source from GitHub');
  await exec('/usr/bin/curl', ['-q', '-fsS', '--proto', '=https', '--max-time', '360', '--max-filesize',
    '524288000', '--output', path, 'https://codeload.github.com/' + repo + '/tar.gz/' + job.sha],
  { cwd: root, env: clean, timeout: 370000 });
}

// launchd creates the socket in a root-owned directory, then drops to the
// login-disabled test user. Send only the archive after a fresh decision.
// The helper owns the protocol stream, test output goes to a private log.
function localSocket(slot) {
  if (!slots.includes(slot)) throw new Error('Invalid slot');
  const endpoint = '/private/var/run/app.snacklist.native-helper' + (slot === 1 ? '' : slot) + '.sock';
  const stat = lstatSync(endpoint);
  if (!stat.isSocket() || stat.uid !== process.getuid() || (stat.mode & 0o077)) {
    throw new Error('Unexpected local socket');
  }
  return createConnection({ path: endpoint });
}

export async function helper(job, permit, current, connect, source) {
  const fileInfo = lstatSync(source);
  const size = fileInfo.size;
  if (!sha(job.tree) || !fileInfo.isFile() || size < 1 || size > 524288000) return false;
  const socket = connect();
  const stop = () => socket.destroy();
  process.once('SIGTERM', stop);
  const timeout = setTimeout(stop, 48 * 60000);
  let checking = false;
  const watch = setInterval(async () => {
    if (checking) return;
    checking = true;
    try {
      if (space() < 30 || !await current()) stop();
    } catch {
      // A transient read failure is not a decision. A fresh positive
      // recheck remains mandatory at each transition and before success.
    } finally {
      checking = false;
    }
  }, 90000);
  try {
    await once(socket, 'connect');
    const replies = createInterface({ input: socket });
    socket.once('close', () => replies.close());
    let expected = 'ready';
    socket.write(['run', job.tree, size].join(' ') + '\n');
    for await (const stage of replies) {
      if (stage !== expected) return false;
      if (stage === 'passed') return true;
      if (!await permit(stage) || socket.destroyed) return false;
      if (stage === 'ready') {
        expected = 'checked';
        for await (const data of createReadStream(source, { highWaterMark: 1024 * 1024 })) {
          if (socket.destroyed) return false;
          if (!socket.write(data)) await once(socket, 'drain', { signal: AbortSignal.timeout(30000) });
        }
      } else {
        expected = 'passed';
        socket.write('approved\n');
      }
    }
    return false;
  } finally {
    clearTimeout(timeout);
    clearInterval(watch);
    process.removeListener('SIGTERM', stop);
    stop();
  }
}

const worker = slot => (job, permit, current) =>
  helper(job, permit, current, () => localSocket(slot), archive(slot));

export async function execute(job, current, fetchArchive, run, publish) {
  let phase = 'ready';
  let state = 'error';
  await publish('pending');
  try {
    await fetchArchive(job);
    const ok = await run(job, async stage => {
      if (stage !== phase || phase === 'testing' || !await current()) return false;
      phase = phase === 'ready' ? 'checked' : 'testing';
      return true;
    }, current);
    if (phase === 'testing' && ok && await current()) state = 'success';
  } finally {
    // Infrastructure can decline before execution. Never fall back after
    // starting tests, even on an exception, failed final check or lost worker.
    await publish(phase === 'testing' && state !== 'success' ? 'failure' : state);
  }
}

// One controller owns all claims. A slot never handles two archives, and
// the same Actions run cannot occupy multiple slots, even across scans.
export async function fill(active, limit, ids, inspect, start) {
  const claimed = new Set([...active.values()].map(item => item.id));
  const waiting = [...new Set(ids)].filter(id => !claimed.has(id));
  // Inspect at most one candidate per free worker. A stale run, a missing
  // branch ref or a transient GitHub error must not strand the other slots.
  while (waiting.length && active.size < limit) {
    const batch = waiting.splice(0, Math.min(slots.length, limit) - active.size);
    if (!batch.length) break;
    await Promise.all(batch.map(async id => {
      const job = await Promise.resolve().then(() => inspect(id)).catch(() => undefined);
      if (!job || job.id !== id) return;
      const slot = slots.find(n => !active.has(n));
      if (!slot) return;
      const done = Promise.resolve().then(() => start(slot, job)).finally(() => active.delete(slot));
      active.set(slot, { id, done });
    }));
  }
}

async function runOnce(key) {
  const active = new Map();
  let stopped = false;
  const stop = () => { stopped = true; };
  process.once('SIGTERM', stop);
  const inspect = async id => {
    if (stopped) return;
    const job = await authorize(id, read);
    if (!job) return;
    if (receipt(await statuses(job), job, createPublicKey(key)) || !await paired(key)) return;
    await preflight();
    if (!stopped) return job;
  };
  const start = async (slot, job) => {
    const current = async () => !stopped && await paired(key) &&
      isDeepStrictEqual(await authorize(job.id, read), job);
    const path = archive(slot);
    try {
      if (stopped) return;
      log('slot ' + slot + ' run ' + job.id);
      await execute(job, current, j => download(j, path), worker(slot), state => send(key, job, state));
    } catch {
      log('slot ' + slot + ' interrupted run ' + job.id);
    } finally {
      if (existsSync(path)) unlinkSync(path);
    }
  };
  try {
    do {
      try {
        const limit = await available();
        if (active.size < limit) {
          const page = await read('/actions/workflows/' + workflow + '/runs?status=in_progress&per_page=10');
          await fill(active, limit, page.workflow_runs.filter(eligible).map(r => r.id), inspect, start);
        }
      } catch {
        // Discovery failures must not interrupt a different approved job.
        log('No new work accepted. Check connectivity and GitHub access.');
      }
      if (!stopped && active.size) await Promise.race([pause(20000, null, { ref: false }),
        ...[...active.values()].map(item => item.done)]);
    } while (!stopped && active.size);
  } finally {
    await Promise.allSettled([...active.values()].map(item => item.done));
    process.removeListener('SIGTERM', stop);
  }
}

async function rehearse(slot) {
  const job = { tree: baseTree };
  const path = archive(slot);
  const record = marker(slot);
  if (existsSync(record)) unlinkSync(record);
  let passed = false;
  try {
    await execute(job, () => true, async () => {
      if (!await localArchive(job.tree, path, root)) throw new Error('Missing reviewed rehearsal tree');
    }, worker(slot), state => {
      console.log('Local rehearsal ' + slot + ' ' + state);
      passed = state === 'success';
    });
    if (!passed) throw new Error('Rehearsal failed');
    writeFileSync(record, job.tree + '\n', { mode: 0o600, flag: 'wx' });
  } finally {
    if (existsSync(path)) unlinkSync(path);
  }
}

async function main(mode, slot) {
  process.umask(0o077);
  if (process.platform !== 'darwin' || !process.getuid() ||
      fileURLToPath(import.meta.url) !== join(lib, 'service.mjs')) throw new Error('Expected private installation');
  for (const path of [root, lib, join(root, 'logs')]) privateFile(path, true);
  if (mode === 'pair' && !existsSync(file)) {
    const { privateKey } = generateKeyPairSync('ed25519');
    writeFileSync(file, privateKey.export({ type: 'pkcs8', format: 'pem' }), { flag: 'wx', mode: 0o600 });
  }
  privateFile(file, false);
  const key = createPrivateKey(readFileSync(file));
  if (mode === 'pair') console.log(encode(key));
  else if (mode === 'doctor') {
    const tip = await preflight();
    console.log('Verified account, repository and main protections on ' + tip);
    const capacity = await available().catch(() => 0);
    const completed = slots.filter(n => existsSync(marker(n)) && readFileSync(marker(n), 'utf8') === baseTree + '\n');
    const matching = await paired(key).catch(() => false);
    console.log('Rehearsed ' + completed.length + '/3. Current capacity ' + capacity + '/3. ' +
      (matching ? 'GitHub key verified.' : 'No matching GitHub verification key.'));
    if (!capacity) console.log('Check AC power, network, disk space and memory pressure.');
  } else if (mode === 'rehearse' && slots.includes(slot)) {
    await rehearse(slot);
  } else if (mode === 'once') {
    for (const n of slots) {
      privateFile(marker(n), false);
      if (readFileSync(marker(n), 'utf8') !== baseTree + '\n') throw new Error('Missing rehearsal');
    }
    await runOnce(key);
  }
  else throw new Error('Unknown command');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv[2], Number(process.argv[3])).catch(() => {
    // Never print a GitHub payload, gh error, private file or worker output.
    console.error('Mac CI unavailable. Check the installation, GitHub access and private logs.');
    process.exitCode = 1;
  });
}
