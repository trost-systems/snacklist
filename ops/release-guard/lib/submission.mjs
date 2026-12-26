// Submission has a distinct GitHub environment and never shares the
// protected release credential. The only executable checkout in that job
// is an immutable controller selected by the independently deployed guard.
import process from 'node:process';
import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { appId, change, github, installation, owner, repo, repoId, Refusal } from './github.mjs';
import { matchesRehearsal, rehearsalPath } from './review-gate.mjs';
import { requireProtection, environment } from './protection.mjs';
import { healthy } from './signals.mjs';
import { blocked, clearBlocked } from './attention.mjs';
import { heldByPlay } from './rollout.mjs';
import { observeStores } from './progress.mjs';
import { advance, liveMode, offer, planWork, verifyObservation } from './publication.mjs';

const path = '.github/workflows/production.yml';
const target = 'store-review';
const home = '/environments/' + target;
const duration = 15 * 60000;
const insist = (v, m) => { if (!v) throw new Refusal(409, m); };

export function controller() {
  const value = process.env.STORE_REVIEW_CONTROLLER;
  if (!value) return null;
  const [, sha, env, rule] = /^([a-f0-9]{40}):([1-9]\d{0,14}):([1-9]\d{0,14})$/.exec(value) || [];
  insist(sha && process.env.STORE_REVIEW_WATCH === 'enabled', 'Review automation needs its protected controller and monitor');
  return { sha, env: Number(env), rule: Number(rule) };
}

// Reserve the review lane for guard dispatches only. A workflow_run can
// queue a build. It never directly obtains automatic submission access.
export function reviewLane(s) {
  if (!liveMode() || !controller()) return null;
  const c = planWork(s);
  if (!c || c.rollout || c.pausedAt || c.retryRequired ||
      c.phase && !['qualified', 'submit-apple'].includes(c.phase) && c.retryAllowed !== 'submit-play') return null;
  return c;
}

// Once Apple has accepted the submission, no runner can establish
// Managed publishing on our behalf. Resume as soon as the check arrives.
export function waitingForHold(s, now) {
  const c = reviewLane(s);
  return Boolean(c?.holdNeededAt && c.phase === 'submit-apple' && !heldByPlay(c, now));
}

export function overdueHold(s, now) {
  return waitingForHold(s, now) && now - s.releases[s.active].holdNeededAt >= 10 * 60000;
}

export function alertMissingHold(s, now) {
  if (!overdueHold(s, now)) return;
  const row = s.releases[s.active];
  row.status = 'pending';
  row.firstSeen = now;
  row.attention = ['Verify Managed publishing is on and the Play batch is empty before resuming this review.'];
  for (const k of ['pushed', 'seen', 'fallback', 'reminded', 'lease']) delete row[k];
}

function source(who) {
  return who.event_name === 'repository_dispatch' && who.actor_id === '371076044' &&
    who.run_attempt === '1' && /^[1-9]\d{0,15}$/.test(who.run_id) && /^[a-f0-9]{40}$/.test(who.sha);
}

function subject(c) {
  return createHash('sha256').update(JSON.stringify([
    c.run, c.attempt, c.sha, c.version, c.build, c.purchases, c.ipa, c.aab, c.web,
    c.startup, c.artifact, c.archive, c.identity, c.phase, c.approvedAt, c.retryAllowed,
    c.notes, c.store, c.from, c.launchPrices,
  ])).digest('hex');
}

export function reserveSubmission(s, who, now) {
  const c = reviewLane(s);
  if (!c || !source(who) || waitingForHold(s, now)) return false;
  if (s.submission && BigInt(who.run_id) <= BigInt(s.submission.job)) return false;
  if (!healthy(s, c, now)) return false;
  s.submission = { job: who.run_id, head: who.sha, run: c.run, at: now, stage: 'reserved',
    subject: subject(c), controller: controller() };
  return true;
}

// A signed GitHub completion can ask for investigation or backoff only.
// In particular it must never replay a store write after a lost response.
export function failedSubmission(s, run, now) {
  const task = s.submission;
  if (!task || task.stage === 'failed' || task.job !== String(run.id) || task.head !== run.head_sha ||
      run.workflow_id !== 461050580 || run.event !== 'repository_dispatch' || run.actor?.id !== 371076044 ||
      run.head_repository?.id !== repoId || run.head_branch !== 'main' || run.run_attempt !== 1 ||
      !['failure', 'timed_out', 'cancelled', 'action_required'].includes(run.conclusion)) return false;
  task.stage = 'failed';
  delete task.evidence;
  blocked(s, task.run, task.job, now);
  return true;
}

