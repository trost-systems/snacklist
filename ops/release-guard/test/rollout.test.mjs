import process from 'node:process';
import { strict as assert } from 'node:assert';
import { test, afterEach } from 'node:test';
import { owner } from '../lib/github.mjs';
import { heldByPlay, playContext, requestRollout, rolloutAllowed } from '../lib/rollout.mjs';
import { advance, offer, releaseDecision, pushWeb } from '../lib/publication.mjs';
import { progress } from '../lib/progress.mjs';
import { notices, recordNotices, reserveNotices } from '../lib/notify.mjs';
import { pendingPlay } from '../lib/workflow-reviews.mjs';

const now = 1765539000000;
const match = '0'.repeat(64);
const input = (row, apple = 'ready', play = 'managed') => ({
  identity: row.identity, quality: true, notes: row.notes, apple, play,
});
const choice = (row, action = 'approve') => ({ action, identity: row.identity });
const confirm = row => ({ ...choice(row), rollout: row.rolloutRequest.challenge });

afterEach(() => {
  delete process.env.GITHUB_ROLLOUT_CONTROLLER;
  delete process.env.MANAGED_PLAY_REVIEW;
  delete process.env.GUARD_MODE;
  delete process.env.STORE_REVIEW_WATCH;
});

function submitted() {
  const { s, row } = fixture();
  Object.assign(row, { status: 'approved', approvedBy: owner, approvedAt: now, phase: 'submit-play',
    attemptedAt: now, observed: { apple: 'review', play: 'managed', at: now + 1 } });
  const reading = { ...input(row, 'ready', 'live'), action: 'advance',
    snapshot: { apple: { state: 'ready' }, play: { state: 'live', live_build: row.build } } };
  return { s, row, reading };
}

function publicPlay() {
  const result = submitted();
  const { s, row, reading } = result;
  assert.deepEqual(advance(s, reading, now + 2, false, '200-1'), { step: 'blocked', rollout: true });
  row.lastJob = '200-1';
  assert.equal(row.status, 'pending');
  assert(!rolloutAllowed(row));
  return { ...result, consent: { ...confirm(row), afterPlay: true } };
}

test('only a new protected publisher can request the live Play decision following a verified hold', () => {
  for (const patch of [{ approvedBy: 22 }, { status: 'authorized' }, { reviewOnly: false }, { pausedAt: now },
    { retryRequired: true }, { retryAllowed: 'submit-play' }, { observed: { play: 'review', apple: 'review', at: now } },
    { observed: { play: 'managed', apple: 'review', at: now - 1 } }, { lastJob: '200-1' }]) {
    const { s, row, reading } = submitted();
    Object.assign(row, patch);
    assert.equal(advance(s, reading, now + 2, false, '200-1').step, 'blocked');
    assert.equal(row.rolloutRequest, undefined);
  }
  for (const job of [undefined, '200-2', '200', 200, '0-1', 'abc-1']) {
    const { s, row, reading } = submitted();
    assert.equal(advance(s, { ...reading, publisherJob: '200-1' }, now + 2, false, job).step, 'blocked');
    assert.equal(row.rolloutRequest, undefined);
  }
  const { s, row, reading } = submitted();
  assert.throws(() => advance(s, reading, now + 2, true, '200-1'), /Review jobs/);
  process.env.GITHUB_ROLLOUT_CONTROLLER = row.sha;
  assert.equal(advance(s, reading, now + 2, false, '200-1').step, 'blocked');
  assert.equal(row.rolloutRequest, undefined);
});

