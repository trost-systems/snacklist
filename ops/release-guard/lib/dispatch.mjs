import { change, github } from './github.mjs';
import { currentWork, liveMode } from './publication.mjs';
import { nextDispatch, markDispatch } from './attention.mjs';
import { waitingForHold } from './submission.mjs';
import { ownerTarget } from './owner-rollout.mjs';

// The owner action and the cron race for the same reservation. A dispatch
// carries no approval, artifact, store operation, ref or user-provided data.
export function reserve(s, candidate, now) {
  const current = ownerTarget(s, now) || currentWork(s);
  if (!current || candidate.run !== current.run || candidate.identity !== current.identity ||
      !nextDispatch(s, now) || waitingForHold(s, now)) return false;
  markDispatch(s, current.run, now);
  return true;
}

export async function dispatchWork(data, client = github, update = change) {
  if (!liveMode() || !nextDispatch(data, Date.now()) || waitingForHold(data, Date.now())) return false;
  const candidate = ownerTarget(data, Date.now()) || currentWork(data);
  if (!candidate) return false;
  const read = await client('inspect');
  const runs = await read('/actions/workflows/production.yml/runs?branch=main&per_page=10');
  if (runs.workflow_runs.some(r => r.status !== 'completed')) return false;
  const reserved = await update('Reserve a release check', s => reserve(s, candidate, Date.now()));
  if (!reserved) return false;
  const send = await client('dispatch');
  await send('/dispatches', 'POST', { 'event_type': 'snacklist-reconcile' });
  return true;
}
