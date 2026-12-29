import { Buffer } from 'node:buffer';
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { createHmac } from 'node:crypto';
import { bot, owner, change, repo, repoId, signedBody } from '../lib/github.mjs';
import { workflowClaims } from '../lib/http.mjs';
import { ciAlert } from '../lib/attention.mjs';
import { contentDigest, normalizePatch, snapshot, observe, decide, freshGrant, validCi, liveSessions,
  revokeSession } from '../lib/policy.mjs';
import { fallbackNotice, nextNotice, notices, subscription } from '../lib/notify.mjs';
import { checkBody, green } from '../lib/pulls.mjs';

const now = Date.parse('2026-12-19T00:00:00Z');
const branch = 'agent/tidy-list';
const pull = {
  user: { id: bot }, number: 123, head: { repo: { id: repoId }, ref: branch, sha: 'a'.repeat(40) },
  base: { ref: 'main', repo: { id: repoId }, sha: 'b'.repeat(40) }, body: '## Changelog',
  title: 'Tidy list', commits: 1, 'changed_files': 1, state: 'open', 'created_at': new Date(now).toISOString(),
  additions: 20, deletions: 1,
};
const low = [{ filename: 'app/lib/list/list.dart' }];
const snap = snapshot(pull, low);
const grant = freshGrant({ id: 'one', branch, author: bot, origin: 'owner-session', now: now - 1000 });
const state = () => ({ schema: 1, requests: {}, grants: { one: { ...grant } } });

test('only signed exact webhook bytes pass', () => {
  const raw = Buffer.from('{"id":123}');
  const signature = 'sha256=' + createHmac('sha256', 'fixture').update(raw).digest('hex');
  assert(signedBody(raw, signature, 'fixture'));
  assert(!signedBody(Buffer.from('{"id":124}'), signature, 'fixture'));
  for (const bad of ['', undefined, 'sha1=123', signature + 'a']) assert(!signedBody(raw, bad, 'fixture'));
});