test('only the exact live Play request can authorize Apple and web, never a Play write', () => {
  const pair = held();
  assert.throws(() => releaseDecision(pair.s, { ...confirm(pair.row), afterPlay: true }, now + 3));
  const { s, row, reading, consent } = publicPlay();
  for (const decision of [choice(row), confirm(row), { ...consent, rollout: confirm(pair.row).rollout },
    { ...consent, afterPlay: 'true' }]) {
    assert.throws(() => releaseDecision(s, decision, now + 3));
  }
  for (const patch of [{ lastJob: '201-1' }, { web: 'changed' }, { build: row.build + 1 },
    { observed: { ...row.observed, play: 'managed' } }, { observed: { ...row.observed, at: now } }]) {
    const copy = structuredClone(s);
    Object.assign(copy.releases[s.active], patch);
    assert.throws(() => releaseDecision(copy, consent, now + 3));
  }
  process.env.GITHUB_ROLLOUT_CONTROLLER = row.sha;
  assert.throws(() => releaseDecision(s, consent, now + 3));
  delete process.env.GITHUB_ROLLOUT_CONTROLLER;
  releaseDecision(s, choice(row, 'reject'), now + 3);
  assert.throws(() => releaseDecision(s, consent, now + 4));
  releaseDecision(s, { ...confirm(row), afterPlay: true }, now + 5);
  assert(rolloutAllowed(row));
  assert.equal(progress(s, now + 6)[0].publishOnPlay, undefined);
  assert.equal(advance(s, reading, now + 7, false, '201-1').step, 'release-apple');
  assert.equal(s.web, undefined);
});

test('after approval the same, older or retried run and any changed evidence block publication', () => {
  for (const job of [undefined, '200-1', '199-1', '201-2', '201-1', '202-1', '203-1', '204-1', '205-1']) {
    const { s, row, reading, consent } = publicPlay();
    releaseDecision(s, consent, now + 3);
    if (job === '201-1') reading.snapshot.play.live_build--;
    if (job === '202-1') reading.apple = 'live';
    if (job === '203-1') reading.play = 'absent';
    if (job === '204-1') row.web = 'changed';
    if (job === '205-1') process.env.GITHUB_ROLLOUT_CONTROLLER = row.sha;
    assert.equal(advance(s, reading, now + 4, false, job).step, 'blocked');
    assert.equal(row.rollout, undefined);
    assert.equal(s.web, undefined);
  }
});

function fixture() {
  const sha = 'a'.repeat(40);
  const from = 'b'.repeat(40);
  const s = { firstRelease: 1, releases: {}, requests: { 4: { merged: sha, previous: 'authorized' } },
    last: { sha: from, build: 1716 } };
  const row = offer(s, {
    sha, run: '1023', attempt: '1', version: '1.0.6', build: 1717, purchases: false, started: now - 10000,
    ipa: match, aab: match, web: match, artifact: '6789', archive: match, startup: match,
  }, { from, commits: [sha], notes: match, store: {
    app_store: { de: 'Neu', en: 'New' }, play: { de: 'Listen', en: 'Lists' },
  } }, now - 1);
  process.env.GUARD_MODE = 'ship';
  assert.equal(row.status, 'authorized');
  assert.equal(row.reviewOnly, true);
  process.env.MANAGED_PLAY_REVIEW = row.identity + ':' + now;
  assert.equal(advance(s, input(row, 'draft', 'absent'), now).step, 'submit-apple');
  delete process.env.MANAGED_PLAY_REVIEW;
  return { s, row };
}

function held() {
  const { s, row } = fixture();
  process.env.STORE_REVIEW_WATCH = 'enabled';
  process.env.MANAGED_PLAY_REVIEW = row.identity + ':' + now;
  assert.equal(advance(s, input(row, 'ready', 'absent'), now + 1).step, 'submit-play');
  delete process.env.MANAGED_PLAY_REVIEW;
  assert.deepEqual(advance(s, input(row), now + 2), { step: 'blocked', rollout: true });
  assert.equal(row.status, 'pending');
  assert(!rolloutAllowed(row));
  assert.equal(progress(s, now + 3)[0].publishOnPlay, undefined);
  return { s, row };
}

test('even after Apple accepts, a workflow cannot opt out of the private, fresh Play hold', () => {
  for (const proof of ['', match + ':' + now, 'id:' + (now + 1), 'id:' + (now - 1800000),
    'id:1', 'id:' + now + 'extra']) {
    const { s, row } = fixture();
    process.env.MANAGED_PLAY_REVIEW = proof.replace('id', row.identity);
    assert.equal(heldByPlay(row, now), false);
    const attempt = { ...input(row, 'ready', 'absent'), managed: true, proof: row.identity + ':' + now };
    assert.deepEqual(advance(s, attempt, now), { step: 'blocked' });
    assert.equal(row.phase, 'submit-apple');
    assert.match(row.attention[0], /Managed publishing/);
  }
});

