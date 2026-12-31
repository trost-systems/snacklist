import { requireProtection } from './protection.mjs';
import process from 'node:process';
import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { unzipSync } from 'fflate';
import { github, change, repoId, owner, Refusal, readState } from './github.mjs';
import { observeStores } from './progress.mjs';
import { readTicket } from './review-watch.mjs';
import { confirmPlay, heldByPlay, requestPlayCheck, requestRollout, requestAfterPlay, publisherRun,
  confirmRollout, renewRollout, rolloutAllowed } from './rollout.mjs';
import { sha } from './policy.mjs';
import { approveListing, listingFor, verifyListing } from './listing.mjs';
import { approveAppleFirst, matchesPolicy, pauseAppleFirst, selectAppleFirst } from './approval.mjs';

const insist = (ok, message) => { if (!ok) throw new Refusal(409, message); };
const hex = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const id = value => typeof value === 'string' && /^[1-9]\d{0,16}$/.test(value);
const checksum = bytes => createHash('sha256').update(bytes).digest('hex');
const digest = value => checksum(JSON.stringify(value));
// Set only after reading GitHub's successful jobs. Older queued or active
// rows cannot inherit verification from a green main push or a later rerun.
const verification = c => [c.run, c.attempt, c.sha].join(':');
// The same single in-flight upload as in scripts/release/candidate.mjs.
// The guard may already have queued or qualified it before the upgrade.
const isBuild1803 = c => c.run === '52875532823' && c.attempt === '1' && c.version === '1.0.10' &&
  c.build === 1803 && c.sha === 'a41abb388d79a6ae6d0ac6d00be8ff0e2996b2a9' && c.purchases === true;