test('one pre-authorized origin, pull, scope and expiration', () => {
  const s = state();
  assert.equal(observe(s, snap, now).status, 'pending');
  assert.equal(observe(s, snap, now, owner).status, 'pending');
  const result = observe(s, snap, now, bot);
  assert.equal(checkBody(result, false).status, 'in_progress');
  assert.equal(Object.hasOwn(checkBody(result, false), 'conclusion'), false);
  assert.equal(observe(s, snap, now + 1).status, 'authorized');
  const changed = snapshot({ ...pull, head: { ...pull.head, sha: 'd'.repeat(40) } }, low);
  assert.equal(observe(s, changed, now + 2).status, 'pending');
  assert.equal(result.status, 'authorized');
  assert.equal(checkBody(result, true).conclusion, 'success');
  assert.equal(observe(s, { ...snap, number: 124 }, now).status, 'pending');
  assert.equal(observe(state(), snap, now + 49 * 3600000).status, 'pending');
  assert.equal(observe(state(), { ...snap, created: now - 2000 }, now).status, 'pending');
  assert.equal(observe(state(), { ...snap, author: owner }, now).status, 'pending');
  assert.equal(observe(state(), { ...snap, source: 89 }, now).status, 'pending');
  assert.equal(observe(state(), { ...snap, hold: true }, now).status, 'held');
  assert.equal(observe({ requests: {}, grants: {} }, snap, now).status, 'pending');
});
test('only an outstanding owner decision asks for action, even after a previous approval', () => {
  for (const status of ['approved', 'authorized']) {
    const row = { ...snap, status };
    const waiting = checkBody(row);
    assert.equal(waiting.status, 'in_progress');
    assert(!Object.hasOwn(waiting, 'conclusion'));
    assert.match(waiting.output.title, /trusted CI on this revision/);
    assert.equal(checkBody(row, true).conclusion, 'success');
    assert.equal(checkBody(row, false, 'ci').conclusion, 'failure');
    assert.equal(checkBody(row, false, 'protection').conclusion, 'failure');
  }
  for (const status of ['pending', 'rejected', 'held', 'closed']) {
    for (const verified of [false, true]) {
      const body = checkBody({ ...snap, status }, verified);
      assert.equal(body.status, 'completed');
      assert.equal(body.conclusion, status === 'pending' ? 'action_required' : 'failure');
    }
  }
});
test('the owner can stop a session after a PR starts CI, until the merge receipt', () => {
  for (const needsReview of [false, true]) {
    const s = state();
    const item = needsReview ? snapshot(pull, [{ filename: 'app/lib/session/account.dart' }]) : snap;
    const seen = observe(s, item, now, bot);
    if (needsReview) decide(s, item, 'approve', seen.identity, now);
    assert.equal(liveSessions(s, now)[0].pull, 123);
    const landed = structuredClone(s);
    landed.requests[123].merged = 'f'.repeat(40);
    assert.throws(() => revokeSession(landed, 'one', now + 1));
    assert.deepEqual(revokeSession(s, 'one', now + 1), { revoked: true, pull: 123 });
    assert.equal(liveSessions(s, now + 1).length, 0);
    const pending = observe(s, item, now + 2, bot);
    assert.equal(pending.status, 'pending');
    assert.equal(pending.approvedBy, undefined);
    assert.equal(nextNotice(pending, now + 3), null);
    const next = snapshot({ ...pull, head: { ...pull.head, sha: 'd'.repeat(40) } }, low);
    assert.equal(nextNotice(observe(s, next, now + 3, bot), now + 3), 'push');
  }
});
test('rename, unknown paths and risky changes always require a separate decision', () => {
  for (const path of ['.github/workflows/CI.yml', 'app/lib/list/auth.dart', 'ops/release-guard/api/guard.js',
    'app/ios/Runner/AppDelegate.swift', 'app/pubspec.yaml', 'supabase/migrations/drop.sql', 'newroot/docs',
    'app/lib/trip/premium_card.dart', 'app/lib/list/list_members.dart', 'app/lib/list/shared_access.dart',
    'app/lib/more/store_updates.dart', 'app/lib/settings/account_screen.dart']) {
    const row = observe(state(), snapshot(pull, [{ ...low[0], 'previous_filename': path }]), now, bot);
    assert.equal(observe(state(), snapshot(pull, [{ filename: path }]), now, bot).status, 'pending', path);
    assert.equal(checkBody(row).conclusion, 'action_required', path);
  }
  assert.throws(() => snapshot(pull, []));
});
test('reading an alert, changing head/base/notes and rejections never become approvals', () => {
  const s = state();
  s.grants = {};
  const identity = observe(s, snap, now).identity;
  assert.equal(decide(s, snap, 'acknowledge', identity, now).status, 'pending');
  for (const p of [{ ...pull, title: 'new title' }, { ...pull, body: 'replaced' },
    { ...pull, head: { ...pull.head, sha: 'c'.repeat(40) } }, { ...pull, base: { ...pull.base, sha: 'd'.repeat(40) } }]) {
    assert.throws(() => decide(s, snapshot(p, low), 'approve', identity, now));
  }
  assert.equal(decide(s, snap, 'approve', identity, now).status, 'approved');
  assert.throws(() => decide(s, snap, 'approve', identity, now));
  assert.equal(observe(s, snap, now + 1).status, 'approved');
  const next = snapshot({ ...pull, body: 'new' }, low);
  assert.equal(observe(s, next, now).status, 'pending');
  assert.equal(decide(s, next, 'reject', next.identity, now).status, 'rejected');
  assert.equal(observe(s, next, now).status, 'rejected');
});
test('an owner approval lasts 72 hours and then needs a fresh decision', () => {
  const s = state();
  s.grants = {};
  decide(s, snap, 'approve', observe(s, snap, now).identity, now);
  assert.equal(observe(s, snap, now + 72 * 3600000 - 1).status, 'approved');
  assert.equal(observe(s, snap, now + 72 * 3600000).status, 'pending');
});
test('only the App can propose an incident repair even with a test in its own feature', () => {
  const s = state();
  s.grants.one = { ...grant, origin: 'incident', feature: 'list' };
  assert.equal(observe(s, snap, now).status, 'pending');
  const fixed = snapshot({ ...pull, 'changed_files': 2 }, [...low, { filename: 'app/test/list/fix_test.dart' }]);
  assert.equal(observe(s, fixed, now, bot).status, 'pending');
  assert.equal(observe(s, { ...fixed, additions: 500 }, now).status, 'pending');
});
test('private device subscription rejects arbitrary outbound URLs', () => {
  const sub = { endpoint: 'https://web.push.apple.com/Q', keys: { auth: Buffer.alloc(16).toString('base64url'),
    p256dh: Buffer.alloc(65).toString('base64url') } };
  assert.deepEqual(subscription(sub), sub);
  for (const endpoint of ['http://web.push.apple.com/', 'https://127.0.0.1/x', 'https://web.push.apple.com.attacker.test',
    'https://user@web.push.apple.com/foo', 'https://web.push.apple.com:4000/foo']) {
    assert.throws(() => subscription({ ...sub, endpoint }));
  }
});
test('alerts deduplicate, remind twice and stop on acknowledgement', () => {
  const row = { firstSeen: now, status: 'pending' };
  assert.equal(nextNotice(row, now), 'push');
  row.pushed = now;
  assert.equal(nextNotice(row, now + 14 * 60000), null);
  assert.equal(nextNotice(row, now + 15 * 60000), 'fallback');
  row.fallback = now;
  assert.equal(nextNotice(row, now + 7200000), 'reminder');
  row.seen = now;
  assert.equal(nextNotice(row, now + 7200000), null);
});
test('CI must be a successful run of the right workflow with real jobs on the approved head', async () => {
  const run = { 'run_number': 1, 'workflow_id': 393139098, path: '.github/workflows/ci.yml', status: 'completed',
    event: 'pull_request', repository: { id: repoId }, id: 1, 'head_sha': snap.head, conclusion: 'success' };
  assert(validCi(run, snap.head));
  for (const fake of [{ 'workflow_id': 2 }, { event: 'push' }, { 'head_sha': snap.base }, { repository: { id: 1 } }]) {
    assert(!validCi({ ...run, ...fake }, snap.head));
  }
  const jobs = ['changes', 'lint', 'ci-ok'].map(name => ({ name, conclusion: 'success', 'head_sha': snap.head }));
  const read = path => path.includes('/jobs') ? { jobs } : { 'workflow_runs': [run] };
  assert(await green(read, snap.head));
  jobs[0].conclusion = 'skipped';
  assert(!await green(read, snap.head));
});
test('the last draft push and ready event can arrive in the same second in either API order', async () => {
  const draft = { id: 21, 'run_number': 3873, 'workflow_id': 393139098, path: '.github/workflows/ci.yml',
    event: 'pull_request', repository: { id: repoId }, 'head_sha': snap.head, 'created_at': '2026-12-19T18:21:36Z',
    status: 'completed', conclusion: 'cancelled' };
  const ready = { ...draft, id: 22, 'run_number': 3874, conclusion: 'success' };
  const jobs = ['changes', 'lint', 'ci-ok'].map(name => ({ name, conclusion: 'success', 'head_sha': snap.head }));
  const read = runs => path => {
    if (!path.includes('/jobs')) return { 'workflow_runs': runs, 'total_count': runs.length };
    assert.equal(path, '/actions/runs/22/jobs?filter=latest&per_page=100');
    return { jobs };
  };
  assert(await green(read([draft, ready]), snap.head));
  assert(await green(read([ready, draft]), snap.head));
  // An older passing result must never authorize a newer attempt.
  for (const change of [{ status: 'in_progress' }, { conclusion: 'cancelled' }, { conclusion: 'failure' },
    { 'run_number': undefined }, { 'run_number': 3874 }, { 'head_sha': snap.base }]) {
    const next = { ...ready, id: 23, 'run_number': 3875, ...change };
    assert(!await green(read([ready, next]), snap.head));
  }
  assert(!await green(() => ({ 'workflow_runs': [ready], 'total_count': 2 }), snap.head));
});
test('a job from a fork, unprotected reference, wrong workflow or runner cannot promote', () => {
  const p = { repository: repo, 'repository_id': String(repoId), 'repository_owner_id': '267752722',
    'workflow_ref': repo + '/.github/workflows/production.yml@refs/heads/main', ref: 'refs/heads/main',
    environment: 'release', sub: 'repo:trost-systems@267752722/snacklist@1429864759:environment:release', 'runner_environment': 'github-hosted',
    'ref_protected': 'true', sha: snap.head, 'workflow_sha': snap.head, 'run_id': '567', 'event_name': 'workflow_run' };
  assert(workflowClaims(p, 'production.yml', 'release'));
  const internal = { ...p, environment: 'internal', sub: p.sub.replace(/:release$/, ':internal'),
    'workflow_ref': repo + '/.github/workflows/release.yml@refs/heads/main', 'event_name': 'schedule' };
  assert(workflowClaims(internal, 'release.yml', 'internal'));
  assert.throws(() => workflowClaims(internal, 'production.yml', 'ops'));
  assert.throws(() => workflowClaims({ ...internal, 'workflow_ref': p.workflow_ref }, 'production.yml', 'internal'));
  assert.throws(() => workflowClaims({ ...internal, 'event_name': 'pull_request' }, 'release.yml', 'internal'));
  assert.throws(() => workflowClaims({ ...internal, 'ref_protected': 'false' }, 'release.yml', 'internal'));
  assert.throws(() => workflowClaims({ ...p, 'event_name': 'schedule' }, 'production.yml', 'release'));
  for (const change of [{ 'repository_id': '1' }, { 'ref_protected': 'false' }, { ref: 'refs/tags/main' },
    { 'workflow_ref': 'other' }, { 'runner_environment': 'self-hosted' }, { 'event_name': 'pull_request_target' },
    { environment: 'ops' }, { 'workflow_sha': snap.base }, { 'job_workflow_ref': 'untrusted' }]) {
    assert.throws(() => workflowClaims({ ...p, ...change }, 'production.yml', 'release'));
  }
});
test('two concurrent approvals cannot overwrite each other', async () => {
  let round = 0;
  let final;
  const client = (_path, method, body) => {
    if (!method) return { encoding: 'base64', content: Buffer.from(JSON.stringify({ schema: 1, count: round })).toString('base64') };
    if (!round++) throw Object.assign(new Error('race'), { status: 409 });
    final = JSON.parse(Buffer.from(body.content, 'base64'));
  };
  await change('fixture', s => s.count++, client);
  assert.equal(final.count, 2);
});

