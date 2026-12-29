import { change, github, readState, Refusal } from '../lib/github.mjs';
import { restrict, requireWorkflow } from '../lib/http.mjs';
import { notify } from '../lib/notify.mjs';
import { appleFirstController } from '../lib/approval.mjs';
import { approvedFiles, approvedStep, controller, openSubmission, requireReviewProtection } from '../lib/submission.mjs';
import { pushWeb } from '../lib/publication.mjs';
import { record } from '../lib/record.mjs';
import { refresh } from '../lib/pulls.mjs';

export const POST = restrict(async request => {
  const who = await requireWorkflow(request, 'production.yml', 'approved-rollout');
  if (!appleFirstController()) throw new Refusal(403, 'Automatic publishing is disabled');
  const input = await request.json();
  const read = await github('inspect');
  await requireReviewProtection(read, controller());
  if ((await read('/commits/main')).sha !== who.sha) throw new Refusal(409, 'Publishing main has moved');
  if (input.action === 'open') {
    return change('Open the pinned automatic publisher', s => openSubmission(s, who, Date.now(), true));
  }
  if (input.action === 'record') {
    const files = await change('Consume the verified record', s => approvedFiles(s, who, input, Date.now()));
    const result = await record(input.identity, files, true);
    if (result.number) await refresh(result.number);
    return result;
  }
  if (input.action !== 'deliver') throw new Refusal(400, 'Unknown automatic release operation');
  const result = await change('Verify both stores for one approved action', s => approvedStep(s, who, input, Date.now()));
  if (result.step === 'web') {
    const { data } = await readState(await github('state'));
    const row = data.releases[data.active];
    if (!row?.appleFirst || row.identity !== result.identity || data.web !== row.run ||
        data.submission?.stage !== 'promoting' || data.submission.job !== who.run_id) throw new Refusal(409, 'Stale web release');
    await pushWeb(row);
  }
  if (result.step === 'blocked') await notify();
  return result;
}, ['POST']);
