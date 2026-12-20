// Standalone supervisor. No GitHub, store or PostHog credentials. Never
// check out a PR or execute generated code on the owner's Mac.
import { Buffer } from 'node:buffer';
import { createPrivateKey, createPublicKey, generateKeyPairSync, sign } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import process from 'node:process';
import { pathsFor, prompt, repairFiles, schema } from '../../ops/release-guard/lib/repair.mjs';
import { handoffs } from './after-merge.mjs';

const endpoint = 'https://snacklist-release-guard.vercel.app/api/worker';
const home = homedir();
const folder = join(home, '.snacklist-worker');
const path = join(folder, 'identity.pem');
const cli = join(home, '.local/bin/codex');
const gitleaks = '/opt/homebrew/bin/gitleaks';
const flutter = JSON.parse(readFileSync(new URL('../../.fvmrc', import.meta.url), 'utf8')).flutter;
if (!/^\d+\.\d+\.\d+$/.test(flutter)) throw new Error('Invalid installed SDK version');
const dart = join(home, 'fvm/versions', flutter, 'bin/cache/dart-sdk/bin/dart');
const clean = { HOME: home, PATH: '/usr/bin:/bin:/usr/sbin:/sbin', LANG: 'en_US.UTF-8', TMPDIR: tmpdir() };
function identity(create) {
  if (create && !existsSync(path)) {
    mkdirSync(folder, { recursive: true, mode: 0o700 });
    const holder = lstatSync(folder);
    if (!holder.isDirectory() || holder.mode & 0o077 || holder.uid !== process.getuid()) throw new Error('Use an owner-only key directory');
    const result = generateKeyPairSync('ed25519');
    writeFileSync(path, result.privateKey.export({ type: 'pkcs8', format: 'pem' }), { flag: 'wx', mode: 0o600 });
  }
  const file = lstatSync(path);
  if (!file.isFile() || file.mode & 0o077 || file.uid !== process.getuid()) throw new Error('Use an owner-only key file');
  const privateKey = createPrivateKey(readFileSync(path));
  const key = createPublicKey(privateKey).export({ type: 'spki', format: 'der' }).toString('base64url');
  return { privateKey, key };
}
export function signedRequest(credentials, at, payload) {
  const message = payload ? endpoint + '\nreply\n' + at + '\n' + JSON.stringify(payload) : endpoint + '\nclaim\n' + at;
  const signature = sign(null, Buffer.from(message), credentials.privateKey).toString('base64url');
  return { key: credentials.key, at, signature, ...(payload ? { payload } : {}) };
}
async function request(payload) {
  const response = await fetch(endpoint, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(55000),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(signedRequest(identity(false), Date.now(), payload)) });
  if (!response.ok) throw new Error('Worker request declined');
  return response.json();
}

