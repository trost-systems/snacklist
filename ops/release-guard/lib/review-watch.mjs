import process from 'node:process';
import { owner, Refusal } from './github.mjs';
import { observeStores } from './progress.mjs';
import { requestRollout, renewRollout, rolloutAllowed, scope } from './rollout.mjs';
import { appleFirstAllowed, deliveryDue, pauseAppleFirst } from './approval.mjs';

// A read-only probe can suppress a publisher prompt or stop a release. It
// cannot return a grant, advance a phase, retry a store write or move web.
const minute = 60000;
const unavailable = 'Two review checks failed. Check both stores and restore read access before resuming.';
const delays = { temporary: [2, 5, 10], forbidden: [5, 15, 30] };

function eligible(row) {
  const setting = process.env.STORE_REVIEW_WATCH;
  const selected = setting === 'enabled' || (/^[a-f0-9]{64}$/.test(setting || '') && setting === row?.identity);
  if (process.env.GUARD_MODE !== 'ship' || !selected || row?.rolloutRequest ||
      !row || !['approved', 'authorized'].includes(row.status) ||
      !Number.isSafeInteger(row.attemptedAt) || row.pausedAt || row.retryAllowed || row.retryRequired) return null;
  if (row.appleFirst) {
    return appleFirstAllowed(row) && !deliveryDue(row) &&
      (['submit-apple', 'submit-play'].includes(row.phase) || row.phase === 'release-apple' && rolloutAllowed(row)) ? row : null;
  }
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

// A waiting read is deliberately ineligible for currentWork, advance and
// rolloutAllowed. Inspect the old authority only inside this reader.
function matchesProbe(row) {
  const probe = row.probe;
  return probe && probe.phase === row.phase && probe.attempt === row.attemptedAt &&
    probe.approvedAt === row.approvedAt && probe.rolloutAt === row.rollout?.at &&
    (probe.scope === undefined || probe.scope === scope(row) && probe.by === row.approvedBy);
}

export function watching(s) {
  const row = s.releases[s.active];
  if (row?.status !== 'checking') return eligible(row);
  const retry = row.reader;
  return retry && Number.isSafeInteger(retry.due) && retry.scope === scope(row) &&
    retry.by === row.approvedBy && matchesProbe(row) && eligible({ ...row, status: retry.status }) ? row : null;
}

export function readDue(row, now) {
  if (row.status !== 'checking') return true;
  return now >= row.reader.due && row.probe.done === true;
}

// A cancelled job can miss its final callback. Charge the lost slot to
// the same budget instead of issuing an unbounded series of new probes.
export function readExpired(s, now) {
  const row = s.releases[s.active];
  if (row?.status !== 'checking' || !watching(s)) return false;
  const at = !row.probe.done ? row.probe.at : s.dispatched?.run === row.run && s.dispatched.at;
  return Number.isSafeInteger(at) && at >= row.reader.due && now > at + 6 * minute;
}

export function expireRead(s, now) {
  if (!readExpired(s, now)) return;
  const row = s.releases[s.active];
  row.probe.done = true;
  return failedRead(row, 'temporary', now);
}

function source(who) {
  return who.event_name === 'repository_dispatch' && who.actor_id === '371076044' &&
    /^[1-9]\d{0,19}$/.test(who.run_id) && /^[1-9]\d{0,6}$/.test(who.run_attempt);
}

// While Apple is reviewing, Play has no submission to check. Keep a
// periodic drift check anchored to a real GET. A deferred result may
// never extend this interval, acknowledge a retry or advance delivery.
function recentPlayAbsence(row, now) {
  const last = row.observed;
  if (!row.appleFirst || row.phase !== 'submit-apple' || row.rollout || row.reader ||
      row.watchFailures || row.appleReadyAt || last?.apple !== 'review') return;
  const at = last.play === 'absent' ? last.at : last.play === 'deferred' ? last.playAbsentAt : undefined;
  if (Number.isSafeInteger(at) && at >= row.attemptedAt && at >= row.approvedAt &&
      at <= last.at && last.at <= now && now - at < 30 * minute) return at;
}

export function startWatch(s, who, protocol, now) {
  const row = watching(s);
  if (!row || !source(who)) return null;
  if (!readDue(row, now)) throw new Refusal(409, 'Wait for the next store check');
  if (protocol !== 'watch-v1') throw new Refusal(409, 'Use the current review monitor');
  const prior = row.probe;
  if (prior && (BigInt(who.run_id) < BigInt(prior.job) ||
      who.run_id === prior.job && Number(who.run_attempt) <= Number(prior.sequence))) {
    throw new Refusal(409, 'Review probe already started');
  }
  row.probe = { job: who.run_id, sequence: who.run_attempt, sha: who.sha, at: now, attempt: row.attemptedAt,
    approvedAt: row.approvedAt, rolloutAt: row.rollout?.at, phase: row.phase, scope: scope(row), by: row.approvedBy };
  const absentAt = recentPlayAbsence(row, now);
  if (absentAt) row.probe.playAbsentAt = absentAt;
  return { identity: row.identity, version: row.version, build: row.build, notes: row.store.app_store,
    ...(absentAt && { deferPlay: true }),
    ...((row.rollout || row.appleFirst && row.phase === 'submit-play') && { awaitingPlay: true }),
    ...(row.phase === 'release-apple' && { awaitingApple: true }) };
}

function pause(row, reason, now) {
  if (row.appleFirst) {
    pauseAppleFirst(row, reason, now);
    return { received: true, paused: true };
  }
  row.status = 'pending';
  if (row.rollout?.github) row.pausedAt = now;
  renewRollout(row);
  row.attention = [reason];
  for (const k of ['pushed', 'seen', 'fallback', 'reminded', 'lease']) delete row[k];
  row.firstSeen = now;
  return { received: true, paused: true };
}

// Use absolute offsets from the first failure. Alternating faults cannot
// reset the budget or shorten the slower Play backoff.
function failedRead(row, failure, now) {
  const retry = row.reader;
  row.watchFailures = (row.watchFailures || 0) + 1;
  if (failure === undefined && !retry) {
    if (row.watchFailures < 2) return { received: true, paused: false };
    return pause(row, unavailable, now);
  }
  const kind = failure === 'temporary' && retry?.kind === 'forbidden' ? 'forbidden' : failure;
  const minutes = Object.hasOwn(delays, kind) ? delays[kind][row.watchFailures - 1] : undefined;
  const start = retry?.start ?? now;
  if (minutes && !retry?.manual) {
    row.reader = { status: retry?.status ?? row.status, scope: scope(row), by: row.approvedBy,
      kind, start, due: Math.max(now, start + minutes * minute) };
    row.status = 'checking';
    return { received: true, paused: false, retryAt: row.reader.due };
  }
  row.readFailure = { status: retry?.status ?? row.status, scope: scope(row), by: row.approvedBy,
    kind: kind ?? 'invalid' };
  // An explicit denial can stop the first probe. The protected recovery
  // path must recognize that stop without inventing a second failure.
  row.probe.readFailed = true;
  delete row.reader;
  return pause(row, kind === 'access' ? 'A store denied reader access. Check the reader permissions before retrying.' :
    kind === 'quota' ? 'Play reported a quota limit. Check usage and wait for quota to return before retrying.' :
    kind === 'forbidden' ? 'Play returned HTTP 403. Check the reader account and quota before retrying.' :
    kind === 'temporary' ? 'Store checks are still unavailable. Check the service status before retrying.' :
    'Store data could not be verified. Inspect both stores before continuing.', now);
}

// A manual read is available only for an acknowledged pair before rollout.
// The previous Guard stored the reason and exact probe, but no category.
// Never infer a read outage from an arbitrary pause or a missing write.
export function legacyReadPause(row) {
  return row.status === 'pending' && row.attention?.[0] === unavailable &&
    row.watchFailures === 2 && row.approvedBy === owner && row.probe?.done === true && !row.pausedAt;
}

export function readTicket(s) {
  const row = s.releases[s.active];
  if (row?.status !== 'pending' || row.appleFirst || !row.reviewOnly || row.phase !== 'submit-play' ||
      row.pausedAt || row.rollout || row.rolloutRequest || row.resume || row.retryAllowed || row.retryRequired ||
      !row.probe?.done || !matchesProbe(row) || !['review', 'ready'].includes(row.observed?.apple) ||
      !['review', 'managed'].includes(row.observed.play)) return;
  const failure = row.readFailure;
  if (failure ? failure.scope !== scope(row) || failure.by !== row.approvedBy : !legacyReadPause(row)) return;
  if (!eligible({ ...row, status: failure?.status ?? 'approved' })) return;
  return row.probe.job + '-' + row.probe.sequence + '-' + row.firstSeen;
}

export function retryRead(s, body, now) {
  const ticket = readTicket(s);
  const row = s.releases[s.active];
  if (!ticket || ticket !== body.ticket || row.identity !== body.identity || body.action !== 'retry-read' ||
      body.play !== undefined || body.resume !== undefined || body.rollout !== undefined) {
    throw new Refusal(409, 'Refresh the current store check');
  }
  row.reader = { status: row.readFailure?.status ?? 'approved', scope: scope(row), by: row.approvedBy,
    manual: true, start: now, due: now };
  row.status = 'checking';
  delete row.readFailure;
  delete row.watchFailures;
  if (s.dispatched?.run === row.run) delete s.dispatched;
  return { status: row.status };
}

export function finishWatch(s, who, input, now) {
  const row = watching(s);
  const probe = row?.probe;
  if (!row || !probe || !source(who) || probe.job !== who.run_id || probe.sequence !== who.run_attempt ||
      probe.sha !== who.sha || probe.done || !matchesProbe(row) ||
      now < probe.at || now - probe.at > 6 * minute || row.identity !== input.identity) {
    throw new Refusal(409, 'Review probe expired or superseded');
  }
  const { apple, play } = input;
  const distributing = row.phase === 'release-apple';
  const awaitingPlay = row.rollout || row.appleFirst && row.phase === 'submit-play';
  const deferred = play === 'deferred' && apple === 'review' && probe.playAbsentAt &&
    recentPlayAbsence(row, probe.at) === probe.playAbsentAt;
  const appleState = ['ready', 'review', 'blocked'].includes(apple) ||
    (distributing && ['processing', 'reported'].includes(apple));
  const playState = deferred || ['managed', 'review', 'absent', 'blocked'].includes(play) ||
    (awaitingPlay && play === 'reported');
  if (input.unavailable !== true && (!appleState || !playState)) {
    throw new Refusal(400, 'Invalid review observation');
  }
  if (input.failure !== undefined && (input.unavailable !== true || apple !== undefined || play !== undefined ||
      !['temporary', 'forbidden', 'access', 'quota', 'invalid'].includes(input.failure))) {
    throw new Refusal(400, 'Invalid reader failure');
  }
  probe.done = true;
  if (input.unavailable === true) return failedRead(row, input.failure, now);
  const retry = row.reader;
  if (retry) row.status = retry.status;
  delete row.reader;
  delete row.readFailure;
  delete row.watchFailures;
  if (deferred) {
    observeStores(row, { apple, play }, now);
    row.observed.playAbsentAt = probe.playAbsentAt;
    return { received: true, paused: false };
  }
  if (distributing) {
    // The operator already released Apple. A slow store must not prompt
    // for the publishing keys over and over. A report can only wake a
    // full check. It cannot grant web, mark the rollout live or retry it.
    if (play !== 'reported' || !['ready', 'processing', 'reported'].includes(apple)) {
      return pause(row, 'The store status changed during distribution. Check both versions before continuing.', now);
    }
    if (apple === 'reported') {
      row.appleReportedAt = now;
      if (row.appleFirst && s.dispatched?.run === row.run) delete s.dispatched;
    }
    observeStores(row, { apple, play }, now);
    // A monitor observation invalidates a delayed response from the old job.
    delete row.publicCheck;
    if (apple === 'ready' && now - row.attemptedAt >= 30 * minute) {
      return pause(row, 'Apple has not confirmed the release request. Inspect it before requesting a protected check.', now);
    }
    return { received: true, paused: false };
  }
  if (row.appleFirst) {
    // Nothing may be submitted to Play while Apple is still reviewing.
    // After Play submission a reported release only wakes a full track read.
    const first = row.phase === 'submit-apple';
    const expected = first ? ['review', 'ready'].includes(apple) && play === 'absent' :
      apple === 'ready' && ['absent', 'review', 'reported'].includes(play) &&
      !(row.observed?.play === 'review' && play === 'absent');
    if (!expected) return pause(row, 'Unexpected store status. Check the exact builds and publishing settings.', now);
    observeStores(row, { apple, play }, now);
    if (!first && play === 'absent' && now - row.attemptedAt >= 30 * minute) {
      return pause(row, 'Play has not confirmed submission. Inspect it before resuming checks.', now);
    }
    if (first && apple === 'ready') row.appleReadyAt = now;
    if (!first && play === 'reported') row.playReportedAt = now;
    if (deliveryDue(row) && s.dispatched?.run === row.run) delete s.dispatched;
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
  if (retry && (row.observed?.apple === 'ready' && apple !== 'ready' ||
      row.observed?.play === 'managed' && play !== 'managed' ||
      row.observed?.play === 'review' && play === 'absent')) {
    return pause(row, 'The last confirmed store status changed. Inspect both stores before resuming.', now);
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
