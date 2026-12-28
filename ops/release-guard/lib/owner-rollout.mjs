// Reserve the one protected GitHub job before its environment opens.
// The job label helps the owner. Its contents cannot grant a rollout.
import process from 'node:process';
import { github, owner, readState, Refusal, repoId, change } from './github.mjs';
import { verifyOwnerReview } from './owner-review.mjs';
import { verifyObservation, gateFor, offer, liveMode } from './publication.mjs';
import { scope, renewRollout, rolloutAllowed } from './rollout.mjs';
import { healthy } from './signals.mjs';
import { verifyListing } from './listing.mjs';

const lifetime = 20 * 60000;
const sha = value => typeof value === 'string' && /^(?!0{40}$)[a-f0-9]{40}$/.test(value);
const insist = (ok, reason) => { if (!ok) throw new Refusal(409, reason); };

export function ownerLabel(row) {
  return sha(row?.sha) && typeof row.version === 'string' && /^(?:0|[1-9]\d{0,8})(?:\.(?:0|[1-9]\d{0,8})){2}$/.test(row.version) &&
    Number.isSafeInteger(row.build) && row.build > 0 && row.build <= 2100000000 ?
    'Publish Snacklist ' + row.version + '+' + row.build + ' (' + row.sha.slice(0, 12) + ')' : null;
}

function source(who) {
  return who.event_name === 'repository_dispatch' && who.actor_id === '371076044' &&
    who.run_attempt === '1' && typeof who.run_id === 'string' && /^[1-9]\d{0,15}$/.test(who.run_id) &&
    Number.isSafeInteger(Number(who.run_id)) && sha(who.sha);
}

function held(row) {
  const request = row?.rolloutRequest;
  return request?.github === true && !row.rollout && !row.pausedAt && !row.retryRequired && !row.retryAllowed &&
    row.status === 'pending' && row.phase === 'submit-play' && row.observed?.at === request.at &&
    row.observed.apple === 'ready' && row.observed.play === 'managed' && request.scope === scope(row) &&
    /^[\w-]{32}$/.test(request.challenge) && liveMode() && process.env.STORE_REVIEW_WATCH === 'enabled' &&
    sha(request.controller) && request.controller === process.env.GITHUB_ROLLOUT_CONTROLLER;
}

export function ownerTarget(s, now) {
  const row = s.releases[s.active];
  return held(row) && row.run === s.active && !row.ownerReview && row.rolloutRequest.at <= now &&
    now - row.rolloutRequest.at < lifetime && ownerLabel(row) ? row : null;
}

export function reserveOwner(s, who, protocol, now) {
  const row = ownerTarget(s, now);
  if (!row || who.environment !== 'ops' || !source(who) || protocol !== 'watch-v1' ||
      !healthy(s, row, now) || row.probe && BigInt(row.probe.job) >= BigInt(who.run_id)) return;
  const { challenge, controller, scope: digest } = row.rolloutRequest;
  const label = ownerLabel(row);
  row.ownerReview = { job: who.run_id, head: who.sha, at: now, controller, label, challenge, scope: digest,
    approvedAt: row.approvedAt, approvedBy: row.approvedBy, attemptedAt: row.attemptedAt };
  return label;
}

function outstanding(row) {
  if (!row || row.pausedAt) return;
  if (row.rolloutRequest?.github && row.status === 'pending') return row.ownerReview || row.rolloutRequest;
  if (!['approved', 'checking'].includes(row.status) || !row.rollout?.github) return;
  if (row.recoveryReview && !row.recoveryReview.consumed) return row.recoveryReview;
  if (row.phase === 'submit-play' && row.playBatchPendingAt) {
    return { job: row.rollout.github, head: row.rollout.head, at: row.rollout.reservedAt };
  }
}

export function ownerExpired(row, now) {
  const binding = outstanding(row);
  return Boolean(binding && now - binding.at >= lifetime);
}

