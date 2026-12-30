import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { owner, repoId } from '../lib/github.mjs';
import { decide, observe, snapshot } from '../lib/policy.mjs';
import {
  alreadyQueued, authorizeMergeGroup, enqueueOutcome, groupCheckBody, mergeQueueRule,
  queueMembers, tipFromMergeGroup,
} from '../lib/merge-queue.mjs';
import { pendingEnqueue } from '../lib/stack-merge.mjs';
import { rememberGroup } from '../lib/queue-evidence.mjs';
import { retirePull } from '../lib/pulls.mjs';

const base = 'b'.repeat(40);
const headA = 'a'.repeat(40);
const headB = 'c'.repeat(40);
const groupSha = 'd'.repeat(40);
const now = Date.parse('2026-12-23T00:00:00Z');
const files = [{ filename: 'app/lib/list/list.dart', patch: '@@\n+item\n', status: 'modified',
  sha: '1'.repeat(40), additions: 1, deletions: 0 }];
const uid = '534858d0-52c3-4844-a828-e62ed2bf1c4e';
// authorizeMergeGroup re-observes each member with Date.now(). Pin that clock
// to the fixture so a 72-hour-old approval is still judged against `now`.
const pinNow = (t, at = now) => t.mock.method(Date, 'now', () => at);

function pull(number, head, branch = 'agent/pr-' + number) {
  return {
    user: { id: owner }, number, head: { repo: { id: repoId }, ref: branch, sha: head },
    base: { ref: 'main', repo: { id: repoId }, sha: base }, body: '## Changelog',
    title: 'Change ' + number, commits: 1, 'changed_files': 1, state: 'open',
    'created_at': new Date(now).toISOString(), additions: 1, deletions: 0,
  };
}

function withCi(read, failed, trunk = base, tip = 930, status = 'success', native = false) {
  return path => {
    if (path === '/git/ref/heads/main') return { object: { sha: trunk } };
    if (path.includes('event=merge_group')) return { total_count: 1, workflow_runs: [{
      id: 3, run_number: 4, repository: { id: repoId }, head_repository: { id: repoId },
      workflow_id: 393139098, head_sha: groupSha, event: 'merge_group', path: '.github/workflows/ci.yml',
      head_branch: 'gh-readonly-queue/main/pr-' + tip + '-' + base,
      status: status === 'waiting' ? 'in_progress' : 'completed', conclusion: status,
    }] };
    if (path.startsWith('/actions/runs/3/')) return { total_count: 1, jobs: [
      { name: 'ci-ok', head_sha: groupSha, run_id: 3, status: 'completed', conclusion: 'success' },
    ] };
    const head = /head_sha=([a-f0-9]{40})/.exec(path)?.[1];
    if (head) return { 'workflow_runs': [{ id: head === headA ? 1 : 2, 'run_number': 1,
      repository: { id: repoId }, 'workflow_id': 393139098, path: '.github/workflows/ci.yml',
      event: 'pull_request', status: 'completed', 'head_sha': head, conclusion: head === failed ? 'failure' : 'success' }] };
    if (path.startsWith('/actions/runs/')) return {
      jobs: ['changes', 'lint', 'ci-ok', ...(native ? ['mac'] : [])].map(name => ({ name, conclusion: 'success',
        'head_sha': path.startsWith('/actions/runs/1/') ? headA : headB })),
    };
    return read(path);
  };
}

const trunk = 'e'.repeat(40);
const squash = (oid, parent) => ({ oid, parents: { totalCount: 1, nodes: [{ oid: parent }] } });
const lower = { position: 1, pullRequest: { number: 930, headRefOid: headA }, headCommit: squash(base, trunk) };
const upper = { position: 2, pullRequest: { number: 931, headRefOid: headB }, headCommit: squash(groupSha, base) };
const single = { ...lower, headCommit: squash(groupSha, base) };

function group(number, queueBase = base) {
  return {
    base_ref: 'refs/heads/main', base_sha: base, head_sha: groupSha,
    head_ref: 'refs/heads/gh-readonly-queue/main/pr-' + number + '-' + queueBase,
  };
}

