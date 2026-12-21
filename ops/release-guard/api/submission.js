import { change, github, Refusal } from '../lib/github.mjs';
import { restrict, requireWorkflow } from '../lib/http.mjs';
import { notify } from '../lib/notify.mjs';
import { controller, openSubmission, requireReviewProtection, submitOnly } from '../lib/submission.mjs';

export const POST = restrict(async request => {
  const who = await requireWorkflow(request, 'production.yml', 'store-review');
  const pin = controller();
  if (!pin) throw new Refusal(403, 'Review jobs are disabled');
  const input = await request.json();
  const read = await github('inspect');
  await requireReviewProtection(read, pin);
  if ((await read('/commits/main')).sha !== who.sha) throw new Refusal(409, 'Review main has moved');
  if (input.action === 'open') {
    return change('Open the pinned store review controller', s => openSubmission(s, who, Date.now()));
  }
  if (input.action !== 'submit') throw new Refusal(400, 'Unknown review operation');
  const result = await change('Check both stores for one held submission', s => submitOnly(s, who, input, Date.now()));
  if (result.step === 'wait') await notify();
  return result;
}, ['POST']);
