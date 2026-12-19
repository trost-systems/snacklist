import test from 'node:test';
import { strict as assert } from 'node:assert';
import { advance, offer, releaseDecision } from '../lib/publication.mjs';
import { nextDispatch } from '../lib/attention.mjs';
import { observeStores, progress, webVerified } from '../lib/progress.mjs';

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
