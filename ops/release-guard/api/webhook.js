import { Buffer } from 'node:buffer';
import { config, signedBody, change, github, installation, repoId, Refusal } from '../lib/github.mjs';
import { react, enabled } from '../lib/pulls.mjs';
import { restrict } from '../lib/http.mjs';
import { failedSubmission, reviewDeployment } from '../lib/submission.mjs';
import { notify } from '../lib/notify.mjs';
import { stopOwner } from '../lib/owner-rollout.mjs';
import { recordRehearsal } from '../lib/lead-rehearsal.mjs';

export const POST = restrict(async request => {
  const bytes = Buffer.from(await request.arrayBuffer());
  if (!signedBody(bytes, request.headers.get('x-hub-signature-256'), config().webhook_secret)) {
    throw new Refusal(401, 'Invalid signature');
  }
  const event = request.headers.get('x-github-event');
  const payload = JSON.parse(bytes);
  if (event !== 'ping' && payload.installation?.id !== installation) throw new Refusal(403, 'Wrong installation');
  // Events are hints. Reread the PR, its current files and CI before acting,
  // so duplicates and redeliveries cannot restore an older decision.
  if (enabled() && event === 'check_run') await recordRehearsal(payload);
  else if (event === 'deployment_protection_rule') await reviewDeployment(payload);
  else if (enabled() && event === 'workflow_run' && payload.action === 'completed' &&
      payload.repository?.id === repoId && payload.workflow_run?.workflow_id === 461050580 &&
      payload.workflow_run.conclusion !== 'success') {
    let main;
    if (payload.workflow_run.conclusion === 'failure' && payload.workflow_run.event === 'repository_dispatch') {
      try {
        const read = await github('inspect');
        main = (await read('/git/ref/heads/main')).object.sha;
      } catch { /* Without proof of movement keep the normal failure delay. */ }
    }
    if (await change('Check for a failed store review or rollout', s =>
      stopOwner(s, Date.now(), payload.workflow_run) || failedSubmission(s, payload.workflow_run, Date.now(), main))) {
      await notify();
    }
  }
  else if (enabled()) await react(event, payload);
  return { received: true };
}, ['POST']);
