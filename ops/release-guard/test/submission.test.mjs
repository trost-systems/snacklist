import { strict as assert } from 'node:assert';
import { test, afterEach } from 'node:test';
import process from 'node:process';
import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { createHmac, generateKeyPairSync, randomBytes } from 'node:crypto';
import { SignJWT } from 'jose';
import { appId, installation, origin, repo, repoId, stateRepo } from '../lib/github.mjs';
import { settings } from './github-settings.mjs';
import { alertMissingHold, expireSubmission, failedSubmission, openSubmission,
  prepareReview, reserveSubmission, reviewDeployment, reviewLane, submitOnly, waitingForHold } from '../lib/submission.mjs';
import { dispatchWork, reserve } from '../lib/dispatch.mjs';
import { advance, offer, releaseDecision } from '../lib/publication.mjs';
import { watching } from '../lib/review-watch.mjs';
import { heldByPlay, playContext } from '../lib/rollout.mjs';
import { inboxReleases } from '../api/inbox.js';
import { readPlayForm } from '../lib/http.mjs';
import { fallbackNotice, notices, reserveNotices } from '../lib/notify.mjs';

const now = 1797804484000;
const prior = { version: '1.0.4', build: 1701, sha: '9'.repeat(40) };
const source = 'd'.repeat(40);
const head = 'c'.repeat(40);
const sha = '1'.repeat(40);
const hash = 'a'.repeat(64);
const pin = source + ':4123:5678';
const home = '/environments/store-review';
const root = '/actions/runs/';
const action = '/deployment_protection_rule';
const who = { sha: head, 'actor_id': '371076044', 'event_name': 'repository_dispatch', 'run_id': '12121', 'run_attempt': '1' };
const evidence = { commits: [sha], notes: hash, from: prior.sha, exception: false,
  store: { 'app_store': { de: 'Neu', en: 'New' }, play: { de: 'Neu', en: 'New' } } };
const plan = { action: 'review-plan' };
const preflight = { action: 'review-preflight', run: '617', evidence, quality: true };
const report = (a = 'draft', p = 'absent') => ({
  action: 'submit', run: '617',
  snapshot: { apple: { state: a, live: prior.version, 'live_build': prior.build }, play: { state: p, 'live_build': prior.build } },
});

afterEach(() => {
  for (const key of ['GUARD_GITHUB', 'GUARD_MODE', 'STORE_REVIEW_CONTROLLER', 'STORE_REVIEW_WATCH',
    'MANAGED_PLAY_REVIEW', 'STORE_REVIEW_PROBE', 'GITHUB_ROLLOUT_CONTROLLER', 'GUARD_KEYS']) delete process.env[key];
});

function state() {
  process.env.GUARD_MODE = 'ship';
  process.env.STORE_REVIEW_CONTROLLER = pin;
  process.env.STORE_REVIEW_WATCH = 'enabled';
  return { requests: { 3: { previous: 'approved', merged: sha } }, incidents: {}, releases: {}, last: prior,
    firstRelease: now - 1000, health: { checked: ['1.0.6+1717'], at: now - 1 },
    queued: { run: '617', attempt: '1', version: '1.0.6', sha, build: 1717, artifact: '391', purchases: false,
      ipa: hash, aab: hash, web: hash, startup: hash, archive: hash, started: now - 300 } };
}

function operatorCheck(s, at = now) {
  const { identity } = offer(structuredClone(s), reviewLane(s), evidence, at);
  process.env.MANAGED_PLAY_REVIEW = identity + ':' + at;
}

async function ownerCheck(s, at) {
  process.env.GUARD_KEYS ||= JSON.stringify({ key: randomBytes(32).toString('base64url') });
  const [card] = await inboxReleases(s, () => assert.fail('Unexpected GitHub request'), () => at);
  assert.equal(card.identity, s.releases[s.active].identity);
  assert.equal(typeof card.playForm, 'string');
  return { ticket: card.playForm, managed: true, empty: true };
}

function github(s, w = who) {
  const routes = settings();
  routes[home] = { ...routes['/environments/internal'], id: 4123, name: 'store-review' };
  routes[home + '/deployment-branch-policies'] = structuredClone(routes['/environments/internal/deployment-branch-policies']);
  const rule = { id: 5678, app: { id: appId }, enabled: true };
  routes[home + '/deployment_protection_rules'] = { 'total_count': 1, 'custom_deployment_protection_rules': [rule] };
  const path = '.github/workflows/production.yml';
  const file = { type: 'file', path, sha: '8'.repeat(40) };
  routes['/commits/main'] = { sha: head };
  routes['/compare/' + source + '...' + head] = { status: 'ahead' };
  routes['/actions/workflows/393139098/runs'] = {
    'workflow_runs': [{ 'workflow_id': 393139098, 'head_repository': { id: repoId }, 'head_sha': head, conclusion: 'success' }],
  };
  routes['/contents/' + path + '?ref=' + source] = { ...file };
  routes['/contents/' + path + '?ref=' + head] = file;
  const job = root + w.run_id;
  const run = { id: Number(w.run_id), 'run_attempt': 1, event: 'repository_dispatch',
    actor: { id: 371076044 }, 'triggering_actor': { id: 371076044 }, repository: { id: repoId },
    'head_repository': { id: repoId }, path, 'workflow_id': 461050580, 'head_branch': 'main', 'head_sha': head, status: 'waiting' };
  routes[job] = run;
  const jobs = ['health', 'review-quality'].map(name =>
    ({ name, conclusion: 'success', 'run_attempt': 1, 'run_id': run.id, 'head_sha': head }));
  jobs.push({ ...jobs[1], name: 'submit-review', status: 'waiting', conclusion: null });
  routes[job + '/attempts/1/jobs?per_page=100'] = { jobs, 'total_count': jobs.length };
  const payload = {
    action: 'requested', event: 'repository_dispatch', installation: { id: installation }, ref: 'main', sha: head,
    repository: { id: repoId, 'full_name': repo }, environment: 'store-review', deployment: { environment: 'store-review', sha: head },
    'deployment_callback_url': 'https://api.github.com/repos/' + repo + job + action,
  };
  const writes = [];
  const client = name => {
    if (name === 'inspect') return key => routes[key] ?? routes[key.split('?')[0]];
    assert.equal(name, 'deployment');
    return (...args) => { writes.push(args); };
  };
  return { payload, run, rule, routes, file, jobs, writes, client,
    admit: () => reviewDeployment(payload, client, (_, update) => update(s), () => now + 4) };
}