test('plain translated copy can use a session, generated code alone and sensitive terms require review', () => {
  const gen = { filename: 'app/lib/l10n/app_localizations_en.dart' };
  const arb = { filename: 'app/l10n/app_en.arb', patch: '+"tipSortBody": "Your list is sorted."' };
  function evaluate(files) {
    return observe(state(), snapshot({ ...pull, changed_files: files.length }, files), now, bot).status;
  }
  assert.equal(evaluate([arb, gen]), 'authorized');
  assert.equal(evaluate([gen]), 'pending');
  assert.equal(evaluate([{ ...arb, patch: undefined }, gen]), 'pending');
  assert.equal(evaluate([{ ...arb, patch: '-"price": "test"' }, gen]), 'pending');
  assert.equal(evaluate([{ filename: 'app/lib/list/list_repository.dart' }]), 'pending');
  assert.equal(evaluate([{ filename: 'app/lib/list/list_cache.dart' }]), 'pending');
});

test('only a real red automated run alerts, once per revision until recovery or close', async () => {
  const item = { ...snap, status: 'authorized', source: 'incident' };
  const state = { requests: { [item.number]: item }, incidents: {} };
  const run = { 'run_number': 1, 'workflow_id': 393139098, path: '.github/workflows/ci.yml', status: 'completed',
    event: 'pull_request', repository: { id: repoId }, id: 7, 'head_sha': snap.head, conclusion: 'failure' };
  const read = () => ({ 'workflow_runs': [run] });
  const failed = id => ciAlert(state, item, id, now);
  run.event = 'push';
  assert(!await green(read, snap.head, failed));
  assert.deepEqual(state.incidents, {});
  run.event = 'pull_request';
  assert(!await green(read, snap.head, failed));
  const alert = Object.values(state.incidents)[0];
  assert.equal(alert.check, 'incident');
  assert.equal(alert.job, '7');
  assert.equal(alert.status, 'pending');
  assert.equal(failed(8), false);
  assert.equal(alert.job, '7');
  assert.equal(ciAlert(state, { ...item, source: 'external' }, 9, now), false);
  ciAlert(state, item, null, now + 1);
  assert.equal(alert.status, 'resolved');
  assert(failed(10));
  ciAlert(state, { ...item, open: false }, null, now + 2);
  assert.equal(Object.values(state.incidents)[0].status, 'resolved');
});

