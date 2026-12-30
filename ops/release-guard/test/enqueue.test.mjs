// Guard's merge-queue enqueue: GraphQL enqueuePullRequest, token scope, and tick.
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { Buffer } from 'node:buffer';
import { generateKeyPairSync } from 'node:crypto';
import process from 'node:process';
import { GET } from '../api/tick.js';
import { appId, github, installation, owner, repo, repoId, resetGithubTokens, stateRepo } from '../lib/github.mjs';
import { snapshot } from '../lib/policy.mjs';
import { reviewProgress } from '../lib/progress.mjs';
import { refresh, react } from '../lib/pulls.mjs';
import { rememberGroup } from '../lib/queue-evidence.mjs';
import { settings } from './github-settings.mjs';

const branch = 'agent/queue';
const base = '1'.repeat(40);
const head = '2'.repeat(40);
const landed = '3'.repeat(40);
const nodeId = 'PR_kwDOVToBNs4example';
const uid = '534858d0-52c3-4844-a828-e62ed2bf1c4e';
const secret = 't'.repeat(32);
const source = { number: 12, 'node_id': nodeId, user: { id: owner }, title: 'Queue this change', body: '## Changelog',
  state: 'open', draft: false, merged: false, 'changed_files': 1, commits: 1, additions: 2, deletions: 1,
  head: { ref: branch, sha: head, repo: { id: repoId } }, base: { ref: 'main', sha: base, repo: { id: repoId } },
  'created_at': new Date().toISOString() };
const files = [{ filename: 'scripts/smoke-remote.sh', patch: '@@\n+# deploy\n', status: 'modified',
  sha: '4'.repeat(40), additions: 1, deletions: 0 }];
const queued = { data: { enqueuePullRequest: { mergeQueueEntry: { id: 'MQE_1', position: 1, state: 'QUEUED' } } } };
const alreadyQueued = { data: { enqueuePullRequest: null },
  errors: [{ type: 'UNPROCESSABLE', message: 'Pull request is already in the queue' }] };

