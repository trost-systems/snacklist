import process from 'node:process';
import { createHash, randomBytes } from 'node:crypto';
import { owner, Refusal } from './github.mjs';
import { listingFor } from './listing.mjs';

// Review and publication have different authority even on the same build.
// Include both sets of localized notes and all three artifacts in the
// decision. Never accept scope or an approver ID supplied by the caller.
export const scope = row => createHash('sha256').update(JSON.stringify([
  row.identity, row.run, row.attempt, row.sha, row.from, row.version, row.build,
  row.purchases, row.ipa, row.aab, row.artifact, row.archive, row.web, row.startup,
  row.notes, row.store.app_store.de, row.store.app_store.en, row.store.play.de, row.store.play.en,
  ...(listingFor(row) ? [listingFor(row)] : []),
])).digest('hex');

// A track reports release state, not the publishing switch or the whole
// batch. Accept only the operator's private observation or the owner's
// authenticated, build-specific confirmation. Leave time for the second
// protected job before starting the first one.
export function heldByPlay(row, now, beforeApple = false) {
  const used = row.playUsedAt ?? (row.phase === 'submit-play' ? row.attemptedAt : undefined);
  const fresh = at => Number.isSafeInteger(at) && at <= now && now - at < (beforeApple ? 20 : 30) * 60000 &&
    (used === undefined || at > used);
  const check = row.playHold;
  if (check && check.by === owner && row.approvedBy === owner && row.status === 'approved' &&
      check.confirmedAt === row.approvedAt && check.checkedAt <= check.confirmedAt &&
      check.confirmedAt <= now && fresh(check.checkedAt) && check.scope === scope(row)) return true;
  const match = /^([a-f0-9]{64}):([1-9]\d{12})$/.exec(process.env.MANAGED_PLAY_REVIEW || '');
  return Boolean(match && match[1] === row.identity && fresh(Number(match[2])));
}

export function playCheckNeeded(row, now) {
  if (row.status !== 'pending' || !row.reviewOnly || row.rollout || row.rolloutRequest || row.resume) return false;
  const starting = row.phase === 'qualified' || row.phase === 'submit-apple' && row.retryRequired;
  return (starting || row.phase === 'submit-apple' || row.phase === 'submit-play' && row.retryRequired === true) &&
    !heldByPlay(row, now, starting);
}

// A tab opened before a retry, pause or new observation cannot confirm
// that later decision. The owner endpoint signs this value, never a runner.
export function playContext(row) {
  return createHash('sha256').update(JSON.stringify([scope(row), row.phase, row.firstSeen,
    row.approvedAt, row.approvedBy, row.attemptedAt, row.holdNeededAt, row.retryRequired,
    row.retryAllowed, row.playUsedAt, row.pausedAt, row.attention,
    row.observed?.apple, row.observed?.play, row.observed?.at])).digest('hex');
}

export function confirmPlay(row, observation, now) {
  if (!playCheckNeeded(row, now)) {
    if (observation) throw new Refusal(409, 'Refresh the current review before continuing');
    return;
  }
  if (!observation || observation.context !== playContext(row) ||
      !Number.isSafeInteger(observation.at) || observation.at > now || now - observation.at >= 10 * 60000 ||
      row.playUsedAt !== undefined && observation.at <= row.playUsedAt) {
    throw new Refusal(409, 'Refresh and verify Managed publishing and the empty Play batch for this build');
  }
  row.playHold = { scope: scope(row), by: owner, checkedAt: observation.at, confirmedAt: now };
}

export function requestPlayCheck(row, now) {
  row.status = 'pending';
  row.firstSeen = row.holdNeededAt = now;
  row.attention = ['Verify Managed publishing is on and the Play batch is empty before submitting for review.'];
  if (row.retryAllowed === row.phase) {
    row.retryRequired = true;
    delete row.retryAllowed;
    row.attention.push('The previous store write was not confirmed. Inspect it before retrying.');
  }
  delete row.playHold;
  for (const k of ['pushed', 'seen', 'fallback', 'reminded', 'lease']) delete row[k];
}

const challenge = () => randomBytes(24).toString('base64url');

// Only a new workflow run qualifies. Retrying an earlier run would
// reuse a check that predates the owner's decision.
export function publisherRun(job) {
  return typeof job === 'string' && /^[1-9]\d{0,16}-1$/.test(job) ? BigInt(job.split('-')[0]) : 0n;
}

// This request is created only after the release job verified the exact
// public Play track. It conveys no grant and cannot use a cached held card.
export function requestAfterPlay(row, job, now) {
  if (!publisherRun(job) || row.phase !== 'submit-play' || row.observed?.apple !== 'ready' ||
      row.observed.play !== 'live' || row.observed.at !== now || row.rollout || row.rolloutRequest ||
      row.pausedAt || process.env.GITHUB_ROLLOUT_CONTROLLER) {
    throw new Refusal(409, 'Require a fresh protected check of both builds');
  }
  row.rolloutRequest = { scope: scope(row), challenge: challenge(), at: now, afterPlay: job };
  row.status = 'pending';
  row.firstSeen = now;
  row.attention = ['Google Play is already live with build ' + row.build +
    '. Apple is holding this build. Review the remaining App Store and web release.'];
  for (const key of ['pushed', 'seen', 'reminded', 'fallback', 'lease']) delete row[key];
}