// A pause, expiry or failed first attempt invalidates the reservation. A
// manual recheck can start monitoring again, never replay the approval.
export function stopOwner(s, now, run) {
  const row = s.releases[s.active];
  const binding = outstanding(row);
  if (!binding) return false;
  if (run) {
    if (String(run.id) !== binding.job || run.head_sha !== binding.head ||
        run.workflow_id !== 461050580 || run.event !== 'repository_dispatch' || run.run_attempt !== 1 ||
        run.head_repository?.id !== repoId || run.head_branch !== 'main' || run.actor?.id !== 371076044 ||
        !['failure', 'timed_out', 'cancelled', 'action_required'].includes(run.conclusion)) return false;
  } else if (!ownerExpired(row, now)) return false;
  row.status = 'pending';
  delete row.reader;
  row.pausedAt = now;
  row.firstSeen = now;
  row.attention = ['The GitHub rollout review stopped. Check both stores and close any old run before rechecking.'];
  renewRollout(row);
  for (const key of ['pushed', 'seen', 'fallback', 'reminded', 'lease']) delete row[key];
  return true;
}

function bound(s, who, label, now) {
  const row = s.releases[s.active];
  const review = row?.ownerReview;
  insist(held(row) && row.run === s.active && review && who.environment === 'release' && source(who) &&
    row.approvedAt === review.approvedAt && row.approvedBy === review.approvedBy && row.attemptedAt === review.attemptedAt &&
    who.run_id === review.job && who.sha === review.head && review.controller === row.rolloutRequest.controller &&
    review.label === label && label === ownerLabel(row) &&
    review.challenge === row.rolloutRequest.challenge && review.scope === row.rolloutRequest.scope &&
    review.at >= row.rolloutRequest.at && now >= review.at && now - review.at < lifetime &&
    healthy(s, row, now), 'Check the current protected rollout');
  return row;
}

export function ownerPlan(s, who, label, now) {
  const row = bound(s, who, label, now);
  const candidate = { ...row, launchPrices: row.purchases === true && s.last?.purchases !== true };
  delete candidate.rolloutRequest;
  delete candidate.ownerReview;
  return { candidate, publication: true, rollout: label };
}

// Check GitHub outside the state transaction. Compare the same challenge,
// job and full artifact scope again inside every optimistic write attempt.
export async function acceptOwner(who, input, client = github, update = change, clock = Date.now) {
  const { data } = await readState(await client('state'));
  const current = bound(data, who, input.rollout, clock());
  const binding = current.ownerReview;
  insist(input.run === current.run && input.identity === current.identity &&
    input.notes === current.notes && input.quality === true &&
    input.snapshot?.apple?.state === 'ready' && input.snapshot?.play?.state === 'managed',
  'Verify the exact held builds before publishing');
  await verifyOwnerReview(await client('inspect'), who, binding, clock());
  return update('Verify the owner’s approval for the exact protected rollout', s => {
    const now = clock();
    const row = bound(s, who, input.rollout, now);
    insist(row.run === current.run && row.identity === current.identity &&
      row.approvedAt === current.approvedAt && row.approvedBy === current.approvedBy && row.attemptedAt === current.attemptedAt &&
      row.ownerReview.challenge === binding.challenge && row.ownerReview.scope === binding.scope &&
      row.ownerReview.at === binding.at && row.ownerReview.controller === binding.controller,
    'Rollout changed while checking the review');
    insist(input.evidence && input.evidence.notes === row.notes, 'Missing qualified evidence');
    verifyListing(row, input.listing, 'pending');
    gateFor(s, row, input.evidence);
    verifyObservation(s, row, { ...input, apple: 'ready', play: 'managed' }, false);
    offer(s, row, input.evidence, now);
    row.rollout = { scope: binding.scope, at: now, by: owner, github: binding.job, head: binding.head,
      controller: binding.controller, reservedAt: binding.at };
    row.approvedBy = owner;
    row.status = 'approved';
    row.approvedAt = now;
    row.playBatchPendingAt = now;
    row.firstSeen = now;
    for (const key of ['rolloutRequest', 'ownerReview', 'pushed', 'seen', 'fallback', 'reminded', 'lease']) delete row[key];
    return { accepted: true, identity: row.identity };
  });
}

// If Play takes longer than the in-job wait or Apple distribution is
// slow, a new publisher job still needs its own GitHub environment review.
// An old workflow, an inbox recheck or a rerun cannot inherit that review.
function trusted(row) {
  return rolloutAllowed(row) && row.approvedBy === owner &&
    liveMode() && process.env.STORE_REVIEW_WATCH === 'enabled' &&
    sha(row.rollout.controller) && row.rollout.controller === process.env.GITHUB_ROLLOUT_CONTROLLER;
}

