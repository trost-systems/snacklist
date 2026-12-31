import { strict as assert } from 'node:assert';
import { test, afterEach } from 'node:test';
import process from 'node:process';
import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { createHmac, generateKeyPairSync, randomBytes } from 'node:crypto';
import { SignJWT } from 'jose';
import { appId, installation, origin, owner, repo, repoId, stateRepo } from '../lib/github.mjs';
import { localNotice } from '../lib/worker.mjs';
import { settings } from './github-settings.mjs';
import { alertMissingHold, approvedFiles, approvedStep, expireSubmission, failedSubmission, openSubmission,
  prepareReview, reserveSubmission, reviewDeployment, reviewLane, submitOnly, waitingForHold, withPlayUpload } from '../lib/submission.mjs';
import { dispatchWork, reserve } from '../lib/dispatch.mjs';
import { markDispatch, nextDispatch } from '../lib/attention.mjs';
import { advance, offer, releaseDecision } from '../lib/publication.mjs';
import { finishWatch, startWatch, watching } from '../lib/review-watch.mjs';
import { appleFirstAllowed, appleFirstController } from '../lib/approval.mjs';
import { planSignals } from '../api/signals.js';
import { progress } from '../lib/progress.mjs';
import listing from '../lib/store-listing.json' with { type: 'json' };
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
    'APPLE_FIRST_CONTROLLER', 'APPLE_FIRST_PROBE', 'MANAGED_PLAY_REVIEW', 'STORE_REVIEW_PROBE',
    'GITHUB_ROLLOUT_CONTROLLER', 'GUARD_KEYS']) delete process.env[key];
});

