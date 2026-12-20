// All jobs that consume release credentials enter GitHub review together.
// Like the existing "Uploaded <sha>" marker, these receipts are job names
// rendered by Actions from needs.*.outputs, not files that a build can
// replace. Never take instructions, code or credentials from the producer.
import { appendFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import process from 'node:process';

function requireState(ok, reason) {
  if (!ok) throw new Error(reason);
}

export function inventory(page, { run, attempt, head }) {
  requireState(Array.isArray(page.jobs) && page.jobs.length === page.total_count &&
    page.jobs.every(job => String(job.run_id) === run && String(job.run_attempt) === attempt &&
      job.head_sha === head && typeof job.name === 'string'), 'Unexpected release attempt');
  return page.jobs;
}

function one(jobs, prefix) {
  const found = jobs.filter(j => j.name === prefix || j.name.startsWith(prefix + ' '));
  requireState(found.length <= 1, 'Ambiguous release job ' + prefix);
  return found[0];
}

function passed(job) {
  if (job?.status !== 'completed') return false;
  requireState(job.conclusion === 'success', 'Release prerequisite did not pass: ' + job.name);
  return true;
}

export function allocation(jobs, target, platform) {
  if (!passed(one(jobs, 'plan'))) return;
  const receipt = one(jobs, 'Allocated');
  if (!passed(receipt)) return;
  const [, sha, version, build, refresh, purchases] =
    /^Allocated ([0-9a-f]{40}) (\d+\.\d+\.\d+) ([1-9]\d{0,9}) (true|false) (true|false)$/.exec(receipt.name) ?? [];
  if (receipt.name === 'Allocated ' + target + ' skip' && /^[a-f0-9]{40}$/.test(target)) {
    return { enabled: 'false' };
  }
  requireState(sha && sha === target && Number(build) <= 2100000000, 'Invalid allocation or different revision');
  if (platform === 'web' && refresh === 'true') return { enabled: 'false' };
  return { enabled: 'true', version, build, purchases };
}

export function uploadSlot(jobs, now = Date.now()) {
  if (!passed(one(jobs, 'android-build'))) return;
  const slot = one(jobs, 'Play edit');
  if (!slot) return;
  requireState(slot.status !== 'completed', 'Play edit lock expired');
  if (slot.status !== 'in_progress') return;
  // The holder waits for 20 minutes. Leave at least 12 for authentication
  // and upload even if Actions delayed a runner or a dependency install.
  const age = now - Date.parse(slot.started_at);
  requireState(age >= -60000 && age < 8 * 60000, 'Stale Play edit lock');
  // An allocated runner may still be checking out code. A failed
  // checkout cannot hold the lock for an upload that already started.
  if (!slot.steps?.some(step => step.name === 'Hold the edit until the publisher finishes' &&
    step.status === 'in_progress')) return;
  const [, artifact, digest] = /^Play edit ([1-9]\d{0,19}) ([a-f0-9]{64})$/.exec(slot.name) ?? [];
  requireState(artifact && Number.isSafeInteger(Number(artifact)), 'Invalid signed bundle receipt');
  return { artifact, digest };
}

export function uploadFinished(jobs) {
  return passed(one(jobs, 'android'));
}

export async function waitFor(read, select, minutes, now = Date.now, pause = delay) {
  const deadline = now() + minutes * 60000;
  while (now() < deadline) {
    const result = select(await read());
    if (result) return result;
    await pause(10000);
  }
  throw new Error('Timed out waiting for this release attempt');
}

export async function holdEdit(read, now, pause) {
  // If Actions loses visibility during a Play write, keep the concurrency
  // group until the publisher finishes or its entire write window expires.
  const observe = async () => {
    try { return await read(); }
    catch { return []; }
  };
  await waitFor(observe, uploadFinished, 20, now, pause);
}

async function main(mode, env) {
  const { GITHUB_RUN_ID: run, GITHUB_RUN_ATTEMPT: attempt, GITHUB_SHA: head, TARGET: target } = env;
  requireState(env.GITHUB_REPOSITORY === 'trost-systems/snacklist' && /^[1-9]\d*$/.test(run) &&
    /^[1-9]\d*$/.test(attempt) && /^[a-f0-9]{40}$/.test(head) && env.GH_TOKEN, 'Invalid release context');
  const url = 'https://api.github.com/repos/trost-systems/snacklist/actions/runs/' +
    run + '/attempts/' + attempt + '/jobs?per_page=100';
  const read = async () => {
    const response = await fetch(url, { headers: { authorization: 'Bearer ' + env.GH_TOKEN },
      redirect: 'error', signal: AbortSignal.timeout(15000) });
    requireState(response.ok, 'Cannot verify release jobs: HTTP ' + response.status);
    const jobs = inventory(await response.json(), { run, attempt, head });
    requireState(passed(one(jobs, 'select')), 'Start a complete release attempt, not a partial rerun');
    return jobs;
  };
  if (mode === 'hold') {
    await holdEdit(read);
    return;
  }
  let outputs;
  if (mode === 'slot') {
    outputs = await waitFor(read, uploadSlot, 50);
  } else if (mode === 'verify-slot') {
    const slot = uploadSlot(await read());
    requireState(slot && slot.artifact === env.ARTIFACT && slot.digest === env.EXPECTED,
      'Play edit lock changed before upload');
    return;
  } else {
    requireState(['ios', 'android-build', 'android', 'web'].includes(mode), 'Unknown release consumer');
    outputs = await waitFor(read, jobs => allocation(jobs, target, mode), 17);
    if (outputs.enabled === 'true') {
      appendFileSync(env.GITHUB_ENV, 'BUILD_NUMBER=' + outputs.build + '\nRELEASE_VERSION=' + outputs.version + '\n');
    }
  }
  for (const [k, v] of Object.entries(outputs)) appendFileSync(env.GITHUB_OUTPUT, k + '=' + v + '\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main(process.argv[2], process.env);
}