const hasEvidence = c => c.verification === verification(c) || (c.verification === undefined && isBuild1803(c));
export const liveMode = () => process.env.GUARD_MODE === 'ship';
export function validateManifest(c, run, artifact) {
  insist(String(run.id) === c.run && run.workflow_id === 393725273 && run.path === '.github/workflows/release.yml' &&
    run.repository?.id === repoId && run.head_repository?.id === repoId && run.head_branch === 'main' &&
    ['workflow_run', 'workflow_dispatch', 'schedule'].includes(run.event) && run.conclusion === 'success' &&
    run.status === 'completed' && String(run.run_attempt) === c.attempt, 'Untrusted release run');
  insist(typeof c.purchases === 'boolean' && sha(c.sha) && id(c.attempt) && id(c.run) && id(c.artifact) && Number.isSafeInteger(c.build) &&
    c.build > 0 && c.build <= 2100000000 && /^\d+\.\d+\.\d+$/.test(c.version) &&
    [c.ipa, c.aab, c.web, c.startup].every(hex), 'Incomplete build identity');
  insist(artifact && !artifact.expired && artifact.name === 'web-' + c.attempt && String(artifact.id) === c.artifact &&
    /^sha256:[a-f0-9]{64}$/.test(artifact.digest || ''), 'No corresponding web artifact');
  return {
    sha: c.sha, version: c.version, build: c.build, purchases: c.purchases, ipa: c.ipa, aab: c.aab, web: c.web, startup: c.startup, artifact: c.artifact,
    run: c.run, attempt: c.attempt, archive: artifact.digest.slice(7),
  };
}
export async function candidate(runId, read) {
  insist(id(runId), 'Missing release run');
  read ||= await github('inspect');
  const root = '/actions/runs/' + runId;
  const [run, artifacts, jobs] = await Promise.all([read(root), read(root + '/artifacts?per_page=100'),
    read(root + '/jobs?filter=latest&per_page=100')]);
  const archive = artifacts.artifacts.find(a => a.name === 'candidate-' + run.run_attempt);
  if (!archive) return null; // A CI-only change or single-platform tester build.
  insist(!archive.expired && archive.size_in_bytes <= 16384, 'Invalid manifest archive');
  const response = await fetch(await read.artifact(String(archive.id)), {
    redirect: 'error', signal: AbortSignal.timeout(10000),
  });
  const bytes = new Uint8Array(await response.arrayBuffer());
  insist(response.ok && bytes.length <= 16384 && 'sha256:' + checksum(bytes) === archive.digest, 'Artifact checksum mismatch');
  const entries = unzipSync(bytes, { filter: f => f.name === 'candidate.json' && f.originalSize <= 4096 });
  const c = JSON.parse(Buffer.from(entries['candidate.json']).toString('utf8'));
  const verified = validateManifest(c, run, artifacts.artifacts.find(a => String(a.id) === c.artifact));
  const required = ['plan', 'ios', 'android-build', 'android', 'web', 'Uploaded ' + c.sha];
  if (!isBuild1803(verified) || jobs.jobs.some(j => j.name?.startsWith('Verify '))) {
    required.push('Verify ' + c.sha + ' / ci-ok');
  }
  for (const name of required) {
    const matches = jobs.jobs.filter(j => j.name === name);
    insist(matches.length === 1 && matches[0].conclusion === 'success' && matches[0].run_id === run.id &&
      matches[0].run_attempt === run.run_attempt && matches[0].head_sha === run.head_sha,
    'Missing successful job from this release attempt');
  }
  insist(sha(run.head_sha), 'Missing release workflow revision');
  const bound = await read('/compare/' + c.sha + '...' + run.head_sha);
  insist(['ahead', 'identical'].includes(bound.status), 'Release SHA is newer than its build workflow');
  const main = await read('/commits/main');
  const compare = await read('/compare/' + c.sha + '...' + main.sha);
  insist(['ahead', 'identical'].includes(compare.status), 'Release SHA is outside main');
  const ci = await read('/actions/workflows/393139098/runs?event=push&branch=main&head_sha=' + c.sha + '&per_page=1');
  const last = ci.workflow_runs[0];
  insist(last?.event === 'push' && last.head_branch === 'main' && last.repository?.id === repoId &&
    last.status === 'completed' && last.conclusion === 'success' && last.head_sha === c.sha && last.head_repository?.id === repoId &&
    last.workflow_id === 393139098, 'Missing trusted CI');
  const started = Date.parse(last.created_at);
  insist(Number.isSafeInteger(started), 'Unknown CI start time');
  // Preserve the original identity of the in-flight pair without inventing a receipt.
  if (isBuild1803(verified)) return { ...verified, started };
  return { ...verified, started, verification: verification(verified) };
}

// The old public ledger ends at 1.0.3. Never infer the next baseline from
// internal uploads. Both provider reads must independently match this release.
const bridge = { sha: 'b946f978ca7eac4d389c3318515b0d26a15a2d28', version: '1.0.4', build: 1701 };
export function verifyObservation(data, c, input, initial) {
  insist(hasEvidence(c), 'Missing CI verification for this release attempt');
  const prior = data.last || bridge;
  const { apple, play } = input.snapshot || {};
  insist(input.quality === true && apple && play && c.build > prior.build, 'Missing release preflight');
  if (initial) {
    insist(input.evidence?.from === prior.sha && apple.state === 'draft' && play.state === 'absent',
      'The first observation must be an unsubmitted build on the known baseline');
  } else {
    insist(c.from === prior.sha && input.apple === apple.state && input.play === play.state,
      'Store results changed during observation');
    if (nextStep(input.apple, input.play) === 'blocked') return;
  }
  // An edit can hide the previous Play version during review or while
  // held. Neither case can grant a store write.
  const ios = apple.state === 'live' ? c : prior;
  const android = play.state === 'live' ? c : prior;
  insist(apple.live === ios.version && apple.live_build === ios.build &&
    (play.state === 'review' || (play.state === 'managed' && play.live_build === null) ||
      play.live_build === android.build), 'Store build differs from the verified release');
}