const rehearsal = '.github/workflows/review-gate.yml';
function rehearsalJob(outcome = 'approve', runId = who.run_id) {
  process.env.GUARD_MODE = 'gate';
  process.env.STORE_REVIEW_PROBE = head + ':4123:5678:' + now;
  const g = github({}, { ...who, 'run_id': runId });
  g.payload.event = 'workflow_dispatch';
  const file = { type: 'file', path: rehearsal, encoding: 'base64',
    content: readFileSync(new URL('../../../' + rehearsal, import.meta.url)).toString('base64') };
  g.routes['/contents/' + rehearsal + '?ref=' + head] = file;
  g.routes['/actions/workflows/review-gate.yml'] = { id: 511, path: rehearsal, state: 'active' };
  Object.assign(g.run, { event: 'workflow_dispatch', actor: { id: 17020705 }, 'triggering_actor': { id: 17020705 },
    path: rehearsal, 'workflow_id': 511, 'created_at': new Date(now).toISOString() });
  const job = { name: 'probe-' + outcome, status: 'waiting', conclusion: null,
    'run_id': g.run.id, 'head_sha': head, 'run_attempt': 1 };
  const page = { 'total_count': 1, jobs: [job] };
  g.routes[root + runId + '/attempts/1/jobs?per_page=100'] = page;
  const check = () => reviewDeployment(g.payload, g.client, () => assert.fail('No release state writes'), () => now + 20);
  return { ...g, file, page, job, check };
}

test('the frozen guard answers both decisions only for the inert manual rehearsal', async () => {
  for (const [test, state] of [['approve', 'approved'], ['reject', 'rejected']]) {
    const g = rehearsalJob(test);
    assert.equal(await g.check(), true);
    assert.equal(g.writes.length, 1);
    assert.deepEqual(g.writes[0].slice(0, 2), [root + who.run_id + action, 'POST']);
    assert.equal(g.writes[0][2].environment_name, 'store-review');
    assert.equal(g.writes[0][2].state, state);
    g.job.status = 'completed';
    await assert.rejects(g.check());
    assert.equal(g.writes.length, 1);
  }
});

test('an early rehearsal delivery rechecks GitHub once and never guesses a pending decision', async () => {
  for (const second of ['waiting', 'empty', 'queued', 'other actor', 'rerun', 'different job', 'main moved']) {
    const g = rehearsalJob('reject');
    const run = root + who.run_id;
    const jobs = run + '/attempts/1/jobs?per_page=100';
    let pages = 0;
    let runs = 0;
    const client = name => name !== 'inspect' ? g.client(name) : key => {
      if (key === '/commits/main' && runs > 1 && second === 'main moved') return { sha };
      if (key === run) {
        if (++runs === 1) return { ...g.run, status: second === 'rerun' ? 'queued' : 'waiting' };
        if (second === 'other actor') return { ...g.run, actor: { id: 1 } };
        if (second === 'rerun') return { ...g.run, 'run_attempt': 2 };
      }
      if (key === jobs) {
        pages++;
        if (second === 'queued') return { ...g.page, jobs: [{ ...g.job, status: 'queued' }] };
        if (pages === 1 && second !== 'rerun' || second === 'empty') return { 'total_count': 0, jobs: [] };
        if (second === 'different job') return { ...g.page, jobs: [{ ...g.job, name: 'submit-review' }] };
      }
      return g.client(name)(key);
    };
    const check = () => reviewDeployment(g.payload, client, assert.fail, () => now + 50);
    if (second === 'waiting') {
      assert.equal(await check(), true);
      assert.deepEqual(g.writes.map(([, , body]) => body.state), ['rejected']);
    } else {
      await assert.rejects(check());
      assert.equal(g.writes.length, 0);
    }
    assert.equal(pages, 2);
    assert.equal(runs, 2);
  }
});

test('the rehearsal must still be in its window after GitHub issues the deployment token', async () => {
  const g = rehearsalJob();
  let time = now + 1;
  const client = name => {
    if (name === 'deployment') time = now + 30 * 60000;
    return g.client(name);
  };
  await assert.rejects(reviewDeployment(g.payload, client, assert.fail, () => time), /expired/i);
  assert.equal(g.writes.length, 0);
});

test('a rehearsal cannot authorize the publisher, a changed workflow or another job', async () => {
  for (const mutate of [
    g => g.run.path = '.github/workflows/production.yml', g => g.run.actor.id++, g => g.run.triggering_actor.id++,
    g => g.run.run_attempt++, g => g.run.workflow_id++, g => g.run.head_repository.id++,
    g => g.run.status = 'completed', g => g.run.created_at = new Date(now - 1000).toISOString(),
    g => g.run.created_at = undefined, g => g.run.created_at = new Date(now + 1000).toISOString(),
    g => g.routes['/actions/workflows/review-gate.yml'].state = 'disabled_manually',
    g => g.routes['/actions/workflows/review-gate.yml'].path = rehearsal + 'x',
    g => g.run.event = 'repository_dispatch', g => g.payload.deployment.sha = sha, g => g.payload.sha = sha,
    g => g.file.content = Buffer.from('different').toString('base64'), g => g.routes['/commits/main'].sha = sha,
    g => g.rule.id++, g => g.rule.enabled = false, g => g.routes[home].can_admins_bypass = true,
    g => g.routes['/environments/release'].protection_rules[0].prevent_self_review = false,
    g => g.routes['/actions/workflows/393139098/runs'].workflow_runs[0].conclusion = 'failure',
    g => g.job.name = 'submit-review', g => g.job.run_id++, g => g.page.total_count++, g => g.page.jobs.push(g.job),
    g => g.job.conclusion = 'success', g => delete g.job.conclusion,
    g => g.job.run_attempt++, g => g.job.status = 'in_progress',
    g => g.run.head_branch = 'elsewhere', g => g.run.head_sha = sha, g => g.job.head_sha = sha,
  ]) {
    const g = rehearsalJob();
    mutate(g);
    await assert.rejects(g.check());
    assert.equal(g.writes.length, 0);
  }
});

