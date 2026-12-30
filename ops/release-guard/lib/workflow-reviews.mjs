// GitHub owns these decisions. The guard can only read the pending jobs
// and link Peter to a run. No deployment write permission is needed.
import { createHash } from 'node:crypto';
import process from 'node:process';
import { owner, repoId } from './github.mjs';
import { sha, validNumber } from './policy.mjs';
import { environment as protectedEnvironment } from './protection.mjs';
import { rolloutAllowed, scope } from './rollout.mjs';
import { appleFirstAllowed } from './approval.mjs';
import { listingFor } from './listing.mjs';

const release = 393725273;
const production = 461050580;
const environment = 25284647694;
const guard = 371076044;
const reviewWindow = 20 * 60000;
const runId = id => typeof id === 'string' && /^[1-9]\d{0,15}$/.test(id) && validNumber(Number(id));
const version = /^(?:0|[1-9]\d{0,8})\.(?:0|[1-9]\d{0,8})\.(?:0|[1-9]\d{0,8})$/;
const held = row => row.phase === 'submit-play' && !row.pausedAt &&
  row.observed?.apple === 'ready' && row.observed.play === 'managed' &&
  validNumber(row.build) && row.build <= 2100000000 && typeof row.sha === 'string' && sha(row.sha);
const stages = new Map([
  ['plan', 'plan'], ['ios', 'build'], ['android-build', 'build'], ['web', 'build'], ['android', 'upload'],
]);

function trusted(run) {
  if (run.repository?.id !== repoId || run.head_repository?.id !== repoId || run.head_branch !== 'main' ||
      typeof run.head_sha !== 'string' || !sha(run.head_sha) || !validNumber(run.id) ||
      !validNumber(run.run_number) || !validNumber(run.run_attempt) ||
      !validNumber(run.actor?.id) || !validNumber(run.triggering_actor?.id)) return false;
  const internal = run.workflow_id === release && run.path === '.github/workflows/release.yml';
  const publicRun = run.workflow_id === production && run.path === '.github/workflows/production.yml';
  return (internal || publicRun) && (run.event === 'workflow_run' ||
    internal && run.event === 'schedule' ||
    publicRun && run.event === 'repository_dispatch' && run.actor.id === guard ||
    run.event === 'workflow_dispatch' && run.actor.id === owner && run.triggering_actor.id === owner);
}

async function review(read, run, preventSelf) {
  const root = '/actions/runs/' + run.id;
  const waits = await read(root + '/pending_deployments');
  // current_user_can_approve refers to our GitHub App. Match Peter's
  // reviewer ID and the actual environment policy instead.
  if (!waits.some(w => w.environment?.id === environment && w.environment.name === 'release' &&
    w.reviewers.some(r => r.type === 'User' && r.reviewer?.id === owner))) return;
  const page = await read(root + '/attempts/' + run.run_attempt + '/jobs?per_page=100');
  if (page.jobs.length !== page.total_count) throw new Error('Incomplete review inventory');
  const jobs = page.jobs.filter(j => j.run_id === run.id && j.head_sha === run.head_sha && j.run_attempt === run.run_attempt);
  const pending = jobs.filter(j => j.status === 'waiting');
  if (!pending.length) return;
  if (run.workflow_id === production && pending[0].name !== 'reconcile') {
    // This is private evidence for a release card, never a standalone
    // workflow alert. The current binding must also match before use.
    const label = pending[0].name;
    if (run.event !== 'repository_dispatch' || run.triggering_actor.id !== guard || run.run_attempt !== 1 ||
        waits.length !== 1 || waits[0].reviewers.length !== 1 || jobs.length !== page.total_count ||
        pending.length !== 1 || typeof label !== 'string' ||
        !/^Publish Snacklist \d{1,9}\.\d{1,9}\.\d{1,9}\+[1-9]\d{0,9} \([a-f0-9]{12}\)$/.test(label) ||
        jobs.filter(j => j.name === label).length !== 1 ||
        !await protectedEnvironment(read, 'release', environment) ||
        (await read('/git/ref/heads/main')).object?.sha !== run.head_sha) return;
    return { stage: 'rollout', job: run.id, head: run.head_sha, label };
  }
  const phases = new Set(pending.map(j => run.workflow_id === production ?
    j.name === 'reconcile' && 'production' : stages.get(j.name)));
  let [stage] = phases;
  let head = run.head_sha;
  let scope;
  // Wait for the full review group. The selected green revision can be
  // older than the workflow revision. Legacy runs still prompt by stage.
  if (run.workflow_id === release && jobs.some(j => j.name === 'select')) {
    const targets = jobs.filter(j => j.name.startsWith('Internal ') && j.conclusion === 'success');
    if (targets.length !== 1) return;
    const match = /^Internal ([a-f0-9]{40}) (both|ios|android) (true|false)$/.exec(targets[0].name);
    if (!match) return;
    const [, revision, platform, upload] = match;
    const expected = platform === 'both' ? [...stages.keys()] :
      platform === 'ios' ? ['plan', 'ios'] : ['plan', 'android-build', 'android'];
    // A queued job may still be joining the review. If the owner opened
    // GitHub directly, account for jobs that have already started.
    const accounted = jobs.filter(j => ['waiting', 'in_progress', 'completed'].includes(j.status));
    if (pending.some(j => !expected.includes(j.name)) ||
        !expected.every(name => accounted.some(j => j.name === name))) return;
    stage = 'candidate';
    head = revision;
    scope = upload === 'true' ? platform : 'validation';
  } else if (!stage || phases.size !== 1) return;
  const blocked = preventSelf && (run.actor.id === owner || run.triggering_actor.id === owner);
  // The parallel builds are one decision. A new stage or attempt must
  // notify again, even if the run never left Waiting between two probes.
  const key = [run.id, run.run_attempt, run.head_sha, head, scope, stage, blocked];
  return { kind: 'workflow', job: run.id, sequence: run.run_number, head, stage, blocked, ...(scope && { scope }),
    identity: createHash('sha256').update(JSON.stringify(key)).digest('hex') };
}

