// The public workflow gets only a verification key. Statuses are a mailbox,
// never authority on their own. Bind both gates to this exact execution.
import { Buffer } from 'node:buffer';
import { createPublicKey, verify } from 'node:crypto';
import { appendFileSync } from 'node:fs';
import process from 'node:process';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

export const repo = 'trost-systems/snacklist';
export const repoId = 1429864759;
export const owner = 17020705;
export const workflow = 393139098;
export const validId = n => Number.isSafeInteger(n) && n > 0;
export const sha = s => typeof s === 'string' && /^[a-f0-9]{40}$/.test(s);
const states = ['pending', 'error', 'failure', 'success'];
const events = ['pull_request', 'merge_group', 'push', 'schedule', 'workflow_dispatch'];

export function message(job, state) {
  const retry = job.attempt === 2 && job.event === 'pull_request';
  if (!validId(job.id) || !(job.attempt === 1 || retry) || !sha(job.sha) || !events.includes(job.event) ||
      !states.includes(state)) throw new Error('Invalid native CI identity');
  return Buffer.from(JSON.stringify(['snacklist-mac-v1', repoId, workflow, job.id, job.attempt,
    job.event, job.sha, 'ios', 'ios-storekit', state]));
}

export const context = job => 'Snacklist Mac CI / ' + job.id + (job.attempt === 2 ? ' / 2' : '');
export const target = job => 'https://github.com/' + repo + '/actions/runs/' + job.id + '/attempts/' + job.attempt + '#mac-';

function valid(key, job, state, signature) {
  if (typeof signature !== 'string' || !/^[A-Za-z0-9_-]{86}$/.test(signature)) return false;
  const bytes = Buffer.from(signature, 'base64url');
  return bytes.toString('base64url') === signature && verify(null, message(job, state), key, bytes);
}

export function publicKey(encoded) {
  if (!/^[A-Za-z0-9_-]{59}$/.test(encoded)) throw new Error('Missing Mac verification key');
  const key = createPublicKey({ format: 'der', type: 'spki', key: Buffer.from(encoded, 'base64url') });
  if (key.asymmetricKeyType !== 'ed25519' ||
      key.export({ format: 'der', type: 'spki' }).toString('base64url') !== encoded) {
    throw new Error('Invalid Mac verification key');
  }
  return key;
}

// GitHub returns newest first. Other writers can neither claim a job nor
// supply its result. Do not fetch a status URL, parse comments or run payloads.
export function receipt(rows, job, key) {
  for (const row of rows) {
    if (row?.creator?.id !== owner || row.context !== context(job) || !states.includes(row.state) ||
        typeof row.target_url !== 'string' || !row.target_url.startsWith(target(job))) continue;
    const signature = row.target_url.slice(target(job).length);
    if (valid(key, job, row.state, signature)) return { state: row.state, signature };
  }
}

export function identity(env) {
  if (env.GITHUB_REPOSITORY !== repo || env.GITHUB_REPOSITORY_ID !== String(repoId) ||
      !/^[12]$/.test(env.GITHUB_RUN_ATTEMPT) || !/^[1-9]\d*$/.test(env.GITHUB_RUN_ID)) throw new Error('Unknown run');
  const job = { sha: env.GITHUB_SHA, id: Number(env.GITHUB_RUN_ID),
    attempt: Number(env.GITHUB_RUN_ATTEMPT), event: env.GITHUB_EVENT_NAME };
  message(job, 'pending');
  return job;
}

export async function offer(job, key, read, now = Date.now, pause = sleep) {
  // PR CI usually starts before the owner can review the change. Keep the
  // offer open alongside Linux CI. Queue and main decisions already exist.
  let deadline = now() + (job.event === 'pull_request' && job.attempt === 1 ? 10 : 2) * 60000;
  let claimed = false;
  while (now() < deadline) {
    const rows = await read().catch(() => []);
    const result = receipt(rows, job, key);
    if (result?.state === 'success') return result.signature;
    if (result?.state === 'failure') throw new Error('Isolated iOS checks failed. See the private Mac log.');
    // The Mac can decline before starting either gate, e.g. if its SDK is stale.
    if (result?.state === 'error') return;
    if (!claimed && result?.state === 'pending') {
      console.log('The Mac claimed both simulator gates for this revision.');
      claimed = true;
      deadline = now() + 57 * 60000;
    }
    await pause(claimed ? 20000 : 10000);
  }
  if (claimed) throw new Error('Missing final Mac result. Rerun failed jobs to use GitHub-hosted Macs.');
}

export function confirm(job, key, signature) {
  if (!valid(key, job, 'success', signature)) throw new Error('No matching signed result for both simulator gates');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const env = process.env;
  const job = identity(env);
  const key = publicKey(env.MAC_CI_KEY);
  if (process.argv[2] === 'offer') {
    const proof = await offer(job, key, async () => {
      const response = await fetch('https://api.github.com/repos/' + repo + '/commits/' + job.sha + '/statuses?per_page=100', {
        signal: AbortSignal.timeout(8000), redirect: 'error', headers: { authorization: 'Bearer ' + env.GH_TOKEN },
      });
      if (!response.ok) throw new Error('Status read unavailable');
      return response.json();
    });
    if (proof) appendFileSync(env.GITHUB_OUTPUT, 'proof=' + proof + '\nattempt=' + job.attempt + '\n');
    else console.log('Using GitHub-hosted Macs for both gates.');
  } else if (process.argv[2] === 'verify') {
    confirm(job, key, env.MAC_CI_PROOF);
    console.log('Verified both simulator gates on the isolated Mac for this run and commit.');
  } else throw new Error('Unknown mode');
}