function fixture(t, options = {}) {
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  process.env.GUARD_GITHUB = JSON.stringify({ id: appId, pem: privateKey.export({ type: 'pkcs8', format: 'pem' }) });
  process.env.GUARD_MODE = 'gate';
  process.env.CRON_SECRET = secret;
  resetGithubTokens();
  let data = { schema: 1, requests: {}, grants: {}, releases: {}, incidents: {}, devices: [] };
  let seq = 0;
  const pull = structuredClone(source);
  const policy = settings();
  policy['/rules/branches/main'] = [...policy['/rules/branches/main'], { type: 'merge_queue' }];
  const tokens = [];
  const checks = [];
  let member = false;
  const writes = [];
  const json = (body, status = 200) => Response.json(body, { status });
  t.mock.method(globalThis, 'fetch', (input, init = {}) => {
    const url = new URL(input);
    assert.equal(url.origin, 'https://api.github.com');
    const body = init.body && JSON.parse(init.body);
    const p = url.pathname;
    if (p === '/app/installations/' + installation + '/access_tokens') {
      tokens.push(body.permissions);
      if (options.denyEnqueue && body.permissions.merge_queues === 'write') {
        return json({ message: 'Resource not accessible by integration' }, 403);
      }
      return json({ token: 'fixture-' + (body.permissions.merge_queues || body.permissions.contents || 'other'),
        'expires_at': new Date(Date.now() + 3600000).toISOString() });
    }
    if (p === '/graphql') {
      if (body.query.includes('query Queue(')) {
        assert.equal(init.headers.Authorization, 'Bearer fixture-read');
        return json({ data: { repository: { mergeQueue: { entries: { nodes: [{
          position: 1, pullRequest: { number: 12, headRefOid: head },
          headCommit: { oid: landed, parents: { totalCount: 1, nodes: [{ oid: base }] } },
        }] } } } } });
      }
      if (body.query.includes('query Membership')) {
        assert.equal(body.variables.number, 12);
        assert.equal(init.headers.Authorization, 'Bearer fixture-read');
        return json({ data: { repository: { pullRequest: { id: nodeId, number: 12, headRefOid: head,
          mergeQueueEntry: member ? { id: 'MQE_1' } : null } } } });
      }
      writes.push({ path: p, authorization: init.headers.Authorization, body });
      assert.equal(init.method, 'POST');
      assert.equal(init.headers.Authorization, 'Bearer fixture-write');
      if (body.query.includes('dequeuePullRequest')) {
        assert.equal(body.variables.id, nodeId);
        if (!options.stuck) member = false;
        return json({ data: { dequeuePullRequest: { mergeQueueEntry: { id: 'MQE_1' } } } });
      }
      assert.match(body.query, /enqueuePullRequest/);
      member = true;
      assert.equal(body.variables.pullRequestId, nodeId);
      assert.equal(body.variables.expectedHeadOid, head);
      const graphql = options.graphql;
      if (graphql) return json(graphql, options.graphqlStatus || 200);
      return json(queued);
    }
    if (p === '/repos/' + stateRepo) return json({ id: 1503200288, private: true, 'default_branch': 'main' });
    if (p === '/repos/' + stateRepo + '/contents/guard.json') {
      if (init.method === 'PUT') {
        assert.equal(body.sha, String(seq++));
        data = JSON.parse(Buffer.from(body.content, 'base64'));
        return json({});
      }
      return json({ sha: String(seq), encoding: 'base64', content: Buffer.from(JSON.stringify(data)).toString('base64') });
    }
    assert(p.startsWith('/repos/' + repo));
    const path = p.slice(('/repos/' + repo).length) || '/';
    if (Object.hasOwn(policy, path)) return json(policy[path]);
    if (path === '/pulls/12') return json(pull);
    if (path === '/pulls/12/files') return json(files);
    if (path === '/pulls') return json(pull.state === 'open' ? [pull] : []);
    if (path === '/git/ref/heads/main') return json({ ref: 'refs/heads/main', object: { type: 'commit', sha: base } });
    if (path === '/git/commits/' + landed) return json({ sha: landed, tree: { sha: head },
      parents: [{ sha: options.parent || base }] });
    if (path === '/compare/' + landed + '...main') return json({ status: 'identical', merge_base_commit: { sha: landed } });
    if (path === '/commits/' + landed + '/check-runs') {
      if (options.wire) {
        const group = checks.filter(c => c.body.head_sha === landed || c.path === '/check-runs/8');
        const latest = group.at(-1)?.body;
        return json({ total_count: latest ? 1 : 0, check_runs: latest ?
          [{ id: 8, head_sha: landed, app: { id: appId }, ...latest }] : [] });
      }
      return json({ total_count: 1, check_runs: [{ id: 8, head_sha: landed, name: 'Snacklist release authorization',
        app: { id: appId }, status: 'completed', conclusion: 'success',
        external_id: options.external || data.queueGroups[landed].external }] });
    }
    if (path === '/actions/workflows/393139098/runs' && url.searchParams.get('event') === 'merge_group') {
      return json({ total_count: 1, workflow_runs: [{ id: 13, run_number: 8,
        workflow_id: 393139098, repository: { id: repoId }, head_repository: { id: repoId },
        head_branch: 'gh-readonly-queue/main/pr-12-' + base,
        path: '.github/workflows/ci.yml', event: 'merge_group', head_sha: landed,
        status: options.waiting ? 'in_progress' : 'completed',
        conclusion: options.ci || 'success' }] });
    }
    if (path === '/actions/runs/13/jobs') return json({ total_count: 1, jobs: [{ name: 'ci-ok',
      run_id: 13, head_sha: landed, conclusion: 'success', status: 'completed' }] });
    if (path === '/actions/workflows/393139098/runs') return json({ 'workflow_runs': [{
      id: 11, 'run_number': 1, 'workflow_id': 393139098, repository: { id: repoId }, path: '.github/workflows/ci.yml',
      event: 'pull_request', 'head_sha': head, status: 'completed', conclusion: 'success',
    }], 'total_count': 1 });
    if (path === '/actions/runs/11/jobs') return json({ jobs: ['changes', 'lint', 'ci-ok'].map(name =>
      ({ name, conclusion: 'success', 'head_sha': head })) });
    if (path === '/commits/' + head + '/check-runs') return json({ 'check_runs': [] });
    if (path === '/check-runs' || path.startsWith('/check-runs/')) {
      checks.push({ path, body });
      return json({ id: 1 });
    }
    if (path === '/actions/workflows/393725273/runs') return json({ 'workflow_runs': [] });
    if (path === '/actions/runs') return json({ 'workflow_runs': [], 'total_count': 0 });
    if (path.includes('/merge-async')) throw new Error('Single-PR enqueue must not call merge-async');
    throw new Error('Unplanned GitHub operation ' + path + ' ' + (init.method || 'GET'));
  });
  return {
    get data() { return data; },
    tokens, writes, pull, checks,
    admit() {
      const approval = rememberGroup(data, [{ number: 12, head, commit: landed, parent: base }],
        [data.requests[12]], Date.now());
      approval.admittedAt = Date.now();
    },
    async approve() {
      const item = await refresh(12, null, false);
      assert.equal(item.status, 'pending');
      return refresh(12, { action: 'approve', identity: snapshot(pull, files).identity }, false);
    },
  };
}

