import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import process from 'node:process';
import { zipSync } from 'fflate';
import { testedCandidate } from '../../../scripts/release/candidate.mjs';
import { advance, candidate, canReplaceInternal, gateFor, nextStep, offer, planWork, recoverRelease, releaseDecision,
  validateManifest, verifyObservation } from '../lib/publication.mjs';
import { blocked, clearBlocked, markDispatch, nextDispatch, retryCheckout, reviewSignal } from '../lib/attention.mjs';
import { tickAuth } from '../api/tick.js';
import { validateRecord } from '../lib/record.mjs';
import { owner, repoId } from '../lib/github.mjs';
import listing from '../lib/store-listing.json' with { type: 'json' };
import { playContext, scope } from '../lib/rollout.mjs';
import { verifyListing } from '../lib/listing.mjs';

const from = 'a'.repeat(40);
const sha = 'b'.repeat(40);
const checksum = '1'.repeat(64);
const build = { sha, purchases: false, version: '1.0.5', build: 1800, ipa: checksum, startup: checksum, web: checksum, aab: checksum,
  artifact: '6789', run: '23456', attempt: '1' };
const run = { id: 23456, 'workflow_id': 393725273, path: '.github/workflows/release.yml',
  repository: { id: repoId }, 'head_repository': { id: repoId }, 'head_branch': 'main', event: 'workflow_run',
  conclusion: 'success', status: 'completed', 'run_attempt': 1 };
const archive = { id: 6789, expired: false, name: 'web-1', digest: 'sha256:' + checksum };

function originalRelease(patch = {}) {
  const pair = { ...build, version: '1.0.10', build: 1803, purchases: true, run: '52875532823', attempt: '1',
    sha: 'a41abb388d79a6ae6d0ac6d00be8ff0e2996b2a9', ...patch };
  const release = { ...run, id: Number(pair.run), 'run_attempt': Number(pair.attempt), 'head_sha': pair.sha };
  const push = { ...release, event: 'push', 'workflow_id': 393139098, 'created_at': '2026-12-30T12:00:00Z' };
  const jobs = ['select', 'Internal ' + pair.sha + ' both true', 'plan', 'ios', 'android-build', 'android',
    'web', 'Uploaded ' + pair.sha, 'report'].map(name => ({ name, conclusion: 'success',
      'run_id': release.id, 'run_attempt': release.run_attempt, 'head_sha': pair.sha }));
  const zip = Buffer.from(zipSync({ 'candidate.json': Buffer.from(JSON.stringify(pair)) }));
  const receipt = { name: 'candidate-' + pair.attempt, id: 45, expired: false, 'size_in_bytes': zip.length,
    digest: 'sha256:' + createHash('sha256').update(zip).digest('hex') };
  const web = { ...archive, name: 'web-' + pair.attempt };
  const read = path => {
    if (path === '/actions/runs/' + pair.run) return release;
    if (path.endsWith('/artifacts?per_page=100')) return { artifacts: [receipt, web] };
    if (path.includes('/jobs?')) return { jobs };
    if (path === '/commits/main') return { sha: pair.sha };
    if (path.startsWith('/compare/' + pair.sha + '...' + pair.sha)) return { status: 'identical' };
    if (path.includes('event=push&branch=main&head_sha=' + pair.sha)) return { 'workflow_runs': [push] };
    assert.fail(path);
  };
  read.artifact = () => 'data:application/zip;base64,' + zip.toString('base64');
  const direct = action => testedCandidate(pair.run, String(pair.build), read, () => pair, action);
  return { pair, push, jobs, direct, guard: () => candidate(pair.run, read) };
}

