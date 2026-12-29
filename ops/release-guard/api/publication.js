import { change, github, readState, Refusal } from '../lib/github.mjs';
import process from 'node:process';
import { restrict, requireWorkflow } from '../lib/http.mjs';
import { advance, offer, queue, work, liveMode, pushWeb, verifyObservation } from '../lib/publication.mjs';
import { blocked, clearBlocked, retryCheckout } from '../lib/attention.mjs';
import { requireProtection } from '../lib/protection.mjs';
import { acceptOwner, ownerPlan, requireOwnerJob, verifyContinuation } from '../lib/owner-rollout.mjs';
import { rolloutAllowed } from '../lib/rollout.mjs';
import { healthy } from '../lib/signals.mjs';
import { notify } from '../lib/notify.mjs';
import { record } from '../lib/record.mjs';
import { enabled, refresh } from '../lib/pulls.mjs';
import { planAfterReview } from '../lib/dispatch.mjs';

export const POST = restrict(async request => {
  const who = await requireWorkflow(request, 'production.yml', 'release');
  const input = await request.json();
  if (input.action === 'plan') {
    if (Object.hasOwn(input, 'waitForHealth')) {
      if (Object.hasOwn(input, 'run') || Object.hasOwn(input, 'rollout') || typeof input.waitForHealth !== 'string') {
        throw new Refusal(400, 'Only the waiting release can be checked');
      }
      return planAfterReview(who, input);
    }
    if (Object.hasOwn(input, 'rollout')) {
      if (Object.hasOwn(input, 'run') || typeof input.rollout !== 'string') {
        throw new Refusal(400, 'Only the reserved rollout can be selected');
      }
      const { data } = await readState(await github('state'));
      return ownerPlan(data, who, input.rollout, Date.now());
    }
    if (enabled()) await notify();
    if (input.run) await queue(input.run);
    if (input.refreshHealth === true) return planAfterReview(who, input);
    return { candidate: await work(input.run), publication: liveMode() };
  }
  if (input.action === 'owner-rollout') {
    const result = await acceptOwner(who, input);
    if (enabled()) await notify();
    return result;
  }
  if (input.action === 'blocked') {
    let head;
    if (input.superseded === true && who.event_name === 'repository_dispatch' && who.run_attempt === '1') {
      try {
        const read = await github('inspect');
        head = (await read('/git/ref/heads/main')).object.sha;
      } catch { /* Missing proof keeps the normal failure delay. */ }
    }
    await change('Record a failed production preflight', s => {
      blocked(s, input.run, who.run_id, Date.now());
      if (head) retryCheckout(s, input.run, who, head);
    });
    if (enabled()) await notify();
    return { received: true };
  }
  await requireProtection(await github('inspect'));
  if (input.action === 'offer') {
    if (process.env.APPLE_FIRST_CONTROLLER) throw new Refusal(409, 'Use the automatic review job');
    const row = await change('Qualify the queued release', s => {
      const queued = s.queued;
      const c = queued?.run === input.run ? queued : s.releases[s.active];
      if (!c || c.appleFirst || c.run !== input.run) throw new Refusal(409, 'Different release selected');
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
  if (input.action === 'advance' || input.action === 'confirm-public') {
    const follow = input.action === 'confirm-public';
    const continuation = await verifyContinuation(who, input);
    const result = await change(follow ? 'Verify both public builds in the approved job' :
      'Check exact store builds and choose one action', s => {
      const item = s.releases[s.active];
      const job = who.run_id + '-' + who.run_attempt;
      const now = Date.now();
      if (!item || !healthy(s, item, now)) throw new Refusal(409, 'Health data is missing or there is an unresolved crash');
      requireOwnerJob(item, who, input, now, continuation);
      if (follow) {
        // The only continuation of an Apple release is verified web
        // promotion. It cannot grant a second store action, even on retry.
        const proof = item.publicCheck;
        if (item.lastJob !== job || proof?.job !== job || proof.sha !== who.sha ||
            item.phase !== 'release-apple' || !rolloutAllowed(item) || item.retryAllowed || item.retryRequired ||
            item.approvedAt !== proof.approvedAt || item.rollout.at !== proof.rolloutAt ||
            item.attemptedAt !== proof.at || now < proof.at || now - proof.at >= 10 * 60000 ||
            input.apple !== 'live' || input.play !== 'live') throw new Refusal(409, 'New public check required');
      } else if (item.lastJob === job) throw new Refusal(409, 'Run already used');
      verifyObservation(s, item, input, false);
      // Only this authenticated release job has checked the full production
      // track and both localizations. A reader summary cannot establish that.
      const result = advance(s, input, now, false, job);
      if (continuation && item.recoveryReview) item.recoveryReview.consumed = true;
      if (follow && result.step !== 'web') throw new Refusal(409, 'Public builds did not match');
      delete item.publicCheck;
      delete item.appleReportedAt;
      if (result.step === 'release-apple') {
        item.publicCheck = { job, sha: who.sha, at: now, approvedAt: item.approvedAt, rolloutAt: item.rollout.at };
      }
      item.lastJob = job;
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