test('the rehearsal is opt-in, time limited and disabled beside an active controller', async () => {
  for (const config of [
    { GUARD_MODE: 'ship' }, { STORE_REVIEW_CONTROLLER: pin }, { STORE_REVIEW_WATCH: 'enabled' },
    { GITHUB_ROLLOUT_CONTROLLER: head },
    { STORE_REVIEW_PROBE: '' }, { STORE_REVIEW_PROBE: pin }, { STORE_REVIEW_PROBE: head + ':4123:5678:' + (now + 50) },
    { STORE_REVIEW_PROBE: head + ':4123:5678:' + (now - 30 * 60000) },
  ]) {
    const g = rehearsalJob();
    Object.assign(process.env, config);
    assert.equal(await g.check(), false);
    assert.equal(g.writes.length, 0);
    for (const k of Object.keys(config)) delete process.env[k];
  }
  for (const change of [{ environment: 'release' }, { action: 'opened' }, { event: 'repository_dispatch' },
    { 'deployment_callback_url': 'https://example.org/' }, { ref: 'refs/tags/main' }]) {
    const g = rehearsalJob();
    Object.assign(g.payload, change);
    assert.equal(await g.check(), false);
    assert.equal(g.writes.length, 0);
  }
});

function prepared(s, w = who) {
  assert.equal(reserveSubmission(s, w, now), true);
  assert.equal(reserveSubmission(s, w, now), false);
  assert.equal(prepareReview(s, w, plan, now + 1).candidate.run, '617');
  assert.deepEqual(prepareReview(s, w, preflight, now + 2), { prepared: true });
  assert.throws(() => openSubmission(s, w, now + 3));
  assert.throws(() => prepareReview(s, w, preflight, now + 3));
  return github(s, w);
}
async function opened(s, w = who) {
  const g = prepared(s, w);
  assert(await g.admit());
  assert.equal(g.writes.length, 1);
  assert.deepEqual(g.writes[0].slice(0, 2), [root + w.run_id + action, 'POST']);
  assert.equal(g.writes[0][2].environment_name, 'store-review');
  assert.equal(g.writes[0][2].state, 'approved');
  await assert.rejects(g.admit());
  assert.equal(g.writes.length, 1);
  const r = openSubmission(s, w, now + 5);
  assert.equal(r.controller, source);
  assert.equal(r.candidate.run, '617');
  assert.throws(() => openSubmission(s, w, now + 6));
}

test('disabled by default and unavailable to manual, scheduled, external, retried or unhealthy jobs', () => {
  const s = state();
  delete process.env.STORE_REVIEW_CONTROLLER;
  assert.equal(reviewLane(s), null);
  process.env.STORE_REVIEW_CONTROLLER = 'true';
  assert.throws(() => reviewLane(s));
  process.env.STORE_REVIEW_CONTROLLER = pin;
  delete process.env.STORE_REVIEW_WATCH;
  assert.throws(() => reviewLane(s));
  process.env.STORE_REVIEW_WATCH = 'enabled';
  process.env.GUARD_MODE = 'gate';
  assert.equal(reviewLane(s), null);
  process.env.GUARD_MODE = 'ship';
  for (const drift of [{ 'run_attempt': '2' }, { 'event_name': 'workflow_dispatch' }, { 'event_name': 'schedule' },
    { 'event_name': 'workflow_run' }, { 'actor_id': '17020705' }, { sha: 'main' }, { 'run_id': '1/other' }]) {
    assert.equal(reserveSubmission(s, { ...who, ...drift }, now), false);
  }
  assert.equal(reserveSubmission(s, who, now + 20*60000), false);
  s.health.checked = ['1.0.6+1716'];
  assert.equal(reserveSubmission(s, who, now), false);
});

test('the callback cannot select a destination, another deployment, fork, branch, project or event', async () => {
  for (const change of [{ action: 'approved' }, { event: 'pull_request' }, { ref: 'refs/heads/topic' },
    { repository: { id: repoId, 'full_name': 'other/app' } }, { installation: { id: 1 } }, { deployment: null },
    { environment: 'release' }, { deployment: { environment: 'release', sha: head } },
    { 'deployment_callback_url': 'https://example.org/' }, { 'deployment_callback_url': 'https://api.github.com/elsewhere' }]) {
    const g = prepared(state());
    Object.assign(g.payload, change);
    assert.equal(await g.admit(), false);
    assert.equal(g.writes.length, 0);
  }
});

test('a late jobs page can admit only the original, still-prepared review once', async () => {
  for (const drift of ['none', 'queued', 'quality pending', 'run pending', 'missing', 'wrong recipient',
    'run changed', 'main moved', 'rerun', 'candidate changed', 'rollout', 'expired']) {
    const s = state();
    const g = prepared(s);
    const run = root + who.run_id;
    const jobs = run + '/attempts/1/jobs?per_page=100';
    let pages = 0;
    let runs = 0;
    let time = now + 4;
    const client = name => name !== 'inspect' ? g.client(name) : key => {
      if (key === run) {
        runs++;
        if (runs === 1 && drift === 'run pending') return { ...g.run, status: 'queued' };
        if (runs === 2 && drift === 'run changed') return { ...g.run, 'head_sha': sha };
        if (runs === 2 && drift === 'rerun') return { ...g.run, 'run_attempt': 2 };
      }
      if (key === '/commits/main' && runs === 2 && drift === 'main moved') return { sha };
      if (key === jobs) {
        const rows = structuredClone(g.jobs);
        if (++pages === 1) {
          if (drift === 'queued') rows[2].status = 'queued';
          else if (drift === 'quality pending') Object.assign(rows[1], { status: 'in_progress', conclusion: null });
          else if (drift !== 'run pending') rows.pop();
        } else {
          if (drift === 'missing') rows.pop();
          if (drift === 'wrong recipient') rows[2].name = 'reconcile';
          if (drift === 'candidate changed') s.queued.sha = head;
          if (drift === 'rollout') s.queued.rollout = { at: time };
          if (drift === 'expired') time = now + 15 * 60000;
        }
        return { 'total_count': rows.length, jobs: rows };
      }
      return g.client(name)(key);
    };
    const admit = () => reviewDeployment(g.payload, client, (_, update) => update(s), () => time);
    if (['none', 'queued', 'quality pending', 'run pending'].includes(drift)) {
      assert.equal(await admit(), true);
      assert.equal(s.submission.stage, 'admitted');
      await assert.rejects(g.admit());
      assert.deepEqual(g.writes.map(([, , body]) => body.state), ['approved']);
    } else {
      await assert.rejects(admit());
      assert.equal(s.submission.stage, 'prepared');
      assert.equal(g.writes.length, 0);
    }
    assert.equal(pages, 2);
    assert.equal(runs, 2);
  }
});