test('GraphQL enqueuePullRequest queues the approved head and records merging', async t => {
  const f = fixture(t);
  await f.approve();
  assert.equal(f.writes.length, 1);
  assert.deepEqual(f.writes[0].body.variables, { pullRequestId: nodeId, expectedHeadOid: head });
  assert.equal(f.data.requests[12].queued.phase, 'enqueued');
  assert.equal(f.data.requests[12].queued.head, head);
  assert.equal(reviewProgress(f.data, [12])[0].status, 'merging');
  assert(f.tokens.some(p => p.merge_queues === 'write' && p.contents === 'write' && p.pull_requests === 'write'));
});

test('an already-queued GraphQL error is treated as enqueued', async t => {
  const f = fixture(t, { graphql: alreadyQueued });
  await f.approve();
  assert.equal(f.writes.length, 1);
  assert.equal(f.data.requests[12].queued.phase, 'enqueued');
  assert.equal(reviewProgress(f.data, [12])[0].status, 'merging');
  await refresh(12, null, false);
  assert.equal(f.writes.length, 2);
  assert.equal(f.data.requests[12].queued.phase, 'enqueued');
  assert.equal(reviewProgress(f.data, [12])[0].status, 'merging');
});

test('a failed GraphQL enqueue clears Merging and logs GitHub’s message', async t => {
  const warnings = [];
  t.mock.method(console, 'warn', (...args) => { warnings.push(args); });
  const f = fixture(t, { graphql: { data: { enqueuePullRequest: null },
    errors: [{ message: 'Merge queue is disabled' }] } });
  await f.approve();
  assert.equal(f.data.requests[12].queued, undefined);
  assert.equal(f.data.requests[12].status, 'approved');
  assert.equal(reviewProgress(f.data, [12])[0].status, 'approved');
  assert(warnings.some(args => args.includes('Merge queue is disabled')));
});

test('a later refresh retries a failed GraphQL enqueue', async t => {
  const warnings = [];
  t.mock.method(console, 'warn', (...args) => { warnings.push(args); });
  let attempts = 0;
  const f = fixture(t, { get graphql() {
    attempts++;
    return attempts === 1 ? { errors: [{ message: 'Something went wrong' }] } : queued;
  } });
  await f.approve();
  assert.equal(f.data.requests[12].queued, undefined);
  await refresh(12, null, false);
  assert.equal(f.writes.length, 2);
  assert.equal(f.data.requests[12].queued.phase, 'enqueued');
  assert.equal(reviewProgress(f.data, [12])[0].status, 'merging');
});

test('a closed merged pull request records the receipt after enqueue', async t => {
  const f = fixture(t);
  await f.approve();
  f.admit();
  Object.assign(f.pull, { state: 'closed', merged: true, 'merged_at': new Date().toISOString(), 'merge_commit_sha': landed });
  await refresh(12, null, false);
  assert.equal(f.data.requests[12].merged, landed);
  assert.equal(f.data.requests[12].queued, undefined);
  assert.equal(reviewProgress(f.data, [12])[0].status, 'merged');
});

