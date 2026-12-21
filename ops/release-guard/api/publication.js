import { change, github, readState, Refusal } from '../lib/github.mjs';
import { restrict, requireWorkflow } from '../lib/http.mjs';
import { advance, offer, queue, work, liveMode, pushWeb, verifyObservation } from '../lib/publication.mjs';
import { blocked, clearBlocked } from '../lib/attention.mjs';
import { requireProtection } from '../lib/protection.mjs';
import { healthy } from '../lib/signals.mjs';
import { notify } from '../lib/notify.mjs';
import { record } from '../lib/record.mjs';
import { enabled, refresh } from '../lib/pulls.mjs';

export const POST = restrict(async request => {
  const who = await requireWorkflow(request, 'production.yml', 'release');
  const input = await request.json();
  if (input.action === 'plan') {
    if (enabled()) await notify();
    if (input.run) await queue(input.run);
    return { candidate: await work(), publication: liveMode() };
  }
  if (input.action === 'blocked') {
    await change('Record a failed production preflight', s => blocked(s, input.run, who.run_id, Date.now()));
    if (enabled()) await notify();
    return { received: true };
  }
  await requireProtection(await github('inspect'));
  if (input.action === 'offer') {
    const row = await change('Qualify the queued release', s => {
      const queued = s.queued;
      const c = queued?.run === input.run ? queued : s.releases[s.active];
      if (!c || c.run !== input.run) throw new Refusal(409, 'Different release selected');
      if (!s.releases[input.run]) {
        verifyObservation(s, c, input, true);
        if (!healthy(s, c, Date.now())) throw new Refusal(409, 'Require a fresh health report for this build');
      }
      const result = offer(s, c, input.evidence, Date.now());
      clearBlocked(s, c.run);
      if (s.queued?.run === result.run) delete s.queued;
      return result;
    });
    if (enabled()) await notify();
    const approved = ['approved', 'authorized'].includes(row.status);
    return { identity: row.identity, ready: approved && liveMode() && row.run === input.run };
  }
  if (!liveMode()) throw new Refusal(403, 'Public writes are disabled');
  if (input.action === 'advance') {
    const result = await change('Check exact store builds and choose one action', s => {
      const item = s.releases[s.active];
      if (item?.lastJob === who.run_id + '-' + who.run_attempt) throw new Refusal(409, 'Run already used');
      if (!item || !healthy(s, item, Date.now())) throw new Refusal(409, 'Health data is missing or there is an unresolved crash');
      verifyObservation(s, item, input, false);
      const result = advance(s, input, Date.now());
      item.lastJob = who.run_id + '-' + who.run_attempt;
      return result;
    });
    if (result.step === 'web') {
      const { data } = await readState(await github('state'));
      const row = data.releases[data.active];
      if (row?.identity !== result.identity || data.web !== row.run || !['authorized', 'approved'].includes(row.status)) throw new Refusal(409, 'Stale web release');
      await pushWeb(row);
    }
    if (result.step === 'blocked') await notify();
    if (result.rollout) return { step: 'wait' };
    return result;
  }
  if (input.action === 'record') {
    const result = await record(input.identity, input.files);
    if (result.number) await refresh(result.number);
    return result;
  }
  throw new Refusal(400, 'Unknown operation');
}, ['POST']);
