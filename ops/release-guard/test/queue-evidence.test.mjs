import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { appId, bot, checkName, owner, repoId } from '../lib/github.mjs';
import { decide, freshGrant, observe, revokeSession, snapshot } from '../lib/policy.mjs';
import { alertQueue, currentGroup, rememberGroup, validClaim } from '../lib/queue-evidence.mjs';
import { groupCI } from '../lib/queue-ci.mjs';
import { invalidateClaims, leaveQueue, withdraw } from '../lib/withdraw.mjs';
import { notices, fallbackNotice, reserveNotices } from '../lib/notify.mjs';
import { reviewSignal } from '../lib/attention.mjs';
import { stopChangedDelivery } from '../lib/pulls.mjs';

const now = Date.parse('2026-12-30T00:00:00Z');
const hash = n => String(n).repeat(40);
const branch = n => 'agent/work-' + n;
const pull = number => ({
  number, user: { id: bot }, title: 'Tidy', body: '## Changelog\nnone',
  head: { sha: hash(number), ref: branch(number), repo: { id: repoId } },
  base: { ref: 'main', sha: hash(9), repo: { id: repoId } },
  changed_files: 1, commits: 1, created_at: new Date(now).toISOString(),
  additions: 2, deletions: 1, labels: [], state: 'open',
});
const files = [{ filename: 'app/lib/list/tile.dart', patch: '@@\n+hello', status: 'modified' }];
function grouped() {
  const grant = freshGrant({ id: 'one', author: bot, branch: branch(1), origin: 'owner-session', now: now - 1000 });
  const state = { grants: { one: grant }, requests: {}, incidents: {}, releases: {} };
  const lower = observe(state, snapshot(pull(1), files), now, bot);
  const upper = observe(state, snapshot(pull(2), files), now);
  decide(state, upper, 'approve', upper.identity, now);
  const entries = [{ number: 1, head: hash(1), commit: hash(3), parent: hash(9) },
    { number: 2, head: hash(2), commit: hash(4), parent: hash(3) }];
  const a = rememberGroup(state, entries.slice(0, 1), [lower], now);
  const b = rememberGroup(state, entries, [lower, upper], now);
  return { state, a, b };
}

test('revoking a lower grant withdraws all groups and keeps the original evidence', () => {
  const { state, a, b } = grouped();
  assert(currentGroup(state, b, now));
  const saved = structuredClone(b.members);
  revokeSession(state, 'one', now + 1);
  assert(!currentGroup(state, b, now + 1));
  assert.equal(a.revokedAt, now + 1);
  assert.equal(b.revokedAt, now + 1);
  assert.deepEqual(b.members, saved);
  assert.equal(b.members[0].grantId, 'one');
  assert.equal(b.members[1].approvedBy, owner);
  assert.equal(state.requests[1].status, 'pending');
  assert(validClaim(state, state.requests[2], now + 1));
  assert.throws(() => decide(state, state.requests[1], 'approve', state.requests[1].identity, now + 1));
});

test('missing deliveries cannot extend a grant, survive policy drift, or mask an edited lower PR', () => {
  for (const reason of ['expiry', 'drift', 'label', 'rebase', 'draft', 'change', 'grant']) {
    const { state, a, b } = grouped();
    const p = pull(1);
    if (reason === 'grant') state.grants.one.revoked = true;
    if (reason === 'label') p.labels.push({ id: 21, name: 'legal-go' });
    if (reason === 'rebase') p.base.sha = hash(8);
    if (reason === 'draft') p.draft = true;
    if (reason === 'change') p.body += ' claim';
    observe(state, snapshot(p, files), now + 1);
    const at = reason === 'expiry' ? state.grants.one.expires : now + 1;
    assert.equal(invalidateClaims(state, at, reason === 'drift'), true, reason);
    assert(a.revokedAt && b.revokedAt, reason);
  }
});

test('a late callback about a previous revision cannot revoke a replacement', () => {
  const { state } = grouped();
  const prior = { ...pull(1), 'updated_at': new Date(now - 3000).toISOString() };
  const event = { number: 1, 'pull_request': prior, action: 'labeled' };
  assert.equal(stopChangedDelivery(state, event, now), false);
  prior.updated_at = new Date(now + 1000).toISOString();
  prior.head.sha = hash(8);
  assert.equal(stopChangedDelivery(state, event, now), false);
  prior.head.sha = hash(1);
  assert(stopChangedDelivery(state, { ...event, action: 'edited', changes: { body: { from: 'different' } } }, now + 1));
});

