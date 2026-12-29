import { createHash } from 'node:crypto';
import process from 'node:process';
import { change, github, Refusal, repoId } from './github.mjs';
import { liveMode, planWork } from './publication.mjs';
import { hasCrash, healthy } from './signals.mjs';
import { deferred, dispatchTarget, nextDispatch, markDispatch } from './attention.mjs';
import { controller, requireReviewProtection, reviewLane, reviewWorkflowMatches, waitingForHold } from './submission.mjs';
import { protectionIncident } from './protection.mjs';
import { matchesPolicy } from './approval.mjs';

// Environment approval can take longer than the 20-minute crash window.
// Leave the full 18-minute publisher timeout available after planning.
// A waiting job can resume only its own, still-current candidate.
export async function planAfterReview(who, { run, waitForHealth: waiting }, client = github, update = change, clock = Date.now) {
  if (!/^[1-9]\d{0,16}$/.test(who.run_id) || !/^[1-9]\d*$/.test(who.run_attempt)) {
    throw new Refusal(403, 'Missing release job identity');
  }
  const result = await update('Check release health after environment review', s => {
    const candidate = planWork(s, run);
    const publication = liveMode();
    const job = who.run_id + '-' + who.run_attempt;
    const prior = s.healthRefresh;
    // Queued builds don't have a qualified identity yet. Bind the entire
    // plan, including artifact attempt, holds and any existing approval.
    const scope = candidate && createHash('sha256').update(JSON.stringify(candidate)).digest('hex');
    if ((waiting !== undefined || prior?.job === job) && (!publication || !candidate ||
        (waiting !== undefined && waiting !== candidate.run) ||
        prior?.job !== job || prior.run !== candidate.run || prior.scope !== scope)) {
      throw new Refusal(409, 'Release changed during health check');
    }
    if (!candidate || !publication) return { candidate, publication };
    if (hasCrash(s, candidate)) throw new Refusal(409, 'Resolve the open crash before publishing');
    const now = clock();
    if (healthy(s, candidate, now) && s.health.at > now - 2 * 60000) return { candidate, publication };
    if (prior?.job === job) return { waitForHealth: candidate.run };
    s.healthRefresh = { job, run: candidate.run, scope };
    return { waitForHealth: candidate.run, dispatch: true };
  });
  if (result.dispatch) {
    const send = await client('dispatch');
    await send('/dispatches', 'POST', { 'event_type': 'snacklist-refresh-health' });
    return { waitForHealth: result.waitForHealth };
  }
  return result;
}

// The owner action and the cron race for the same reservation. A dispatch
// carries no approval, artifact, store operation, ref or user-provided data.
export function reserve(s, candidate, now, deferredJob) {
  const current = dispatchTarget(s, now);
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

// A drifted rule would otherwise leave a new job waiting for a deployment
// callback on every retry. Admission and redemption still check independently.
async function dispatchIssue(data, candidate, read) {
  if (candidate.phase && !matchesPolicy(candidate)) return 'automatic';
  if (!reviewLane(data)) return null;
  const pin = controller();
  if (!await reviewWorkflowMatches(read, 'main', pin)) return 'controller';
  if (process.env.APPLE_FIRST_CONTROLLER) {
    try {
      await requireReviewProtection(read, pin);
    } catch (error) {
      if (!(error instanceof Refusal) || ![403, 404, 409].includes(error.status)) throw error;
      return 'automatic';
    }
  }
  return null;
}

export async function dispatchWork(data, client = github, update = change) {
  if (!liveMode() || !nextDispatch(data, Date.now()) || waitingForHold(data, Date.now())) return false;
  const candidate = dispatchTarget(data, Date.now());
  if (!candidate) return false;
  const read = await client('inspect');
  const task = deferred(data, candidate);
  if (!await retryReady(task, read, Date.now())) return false;
  const runs = await read('/actions/workflows/production.yml/runs?branch=main&per_page=10');
  if (runs.workflow_runs.some(r => r.status !== 'completed')) return false;
  const issue = await dispatchIssue(data, candidate, read);
  if (issue || data.incidents.controller?.status === 'pending' && reviewLane(data)) {
    await update('Check the store review workflow', s => {
      if (dispatchTarget(s, Date.now())?.run === candidate.run) {
        protectionIncident(s, issue, Date.now(), 'controller');
      }
    });
  }
  if (issue) return false;
  const reserved = await update('Reserve a release check', s => reserve(s, candidate, Date.now(), task?.job));
  if (!reserved) return false;
  const send = await client('dispatch');
  await send('/dispatches', 'POST', { 'event_type': 'snacklist-reconcile' });
  return true;
}