test('a PR burst cannot replace a publication alert or echo its title on the lock screen', () => {
  const actions = [
    { type: 'push', title: 'untrusted' }, { type: 'reminder' },
    { type: 'push', publication: true }, { type: 'fallback', publication: true },
  ];
  const batch = notices(actions);
  assert.deepEqual(batch.map(n => n.tag), ['snacklist-review', 'snacklist-publication']);
  assert.match(batch[0].body, /^2 /);
  assert.match(batch[1].title, /release approval/);
  assert(!JSON.stringify(batch).includes('untrusted'));
  assert.deepEqual(notices([{ type: 'fallback', publication: true }]), []);
});

test('private reminders identify only the due PRs and keep release reminders visible', () => {
  const due = { type: 'fallback', number: 42, title: 'other text' };
  assert.equal(fallbackNotice([due, { type: 'push', number: 12 }, { ...due, number: '13' },
    { ...due, number: 86, publication: true }]),
  'A Snacklist release is waiting for approval. Snacklist PR `#42` needs approval.');
  assert.equal(fallbackNotice([{ type: 'fallback' }]), 'Snacklist has an outstanding decision.');
});

test('only actual PR decisions put validated numbers on the lock screen', () => {
  const pull = { type: 'push', number: 895, title: 'private title', at: 100 };
  const [single] = notices([pull]);
  assert.equal(single.title, 'PR #895 needs approval');
  const [batch, release] = notices([
    pull, { ...pull, number: 882, at: 101, type: 'reminder' },
    { ...pull, number: 891 }, { ...pull, number: 899, at: 110 },
    { ...pull, number: 77, type: 'fallback' }, { ...pull, number: 88, publication: true },
    { ...pull, number: -1 }, { ...pull, number: '999 private text' }, { type: 'push' },
  ]);
  assert.equal(batch.title, 'PRs #899, #882, #895 +1');
  assert.match(batch.body, /^7 decisions/);
  assert.doesNotMatch(JSON.stringify([single, batch, release]), /private title|private text|#77\b|#88\b/);
  assert.doesNotMatch(release.title + release.body, /#/);
});

test('base-only churn does not repage a waiting PR', () => {
  const s = state();
  const first = observe(s, snap, now);
  first.pushed = now;
  const newer = snapshot({ ...pull, base: { ...pull.base, sha: 'c'.repeat(40) } }, low);
  const moved = observe(s, newer, now + 5);
  assert.notEqual(moved.identity, first.identity);
  assert.equal(moved.contentKey, first.contentKey);
  assert.equal(nextNotice(moved, now + 5), null);
  assert.throws(() => decide(s, newer, 'approve', first.identity, now + 6));
});

test('an owner approval survives update-to-main when the reviewed patches are unchanged', () => {
  const s = state();
  decide(s, snap, 'approve', observe(s, snap, now).identity, now);
  const updated = snapshot({
    ...pull,
    head: { ...pull.head, sha: 'e'.repeat(40) },
    base: { ...pull.base, sha: 'c'.repeat(40) },
  }, low);
  assert.notEqual(updated.identity, snap.identity);
  assert.equal(updated.contentKey, snap.contentKey);
  const carried = observe(s, updated, now + 1);
  assert.equal(carried.status, 'approved');
  assert.equal(carried.approvedBy, owner);
  assert.equal(carried.approvedAt, now);
  assert.equal(carried.head, updated.head);
  assert.equal(carried.base, updated.base);
});

test('a changed contribution after update-to-main needs a fresh owner decision', () => {
  const s = state();
  decide(s, snap, 'approve', observe(s, snap, now).identity, now);
  const changed = snapshot({
    ...pull,
    head: { ...pull.head, sha: 'e'.repeat(40) },
    base: { ...pull.base, sha: 'c'.repeat(40) },
  }, [{ filename: 'app/lib/list/list.dart', patch: '@@\n+new line\n', status: 'modified', sha: 'f'.repeat(40),
    additions: 1, deletions: 0 }]);
  assert.notEqual(changed.contentKey, snap.contentKey);
  const pending = observe(s, changed, now + 1);
  assert.equal(pending.status, 'pending');
  assert.equal(pending.approvedAt, undefined);
  assert.equal(nextNotice(pending, now + 2), 'push');
  const renamed = snapshot({ ...pull, title: 'Revised proposal' }, low);
  const title = state();
  observe(title, snap, now).pushed = now;
  decide(title, snap, 'approve', snap.identity, now);
  assert.equal(observe(title, renamed, now + 1).status, 'pending');
});

test('legacy approvals without contentKey survive the upgrade on the same identity', () => {
  const s = state();
  const first = observe(s, snap, now);
  decide(s, snap, 'approve', first.identity, now);
  delete s.requests[123].contentKey;
  assert.equal(s.requests[123].contentKey, undefined);
  const upgraded = observe(s, snap, now + 1);
  assert.equal(upgraded.status, 'approved');
  assert.equal(upgraded.approvedBy, owner);
  assert.equal(upgraded.approvedAt, now);
  assert.equal(upgraded.contentKey, snap.contentKey);
  assert.equal(upgraded.identity, snap.identity);
});

test('contentDigest ignores hunk line numbers and resulting blob SHA when a patch is present', () => {
  assert.equal(normalizePatch('@@ -10,3 +12,4 @@\n context\n+added\n-removed\n'),
    '@@\n context\n+added\n-removed\n');
  const moved = [
    { filename: 'app/lib/list/list.dart', patch: '@@ -40,2 +44,3 @@\n keep\n+line\n',
      status: 'modified', sha: '1'.repeat(40), additions: 1, deletions: 0 },
  ];
  const shifted = [
    { filename: 'app/lib/list/list.dart', patch: '@@ -90,2 +95,3 @@\n keep\n+line\n',
      status: 'modified', sha: '2'.repeat(40), additions: 1, deletions: 0 },
  ];
  assert.equal(contentDigest(pull, moved), contentDigest(pull, shifted));
  const s = state();
  const first = snapshot(pull, moved);
  decide(s, first, 'approve', observe(s, first, now).identity, now);
  const updated = snapshot({
    ...pull,
    head: { ...pull.head, sha: 'e'.repeat(40) },
    base: { ...pull.base, sha: 'c'.repeat(40) },
  }, shifted);
  assert.notEqual(updated.identity, first.identity);
  assert.notEqual(shifted[0].sha, moved[0].sha);
  assert.equal(updated.contentKey, first.contentKey);
  assert.equal(observe(s, updated, now + 1).status, 'approved');
});

test('a native stack layer keeps its approval across an update onto main when its contribution is unchanged', () => {
  const stackPull = {
    ...pull,
    stack: { id: 9, number: 50, position: 1, size: 1, base: { ref: 'main', sha: 'b'.repeat(40) } },
  };
  const layer = {
    id: 9, number: 50, position: 1, size: 1, trunk: 'b'.repeat(40),
    parent: 'main', below: [], lineage: '0'.repeat(64), contentLineage: '0'.repeat(64),
  };
  const files = [{ filename: 'app/lib/list/list.dart', patch: '@@ -1,1 +1,2 @@\n keep\n+layer\n',
    status: 'modified', sha: '3'.repeat(40), additions: 1, deletions: 0 }];
  const first = snapshot(stackPull, files, layer);
  const s = state();
  decide(s, first, 'approve', observe(s, first, now).identity, now);
  const moved = snapshot({
    ...stackPull,
    head: { ...stackPull.head, sha: 'e'.repeat(40) },
    base: { ...stackPull.base, sha: 'c'.repeat(40) },
    stack: { ...stackPull.stack, base: { ref: 'main', sha: 'c'.repeat(40) } },
  }, [{ ...files[0], patch: '@@ -20,1 +20,2 @@\n keep\n+layer\n', sha: '4'.repeat(40) }],
  { ...layer, trunk: 'c'.repeat(40) });
  assert.notEqual(moved.identity, first.identity);
  assert.equal(moved.contentKey, first.contentKey);
  assert.equal(observe(s, moved, now + 1).status, 'approved');
  const changed = snapshot({
    ...stackPull,
    head: { ...stackPull.head, sha: 'f'.repeat(40) },
    base: { ...stackPull.base, sha: 'c'.repeat(40) },
    stack: { ...stackPull.stack, base: { ref: 'main', sha: 'c'.repeat(40) } },
  }, [{ ...files[0], patch: '@@ -20,1 +20,2 @@\n keep\n+different\n', sha: '5'.repeat(40) }],
  { ...layer, trunk: 'c'.repeat(40) });
  assert.notEqual(changed.contentKey, first.contentKey);
  assert.equal(observe(s, changed, now + 2).status, 'pending');
});
