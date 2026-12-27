import process from 'node:process';
import { strict as assert } from 'node:assert';
import { test, afterEach } from 'node:test';
import { owner } from '../lib/github.mjs';
import { heldByPlay, playContext, requestRollout, rolloutAllowed } from '../lib/rollout.mjs';
import { advance, offer, releaseDecision, pushWeb } from '../lib/publication.mjs';
import { progress } from '../lib/progress.mjs';
import { notices } from '../lib/notify.mjs';

const now = 1765539000000;
const match = '0'.repeat(64);
const input = (row, apple = 'ready', play = 'managed') => ({
  identity: row.identity, quality: true, notes: row.notes, apple, play,
});
const choice = (row, action = 'approve') => ({ action, identity: row.identity });
const confirm = row => ({ ...choice(row), rollout: row.rolloutRequest.challenge });

afterEach(() => {
  delete process.env.MANAGED_PLAY_REVIEW;
  delete process.env.GUARD_MODE;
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
  assert.doesNotMatch(JSON.stringify(message), /Private/);
  for (const bad of [0, -1, 2100000001, 1.5, '1717', 'Private']) {
    assert.equal(notices([{ ...release, rollout: bad }])[0].title, 'Snacklist release approval needed');
  }
});