export function rolloutAllowed(row) {
  return row.rollout?.by === owner && Number.isSafeInteger(row.rollout.at) &&
    row.rollout.scope === scope(row) && !row.rolloutRequest && !row.pausedAt &&
    ['approved', 'complete'].includes(row.status);
}

export function requestRollout(row, now) {
  if (row.phase !== 'submit-play' || row.observed?.apple !== 'ready' ||
      row.observed.play !== 'managed' || row.observed.at !== now || row.pausedAt) {
    throw new Refusal(409, 'Wait for both held builds');
  }
  // A positive observation supersedes any previous uncertain write. It
  // must never turn a retry into permission to publish.
  for (const key of ['rollout', 'resume', 'retryAllowed', 'retryRequired', 'ownerReview', 'playBatchPendingAt']) delete row[key];
  row.rolloutRequest = { scope: scope(row), challenge: challenge(), at: now };
  // Select the approval route once. A configuration change may stop a
  // request, but cannot turn an old inbox click into a GitHub approval.
  if (process.env.GITHUB_ROLLOUT_CONTROLLER) {
    row.rolloutRequest.github = true;
    const controller = process.env.GITHUB_ROLLOUT_CONTROLLER;
    row.rolloutRequest.controller = /^(?!0{40}$)[a-f0-9]{40}$/.test(controller) ? controller : null;
  }
  row.status = 'pending';
  row.attention = ['Both stores approved. Before you approve rollout, check that Play will publish only build ' + row.build +
    (row.listing ? ' and the reviewed English and German main listing changes.' : '.')];
  row.firstSeen = now;
  for (const key of ['pushed', 'seen', 'reminded', 'fallback', 'lease']) delete row[key];
}

// A stale review confirmation, a retry, an old rollout card and a worker
// report cannot substitute for this owner-only decision.
export function confirmRollout(row, body, now) {
  const request = row.rolloutRequest;
  const afterPlay = request?.afterPlay;
  if (afterPlay !== undefined) {
    if (body.afterPlay !== true || request.github || process.env.GITHUB_ROLLOUT_CONTROLLER ||
        !publisherRun(afterPlay) || afterPlay !== row.lastJob || row.reviewOnly !== true || row.rollout ||
        row.approvedBy !== owner || row.observed?.play !== 'live') {
      throw new Refusal(409, 'Review the current Apple and web release');
    }
  } else if (body.afterPlay !== undefined) {
    throw new Refusal(409, 'Review the current Apple and web release');
  }
  if (request?.github) {
    // Resuming a refusal restarts read-only observation. Only a new
    // verified GitHub run can approve publication.
    if (!row.pausedAt || !row.resume || row.resume !== body.resume || body.rollout !== undefined ||
        request.scope !== scope(row) || process.env.GUARD_MODE !== 'ship' ||
        !/^(?!0{40}$)[a-f0-9]{40}$/.test(process.env.GITHUB_ROLLOUT_CONTROLLER || '') ||
        process.env.STORE_REVIEW_WATCH !== 'enabled' ||
        row.retryRequired || row.retryAllowed || row.rollout || row.phase !== 'submit-play') {
      throw new Refusal(409, 'Require a fresh GitHub rollout review');
    }
    delete row.rolloutRequest;
    delete row.ownerReview;
    delete row.resume;
    row.watchApproval = now;
    return;
  }
  if (!request && body.rollout === undefined) {
    if (row.rollout || body.resume !== undefined) {
      if (row.rollout?.github && (row.rollout.controller !== process.env.GITHUB_ROLLOUT_CONTROLLER ||
          !row.rollout.controller || process.env.STORE_REVIEW_WATCH !== 'enabled')) {
        throw new Refusal(409, 'Require the configured GitHub controller');
      }
      if (!row.rollout || !row.resume || body.resume !== row.resume || row.rollout.by !== owner ||
          row.rollout.scope !== scope(row) || process.env.GUARD_MODE !== 'ship') {
        throw new Refusal(409, 'Review the current rollout pause');
      }
      delete row.resume;
      if (row.rollout.github) {
        delete row.recoveryReview;
        // A recheck can only observe the stores or start a fresh protected
        // job. The previous job cannot regain its permission to publish.
        if (row.phase === 'submit-play' && !row.playReportedAt) row.recheckHeld = true;
      }
    }
    return;
  }
  if (!request || body.resume !== undefined || body.rollout !== request.challenge || !/^[\w-]{32}$/.test(request.challenge) ||
      row.phase !== 'submit-play' || row.observed?.at !== request.at ||
      row.observed.apple !== 'ready' || row.observed.play !== (afterPlay ? 'live' : 'managed') ||
      request.scope !== scope(row) || now < request.at || row.retryRequired || row.retryAllowed ||
      process.env.GUARD_MODE !== 'ship') {
    throw new Refusal(409, 'Review the current rollout request');
  }
  row.rollout = { scope: request.scope, at: now, by: owner, ...(afterPlay && { afterPlay }) };
  // Skip the summary-only monitor. The next protected publisher has to
  // recheck the complete release before it can request Apple distribution.
  if (afterPlay) row.playReportedAt = request.at;
  delete row.rolloutRequest;
}

export function renewRollout(row) {
  delete row.playBatchPendingAt;
  delete row.ownerReview;
  delete row.recoveryReview;
  if (row.rolloutRequest) row.rolloutRequest.challenge = challenge();
  if (row.rolloutRequest?.github || row.rollout) row.resume = challenge();
}