test('only the in-flight 1803 attempt can advance with its original nine Release jobs', async () => {
  const { pair, push, jobs, direct, guard } = originalRelease();
  for (const action of ['health', 'submit', 'rollout', 'publish', 'reconcile']) {
    assert.equal((await direct(action)).sha, pair.sha);
  }
  const row = await guard();
  assert.equal(row.verification, undefined);
  const last = { sha: from, version: '1.0.9', build: 1770 };
  const observe = patch => verifyObservation({ last }, { ...row, from, ...patch }, {
    quality: true, apple: 'ready', play: 'live', snapshot: {
      apple: { state: 'ready', live: last.version, 'live_build': last.build },
      play: { state: 'live', 'live_build': pair.build },
    },
  }, false);
  observe({});
  assert.throws(() => observe({ verification: 'wrong' }), /Missing CI verification/);
  for (const patch of [{ run: '52875532824' }, { attempt: '2' }, { version: '1.0.11' }, { build: 1804 }, { sha }, { purchases: false }]) {
    const other = originalRelease(patch);
    await assert.rejects(other.direct('rollout'), /Verify|purchase-enabled/);
    await assert.rejects(other.guard(), /successful job/);
    assert.throws(() => observe(patch), /Missing CI verification/);
  }
  for (const item of [push, ...jobs.slice(2, -1)]) {
    item.conclusion = 'failure';
    await assert.rejects(direct('rollout'), /green push CI|successful job/);
    await assert.rejects(guard(), /trusted CI|successful job/);
    item.conclusion = 'success';
  }
  jobs.push({ ...jobs[0], name: 'Verify ' + pair.sha + ' / ci-ok', conclusion: 'failure' });
  await assert.rejects(direct('rollout'), /Verify/);
  await assert.rejects(guard(), /successful job/);
});

test('protect the selected Play bundle until Play acknowledges that exact submission', () => {
  const row = { ...build, status: 'pending', phase: 'qualified' };
  const state = { releases: { [row.run]: row }, active: row.run };
  assert(canReplaceInternal({ releases: {} }));
  assert(canReplaceInternal(state)); // An ordinary unapproved, replaceable offer.
  assert.throws(() => canReplaceInternal({ ...state, active: '9999' }), /active release/);
  assert.throws(() => canReplaceInternal({ ...state, releases: { [row.run]: { ...row, run: '1' } } }));
  assert(!canReplaceInternal({ releases: {}, queued: listing }));
  assert(!canReplaceInternal({ active: listing.run, releases: {
    [listing.run]: { ...listing, phase: 'qualified', status: 'pending' },
  } }));
  for (const change of [{ appleFirst: {} }, { pausedAt: 1 }, { status: 'approved' }, { approvedAt: 1 }]) {
    assert(!canReplaceInternal({ ...state, releases: { [row.run]: { ...row, ...change } } }));
  }
  Object.assign(row, { status: 'approved', approvedAt: 10, phase: 'submit-apple', attemptedAt: 11 });
  assert(!canReplaceInternal(state));
  row.phase = 'submit-play';
  assert(!canReplaceInternal(state));
  for (const play of ['absent', 'blocked', 'unknown', undefined]) {
    row.observed = { play, at: 12 };
    assert(!canReplaceInternal(state));
  }
  for (const play of ['review', 'managed', 'live']) {
    row.observed = { play, at: 12 };
    assert(canReplaceInternal(state));
    for (const change of [{ pausedAt: 13 }, { retryRequired: true }, { retryAllowed: 'submit-play' }]) {
      assert(!canReplaceInternal({ ...state, releases: { [row.run]: { ...row, ...change } } }));
    }
    row.observed.at = 10;
    assert(!canReplaceInternal(state));
  }
  row.phase = 'web';
  assert(canReplaceInternal(state));
});

test('recover a missed Release receipt once without trusting a listing or reopening an older decision', async () => {
  const now = Date.now();
  const fresh = { ...run, 'updated_at': new Date(now).toISOString() };
  const events = [];
  const read = path => {
    if (path === '/actions/workflows/393725273/runs?branch=main&status=success&per_page=5') {
      return { 'workflow_runs': [{ ...fresh, id: 999, 'head_repository': { id: 4 } },
        { ...fresh, id: 998, 'updated_at': new Date(now - 90000000).toISOString() },
        { ...fresh, id: 997 }, fresh] };
    }
    if (path === '/actions/runs/997/artifacts?name=candidate-1&per_page=1') return { artifacts: [] };
    assert.equal(path, '/actions/runs/23456/artifacts?name=candidate-1&per_page=1');
    return { artifacts: [{ name: 'candidate-1', expired: false }] };
  };
  const enqueue = key => { events.push(key); return key; };
  assert.equal(await recoverRelease({ releases: {} }, read, enqueue, now), build.run);
  for (const previous of [{ queued: build }, { last: build }, { releases: { [build.run]: { status: 'rejected' } } }]) {
    await recoverRelease({ releases: {}, ...previous }, read, enqueue, now);
  }
  assert.deepEqual(events, [build.run]);
  await assert.rejects(() => recoverRelease({ releases: {} }, read, () => { throw new Error('Bad receipt'); }, now));
});
const evidence = { from, commits: [sha], notes: checksum, store: {
  app_store: { de: 'Korrektur.', en: 'Fixed offline sync.' }, play: { de: 'Korrektur.', en: 'Fixed sync.' } } };