test('merge group tip refs encode the PR number and queue base', () => {
  assert.deepEqual(tipFromMergeGroup(group(931)), { number: 931, queueBase: base, groupSha, base });
  assert.equal(tipFromMergeGroup({
    base_ref: 'refs/heads/release', base_sha: base, head_sha: groupSha,
    head_ref: 'refs/heads/gh-readonly-queue/main/pr-931-' + base,
  }), null);
  assert.equal(tipFromMergeGroup({
    base_ref: 'refs/heads/main', base_sha: base, head_sha: groupSha,
    head_ref: 'refs/heads/gh-readonly-queue/main/pr-931-deadbeef',
  }), null);
});

test('queue membership is the ordered prefix through the tip PR', async () => {
  const graphql = () => ({
    data: { repository: { mergeQueue: { entries: { nodes: [
      lower, upper,
      { position: 3, state: 'QUEUED', pullRequest: { number: 932, headRefOid: 'e'.repeat(40) } },
    ] } } } },
  });
  assert.deepEqual(await queueMembers(graphql, 931), [
    { number: 930, head: headA, position: 1, commit: base, parent: trunk },
    { number: 931, head: headB, position: 2, commit: groupSha, parent: base },
  ]);
  await assert.rejects(() => queueMembers(graphql, 999), /not in the merge queue/);
});

test('GraphQL enqueue outcomes treat success and already-queued as enqueued', () => {
  assert.equal(mergeQueueRule([{ type: 'merge_queue' }]), true);
  assert.equal(mergeQueueRule([{ type: 'required_status_checks' }]), false);
  assert.deepEqual(enqueueOutcome({
    data: { enqueuePullRequest: { mergeQueueEntry: { id: 'MQE_1', position: 1, state: 'QUEUED' } } },
  }), { phase: 'enqueued', entry: { id: 'MQE_1', position: 1, state: 'QUEUED' } });
  const queued = { data: { enqueuePullRequest: null },
    errors: [{ type: 'UNPROCESSABLE', message: 'Pull request is already in the queue' }] };
  assert.equal(alreadyQueued(queued), true);
  assert.deepEqual(enqueueOutcome(queued), { phase: 'enqueued' });
  assert.deepEqual(enqueueOutcome({
    errors: [{ message: 'Expected head oid does not match' }],
  }), { phase: 'failed', message: 'Expected head oid does not match' });
  assert.equal(pendingEnqueue({ queued: { phase: 'pending', uuid: uid, identity: 'one', head: headA } },
    'one', headA), true);
  assert.equal(pendingEnqueue({ queued: { phase: 'enqueued', uuid: uid, identity: 'one', head: headA } },
    'one', headA), false);
});

test('a merge group check succeeds only when every member still has a valid approval', async t => {
  pinNow(t);
  const snapA = snapshot(pull(930, headA), files);
  const snapB = snapshot(pull(931, headB, 'agent/pr-931'), files);
  const state = { schema: 1, requests: {}, grants: {} };
  observe(state, snapA, now);
  decide(state, snapA, 'approve', snapA.identity, now);
  observe(state, snapB, now);
  decide(state, snapB, 'approve', snapB.identity, now);
  const writes = [];
  const read = path => {
    if (path === '/pulls/930') return pull(930, headA);
    if (path === '/pulls/931') return pull(931, headB, 'agent/pr-931');
    if (path.startsWith('/pulls/930/files')) return files;
    if (path.startsWith('/pulls/931/files')) return files;
    if (path.startsWith('/commits/' + groupSha + '/check-runs')) return { 'check_runs': [] };
    throw new Error(path);
  };
  const graphql = () => ({
    data: { repository: { mergeQueue: { entries: { nodes: [
      lower, upper,
    ] } } } },
  });
  const write = (path, method, body) => {
    writes.push({ path, method, body });
    return {};
  };
  const body = groupCheckBody(groupSha, [snapA, snapB].map(s => ({ ...s, status: 'approved' })), true);
  assert.equal(body.conclusion, 'success');
  assert.match(body.output.title, /Approved members/);

  const members = await authorizeMergeGroup(withCi(read, null, 'e'.repeat(40), 931), graphql, write, group(931),
    (_reason, apply) => apply(state));
  assert.equal(members.length, 2);
  assert.equal(writes[0].method, 'POST');
  assert.equal(writes[0].body.head_sha, groupSha);
  assert.equal(writes[0].body.conclusion, 'success');
  assert.equal(writes[0].body.name, 'Snacklist release authorization');
});