test('neither a review, generic retry, forged input nor already public builds allow Apple or web', async () => {
  for (const apple of ['ready', 'live']) {
    const { s, row } = fixture();
    row.status = 'approved';
    row.approvedBy = owner;
    const forged = { ...input(row, apple, 'live'), rollout: { by: owner, at: now } };
    assert.equal(advance(s, forged, now + 1).step, 'blocked');
    releaseDecision(s, choice(row), now + 2, { at: now + 2, context: playContext(row) });
    assert.equal(advance(s, forged, now + 3).step, 'blocked');
    assert.equal(s.web, undefined);
    await assert.rejects(pushWeb({ ...row, phase: 'web', status: 'approved' }), /disabled/);
    assert.throws(() => requestRollout(row, now + 4));
  }
});

test('only the current rollout confirmation works, once, in ship mode and for both held builds', () => {
  const { s, row } = held();
  const old = confirm(row);
  for (const body of [choice(row), { ...old, rollout: '' }, { ...old, rollout: true },
    { ...old, identity: match }, { ...old, resume: old.rollout }]) {
    assert.throws(() => releaseDecision(s, body, now + 3));
  }
  process.env.GUARD_MODE = 'gate';
  assert.throws(() => releaseDecision(s, old, now + 4));
  process.env.GUARD_MODE = 'ship';
  releaseDecision(s, choice(row, 'reject'), now + 5);
  assert.throws(() => releaseDecision(s, old, now + 6));
  const consent = confirm(row);
  assert.notEqual(consent.rollout, old.rollout);
  releaseDecision(s, consent, now + 7);
  assert.equal(row.rollout.by, owner);
  assert(rolloutAllowed(row));
  assert.equal(progress(s, now + 7)[0].publishOnPlay, true);
  assert.throws(() => releaseDecision(s, consent, now + 8));
  assert.deepEqual(advance(s, input(row), now + 9), { step: 'wait' });
  assert.equal(advance(s, input(row, 'ready', 'live'), now + 10).step, 'release-apple');
  assert.equal(progress(s, now + 11)[0].publishOnPlay, undefined);
});

test('a direct Guard rollout prompts once for the held Play batch after a fresh read, without a second decision', () => {
  const { s, row } = held();
  Object.assign(s, { incidents: {}, devices: [] });
  row.seen = now + 2;
  releaseDecision(s, confirm(row), now + 3);
  const approval = structuredClone(row.rollout);
  // The held state from before the click is not a new store observation.
  assert.equal(reserveNotices(s, [], now + 4), null);
  row.observed.at = now + 5;
  assert.equal(pendingPlay(s, now + 5), row);
  const { batch } = reserveNotices(s, [], now + 5);
  assert.equal(batch.length, 1);
  assert.equal(batch[0].type, 'play');
  const [message] = notices(batch);
  assert.match(message.title, /1717.*Check Play/);
  assert.match(message.body, /Publishing overview/);
  assert.doesNotMatch(JSON.stringify(message), /approval|rolloutJob|private/);
  assert.equal(reserveNotices(s, [], now + 6), null);
  recordNotices(s, batch, [], now + 5);
  row.observed.at += 120000;
  assert.equal(reserveNotices(s, [], row.observed.at), null);
  assert.deepEqual(row.rollout, approval);
  assert.equal(row.status, 'approved');
  assert.equal(pendingPlay(s, row.observed.at), row);
  assert.equal(advance(s, input(row, 'ready', 'live'), row.observed.at + 1).step, 'release-apple');
  assert.equal(pendingPlay(s, row.observed.at + 2), undefined);
});