const state = () => ({ firstRelease: 42, requests: { 3: { previous: 'approved', merged: sha } },
  releases: {}, incidents: {}, last: { sha: from, build: 1701 } });
const clock = 1765539000000;
const input = (row, apple, play) => ({ identity: row.identity, quality: true, notes: row.notes, apple, play });
function hold(t, row) {
  process.env.MANAGED_PLAY_REVIEW = row.identity + ':' + clock;
  process.env.GUARD_MODE = 'ship';
  t.after(() => {
    delete process.env.MANAGED_PLAY_REVIEW;
    delete process.env.GUARD_MODE;
  });
}
function approveRollout(s, row, now) {
  releaseDecision(s, { action: 'approve', identity: row.identity, rollout: row.rolloutRequest.challenge }, now);
}

test('one reviewed listing binds both store submissions, even for an already qualified build', () => {
  const { sha256, ...target } = listing;
  const data = state();
  const c = { ...build, ...target };
  const row = offer(data, c, { ...evidence, commits: [c.sha] }, clock);
  assert.equal(row.status, 'pending');
  assert.match(row.attention.join(' '), /listings/);
  // An old inbox or submitter may have no listing plan at all.
  row.attention = [];
  const decision = { action: 'approve', identity: row.identity };
  const observation = { context: playContext(row), at: clock };
  for (const digest of [undefined, 'f'.repeat(64)]) {
    assert.throws(() => releaseDecision(data, { ...decision, listing: digest }, clock, observation), /current listing/);
  }
  const before = scope(row);
  releaseDecision(data, { ...decision, listing: sha256 }, clock, observation);
  assert.equal(scope(row), before);
  assert.equal(row.listing, sha256);
  for (const [apple, grant] of [['draft', 'submit-apple'], ['ready', 'submit-play']]) {
    const request = input(row, apple, 'absent');
    for (const changed of [undefined, 'f'.repeat(64)]) {
      assert.throws(() => advance(structuredClone(data), { ...request, listing: changed }, clock + 1), /Store files/);
    }
    assert.equal(advance(data, { ...request, listing: sha256 }, clock + 1).step, grant);
  }
  const held = { ...input(row, 'ready', 'managed'), listing: sha256 };
  assert.equal(advance(data, held, clock + 2).step, 'blocked');
  assert.ok(row.rolloutRequest);
  assert.throws(() => verifyListing(row, sha256));
  verifyListing(row, sha256, 'pending');
  assert.throws(() => verifyListing(row, checksum, 'pending'));
  process.env.GUARD_MODE = 'ship';
  try {
    releaseDecision(data, { ...decision, listing: sha256, rollout: row.rolloutRequest.challenge }, clock + 3);
    for (const [apple, step] of [['ready', 'release-apple'], ['live', 'web']]) {
      const request = input(row, apple, 'live');
      assert.throws(() => advance(data, request, clock + 4), /Store files/);
      assert.equal(advance(data, { ...request, listing: sha256 }, clock + 4).step, step);
    }
  } finally { delete process.env.GUARD_MODE; }
  for (const change of [{ run: '1' }, { attempt: '3' }, { sha }, { version: '1.0.9' },
    { listing: 'f'.repeat(64) }, { build: row.build + 1 }]) {
    assert.throws(() => scope({ ...row, ...change }), /Listing plan changed/);
  }
});

test('a later tester upload cannot replace a pending listing, even with a late offer', () => {
  const { sha256, ...target } = listing;
  const data = state();
  const row = offer(data, { ...build, ...target }, { ...evidence, commits: [target.sha] }, clock);
  row.attention = []; // Already pending before the listing plan was deployed.
  const next = { ...build, version: target.version, build: target.build + 1 };
  data.queued = next;
  assert.equal(planWork(data), null);
  assert.equal(nextDispatch(data, clock), false);
  assert.equal(offer(data, next, evidence, clock + 1), row);
  assert.equal(data.releases[next.run], undefined);
  assert.equal(row.status, 'pending');
  const rejected = structuredClone(data);
  releaseDecision(rejected, { action: 'reject', identity: row.identity }, clock + 2);
  assert.equal(planWork(rejected).run, next.run);
  assert.equal(offer(rejected, next, evidence, clock + 3).listing, undefined);
  releaseDecision(data, { action: 'approve', identity: row.identity, listing: sha256 }, clock + 2,
    { context: playContext(row), at: clock });
  assert.equal(planWork(data).run, row.run);
  assert.equal(planWork(data, next.run), null);
  assert.equal(data.queued, next);
});

