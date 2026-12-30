// Run from the reviewed checkout on the owner's Mac. This operator has
// no PR argument and can only send a neutral check on the #995 squash.
import { Buffer } from 'node:buffer';
import { spawnSync } from 'node:child_process';
import { createHash, createPrivateKey, createPublicKey, randomBytes, sign } from 'node:crypto';
import { closeSync, constants, fstatSync, lstatSync, openSync, readFileSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { setTimeout as delay } from 'node:timers/promises';
import { isDeepStrictEqual } from 'node:util';
import { api, appId, owner, repo, repoId, stateRepo } from '../../ops/release-guard/lib/github.mjs';
import { checkIssuer, latestLeadCheck, leadInstallation } from '../../ops/release-guard/lib/lead-check.mjs';
import { deployedRevision, rehearsalHead, rehearsalName, rehearsalPath, rehearsalRevision,
  rehearsalRun } from '../../ops/release-guard/lib/lead-rehearsal.mjs';

class CleanupUnconfirmed extends Error {}
class ReceiverUnavailable extends Error {}
const demand = ok => { if (!ok) throw new Error('Lead rehearsal stopped'); };
const statePath = '/repos/' + stateRepo;
const project = '/repos/' + repo;

function macKey() {
  const root = join(homedir(), 'Library/Application Support/SnacklistRelease');
  const folder = join(root, 'lead');
  for (const dir of [root, folder]) {
    const stat = lstatSync(dir);
    demand(realpathSync(dir) === dir && stat.isDirectory() && stat.uid === process.getuid() && !(stat.mode & 0o077));
  }
  const fd = openSync(join(folder, 'app.pem'), constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const stat = fstatSync(fd);
    demand(stat.isFile() && stat.nlink === 1 && stat.uid === process.getuid() && (stat.mode & 0o777) === 0o600 &&
      stat.size > 1024 && stat.size < 16384);
    const key = createPrivateKey(readFileSync(fd));
    const der = createPublicKey(key).export({ type: 'spki', format: 'der' });
    // The first registration was generated on the shared machine.
    demand(key.asymmetricKeyType === 'rsa' &&
      createHash('sha256').update(der).digest('base64') !== 'w+S64l0PpvwrOZcPt0h4k7EPuMWmaxVvoYbtUuiJcY0=');
    return key;
  } finally { closeSync(fd); }
}

function jwt(key) {
  const now = Math.floor(Date.now() / 1000);
  const encode = obj => Buffer.from(JSON.stringify(obj)).toString('base64url');
  const body = encode({ alg: 'RS256', typ: 'JWT' }) + '.' +
    encode({ iss: 'Iv23lirgFnUD0LRTCciK', iat: now - 60, exp: now + 240 });
  return body + '.' + sign('RSA-SHA256', Buffer.from(body), key).toString('base64url');
}

async function token(call, auth, grant, use) {
  const access = await call('/app/installations/' + leadInstallation + '/access_tokens', auth, 'POST', grant);
  demand(typeof access?.token === 'string' && access.token.length > 0);
  let result;
  try {
    demand(access.permissions?.metadata === 'read' &&
      Object.entries(access.permissions).every(([k, v]) => grant.permissions[k] === v) &&
      Object.keys(access.permissions).length === Object.keys(grant.permissions).length);
    result = { value: await use(access.token) };
  } catch (error) { result = { error }; }
  try { await call('/installation/token', access.token, 'DELETE'); }
  catch {
    // Cleanup is required even if GitHub lost the check response.
    throw new CleanupUnconfirmed('Could not confirm revocation of a temporary App token');
  }
  if ('error' in result) throw result.error;
  return result.value;
}

export async function sendRehearsal(external, key, call = api, deployed = deployedRevision) {
  const revision = rehearsalRevision(external, Date.now());
  demand(revision);
  const auth = jwt(key);
  const app = await call('/app', auth);
  const rows = await call('/app/installations?per_page=100', auth);
  demand(Array.isArray(rows) && rows.length === 1 && app.events?.length === 0);
  // Don't filter this read by repository. That could hide a second grant.
  await token(call, auth, { permissions: { metadata: 'read' } }, async access => {
    const list = await call('/installation/repositories?per_page=100', access);
    demand(checkIssuer(app, rows[0], list) && list.repositories[0].full_name === repo);
  });
  const grant = { 'repository_ids': [repoId], permissions: { metadata: 'read', checks: 'write' } };
  demand(await deployed() === revision && rehearsalRevision(external, Date.now()) === revision);
  return token(call, auth, grant, async access => {
    // The deployment or protected tip can move while GitHub issues the token.
    demand(await deployed() === revision && rehearsalRevision(external, Date.now()) === revision);
    // Never retry an ambiguous POST. The check and receipt carry the same
    // public marker so a later verification can be completely read-only.
    const run = await call(project + '/check-runs', access, 'POST', {
      name: rehearsalName, 'head_sha': rehearsalHead, 'external_id': external, status: 'completed',
      conclusion: 'neutral', output: { title: 'Delivery rehearsal only',
        summary: 'Testing the signed webhook on a historical commit. This does not authorize a merge or release.' },
    });
    const proof = rehearsalRun(run, external);
    demand(proof);
    return proof;
  });
}

// Never pass an App token to a subprocess or fetch Guard's approval data.
function local(command, args, cwd = new URL('../../', import.meta.url), env = {}) {
  const result = spawnSync(command, args, { cwd, timeout: 15000, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
    env: { HOME: homedir(), PATH: '/usr/bin:/bin', GH_PROMPT_DISABLED: '1', GH_NO_UPDATE_NOTIFIER: '1', ...env } });
  demand(result.status === 0);
  return result.stdout.trim();
}
function read(path) {
  return JSON.parse(local('/opt/homebrew/bin/gh', ['api', '--hostname', 'github.com', path]));
}

// Checks write alone didn't deliver a different App's completed run.
// Check the recipient, not the issuer, before opening the Mac key. Never
// require a current subscription just to verify a receipt already sent.
export function requireReceiver(get = read) {
  const slug = 'snacklist-release-guard';
  try {
    const app = get('/apps/' + slug);
    if (app?.id === appId && app.slug === slug && app.owner?.id === 267752722 &&
        app.permissions?.checks === 'write' && Array.isArray(app.events) && app.events.includes('check_run')) return;
  } catch { /* Treat unavailable metadata as an unverified receiver. */ }
  throw new ReceiverUnavailable('Guard check_run subscription unconfirmed');
}

// Vercel can skip commits that don't affect Guard. Always bind the receipt to
// the served revision. For an older deployment require a clean protected tip,
// identical Guard and operator code AND the project's own Git skip decision.
export function rehearsalSource(head, branch, live, cwd = new URL('../../', import.meta.url)) {
  const sha = value => typeof value === 'string' && /^(?!0{40}$)[a-f0-9]{40}$/.test(value);
  demand(sha(head) && sha(live) && live !== rehearsalHead &&
    branch?.protected === true && branch.commit?.sha === head);
  const git = (...args) => local('/usr/bin/git', ['--no-replace-objects', ...args], cwd);
  demand(git('rev-parse', 'HEAD') === head && git('status', '--porcelain', '--untracked-files=all') === '');
  if (live === head) return live;
  git('merge-base', '--is-ancestor', live, head);
  git('diff', '--quiet', '--no-ext-diff', '--no-textconv', '--ignore-submodules=none', live, head,
    '--', 'ops/release-guard', 'scripts/release/lead-rehearsal.mjs');
  const ignore = 'ops/release-guard/vercel-ignore.sh';
  git('ls-files', '--error-unmatch', '--', ignore);
  local('/bin/bash', [ignore], cwd, {
    GIT_NO_REPLACE_OBJECTS: '1', VERCEL: '1', VERCEL_ENV: 'production', VERCEL_GIT_COMMIT_REF: 'main',
    VERCEL_GIT_COMMIT_SHA: head, VERCEL_GIT_PREVIOUS_SHA: live,
  });
  return live;
}

// Wait briefly for delivery. Only a missing read can be retried. Once a
// receipt exists, any inconsistency stops immediately.
async function withDeliveryWait(path) {
  if (path.startsWith(statePath + '/contents/lead-rehearsals/')) {
    for (const ms of [1000, 2000, 4000, 8000]) {
      try { return read(path); } catch { await delay(ms); }
    }
  }
  return read(path);
}

export async function confirmRehearsal(external, sent, get = read, deployed = deployedRevision) {
  const revision = rehearsalRevision(external, Date.now());
  demand(revision);
  const file = await get(statePath + rehearsalPath(external) + '?ref=main');
  demand(file?.encoding === 'base64' && file.type === 'file' && file.size > 0 && file.size <= 1024);
  const proof = JSON.parse(Buffer.from(file.content, 'base64'));
  demand(Number.isSafeInteger(proof.id) && proof.id > 0 &&
    isDeepStrictEqual(proof, { id: proof.id, head: rehearsalHead, name: rehearsalName, external, conclusion: 'neutral' }) &&
    (!sent || isDeepStrictEqual(proof, sent)));
  demand(await latestLeadCheck(path => get(project + path), proof) && await deployed() === revision &&
    rehearsalRevision(external, Date.now()) === revision);
  return proof.id;
}

async function main([mode, value, ...extra]) {
  demand(process.platform === 'darwin' && process.getuid() > 0 && !process.env.CI && !extra.length &&
    ['--preflight', '--send', '--verify'].includes(mode) && value);
  demand(read('/user').id === owner);
  const state = read(statePath);
  demand(state.private === true && state.id === 1503200288 && state.default_branch === 'main');
  const current = async () => rehearsalSource(value, read(project + '/branches/main'), await deployedRevision());
  let external = value;
  if (mode !== '--verify') {
    const live = await current();
    requireReceiver();
    if (mode === '--preflight') {
      console.log('Verified source and Guard check_run subscription at ' + live + '. No check sent.');
      return;
    }
    external = 'probe-v1.' + live + '.' + Date.now() + '.' + randomBytes(16).toString('hex');
  }
  const revision = rehearsalRevision(external, Date.now());
  demand(revision);
  let sent;
  if (mode === '--send') {
    console.log('For a read-only retry use --verify ' + external);
    sent = await sendRehearsal(external, macKey(), api, current);
    console.log('Sent neutral check ' + sent.id + '. Both installation tokens revoked.');
  }
  const id = await confirmRehearsal(external, sent, sent ? withDeliveryWait : read);
  console.log('Verified signed delivery of neutral check ' + id + ' on Guard ' + revision + '.');
}

if (import.meta.main) {
  try { await main(process.argv.slice(2)); }
  catch (error) {
    // No provider error, key path, token or response content in output.
    if (error instanceof ReceiverUnavailable) {
      console.error('Cannot verify the Release Guard App or its Check run subscription. No key opened or check sent.');
    } else if (error instanceof CleanupUnconfirmed) {
      console.error('App token revocation unconfirmed. Keep delegation off until expiry or verified revocation.');
    } else {
      console.error('Rehearsal unconfirmed. Check the Mac, owner and deployment. If a marker was printed, use --verify.');
    }
    process.exitCode = 1;
  }
}