test('a managed Play alert needs a matching active decision, protections and a recent held pair', () => {
  const { s, row } = held();
  s.incidents = {};
  releaseDecision(s, confirm(row), now + 3);
  row.observed.at = now + 4;
  const at = now + 5;
  const check = patch => pendingPlay({ ...s, releases: { [s.active]: { ...row, ...patch } } }, at);
  assert.equal(pendingPlay(s, at), row);
  for (const patch of [{ pausedAt: at }, { build: row.build + 1 }, { approvedBy: 22 },
    { rollout: { ...row.rollout, github: 'bad' } }, { rollout: { ...row.rollout, afterPlay: '1100-1' } },
    { ownerReview: {} }, { playBatchPendingAt: at }, { recoveryReview: {} },
    { appleFirst: {} }, { playReportedAt: at }, { retryRequired: true },
    { observed: { ...row.observed, at: at + 1 } }, { observed: { ...row.observed, apple: 'review' } },
    { observed: { ...row.observed, play: 'reported' } }]) assert.equal(check(patch), undefined);
  assert.equal(pendingPlay(s, at + 8 * 60000), undefined);
  assert.equal(pendingPlay({ ...s, active: '999' }, at), undefined);
  assert.equal(pendingPlay({ ...s, incidents: { protection: { status: 'pending' } } }, at), undefined);
  process.env.GITHUB_ROLLOUT_CONTROLLER = row.sha;
  assert.equal(pendingPlay(s, at), undefined);
  delete process.env.GITHUB_ROLLOUT_CONTROLLER;
  process.env.GUARD_MODE = 'gate';
  assert.equal(pendingPlay(s, at), undefined);
});

test('changing any artifact, store wording, purchase support, baseline or build invalidates the consent', () => {
  const { s, row } = held();
  const decision = confirm(row);
  for (const path of ['build', 'version', 'run', 'attempt', 'artifact', 'archive', 'ipa', 'aab', 'startup', 'web',
    'sha', 'from', 'notes', 'purchases', 'store.app_store.en', 'store.app_store.de', 'store.play.en', 'store.play.de']) {
    const current = structuredClone(s);
    const target = current.releases[s.active];
    const keys = path.split('.');
    const key = keys.pop();
    const update = () => { keys.reduce((obj, k) => obj[k], target)[key] = 'changed'; };
    update();
    assert.throws(() => releaseDecision(current, decision, now + 3), /current rollout/);
    const matched = structuredClone(s);
    releaseDecision(matched, decision, now + 3);
    const approved = matched.releases[s.active];
    keys.reduce((obj, k) => obj[k], approved)[key] = 'changed';
    assert(!rolloutAllowed(approved));
  }
  for (const patch of [{ apple: 'review' }, { play: 'live' }, { at: now - 1 }]) {
    const copy = structuredClone(s);
    Object.assign(copy.releases[s.active].observed, patch);
    assert.throws(() => releaseDecision(copy, decision, now + 4), /current rollout/);
  }
});

test('a later owner pause rotates confirmation without granting a stale review tab permission to resume', () => {
  const { s, row } = held();
  const decision = confirm(row);
  releaseDecision(s, decision, now + 3);
  releaseDecision(s, choice(row, 'pause'), now + 4);
  const resume = { ...choice(row), resume: row.resume };
  for (const body of [choice(row), decision, { ...resume, resume: 'unknown' }]) {
    assert.throws(() => releaseDecision(s, body, now + 5));
  }
  releaseDecision(s, resume, now + 6);
  assert(rolloutAllowed(row));
  releaseDecision(s, choice(row, 'pause'), now + 7);
  assert.throws(() => releaseDecision(s, resume, now + 8));
  assert(!rolloutAllowed(row));
});

test('losing a store approval cancels rollout before any further action', () => {
  const { s, row } = held();
  releaseDecision(s, confirm(row), now + 3);
  assert.equal(advance(s, input(row, 'ready', 'review'), now + 4).step, 'blocked');
  assert(!rolloutAllowed(row));
  assert.equal(row.rollout, undefined);
  releaseDecision(s, choice(row), now + 5);
  assert.equal(advance(s, input(row, 'ready', 'live'), now + 6).step, 'blocked');
  assert.equal(s.web, undefined);
});

test('the lock screen names a rollout only with a safe numeric build and fixed wording', () => {
  const release = { type: 'push', publication: true, rollout: 1717, title: 'Private', notes: 'Private' };
  const [message] = notices([release]);
  assert.equal(message.title, 'Build 1717 ready for rollout');
  const [recovery] = notices([{ ...release, rollout: undefined, afterPlay: 1717 }]);
  assert.equal(recovery.title, 'Build 1717 · Apple and web');
  assert.doesNotMatch(JSON.stringify(recovery), /Private|Publish only/);
  assert.doesNotMatch(JSON.stringify(message), /Private/);
  for (const bad of [0, -1, 2100000001, 1.5, '1717', 'Private']) {
    assert.equal(notices([{ ...release, rollout: bad }])[0].title, 'Snacklist release approval needed');
  }
});