test('real webhook path waits for the queue run, rechecks, and credits only the resulting squash SHA', async t => {
  const options = { waiting: true, wire: true };
  const f = fixture(t, options);
  const repository = { id: repoId };
  await f.approve();
  await react('merge_group', { repository, action: 'checks_requested', merge_group: {
    base_ref: 'refs/heads/main', base_sha: base, head_sha: landed,
    head_ref: 'refs/heads/gh-readonly-queue/main/pr-12-' + base,
  } });
  assert.equal(f.checks.at(-1).body.status, 'in_progress');
  const proof = f.checks.at(-1).body.external_id;
  assert.equal(f.data.queueGroups[landed].admittedAt, undefined);
  options.waiting = false;
  const completion = { repository, action: 'completed', 'workflow_run': {
    workflow_id: 393139098, head_sha: landed, event: 'merge_group', conclusion: 'success',
  } };
  await react('workflow_run', completion);
  assert.equal(f.checks.at(-1).path, '/check-runs/8');
  assert.equal(f.checks.at(-1).body.conclusion, 'success');
  assert.equal(f.checks.at(-1).body.external_id, proof);
  Object.assign(f.pull, { state: 'closed', merged: true, merged_at: new Date().toISOString(), merge_commit_sha: landed });
  await react('pull_request', { repository, action: 'closed', number: 12, pull_request: f.pull });
  const receipt = f.data.requests[12];
  assert.equal(receipt.merged, landed);
  assert.equal(receipt.queueReceipt, proof);
  assert.equal(receipt.approvedBy, owner);
  await react('workflow_run', completion);
  assert.deepEqual(f.data.requests[12], receipt);
  assert.equal(f.data.queueClaims[12], undefined);
});

test('missing Merge queues write fails closed with a clear refusal', async t => {
  const f = fixture(t, { denyEnqueue: true });
  const item = await refresh(12, null, false);
  await assert.rejects(() => refresh(12, { action: 'approve', identity: item.identity }, false),
    /Merge queue enqueue unavailable/);
  assert.equal(f.writes.length, 0);
});

test('tick retries a leftover pending merge-queue UUID through GraphQL', async t => {
  const f = fixture(t);
  await f.approve();
  f.data.requests[12].queued = { at: Date.now(), head, identity: f.data.requests[12].identity,
    phase: 'pending', uuid: uid };
  const slot = Math.floor(Date.now() / 120000);
  const odd = (slot % 2 ? slot : slot + 1) * 120000;
  t.mock.method(Date, 'now', () => odd);
  f.data.requests[12].checked = odd;
  const response = await GET(new Request('https://snacklist-release-guard.vercel.app/api/tick', {
    headers: { authorization: 'Bearer ' + secret },
  }));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ready: true });
  assert.equal(f.writes.length, 2);
  assert.equal(f.data.requests[12].queued.phase, 'enqueued');
  assert.equal(f.data.requests[12].queued.uuid, undefined);
});

test('enqueuePullRequest rejects a missing node id or head before calling GitHub', async t => {
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  process.env.GUARD_GITHUB = JSON.stringify({ id: appId, pem: privateKey.export({ type: 'pkcs8', format: 'pem' }) });
  resetGithubTokens();
  const calls = [];
  t.mock.method(globalThis, 'fetch', (input, init = {}) => {
    const { pathname } = new URL(input);
    calls.push(pathname);
    if (pathname === '/app/installations/' + installation + '/access_tokens') {
      return Response.json({ token: 'fixture-write', 'expires_at': new Date(Date.now() + 3600000).toISOString() });
    }
    throw new Error(pathname + ' ' + (init.method || 'GET'));
  });
  const enqueue = await github('enqueue');
  for (const [id, oid] of [
    ['', head], ['../pulls/12', head], ['PR_kwDOVToBNs4example', ''],
    [nodeId, 'abc'], [nodeId, '0'.repeat(40)], [null, head], [nodeId, null],
  ]) {
    assert.throws(() => enqueue.enqueuePullRequest(id, oid), /Invalid merge queue enqueue/);
  }
  assert.deepEqual(calls, ['/app/installations/' + installation + '/access_tokens']);
});