test('regular pending builds remain replaceable, but a live version cannot be offered again', () => {
  const data = state();
  const old = offer(data, build, { ...evidence, exception: true }, clock);
  assert.equal(old.status, 'pending');
  data.queued = { ...build, run: '23457', build: build.build + 1 };
  assert.equal(planWork(data).run, data.queued.run);
  assert.equal(offer(data, data.queued, evidence, clock + 1).run, data.queued.run);
  assert.equal(old.status, 'superseded');
  const finished = state();
  finished.last = build;
  assert.throws(() => offer(finished, data.queued, evidence, clock + 2), /Stale release/);
});

test('a successful Release job, exact attempt, repository and matching web artifact are mandatory', () => {
  assert.deepEqual(validateManifest(build, run, archive), { ...build, archive: checksum });
  for (const changes of [{ 'workflow_id': 123 }, { 'run_attempt': 2 }, { 'head_branch': 'test' },
    { 'head_repository': { id: 998 } }, { event: 'pull_request' }, { conclusion: 'cancelled' }]) {
    assert.throws(() => validateManifest(build, { ...run, ...changes }, archive));
  }
  for (const changes of [{ expired: true }, { name: 'web-2' }, { digest: 'bad' }, { id: 321 }]) {
    assert.throws(() => validateManifest(build, run, { ...archive, ...changes }));
  }
  for (const changes of [{ purchases: 'true' }, { purchases: undefined }, { version: 'foo' }, { sha: 'main' }, { build: -1 }, { ipa: '' }, { aab: null }, { startup: undefined }]) {
    assert.throws(() => validateManifest({ ...build, ...changes }, run, archive));
  }
});

test('owner decisions bind exact scope, store notes, revision and build with no approval on read', t => {
  const s = state();
  delete s.firstRelease;
  const row = offer(s, build, evidence, clock);
  assert.equal(row.status, 'pending');
  assert.throws(() => advance(s, input(row, 'draft', 'absent'), clock));
  const decision = { identity: row.identity, action: 'acknowledge' };
  releaseDecision(s, decision, clock);
  assert.equal(row.status, 'pending');
  assert.throws(() => releaseDecision(s, { ...decision, identity: 'old', action: 'approve' }, clock));
  hold(t, row);
  releaseDecision(s, { ...decision, action: 'approve' }, clock);
  assert.equal(row.approvedBy, owner);
  assert.throws(() => offer(s, build, { ...evidence, notes: '0'.repeat(64) }, clock));
  assert.throws(() => advance(s, { ...input(row, 'draft', 'absent'), quality: false }, clock));
  assert.throws(() => advance(s, { ...input(row, 'draft', 'absent'), notes: 'other' }, clock));
  assert.equal(advance(s, input(row, 'draft', 'absent'), clock).step, 'submit-apple');
});

test('the first publication, unknown commits, sensitive paths and changed history require signoff', () => {
  assert.deepEqual(gateFor(state(), build, evidence), []);
  for (const changes of [{ exception: true }, { commits: [from, sha] }, { from: sha }]) {
    assert.equal(gateFor(state(), build, { ...evidence, ...changes }).length, 1);
  }
  assert.throws(() => gateFor(state(), build, { ...evidence, commits: [from] }));
  assert.throws(() => offer(state(), { ...build, build: 1701 }, evidence, clock));
});

test('review → owner rollout → full Play rollout → manual Apple release → staged web → record, with stale API reads', t => {
  const s = state();
  const row = offer(s, build, evidence, clock);
  hold(t, row);
  assert.equal(row.status, 'authorized');
  let now = clock;
  for (const [a, p, expected] of [['draft', 'absent', 'submit-apple'], ['draft', 'absent', 'wait'],
    ['review', 'absent', 'wait'], ['ready', 'absent', 'submit-play'], ['ready', 'absent', 'wait'],
    ['ready', 'review', 'wait'], ['ready', 'managed', 'blocked'], ['ready', 'managed', 'wait'],
    ['ready', 'live', 'release-apple'], ['ready', 'live', 'wait'],
    ['processing', 'live', 'wait'], ['live', 'live', 'web']]) {
    now += 240000;
    assert.equal(advance(s, input(row, a, p), now).step, expected);
    if (expected === 'blocked') approveRollout(s, row, now + 1);
    if (expected !== 'web') assert.equal(s.web, undefined);
  }
  assert.equal(s.web, build.run);
  assert(row.reviewMs > 0);
  row.phase = 'record';
  assert.equal(advance(s, input(row, 'live', 'live'), now).step, 'record');
  assert.equal(advance(s, input(row, 'draft', 'absent'), now).step, 'blocked');
  assert.equal(row.status, 'pending');
});

