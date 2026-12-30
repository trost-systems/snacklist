// Submission has a distinct GitHub environment and never shares the
// protected release credential. The only executable checkout in that job
// is an immutable controller selected by the independently deployed guard.
import process from 'node:process';
import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { appId, change, github, installation, owner, repo, repoId, Refusal } from './github.mjs';
import { matchesRehearsal, rehearsalPath, rolloutPath } from './review-gate.mjs';
import { requireProtection, environment } from './protection.mjs';
import { healthy } from './signals.mjs';
import { blocked, clearBlocked, retryCheckout } from './attention.mjs';
import { heldByPlay, requestPlayCheck, rolloutAllowed } from './rollout.mjs';
import { advance, candidate, liveMode, offer, planWork, verifyObservation } from './publication.mjs';
import { appleFirstAllowed, appleFirstController, deliveryDue, matchesPolicy, pauseAppleFirst } from './approval.mjs';
import { observeStores } from './progress.mjs';
import { verifyListing } from './listing.mjs';

const path = '.github/workflows/production.yml';
const target = 'store-review';
const delivery = 'approved-rollout';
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
  if (c?.appleFirst) {
    return appleFirstAllowed(c) && (c.phase === 'qualified' || deliveryDue(c)) ? c : null;
  }
  if (c?.phase && !matchesPolicy(c)) return null;
  if (!c || c.rollout || c.pausedAt || c.retryRequired ||
      c.phase && !['qualified', 'submit-apple'].includes(c.phase) && c.retryAllowed !== 'submit-play') return null;
  return c;
}

// Older deployments could leave a live reservation waiting after Apple.
// Turn that into the same actionable inbox decision as new candidates.
export function waitingForHold(s, now) {
  const c = reviewLane(s);
  return Boolean(c?.holdNeededAt && !c.appleFirst && c.phase === 'submit-apple' && !heldByPlay(c, now));
}

export function alertMissingHold(s, now) {
  if (waitingForHold(s, now)) requestPlayCheck(s.releases[s.active], now);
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
    ...(c.listing ? [c.listing] : []),
    ...(c.appleFirst ? [c.appleFirst, c.attemptedAt, c.appleReadyAt, c.playReportedAt, c.appleReportedAt] : []),
  ])).digest('hex');
}

export function reserveSubmission(s, who, now) {
  const c = reviewLane(s);
  if (!c || !source(who) || waitingForHold(s, now)) return false;
  if (s.submission && BigInt(who.run_id) <= BigInt(s.submission.job)) return false;
  if (!healthy(s, c, now)) return false;
  const publish = deliveryDue(c);
  s.submission = { job: who.run_id, head: who.sha, run: c.run, at: now, stage: 'reserved',
    subject: subject(c), controller: publish ? appleFirstController() : controller(),
    ...(publish && { delivery: true }) };
  return true;
}

// Only an unopened preflight for the very same owner-approved scope can
// take the early retry. Every new job needs its own protected admission.
function unopened(s, task) {
  if (!['reserved', 'prepared'].includes(task.stage) || s.active !== task.run) return false;
  const row = planWork(s, task.run);
  if (!row?.appleFirst || !appleFirstAllowed(row) || task.subject !== subject(row) ||
      Boolean(task.delivery) !== deliveryDue(row)) return false;
  const pin = task.delivery ? appleFirstController() : controller();
  return pin && pin.sha === task.controller?.sha && pin.env === task.controller.env && pin.rule === task.controller.rule;
}

function retryPreflight(s, task, run, main) {
  if (s.incidents['blocked-' + task.run]?.job !== task.job ||
      !unopened(s, task) || !expected(run, task.job, task.head)) return;
  retryCheckout(s, task.run, { sha: run.head_sha, 'event_name': run.event, 'actor_id': String(run.actor.id),
    'run_id': String(run.id), 'run_attempt': String(run.run_attempt) }, main);
}