test('one concurrent delivery wins and token latency cannot outlive a reservation', async () => {
  const s = state();
  const g = prepared(s);
  const responses = await Promise.allSettled([g.admit(), g.admit()]);
  assert.equal(responses.filter(r => r.status === 'fulfilled').length, 1);
  assert.equal(g.writes.length, 1);
  const old = state();
  const late = prepared(old);
  let time = now + 5;
  const client = name => {
    if (name === 'deployment') time = now + 15 * 60000;
    return late.client(name);
  };
  await assert.rejects(reviewDeployment(late.payload, client, (_, update) => update(old), () => time), /expired/i);
  assert.equal(late.writes.length, 0);
  assert.throws(() => openSubmission(old, who, time));
});

test('a different workflow blob, stale main, altered protections, failed checks and replays never admit the job', async () => {
  for (const mutate of [
    g => g.run.head_repository.id++, g => g.run.workflow_id++, g => g.run.triggering_actor.id++,
    g => g.run.run_attempt++, g => g.run.head_branch = 'other', g => g.run.status = 'completed',
    g => g.payload.deployment.sha = sha, g => g.payload.sha = source, g => g.file.sha = head,
    g => g.routes['/commits/main'].sha = sha, g => g.jobs[1].conclusion = 'skipped',
    g => g.routes['/compare/' + source + '...' + head].status = 'diverged',
    g => g.routes['/actions/workflows/393139098/runs'].workflow_runs[0].conclusion = 'skipped',
    g => g.jobs.push(g.jobs[0]), g => g.jobs[0].run_attempt++, g => g.jobs[1].head_sha = sha,
    g => g.jobs[2].name = 'probe-approve', g => g.jobs[2].name = 'reconcile', g => g.jobs[2].run_id++,
    g => g.jobs[2].run_attempt++, g => g.jobs[2].head_sha = sha, g => g.jobs[2].status = 'completed',
    g => g.jobs[2].conclusion = 'success',
    g => {
      g.jobs.push({ ...g.jobs[2], name: 'reconcile' });
      g.routes[root + who.run_id + '/attempts/1/jobs?per_page=100'].total_count++;
    },
    g => g.routes[root + who.run_id + '/attempts/1/jobs?per_page=100'].total_count++,
    g => g.routes[home].id++, g => g.routes[home].can_admins_bypass = true,
    g => g.routes[home + '/deployment-branch-policies'].branch_policies[0].type = 'tag',
    g => g.routes[home + '/deployment_protection_rules'].total_count++,
    g => g.rule.id++, g => g.rule.enabled = false, g => g.rule.app.id++,
    g => g.routes['/environments/release'].protection_rules[0].prevent_self_review = false,
    g => g.routes['/rules/branches/main'].splice(2, 1),
  ]) {
    const g = prepared(state());
    mutate(g);
    await assert.rejects(g.admit());
    assert.equal(g.writes.length, 0);
  }
});

test('one new job per held submission, never a public operation or automatic retry', async () => {
  const s = state();
  operatorCheck(s);
  await opened(s);
  const result = submitOnly(s, who, report(), now + 10);
  assert.equal(result.step, 'submit-apple');
  assert.equal(result.identity, s.releases[s.active].identity);
  assert.deepEqual(result.store, evidence.store);
  assert.throws(() => submitOnly(s, who, report(), now + 11));
  const later = { ...who, 'run_id': '12122' };
  await opened(s, later);
  const copy = structuredClone(s);
  assert.throws(() => submitOnly(copy, later, report('ready', 'live'), now + 12));
  assert.equal(copy.web, undefined);
  assert.equal(submitOnly(structuredClone(s), later, report(), now + 12).step, 'wait');
  delete process.env.MANAGED_PLAY_REVIEW;
  assert.equal(submitOnly(structuredClone(s), later, report('review'), now + 12).step, 'wait');
  process.env.MANAGED_PLAY_REVIEW = result.identity + ':' + now;
  assert.equal(submitOnly(s, later, report('review'), now + 12).step, 'submit-play');
  assert.equal(reviewLane(s), null);
  assert.equal(s.web, undefined);
});

test('an uncertain range needs real signoff, even after GitHub has admitted the controller', async () => {
  const s = state();
  delete s.requests[3];
  await opened(s);
  assert.deepEqual(submitOnly(s, who, report(), now + 6), { step: 'wait' });
  assert.equal(s.releases[s.active].status, 'pending');
  assert.equal(reviewLane(s), null);
  const choice = { action: 'approve', identity: s.releases[s.active].identity };
  assert.throws(() => releaseDecision(s, choice, now + 7), /Managed publishing/);
  releaseDecision(s, choice, now + 7, await readPlayForm(await ownerCheck(s, now + 6)));
  assert.equal(reviewLane(s).phase, 'qualified');
});