export async function pendingReviews(read) {
  // One platform can be waiting while another is still building. Don't
  // let a partial or unavailable inventory dismiss existing reminders.
  const pages = await Promise.all(['waiting', 'in_progress'].map(async status => {
    const page = await read('/actions/runs?branch=main&status=' + status + '&per_page=100');
    if (!Array.isArray(page.workflow_runs) || page.workflow_runs.length !== page.total_count) {
      throw new Error('Incomplete workflow inventory');
    }
    return page.workflow_runs.filter(r => r.status === status && trusted(r));
  }));
  const runs = new Map(pages.flat().map(r => [r.id, r]));
  if (!runs.size) return [];
  if (runs.size > 6) throw new Error('Unexpected release backlog');
  const env = await read('/environments/release');
  const rule = env.protection_rules.find(r => r.type === 'required_reviewers');
  if (env.id !== environment || env.name !== 'release' || typeof rule?.prevent_self_review !== 'boolean') {
    throw new Error('Unknown release review policy');
  }
  const rows = await Promise.all([...runs.values()].map(run => review(read, run, rule.prevent_self_review)));
  return rows.filter(Boolean);
}

function binding(state, now) {
  const row = state.releases[state.active];
  const review = row?.ownerReview;
  if (!review || row.run !== state.active || !runId(row.run) || row.status !== 'pending' ||
      row.rolloutRequest?.github !== true || row.rollout || row.resume || !held(row) ||
      state.incidents.protection?.status === 'pending' || !runId(review.job) ||
      typeof review.head !== 'string' || !sha(review.head) || !sha(review.controller) ||
      process.env.GUARD_MODE !== 'ship' || process.env.STORE_REVIEW_WATCH !== 'enabled' ||
      review.controller !== process.env.GITHUB_ROLLOUT_CONTROLLER || review.controller !== row.rolloutRequest.controller ||
      review.scope !== row.rolloutRequest.scope || review.scope !== scope(row) ||
      !/^[\w-]{32}$/.test(review.challenge) || review.challenge !== row.rolloutRequest.challenge ||
      row.observed.at !== row.rolloutRequest.at ||
      !validNumber(row.rolloutRequest.at) || !validNumber(review.at) || review.at < row.rolloutRequest.at ||
      now < review.at || now - review.at >= reviewWindow ||
      typeof row.version !== 'string' || !version.test(row.version) ||
      review.label !== 'Publish Snacklist ' + row.version + '+' + row.build + ' (' + row.sha.slice(0, 12) + ')') return;
  return review;
}

export function rolloutReview(state, entries, now) {
  const review = binding(state, now);
  if (!review || !entries) return;
  const matches = entries.filter(r => r.job === Number(review.job));
  const [job] = matches;
  if (matches.length !== 1 || job.stage !== 'rollout' || job.head !== review.head || job.label !== review.label) return;
  const row = state.releases[state.active];
  return { job: review.job, build: row.build, source: row.sha.slice(0, 12), expires: review.at + reviewWindow };
}

// A stale incident cannot supply the link. Inspect just the one bound
// run on a full owner inbox read, including its current environment.
export async function currentReview(state, inspect, clock = Date.now) {
  const bound = binding(state, clock());
  if (!bound) return;
  const read = await inspect();
  const run = await read('/actions/runs/' + bound.job);
  if (!trusted(run) || run.id !== Number(bound.job) || run.head_sha !== bound.head ||
      !['waiting', 'in_progress'].includes(run.status) || run.workflow_id !== production) return;
  const entry = await review(read, run, true);
  return entry && rolloutReview(state, [entry], clock());
}