export function gateFor(data, c, evidence) {
  insist(sha(evidence.from) && hex(evidence.notes) && Array.isArray(evidence.commits) &&
    evidence.commits.length > 0 && evidence.commits.at(-1) === c.sha && evidence.commits.every(sha),
  'Missing release range or store notes');
  for (const store of ['app_store', 'play']) {
    for (const language of ['de', 'en']) {
      const text = evidence.store?.[store]?.[language];
      insist(typeof text === 'string' && text.trim() && Array.from(text).length <= (store === 'play' ? 500 : 4000),
        'Incomplete bilingual release notes');
    }
  }
  const known = new Set(Object.values(data.requests).filter(row =>
    ['authorized', 'approved'].includes(row.previous)).map(row => row.merged));
  const unknown = evidence.commits.filter(commit => !known.has(commit)).length;
  const reasons = [];
  if (!data.firstRelease) reasons.push('First publication through Release Guard');
  if (Boolean(data.last?.purchases) !== Boolean(c.purchases)) {
    reasons.push(c.purchases ? 'Enable purchase support in both mobile apps' : 'Disable purchase support in both mobile apps');
  }
  if (unknown) reasons.push(unknown + ' commits without a matching approval record');
  if (evidence.exception) reasons.push('Pricing, privacy, access, migration or release policy changes');
  if (data.last?.sha && evidence.from !== data.last.sha) reasons.push('Previous public record changed');
  return reasons;
}

// An exact listing plan can arrive after qualification. A newer internal
// upload has no right to drop it while the owner is reviewing the artwork.
function replaceable(row) {
  return row.phase === 'qualified' && row.status !== 'approved' && !row.pausedAt && !row.appleFirst && !listingFor(row);
}

// Replacing the internal track can remove an older bundle from Play's
// editable inventory. Protect the selected build through the first
// positive production-track observation, including pauses and retries.
export function canReplaceInternal(data) {
  if (data.queued && listingFor(data.queued)) return false;
  if (data.active === undefined) return true;
  const row = data.releases[data.active];
  insist(id(data.active) && row?.run === data.active, 'Missing active release');
  if (row.status === 'pending' && !row.approvedAt && replaceable(row)) return true;
  if (['release-apple', 'web', 'record', 'complete'].includes(row.phase)) return true;
  return row.phase === 'submit-play' && !row.pausedAt && !row.retryRequired && !row.retryAllowed &&
    Number.isSafeInteger(row.attemptedAt) &&
    Number.isSafeInteger(row.observed?.at) && row.observed.at >= row.attemptedAt &&
    ['review', 'managed', 'live'].includes(row.observed.play);
}