// The deployment callback names a run and environment, not the waiting
// job. Prove the one recipient on both real and rehearsal deliveries.
function waitingJob(page, run) {
  const jobs = page?.jobs;
  if (!Array.isArray(jobs) || page.total_count !== jobs.length) return null;
  const waiting = jobs.filter(j => j.status === 'waiting');
  const [job] = waiting;
  return waiting.length === 1 && jobs.filter(j => j.name === job.name).length === 1 &&
    job.run_id === run.id && job.run_attempt === 1 && job.head_sha === run.head_sha &&
    job.conclusion === null ? job : null;
}

// A missed or refused protection webhook otherwise leaves GitHub waiting
// for days. Reject only our own expired reservation, never a release gate.
export async function expireSubmission(s, now, read, client = github, update = change) {
  const task = s.submission;
  if (!liveMode() || !task || !['prepared', 'admitted', 'expired'].includes(task.stage) ||
      !(now - task.at >= duration) || !/^[1-9]\d{0,15}$/.test(task.job)) return false;
  const pin = controller();
  if (!pin || task.controller.env !== pin.env || task.controller.rule !== pin.rule) return false;
  const root = '/actions/runs/' + task.job;
  const run = await read(root);
  // The run can still be in progress. Only its one waiting job is eligible.
  if (!['waiting', 'in_progress'].includes(run.status) || !expected(run, task.job, task.head)) return false;
  const page = await read(root + '/attempts/1/jobs?per_page=100');
  if (waitingJob(page, run)?.name !== 'submit-review') return false;
  const retired = await update('Expire a missed store-review admission', data => {
    const t = data.submission;
    if (t?.job !== task.job || t.head !== task.head || t.at !== task.at || t.stage !== task.stage ||
        t.controller.env !== pin.env || t.controller.rule !== pin.rule) return false;
    t.stage = 'expired';
    delete t.evidence;
    blocked(data, t.run, t.job, now);
    return true;
  });
  if (!retired) return false;
  const reply = await client('deployment');
  await reply(root + '/deployment_protection_rule', 'POST', {
    'environment_name': target, state: 'rejected', comment: 'Submission checks expired. Run fresh checks.',
  });
  return true;
}

function session(s, who, stage, now) {
  const c = reviewLane(s);
  const t = s.submission;
  insist(source(who) && c && t && t.stage === stage && t.job === who.run_id &&
    t.head === who.sha && t.subject === subject(c) && t.at <= now && now - t.at < duration &&
    t.controller.sha === controller().sha && t.controller.env === controller().env &&
    t.controller.rule === controller().rule && healthy(s, c, now), 'Review session expired or changed');
  return { c, t };
}

export function prepareReview(s, who, input, now) {
  const { c, t } = session(s, who, 'reserved', now);
  if (input.action === 'review-plan') return { candidate: c, previous: s.last || null };
  if (input.action === 'review-defer') {
    insist(['nightly', 'backend'].includes(input.kind), 'Unknown release prerequisite');
    t.stage = 'deferred';
    t.waitFor = input.kind;
    blocked(s, t.run, t.job, now);
    return { deferred: true };
  }
  insist(input.action === 'review-preflight' && c.run === input.run && input.quality === true &&
    input.evidence?.commits?.at(-1) === c.sha && JSON.stringify(input.evidence).length <= 100000,
    'Missing submission evidence');
  // The trusted controller will read both stores itself before offer().
  // A preflight cannot introduce a new candidate or issue any store grant.
  t.evidence = input.evidence;
  t.stage = 'prepared';
  return { prepared: true };
}

export async function requireReviewProtection(read, config) {
  const [ok, custom] = await Promise.all([
    environment(read, target, config.env), read(home + '/deployment_protection_rules'),
    requireProtection(read),
  ]);
  const rules = custom?.custom_deployment_protection_rules;
  insist(ok && custom?.total_count === 1 && Array.isArray(rules) && rules.length === 1 &&
    rules[0]?.enabled === true && rules[0].id === config.rule && rules[0].app?.id === appId,
    'Restore the store-review deployment rule');
}

function eventJob(payload, event = 'repository_dispatch') {
  const prefix = 'https://api.github.com/repos/' + repo + '/actions/runs/';
  const url = payload.deployment_callback_url;
  if (payload.action !== 'requested' || payload.event !== event ||
      payload.installation?.id !== installation ||
      payload.repository?.id !== repoId || payload.repository.full_name !== repo ||
      payload.environment !== target || !['main', 'refs/heads/main'].includes(payload.ref) ||
      payload.deployment?.environment !== target || typeof url !== 'string' || !url.startsWith(prefix)) return;
  return /^([1-9]\d{0,15})\/deployment_protection_rule$/.exec(url.slice(prefix.length))?.[1];
}

async function green(read, sha) {
  const result = await read('/actions/workflows/393139098/runs?event=push&branch=main&head_sha=' + sha + '&per_page=1');
  const ci = result.workflow_runs?.[0];
  insist(ci?.workflow_id === 393139098 && ci.head_repository?.id === repoId &&
    ci.head_sha === sha && ci.conclusion === 'success', 'Require successful main CI');
}