test('only a fresh private observation on the owner-approved candidate can overlap reviews', t => {
  const s = state();
  delete s.firstRelease;
  const row = offer(s, build, evidence, clock);
  const check = input(row, 'review', 'absent');
  const proof = row.identity + ':' + clock;
  t.after(() => { delete process.env.MANAGED_PLAY_REVIEW; });
  process.env.MANAGED_PLAY_REVIEW = proof;
  releaseDecision(s, { action: 'approve', identity: row.identity }, clock);
  for (const apple of ['review', 'ready']) {
    assert.equal(advance(structuredClone(s), { ...check, apple }, clock).step, 'blocked');
  }
  assert.equal(advance(s, input(row, 'draft', 'absent'), clock).step, 'submit-apple');
  for (const invalid of ['', 'true', 'a'.repeat(64) + ':' + clock, proof + '0',
    row.identity + ':' + (clock + 1), row.identity + ':' + (clock - 30 * 60000)]) {
    process.env.MANAGED_PLAY_REVIEW = invalid;
    const copy = structuredClone(s);
    assert.equal(advance(copy, { ...check, parallel: true, managed: proof }, clock).step, 'blocked');
    assert.equal(copy.releases[copy.active].status, 'pending');
  }
  process.env.MANAGED_PLAY_REVIEW = proof;
  row.approvedBy++;
  assert.equal(advance(s, check, clock).step, 'wait');
  row.approvedBy = owner;
  row.status = 'authorized';
  assert.equal(advance(s, check, clock).step, 'wait');
  row.status = 'approved';
  assert.equal(advance(s, check, clock).step, 'submit-play');
  assert.equal(advance(s, check, clock + 1).step, 'wait');
  delete process.env.MANAGED_PLAY_REVIEW;
  assert.equal(advance(s, input(row, 'review', 'review'), clock + 2).step, 'wait');
  assert.equal(advance(s, input(row, 'review', 'managed'), clock + 3).step, 'wait');
  assert.equal(advance(s, input(row, 'ready', 'managed'), clock + 4).step, 'blocked');
  assert.equal(row.status, 'pending');
  assert.match(row.attention[0], /Both stores approved/);
  assert.equal(s.web, undefined);
  assert.throws(() => advance(s, input(row, 'ready', 'live'), clock + 5));
  assert.throws(() => releaseDecision(s, { action: 'approve', identity: row.identity }, clock + 6));
  hold(t, row);
  delete process.env.MANAGED_PLAY_REVIEW;
  approveRollout(s, row, clock + 6);
  assert.equal(advance(s, input(row, 'ready', 'live'), clock + 7).step, 'release-apple');
  assert.equal(advance(s, input(row, 'live', 'live'), clock + 8).step, 'web');
});

test('an unexpected Play review, early publication or rejection never releases Apple or web', t => {
  for (const [apple, play] of [['review', 'review'], ['ready', 'review'], ['review', 'managed'], ['ready', 'managed'],
    ['review', 'live'], ['blocked', 'managed'], ['ready', 'blocked'], ['draft', 'managed']]) {
    const s = state();
    const row = offer(s, build, evidence, clock);
    hold(t, row);
    advance(s, input(row, 'draft', 'absent'), clock);
    assert.equal(advance(s, input(row, apple, play), clock + 1).step, 'blocked');
    assert.equal(row.status, 'pending');
    assert.equal(s.web, undefined);
  }
});

