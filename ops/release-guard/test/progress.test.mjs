import test from 'node:test';
import { strict as assert } from 'node:assert';
import { advance, offer, releaseDecision } from '../lib/publication.mjs';
import { nextDispatch } from '../lib/attention.mjs';
import { owner } from '../lib/github.mjs';
import { observeStores, progress, reviewProgress, webVerified } from '../lib/progress.mjs';

test('only a recorded merge of an owner-approved revision confirms success in the inbox', () => {
  const revision = { number: 42, head: 'a'.repeat(40), identity: 'one' };
  const row = { ...revision, title: 'Review me', status: 'approved', approvedBy: owner, paths: ['private'] };
  const data = { requests: { 42: row } };
  assert.deepEqual(reviewProgress(data), [{ ...revision, title: 'Review me', status: 'approved' }]);
  assert.deepEqual(reviewProgress(data, [41, 0, '42', 1.5]), []);
  const check = status => assert.deepEqual(reviewProgress(data, [42]), [{ ...revision, status }]);
  check('approved');
  Object.assign(row, { status: 'closed', previous: 'approved', merged: 'incomplete' });
  check('closed');
  row.merged = 'b'.repeat(40);
  check('merged');
  assert.deepEqual(reviewProgress(data), []);
  row.approvedBy = 999;
  check('review');
  row.approvedBy = owner;
  row.previous = 'rejected';
  check('review');
  row.status = 'merged';
  check('review');
});

test('a pending merge-queue request shows merging until Guard clears it', () => {
  const revision = { number: 43, head: 'c'.repeat(40), identity: 'queue' };
  const row = { ...revision, title: 'Queue me', status: 'approved', approvedBy: owner,
    queued: { identity: revision.identity, head: revision.head, phase: 'pending',
      uuid: '534858d0-52c3-4844-a828-e62ed2bf1c4e' } };
  const data = { requests: { 43: row } };
  assert.equal(reviewProgress(data, [43])[0].status, 'merging');
  delete row.queued;
  assert.equal(reviewProgress(data, [43])[0].status, 'approved');
});

test('a queued stack merge follows only its exact members until each receipt arrives', () => {
  const revision = { number: 14, head: 'd'.repeat(40), identity: 'fourteen' };
  const row = { ...revision, title: 'Upper', status: 'approved', approvedBy: owner, layer: { id: 8 } };
  const member = { ...revision };
  const data = { requests: { 14: row }, stackMerges: { 8: { members: [member] } } };
  const status = () => reviewProgress(data, [14])[0].status;
  assert.equal(status(), 'merging');
  member.identity = 'outdated';
  assert.equal(status(), 'approved');
  Object.assign(member, revision);
  Object.assign(row, { status: 'closed', previous: 'approved' });
  assert.equal(status(), 'merging');
  row.merged = 'f'.repeat(40);
  assert.equal(status(), 'merged');
  row.status = 'pending';
  assert.equal(status(), 'review');
});

const minute = 60000;
const started = 1797624000000;
const build = { sha: 'a'.repeat(40), version: '1.0.5', build: 1720, started, run: '1023' };
const evidence = { from: 'b'.repeat(40), commits: [build.sha], notes: 'b'.repeat(64), store: {
  app_store: { de: 'Korrektur.', en: 'Fixed.' }, play: { de: 'Korrektur.', en: 'Fixed.' } } };
const state = () => ({ firstRelease: 42, requests: { 3: { previous: 'approved', merged: build.sha } },
  releases: {}, incidents: {} });

test('measure main to verified public web, excluding sampled store review only', () => {
  const s = state();
  const row = offer(s, build, evidence, started + 20 * minute);
  const review = { apple: 'review', play: 'absent' };
  const processing = { apple: 'processing', play: 'live' };
  for (const [at, sample] of [[20, review], [24, review], [28, review], [32, processing], [36, processing]]) {
    observeStores(row, sample, started + at * minute);
  }
  assert.equal(row.reviewMs, 12 * minute);
  webVerified(row, started + 42 * minute);
  webVerified(row, started + 60 * minute);
  assert.equal(row.ownedMs, 30 * minute);
  row.phase = 'complete';
  row.status = 'complete';
  s.last = { run: row.run };
  delete s.active;
  const [last] = progress(s, started + 80 * minute);
  assert.equal(last.wallMs, 42 * minute);
  assert.equal(last.ownedMs, row.ownedMs);
  assert.equal(last.overBudget, false);
  assert(!last.pause);
  const next = { ...build, run: '1024', build: 1721 };
  s.queued = next;
  assert.equal(progress(s, started + 31 * minute)[0].overBudget, true);
});

test('a stopped worker or missing store probe cannot hide a missed deadline', () => {
  const row = {};
  observeStores(row, { apple: 'review', play: 'absent' }, started);
  observeStores(row, { apple: 'ready', play: 'absent' }, started + 35 * minute);
  assert.equal(row.reviewMs, undefined);
});

test('owner can suspend a granted candidate without a newer queued build taking its place', () => {
  const s = state();
  const row = offer(s, build, evidence, started);
  const pause = { action: 'pause', identity: row.identity };
  assert.equal(progress(s, started)[0].pause, row.identity);
  assert.throws(() => releaseDecision(s, { ...pause, identity: 'other' }, started));
  releaseDecision(s, pause, started);
  assert.equal(progress(s, started)[0].status, 'paused');
  assert(!progress(s, started)[0].pause);
  const newer = { ...build, build: 1721, run: '1024' };
  assert.equal(offer(s, newer, evidence, started).run, row.run);
  assert.equal(s.queued.run, newer.run);
  assert.equal(nextDispatch(s, started), false);
  const probe = { quality: true, identity: row.identity, notes: row.notes, apple: 'draft', play: 'absent' };
  assert.throws(() => advance(s, probe, started));
  releaseDecision(s, { ...pause, action: 'approve' }, started);
  assert.equal(nextDispatch(s, started), true);
  assert.equal(advance(s, probe, started).step, 'submit-apple');
  releaseDecision(s, pause, started);
  assert.throws(() => advance(s, { ...probe, apple: 'ready' }, started));
  assert.equal(row.phase, 'submit-apple');
});