function expected(run, id, head) {
  return String(run.id) === id && run.run_attempt === 1 && run.event === 'repository_dispatch' &&
    run.actor?.id === 371076044 && run.triggering_actor?.id === run.actor.id &&
    run.repository?.id === repoId && run.head_repository?.id === repoId &&
    run.path === path && run.workflow_id === 461050580 && run.head_branch === 'main' &&
    run.head_sha === head && /^[a-f0-9]{40}$/.test(run.head_sha);
}

// Exercise the real protection callback before installing store credentials.
// Only the owner can request the inert workflow during a publication freeze.
// The signed event never selects the callback URL, job outcome or environment.
async function rehearse(payload, client, clock) {
  const now = clock();
  const { GUARD_MODE, STORE_REVIEW_CONTROLLER, STORE_REVIEW_WATCH, STORE_REVIEW_PROBE } = process.env;
  const id = eventJob(payload, 'workflow_dispatch');
  if (!id || GUARD_MODE !== 'gate' || STORE_REVIEW_CONTROLLER || STORE_REVIEW_WATCH ||
      process.env.GITHUB_ROLLOUT_CONTROLLER) return false;
  const [, sha, env, rule, start] = /^([a-f0-9]{40}):([1-9]\d{0,14}):([1-9]\d{0,14}):(\d{13})$/
    .exec(STORE_REVIEW_PROBE || '') || [];
  const inWindow = time => time >= Number(start) && time < Number(start) + 30 * 60000;
  if (!sha || !inWindow(now)) return false;
  insist(payload.sha === sha && payload.deployment.sha === sha, 'Stale rehearsal request');
  const read = await client('inspect');
  const root = '/actions/runs/' + id;
  const snapshot = () => Promise.all([read(root), read(root + '/attempts/1/jobs?per_page=100'), read('/commits/main')]);
  const [initial, workflow, file] = await Promise.all([
    snapshot(), read('/actions/workflows/review-gate.yml'), read('/contents/' + rehearsalPath + '?ref=' + sha),
    requireReviewProtection(read, { env: Number(env), rule: Number(rule) }), green(read, sha),
  ]);
  // The event may precede the waiting job in Actions. After the other reads,
  // refresh an early snapshot once. Never retry a decision or accept a queued job.
  let [run, page, main] = initial;
  const early = status => ['requested', 'queued', 'pending'].includes(status);
  const pending = page.total_count === 0 && page.jobs?.length === 0 ||
    page.total_count === 1 && page.jobs?.length === 1 && early(page.jobs[0]?.status);
  if (early(run.status) || pending && ['waiting', 'in_progress'].includes(run.status)) {
    [run, page, main] = await snapshot();
  }
  insist(main.sha === sha && workflow.path === rehearsalPath && workflow.state === 'active' &&
    Number.isSafeInteger(workflow.id) && workflow.id === run.workflow_id && run.path === rehearsalPath &&
    file.path === rehearsalPath && file.type === 'file' && file.encoding === 'base64' &&
    matchesRehearsal(Buffer.from(file.content, 'base64')), 'Rehearsal workflow changed');
  // A redelivery for a run left waiting before the window must stay blocked.
  const created = Date.parse(run.created_at);
  insist(created >= Number(start) && created <= now &&
    String(run.id) === id && run.run_attempt === 1 && run.event === 'workflow_dispatch' &&
    run.actor?.id === owner && run.triggering_actor?.id === owner && run.repository?.id === repoId &&
    run.head_repository?.id === repoId && run.head_branch === 'main' && run.head_sha === sha &&
    ['waiting', 'in_progress'].includes(run.status), 'Unexpected rehearsal run');
  const job = waitingJob(page, run);
  insist(page.total_count === 1 && ['probe-approve', 'probe-reject'].includes(job?.name), 'Unexpected rehearsal job');
  const reply = await client('deployment');
  insist(inWindow(clock()), 'Rehearsal window expired');
  await reply(root + '/deployment_protection_rule', 'POST', {
    'environment_name': target, state: job.name === 'probe-approve' ? 'approved' : 'rejected',
    comment: 'Empty store-review environment test. No store or release operation.',
  });
  return true;
}