test('a missing acknowledgement, managed publishing, partial rollout or rejection pauses instead of replaying', t => {
  const s = state();
  const row = offer(s, build, evidence, clock);
  const grant = input(row, 'draft', 'absent');
  hold(t, row);
  advance(s, grant, clock);
  assert.equal(advance(s, grant, clock + 31 * 60000).step, 'blocked');
  assert.throws(() => advance(s, grant, clock + 32 * 60000));
  assert.equal(nextStep('ready', 'managed'), 'managed');
  for (const [a, p] of [['live', 'absent'], ['unknown', 'review'], ['blocked', 'live'], ['ready', 'blocked']]) {
    assert.equal(nextStep(a, p), 'blocked');
  }
});
test('new candidates only replace work which has not been submitted', t => {
  const s = state();
  const row = offer(s, build, evidence, clock);
  const newer = { ...build, run: '23457', build: 1801 };
  hold(t, row);
  advance(s, input(row, 'draft', 'absent'), clock);
  assert.equal(offer(s, newer, evidence, clock).run, build.run);
  assert.equal(s.queued.build, 1801);
  assert.equal(s.active, build.run);
});
test('the public record may only append the exact tested version and retire its own drafts', () => {
  const base = { releases: [{ version: '1.0.4', sha: from }] };
  const row = { ...build, from, store: evidence.store };
  const entry = { sha, version: '1.0.5', build: 1800, channel: 'public', 'previous_sha': from,
    changelog: { store: row.store }, stores: { web: true, 'app_store': true, play: true } };
  const files = { 'releases/releases.json': JSON.stringify({ releases: [...base.releases, entry] }) };
  assert.equal(validateRecord(row, base, files).length, 1);
  assert.throws(() => validateRecord({ ...row, build: 1801 }, base, files));
  assert.throws(() => validateRecord({ ...row, store: { ...row.store, play: { de: 'Edited', en: 'Edited' } } }, base, files));
  assert.throws(() => validateRecord({ ...row, from: sha }, base, files));
  assert.throws(() => validateRecord(row, base, { ...files, 'releases/changelog/2.0.0.json': null }));
  assert.throws(() => validateRecord(row, base, { ...files, '.github/workflows/release.yml': 'oops' }));
});
test('a checkout superseded during review gets one early fresh preflight and no new authority', () => {
  const s = state();
  s.queued = { ...build };
  markDispatch(s, build.run, clock);
  blocked(s, build.run, '50233', clock);
  const who = { 'run_id': '50234', 'run_attempt': '1', 'event_name': 'repository_dispatch', 'actor_id': '371076044', sha: from };
  for (const patch of [{ sha }, { 'run_attempt': '2' }, { 'actor_id': '1' }, { 'event_name': 'workflow_dispatch' }]) {
    retryCheckout(s, build.run, { ...who, ...patch }, sha);
  }
  retryCheckout(s, build.run, who, 'unknown');
  retryCheckout(s, build.run, who, '0'.repeat(40));
  retryCheckout(s, '789', who, sha);
  for (const patch of [{ pausedAt: clock }, { retryRequired: true }, { retryAllowed: 'submit-apple' },
    { rollout: { github: true } }, { lastJob: '50234-1' }]) {
    s.queued = { ...build, ...patch };
    retryCheckout(s, build.run, who, sha);
  }
  s.queued = { ...build };
  assert(!nextDispatch(s, clock + 600000));
  retryCheckout(s, build.run, who, sha);
  assert(!nextDispatch(s, clock + 99000));
  assert(nextDispatch(s, clock + 100000));
  markDispatch(s, build.run, clock + 100000);
  retryCheckout(s, build.run, { ...who, 'run_id': '50235' }, sha);
  assert(!nextDispatch(s, clock + 700000));
  assert(nextDispatch(s, clock + 1000000));
  assert.deepEqual(s.queued, build);
  assert.equal(s.incidents['blocked-' + build.run].status, 'pending');
});

test('tick only starts real work, throttles retries and records failure without a new grant', () => {
  const secret = 'x'.repeat(40);
  assert(tickAuth('Bearer ' + secret, secret));
  assert(!tickAuth('Bearer other', secret));
  assert(!tickAuth('Bearer undefined', undefined));
  const s = state();
  assert(!nextDispatch(s, clock));
  s.queued = build;
  assert(nextDispatch(s, clock));
  markDispatch(s, build.run, clock);
  assert(!nextDispatch(s, clock + 1000));
  assert(nextDispatch(s, clock + 120000));
  s.queued = { ...build, attemptedAt: clock - 30 * 60000, observed: { apple: 'review', play: 'absent' } };
  assert(!nextDispatch(s, clock + 120000));
  assert(nextDispatch(s, clock + 240000));
  blocked(s, build.run, '50233', clock);
  const row = s.incidents['blocked-' + build.run];
  blocked(s, build.run, '50234', clock);
  assert.equal(row.job, '50233');
  assert(!nextDispatch(s, clock + 600000));
  assert.throws(() => reviewSignal(s, { identity: row.identity, action: 'approve' }, clock));
  assert.equal(row.status, 'pending');
  clearBlocked(s, build.run);
  assert(nextDispatch(s, clock + 600000));
});