function validate(job) {
  if (typeof job.feature !== 'string' || !/^[a-z]+$/.test(job.feature) ||
      !/^incident\/[a-z]+-[a-f0-9]{20}$/.test(job.branch) || !job.branch.startsWith('incident/' + job.feature + '-') ||
      !job.target.startsWith(job.feature + '/') || !['ios', 'android', 'web'].includes(job.platform) ||
      !/^[a-f0-9]{40}$/.test(job.base) || !Number.isSafeInteger(job.line) || job.line < 0 || job.line > 100000 ||
      !['NullError', 'TypeError', '_TypeError', 'StateError', 'RangeError', 'AssertionError', 'FormatException',
        'FlutterError', 'NoSuchMethodError', 'Exception', 'Other'].includes(job.category)) throw new Error('Unexpected job');
  pathsFor(job.target, job.build);
}
export function codexArgs() {
  return ['exec', '--ignore-user-config', '--disable', 'shell_tool', '--disable', 'apps', '--disable', 'plugins',
    '--disable', 'hooks', '--disable', 'memories', '-c', 'agents.enabled=false', '-c', 'web_search="disabled"',
    '--ephemeral', '--sandbox', 'read-only', '--skip-git-repo-check',
    '--output-schema', 'schema.json', '--output-last-message', 'answer.json', '-'];
}
export function sessionReady(exec = spawnSync) {
  const login = exec(cli, ['login', 'status'], { env: clean, timeout: 10000, encoding: 'utf8' });
  if (login.status !== 0 || !(login.stdout + login.stderr).includes('Logged in using ChatGPT')) return false;
  const checker = exec(gitleaks, ['version'], { env: clean, timeout: 10000, encoding: 'utf8' });
  return checker.status === 0;
}
// The installed SDK reads stdin in a fresh directory, with no package
// graph or executable project. Format the proposed files without running
// either of them. Reject changes outside the selected source lines.
export function formattedProposal(job, answer, cwd, exec = spawnSync) {
  function format(input) {
    const result = exec(dart, ['--suppress-analytics', 'format', '--output=show', '--show=none',
      '--summary=none', '--language-version=3.13'], { cwd, env: { ...clean, HOME: cwd }, input,
      encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'], timeout: 10000, maxBuffer: 256000 });
    if (result.status !== 0 || !result.stdout?.trim()) throw new Error('Dart formatting failed');
    return result.stdout;
  }
  const [edit, regression] = repairFiles(job, job.source, answer);
  const updated = format(edit.content);
  const proposed = { ...answer, test: format(regression.content) };
  if (updated !== edit.content) {
    const start = job.source.indexOf(answer.before);
    const end = start + answer.before.length;
    const prefix = job.source.slice(0, job.source.lastIndexOf('\n', start - 1) + 1);
    const newline = job.source.indexOf('\n', end);
    const suffix = newline < 0 ? '' : job.source.slice(newline + 1);
    if (!updated.startsWith(prefix) || !updated.endsWith(suffix)) throw new Error('Formatting changed the scope');
    proposed.before = job.source.slice(prefix.length, job.source.length - suffix.length);
    proposed.after = updated.slice(prefix.length, updated.length - suffix.length);
  }
  const verified = repairFiles(job, job.source, proposed);
  if (verified[0].content !== updated) throw new Error('Formatting changed the target');
  return proposed;
}

export function planRepair(job, exec = spawnSync) {
  validate(job);
  const cwd = mkdtempSync(join(tmpdir(), 'snacklist-repair-'));
  try {
    writeFileSync(join(cwd, 'schema.json'), JSON.stringify(schema), { mode: 0o600 });
    const plan = exec(cli, codexArgs(), { cwd, env: clean, input: prompt(job, job.source),
      timeout: 15 * 60000, killSignal: 'SIGKILL', stdio: ['pipe', 'ignore', 'ignore'] });
    if (plan.status !== 0) throw new Error('No safe result');
    const output = join(cwd, 'answer.json');
    const file = lstatSync(output);
    if (!file.isFile() || file.size > 32000) throw new Error('Invalid response');
    const answer = formattedProposal(job, JSON.parse(readFileSync(output, 'utf8')), cwd, exec);
    const files = repairFiles(job, job.source, answer);
    const audit = exec(gitleaks, ['stdin', '--redact', '--no-banner'], { cwd, env: clean, timeout: 15000,
      input: files.map(f => f.content).join('\n'), stdio: ['pipe', 'ignore', 'ignore'] });
    if (audit.status !== 0) throw new Error('Review required');
    return answer;
  } finally { rmSync(cwd, { recursive: true, force: true }); }
}
export function notificationArgs(command, channel) {
  const args = [command, String(channel.at), String(channel.count)];
  if (command === 'workflow' && channel.count === 1 &&
      ['candidate', 'plan', 'build', 'upload', 'production'].includes(channel.stage) &&
      Number.isSafeInteger(channel.sequence) && channel.sequence > 0) {
    return [...args, channel.blocked ? 'blocked' : channel.stage, String(channel.sequence)];
  }
  const numbers = command === 'update' && Array.isArray(channel.pulls) ?
    [...new Set(channel.pulls.filter(n => Number.isSafeInteger(n) && n > 0))] : [];
  return [...args, ...numbers.slice(0, Math.min(3, channel.count)).map(String)];
}
export function notifyLocally(alert, exec = spawnSync) {
  const helper = join(home, 'Applications/Snacklist Releases.app/Contents/MacOS/Alerts');
  if (!alert || !existsSync(helper)) return;
  for (const [command, channel] of [['update', alert], ['publication', alert.publication],
    ['workflow', alert.workflow ?? { count: 0, at: 0 }]]) {
    if (!channel || !Number.isSafeInteger(channel.at) || channel.at < 0 || !Number.isSafeInteger(channel.count) ||
      channel.count < 0 || channel.count > 10000) continue;
    const args = notificationArgs(command, channel);
    const send = values => exec(helper, values, {
      env: clean, timeout: 10000, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
    });
    let message = send(args);
    // The original helper rejects additional arguments before showing anything.
    if (args.length > 3 && message.status === 2 && command === 'update') message = send(args.slice(0, 3));
    if (message.status === 0 && message.stdout.trim() === 'Mac alert accepted') {
      console.log(new Date().toISOString(), 'alert accepted');
    }
  }
}
export async function cycle(send = request, exec = spawnSync, notify = undefined) {
  if (!sessionReady(exec)) throw new Error('Check current Codex login and gitleaks');
  const { job, alert } = await send();
  if (notify) notify(alert);
  if (!job) return 'idle';
  let answer;
  try { answer = planRepair(job, exec); }
  catch { answer = { outcome: 'decline' }; }
  const receipt = await send({ branch: job.branch, base: job.base, answer });
  return Number.isSafeInteger(receipt.number) ? 'proposed' : 'manual';
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const command = process.argv[2];
  if (command === 'pair') console.log(identity(true).key);
  else if (command === 'doctor') {
    identity(false);
    if (!sessionReady()) throw new Error('Check current Codex login and gitleaks');
    if (spawnSync(dart, ['--version'], { env: clean, timeout: 5000 }).status !== 0) throw new Error('Check the FVM SDK');
    console.log('Owner-only worker key, ChatGPT login, Dart formatter and gitleaks available');
  } else if (command === 'ping') {
    const reply = await request({ ping: true });
    if (reply.paired !== true) throw new Error('Pair this Mac in the release inbox');
    console.log('The guard accepted a signed request from this Mac');
  } else if (command === 'once') console.log(await cycle());
  else if (command === 'serve' && process.platform === 'darwin') {
    const local = handoffs();
    const notice = alert => {
      notifyLocally(alert);
      try { local.deliver(alert?.merges); }
      catch { console.warn(new Date().toISOString(), 'check local follow-up storage'); }
    };
    let last;
    for (;;) {
      let status;
      try {
        status = await cycle(request, spawnSync, notice);
      } catch {
        status = 'unavailable';
        // Even a signed-out model should not silence approval alerts.
        try { notice((await request({ ping: true })).alert); } catch { /* offline */ }
      }
      if (status !== last || status === 'proposed') console.log(new Date().toISOString(), status);
      last = status;
      await delay(status === 'unavailable' ? 600000 : 240000);
    }
  } else throw new Error('Use pair, doctor, ping, once or serve');
}