test('tick recovers a delayed merge commit even on the idle half of the schedule', async t => {
  const f = fixture(t);
  const slot = Math.floor(Date.now() / 120000);
  const odd = (slot % 2 ? slot + 2 : slot + 1) * 120000;
  t.mock.method(Date, 'now', () => odd);
  await f.approve();
  f.admit();
  Object.assign(f.pull, { state: 'closed', merged: true, 'merged_at': new Date(odd).toISOString() });
  await refresh(12, null, false);
  assert.equal(reviewProgress(f.data, [12])[0].status, 'merging');
  f.pull.merge_commit_sha = landed;
  const response = await GET(new Request('https://snacklist-release-guard.vercel.app/api/tick', {
    headers: { authorization: 'Bearer ' + secret },
  }));
  assert.equal(response.status, 200);
  assert.equal(f.writes.length, 1);
  assert.equal(f.data.requests[12].merged, landed);
  assert.equal(reviewProgress(f.data, [12])[0].status, 'merged');
});

test('an edit restored before the #990 webhook still withdraws the group and the enqueue', async t => {
  const f = fixture(t);
  await f.approve();
  f.admit();
  const claim = structuredClone(f.data.queueClaims[12]);
  // The PR API already has the original title, but this signed event proves
  // a different version was visible after the queue entry was created.
  await react('pull_request', { repository: { id: repoId }, action: 'edited', number: 12,
    pull_request: { ...f.pull, title: 'Unreviewed edit', updated_at: new Date().toISOString() } });
  assert.equal(f.writes.length, 2);
  assert.match(f.writes.at(-1).body.query, /dequeuePullRequest/);
  assert.equal(f.data.queueGroups[landed].members[0].key, claim.key);
  assert(f.data.queueGroups[landed].revokedAt && f.data.queueGroups[landed].retiredAt);
  assert.equal(f.data.queueClaims[12], undefined);
  assert.equal(f.data.requests[12].status, 'pending');
  assert.equal(f.data.requests[12].approvedBy, undefined);
  assert(f.checks.some(c => c.path === '/check-runs/8' && c.body.conclusion === 'failure'));
  await refresh(12, null, false);
  assert.equal(f.writes.length, 2);
  Object.assign(f.pull, { state: 'closed', merged: true, merged_at: new Date().toISOString(), merge_commit_sha: landed });
  await refresh(12, null, false);
  assert.equal(f.data.requests[12].merged, undefined);
  assert.equal(f.data.incidents['queue-12-receipt'].status, 'pending');
});

test('hold leaves a durable withdrawal and an alert until confirmed absent', async t => {
  const options = { stuck: true };
  const f = fixture(t, options);
  await f.approve();
  f.admit();
  f.pull.labels = [{ name: 'do-not-merge' }];
  await refresh(12, null, false);
  assert.equal(f.data.requests[12].status, 'held');
  assert(f.data.queueClaims[12].revokedAt);
  assert.equal(f.data.incidents['queue-12-withdraw'].status, 'pending');
  options.stuck = false;
  await refresh(12, null, false);
  assert.equal(f.data.queueClaims[12], undefined);
  assert.equal(f.data.incidents['queue-12-withdraw'].status, 'resolved');
  f.pull.labels = [];
  await refresh(12, null, false);
  assert.equal(f.data.requests[12].status, 'pending');
});

for (const [reason, options] of Object.entries({
  unadmitted: {}, external: { external: 'other-proof' }, parent: { parent: head }, ci: { ci: 'failure' },
})) {
  test('a ' + reason + ' mismatch can never create a queue receipt', async t => {
    const f = fixture(t, options);
    await f.approve();
    if (reason !== 'unadmitted') f.admit();
    Object.assign(f.pull, { state: 'closed', merged: true, merged_at: new Date().toISOString(), merge_commit_sha: landed });
    await refresh(12, null, false);
    const first = f.data.incidents['queue-12-receipt'];
    assert.equal(first.status, 'pending');
    assert.equal(f.data.requests[12].merged, undefined);
    const later = f.data.requests[12].receiptUntil + 1;
    t.mock.method(Date, 'now', () => later);
    await refresh(12, null, false);
    await refresh(12, null, false);
    assert.equal(f.data.requests[12].merged, undefined);
    assert.equal(f.data.incidents['queue-12-receipt'].identity, first.identity);
  });
}