test('all four owner-visible notes are mandatory and immutable', () => {
  const s = state();
  const row = offer(s, build, evidence, clock);
  assert.deepEqual(row.store, evidence.store);
  assert.throws(() => offer(s, build, { ...evidence, store: {} }, clock));
  assert.throws(() => offer(state(), build, { ...evidence, store: { play: { en: 'text' } } }, clock));
});

test('an acknowledged retry preserves the advanced phase even after Play has gone live', t => {
  const s = state();
  const row = offer(s, build, evidence, clock);
  hold(t, row);
  assert.equal(advance(s, input(row, 'draft', 'absent'), clock).step, 'submit-apple');
  assert.equal(advance(s, input(row, 'ready', 'absent'), clock + 1).step, 'submit-play');
  assert.equal(advance(s, input(row, 'ready', 'managed'), clock + 2).step, 'blocked');
  approveRollout(s, row, clock + 3);
  const grant = input(row, 'ready', 'live');
  assert.equal(advance(s, grant, clock + 4).step, 'release-apple');
  const later = clock + 31 * 60000;
  assert.equal(advance(s, grant, later).step, 'blocked');
  assert.equal(row.phase, 'release-apple');
  assert.throws(() => releaseDecision(s, { action: 'approve', identity: row.identity }, later + 1));
  releaseDecision(s, { action: 'approve', identity: row.identity, resume: row.resume }, later + 1);
  assert.equal(advance(s, grant, later + 2).step, 'release-apple');
  assert.equal(advance(s, grant, later + 3).step, 'wait');
  assert.equal(advance(s, input(row, 'ready', 'absent'), later + 4).step, 'blocked');
});

test('stopping an unsubmitted release retires it, a submitted build stays paused and recoverable', t => {
  const s = state();
  delete s.firstRelease;
  const row = offer(s, build, evidence, clock);
  const decision = { identity: row.identity, action: 'reject' };
  releaseDecision(s, decision, clock);
  assert.equal(s.active, undefined);
  assert.equal(row.status, 'rejected');
  const next = state();
  const live = offer(next, build, evidence, clock);
  hold(t, live);
  advance(next, input(live, 'draft', 'absent'), clock);
  advance(next, input(live, 'blocked', 'absent'), clock + 1);
  releaseDecision(next, decision, clock + 2);
  assert.equal(live.status, 'pending');
  assert.equal(live.pausedAt, clock + 2);
  assert.throws(() => advance(next, input(live, 'ready', 'absent'), clock + 3));
  releaseDecision(next, { identity: live.identity, action: 'approve' }, clock + 4);
  assert.equal(live.pausedAt, undefined);
  assert.equal(advance(next, input(live, 'ready', 'absent'), clock + 5).step, 'submit-play');
});

test('enabling purchases needs a fresh launch check and an explicit decision before the first submission', t => {
  const s = state();
  const paid = { ...build, purchases: true };
  s.queued = build;
  assert.equal(planWork(s).launchPrices, false);
  s.queued = paid;
  assert.equal(planWork(s).launchPrices, true);
  const proposed = offer(s, paid, evidence, clock);
  delete s.queued;
  assert.equal(proposed.status, 'pending');
  assert.match(proposed.attention.join(' '), /Enable purchase support/);
  assert.throws(() => offer(s, build, evidence, clock));
  hold(t, proposed);
  releaseDecision(s, { action: 'approve', identity: proposed.identity }, clock + 1);
  assert.equal(planWork(s).launchPrices, true);
  advance(s, input(proposed, 'draft', 'absent'), clock + 2);
  assert.equal(planWork(s).launchPrices, false);
  const previouslyPaid = state();
  previouslyPaid.last.purchases = true;
  previouslyPaid.queued = paid;
  assert.equal(planWork(previouslyPaid).launchPrices, false);
  assert.deepEqual(gateFor(previouslyPaid, paid, evidence), []);
  assert.match(gateFor(previouslyPaid, build, evidence).join(' '), /Disable purchase support/);
});
