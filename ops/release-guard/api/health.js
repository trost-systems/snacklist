import { restrict, keys, requireWorkflow, sharedProbe } from '../lib/http.mjs';
import { enabled } from '../lib/pulls.mjs';
import { liveMode } from '../lib/publication.mjs';
import { requireProtection } from '../lib/protection.mjs';
import { change, github, Refusal, verifyAccess } from '../lib/github.mjs';
import { receive } from '../lib/signals.mjs';
import { notify } from '../lib/notify.mjs';

const check = sharedProbe(async () => {
  if (!keys().push?.publicKey) throw new Error('Keys unavailable');
  await verifyAccess();
  await requireProtection(await github('inspect'));
});

export const GET = restrict(async () => {
  await check();
  return { ready: enabled(), mode: liveMode() ? 'ship' : 'gate' };
}, ['GET']);

// This separate ops identity may report counts only. It cannot reserve a
// store operation, select a release or consume an owner review.
export const POST = restrict(async request => {
  const who = await requireWorkflow(request, 'release-health.yml', 'ops');
  if (who.event_name !== 'repository_dispatch' || who.actor_id !== '371076044' || who.run_attempt !== '1') {
    throw new Refusal(403, 'Only a fresh Guard dispatch may refresh release health');
  }
  const input = await request.json();
  if (input.action !== 'refresh-health' || Object.keys(input).some(key => !['action', 'rows'].includes(key))) {
    throw new Refusal(400, 'Only aggregate health counts are accepted');
  }
  const result = await change('Refresh aggregate release health', s => receive(s, input.rows, Date.now()));
  if (enabled()) await notify();
  return result;
}, ['POST']);