export function offer(data, c, evidence, now) {
  if (data.last && (c.build <= data.last.build || c.version === data.last.version)) throw new Refusal(409, 'Stale release');
  const existing = data.releases[c.run];
  if (existing) {
    insist(existing.notes === evidence.notes && existing.purchases === c.purchases &&
      existing.sha === c.sha && existing.attempt === c.attempt &&
      existing.from === evidence.from && digest(existing.store) === digest(evidence.store), 'Candidate or notes changed after qualification');
    return existing;
  }
  const attention = gateFor(data, c, evidence);
  if (listingFor(c)) attention.push('Review the German and English store listings and media.');
  const identity = digest({ ...c, from: evidence.from, notes: evidence.notes });
  const row = { ...c, identity, from: evidence.from, notes: evidence.notes, firstSeen: now, attention,
    status: attention.length ? 'pending' : 'authorized', phase: 'qualified', store: evidence.store, reviewOnly: true };
  selectAppleFirst(row);
  if (data.active) {
    const current = data.releases[data.active];
    if (c.build <= current.build) throw new Refusal(409, 'A newer build is already in flight');
    if (!replaceable(current)) {
      if (!data.queued || data.queued.build < c.build) data.queued = c;
      return current;
    }
    current.status = 'superseded';
  }
  data.active = c.run;
  data.releases[c.run] = row;
  return row;
}
export function releaseDecision(state, body, now, observation) {
  const item = state.releases[state.active];
  insist(item && item.identity === body.identity, 'Review the current candidate');
  if (body.action === 'pause') {
    insist(['approved', 'authorized', 'checking'].includes(item.status) && !['record', 'complete'].includes(item.phase),
      'No active release to pause');
    if (item.appleFirst) {
      pauseAppleFirst(item, 'You paused automatic publication. Check both stores before resuming.', now);
      return { status: item.status };
    }
    delete item.reader;
    delete item.readFailure;
    item.pausedAt = now;
    if (item.retryAllowed === 'submit-apple' || item.retryAllowed === 'submit-play') {
      item.retryRequired = true;
      delete item.retryAllowed;
    }
    delete item.playHold;
    renewRollout(item);
    item.seen = now;
    item.status = 'pending';
    item.attention = ['Further publication needs your confirmation'];
    return { status: item.status };
  }
  insist(item.status === 'pending', 'Review the current candidate');
  if (body.action === 'acknowledge') item.seen = now;
  else if (body.action === 'reject') {
    if (item.phase === 'qualified') {
      item.status = 'rejected';
      delete state.active;
    } else if (item.appleFirst) {
      pauseAppleFirst(item, 'Further actions paused. A store may already be processing the last request.', now);
    } else {
      // A store may already be processing the update. Keep the candidate
      // visible and paused until the owner explicitly resumes this identity.
      item.seen = now;
      item.pausedAt = now;
      delete item.readFailure;
      renewRollout(item);
    }
  } else if (body.action === 'approve') {
    insist(!readTicket(state), 'Use Retry store checks for a reader outage');
    insist(matchesPolicy(item), 'Restore the publishing mode selected at qualification');
    approveListing(item, body);
    if (item.appleFirst) {
      insist(!observation, 'Use the all-platform release decision');
      approveAppleFirst(item, body, now);
    } else {
      insist(body.appleFirst === undefined, 'Refresh the current review');
      confirmPlay(item, observation, now);
      confirmRollout(item, body, now);
    }
    delete item.readFailure;
    delete item.holdNeededAt;
    if (item.retryRequired) {
      item.retryAllowed = item.phase;
      delete item.retryRequired;
    }
    delete item.pausedAt;
    // A real owner decision ends the old polling interval. The cron can
    // take over immediately if the request to start a new check fails.
    if (state.dispatched?.run === item.run) delete state.dispatched;
    item.approvedAt = now;
    item.approvedBy = owner;
    item.status = 'approved';
  } else throw new Refusal(400, 'Unknown choice');
  return { status: item.status };
}

// Only an owner-approved candidate with a fresh Publishing overview check
// may overlap reviews outside the protected submission lane.
function managedReview(row, now) {
  return row.status === 'approved' && row.approvedBy === owner &&
    ['submit-apple', 'submit-play'].includes(row.phase) && heldByPlay(row, now);
}

// Overlap store reviews only while Apple is holding a manual release.
// The confirmation can expire during review. It is never a release grant.
export function nextStep(apple, play, parallel = false) {
  if (apple === 'blocked' || play === 'blocked') return 'blocked';
  if (apple === 'draft' && play === 'absent') return 'submit-apple';
  if (apple === 'review' && play === 'absent') return parallel ? 'submit-play' : 'wait';
  if (apple === 'review' && ['review', 'managed'].includes(play)) return 'wait';
  if (apple === 'ready' && play === 'managed') return 'managed';
  if (apple === 'ready' && play === 'absent') return 'submit-play';
  if (apple === 'ready' && play === 'review') return 'wait';
  if (apple === 'ready' && play === 'live') return 'release-apple';
  if (apple === 'processing' && play === 'live') return 'wait';
  if (apple === 'live' && play === 'live') return 'web';
  return 'blocked';
}

