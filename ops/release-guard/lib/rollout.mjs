import process from 'node:process';
import { createHash, randomBytes } from 'node:crypto';
import { owner, Refusal } from './github.mjs';

// Review and publication have different authority even on the same build.
// Include both sets of localized notes and all three artifacts in the
// decision. Never accept scope or an approver ID supplied by the caller.
const scope = row => createHash('sha256').update(JSON.stringify([
  row.identity, row.run, row.attempt, row.sha, row.from, row.version, row.build,
  row.purchases, row.ipa, row.aab, row.artifact, row.archive, row.web, row.startup,
  row.notes, row.store.app_store.de, row.store.app_store.en, row.store.play.de, row.store.play.en,
])).digest('hex');

export function heldByPlay(row, now) {
  const match = /^([a-f0-9]{64}):([1-9]\d{12})$/.exec(process.env.MANAGED_PLAY_REVIEW || '');
  if (!match || match[1] !== row.identity) return false;
  const age = now - Number(match[2]);
  return age >= 0 && age < 30 * 60000;
}

const challenge = () => randomBytes(24).toString('base64url');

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
  for (const key of ['rollout', 'resume', 'retryAllowed', 'retryRequired']) delete row[key];
  row.rolloutRequest = { scope: scope(row), challenge: challenge(), at: now };
  row.status = 'pending';
  row.attention = ['Both stores approved. Before you approve rollout, check that Play will publish only build ' + row.build + '.'];
  row.firstSeen = now;
  for (const key of ['pushed', 'seen', 'reminded', 'fallback', 'lease']) delete row[key];
}

// A stale review confirmation, a retry, an old rollout card and a worker
// report cannot substitute for this owner-only decision.
export function confirmRollout(row, body, now) {
  const request = row.rolloutRequest;
  if (!request && body.rollout === undefined) {
    if (row.rollout || body.resume !== undefined) {
      if (!row.rollout || !row.resume || body.resume !== row.resume || row.rollout.by !== owner ||
          row.rollout.scope !== scope(row) || process.env.GUARD_MODE !== 'ship') {
        throw new Refusal(409, 'Review the current rollout pause');
      }
      delete row.resume;
    }
    return;
  }
  if (!request || body.resume !== undefined || body.rollout !== request.challenge || !/^[\w-]{32}$/.test(request.challenge) ||
      row.phase !== 'submit-play' || row.observed?.at !== request.at ||
      row.observed.apple !== 'ready' || row.observed.play !== 'managed' ||
      request.scope !== scope(row) || now < request.at || row.retryRequired || row.retryAllowed ||
      process.env.GUARD_MODE !== 'ship') {
    throw new Refusal(409, 'Review the current rollout request');
  }
  row.rollout = { scope: request.scope, at: now, by: owner };
  delete row.rolloutRequest;
}

export function renewRollout(row) {
  if (row.rolloutRequest) row.rolloutRequest.challenge = challenge();
  else if (row.rollout) row.resume = challenge();
}