test('only a failure on the admitted run can raise the alert and it never repeats the store action', async () => {
  const s = state();
  operatorCheck(s);
  await opened(s);
  assert.equal(submitOnly(s, who, report(), now + 6).step, 'submit-apple');
  const incident = { ...github(s).run, conclusion: 'failure', status: 'completed' };
  for (const drift of [{ 'run_attempt': 2 }, { id: 556 }, { 'head_sha': source }, { conclusion: 'success' }]) {
    assert(!failedSubmission(s, { ...incident, ...drift }, now + 7));
  }
  assert.equal(failedSubmission(s, incident, now + 8), true);
  assert.equal(failedSubmission(s, incident, now + 9), false);
  assert.equal(s.incidents['blocked-617'].job, who.run_id);
  assert.equal(s.releases[s.active].phase, 'submit-apple');
  assert.equal(s.releases[s.active].retryAllowed, undefined);
  assert.throws(() => submitOnly(s, who, report(), now + 10));
});

test('recheck the build, phase, controller, price setting, health and signed job immediately before any grant', async () => {
  const s = state();
  await opened(s);
  for (const patch of [{ sha: head }, { build: 1720 }, { attempt: '2' }, { aab: '1'.repeat(64) },
    { purchases: true }, { archive: '2'.repeat(64) }, { startup: '3'.repeat(64) }]) {
    const copy = structuredClone(s);
    Object.assign(copy.queued, patch);
    assert.throws(() => submitOnly(copy, who, report(), now + 5));
  }
  assert.throws(() => submitOnly(s, { ...who, sha }, report(), now + 8));
  assert.throws(() => submitOnly(s, { ...who, 'run_attempt': '2' }, report(), now + 8));
  assert.throws(() => submitOnly(s, who, report(), now + 15*60000));
  assert.throws(() => submitOnly(s, who, report('live', 'live'), now + 8));
  const bad = report();
  bad.snapshot.play.live_build = 1700;
  assert.throws(() => submitOnly(s, who, bad, now + 9));
  process.env.STORE_REVIEW_CONTROLLER = sha + ':4123:5678';
  assert.throws(() => submitOnly(s, who, report(), now + 10));
  process.env.STORE_REVIEW_CONTROLLER = pin;
  s.incidents.crash = { kind: 'error', status: 'pending', version: '1.0.6', build: 1717 };
  assert.throws(() => submitOnly(s, who, report(), now + 11));
  assert.equal(s.web, undefined);
});

function mockApp() {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const secret = randomBytes(32).toString('hex');
  process.env.GUARD_GITHUB = JSON.stringify({ id: appId, 'webhook_secret': secret,
    pem: privateKey.export({ type: 'pkcs8', format: 'pem' }) });
  return { privateKey, publicKey, headers: body => ({
    'x-github-event': 'deployment_protection_rule',
    'x-hub-signature-256': 'sha256=' + createHmac('sha256', secret).update(JSON.stringify(body)).digest('hex'),
  }) };
}

function mockToken(body, withState = false) {
  const deployment = body.permissions.deployments === 'write';
  if (withState && body.repository_ids[0] === 1503200288) {
    assert.deepEqual(body.repository_ids, [1503200288]);
    assert.deepEqual(body.permissions, { contents: 'write' });
  } else {
    assert.deepEqual(body.repository_ids, [repoId]);
    if (deployment) assert.deepEqual(body.permissions, { deployments: 'write' });
    else assert.ok(Object.values(body.permissions).every(scope => scope === 'read'));
  }
  return Response.json({ token: deployment ? 'approval' : String(body.repository_ids[0]),
    'expires_at': new Date(Date.now() + 3600000).toISOString() });
}

test('signed rehearsal callbacks can only answer the empty environment with a deployment token', async t => {
  const { headers } = mockApp();
  const webhook = await import('../api/webhook.js');
  const base = '/repos/' + repo;
  const writes = [];
  let g;
  t.mock.method(globalThis, 'fetch', (input, options) => {
    const url = new URL(input);
    assert.equal(url.origin, 'https://api.github.com');
    const body = options.body && JSON.parse(options.body);
    if (url.pathname === '/app/installations/' + installation + '/access_tokens') return mockToken(body);
    assert.ok(url.pathname === base || url.pathname.startsWith(base + '/'));
    if (options.method === 'POST') {
      assert.equal(options.headers.Authorization, 'Bearer approval');
      assert.equal(url.pathname, base + root + g.run.id + action);
      assert.equal(body.environment_name, 'store-review');
      writes.push(body.state);
      return new Response(null, { status: 204 });
    }
    assert.equal(options.method, 'GET');
    assert.equal(options.headers.Authorization, 'Bearer ' + repoId);
    const route = url.pathname.slice(base.length) || '/';
    return Response.json(g.client('inspect')(route + url.search));
  });
  for (const [outcome, runId] of [['reject', '33331'], ['approve', '33332']]) {
    g = rehearsalJob(outcome, runId);
    const at = Date.now();
    process.env.STORE_REVIEW_PROBE = head + ':4123:5678:' + at;
    g.run.created_at = new Date(at).toISOString();
    const send = body => webhook.POST(new Request(origin + '/api/webhook', {
      method: 'POST', headers: headers(g.payload), body: JSON.stringify(body),
    }));
    const before = writes.length;
    assert.equal((await send({ ...g.payload, environment: 'release' })).status, 401);
    assert.equal(writes.length, before);
    assert.equal((await send(g.payload)).status, 200);
  }
  assert.deepEqual(writes, ['rejected', 'approved']);
});

