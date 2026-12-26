import { change, github, repoId } from './github.mjs';
import { currentWork, liveMode } from './publication.mjs';
import { deferred, nextDispatch, markDispatch } from './attention.mjs';
import { waitingForHold } from './submission.mjs';
import { ownerTarget } from './owner-rollout.mjs';

// The owner action and the cron race for the same reservation. A dispatch
// carries no approval, artifact, store operation, ref or user-provided data.
export function reserve(s, candidate, now, deferredJob) {
  const current = ownerTarget(s, now) || currentWork(s);
  if (!current || candidate.run !== current.run || candidate.identity !== current.identity ||
      !nextDispatch(s, now) || waitingForHold(s, now) || deferred(s, current)?.job !== deferredJob) return false;
  markDispatch(s, current.run, now);
  return true;
}

// A successful prerequisite can only wake a new full preflight. It is
// never evidence for publication. Periodically recheck even after a lost
// event, an out-of-band repair, or a stale deployment receipt.
export async function retryReady(task, read, now) {
  if (!task || now >= task.at + 6 * 3600000) return true;
  const [id, event] = task.waitFor === 'nightly' ? [393139098, 'schedule'] : [393205042, 'push'];
  const page = await read('/actions/workflows/' + id + '/runs?branch=main&event=' + event +
    '&status=completed&per_page=1');
  const run = page.workflow_runs?.[0];
  return run?.workflow_id === id && run.head_repository?.id === repoId && run.head_branch === 'main' &&
    run.event === event && run.status === 'completed' && run.conclusion === 'success' &&
    Date.parse(run.updated_at) >= Math.floor(task.at / 1000) * 1000;
}

export async function dispatchWork(data, client = github, update = change) {
  if (!liveMode() || !nextDispatch(data, Date.now()) || waitingForHold(data, Date.now())) return false;
  const candidate = ownerTarget(data, Date.now()) || currentWork(data);
  if (!candidate) return false;
  const read = await client('inspect');
  const task = deferred(data, candidate);
  if (!await retryReady(task, read, Date.now())) return false;
  const runs = await read('/actions/workflows/production.yml/runs?branch=main&per_page=10');
  if (runs.workflow_runs.some(r => r.status !== 'completed')) return false;
  const reserved = await update('Reserve a release check', s => reserve(s, candidate, Date.now(), task?.job));
  if (!reserved) return false;
  const send = await client('dispatch');
  await send('/dispatches', 'POST', { 'event_type': 'snacklist-reconcile' });
  return true;
}
