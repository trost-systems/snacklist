import test from 'node:test';
import { strict as assert } from 'node:assert';
import { advance, offer, releaseDecision } from '../lib/publication.mjs';
import { playContext } from '../lib/rollout.mjs';
import { nextDispatch } from '../lib/attention.mjs';
import { owner, repoId } from '../lib/github.mjs';
import { liveReviews, observeStores, progress, reviewProgress, webVerified } from '../lib/progress.mjs';

function liveFixture() {
  const head = 'a'.repeat(40);
  const group = 'b'.repeat(40);
  const row = { number: 42, head, identity: 'approved', status: 'approved', approvedBy: owner };
  const data = { requests: { 42: row } };
  const entry = { position: 1, enqueuedAt: '2026-12-26T19:00:00Z',
    pullRequest: { number: 42, headRefOid: head }, headCommit: { oid: group } };
  const run = { id: 211, 'run_number': 9, repository: { id: repoId }, 'workflow_id': 393139098,
    path: '.github/workflows/ci.yml', status: 'in_progress', event: 'pull_request', 'head_sha': head,
    'head_repository': { id: repoId },
    'pull_requests': [{ number: row.number, head: { sha: head } }] };
  const jobs = [{ name: 'ios', status: 'queued', 'runner_id': 0, steps: [] },
    { name: 'ios-storekit', status: 'in_progress', 'runner_id': 833 },
    { name: 'android', status: 'completed', conclusion: 'success' }];
  const paths = [];
  const read = path => {
    paths.push(path);
    if (path.startsWith('/actions/workflows/')) {
      return { 'total_count': 2, 'workflow_runs': [{ ...run, 'run_number': 7, id: 110 }, run] };
    }
    return { 'total_count': jobs.length, jobs: jobs.map(j => ({ ...j, 'run_id': run.id, 'head_sha': run.head_sha })) };
  };
  const client = name => {
    if (name === 'inspect') return read;
    if (name !== 'queue') throw new Error('Unexpected permission');
    return { graphql: () => ({ data: { repository: { mergeQueue: { entries: { nodes: [entry] } } } } }) };
  };
  const enqueue = () => {
    row.queued = { phase: 'enqueued', identity: row.identity, head };
    Object.assign(run, { event: 'merge_group', 'head_sha': group, 'head_branch': 'gh-readonly-queue/main/pr-42-' + head });
  };
  return { row, entry, run, jobs, paths, data, enqueue,
    read: async (cache = new Map()) => (await liveReviews(data, [42], client, cache))[0] };
}

test('job detail caching never delays a new queue attempt, position or confirmed merge', async () => {
  const f = liveFixture();
  const cache = new Map();
  f.enqueue();
  assert.equal((await f.read(cache)).checks.run, 211);
  f.entry.position = 2;
  assert.equal((await f.read(cache)).queue.position, 2);
  assert.equal(f.paths.length, 2);
  f.entry.headCommit.oid = f.run.head_sha = 'd'.repeat(40);
  f.run.id = 212;
  assert.equal((await f.read(cache)).checks.run, 212);
  assert.equal(f.paths.length, 4);
  Object.assign(f.row, { status: 'closed', previous: 'approved', merged: f.run.head_sha });
  assert.equal((await f.read(cache)).status, 'merged');
  assert.equal(f.paths.length, 4);
});

test('the inbox distinguishes PR checks from a new queue run and keeps the decision read-only', async () => {
  const f = liveFixture();
  const pr = await f.read();
  assert.equal(pr.status, 'approved');
  assert.equal(pr.queue, undefined);
  assert.deepEqual(pr.checks, { run: 211, failed: [], waiting: ['iOS'], running: ['StoreKit'] });
  f.enqueue();
  f.run.id = 212;
  f.jobs.push({ name: 'e2e (1)', status: 'completed', conclusion: 'failure' });
  const before = structuredClone(f.data);
  const group = await f.read();
  assert.equal(group.status, 'merging');
  assert.deepEqual(group.queue, { position: 1, since: Date.parse(f.entry.enqueuedAt) });
  assert.deepEqual(group.checks, { run: 212, waiting: ['iOS'], running: ['StoreKit'], failed: ['E2E 1'] });
  assert(f.paths[2].includes('event=merge_group&head_sha=' + f.entry.headCommit.oid));
  Object.assign(f.run, { status: 'completed', conclusion: 'success' });
  const green = await f.read();
  assert.deepEqual(green.checks, { run: 212, passed: true });
  assert.equal(green.status, 'merging');
  assert.deepEqual(f.data, before);
});

test('no links for another revision, repository, PR or group, and outages do not hide the review', async () => {
  for (const change of [
    f => { f.entry.pullRequest.headRefOid = 'e'.repeat(40); },
    f => { f.run.head_branch = 'gh-readonly-queue/main/pr-420-abc'; },
    f => { f.run.repository.id = 5; },
    f => { f.run.head_repository.id = 5; },
    f => { f.entry.headCommit = null; },
    f => { f.run.path = '.github/workflows/release.yml'; },
    f => { f.run.head_sha = f.row.head; },
  ]) {
    const f = liveFixture();
    f.enqueue();
    change(f);
    assert.equal((await f.read()).checks, undefined);
  }
  const f = liveFixture();
  f.run.pull_requests[0].number = 123;
  assert.equal((await f.read()).checks, undefined);
  f.enqueue();
  const unavailable = () => { throw new Error('Unavailable'); };
  assert.deepEqual(await liveReviews(f.data, [42], unavailable), reviewProgress(f.data, [42]));
  Object.assign(f.row, { status: 'closed', previous: 'approved', merged: '1'.repeat(40) });
  assert.equal((await f.read()).status, 'merged');
});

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
  const review = { apple: 'review', play: 'review' };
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

test('one store alone cannot stop the clock, even with regular samples', () => {
  const row = {};
  for (const [at, apple, play] of [[0, 'review', 'absent'], [4, 'review', 'absent'], [8, 'ready', 'absent'],
    [12, 'draft', 'review'], [16, 'review', 'review'], [20, 'review', 'managed'], [24, 'ready', 'managed']]) {
    observeStores(row, { apple, play }, started + at * minute);
  }
  assert.equal(row.reviewMs, 8 * minute);
});

test('a stopped worker or missing store probe cannot hide a missed deadline', () => {
  const row = {};
  observeStores(row, { apple: 'review', play: 'review' }, started);
  observeStores(row, { apple: 'ready', play: 'managed' }, started + 35 * minute);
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
  releaseDecision(s, { ...pause, action: 'approve' }, started, { at: started, context: playContext(row) });
  assert.equal(nextDispatch(s, started), true);
  assert.equal(advance(s, probe, started).step, 'submit-apple');
  releaseDecision(s, pause, started);
  assert.throws(() => advance(s, { ...probe, apple: 'ready' }, started));
  assert.equal(row.phase, 'submit-apple');
});