test('a merge group check still succeeds one millisecond before the 72-hour approval expires', async t => {
  pinNow(t, now + 72 * 3600000 - 1);
  const snapA = snapshot(pull(930, headA), files);
  const state = { schema: 1, requests: {}, grants: {} };
  observe(state, snapA, now);
  decide(state, snapA, 'approve', snapA.identity, now);
  const writes = [];
  const read = path => {
    if (path === '/pulls/930') return pull(930, headA);
    if (path.startsWith('/pulls/930/files')) return files;
    if (path.startsWith('/commits/' + groupSha + '/check-runs')) return { 'check_runs': [] };
    throw new Error(path);
  };
  const graphql = () => ({
    data: { repository: { mergeQueue: { entries: { nodes: [
      single,
    ] } } } },
  });
  const members = await authorizeMergeGroup(withCi(read), graphql, (path, method, body) => {
    writes.push({ path, method, body });
    return {};
  }, group(930), (_reason, apply) => apply(state));
  assert.equal(members.length, 1);
  assert.equal(writes[0].body.conclusion, 'success');
});

test('a merge group check refuses an owner approval after 72 hours', async t => {
  pinNow(t, now + 72 * 3600000);
  const snapA = snapshot(pull(930, headA), files);
  const state = { schema: 1, requests: {}, grants: {} };
  observe(state, snapA, now);
  decide(state, snapA, 'approve', snapA.identity, now);
  const read = path => {
    if (path === '/pulls/930') return pull(930, headA);
    if (path.startsWith('/pulls/930/files')) return files;
    if (path.startsWith('/commits/' + groupSha + '/check-runs')) return { 'check_runs': [] };
    throw new Error(path);
  };
  const graphql = () => ({
    data: { repository: { mergeQueue: { entries: { nodes: [
      single,
    ] } } } },
  });
  await assert.rejects(() => authorizeMergeGroup(withCi(read), graphql, () => ({}), group(930),
    (_reason, apply) => apply(state)), /Missing release authorization for #930/);
});

test('a merge group whose ref suffix is the PR head is refused', async () => {
  await assert.rejects(() => authorizeMergeGroup(() => ({}), () => ({}), () => ({}), {
    ...group(931), head_ref: 'refs/heads/gh-readonly-queue/main/pr-931-' + headB,
  }, () => ({})), /Merge group base moved/);
});

test('a queued member whose pull request head moved is refused', async t => {
  pinNow(t);
  const snapA = snapshot(pull(930, headA), files);
  const state = { schema: 1, requests: {}, grants: {} };
  observe(state, snapA, now);
  decide(state, snapA, 'approve', snapA.identity, now);
  const read = path => {
    if (path === '/pulls/930') return pull(930, 'f'.repeat(40));
    if (path.startsWith('/pulls/930/files')) return files;
    throw new Error(path);
  };
  const graphql = () => ({
    data: { repository: { mergeQueue: { entries: { nodes: [
      single,
    ] } } } },
  });
  await assert.rejects(() => authorizeMergeGroup(withCi(read), graphql, () => ({}), group(930),
    (_reason, apply) => apply(state)), /Queue member changed/);
});

test('a changed member contribution refuses the merge group', async t => {
  pinNow(t);
  const snapA = snapshot(pull(930, headA), files);
  const state = { schema: 1, requests: {}, grants: {} };
  observe(state, snapA, now);
  decide(state, snapA, 'approve', snapA.identity, now);
  const changedFiles = [{ ...files[0], patch: '@@\n+other\n' }];
  const read = path => {
    if (path === '/pulls/930') return pull(930, headA);
    if (path.startsWith('/pulls/930/files')) return changedFiles;
    if (path.startsWith('/commits/' + groupSha + '/check-runs')) return { 'check_runs': [] };
    throw new Error(path);
  };
  const graphql = () => ({
    data: { repository: { mergeQueue: { entries: { nodes: [
      single,
    ] } } } },
  });
  await assert.rejects(() => authorizeMergeGroup(withCi(read), graphql, () => ({}), group(930),
    (_reason, apply) => apply(state)), /Missing release authorization for #930/);
});

const page = nodes => ({ data: { repository: { mergeQueue: { entries: { nodes } } } } });

test('a verified lower landing keeps the original group check while the same tip finishes CI', async t => {
  pinNow(t);
  const state = { requests: {}, grants: {}, incidents: {} };
  const pulls = [pull(930, headA), pull(931, headB)];
  for (const p of pulls) {
    const s = snapshot(p, files);
    observe(state, s, now);
    decide(state, s, 'approve', s.identity, now);
  }
  const first = rememberGroup(state, await queueMembers(() => page([lower]), 930), [state.requests[930]], now);
  first.admittedAt = now;
  const writes = [];
  const read = path => {
    if (path === '/pulls/930') return pulls[0];
    if (path === '/pulls/931') return pulls[1];
    if (path.includes('/files?')) return files;
    if (path.includes('/check-runs?')) return { check_runs: writes.length ? [
      { ...writes.at(-1).body, id: 8, app: { id: 6298472 } },
    ] : [] };
    throw new Error(path);
  };
  const check = (entries, main, ci) => authorizeMergeGroup(withCi(read, null, main, 931, ci, true),
    () => page(entries), (path, method, body) => writes.push({ path, method, body }), group(931),
    (_, apply) => apply(state));
  await check([lower, upper], trunk, 'waiting');
  const evidence = state.queueGroups[groupSha];
  const saved = structuredClone(evidence.members);
  const remaining = [{ ...upper, position: 1 }];
  assert.equal(writes[0].body.status, 'in_progress');
  // GitHub advances main and removes the lower PR before its receipt arrives.
  await check(remaining, base, 'success');
  assert.equal(writes.length, 1);
  assert(!evidence.admittedAt);
  const landed = { ...pulls[0], state: 'closed', merged: true, 'merge_commit_sha': base,
    'merged_at': new Date(now).toISOString() };
  retirePull(state, snapshot(landed, files), landed, now);
  assert(state.requests[930].queueUnverified);
  await check(remaining, base, 'success');
  assert(!evidence.admittedAt);
  assert.equal(writes.length, 1);
  retirePull(state, snapshot(landed, files), landed, now, undefined, first.external);
  assert.equal(state.requests[930].queueReceipt, first.external);
  await check(remaining, base, 'waiting');
  // The shortened queue cannot turn a multi-PR group into a single-PR Mac admission.
  assert(!evidence.admittedAt);
  assert.equal(writes.length, 1);
  await check(remaining, base, 'success');
  assert.equal(writes.length, 2);
  assert.equal(writes[1].method, 'PATCH');
  assert.equal(writes[1].path, '/check-runs/8');
  assert.equal(writes[1].body.conclusion, 'success');
  assert.equal(writes[1].body.external_id, writes[0].body.external_id);
  assert.deepEqual(evidence.members, saved);
  assert.equal(evidence.admittedAt, now);
});

test('unreadable, missing and repeated lower entries cannot shrink the checked prefix', async () => {
  for (const nodes of [[null, upper], [upper], [{ ...lower, pullRequest: {} }, upper],
    [{ ...lower, position: 2 }, upper], [{ ...upper, position: 1 }, upper],
    [lower, { ...upper, position: 3 }], [lower, { ...upper, headCommit: null }],
    [lower, { ...upper, headCommit: squash(groupSha, trunk) }],
    [lower, { ...upper, headCommit: { oid: groupSha, parents: { totalCount: 2, nodes: [{ oid: base }] } } }]]) {
    await assert.rejects(() => queueMembers(() => page(nodes), 931), /Ambiguous|Incomplete/);
  }
  assert.equal(tipFromMergeGroup({ ...group(930),
    'head_ref': 'refs/heads/gh-readonly-queue/other/pr-930-' + base }), null);
});

test('a delayed webhook cannot authorize a different temporary commit on the same PR and base', async () => {
  const unexpected = () => assert.fail('Unexpected authorization');
  await assert.rejects(() => authorizeMergeGroup(unexpected, () => page([single]), unexpected,
    { ...group(930), 'head_sha': headA }, unexpected), /group commit changed/);
});

test('a queue group cannot cover a failed lower run, a restack, a hold or changed membership', async t => {
  pinNow(t);
  const a = snapshot(pull(930, headA), files);
  const b = snapshot(pull(931, headB), files);
  for (const reason of ['failed', 'stack', 'hold', 'removed', 'rebuilt', 'unapproved', 'revoked', 'stale']) {
    const state = { requests: {}, grants: {} };
    for (const s of [a, b]) {
      observe(state, s, now);
      if (s === b || reason !== 'unapproved') decide(state, s, 'approve', s.identity, now);
    }
    const read = withCi(path => {
      if (path === '/pulls/930') return { ...pull(930, headA),
        stack: reason === 'stack' ? {} : null, labels: reason === 'hold' ? [{ name: 'do-not-merge' }] : [] };
      if (path === '/pulls/931') return pull(931, headB);
      if (path.includes('/files?')) return files;
      if (path.includes('/check-runs?')) return { 'check_runs': [] };
      throw new Error(path);
    }, reason === 'failed' ? headA : null, reason === 'stale' ? base : 'e'.repeat(40), 931);
    let calls = 0;
    const queue = () => {
      if (++calls === 2) {
        if (reason === 'removed') return page([{ ...upper, position: 1 }]);
        if (reason === 'rebuilt') return page([lower, { ...upper, headCommit: squash(headB, base) }]);
        if (reason === 'revoked') state.requests[930].status = 'rejected';
      }
      return page([lower, upper]);
    };
    await assert.rejects(() => authorizeMergeGroup(read, queue, () => assert.fail('Unexpected authorization'),
      group(931), (_, apply) => apply(state)), /ci-ok|stack|member changed|queue changed|authorization for #930|starts on main/);
  }
});

test('hold group authorization until final CI except for the owner-only Mac admission', async t => {
  pinNow(t);
  const a = snapshot(pull(930, headA), files);
  for (const native of [true, false]) {
    const state = { requests: {}, grants: {} };
    observe(state, a, now);
    decide(state, a, 'approve', a.identity, now);
    const writes = [];
    const read = path => {
      if (path === '/pulls/930') return pull(930, headA);
      if (path.includes('/files?')) return files;
      if (path.includes('/check-runs?')) return { check_runs: writes.length ? [
        { ...writes.at(-1), id: 8, app: { id: 6298472 } },
      ] : [] };
      throw new Error(path);
    };
    const check = status => authorizeMergeGroup(withCi(read, null, base, 930, status, native),
      () => page([single]), (_path, _method, body) => writes.push(body), group(930), (_, apply) => apply(state));
    await check('waiting');
    assert.equal(writes[0].status, native ? 'completed' : 'in_progress');
    assert.equal(writes[0].conclusion, native ? 'success' : undefined);
    assert.equal(!!state.queueGroups[groupSha].admittedAt, native);
    await check('success');
    assert.equal(writes.at(-1).conclusion, 'success');
    assert.equal(writes.at(-1).external_id, state.queueGroups[groupSha].external);
    assert.equal(writes.length, native ? 1 : 2);
  }
});