test('signed ops preflight → GitHub App webhook → separate OIDC job → one held submission', async t => {
  const { privateKey, publicKey, headers: signedHeaders } = mockApp();
  let data = { ...state(), schema: 1, devices: [], grants: {} };
  const g = github(data);
  const issuer = 'https://token.actions.githubusercontent.com';
  const base = '/repos/' + stateRepo;
  const callback = '/repos/' + repo + root + who.run_id + action;
  let rev = 0;
  let admissions = 0;
  t.mock.method(globalThis, 'fetch', (input, options = {}) => Promise.resolve(handle(input, options)));
  function handle(input, options) {
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.href === issuer + '/.well-known/jwks') {
      return Response.json({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'test', alg: 'RS256', use: 'sig' }] });
    }
    assert.equal(url.origin, 'https://api.github.com');
    const body = options.body && JSON.parse(options.body);
    const p = url.pathname;
    if (p === '/app/installations/' + installation + '/access_tokens') return mockToken(body, true);
    if (p === base) return Response.json({ id: 1503200288, private: true, 'default_branch': 'main' });
    if (p === base + '/contents/guard.json') {
      assert.equal(options.headers.Authorization, 'Bearer 1503200288');
      if (options.method === 'PUT') {
        assert.equal(body.sha, String(rev++));
        data = JSON.parse(Buffer.from(body.content, 'base64'));
        return Response.json({});
      }
      return Response.json({ encoding: 'base64', sha: String(rev), content: Buffer.from(JSON.stringify(data)).toString('base64') });
    }
    if (p === callback) {
      assert.equal(options.method, 'POST');
      assert.equal(options.headers.Authorization, 'Bearer approval');
      assert.equal(body.environment_name, 'store-review');
      assert.equal(body.state, 'approved');
      admissions++;
      return new Response(null, { status: 204 });
    }
    assert.equal(options.method, 'GET');
    assert.equal(options.headers.Authorization, 'Bearer ' + repoId);
    const route = p.slice(('/repos/' + repo).length) || '/';
    const result = g.routes[route + url.search] || g.routes[route];
    assert.ok(result, 'Unmocked GitHub endpoint ' + route);
    return Response.json(result);
  }
  const signals = await import('../api/signals.js');
  const submission = await import('../api/submission.js');
  const webhook = await import('../api/webhook.js');
  const invoke = async (api, body, headers, status) => {
    const request = new Request(origin + '/api/test', { method: 'POST', headers, body: JSON.stringify(body) });
    const res = await api.POST(request);
    const payload = await res.json();
    assert.equal(res.status, status, JSON.stringify(payload));
    return payload;
  };
  const send = async (api, env, body, status = 200, claims = {}) => {
    const token = await new SignJWT({
      ...who, 'workflow_sha': head, repository: repo, 'repository_id': String(repoId), 'repository_owner_id': '267752722',
      ref: 'refs/heads/main', 'ref_protected': 'true', 'runner_environment': 'github-hosted', environment: env,
      'workflow_ref': repo + '/.github/workflows/production.yml@refs/heads/main', ...claims,
    }).setProtectedHeader({ alg: 'RS256', kid: 'test' }).setIssuer(issuer).setAudience(origin)
      .setSubject('repo:trost-systems@267752722/snacklist@1429864759:environment:' + env)
      .setJti(randomBytes(8).toString('hex')).setIssuedAt().setExpirationTime('1m').sign(privateKey);
    return invoke(api, body, { authorization: 'Bearer ' + token }, status);
  };
  const review = 'store-review';
  const open = { action: 'open' };
  const health = await send(signals, 'ops', { rows: [] });
  assert.equal(health.submission, true);
  assert.equal(health.requestReview, false);
  assert.equal((await send(signals, 'ops', plan)).candidate.run, '617');
  await send(signals, review, preflight, 403);
  await send(signals, 'ops', preflight);
  await send(submission, review, open, 409);
  const headers = signedHeaders(g.payload);
  await invoke(webhook, { ...g.payload, environment: 'release' }, headers, 401);
  assert.equal(admissions, 0);
  await invoke(webhook, g.payload, headers, 200);
  assert.equal(admissions, 1);
  await invoke(webhook, g.payload, headers, 409);
  await send(submission, 'release', open, 403);
  await send(submission, 'ops', open, 403);
  await send(submission, review, open, 409, { 'run_attempt': '2' });
  assert.equal((await send(submission, review, open)).controller, source);
  await send(submission, review, { action: 'advance' }, 400);
  g.routes['/commits/main'].sha = sha;
  await send(submission, review, report(), 409);
  g.routes['/commits/main'].sha = head;
  g.rule.enabled = false;
  await send(submission, review, report(), 409);
  g.rule.enabled = true;
  operatorCheck(data, Date.now());
  const granted = await send(submission, review, report());
  assert.equal(granted.step, 'submit-apple');
  assert.equal(data.releases[data.active].identity, granted.identity);
  await send(submission, review, report(), 409);
  assert.equal(admissions, 1);
  assert.equal(data.web, undefined);
});

test('no store receives a submission until the current pair passes the Play check', async () => {
  const s = state();
  await opened(s);
  assert.deepEqual(submitOnly(s, who, { ...report(), managed: true, empty: true }, now + 6), { step: 'wait' });
  const row = s.releases[s.active];
  assert.equal(row.status, 'pending');
  assert.equal(row.phase, 'qualified');
  assert.equal(row.attemptedAt, undefined);
  assert.equal(reviewLane(s), null);
  assert.equal(reserve(s, row, now + 7), false);
  assert.match(notices(reserveNotices(s, null, now + 7).batch)[0].title, /1717 · Check Play before review/);
  const choice = { action: 'approve', identity: row.identity };
  const form = await ownerCheck(s, now + 8);
  assert.throws(() => releaseDecision(s, { ...choice, play: form }, now + 9), /Managed publishing/);
  for (const bad of [null, {}, { managed: false }, { empty: 'true' }, { ticket: form.ticket + 'x' }]) {
    await assert.rejects(readPlayForm(bad && Object.keys(bad).length ? { ...form, ...bad } : bad));
  }
  const check = await readPlayForm(form);
  assert.equal(check.context, playContext(row));
  assert.equal(row.playHold, undefined);
  for (const patch of [{ build: 1718 }, { sha: source }, { from: head }, { aab: '2'.repeat(64) },
    { store: { ...row.store, play: { de: 'Neu', en: 'Different notes' } } }, { pausedAt: now + 9 },
    { observed: { apple: 'review', play: 'absent', at: now + 9 } }, { retryRequired: true }]) {
    const changed = structuredClone(s);
    Object.assign(changed.releases[s.active], patch);
    assert.throws(() => releaseDecision(changed, choice, now + 10, check), /Managed publishing/);
  }
  assert.throws(() => releaseDecision(s, choice, check.at - 1, check));
  assert.throws(() => releaseDecision(s, choice, check.at + 10 * 60000, check));
  releaseDecision(s, choice, now + 10, check);
  assert.throws(() => releaseDecision(s, choice, now + 11, check));
  assert.equal(heldByPlay(row, check.at + 20 * 60000, true), false);
  assert.equal(heldByPlay(row, check.at + 20 * 60000), true);
  assert.equal(heldByPlay(row, check.at + 30 * 60000), false);
  for (const patch of [{ approvedBy: 0 }, { approvedAt: now + 12 }, { ipa: '7'.repeat(64) }, { version: '2.0.0' }]) {
    assert.equal(heldByPlay({ ...row, ...patch }, now + 12), false);
  }
  const second = { ...who, 'run_id': '12122' };
  await opened(s, second);
  assert.equal(submitOnly(s, second, report(), now + 12).step, 'submit-apple');
  const third = { ...who, 'run_id': '12123' };
  await opened(s, third);
  assert.equal(submitOnly(s, third, report('review'), now + 13).step, 'submit-play');
  assert.equal(row.playHold, undefined);
  assert.equal(row.playUsedAt, now + 13);
  assert.equal(reviewLane(s), null);
  assert.equal(row.rollout, undefined);
  assert.equal(s.web, undefined);
});