export function advance(data, input, now, submitOnly = false, publisherJob = null) {
  const row = data.releases[data.active];
  insist(!row?.appleFirst && !process.env.APPLE_FIRST_CONTROLLER, 'Use the dedicated Apple-first publisher');
  insist(row && row.identity === input.identity && row.notes === input.notes &&
    ['approved', 'authorized'].includes(row.status), 'Approval required');
  insist(input.quality === true, 'Quality gate blocked the release');
  verifyListing(row, input.listing);
  const overlap = submitOnly && row.phase === 'submit-apple' && input.apple === 'review' &&
    input.play === 'absent' && heldByPlay(row, now);
  const checkingPlay = row.phase === 'submit-play' && !row.rollout && !row.rolloutRequest;
  // A console publication can precede the approval card. Only the protected
  // publisher can ask the owner to continue, and a different job must check
  // the complete track again after the decision. Never replay a Play write.
  const livePlay = !submitOnly && input.action === 'advance' && liveMode() &&
    !process.env.GITHUB_ROLLOUT_CONTROLLER && publisherRun(publisherJob) && publisherJob !== row.lastJob &&
    input.apple === 'ready' && input.play === 'live' && input.snapshot?.apple?.state === 'ready' &&
    input.snapshot?.play?.state === 'live' && input.snapshot.play.live_build === row.build;
  if (checkingPlay && livePlay && row.status === 'approved' && row.approvedBy === owner &&
      row.reviewOnly === true && !row.retryRequired && !row.retryAllowed && !row.pausedAt && !row.resume &&
      row.observed?.play === 'managed' && ['review', 'ready'].includes(row.observed.apple) &&
      row.observed.at >= row.attemptedAt && row.observed.at <= now) {
    observeStores(row, input, now);
    requestAfterPlay(row, publisherJob, now);
    return { step: 'blocked', rollout: true };
  }
  if (row.phase === 'submit-play' && row.rollout?.afterPlay &&
      (!livePlay || !publisherRun(row.rollout.afterPlay) || publisherRun(publisherJob) <= publisherRun(row.rollout.afterPlay) ||
        !rolloutAllowed(row))) {
    delete row.rollout;
    delete row.playReportedAt;
    renewRollout(row);
    row.status = 'pending';
    row.attention = ['The verified Play release or Apple hold changed. Check both stores before continuing.'];
    row.firstSeen = now;
    for (const key of ['pushed', 'seen', 'reminded', 'fallback', 'lease']) delete row[key];
    return { step: 'blocked' };
  }
  const heldPair = checkingPlay && ['review', 'ready'].includes(input.apple) &&
    ['review', 'managed'].includes(input.play);
  const timedOut = checkingPlay && row.observed?.play === 'absent' &&
    row.observed.at - row.attemptedAt >= 30 * 60000;
  // A late acknowledgement supersedes a requested retry. Hand control
  // back to the reader even if both approvals arrived in the meantime.
  if (heldPair && row.retryAllowed === 'submit-play' && row.status === 'approved' && row.approvedBy === owner) {
    observeStores(row, input, now);
    delete row.retryAllowed;
    delete row.playHold;
    row.watchApproval = row.approvedAt;
    return { step: 'wait' };
  }
  const unexpectedHold = row.phase === 'qualified' && (input.apple !== 'draft' || input.play !== 'absent') ||
    (input.play === 'managed' || input.play === 'review') && row.phase !== 'submit-play';
  // Once a Play grant exists, an absent read must enter the lost-write
  // check below even if Apple is still reviewing and the check was used.
  const step = unexpectedHold ? 'blocked' : nextStep(input.apple, input.play,
    checkingPlay || overlap || managedReview(row, now));
  // The trusted review job has a deliberately smaller state machine. It
  // cannot use an out-of-band publication as authority to advance.
  if (submitOnly && !['submit-apple', 'submit-play', 'wait', 'blocked'].includes(step)) {
    throw new Refusal(409, 'Review jobs cannot roll out a build');
  }
  if (step !== 'blocked' && !row.verifiedWebAt) observeStores(row, input, now);
  const allowed = {
    qualified: ['submit-apple'],
    'submit-apple': ['submit-apple', 'wait', 'submit-play', 'release-apple', 'web'],
    'submit-play': ['submit-play', 'wait', 'release-apple', 'web'],
    'release-apple': ['release-apple', 'wait', 'web'], web: ['web'], record: ['web'],
  };
  if (step === 'managed' && row.phase === 'submit-play' && input.apple === 'ready' && input.play === 'managed') {
    delete row.playReportedAt;
    if (rolloutAllowed(row)) return { step: 'wait' };
    requestRollout(row, now);
    return { step: 'blocked', rollout: true };
  }
  // Even when Apple has already approved, a Play edit without Managed
  // publishing could go live before the owner sees the rollout decision.
  const newWrite = row.phase !== step || row.retryAllowed === step;
  const starting = step === 'submit-apple' && newWrite;
  const following = row.phase === 'submit-apple' && ['review', 'ready'].includes(input.apple) &&
    input.play === 'absent';
  if (following) delete row.retryAllowed;
  const missingHold = (starting || following || step === 'submit-play' && newWrite) &&
    !heldByPlay(row, now, starting);
  const missingApproval = ['release-apple', 'web'].includes(step) && !rolloutAllowed(row);
  const regressed = row.rollout && !['release-apple', 'web'].includes(step) &&
    !(input.apple === 'processing' && input.play === 'live');
  if (missingHold && !row.rollout && !row.rolloutRequest && allowed[row.phase]?.includes(step)) {
    requestPlayCheck(row, now);
    return { step: 'blocked' };
  }
  if (missingHold || missingApproval || regressed || !allowed[row.phase]?.includes(step)) {
    row.status = 'pending';
    if (regressed) {
      delete row.rollout;
      delete row.playReportedAt;
    }
    renewRollout(row);
    row.attention = [step === 'managed' ? 'Play Console requires manual publication' :
      'Unexpected store state. Check both stores before resuming.'];
    if (input.play === 'blocked' && input.snapshot?.play?.reason === 'missing-current-bundle') {
      row.attention = ['Play cannot use build ' + row.build +
        ' in a release. Restore that exact bundle from the library before rechecking.'];
    }
    if (missingApproval) row.attention = ['No rollout approval for this build. Inspect both stores before resuming.'];
    delete row.pushed;
    delete row.seen;
    delete row.fallback;
    delete row.reminded;
    row.firstSeen = now;
    return { step: 'blocked' };
  }
  // An API may acknowledge an edit before a read shows it. Never replay a
  // write just because the next snapshot is stale.
  if (step === row.phase && row.retryAllowed !== step && !['web', 'record'].includes(step)) {
    if (now - row.attemptedAt < 30 * 60000) return { step: 'wait' };
    row.status = 'pending';
    row.attention = ['The last store write was not confirmed. Inspect it before retrying.'];
    if (row.rollout?.github) row.pausedAt = now;
    delete row.pushed;
    delete row.seen;
    delete row.fallback;
    delete row.reminded;
    row.firstSeen = now;
    row.retryRequired = true;
    renewRollout(row);
    return { step: 'blocked' };
  }
  if (step === 'wait') {
    // The protected publisher verifies the same attempt after an outage.
    // Before rollout both submissions must still be held. During Apple
    // distribution the exact rollout and full Play release must still match.
    const distributing = row.phase === 'release-apple' && rolloutAllowed(row) &&
      input.apple === 'processing' && input.play === 'live';
    if ((heldPair || distributing) && (row.watchFailures >= 2 || row.probe?.readFailed || timedOut) && row.probe?.done &&
        row.probe.phase === row.phase && row.probe.rolloutAt === row.rollout?.at &&
        row.probe.attempt === row.attemptedAt && row.approvedBy === owner &&
        row.approvedAt > row.probe.at && now >= row.approvedAt) {
      row.watchApproval = row.approvedAt;
      delete row.probe.readFailed;
      delete row.watchFailures;
    }
    return { step };
  }
  if (step === 'web' && row.phase === 'record') return { step: 'record', identity: row.identity };
  if (input.play === 'live') delete row.playBatchPendingAt;
  if (newWrite) {
    if (step === 'submit-play') {
      row.playUsedAt = now;
      delete row.playHold;
      delete row.holdNeededAt;
    }
    delete row.retryAllowed;
    row.phase = step;
    row.attemptedAt = now;
  }
  if (step === 'web') data.web = row.run;
  return { step, identity: row.identity };
}