// A signed GitHub completion can ask for investigation or backoff only.
// In particular it must never replay a store write after a lost response.
export function failedSubmission(s, run, now, main) {
  const task = s.submission;
  if (!task || task.stage === 'failed' || task.job !== String(run.id) || task.head !== run.head_sha ||
      run.workflow_id !== 461050580 || run.event !== 'repository_dispatch' || run.actor?.id !== 371076044 ||
      run.head_repository?.id !== repoId || run.head_branch !== 'main' || run.run_attempt !== 1 ||
      !['failure', 'timed_out', 'cancelled', 'action_required'].includes(run.conclusion)) return false;
  blocked(s, task.run, task.job, now);
  if (main && run.conclusion === 'failure') retryPreflight(s, task, run, main);
  task.stage = 'failed';
  delete task.evidence;
  delete task.files;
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
// for days. Reject only our own expired or superseded reservation, never
// the owner-reviewed release environment or a job that has started.
export async function expireSubmission(s, now, read, client = github, update = change) {
  const task = s.submission;
  if (!liveMode() || !task || !['prepared', 'admitted', 'expired'].includes(task.stage) ||
      !Number.isSafeInteger(task.at) || task.at <= 0 || !(now >= task.at) || !/^[1-9]\d{0,15}$/.test(task.job)) return false;
  const main = unopened(s, task) ? (await read('/commits/main')).sha : undefined;
  const moved = /^(?!0{40}$)[a-f0-9]{40}$/.test(main || '') && main !== task.head;
  if (!moved && now - task.at < duration) return false;
  const pin = task.delivery ? appleFirstController() : controller();
  if (!pin || task.controller.env !== pin.env || task.controller.rule !== pin.rule) return false;
  const root = '/actions/runs/' + task.job;
  const run = await read(root);
  // The run can still be in progress. Only its one waiting job is eligible.
  if (!['waiting', 'in_progress'].includes(run.status) || !expected(run, task.job, task.head)) return false;
  const page = await read(root + '/attempts/1/jobs?per_page=100');
  if (waitingJob(page, run)?.name !== (task.delivery ? delivery : 'submit-review')) return false;
  const retired = await update('Expire a missed store-review admission', data => {
    const t = data.submission;
    if (t?.job !== task.job || t.run !== task.run || t.head !== task.head || t.at !== task.at || t.stage !== task.stage ||
        t.subject !== task.subject || t.delivery !== task.delivery || t.controller.sha !== task.controller.sha ||
        t.controller.env !== pin.env || t.controller.rule !== pin.rule) return false;
    if (moved && !unopened(data, t)) return false;
    blocked(data, t.run, t.job, now);
    if (moved) retryPreflight(data, t, run, main);
    t.stage = 'expired';
    delete t.evidence;
    delete t.files;
    return true;
  });
  if (!retired) return false;
  const reply = await client('deployment');
  await reply(root + '/deployment_protection_rule', 'POST', {
    'environment_name': task.delivery ? delivery : target, state: 'rejected',
    comment: moved ? 'Main advanced. Guard will repeat the checks.' : 'Submission checks expired. Run fresh checks.',
  });
  return true;
}

function session(s, who, stage, now) {
  const c = reviewLane(s);
  const t = s.submission;
  const pin = t?.delivery ? appleFirstController() : controller();
  insist(source(who) && c && t && t.stage === stage && t.job === who.run_id &&
    t.head === who.sha && t.subject === subject(c) && t.at <= now && now - t.at < duration &&
    pin && Boolean(t.delivery) === deliveryDue(c) && t.controller.sha === pin.sha &&
    t.controller.env === pin.env && t.controller.rule === pin.rule && healthy(s, c, now),
  'Review session expired or changed');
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
  if (t.delivery) {
    insist(input.evidence.notes === c.notes && input.evidence.from === c.from &&
      JSON.stringify(input.evidence.store) === JSON.stringify(c.store), 'Approved release evidence changed');
    if (['release-apple', 'web', 'record'].includes(c.phase)) {
      insist(input.files && !Array.isArray(input.files) && typeof input.files === 'object' &&
        JSON.stringify(input.files).length < 250000, 'Missing release record');
      t.files = input.files;
    }
  }
  t.evidence = input.evidence;
  t.stage = 'prepared';
  return { prepared: true };
}

export async function requireReviewProtection(read, config) {
  await requireRule(read, target, config);
  if (process.env.APPLE_FIRST_CONTROLLER) {
    const pin = appleFirstController();
    const standalone = await read('/actions/workflows/play-listing.yml');
    insist(standalone?.path === '.github/workflows/play-listing.yml' && standalone.state === 'disabled_manually',
      'Disable separate Play listing uploads before Apple-first publishing');
    await requireRule(read, delivery, pin);
  }
}

async function requireRule(read, name, config) {
  const [ok, custom] = await Promise.all([
    environment(read, name, config.env), read('/environments/' + name + '/deployment_protection_rules'),
    name === target && requireProtection(read),
  ]);
  const rules = custom?.custom_deployment_protection_rules;
  insist(ok && custom?.total_count === 1 && Array.isArray(rules) && rules.length === 1 &&
    rules[0]?.enabled === true && rules[0].id === config.rule && rules[0].app?.id === appId,
    'Restore the ' + name + ' deployment rule');
}

function eventJob(payload, event = 'repository_dispatch', name = target) {
  const prefix = 'https://api.github.com/repos/' + repo + '/actions/runs/';
  const url = payload.deployment_callback_url;
  if (payload.action !== 'requested' || payload.event !== event ||
      payload.installation?.id !== installation ||
      payload.repository?.id !== repoId || payload.repository.full_name !== repo ||
      payload.environment !== name || !['main', 'refs/heads/main'].includes(payload.ref) ||
      payload.deployment?.environment !== name || typeof url !== 'string' || !url.startsWith(prefix)) return;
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
  const publish = payload.environment === delivery;
  const name = publish ? delivery : target;
  const filePath = publish ? rolloutPath : rehearsalPath;
  const id = eventJob(payload, 'workflow_dispatch', name);
  if (!id || GUARD_MODE !== 'gate' || process.env.APPLE_FIRST_CONTROLLER ||
      process.env.GITHUB_ROLLOUT_CONTROLLER || (publish ? STORE_REVIEW_PROBE :
        STORE_REVIEW_CONTROLLER || STORE_REVIEW_WATCH || process.env.APPLE_FIRST_PROBE)) return false;
  const [, sha, env, rule, start] = /^([a-f0-9]{40}):([1-9]\d{0,14}):([1-9]\d{0,14}):(\d{13})$/
    .exec((publish ? process.env.APPLE_FIRST_PROBE : STORE_REVIEW_PROBE) || '') || [];
  const inWindow = time => time >= Number(start) && time < Number(start) + 30 * 60000;
  if (!sha || !inWindow(now)) return false;
  insist(payload.sha === sha && payload.deployment.sha === sha, 'Stale rehearsal request');
  const read = await client('inspect');
  const root = '/actions/runs/' + id;
  const snapshot = () => Promise.all([read(root), read(root + '/attempts/1/jobs?per_page=100'), read('/commits/main')]);
  const [initial, workflow, file] = await Promise.all([
    snapshot(), read('/actions/workflows/' + filePath.split('/').at(-1)), read('/contents/' + filePath + '?ref=' + sha),
    requireRule(read, name, { env: Number(env), rule: Number(rule) }), green(read, sha),
    publish && requireProtection(read),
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
  insist(main.sha === sha && workflow.path === filePath && workflow.state === 'active' &&
    Number.isSafeInteger(workflow.id) && workflow.id === run.workflow_id && run.path === filePath &&
    file.path === filePath && file.type === 'file' && file.encoding === 'base64' &&
    matchesRehearsal(Buffer.from(file.content, 'base64'), filePath), 'Rehearsal workflow changed');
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
    'environment_name': name, state: job.name === 'probe-approve' ? 'approved' : 'rejected',
    comment: 'Empty ' + name + ' environment test. No store or release operation.',
  });
  return true;
}

// The early check avoids dispatching work that cannot be admitted. The
// signed callback repeats it against the immutable run head before access.
export async function reviewWorkflowMatches(read, ref, pin) {
  const file = sha => read('/contents/' + path + '?ref=' + sha);
  const [workflow, trusted] = await Promise.all([file(ref), file(pin.sha)]);
  return workflow?.type === 'file' && trusted?.type === 'file' &&
    workflow.path === path && trusted.path === path && /^[a-f0-9]{40}$/.test(workflow.sha) &&
    workflow.sha === trusted.sha;
}

// Called only after validating the GitHub App webhook signature. Never
// follow a URL from the event or accept a run identity on its authority.
export async function reviewDeployment(payload, client = github, update = change, clock = Date.now) {
  if (payload.event === 'workflow_dispatch') return rehearse(payload, client, clock);
  const publish = payload.environment === delivery;
  const name = publish ? delivery : target;
  const id = eventJob(payload, 'repository_dispatch', name);
  if (!id || !liveMode()) return false;
  if (publish && !appleFirstController()) return false;
  const pin = controller();
  if (!pin) return false;
  const read = await client('inspect');
  const root = '/actions/runs/' + id;
  const run = await read(root);
  const active = ['waiting', 'in_progress'];
  const early = ['requested', 'queued', 'pending'];
  insist(expected(run, id, payload.sha) && run.head_sha === payload.deployment.sha &&
    (active.includes(run.status) || early.includes(run.status)), 'Unexpected deployment run');
  const attempt = root + '/attempts/1/jobs?per_page=100';
  const [main, matches, initial, ancestry] = await Promise.all([
    read('/commits/main'), reviewWorkflowMatches(read, run.head_sha, pin),
    read(attempt), read('/compare/' + pin.sha + '...' + run.head_sha + '?per_page=1'),
    requireReviewProtection(read, pin), green(read, run.head_sha),
  ]);
  insist(['ahead', 'identical'].includes(ancestry.status) && main.sha === run.head_sha && matches,
    'Review workflow differs from the trusted controller');
  // The signed request can arrive before Actions lists the waiting job
  // or its finished dependencies. Refresh reads once, never a decision.
  const checks = ['health', 'review-quality'];
  insist(Array.isArray(initial?.jobs), 'Missing review jobs');
  const recipient = publish ? delivery : 'submit-review';
  const pending = [...checks, recipient].some(name => {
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
  insist(waitingJob(jobs, run)?.name === recipient, 'Unexpected review recipient');
  for (const name of checks) {
    const matches = jobs.jobs.filter(j => j.name === name);
    insist(matches.length === 1 && matches[0].head_sha === main.sha && matches[0].run_id === run.id &&
      matches[0].run_attempt === 1 && matches[0].conclusion === 'success', 'Missing successful review preflight');
  }
  const who = { 'actor_id': String(run.actor.id), 'event_name': run.event, 'run_id': id, 'run_attempt': '1', sha: main.sha };
  const expires = await update('Admit a single verified store review job', s => {
    const { t } = session(s, who, 'prepared', clock());
    insist(Boolean(t.delivery) === publish, 'Different protected environment');
    t.stage = 'admitted';
    return t.at + duration;
  });
  const reply = await client('deployment');
  insist(clock() < expires, 'Review session expired');
  await reply(root + '/deployment_protection_rule', 'POST', {
    'environment_name': name, state: 'approved', comment: publish ?
      'One job for the exact release pre-approved by the owner.' :
      'One verified submission job. Public rollout remains separately protected.',
  });
  return true;
}

export function openSubmission(s, who, now, publish = false) {
  const { t, c } = session(s, who, 'admitted', now);
  insist(Boolean(t.delivery) === publish, 'Different protected environment');
  t.stage = 'opened';
  return { controller: t.controller.sha, candidate: c };
}

// Google's edit lists current bundles. A newer internal upload can displace
// the approved one before Apple review finishes. Only the authenticated
// controller gets this extra evidence, never an input from the dispatch.
export async function openController(who, read, publish = false) {
  const { opened, newer } = await change(publish ? 'Open the pinned automatic publisher' :
    'Open the pinned store review controller', s => ({
    opened: openSubmission(s, who, Date.now(), publish), newer: s.queued,
  }));
  return withPlayUpload(opened, newer, run => candidate(run, read));
}

export async function withPlayUpload(opened, newer, load) {
  const c = opened.candidate;
  insist(!Object.hasOwn(c, 'playUpload'), 'Unexpected stored upload proof');
  const resuming = c.phase === 'submit-play' && c.retryAllowed === 'submit-play';
  if (!newer || !Number.isSafeInteger(newer.build) || newer.build <= c.build ||
      c.status !== 'approved' || c.approvedBy !== owner || !Number.isSafeInteger(c.approvedAt) ||
      c.pausedAt || c.retryRequired || !(resuming || ['qualified', 'submit-apple'].includes(c.phase))) return opened;
  // Re-download the original manifest and verify the completed upload job
  // from that same attempt. The upload checked Play's returned version and
  // SHA-256 against the encrypted transfer before committing to internal.
  const original = await load(c.run);
  const fields = ['run', 'attempt', 'version', 'build', 'sha', 'purchases', 'ipa', 'aab', 'web', 'startup', 'artifact', 'archive'];
  insist(original && fields.every(key => original[key] === c[key]) &&
    /^[a-f0-9]{64}$/.test(newer.aab) && newer.aab !== c.aab && newer.run !== c.run,
  'Play upload evidence differs from the approved release');
  const playUpload = { run: original.run, attempt: original.attempt, sha: original.sha, build: original.build,
    aab: original.aab, identity: c.identity, newer: { build: newer.build, aab: newer.aab } };
  return { ...opened, candidate: { ...c, playUpload } };
}

export function submitOnly(s, who, input, now) {
  const { t, c } = session(s, who, 'opened', now);
  insist(!t.delivery && input.run === c.run && input.action === 'submit', 'Wrong review candidate');
  const { apple, play } = input.snapshot || {};
  const report = { snapshot: input.snapshot, apple: apple?.state, play: play?.state, quality: true,
    listing: input.listing, evidence: t.evidence };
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
  if (row.appleFirst) {
    insist(appleFirstAllowed(row) && row.phase === 'qualified' && apple.state === 'draft' &&
      play.state === 'absent' && !row.attemptedAt, 'Only the first manual Apple submission is permitted');
    verifyListing(row, input.listing);
    observeStores(row, report, now);
    row.phase = 'submit-apple';
    row.attemptedAt = now;
    return { step: row.phase, identity: row.identity, store: row.store };
  }
  // advance consumes the check with the Play grant, never with an observation.
  const held = heldByPlay(row, now);
  const result = advance(s, { ...report, identity: row.identity, notes: row.notes }, now, true);
  insist(['submit-apple', 'submit-play', 'wait', 'blocked'].includes(result.step),
    'A submission cannot release a build');
  if (result.step === 'submit-play') insist(held && row.playUsedAt === now, 'Verify Managed publishing');
  if (!result.identity) return { step: result.step === 'blocked' ? 'wait' : result.step };
  return { step: result.step, identity: row.identity, store: row.store };
}

// Each admitted job redeems at most one action. Persist the attempt before
// returning the grant. A missing response leaves a read, never another write.
export function approvedStep(s, who, input, now) {
  const { t, c } = session(s, who, 'opened', now);
  const row = s.releases[s.active];
  insist(t.delivery && input.action === 'deliver' && input.run === c.run && row?.run === c.run &&
    input.identity === row.identity && appleFirstAllowed(row), 'Wrong automatic release');
  verifyListing(row, input.listing);
  const apple = input.snapshot?.apple?.state;
  const play = input.snapshot?.play?.state;
  const report = { apple, play, snapshot: input.snapshot, quality: true };
  const submit = row.phase === 'submit-apple';
  const release = row.phase === 'submit-play';
  t.stage = 'used';
  delete t.evidence;
  // The reader only wakes this job. An inconsistent second read or a
  // partially published track must stop before any credential can be used.
  try {
    insist(submit ? apple === 'ready' && play === 'absent' :
      release ? apple === 'ready' && play === 'live' :
      apple === 'live' && play === 'live' && rolloutAllowed(row), 'Unexpected store state');
    verifyObservation(s, row, report, false);
  } catch (error) {
    if (!(error instanceof Refusal)) throw error;
    delete t.files;
    pauseAppleFirst(row, 'The full store check did not match the approved release. Inspect both stores before resuming.', now);
    return { step: 'blocked' };
  }
  clearBlocked(s, c.run);
  observeStores(row, report, now);
  for (const key of ['appleReadyAt', 'playReportedAt', 'appleReportedAt', 'probe']) delete row[key];
  if (submit || release) {
    if (release) {
      row.rollout = { scope: row.appleFirst.scope, by: owner, at: row.approvedAt };
      row.reviewOnly = false;
    }
    row.phase = submit ? 'submit-play' : 'release-apple';
    row.attemptedAt = now;
  } else {
    insist(t.files, 'Missing verified release record');
    s.web = row.run;
    if (row.phase !== 'record') row.phase = 'web';
    t.stage = 'promoting';
    t.subject = subject(planWork(s));
  }
  return { step: row.phase, identity: row.identity };
}

// The web smoke can only finish the exact record from the quality job.
// The publisher cannot supply paths or arbitrary repository content.
export function approvedFiles(s, who, input, now) {
  const { t, c } = session(s, who, 'promoting', now);
  insist(t.delivery && input.action === 'record' && input.identity === c.identity && t.files &&
    ['web', 'record'].includes(c.phase) && s.web === c.run && rolloutAllowed(c), 'No approved release record');
  const files = t.files;
  delete t.files;
  t.stage = 'used';
  return files;
}