test('a lapsed check after Apple prompts immediately and recovers only Play, including older waiters', async () => {
  for (const apple of ['review', 'ready']) {
    const s = state();
    operatorCheck(s);
    await opened(s);
    const { identity } = submitOnly(s, who, report(), now + 10);
    delete process.env.MANAGED_PLAY_REVIEW;
    const later = { ...who, 'run_id': '12122' };
    await opened(s, later);
    const at = now + 12;
    const row = s.releases[s.active];
    assert.deepEqual(submitOnly(s, later, report(apple), at), { step: 'wait' });
    assert.equal(row.observed.apple, apple);
    assert.equal(row.phase, 'submit-apple');
    assert.equal(row.status, 'pending');
    assert.equal(row.holdNeededAt, at);
    assert.equal(await dispatchWork(s, () => assert.fail('Unexpected GitHub request')), false);
    assert.equal(reserve(s, row, at), false);
    const last = { ...who, 'run_id': '12123' };
    assert.equal(reserveSubmission(s, last, at + 1), false);
    const legacy = structuredClone(s);
    legacy.releases[s.active].status = 'authorized';
    assert.equal(waitingForHold(legacy, at), true);
    alertMissingHold(legacy, at + 1);
    assert.equal(legacy.releases[s.active].status, 'pending');
    const { batch } = reserveNotices(s, null, at + 1);
    assert.match(notices(batch)[0].title, /1717 · Play review waiting/);
    assert.match(fallbackNotice([{ ...batch[0], type: 'fallback' }]), /1717 reached Apple/);
    const choice = { action: 'approve', identity };
    assert.throws(() => releaseDecision(s, choice, at + 2));
    const observation = await readPlayForm(await ownerCheck(s, at + 2));
    releaseDecision(s, choice, at + 3, observation);
    await opened(s, last);
    assert.equal(submitOnly(s, last, report(apple), at + 4).step, 'submit-play');
    assert.equal(heldByPlay(row, at + 4), false);
    assert.throws(() => submitOnly(s, last, report(apple), at + 5));
    assert.equal(row.rollout, undefined);
    assert.equal(s.web, undefined);
  }
});

test('a lost Play reply cannot strand review, replay a grant or duplicate a late submission', async () => {
  const s = state();
  const start = now - 31 * 60000;
  operatorCheck(s, start);
  const row = offer(s, reviewLane(s), evidence, start);
  delete s.queued;
  const { identity, notes } = row;
  const ask = (apple, at) => advance(s, { apple, play: 'absent', identity, notes, quality: true }, at, true);
  assert.equal(ask('draft', start).step, 'submit-apple');
  assert.equal(ask('review', start + 1).step, 'submit-play');
  assert.equal(heldByPlay(row, start + 2), false);
  assert.deepEqual(ask('review', start + 2), { step: 'wait' });
  assert.deepEqual(ask('review', now - 5), { step: 'blocked' });
  assert.equal(row.retryRequired, true);
  assert.equal(row.retryAllowed, undefined);
  const choice = { action: 'approve', identity };
  assert.throws(() => releaseDecision(s, choice, now - 4), /Managed publishing/);
  const check = await readPlayForm(await ownerCheck(s, now - 3));
  releaseDecision(s, choice, now - 2, check);
  assert.equal(row.retryAllowed, 'submit-play');
  const paused = structuredClone(s);
  releaseDecision(paused, { action: 'pause', identity }, now - 1);
  assert.equal(paused.releases[s.active].retryAllowed, undefined);
  assert.equal(paused.releases[s.active].retryRequired, true);
  assert.throws(() => releaseDecision(paused, choice, now, check));
  const expired = structuredClone(s);
  assert.equal(advance(expired, { apple: 'review', play: 'absent', identity, notes, quality: true },
    now + 30 * 60000, true).step, 'blocked');
  assert.equal(expired.releases[s.active].retryRequired, true);
  assert.equal(expired.releases[s.active].retryAllowed, undefined);
  assert.throws(() => releaseDecision(expired, choice, now + 30 * 60000, check));
  await opened(s);
  for (const apple of ['review', 'ready']) {
    for (const play of ['review', 'managed']) {
      const late = structuredClone(s);
      assert.deepEqual(submitOnly(late, who, report(apple, play), now + 6), { step: 'wait' });
      const current = late.releases[s.active];
      assert.equal(current.retryAllowed, undefined);
      assert.equal(current.playHold, undefined);
      assert.equal(current.rollout, undefined);
      assert.equal(current.attemptedAt, start + 1);
      assert.equal(watching(late), current);
      assert.equal(reviewLane(late), null);
    }
  }
  assert.equal(submitOnly(s, who, report('review'), now + 6).step, 'submit-play');
  assert.equal(row.playUsedAt, now + 6);
  assert.equal(row.retryAllowed, undefined);
  assert.equal(watching(s), row);
});