export async function pushWeb(row) {
  insist(liveMode() && hasEvidence(row) && row.phase === 'web' && rolloutAllowed(row), 'Publication is disabled');
  const read = await github('inspect');
  const ref = await read('/git/ref/heads/release');
  if (ref.object.sha === row.sha) return;
  const write = await github('publish');
  await write('/git/refs/heads/release', 'PATCH', { sha: row.sha, force: false });
}
export async function webDescriptor(request) {
  const source = new URL(request.url).searchParams.get('sha');
  if (!liveMode() || !sha(source)) throw new Refusal(404, 'Unknown deployment');
  const { data } = await readState(await github('state'));
  const row = data.releases[data.web];
  // Keep the already verified public build resolvable across an upgrade
  // of the guard. No in-flight build inherits this exception.
  const complete = row?.phase === 'complete' && row.status === 'complete' && !row.reviewOnly &&
    data.last?.run === row.run && data.last.sha === row.sha && data.last.build === row.build &&
    data.last.version === row.version;
  if (!row || source !== row.sha || !['web', 'record', 'complete'].includes(row.phase) ||
      !(complete || hasEvidence(row) && rolloutAllowed(row)) || row.pausedAt) {
    throw new Refusal(404, 'Unknown deployment');
  }
  const read = await github('inspect');
  await requireProtection(read);
  return { version: row.version, build: row.build, sha: row.sha,
    archive: row.archive, web: row.web, startup: row.startup, download: await read.artifact(row.artifact) };
}

