import { owner } from './github.mjs';
import { sha, validNumber } from './policy.mjs';
import { rolloutAllowed } from './rollout.mjs';

export function awaitingReceipt(row, now) {
  return row.status === 'closed' && !row.merged && row.receiptUntil > now;
}

// A closed webhook can arrive before the synchronous or per-layer merge
// receipt. Only the guard's recorded GitHub commit confirms a merge.
export function reviewProgress(data, numbers) {
  const selected = numbers && new Set(numbers.filter(validNumber));
  const rows = [];
  for (const row of Object.values(data.requests)) {
    const { number, head, identity } = row;
    if (!validNumber(number) || !sha(head) || !identity) continue;
    const approved = row.approvedBy === owner && row.status === 'approved';
    const closed = row.approvedBy === owner && row.status === 'closed' && row.previous === 'approved';
    const stacked = (approved || closed) && data.stackMerges?.[row.layer?.id]?.members
      ?.some(m => m.number === number && m.identity === identity && m.head === head);
    const queued = approved && row.queued?.identity === identity && row.queued.head === head;
    const merging = stacked || queued || selected && closed && awaitingReceipt(row, Date.now());
    if (selected ? !selected.has(number) : !approved && !merging) continue;
    const status = closed && typeof row.merged === 'string' && sha(row.merged) ? 'merged' :
      merging ? 'merging' : approved ? 'approved' : closed ? 'closed' : 'review';
    rows.push({ number, head, identity, status, ...(!selected && { title: row.title }) });
  }
  return rows;
}

// The interval starts at GitHub's main CI event and ends when both stores
// and the production origin have been observed on the exact build.
// A missing probe is not evidence that the store was still reviewing.
const minute = 60000;
const reviewing = reading => reading?.apple === 'review' || reading?.play === 'review';
export function observeStores(row, input, now) {
  const previous = row.observed;
  const elapsed = now - (previous?.at || now);
  if (reviewing(previous) && elapsed > 0 && elapsed <= 8 * minute) {
    row.reviewMs = (row.reviewMs || 0) + elapsed;
  }
  row.observed = { apple: input.apple, play: input.play, at: now };
}
export function webVerified(row, now) {
  row.verifiedWebAt ||= now;
  row.ownedMs = Math.max(0, row.verifiedWebAt - row.started - (row.reviewMs || 0));
}
export function progress(data, now) {
  const rows = [];
  const active = data.releases[data.active];
  const last = data.releases[data.last?.run];
  for (const row of [active || data.queued, last]) {
    if (!row || !Number.isSafeInteger(row.started)) continue;
    const wallMs = Math.max(0, (row.verifiedWebAt || now) - row.started);
    const reviewMs = Math.min(row.reviewMs || 0, wallMs);
    const ownedMs = wallMs - reviewMs;
    const canPause = ['approved', 'authorized'].includes(row.status) &&
      !['record', 'complete'].includes(row.phase);
    rows.push({ version: row.version, build: row.build, sha: row.sha, run: row.run,
      ...(row.phase === 'submit-play' && row.observed?.play === 'managed' && rolloutAllowed(row) &&
        { publishOnPlay: true }),
      phase: row.phase || 'queued', observed: row.observed, verified: Boolean(row.verifiedWebAt),
      status: row.pausedAt ? 'paused' : row.status, wallMs, reviewMs, ownedMs,
      overBudget: ownedMs > 30 * minute, ...(canPause ? { pause: row.identity } : {}) });
  }
  return rows;
}