function state() {
  process.env.GUARD_MODE = 'ship';
  process.env.STORE_REVIEW_CONTROLLER = pin;
  process.env.STORE_REVIEW_WATCH = 'enabled';
  return { requests: { 3: { previous: 'approved', merged: sha } }, incidents: {}, releases: {}, last: prior,
    firstRelease: now - 1000, health: { checked: ['1.0.6+1717'], at: now - 1 },
    queued: { run: '617', attempt: '1', verification: '617:1:' + sha, version: '1.0.6', sha, build: 1717, artifact: '391', purchases: false,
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
  const head = w.sha;
  const routes = settings();
  routes[home] = { ...routes['/environments/internal'], id: 4123, name: 'store-review' };
  routes[home + '/deployment-branch-policies'] = structuredClone(routes['/environments/internal/deployment-branch-policies']);
  const rule = { id: 5678, app: { id: appId }, enabled: true };
  routes[home + '/deployment_protection_rules'] = { 'total_count': 1, 'custom_deployment_protection_rules': [rule] };
  const rollout = '/environments/approved-rollout';
  routes[rollout] = { ...routes[home], id: 7001, name: 'approved-rollout' };
  routes[rollout + '/deployment-branch-policies'] = structuredClone(routes[home + '/deployment-branch-policies']);
  routes[rollout + '/deployment_protection_rules'] = { 'total_count': 1,
    'custom_deployment_protection_rules': [{ ...rule, id: 8001 }] };
  routes['/actions/workflows/play-listing.yml'] = { path: '.github/workflows/play-listing.yml', state: 'disabled_manually' };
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
function rehearsalJob(outcome = 'approve', runId = who.run_id, automatic = false) {
  process.env.GUARD_MODE = 'gate';
  if (automatic) process.env.APPLE_FIRST_PROBE = head + ':7001:8001:' + now;
  else process.env.STORE_REVIEW_PROBE = head + ':4123:5678:' + now;
  const g = github({}, { ...who, 'run_id': runId });
  if (automatic) g.payload.environment = g.payload.deployment.environment = 'approved-rollout';
  g.payload.event = 'workflow_dispatch';
  const path = automatic ? '.github/workflows/rollout-gate.yml' : rehearsal;
  const file = { type: 'file', path, encoding: 'base64',
    content: readFileSync(new URL('../../../' + path, import.meta.url)).toString('base64') };
  g.routes['/contents/' + path + '?ref=' + head] = file;
  g.routes['/actions/workflows/' + path.split('/').at(-1)] = { id: 511, path, state: 'active' };
  Object.assign(g.run, { event: 'workflow_dispatch', actor: { id: 17020705 }, 'triggering_actor': { id: 17020705 },
    path, 'workflow_id': 511, 'created_at': new Date(now).toISOString() });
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

test('only a displaced, owner-approved upload gets fresh matching evidence in the controller response', async () => {
  const s = state();
  delete s.requests[3];
  const original = s.queued;
  await opened(s);
  submitOnly(s, who, report(), now + 6);
  const row = s.releases[s.active];
  const later = { ...original, build: 1773, run: '619', aab: 'b'.repeat(64) };
  const never = () => assert.fail('Do not fetch another receipt');
  const pending = { candidate: row };
  assert.equal(await withPlayUpload(pending, later, never), pending);
  const check = await ownerCheck(s, now + 7);
  releaseDecision(s, { action: 'approve', identity: row.identity }, now + 8, await readPlayForm(check));
  const openedJob = { candidate: reviewLane(s), controller: source };
  for (const newer of [null, original, { ...later, build: 1700 }]) {
    assert.equal(await withPlayUpload(openedJob, newer, never), openedJob);
  }
  const read = run => { assert.equal(run, original.run); return original; };
  const result = await withPlayUpload(openedJob, later, read);
  assert.deepEqual(result.candidate.playUpload, { run: original.run, attempt: original.attempt, sha,
    build: original.build, aab: hash, identity: row.identity, newer: { build: 1773, aab: later.aab } });
  assert(!row.playUpload && !openedJob.candidate.playUpload);
  await assert.rejects(withPlayUpload(result, later, never), /stored upload/);
  await assert.rejects(withPlayUpload(openedJob, later, () => null), /upload evidence/);
  for (const key of ['sha', 'attempt', 'run', 'version', 'build', 'purchases', 'ipa', 'aab', 'web', 'startup', 'artifact', 'archive']) {
    await assert.rejects(withPlayUpload(openedJob, later, () => ({ ...original, [key]: 'changed' })), /upload evidence/);
  }
  const retry = { candidate: { ...openedJob.candidate, phase: 'submit-play', retryAllowed: 'submit-play' } };
  assert.deepEqual((await withPlayUpload(retry, later, read)).candidate.playUpload, result.candidate.playUpload);
  for (const patch of [{ pausedAt: now }, { approvedBy: 1 }, { phase: 'release-apple' },
    { phase: 'submit-play' }, { phase: 'submit-play', retryAllowed: 'submit-apple' }, { retryRequired: true }]) {
    const invalid = { candidate: { ...openedJob.candidate, ...patch } };
    assert.equal(await withPlayUpload(invalid, later, never), invalid);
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

test('signed preflight, deployment webhook and OIDC isolate both jobs and issue one grant each', async t => {
  const { privateKey, publicKey, headers: signedHeaders } = mockApp();
  let data = { ...state(), schema: 1, devices: [], grants: {} };
  let actor = who;
  let g = github(data);
  const issuer = 'https://token.actions.githubusercontent.com';
  const base = '/repos/' + stateRepo;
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
    if (p === '/app/installations/' + installation + '/access_tokens') {
      if (body.repository_ids[0] === 1503200288 && body.permissions.contents === 'read') {
        assert.deepEqual(body.repository_ids, [1503200288]);
        assert.deepEqual(body.permissions, { contents: 'read' });
        return Response.json({ token: 'private-read', 'expires_at': new Date(Date.now() + 3600000).toISOString() });
      }
      return mockToken(body, true);
    }
    if (p === base) return Response.json({ id: 1503200288, private: true, 'default_branch': 'main' });
    if (p === base + '/contents/guard.json') {
      if (options.headers.Authorization === 'Bearer private-read') assert.equal(options.method, 'GET');
      else assert.equal(options.headers.Authorization, 'Bearer 1503200288');
      if (options.method === 'PUT') {
        assert.equal(body.sha, String(rev++));
        data = JSON.parse(Buffer.from(body.content, 'base64'));
        return Response.json({});
      }
      return Response.json({ encoding: 'base64', sha: String(rev), content: Buffer.from(JSON.stringify(data)).toString('base64') });
    }
    if (p === '/repos/' + repo + root + actor.run_id + action) {
      assert.equal(options.method, 'POST');
      assert.equal(options.headers.Authorization, 'Bearer approval');
      assert.equal(body.environment_name, g.payload.environment);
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
    const method = body === undefined ? 'GET' : 'POST';
    const request = new Request(origin + '/api/test', { method, headers, body: JSON.stringify(body) });
    const res = await api[method](request);
    if (method === 'GET') assert.match(res.headers.get('Cache-Control'), /no-store/);
    const payload = await res.json();
    assert.equal(res.status, status, JSON.stringify(payload));
    return payload;
  };
  const send = async (api, env, body, status = 200, claims = {}) => {
    const token = await new SignJWT({
      ...actor, 'workflow_sha': head, repository: repo, 'repository_id': String(repoId), 'repository_owner_id': '267752722',
      ref: 'refs/heads/main', 'ref_protected': 'true', 'runner_environment': 'github-hosted', environment: env,
      'workflow_ref': repo + '/.github/workflows/production.yml@refs/heads/main', ...claims,
    }).setProtectedHeader({ alg: 'RS256', kid: 'test' }).setIssuer(issuer).setAudience(origin)
      .setSubject('repo:trost-systems@267752722/snacklist@1429864759:environment:' + env)
      .setJti(randomBytes(8).toString('hex')).setIssuedAt().setExpirationTime('1m').sign(privateKey);
    return invoke(api, body, { authorization: 'Bearer ' + token }, status);
  };
  const review = 'store-review';
  const open = { action: 'open' };
  const internal = { 'workflow_ref': repo + '/.github/workflows/release.yml@refs/heads/main',
    'event_name': 'workflow_run' };
  const readInternal = () => send(signals, 'internal', undefined, 200, internal);
  assert.deepEqual(await readInternal(), { run: who.run_id, attempt: '1', sha: head, allowed: true });
  await send(signals, 'internal', { rows: [] }, 403, internal);
  await send(signals, 'ops', undefined, 403);
  await send(signals, 'internal', undefined, 403, { ...internal, 'event_name': 'repository_dispatch' });
  assert.equal(rev, 0);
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
  const beforeRead = rev;
  assert.deepEqual(await readInternal(), { run: who.run_id, attempt: '1', sha: head, allowed: false });
  assert.equal(rev, beforeRead);
  await send(submission, review, report(), 409);
  assert.equal(admissions, 1);
  assert.equal(data.web, undefined);

  // Start independently with an owner-approved Apple submission and a
  // matching reader observation. Keep the same mock GitHub signing key.
  delete process.env.MANAGED_PLAY_REVIEW;
  const { s, row } = await submitApple();
  observe(s, 12124, 'ready', 'absent');
  data = { ...s, schema: 1, devices: [], grants: {} };
  actor = job(12125);
  const approved = await import('../api/approved.js');
  const publisher = 'approved-rollout';
  g = github(data, actor);
  g.jobs.at(-1).name = g.payload.environment = g.payload.deployment.environment = publisher;
  const ready = await send(signals, 'ops', { rows: [], protocol: 'watch-v1' });
  assert(ready.delivery && ready.submission && !ready.requestReview);
  await send(signals, 'ops', preflight);
  await send(approved, publisher, open, 409);
  await invoke(webhook, g.payload, signedHeaders(g.payload), 200);
  assert.equal(admissions, 2);
  for (const other of [review, 'ops', 'release', 'internal']) await send(approved, other, open, 403);
  await send(submission, review, open, 409);
  await send(approved, publisher, open, 403, { 'runner_environment': 'self-hosted' });
  await send(approved, publisher, open, 409, { 'run_attempt': '2' });
  assert.equal((await send(approved, publisher, open)).candidate.identity, row.identity);
  await send(approved, publisher, report(), 400);
  const input = { ...report('ready'), action: 'deliver', identity: row.identity };
  g.rule.enabled = false;
  await send(approved, publisher, input, 409);
  g.rule.enabled = true;
  assert.deepEqual(await send(approved, publisher, input), { step: 'submit-play', identity: row.identity });
  await send(approved, publisher, input, 409);
  await send(approved, publisher, { action: 'record', identity: row.identity }, 409);
  assert.equal(data.web, undefined);
  assert.equal(admissions, 2);
});

test('a missing current bundle blocks both initial qualification and the Play step after Apple', async () => {
  const s = state();
  await opened(s);
  const unavailable = report('draft', 'blocked');
  unavailable.snapshot.play.reason = 'missing-current-bundle';
  assert.throws(() => submitOnly(s, who, unavailable, now + 6), /Unexpected submission/);
  assert.equal(s.active, undefined);
  operatorCheck(s, now);
  const granted = submitOnly(s, who, report(), now + 6);
  assert.equal(granted.step, 'submit-apple');
  const row = s.releases[s.active];
  const next = { ...who, 'run_id': '12122' };
  await opened(s, next);
  const missing = report('review', 'blocked');
  missing.snapshot.play.reason = 'missing-current-bundle';
  const result = submitOnly(s, next, missing, now + 20);
  assert.deepEqual(result, { step: 'wait' });
  assert.equal(row.status, 'pending');
  assert.equal(row.phase, 'submit-apple');
  assert.equal(row.playUsedAt, undefined);
  assert.match(row.attention[0], /Play cannot use build 1717/);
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

const automaticPin = source + ':7001:8001';
const job = id => ({ ...who, 'run_id': String(id) });
const approve = row => ({ action: 'approve', identity: row.identity, appleFirst: row.appleFirst.challenge });

test('a second listing writer, rule drift or changed policy stops dispatch before a job can wait', async () => {
  const { s, row } = await pendingAutomatic();
  releaseDecision(s, approve(row), now + 7);
  const g = github(s);
  g.routes['/contents/.github/workflows/production.yml?ref=main'] = g.file;
  g.routes['/actions/workflows/production.yml/runs?branch=main&per_page=10'] = { 'workflow_runs': [] };
  const sends = [];
  const client = name => name === 'dispatch' ? (...args) => sends.push(args) : g.client(name);
  const dispatch = () => dispatchWork(structuredClone(s), client, (_, update) => update(s));
  const standalone = g.routes['/actions/workflows/play-listing.yml'];
  standalone.state = 'active';
  assert.equal(await dispatch(), false);
  assert.equal(s.incidents.controller.area, 'automatic');
  s.incidents.controller.seen = now;
  standalone.state = 'disabled_manually';
  g.routes['/environments/approved-rollout'].can_admins_bypass = true;
  assert.equal(await dispatch(), false);
  g.routes['/environments/approved-rollout'].can_admins_bypass = false;
  for (const drift of ['', 'invalid', source + ':7001:8002']) {
    process.env.APPLE_FIRST_CONTROLLER = drift;
    assert.equal(await dispatch(), false);
  }
  assert.equal(s.incidents.controller.seen, now);
  assert.equal(s.incidents.controller.status, 'pending');
  assert.equal(s.dispatched, undefined);
  assert.equal(sends.length, 0);
  process.env.APPLE_FIRST_CONTROLLER = automaticPin;
  assert.equal(await dispatch(), true);
  assert.equal(s.incidents.controller.status, 'resolved');
  assert.equal(sends.length, 1);
});

test('only a frozen, empty, separately pinned automatic gate can rehearse approve and reject', async () => {
  for (const decision of ['approve', 'reject']) {
    const g = rehearsalJob(decision, who.run_id, true);
    assert(await g.check());
    assert.equal(g.writes[0][2].environment_name, 'approved-rollout');
    assert.equal(g.writes[0][2].state, decision === 'approve' ? 'approved' : 'rejected');
    g.file.content = readFileSync(new URL('../../../' + rehearsal, import.meta.url)).toString('base64');
    await assert.rejects(g.check(), /workflow changed/);
    g.payload.environment = g.payload.deployment.environment = 'store-review';
    assert.equal(await g.check(), false);
    assert.equal(g.writes.length, 1);
  }
  const g = rehearsalJob('approve', who.run_id, true);
  process.env.GUARD_MODE = 'ship';
  assert.equal(await g.check(), false);
  process.env.GUARD_MODE = 'gate';
  process.env.APPLE_FIRST_CONTROLLER = automaticPin;
  assert.equal(await g.check(), false);
  assert.equal(g.writes.length, 0);
});

test('both controllers require distinct gates on the same revision and no conflicting mode', () => {
  state();
  assert.equal(appleFirstController(), null);
  for (const value of ['true', pin, source + ':4123:8001', source + ':7001:5678', head + ':7001:8001']) {
    process.env.APPLE_FIRST_CONTROLLER = value;
    assert.throws(appleFirstController);
  }
  process.env.APPLE_FIRST_CONTROLLER = automaticPin;
  assert.equal(appleFirstController().sha, source);
  for (const env of ['GITHUB_ROLLOUT_CONTROLLER', 'STORE_REVIEW_PROBE', 'APPLE_FIRST_PROBE', 'MANAGED_PLAY_REVIEW']) {
    process.env[env] = 'set';
    assert.throws(appleFirstController);
    delete process.env[env];
  }
});

async function pendingAutomatic() {
  const s = state();
  process.env.APPLE_FIRST_CONTROLLER = automaticPin;
  await opened(s);
  assert.deepEqual(submitOnly(s, who, report(), now + 6), { step: 'wait' });
  assert.equal(reviewLane(s), null);
  const row = s.releases[s.active];
  assert.equal(row.status, 'pending');
  assert.equal(row.phase, 'qualified');
  assert.equal(appleFirstAllowed(row), false);
  return { s, row };
}

async function submitApple() {
  const { s, row } = await pendingAutomatic();
  const consent = approve(row);
  releaseDecision(s, consent, now + 7);
  assert.throws(() => releaseDecision(s, consent, now + 7));
  assert(appleFirstAllowed(row));
  const w = job(12122);
  await opened(s, w);
  const result = submitOnly(s, w, report(), now + 8);
  assert.equal(result.step, 'submit-apple');
  assert.equal(result.identity, row.identity);
  assert.throws(() => submitOnly(s, w, report(), now + 8));
  assert.equal(reviewLane(s), null);
  return { s, row, consent };
}

function observe(s, id, apple, play, at = now + 9) {
  const w = job(id);
  const { watch, submission, requestReview } = planSignals(s, w, { protocol: 'watch-v1', rows: [] }, at);
  assert(watch && !submission && !requestReview);
  assert.equal(Boolean(watch.awaitingPlay), s.releases[s.active].phase !== 'submit-apple');
  const input = { identity: watch.identity, apple, play };
  const result = finishWatch(s, w, input, at);
  assert.throws(() => finishWatch(s, w, input, at));
  return result;
}

const files = { 'releases/releases.json': '{}' };
async function authorizeDelivery(s, id, revision = head) {
  const w = { ...job(id), sha: revision };
  const flags = planSignals(s, w, { rows: [], protocol: 'watch-v1' }, now);
  assert(flags.submission && flags.delivery && !flags.watch && !flags.requestReview);
  assert.throws(() => prepareReview(s, w, { ...preflight, evidence: { ...evidence, notes: 'different' } }, now + 1));
  assert.deepEqual(prepareReview(s, w, { ...preflight, files }, now + 2), { prepared: true });
  const g = github(s, w);
  await assert.rejects(g.admit(), /environment/);
  g.payload.environment = g.payload.deployment.environment = 'approved-rollout';
  await assert.rejects(g.admit(), /recipient/);
  g.jobs.at(-1).name = 'approved-rollout';
  const listingWorkflow = g.routes['/actions/workflows/play-listing.yml'];
  listingWorkflow.state = 'active';
  await assert.rejects(g.admit(), /separate Play/);
  listingWorkflow.state = 'disabled_manually';
  const recipient = g.routes['/environments/approved-rollout'];
  recipient.can_admins_bypass = true;
  await assert.rejects(g.admit(), /deployment rule/);
  recipient.can_admins_bypass = false;
  assert.equal(g.writes.length, 0);
  assert(await g.admit());
  assert.equal(g.writes[0][2].environment_name, 'approved-rollout');
  assert.throws(() => openSubmission(s, w, now + 5));
  const { candidate } = openSubmission(s, w, now + 5, true);
  assert.throws(() => openSubmission(s, w, now + 6, true));
  assert.throws(() => submitOnly(s, w, report('ready'), now + 6));
  const input = { ...report('ready'), action: 'deliver', identity: candidate.identity };
  if (candidate.phase !== 'submit-apple') Object.assign(input.snapshot.play, { state: 'live', 'live_build': candidate.build });
  if (candidate.rollout) Object.assign(input.snapshot.apple, { state: 'live', live: candidate.version, 'live_build': candidate.build });
  assert.throws(() => approvedStep(s, w, { ...input, identity: 'other' }, now + 6));
  assert.throws(() => approvedStep(s, w, { ...input, listing: hash }, now + 6));
  assert.throws(() => approvedStep(s, { ...w, 'run_attempt': '2' }, input, now + 6));
  assert.throws(() => approvedStep(s, w, input, now + 15 * 60000));
  return { w, input, take: () => approvedStep(s, w, input, now + 10) };
}

test('Apple-first defers only redundant reads and never treats them as Play evidence', async () => {
  const { s, row } = await submitApple();
  const approvedAt = row.approvedAt;
  const minute = 60000;
  const at = now + 9;
  const answer = (id, when, apple, play) =>
    finishWatch(s, job(id), { identity: row.identity, apple, play }, when);
  assert.equal(startWatch(s, job(12123), 'watch-v1', at).deferPlay, undefined);
  assert.throws(() => answer(12123, at, 'review', 'deferred'), /Invalid review/);
  assert.equal(answer(12123, at, 'review', 'absent').paused, false);
  for (let i = 1; i < 15; i++) {
    const when = at + i * 2 * minute;
    const id = 12123 + i;
    const target = startWatch(s, job(id), 'watch-v1', when);
    assert.equal(target.deferPlay, true);
    assert.throws(() => answer(id, when, 'ready', 'deferred'), /Invalid review/);
    assert.throws(() => answer(id, when, 'blocked', 'deferred'), /Invalid review/);
    assert.equal(answer(id, when, 'review', 'deferred').paused, false);
    assert.equal(row.observed.play, 'deferred');
    assert.equal(row.observed.playAbsentAt, at);
    assert(!row.appleReadyAt && !reviewLane(s) && !s.web);
  }
  const refresh = at + 30 * minute;
  assert.equal(startWatch(s, job(12138), 'watch-v1', refresh).deferPlay, undefined);
  assert.throws(() => answer(12138, refresh, 'review', 'deferred'), /Invalid review/);
  assert.equal(answer(12138, refresh, 'review', 'absent').paused, false);
  assert.equal(row.reviewMs, 30 * minute);
  const ready = refresh + 2 * minute;
  assert.equal(startWatch(s, job(12139), 'watch-v1', ready).deferPlay, true);
  assert.equal(answer(12139, ready, 'ready', 'absent').paused, false);
  assert.equal(row.appleReadyAt, ready);
  assert.equal(row.observed.playAbsentAt, undefined);
  assert.equal(row.approvedAt, approvedAt);
  assert.equal(row.phase, 'submit-apple');
  assert(!s.web && !row.rollout && !s.submission?.evidence);
});

test('an Apple-first retry requires both stores and rejects unexpected Play submissions', async () => {
  const { s, row } = await submitApple();
  observe(s, 12123, 'review', 'absent');
  const at = now + 120009;
  assert.equal(startWatch(s, job(12124), 'watch-v1', at).deferPlay, true);
  const input = { identity: row.identity, unavailable: true, failure: 'forbidden' };
  const { retryAt } = finishWatch(s, job(12124), input, at);
  assert.equal(startWatch(s, job(12125), 'watch-v1', retryAt).deferPlay, undefined);
  assert.throws(() => finishWatch(s, job(12125),
    { identity: row.identity, apple: 'review', play: 'deferred' }, retryAt), /Invalid review/);
  assert.equal(finishWatch(s, job(12125),
    { identity: row.identity, apple: 'ready', play: 'review' }, retryAt).paused, true);
  assert(!row.appleReadyAt && !appleFirstAllowed(row) && !s.web);
});

test('one owner approval gives one ordered action per protected job and no managed Play step', async () => {
  const { s, row } = await submitApple();
  const approvedAt = row.approvedAt;
  assert.equal(observe(s, 12123, 'review', 'absent').paused, false);
  assert.equal(reviewLane(s), null);
  assert.equal(observe(s, 12124, 'ready', 'absent', now + 120009).paused, false);
  assert.equal(row.reviewMs, 120000);
  assert.equal(watching(s), null);
  assert.throws(() => advance(s, { identity: row.identity }, now + 10));
  const play = await authorizeDelivery(s, 12125);
  assert.deepEqual(play.take(), { step: 'submit-play', identity: row.identity });
  assert.throws(play.take);
  assert.equal(reviewLane(s), null);
  assert(!s.web && !row.rollout);
  observe(s, 12126, 'ready', 'review');
  assert.equal(reviewLane(s), null);
  observe(s, 12127, 'ready', 'reported');
  assert(!s.web && !row.rollout && !row.rolloutRequest);
  const apple = await authorizeDelivery(s, 12128);
  assert.deepEqual(apple.take(), { step: 'release-apple', identity: row.identity });
  assert.throws(apple.take);
  assert.equal(row.rollout.at, approvedAt);
  observe(s, 12129, 'processing', 'reported');
  assert(!s.web && !reviewLane(s));
  observe(s, 12130, 'reported', 'reported');
  assert(!s.web);
  const web = await authorizeDelivery(s, 12131);
  assert.deepEqual(web.take(), { step: 'web', identity: row.identity });
  assert.throws(web.take);
  assert.equal(row.approvedAt, approvedAt);
  assert.equal(s.web, row.run);
  assert.equal(row.reviewOnly, false);
  const record = { action: 'record', identity: row.identity };
  assert.throws(() => approvedFiles(s, apple.w, record, now + 11));
  assert.deepEqual(approvedFiles(s, web.w, record, now + 11), files);
  assert.throws(() => approvedFiles(s, web.w, record, now + 12));
  row.phase = 'record';
  const stale = job(12132);
  const tip = 'f'.repeat(40);
  markDispatch(s, row.run, now);
  const flags = planSignals(s, stale, { rows: [], protocol: 'watch-v1' }, now);
  assert(flags.delivery && !flags.requestReview);
  const failed = { ...github(s, stale).run, status: 'completed', conclusion: 'failure' };
  assert(failedSubmission(s, failed, now + 5, tip));
  assert.equal(nextDispatch(s, now + 100000), true);
  const retry = await authorizeDelivery(s, 12133, tip);
  assert.equal(retry.take().step, 'record');
  assert.throws(retry.take);
  assert.equal(row.approvedAt, approvedAt);
  assert.equal(row.rollout.at, approvedAt);
  assert.equal(row.rolloutRequest, undefined);
  assert.equal(progress(s, now + 66)[0].publishOnPlay, undefined);
});

test('a stale automatic checkout repeats preflight on new main with the original approval and no release prompt', async () => {
  const next = 'e'.repeat(40);
  for (const stage of ['reserved', 'prepared']) {
    const { s, row } = await submitApple();
    const approvedAt = row.approvedAt;
    observe(s, 12123, 'ready', 'absent');
    const old = job(12124);
    markDispatch(s, row.run, now);
    const before = planSignals(s, old, { rows: [], protocol: 'watch-v1' }, now);
    assert(before.delivery && !before.requestReview);
    const g = github(s, old);
    if (stage === 'reserved') {
      const failed = { ...g.run, status: 'completed', conclusion: 'failure' };
      for (const tip of [undefined, head, 'invalid', '0'.repeat(40)]) {
        const copy = structuredClone(s);
        assert(failedSubmission(copy, failed, now + 5, tip));
        assert.equal(nextDispatch(copy, now + 100000), false);
      }
      assert(failedSubmission(s, failed, now + 5, next));
      assert(!failedSubmission(s, failed, now + 6, next));
    } else {
      prepareReview(s, old, { ...preflight, files }, now + 1);
      g.jobs.at(-1).name = 'approved-rollout';
      const expire = () => expireSubmission(structuredClone(s), now + 4, g.client('inspect'), g.client,
        (_, change) => change(s));
      assert.equal(await expire(), false);
      g.routes['/commits/main'].sha = next;
      const issued = s.submission.at;
      for (const at of [undefined, null, String(issued), 0, now + 5]) {
        s.submission.at = at;
        assert.equal(await expire(), false);
      }
      s.submission.at = issued;
      g.jobs.at(-1).name = 'reconcile';
      assert.equal(await expire(), false);
      g.jobs.at(-1).name = 'approved-rollout';
      assert.equal(await expire(), true);
      assert.deepEqual(g.writes.map(([, , body]) => [body.environment_name, body.state]),
        [['approved-rollout', 'rejected']]);
    }
    assert.equal(nextDispatch(s, now + 99999), false);
    assert.equal(nextDispatch(s, now + 100000), true);
    const alert = s.incidents['blocked-' + row.run];
    const hasAlert = (data, at) => Boolean(reserveNotices(structuredClone(data), null, at)
      ?.batch.some(item => item.id === alert.identity));
    assert.equal(hasAlert(s, now + 100000), false);
    assert.equal(hasAlert(s, alert.firstSeen + 5 * 60000), true);
    assert.equal(localNotice(s, owner, now + 100000).alert.count, 0);
    assert.equal(localNotice(s, owner, alert.firstSeen + 5 * 60000).alert.count, 1);
    assert.equal(alert.status, 'pending');
    const paused = structuredClone(s);
    paused.releases[row.run].pausedAt = now + 9;
    assert.equal(hasAlert(paused, now + 10), true);
    assert.throws(() => openSubmission(s, old, now + 7, true));
    const fresh = await authorizeDelivery(s, 12125, next);
    assert.equal(hasAlert(s, now + 110000), false);
    const second = structuredClone(s);
    const failure = { ...github(second, fresh.w).run, status: 'completed', conclusion: 'failure' };
    assert(failedSubmission(second, failure, now + 110001, next));
    assert.equal(hasAlert(second, now + 110002), true);
    assert.equal(fresh.w.sha, next);
    assert.equal(fresh.take().step, 'submit-play');
    assert.throws(fresh.take);
    assert.equal(hasAlert(s, alert.firstSeen + 6 * 60000), false);
    assert.equal(row.approvedAt, approvedAt);
    assert.equal(row.rolloutRequest, undefined);
  }
});

test('an opened or changed automatic candidate never gets the early checkout retry', async () => {
  const { s, row } = await submitApple();
  observe(s, 12123, 'ready', 'absent');
  markDispatch(s, row.run, now);
  const w = job(12124);
  planSignals(s, w, { rows: [], protocol: 'watch-v1' }, now);
  for (const mutate of [
    copy => copy.submission.stage = 'admitted', copy => copy.submission.stage = 'opened',
    copy => copy.submission.stage = 'used', copy => copy.submission.delivery = false,
    copy => copy.submission.controller.sha = 'e'.repeat(40),
    copy => copy.submission.controller.rule++, copy => copy.submission.controller.env++,
    copy => copy.releases[row.run].pausedAt = now, copy => copy.releases[row.run].build++,
    copy => copy.submission.subject = 'other',
  ]) {
    const copy = structuredClone(s);
    mutate(copy);
    const failure = { ...github(copy, w).run, status: 'completed', conclusion: 'failure' };
    assert(failedSubmission(copy, failure, now + 1, 'e'.repeat(40)));
    assert.equal(nextDispatch(copy, now + 100000), false);
    assert.equal(planSignals(copy, job(12125), { rows: [], protocol: 'watch-v1' }, now + 7).requestReview, false);
  }
});

test('the automatic decision is explicit, rotates on pause and covers every build input', async () => {
  const { s, row } = await pendingAutomatic();
  const [card] = await inboxReleases(s, () => assert.fail('Unexpected GitHub request'), () => now);
  assert.equal(card.playForm, undefined);
  const consent = approve(row);
  const alert = notices(reserveNotices(s, null, now + 7).batch);
  assert(alert.some(item => item.title.includes('1717') && item.body.includes('both stores and web')));
  for (const patch of [{ appleFirst: undefined }, { appleFirst: 'stale' }, { rollout: hash }, { listing: hash }, { play: {} }]) {
    assert.throws(() => releaseDecision(s, { ...consent, ...patch }, now + 7));
  }
  releaseDecision(s, consent, now + 7);
  for (const change of [r => r.build++, r => r.attempt++, r => r.approvedAt++, r => r.approvedBy++,
    r => r.web = 'other', r => r.archive = 'other', r => r.startup = 'other', r => r.ipa = 'other',
    r => r.aab = 'other', r => r.store.play.de += '!', r => r.store.app_store.en += '!', r => r.notes = 'changed']) {
    const copy = structuredClone(row);
    change(copy);
    assert.equal(appleFirstAllowed(copy), false);
  }
  process.env.APPLE_FIRST_CONTROLLER = source + ':7001:8002';
  assert.equal(reviewLane(s), null);
  delete process.env.APPLE_FIRST_CONTROLLER;
  assert.equal(reviewLane(s), null);
  assert.throws(() => advance(s, { identity: row.identity }, now + 20));
  process.env.APPLE_FIRST_CONTROLLER = automaticPin;
  releaseDecision(s, { action: 'pause', identity: row.identity }, now + 21);
  assert.throws(() => releaseDecision(s, consent, now + 22));
  releaseDecision(s, approve(row), now + 23);
  assert(appleFirstAllowed(row));
});

test('only the exact preview digest can be included and a held candidate can never opt in retroactively', () => {
  const s = state();
  const { sha256, ...c } = listing;
  const target = { ...s.queued, ...c };
  const proposal = { ...evidence, commits: [c.sha] };
  const legacy = structuredClone(s);
  const previous = offer(legacy, target, proposal, now);
  process.env.APPLE_FIRST_CONTROLLER = automaticPin;
  assert.throws(() => releaseDecision(legacy, { action: 'approve', identity: previous.identity, listing: sha256 }, now + 1));
  const row = offer(s, target, proposal, now);
  const body = approve(row);
  assert.throws(() => releaseDecision(s, body, now + 1));
  assert.throws(() => releaseDecision(s, { ...body, listing: hash }, now + 1));
  releaseDecision(s, { ...body, listing: sha256 }, now + 2);
  assert(appleFirstAllowed(row));
  assert.equal(row.listing, sha256);
});

test('a late read, cancellation, crash or store drift cannot advance or repeat a store write', async () => {
  const { s, row, consent } = await submitApple();
  const probe = startWatch(s, job(12123), 'watch-v1', now + 10);
  releaseDecision(s, { action: 'pause', identity: row.identity }, now + 11);
  assert.throws(() => finishWatch(s, job(12123), { ...probe, apple: 'ready', play: 'absent' }, now + 12));
  assert.throws(() => releaseDecision(s, consent, now + 12));
  releaseDecision(s, approve(row), now + 13);
  assert.equal(reviewLane(s), null);
  assert(watching(s));
  for (const [apple, play] of [['blocked', 'absent'], ['ready', 'review'], ['review', 'managed']]) {
    const copy = structuredClone(s);
    assert(observe(copy, 12124, apple, play).paused);
    assert(!reviewLane(copy) && !watching(copy));
  }
  observe(s, 12124, 'ready', 'absent');
  const g = await authorizeDelivery(s, 12125);
  s.incidents.crash = { kind: 'error', status: 'pending', version: row.version, build: row.build };
  assert.throws(g.take);
  delete s.incidents.crash;
  assert.equal(g.take().step, 'submit-play');
  assert.equal(reviewLane(s), null);
  const copy = structuredClone(s);
  assert(observe(copy, 12126, 'ready', 'absent', now + 31 * 60000).paused);
  releaseDecision(copy, approve(copy.releases[copy.active]), now + 32 * 60000);
  assert(!reviewLane(copy) && watching(copy));
  for (const [apple, play] of [['ready', 'managed'], ['ready', 'blocked'], ['review', 'reported']]) {
    const interrupted = structuredClone(s);
    assert(observe(interrupted, 12126, apple, play).paused);
    assert(!reviewLane(interrupted) && !watching(interrupted));
  }
  observe(s, 12126, 'ready', 'reported');
  const apple = await authorizeDelivery(s, 12127);
  for (const mutation of [v => v.play.state = 'blocked', v => v.play.state = 'managed',
    v => v.play.live_build--, v => v.apple.state = 'review', v => v.apple.live_build++]) {
    const changed = structuredClone(s);
    const input = structuredClone(apple.input);
    mutation(input.snapshot);
    assert.deepEqual(approvedStep(changed, apple.w, input, now + 10), { step: 'blocked' });
    assert(!changed.web && !reviewLane(changed) && !watching(changed));
    assert.equal(changed.releases[changed.active].phase, 'submit-play');
  }
  assert.equal(apple.take().step, 'release-apple');
  observe(s, 12128, 'reported', 'reported');
  const web = await authorizeDelivery(s, 12129);
  web.input.snapshot.apple.live_build--;
  assert.deepEqual(web.take(), { step: 'blocked' });
  assert(!s.web);
});
