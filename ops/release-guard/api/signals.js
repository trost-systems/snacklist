import { canReplaceInternal, currentWork, liveMode, queue } from '../lib/publication.mjs';
import process from 'node:process';
import { change, github, readState, Refusal } from '../lib/github.mjs';
import { restrict, requireWorkflow } from '../lib/http.mjs';
import { receive } from '../lib/signals.mjs';
import { notify } from '../lib/notify.mjs';
import { enabled } from '../lib/pulls.mjs';
import { startWatch, finishWatch, watching } from '../lib/review-watch.mjs';
import { prepareReview, reserveSubmission, reviewLane } from '../lib/submission.mjs';
import { reserveOwner, reserveRecovery, stopOwner } from '../lib/owner-rollout.mjs';

// An internal job can only ask whether Play internal may advance. It
// cannot submit a health report, reserve a publisher or read a candidate.
export const GET = restrict(async request => {
  const who = await requireWorkflow(request, 'release.yml', 'internal');
  if (!['workflow_run', 'workflow_dispatch', 'schedule'].includes(who.event_name) ||
      !/^[1-9]\d*$/.test(who.run_attempt)) throw new Refusal(403, 'Unexpected internal run');
  const { data, sha } = await readState(await github('readState'));
  if (!sha || !data.releases) throw new Refusal(503, 'Release state unavailable');
  return { run: who.run_id, attempt: who.run_attempt, sha: who.sha, allowed: canReplaceInternal(data) };
}, ['GET']);

export const POST = restrict(async request => {
  const who = await requireWorkflow(request, 'production.yml', 'ops');
  const input = await request.json();
  if (['review-plan', 'review-preflight', 'review-defer'].includes(input.action)) {
    return change('Prepare store submission evidence', s => prepareReview(s, who, input, Date.now()));
  }
  if (input.action === 'observation') {
    const result = await change('Read store review progress', s => {
      const now = Date.now();
      if (stopOwner(s, now)) return { received: true, paused: true };
      return finishWatch(s, who, input, now);
    });
    if (result.paused && enabled()) await notify();
    return result;
  }
  const { run } = input;
  if (run) {
    if (who.event_name !== 'workflow_run') throw new Refusal(403, 'Only Release can introduce a candidate');
    // Webhook delivery can lag behind Actions. Register a verified build
    // before assessing its report, even when the webhook is still in flight.
    await queue(run);
  }
  const result = await change('Check aggregate release health', s => planSignals(s, who, input, Date.now()));
  if (enabled()) await notify();
  return result;
}, ['POST']);

export function planSignals(s, who, input, now) {
  const { rows, run } = input;
  const health = receive(s, rows, now);
  if (stopOwner(s, now)) return { ...health, requestReview: false };
  if (s.releases[s.active]?.rolloutRequest?.github) {
    const rollout = reserveOwner(s, who, input.protocol, now);
    return { ...health, rollout, requestReview: Boolean(rollout) };
  }
  const watch = startWatch(s, who, input.protocol, now);
  // A retry is always read-only, even for an unrelated event, a late
  // dispatch after the last failure, or a disabled reader.
  const active = s.releases[s.active];
  if (watch || active?.status === 'checking' || active?.status === 'pending' && active.probe) {
    return { ...health, watch, requestReview: false };
  }
  if (active?.rollout?.github) {
    return { ...health, requestReview: reserveRecovery(s, who, input.protocol, now) };
  }
  const submission = reserveSubmission(s, who, now);
  // A new internal build can refresh health and wait in the queue. It must
  // never open a publisher review for a different build already in flight.
  const next = who.event_name === 'workflow_run' && Boolean(run) && s.queued?.run === run && currentWork(s)?.run === run;
  // A monitor never asks GitHub to unlock the publisher, including on failure.
  return { ...health, watch, ...(submission && { submission: true }),
    ...(submission && s.submission.delivery && { delivery: true }),
    requestReview: !active?.appleFirst && !process.env.APPLE_FIRST_CONTROLLER &&
      !reviewLane(s) && !watching(s) && liveMode() && (who.event_name === 'repository_dispatch' || next),
  };
}