function later(row, job) {
  return [row.rollout.github, row.probe?.job, row.recoveryReview?.job].filter(Boolean).every(id =>
    /^[1-9]\d{0,15}$/.test(id) && BigInt(job) > BigInt(id));
}

export function reserveRecovery(s, who, protocol, now) {
  const row = s.releases[s.active];
  if (!row?.rollout?.github || !trusted(row) || !healthy(s, row, now) ||
      who.environment !== 'ops' || !source(who) || protocol !== 'watch-v1' || !later(row, who.run_id) ||
      row.recoveryReview && !row.recoveryReview.consumed ||
      !['submit-play', 'release-apple', 'web', 'record'].includes(row.phase) ||
      (row.phase === 'submit-play' && !row.playReportedAt && row.approvedAt === row.rollout.at) ||
      (row.phase === 'release-apple' && !row.appleReportedAt && !row.retryAllowed && row.approvedAt <= row.attemptedAt)) {
    return false;
  }
  row.recoveryReview = { job: who.run_id, head: who.sha, controller: row.rollout.controller,
    label: 'reconcile', at: now, approvedAt: row.approvedAt, scope: row.rollout.scope };
  return true;
}

export async function verifyContinuation(who, input, client = github, clock = Date.now) {
  if (!process.env.GITHUB_ROLLOUT_CONTROLLER) return;
  const { data } = await readState(await client('state'));
  const row = data.releases[data.active];
  if (!row?.rollout?.github) return;
  if (who.run_id === row.rollout.github) {
    const { github: job, controller, head, reservedAt: at, scope } = row.rollout;
    const original = { job, head, controller, at, scope, label: ownerLabel(row) };
    insist(trusted(row) && row.identity === input.identity && !row.recoveryReview, 'Verify the original approval');
    await verifyOwnerReview(await client('inspect'), who, original, clock());
    return original;
  }
  const binding = row.recoveryReview;
  insist(binding && trusted(row) && row.identity === input.identity && row.approvedAt === binding.approvedAt &&
    binding.scope === row.rollout.scope && binding.controller === row.rollout.controller,
  'No matching recovery job');
  await verifyOwnerReview(await client('inspect'), who, binding, clock(), true);
  return binding;
}

export function requireOwnerJob(row, who, input, now, recovery) {
  const rollout = row.rollout;
  if (!rollout?.github) return;
  insist(trusted(row) && who.environment === 'release' && source(who) && input.identity === row.identity &&
    input.notes === row.notes && (input.action === 'advance' || input.action === 'confirm-public'),
  'Protected owner review required');
  if (who.run_id === rollout.github) {
    insist(recovery?.job === who.run_id && recovery.head === rollout.head && recovery.controller === rollout.controller &&
      recovery.scope === rollout.scope && recovery.at === rollout.reservedAt && recovery.label === ownerLabel(row) &&
      who.sha === rollout.head && !row.recoveryReview && row.approvedAt === rollout.at &&
      rollout.reservedAt <= rollout.at && now >= rollout.at && now - rollout.reservedAt < lifetime &&
      (!row.probe || BigInt(row.probe.job) < BigInt(rollout.github)) &&
      input.play === 'live' && (input.action === 'advance' ?
        row.phase === 'submit-play' && input.apple === 'ready' :
        row.phase === 'release-apple' && input.apple === 'live'), 'Invalid or expired rollout job');
    return;
  }
  const check = row.recoveryReview;
  insist(check && recovery && (!check.consumed || input.action === 'confirm-public') &&
    check.job === who.run_id && check.head === who.sha &&
    check.job === recovery.job && check.head === recovery.head && check.controller === rollout.controller &&
    check.controller === recovery.controller && check.at === recovery.at &&
    check.approvedAt === row.approvedAt && check.approvedAt === recovery.approvedAt &&
    check.scope === rollout.scope && check.scope === recovery.scope &&
    now >= check.at && now - check.at < lifetime &&
    (!row.probe || BigInt(row.probe.job) < BigInt(who.run_id)), 'Verify this recovery attempt in GitHub');
}
