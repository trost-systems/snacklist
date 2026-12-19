import { queue } from '../lib/publication.mjs';
import { change, Refusal } from '../lib/github.mjs';
import { restrict, requireWorkflow } from '../lib/http.mjs';
import { receive } from '../lib/signals.mjs';
import { notify } from '../lib/notify.mjs';
import { enabled } from '../lib/pulls.mjs';

export const POST = restrict(async request => {
  const who = await requireWorkflow(request, 'production.yml', 'ops');
  const { rows, run } = await request.json();
  if (run) {
    if (who.event_name !== 'workflow_run') throw new Refusal(403, 'Only Release can introduce a candidate');
    // Webhook delivery can lag behind Actions. Register a verified build
    // before assessing its report, even when the webhook is still in flight.
    await queue(run);
  }
  const result = await change('Check aggregate release health', s => receive(s, rows, Date.now()));
  if (enabled()) await notify();
  return result;
}, ['POST']);
