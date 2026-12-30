import { createHash } from 'node:crypto';
import { Refusal } from './github.mjs';
import { currentWork } from './publication.mjs';
import { ownerTarget } from './owner-rollout.mjs';
import { readDue, watching } from './review-watch.mjs';

const valid = n => typeof n === 'string' && /^[1-9]\d{0,16}$/.test(n);
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');

// A failure can only stop a release or ask for help. No error string or
// report content crosses this boundary and no incident grants write access.
export function blocked(s, run, job, now) {
  if (!valid(run) || !valid(job)) throw new Refusal(400, 'Invalid workflow run');
  const candidate = [s.queued, s.releases[s.active]].find(row => row?.run === run);
  if (!candidate) return;
  const key = 'blocked-' + run;
  const existing = s.incidents[key];
  if (existing?.status === 'pending') return;
  s.incidents[key] = { kind: 'failure', identity: digest([key, job]), status: 'pending', job,
    firstSeen: now, run, version: candidate.version, build: candidate.build };
}
export function ciAlert(s, item, run, now) {
  const key = 'ci-' + item.number;
  const existing = s.incidents[key];
  if (!run) {
    if (existing && (!item.open || existing.head === item.head)) existing.status = 'resolved';
    return false;
  }
  const row = s.requests[item.number];
  if (!['incident', 'release-record'].includes(item.source) || !valid(String(run)) ||
      row?.identity !== item.identity || row?.status !== 'authorized' || row.head !== item.head) return false;
  if (existing?.head === row.head && existing.status === 'pending') return false;
  s.incidents[key] = { kind: 'failure', check: item.source, identity: digest([key, row.head, run]),
    status: 'pending', job: String(run), firstSeen: now, number: row.number, head: row.head };
  return true;
}

export function clearBlocked(s, run) {
  const item = s.incidents['blocked-' + run];
  if (item) item.status = 'resolved';
}
// Shorten the delay once per incident, only for a superseded first
// preflight. A new dispatch still needs all environment and owner gates.
export function retryCheckout(s, run, who, main) {
  const c = currentWork(s);
  const failure = s.incidents['blocked-' + run];
  if (who.event_name !== 'repository_dispatch' || who.actor_id !== '371076044' || who.run_attempt !== '1' ||
      !/^(?!0{40}$)[a-f0-9]{40}$/.test(main) || main === who.sha || c?.run !== run || s.dispatched?.run !== run ||
      c.pausedAt || c.retryRequired || c.retryAllowed ||
      c.rollout?.github || c.rolloutRequest?.github || c.lastJob === who.run_id + '-1' ||
      failure?.status !== 'pending' || failure.checkoutRetry) return;
  failure.checkoutRetry = who.run_id;
  s.dispatched.superseded = true;
}

export function reviewSignal(s, body, now) {
  const item = Object.values(s.incidents).find(i => i.identity === body.identity);
  if (!item || item.status !== 'pending') throw new Refusal(409, 'Refresh the inbox');
  if (body.action === 'acknowledge' && item.kind === 'queue') {
    item.status = 'resolved';
  } else if (body.action === 'resolve' && item.kind === 'error') {
    if (body.count !== item.count || body.affected !== item.affected ||
        (body.nonInternal ?? body.affected) !== (item.nonInternal ?? item.affected) || body.latest !== (item.latest || 0)) {
      throw new Refusal(409, 'The crash report changed. Review it again.');
    }
    item.status = 'resolved';
    for (const job of Object.values(s.jobs || {})) {
      if (job.issue !== item.issue || job.platform !== item.platform ||
          job.version !== item.version || job.build !== item.build) continue;
      job.status = 'canceled';
      if (!job.branch) continue;
      for (const grant of Object.values(s.grants)) {
        if (grant.origin !== 'incident' || grant.branch !== job.branch) continue;
        grant.revoked = true;
        const request = s.requests?.[grant.pull];
        if (request?.status === 'authorized') request.checked = 0;
      }
    }
  } else if (body.action !== 'acknowledge') throw new Refusal(400, 'Invalid signal decision');
  item.seen = now;
  return { status: item.status };
}
export function deferred(s, candidate) {
  const task = s.submission;
  if (task && task.run === candidate.run && ['deferred', 'failed'].includes(task.stage) &&
      ['nightly', 'backend'].includes(task.waitFor) && s.incidents['blocked-' + task.run]?.status === 'pending') {
    return task;
  }
}
export function dispatchTarget(s, now) {
  if (s.releases[s.active]?.status === 'checking') return watching(s);
  return ownerTarget(s, now) || currentWork(s);
}
export function nextDispatch(s, now) {
  const pending = dispatchTarget(s, now);
  if (!pending) return false;
  if (pending.status === 'checking') {
    // The tick retires lost dispatches after the signed probe window.
    return readDue(pending, now) && (!s.dispatched || s.dispatched.run !== pending.run ||
      s.dispatched.at < pending.reader.due);
  }
  const failure = s.incidents['blocked-' + pending.run];
  if (s.dispatched?.run === pending.run && s.dispatched.superseded && failure?.status === 'pending') {
    return s.dispatched.at <= now - 100000;
  }
  // Two-minute probes around store transitions. Slow down for a long
  // review. Allow scheduler jitter without overlapping active runs.
  const reviewing = pending.observed?.apple === 'review' || pending.observed?.play === 'review';
  const slow = reviewing && pending.attemptedAt <= now - 20 * 60000;
  const seconds = failure?.status === 'pending' && !deferred(s, pending) ? 900 : slow ? 215 : 100;
  return !s.dispatched || s.dispatched.run !== pending.run || s.dispatched.at <= now - seconds * 1000;
}
export function markDispatch(s, run, now) {
  s.dispatched = { run, at: now };
}
