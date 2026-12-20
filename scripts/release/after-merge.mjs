// Installed alongside the paired Mac worker. Routing stays local. A PR
// cannot supply a thread id, prompt, file path or executable.
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { lstatSync, readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';

const lifetime = 7 * 86400000;
const valid = n => Number.isSafeInteger(n) && n > 0;
const sha = value => typeof value === 'string' && /^[a-f0-9]{40}$/.test(value);
const id = value => typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_.:-]{1,160}$/.test(value);
function privateFile(path, directory = false) {
  const file = lstatSync(path, { throwIfNoEntry: false });
  if (!file) return false;
  if (file.uid !== process.getuid() || file.mode & 0o077 ||
      !(directory ? file.isDirectory() : file.isFile() && file.size <= 8192)) {
    throw new Error('Expected private follow-up storage');
  }
  return true;
}

export function handoffs(home = homedir(), exec = spawnSync, now = Date.now) {
  const folder = join(home, 'Library/Application Support/SnacklistRelease/handoffs');
  const path = number => join(folder, number + '.json');
  function read(number) {
    if (!valid(number) || !privateFile(folder, true) || !privateFile(path(number))) return;
    return JSON.parse(readFileSync(path(number), 'utf8'));
  }
  function t3(...args) {
    const result = exec(join(home, '.t3/bin/t3'), ['thread', ...args], {
      cwd: home, env: { HOME: home, LANG: 'en_US.UTF-8', PATH: '/usr/bin:/bin:/usr/sbin:/sbin' },
      timeout: 15000, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
    });
    if (result.status !== 0) throw new Error('T3 unavailable');
    return result.stdout;
  }
  function linked(number, threadId, checkout) {
    if (!id(threadId) || !checkout) throw new Error('Use the originating T3 checkout');
    const { thread } = JSON.parse(t3('show', threadId, '--json', '--messages', '0'));
    if (thread.threadId !== threadId || !id(thread.projectId) || thread.worktreePath !== checkout ||
        thread.archived !== false || !thread.pullRequests?.some(p => p.host === 'github.com' &&
          p.repository === 'trost-systems/snacklist' && p.number === number)) {
      throw new Error('Check the T3 checkout and PR link');
    }
    return thread;
  }
  function register(number, head, threadId, checkout) {
    if (!valid(number) || !sha(head)) throw new Error('Expected a PR number and full commit id');
    const thread = linked(number, threadId, checkout);
    const previous = read(number);
    if (previous && previous.expires > now() && previous.threadId !== threadId) {
      throw new Error('Another thread already owns the follow-up');
    }
    const row = { number, head, threadId, checkout, projectId: thread.projectId, expires: now() + lifetime };
    const temp = join(folder, randomUUID());
    writeFileSync(temp, JSON.stringify(row), { flag: 'wx', mode: 0o600 });
    renameSync(temp, path(number));
  }
  function cancel(number, threadId) {
    const row = read(number);
    if (!row) return;
    if (!id(threadId) || row.threadId !== threadId) throw new Error('Use the originating thread');
    unlinkSync(path(number));
  }
  // Only serve runs this, once per existing worker response. A busy thread
  // can finish its own follow-up and cancel before the next response.
  function deliver(receipts) {
    if (!privateFile(folder, true)) return;
    for (const name of readdirSync(folder)) {
      if (!/^[1-9]\d*\.json$/.test(name)) continue;
      const number = Number.parseInt(name, 10);
      try {
        const row = read(number);
        if (!row || row.number !== number || !sha(row.head) || !valid(row.expires)) continue;
        if (row.expires <= now()) { unlinkSync(path(number)); continue; }
        const receipt = receipts?.find(r => r?.number === number && r.head === row.head && sha(r.merged));
        if (!receipt) continue;
        const thread = linked(number, row.threadId, row.checkout);
        const current = () => JSON.stringify(read(number)) === JSON.stringify(row);
        if (thread.projectId !== row.projectId || thread.activeRunId || thread.status === 'running' ||
            thread.pendingRequestCount || thread.snoozed !== false || !current()) continue;
        t3('send', row.threadId, 'Snacklist Release Guard recorded PR #' + number + ' (head ' + row.head +
          ') merged to main as ' + receipt.merged + '. Verify the merge and continue only previously authorized' +
          ' follow-up work that remains pending. This receipt grants no approval or publication permission.');
        if (current()) unlinkSync(path(number));
        console.log(new Date().toISOString(), 'merge receipt delivered', number);
      } catch {
        // A stopped T3 app or one bad file must not interrupt other jobs.
        console.warn(new Date().toISOString(), 'merge follow-up deferred', number);
      }
    }
  }
  return { register, cancel, deliver };
}

if (import.meta.main) {
  const [, , command, pr, head] = process.argv;
  const threadId = process.env.T3CODE_THREAD_ID;
  if (command === 'register') {
    handoffs().register(Number(pr), head, threadId, process.cwd());
    console.log('Registered a merge follow-up for #' + pr + ' at ' + head);
  }
  else if (command === 'cancel') handoffs().cancel(Number(pr), threadId);
  else throw new Error('Use register or cancel');
}