// A workflow can finish during a freeze without either completion event
// reaching us. Only look at recent successful Release runs. The listing
// never grants authority. queue() verifies the full receipt again.
export async function recoverRelease(data, read, enqueue = queue, now = Date.now()) {
  const recent = await read('/actions/workflows/393725273/runs?branch=main&status=success&per_page=5');
  for (const run of recent.workflow_runs) {
    const key = String(run.id);
    if (!id(key) || !id(String(run.run_attempt)) || run.workflow_id !== 393725273 ||
        run.head_branch !== 'main' || run.head_repository?.id !== repoId || run.repository?.id !== repoId ||
        run.conclusion !== 'success' || run.status !== 'completed' ||
        !(Date.parse(run.updated_at) >= now - 86400000)) continue;
    if (data.queued?.run === key || data.releases[key] || data.last?.run === key) return;
    const name = 'candidate-' + run.run_attempt;
    const list = await read('/actions/runs/' + key + '/artifacts?name=' + name + '&per_page=1');
    if (!list.artifacts.some(a => a.name === name && !a.expired)) continue;
    return enqueue(key);
  }
}

export async function queue(runId) {
  const c = await candidate(runId);
  if (!c) return null;
  return change('Queue qualified store builds', s => {
    const previous = s.releases[s.active];
    if (s.last?.build >= c.build || previous?.build >= c.build || s.releases[c.run]) return null;
    if (s.last?.version === c.version) {
      s.releases[c.run] = { ...c, status: 'superseded' };
      return null;
    }
    if (!s.queued || s.queued.build < c.build) s.queued = c;
    return c.run;
  });
}
export async function work(onlyRun) {
  const { data } = await readState(await github('state'));
  return planWork(data, onlyRun);
}

// The paid-launch check applies while enabling purchases and up to the
// first store submission. A later pricing incident must not hold back a
// crash fix or strand an approved release partway between the two stores.
export function planWork(data, onlyRun) {
  const c = currentWork(data);
  if (!c || (onlyRun !== undefined && c.run !== onlyRun)) return null;
  const launchPrices = c.purchases === true && data.last?.purchases !== true &&
    (!c.phase || c.phase === 'qualified' || c.retryAllowed === 'submit-apple');
  return { ...c, launchPrices };
}
export function currentWork(data) {
  const row = data.releases[data.active];
  if (data.queued && (!row || replaceable(row))) return data.queued;
  if (row && ['approved', 'authorized'].includes(row.status)) return row;
  return null;
}
