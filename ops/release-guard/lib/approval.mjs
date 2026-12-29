import { createHash, randomBytes } from 'node:crypto';
import process from 'node:process';
import { owner, Refusal } from './github.mjs';
import { listingFor } from './listing.mjs';

const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const challenge = () => randomBytes(24).toString('base64url');
const insist = (ok, message) => { if (!ok) throw new Refusal(409, message); };

// Keep existing approvals byte-for-byte compatible. The optional policy
// covers both independently protected jobs as well as the release order.
export const scope = row => hash([
  row.identity, row.run, row.attempt, row.sha, row.from, row.version, row.build,
  row.purchases, row.ipa, row.aab, row.artifact, row.archive, row.web, row.startup,
  row.notes, row.store.app_store.de, row.store.app_store.en, row.store.play.de, row.store.play.en,
  ...(listingFor(row) ? [listingFor(row)] : []),
  ...(row.appleFirst ? ['apple-first-v1', row.appleFirst.policy] : []),
]);

// Configure only between releases, after the empty-environment rehearsal
// and the one-time switch to standard Play publishing. Neither the UI nor
// an Actions input can enable this route or change its recipient.
export function appleFirstController() {
  const { APPLE_FIRST_CONTROLLER: value, STORE_REVIEW_CONTROLLER: review } = process.env;
  if (!value) return null;
  const parse = raw => /^((?!0{40})[a-f0-9]{40}):([1-9]\d{0,14}):([1-9]\d{0,14})$/.exec(raw || '');
  const pin = parse(value);
  const other = parse(review);
  insist(pin && other && pin[1] === other[1] && pin[2] !== other[2] && pin[3] !== other[3] &&
    process.env.STORE_REVIEW_WATCH === 'enabled' && !process.env.GITHUB_ROLLOUT_CONTROLLER &&
    !process.env.MANAGED_PLAY_REVIEW && !process.env.APPLE_FIRST_PROBE && !process.env.STORE_REVIEW_PROBE,
  'Check the two Apple-first controllers and Play publishing mode');
  return { sha: pin[1], env: Number(pin[2]), rule: Number(pin[3]), policy: hash([value, review]) };
}

export function selectAppleFirst(row) {
  const pin = appleFirstController();
  if (!pin) return;
  row.appleFirst = { policy: pin.policy, challenge: challenge() };
  row.appleFirst.scope = scope(row);
  row.status = 'pending';
  row.attention.push('One approval covers review and publication on both stores and web.');
}

export function matchesPolicy(row) {
  if (!row.appleFirst) return !process.env.APPLE_FIRST_CONTROLLER;
  try {
    const pin = appleFirstController();
    return Boolean(pin && pin.policy === row.appleFirst.policy && row.appleFirst.scope === scope(row));
  } catch (error) {
    if (!(error instanceof Refusal)) throw error;
    return false;
  }
}

export function appleFirstAllowed(row) {
  const signed = row.appleFirst;
  return Boolean(signed && !signed.challenge && row.status === 'approved' && row.approvedBy === owner &&
    signed.at === row.approvedAt && Number.isSafeInteger(signed.at) && !row.pausedAt &&
    !row.retryRequired && !row.retryAllowed && !row.rolloutRequest && !row.playHold &&
    process.env.GUARD_MODE === 'ship' && matchesPolicy(row));
}

export function pauseAppleFirst(row, reason, now) {
  row.status = 'pending';
  row.pausedAt = row.firstSeen = now;
  row.attention = [reason];
  row.appleFirst.challenge = challenge();
  delete row.appleFirst.at;
  for (const key of ['pushed', 'seen', 'fallback', 'reminded', 'lease', 'reader', 'probe',
    'appleReadyAt', 'playReportedAt', 'appleReportedAt', 'rollout']) delete row[key];
}

// The signed-in owner sees a different question from "Approve for review".
// Consume its challenge once. Recovery rechecks the stores without issuing
// a duplicate submission, even when the previous response went missing.
export function approveAppleFirst(row, body, now) {
  const plan = row.appleFirst;
  insist(plan && matchesPolicy(row) && process.env.GUARD_MODE === 'ship' &&
    /^[\w-]{32}$/.test(plan.challenge || '') && body.appleFirst === plan.challenge &&
    !row.rollout && !row.rolloutRequest && !row.playHold && !row.retryRequired && !row.retryAllowed &&
    !['play', 'resume', 'afterPlay', 'rollout', 'ticket'].some(k => Object.hasOwn(body, k)) &&
    (row.phase === 'qualified' || row.pausedAt), 'Review the current all-platform release decision');
  delete plan.challenge;
  delete row.watchFailures;
  plan.at = now;
  // After Apple was already asked to release, a new owner decision can
  // resume verification and web publication only.
  if (['release-apple', 'web', 'record'].includes(row.phase)) {
    row.rollout = { scope: plan.scope, by: owner, at: now };
  }
}

// Reader timestamps only wake a protected, independent check. They never
// authorize an operation, including when both stores report a public build.
export function deliveryDue(row) {
  if (!row?.appleFirst || !appleFirstAllowed(row)) return false;
  if (row.phase === 'submit-apple') return Boolean(row.appleReadyAt);
  if (row.phase === 'submit-play') return Boolean(row.playReportedAt);
  if (row.phase === 'release-apple') return Boolean(row.appleReportedAt);
  return ['web', 'record'].includes(row.phase);
}