// Called only after validating the GitHub App webhook signature. Never
// follow a URL from the event or accept a run identity on its authority.
export async function reviewDeployment(payload, client = github, update = change, clock = Date.now) {
  if (payload.event === 'workflow_dispatch') return rehearse(payload, client, clock);
  const id = eventJob(payload);
  if (!id || !liveMode()) return false;
  const pin = controller();
  if (!pin) return false;
  const read = await client('inspect');
  const root = '/actions/runs/' + id;
  const run = await read(root);
  const active = ['waiting', 'in_progress'];
  const early = ['requested', 'queued', 'pending'];
  insist(expected(run, id, payload.sha) && run.head_sha === payload.deployment.sha &&
    (active.includes(run.status) || early.includes(run.status)), 'Unexpected deployment run');
  const file = sha => read('/contents/' + path + '?ref=' + sha);
  const attempt = root + '/attempts/1/jobs?per_page=100';
  const [main, workflow, trusted, initial, ancestry] = await Promise.all([
    read('/commits/main'), file(run.head_sha), file(pin.sha),
    read(attempt), read('/compare/' + pin.sha + '...' + run.head_sha + '?per_page=1'),
    requireReviewProtection(read, pin), green(read, run.head_sha),
  ]);
  insist(['ahead', 'identical'].includes(ancestry.status) && main.sha === run.head_sha &&
    workflow.type === 'file' && trusted.type === 'file' &&
    workflow.path === path && trusted.path === path && /^[a-f0-9]{40}$/.test(workflow.sha) &&
    workflow.sha === trusted.sha, 'Review workflow differs from the trusted controller');
  // The signed request can arrive before Actions lists the waiting job
  // or its finished dependencies. Refresh reads once, never a decision.
  const checks = ['health', 'review-quality'];
  insist(Array.isArray(initial?.jobs), 'Missing review jobs');
  const pending = [...checks, 'submit-review'].some(name => {
    const job = initial.jobs.find(j => j.name === name);
    return !job || early.includes(job.status) || checks.includes(name) && job.status === 'in_progress';
  });
  let jobs = initial;
  if (early.includes(run.status) || pending) {
    const [fresh, tip, page] = await Promise.all([read(root), read('/commits/main'), read(attempt)]);
    insist(expected(fresh, id, run.head_sha) && active.includes(fresh.status) && tip.sha === main.sha,
      'Review run or main changed');
    jobs = page;
  }
  insist(waitingJob(jobs, run)?.name === 'submit-review', 'Unexpected review recipient');
  for (const name of checks) {
    const matches = jobs.jobs.filter(j => j.name === name);
    insist(matches.length === 1 && matches[0].head_sha === main.sha && matches[0].run_id === run.id &&
      matches[0].run_attempt === 1 && matches[0].conclusion === 'success', 'Missing successful review preflight');
  }
  const who = { 'actor_id': String(run.actor.id), 'event_name': run.event, 'run_id': id, 'run_attempt': '1', sha: main.sha };
  const expires = await update('Admit a single verified store review job', s => {
    const { t } = session(s, who, 'prepared', clock());
    t.stage = 'admitted';
    return t.at + duration;
  });
  const reply = await client('deployment');
  insist(clock() < expires, 'Review session expired');
  await reply(root + '/deployment_protection_rule', 'POST', {
    'environment_name': target, state: 'approved', comment: 'One verified submission job. Public rollout remains separately protected.',
  });
  return true;
}

export function openSubmission(s, who, now) {
  const { t, c } = session(s, who, 'admitted', now);
  t.stage = 'opened';
  return { controller: t.controller.sha, candidate: c };
}

export function submitOnly(s, who, input, now) {
  const { t, c } = session(s, who, 'opened', now);
  insist(input.run === c.run && input.action === 'submit', 'Wrong review candidate');
  const { apple, play } = input.snapshot || {};
  const report = { snapshot: input.snapshot, apple: apple?.state, play: play?.state, quality: true, evidence: t.evidence };
  if (!c.phase || c.phase === 'qualified') {
    insist(apple?.state === 'draft' && play?.state === 'absent', 'Unexpected submission outside Release Guard');
  }
  verifyObservation(s, c, report, !c.phase);
  const row = offer(s, c, t.evidence, now);
  insist(row.run === c.run, 'Another release is active');
  clearBlocked(s, c.run);
  if (s.queued?.run === c.run) delete s.queued;
  t.stage = 'used';
  delete t.evidence;
  if (row.status === 'pending') return { step: 'wait' };
  if (row.phase === 'submit-apple' && ['review', 'ready'].includes(report.apple) &&
      report.play === 'absent' && !heldByPlay(row, now)) {
    observeStores(row, report, now);
    row.holdNeededAt ||= now;
    return { step: 'wait' };
  }
  delete row.holdNeededAt;
  const result = advance(s, { ...report, identity: row.identity, notes: row.notes }, now, true);
  insist(['submit-apple', 'submit-play', 'wait', 'blocked'].includes(result.step),
    'A submission cannot release a build');
  if (result.step === 'submit-play') insist(heldByPlay(row, now), 'Verify Managed publishing');
  if (!result.identity) return { step: result.step === 'blocked' ? 'wait' : result.step };
  return { step: result.step, identity: row.identity, store: row.store };
}
