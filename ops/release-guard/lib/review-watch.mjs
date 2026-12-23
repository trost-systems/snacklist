import process from 'node:process';
import { Refusal } from './github.mjs';
import { observeStores } from './progress.mjs';
import { requestRollout, renewRollout, rolloutAllowed } from './rollout.mjs';

// A read-only probe can suppress a publisher prompt or stop a release. It
// cannot return a grant, advance a phase, authorize a retry or move web.
const minute = 60000;

export function watching(s) {
  const row = s.releases[s.active];
  const setting = process.env.STORE_REVIEW_WATCH;
  const selected = setting === 'enabled' || (/^[a-f0-9]{64}$/.test(setting || '') && setting === row?.identity);
  if (process.env.GUARD_MODE !== 'ship' || !selected ||
      !row || !['approved', 'authorized'].includes(row.status) ||
      !Number.isSafeInteger(row.attemptedAt) || row.pausedAt || row.retryAllowed || row.retryRequired) return null;
  if (row.phase === 'release-apple') {
    const confirmed = Number.isSafeInteger(row.approvedAt) &&
      (row.approvedAt <= row.attemptedAt || row.watchApproval === row.approvedAt);
    return rolloutAllowed(row) && !row.appleReportedAt && confirmed ? row : null;
  }
  if (row.phase !== 'submit-play' || row.playReportedAt ||
      (row.rollout ? !rolloutAllowed(row) :
        row.approvedAt > row.attemptedAt && row.watchApproval !== row.approvedAt)) return null;
  return row;
}

function source(who) {
  return who.event_name === 'repository_dispatch' && who.actor_id === '371076044' &&
    /^[1-9]\d{0,19}$/.test(who.run_id) && /^[1-9]\d{0,6}$/.test(who.run_attempt);
}

export function startWatch(s, who, protocol, now) {
  const row = watching(s);
  if (!row || !source(who)) return null;
  if (protocol !== 'watch-v1') throw new Refusal(409, 'Use the current review monitor');
  const prior = row.probe;
  if (prior && (BigInt(who.run_id) < BigInt(prior.job) ||
      who.run_id === prior.job && Number(who.run_attempt) <= Number(prior.sequence))) {
    throw new Refusal(409, 'Review probe already started');
  }
  row.probe = { job: who.run_id, sequence: who.run_attempt, sha: who.sha, at: now, attempt: row.attemptedAt,
    approvedAt: row.approvedAt, rolloutAt: row.rollout?.at, phase: row.phase };
  return { identity: row.identity, version: row.version, build: row.build, notes: row.store.app_store,
    ...(row.rollout && { awaitingPlay: true }), ...(row.phase === 'release-apple' && { awaitingApple: true }) };
}

function pause(row, reason, now) {
  row.status = 'pending';
  if (row.rollout?.github) row.pausedAt = now;
  renewRollout(row);
  row.attention = [reason];
  for (const k of ['pushed', 'seen', 'fallback', 'reminded']) delete row[k];
  row.firstSeen = now;
  return { received: true, paused: true };
}

export function finishWatch(s, who, input, now) {
  const row = watching(s);
  const probe = row?.probe;
  if (!row || !probe || !source(who) || probe.job !== who.run_id || probe.sequence !== who.run_attempt ||
      probe.sha !== who.sha || probe.done || probe.attempt !== row.attemptedAt ||
      probe.approvedAt !== row.approvedAt || probe.rolloutAt !== row.rollout?.at || probe.phase !== row.phase ||
      now < probe.at || now - probe.at > 6 * minute || row.identity !== input.identity) {
    throw new Refusal(409, 'Review probe expired or superseded');
  }
  const { apple, play } = input;
  const distributing = row.phase === 'release-apple';
  const appleState = ['ready', 'review', 'blocked'].includes(apple) ||
    (distributing && ['processing', 'reported'].includes(apple));
  if (input.unavailable !== true && (!appleState ||
      !['managed', 'review', 'absent', 'blocked'].includes(play) && !(row.rollout && play === 'reported'))) {
    throw new Refusal(400, 'Invalid review observation');
  }
  probe.done = true;
  if (input.unavailable === true) {
    row.watchFailures = (row.watchFailures || 0) + 1;
    if (row.watchFailures < 2) return { received: true, paused: false };
    return pause(row, 'Two review checks failed. Check both stores and restore read access before resuming.', now);
  }
  delete row.watchFailures;
  if (distributing) {
    // The operator already released Apple. A slow store must not prompt
    // for the publishing keys over and over. A report can only wake a
    // full check. It cannot grant web, mark the rollout live or retry it.
    if (play !== 'reported' || !['ready', 'processing', 'reported'].includes(apple)) {
      return pause(row, 'The store status changed during distribution. Check both versions before continuing.', now);
    }
    if (apple === 'reported') row.appleReportedAt = now;
    observeStores(row, { apple, play }, now);
    // A monitor observation invalidates a delayed response from the old job.
    delete row.publicCheck;
    if (apple === 'ready' && now - row.attemptedAt >= 30 * minute) {
      return pause(row, 'Apple has not confirmed the release request. Inspect it before requesting a protected check.', now);
    }
    return { received: true, paused: false };
  }
  if (row.rollout) {
    if (apple !== 'ready' || !['managed', 'reported'].includes(play)) {
      delete row.rollout;
      return pause(row, 'The approved builds changed. Verify both stores before requesting a new rollout.', now);
    }
    if (row.recheckHeld && row.rollout.github) {
      delete row.recheckHeld;
      if (play === 'managed') {
        observeStores(row, { apple, play }, now);
        requestRollout(row, now);
        if (s.dispatched?.run === row.run) delete s.dispatched;
        return { received: true, paused: true };
      }
    }
    // PUBLISHED includes halted and partial rollouts. It can wake a
    // protected check only. Never treat this observation as a live build.
    if (play === 'reported') {
      delete row.playBatchPendingAt;
      row.playReportedAt = now;
    }
    observeStores(row, { apple, play }, now);
    return { received: true, paused: false };
  }
  if (apple === 'blocked' || play === 'blocked') {
    return pause(row, 'A store reported an unexpected build, decision or release setting. Inspect both stores before resuming.', now);
  }
  observeStores(row, { apple, play }, now);
  if (play === 'absent' && now - row.attemptedAt >= 30 * minute) {
    // Only the protected publisher can decide whether a retry is safe.
    return pause(row, 'Play has not confirmed the submission. Inspect it before requesting a protected check.', now);
  }
  if (apple === 'ready' && play === 'managed') {
    requestRollout(row, now);
    if (row.rolloutRequest.github && s.dispatched?.run === row.run) delete s.dispatched;
    return { received: true, paused: true };
  }
  return { received: true, paused: false };
}