test('a missed environment webhook can retire only the expired waiting review job', async () => {
  const expiry = now + 15 * 60000;
  for (const drift of ['none', 'in progress', 'running job', 'run', 'job', 'other', 'missing', 'race', 'completed']) {
    const s = state();
    const g = prepared(s);
    const job = g.jobs[2];
    const page = g.routes[root + who.run_id + '/attempts/1/jobs?per_page=100'];
    if (drift === 'run') g.run.actor.id++;
    if (drift === 'job') job.head_sha = sha;
    if (drift === 'other') job.name = 'reconcile';
    if (drift === 'missing') page.total_count++;
    if (drift === 'completed') g.run.status = 'completed';
    if (drift === 'in progress' || drift === 'running job') g.run.status = 'in_progress';
    if (drift === 'running job') job.status = 'in_progress';
    const end = at => expireSubmission(structuredClone(s), at, g.client('inspect'), g.client, (_, update) => {
      if (drift === 'race') s.submission.stage = 'opened';
      return update(s);
    });
    assert.equal(await end(expiry - 1), false);
    const eligible = drift === 'none' || drift === 'in progress';
    assert.equal(await end(expiry), eligible);
    if (!eligible) {
      assert.equal(g.writes.length, 0);
      continue;
    }
    assert.equal(s.submission.stage, 'expired');
    assert.equal(s.submission.evidence, undefined);
    assert.equal(s.incidents['blocked-617'].job, who.run_id);
    assert.equal(g.writes.length, 1);
    assert.deepEqual(g.writes[0].slice(0, 2), [root + who.run_id + action, 'POST']);
    assert.equal(g.writes[0][2].environment_name, 'store-review');
    assert.equal(g.writes[0][2].state, 'rejected');
    await assert.rejects(g.admit());
    assert.equal(g.writes.length, 1);
  }
});

test('workflow drift stops dispatch, alerts once and still needs an independent check at admission', async () => {
  const s = state();
  const g = github(s);
  const file = '/contents/.github/workflows/production.yml?ref=';
  g.routes[file + 'main'] = { ...g.file, sha: head };
  g.routes['/actions/workflows/production.yml/runs?branch=main&per_page=10'] = { 'workflow_runs': [] };
  const sent = [];
  const client = name => name === 'dispatch' ? (...args) => sent.push(args) : g.client(name);
  const dispatch = () => dispatchWork(structuredClone(s), client, (_, update) => update(s));
  s.incidents.protection = { status: 'pending', area: 'main' };
  assert.equal(await dispatch(), false);
  assert.equal(s.incidents.controller.area, 'controller');
  assert.equal(s.incidents.controller.status, 'pending');
  s.incidents.controller.seen = now;
  assert.equal(await dispatch(), false);
  assert.equal(s.incidents.controller.seen, now);
  assert.equal(s.dispatched, undefined);
  assert.equal(sent.length, 0);
  g.routes[file + 'main'] = { ...g.file };
  assert.equal(await dispatch(), true);
  assert.equal(s.incidents.controller.status, 'resolved');
  assert.equal(s.incidents.protection.status, 'pending');
  assert.equal(sent.length, 1);
  assert.equal(s.submission, undefined);
  assert(reserveSubmission(s, who, now));
  prepareReview(s, who, preflight, now + 1);
  g.file.sha = head;
  await assert.rejects(g.admit(), /differs from the trusted controller/);
  assert.equal(g.writes.length, 0);
});

test('a deferred preflight cannot admit a store job, even when the completion webhook is late', async t => {
  t.mock.method(Date, 'now', () => now + 3 * 60000);
  for (const kind of ['backend', 'nightly']) {
    const s = state();
    assert(reserveSubmission(s, who, now));
    const input = { action: 'review-defer', kind };
    assert.throws(() => prepareReview(s, { ...who, 'run_id': '891' }, input, now + 1));
    assert.throws(() => prepareReview(s, who, { ...input, kind: 'other' }, now + 1));
    assert.deepEqual(prepareReview(s, who, input, now + 1), { deferred: true });
    assert.throws(() => prepareReview(s, who, preflight, now + 2));
    assert.throws(() => openSubmission(s, who, now + 3));
    const id = kind === 'nightly' ? 393139098 : 393205042;
    const event = kind === 'nightly' ? 'schedule' : 'push';
    const run = { 'workflow_id': id, event, 'head_repository': { id: repoId }, 'head_branch': 'main',
      status: 'completed', conclusion: 'success', 'updated_at': new Date(now + 60000).toISOString() };
    let result;
    const sends = [];
    const client = name => name === 'dispatch' ? (...args) => sends.push(args) : path => {
      if (path.includes('/production.yml/')) return { 'workflow_runs': [] };
      if (path.startsWith('/contents/')) return { type: 'file', path: '.github/workflows/production.yml', sha: head };
      assert.equal(path, '/actions/workflows/' + id + '/runs?branch=main&event=' + event + '&status=completed&per_page=1');
      return { 'workflow_runs': [result] };
    };
    const dispatch = () => dispatchWork(structuredClone(s), client, (_, update) => update(s));
    for (const drift of [{ 'updated_at': new Date(now - 1000).toISOString() }, { conclusion: 'failure' },
      { status: 'in_progress' }, { event: 'workflow_dispatch' }, { 'head_repository': { id: 1 } }, { 'head_branch': 'other' }]) {
      result = { ...run, ...drift };
      assert.equal(await dispatch(), false);
    }
    assert.equal(failedSubmission(s, { ...github(s).run, conclusion: 'failure' }, now + 4), true);
    assert.equal(await dispatch(), false);
    result = run;
    assert.equal(await dispatch(), true);
    assert.equal(await dispatch(), false);
    assert.deepEqual(sends, [['/dispatches', 'POST', { 'event_type': 'snacklist-reconcile' }]]);
    assert.equal(s.submission.stage, 'failed');
    assert.equal(s.incidents['blocked-617'].status, 'pending');
    assert.equal(s.active, undefined);
  }
});
