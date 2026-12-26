import { liveMode, queue } from '../lib/publication.mjs';
import { change, Refusal } from '../lib/github.mjs';
import { restrict, requireWorkflow } from '../lib/http.mjs';
import { receive } from '../lib/signals.mjs';
import { notify } from '../lib/notify.mjs';
import { enabled } from '../lib/pulls.mjs';
import { startWatch, finishWatch, watching } from '../lib/review-watch.mjs';
import { prepareReview, reserveSubmission, reviewLane } from '../lib/submission.mjs';
import { reserveOwner, reserveRecovery } from '../lib/owner-rollout.mjs';

export const POST = restrict(async request => {
  const who = await requireWorkflow(request, 'production.yml', 'ops');
  const input = await request.json();
  if (['review-plan', 'review-preflight', 'review-defer'].includes(input.action)) {
    return change('Prepare store submission evidence', s => prepareReview(s, who, input, Date.now()));
  }
  if (input.action === 'observation') {
    const result = await change('Read store review progress', s => finishWatch(s, who, input, Date.now()));
    if (result.paused && enabled()) await notify();
    return result;
  }
  const { rows, run } = input;
  if (run) {
    if (who.event_name !== 'workflow_run') throw new Refusal(403, 'Only Release can introduce a candidate');
    // Webhook delivery can lag behind Actions. Register a verified build
    // before assessing its report, even when the webhook is still in flight.
    await queue(run);
  }
  const result = await change('Check aggregate release health', s => {
    const now = Date.now();
    const health = receive(s, rows, now);
    if (s.releases[s.active]?.rolloutRequest?.github) {
      const rollout = reserveOwner(s, who, input.protocol, now);
      return { ...health, rollout, requestReview: Boolean(rollout) };
    }
    const watch = startWatch(s, who, input.protocol, now);
    if (!watch && s.releases[s.active]?.rollout?.github) {
      return { ...health, requestReview: reserveRecovery(s, who, input.protocol, now) };
    }
    const submission = !watch && reserveSubmission(s, who, now);
    // A monitor never asks GitHub to unlock the publisher, including on failure.
    return { ...health, watch, ...(submission && { submission: true }),
      requestReview: !reviewLane(s) && !watching(s) && liveMode() && (who.event_name === 'repository_dispatch' ||
        (who.event_name === 'workflow_run' && Boolean(run) && s.queued?.run === run)),
    };
  });
  if (enabled()) await notify();
  return result;
}, ['POST']);