export function pendingPlay(state, now) {
  const row = state.releases[state.active];
  if (!row || row.run !== state.active || !held(row) || row.status !== 'approved' ||
      row.appleFirst || row.playReportedAt || row.retryRequired || row.retryAllowed ||
      state.incidents?.protection?.status === 'pending' || process.env.GUARD_MODE !== 'ship' ||
      process.env.STORE_REVIEW_WATCH !== 'enabled' || process.env.APPLE_FIRST_CONTROLLER ||
      !rolloutAllowed(row)) return;
  // An inbox decision has no GitHub job ID. Never recover a partial or
  // expired GitHub binding as an inbox decision. A store read can only
  // identify the held pair, not the contents of Google's publishing batch.
  if (!githubOnly(row)) {
    if (!process.env.GITHUB_ROLLOUT_CONTROLLER && row.rollout.afterPlay === undefined &&
        row.playBatchPendingAt === undefined && row.recoveryReview === undefined &&
        row.rollout.controller === undefined && row.rollout.reservedAt === undefined &&
        row.approvedBy === owner && validNumber(row.rollout.at) && validNumber(row.approvedAt) &&
        row.rollout.at <= row.approvedAt && row.approvedAt <= now &&
        validNumber(row.observed.at) && row.observed.at <= now &&
        now - row.observed.at < 8 * 60000) return row;
    return;
  }
  if (runId(row.rollout.github) && sha(row.rollout.controller) &&
      row.rollout.controller === process.env.GITHUB_ROLLOUT_CONTROLLER &&
      validNumber(row.rollout.reservedAt) && now - row.rollout.reservedAt < reviewWindow &&
      validNumber(row.playBatchPendingAt) && row.rollout.reservedAt <= row.playBatchPendingAt &&
      row.playBatchPendingAt === row.rollout.at && row.playBatchPendingAt <= now) return row;
}

// Partial or stale bindings must not fall through to a legacy approval.
export const githubOnly = row => row?.rolloutRequest?.github === true ||
  row?.ownerReview !== undefined || row?.rollout?.github !== undefined;

export function visibleReview(state, entry, now = Date.now()) {
  const active = state.releases?.[state.active];
  // An automatic checkout refresh needs no decision. Keep its failure in
  // history and alert if the replacement stalls or fails, or authority changes.
  const task = state.submission;
  if (entry.kind === 'failure' && !entry.check && runId(entry.job) && entry.checkoutRetry === entry.job &&
      entry.run === active?.run && active?.appleFirst && appleFirstAllowed(active) && task?.run === entry.run &&
      (task.job === entry.job || ['reserved', 'prepared', 'admitted', 'opened'].includes(task.stage)) &&
      validNumber(entry.firstSeen) && entry.firstSeen <= now && now - entry.firstSeen < 5 * 60000) return false;
  // Keep the queued failure in history, but an upload waiting behind
  // a listing decision has no check to retry until the owner declines it.
  if (entry.kind === 'failure' && !entry.check && entry.run && entry.run === state.queued?.run &&
      active && active.run !== entry.run && listingFor(active)) return false;
  if (entry.stage === 'production' && active?.rollout?.github && active.status === 'approved') {
    const check = active.recoveryReview;
    return Boolean(check && !check.consumed && check.controller === process.env.GITHUB_ROLLOUT_CONTROLLER &&
      check.scope === active.rollout.scope && check.approvedAt === active.approvedAt &&
      check.job === String(entry.job) && check.head === entry.head);
  }
  return entry.stage !== 'rollout' && !(entry.stage === 'production' && githubOnly(active));
}

export function syncReviews(state, reviews, now) {
  const entries = reviews.filter(r => visibleReview(state, r, now));
  const pending = new Set(entries.map(row => row.job));
  for (const row of Object.values(state.incidents)) {
    if (row.kind === 'workflow' && row.status === 'pending' && !pending.has(row.job)) row.status = 'resolved';
  }
  for (const item of entries) {
    const key = 'workflow-' + item.job;
    const previous = state.incidents[key];
    if (previous?.identity === item.identity) previous.status = 'pending';
    else state.incidents[key] = { ...item, status: 'pending', firstSeen: now };
  }
}

// Keep the failed job in the private history. An obsolete candidate has
// no next check. A current or paused store submission still needs attention.
export function retireFailures(state) {
  // A protected record recheck can complete without another offer. Retire
  // its obsolete preflight alert even when the next queue is empty.
  const last = state.last;
  const record = last && state.releases[last.run];
  const failure = last && state.incidents['blocked-' + last.run];
  if (record?.status === 'complete' && record.phase === 'complete' && record.run === last.run &&
      record.build === last.build && record.sha === last.sha && failure?.kind === 'failure' &&
      failure.status === 'pending' && failure.run === last.run && failure.build === last.build) {
    failure.status = 'resolved';
  }
  const current = [state.queued, state.releases[state.active]].filter(Boolean);
  const latest = current.sort((a, b) => b.build - a.build)[0];
  if (!latest) return;
  for (const [key, row] of Object.entries(state.incidents)) {
    if (row.kind !== 'failure' || row.status !== 'pending' || key !== 'blocked-' + row.run ||
        !Number.isSafeInteger(row.build) || !(latest.build > row.build) || current.some(c => c.run === row.run)) continue;
    row.status = 'superseded';
    row.supersededBy = latest.run;
  }
}
