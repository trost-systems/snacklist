import { requireProtection } from '../lib/protection.mjs';
import { change, github, readState, Refusal } from '../lib/github.mjs';
import { restrict, sharedProbe } from '../lib/http.mjs';
import { enabled, refresh } from '../lib/pulls.mjs';
import { notify } from '../lib/notify.mjs';
import { claimWorker, markManual, verifyWorkerProof } from '../lib/worker.mjs';
import { readSource, propose } from '../lib/repair-pr.mjs';

// An unpaired caller can sign with its own key. Bound the cost of those
// misses without storing proposals, notifications or authority to claim.
const pairedKeys = sharedProbe(async () => {
  const { data } = await readState(await github('state'));
  return new Set(Object.keys(data.workers || {}));
});

export const POST = restrict(async request => {
  if (!enabled() || request.headers.get('content-type') !== 'application/json' ||
      !/^\d{1,5}$/.test(request.headers.get('content-length') || '') ||
      Number(request.headers.get('content-length')) > 48000) throw new Refusal(403, 'Invalid worker request');
  const body = await request.json();
  if (!body?.key || !body.signature) throw new Refusal(403, 'Worker pairing required');
  verifyWorkerProof(body, Date.now());
  if (!(await pairedKeys()).has(body.key)) throw new Refusal(403, 'Worker pairing required');
  const result = await change('Process a scoped repair request', state => claimWorker(state, body, Date.now()));
  if (result.manual) await notify();
  if (!result.proposal && !result.job) return result;
  let accepted;
  try {
    if (result.job) {
      const { source, base } = await readSource(result.job);
      return { alert: result.alert, job: { ...result.job, source, base } };
    }
    await requireProtection(await github('inspect'));
    accepted = await propose(result.proposal, body.key, body.payload);
  } catch {
    const branch = (result.job || result.proposal).branch;
    await change('Require manual review of an incomplete repair', s => markManual(s, branch, Date.now()));
    await notify();
    throw new Refusal(409, 'Repair needs manual review');
  }
  // GitHub also sends a webhook. The cron will retry a missing check.
  try { await refresh(accepted.number); } catch { console.warn('Pending repair check'); }
  return accepted;
}, ['POST']);
