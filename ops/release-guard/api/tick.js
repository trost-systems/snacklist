import process from 'node:process';
import { Buffer } from 'node:buffer';
import { timingSafeEqual } from 'node:crypto';
import { restrict } from '../lib/http.mjs';
import { change, github, readState, Refusal } from '../lib/github.mjs';
import { expireRepairs, overdue } from '../lib/worker.mjs';
import { enabled, publishCheck, refresh, resumeGroup } from '../lib/pulls.mjs';
import { invalidateClaims, flushWithdrawals } from '../lib/withdraw.mjs';
import { pendingEnqueue, reconcileStack } from '../lib/stack-merge.mjs';
import { notify } from '../lib/notify.mjs';
import { protection, protectionIncident } from '../lib/protection.mjs';
import { dispatchWork } from '../lib/dispatch.mjs';
import { awaitingReceipt } from '../lib/progress.mjs';
import { pendingReviews } from '../lib/workflow-reviews.mjs';
import { recoverRelease } from '../lib/publication.mjs';
import { alertMissingHold, expireSubmission, waitingForHold } from '../lib/submission.mjs';
import { reconcileRecord } from '../lib/record.mjs';
import { ownerExpired, stopOwner } from '../lib/owner-rollout.mjs';
import { expireRead, readExpired } from '../lib/review-watch.mjs';

export function tickAuth(header, key) {
  const given = Buffer.from(header || '');
  const expected = Buffer.from('Bearer ' + key);
  return Boolean(key && key.length >= 32 && given.length === expected.length && timingSafeEqual(given, expected));
}
export const GET = restrict(async request => {
  if (!tickAuth(request.headers.get('authorization'), process.env.CRON_SECRET)) {
    throw new Refusal(401, 'Unauthorized');
  }
  if (!enabled()) return { ready: false };
  const { data } = await readState(await github('state'));
  // Idle repositories only need the usual four-minute maintenance pass.
  // A leftover pending merge-queue UUID still needs a retry on every two-minute tick.
  const merging = Object.values(data.stackMerges || {});
  const enqueueing = Object.values(data.requests || {}).some(row =>
    pendingEnqueue(row, row.identity, row.head) || awaitingReceipt(row, Date.now()));
  const claims = Object.values(data.queueClaims || {});
  if (!data.queued && !data.active && !merging.length && !enqueueing && !claims.length &&
      Math.floor(Date.now() / 120000) % 2) return { ready: true };
  // Catch missed webhook deliveries. Bound fan-out and refresh oldest first.
  const read = await github('inspect');
  const area = await protection(read);
  if (claims.length && await change('Expire invalid merge queue decisions', s =>
    invalidateClaims(s, Date.now(), Boolean(area)))) await flushWithdrawals();
  if (area || data.incidents.protection?.status === 'pending') {
    await change('Review GitHub release protections', s => protectionIncident(s, area, Date.now()));
    if (area) {
      await notify();
      return { ready: false };
    }
  }
  const pending = data.releases[data.active];
  if (ownerExpired(pending, Date.now())) {
    await change('Retire a stale rollout review', s => stopOwner(s, Date.now()));
  } else if (readExpired(data, Date.now())) {
    await change('Retire a missing store check', s => expireRead(s, Date.now()));
  }
  if (waitingForHold(data, Date.now())) {
    await change('Request the missing Play hold check', s => alertMissingHold(s, Date.now()));
  }
  await expireSubmission(data, Date.now(), read).catch(() => {
    console.warn('Pending store-review reservation could not be retired');
  });
  const reviews = pendingReviews(read).catch(() => {
    console.warn('GitHub environment reviews unavailable');
  });
  const recovered = recoverRelease(data, read).catch(() => {
    console.warn('Release receipt reconciliation unavailable');
  });
  for (const job of merging.slice(0, 5)) {
    try { await reconcileStack(job, read, publishCheck); }
    catch { console.warn('Pending stack merge receipt unavailable'); }
  }
  // Recover a missed merge_group CI completion without enqueuing a new PR.
  for (const group of Object.values(data.queueGroups || {}).filter(g =>
    !g.retiredAt && !g.revokedAt && !g.admittedAt).slice(0, 3)) {
    try { await resumeGroup(group); }
    catch { console.warn('Pending merge group could not be verified'); }
  }
  const page = await read('/pulls?state=open&per_page=100');
  const open = page.filter(p => p.base.ref === 'main' || p.stack?.base?.ref === 'main');
  const waiting = open.filter(p => {
    const row = data.requests[p.number];
    return !p.draft && pendingEnqueue(row, row?.identity, p.head.sha);
  });
  const stale = open.filter(p => {
    const row = data.requests[p.number];
    return !p.draft && !waiting.includes(p) && (!row || !row.noticeKey || !row.checked || row.head !== p.head.sha ||
      row.base !== p.base.sha || row.layer?.id !== p.stack?.id || row.layer?.position !== p.stack?.position ||
      row.layer?.size !== p.stack?.size || row.layer?.trunk !== p.stack?.base?.sha ||
      (row.layer?.parent ?? 'main') !== p.base.ref ||
      Boolean(p.labels?.some(l => l.name === 'do-not-merge')) !== Boolean(row.hold) ||
      (['approved', 'authorized'].includes(row.status) && (row.checked || 0) < Date.now() - 600000));
  });
  stale.sort((a, b) => (data.requests[a.number]?.checked || 0) - (data.requests[b.number]?.checked || 0));
  const closed = Object.values(data.requests).filter(r => (r.status !== 'closed' || awaitingReceipt(r, Date.now())) &&
    page.length < 100 && !open.some(p => p.number === r.number && !p.draft));
  const queued = claims.filter(c => !c.revokedAt && !waiting.some(p => p.number === c.number) &&
    !closed.some(p => p.number === c.number)).sort((a, b) =>
    (data.requests[a.number]?.checked || 0) - (data.requests[b.number]?.checked || 0));
  const work = new Set([...waiting, ...closed, ...queued, ...stale].map(p => p.number));
  for (const number of [...work].slice(0, 5)) {
    try { await refresh(number, null, false, { action: 'tick' }); } catch (error) {
      console.warn('Pending review refresh failed', error);
    }
  }
  if (Object.values(data.jobs || {}).some(j => overdue(j, Date.now()))) {
    await change('Return overdue repairs to manual review', s => expireRepairs(s, Date.now()));
  }
  const received = await recovered;
  await notify(await reviews);
  // A new receipt invalidates the snapshot we read at the start of this tick.
  if (!received) {
    // The PR pass above may have just recorded a merge.
    const current = data.releases[data.active]?.phase === 'record' ?
      (await readState(await github('state'))).data : data;
    const handled = await reconcileRecord(current, read).catch(() => {
      console.warn('Release record needs a protected check');
      return false;
    });
    if (!handled) await dispatchWork(current);
  }
  return { ready: true };
}, ['GET']);