test('dequeue is scoped to the current PR head and confirms removal even after mutation errors', async () => {
  const claim = { number: 1, head: hash(1) };
  const member = headRefOid => ({ data: { repository: { pullRequest: {
    number: 1, headRefOid, id: 'PR_testId', mergeQueueEntry: { id: 'entry' },
  } } } });
  await leaveQueue(claim, () => member(hash(2)), () => assert.fail('new head'));
  await assert.rejects(leaveQueue(claim, () => ({ errors: [{}] }), () => assert.fail('missing membership')));
  await assert.rejects(leaveQueue(claim, () => member(hash(1)), () => ({})), /withdrawal/);
  const { state, a, b } = grouped();
  let dequeued = false;
  const patched = [];
  const read = path => {
    const sha = path.split('/')[2];
    if (sha === a.sha) throw new Error('one check unavailable');
    const external = sha === b.sha ? b.external : state.requests[1].identity;
    const check = { id: sha === hash(1) ? 5 : 6, app: { id: appId }, name: checkName,
      'external_id': external, conclusion: 'success' };
    return { check_runs: [check, { ...check, id: 7, app: { id: 1 } }, { ...check, id: 8, external_id: 'changed' }] };
  };
  const result = await withdraw(state.queueClaims[1], [a, b], read, (path, method, body) => {
    assert.equal(method, 'PATCH');
    assert.equal(body.conclusion, 'failure');
    patched.push(path);
  }, () => {
    const row = member(hash(1));
    if (dequeued) row.data.repository.pullRequest.mergeQueueEntry = null;
    return row;
  }, id => { assert.equal(id, 'PR_testId'); dequeued = true; });
  assert(dequeued);
  assert.equal(result, false);
  assert.deepEqual(patched.sort(), ['/check-runs/5', '/check-runs/6']);
});

test('a later push check or an older passing run cannot replace queue-specific ci-ok', async () => {
  const { a } = grouped();
  const run = { id: 100, 'run_number': 1, status: 'completed', conclusion: 'success',
    repository: { id: repoId }, 'head_repository': { id: repoId }, event: 'merge_group', 'head_sha': a.sha,
    'head_branch': 'gh-readonly-queue/main/pr-1-' + a.base, path: '.github/workflows/ci.yml', 'workflow_id': 393139098 };
  const job = { 'run_id': 100, name: 'ci-ok', status: 'completed', conclusion: 'success', 'head_sha': a.sha };
  const ci = (runs, jobs = [job]) => groupCI(path => path.includes('event=merge_group') ?
    { total_count: runs.length, workflow_runs: runs } : { total_count: jobs.length, jobs }, a);
  assert.equal(await ci([run]), 'success');
  assert.equal(await ci([]), 'waiting');
  assert.equal(await ci([run, { ...run, run_number: 2, status: 'in_progress' }]), 'waiting');
  for (const change of [{ event: 'push' }, { head_repository: { id: 4 } }, { head_branch: 'main' },
    { conclusion: 'cancelled' }, { workflow_id: 123 }, { head_sha: hash(5) }]) {
    assert.equal(await ci([run, { ...run, run_number: 2, ...change }]), 'invalid');
  }
  for (const jobs of [[], [job, job], [{ ...job, run_id: 200 }], [{ ...job, conclusion: 'skipped' }]]) {
    assert.equal(await ci([run], jobs), 'invalid');
  }
});

test('one private owner alert per failed receipt uses only the number and cannot approve a PR', () => {
  const { state } = grouped();
  alertQueue(state, 1, 'receipt', now);
  alertQueue(state, 1, 'receipt', now + 1);
  const work = reserveNotices(state, null, now + 2);
  assert.equal(work.batch.length, 1);
  const [notice] = notices(work.batch);
  assert.match(notice.title, /#1 · Unverified merge/);
  assert(!JSON.stringify(notice).includes('Tidy'));
  assert.match(fallbackNotice([{ ...work.batch[0], type: 'fallback' }]), /merge queue.*#1/);
  const identity = state.incidents['queue-1-receipt'].identity;
  assert.throws(() => reviewSignal(state, { action: 'approve', identity }, now + 3));
  reviewSignal(state, { action: 'acknowledge', identity }, now + 4);
  alertQueue(state, 1, 'receipt', now + 5);
  assert.equal(state.incidents['queue-1-receipt'].status, 'resolved');
  assert.equal(state.requests[1].status, 'authorized');
});
