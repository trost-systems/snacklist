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
import { refresh } from '../lib/pulls.mjs';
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
      writes.push({ path: p, authorization: init.headers.Authorization, body });
      assert.equal(init.method, 'POST');
      assert.equal(init.headers.Authorization, 'Bearer fixture-write');
      assert.match(body.query, /enqueuePullRequest/);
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
    if (path === '/actions/workflows/393139098/runs') return json({ 'workflow_runs': [{
      id: 11, 'run_number': 1, 'workflow_id': 393139098, repository: { id: repoId }, path: '.github/workflows/ci.yml',
      event: 'pull_request', 'head_sha': head, status: 'completed', conclusion: 'success',
    }], 'total_count': 1 });
    if (path === '/actions/runs/11/jobs') return json({ jobs: ['changes', 'lint', 'ci-ok'].map(name =>
      ({ name, conclusion: 'success', 'head_sha': head })) });
    if (path === '/commits/' + head + '/check-runs') return json({ 'check_runs': [] });
    if (path === '/check-runs' || path.startsWith('/check-runs/')) return json({ id: 1 });
    if (path === '/actions/workflows/393725273/runs') return json({ 'workflow_runs': [] });
    if (path === '/actions/runs') return json({ 'workflow_runs': [], 'total_count': 0 });
    if (path.includes('/merge-async')) throw new Error('Single-PR enqueue must not call merge-async');
    throw new Error('Unplanned GitHub operation ' + path + ' ' + (init.method || 'GET'));
  });
  return {
    get data() { return data; },
    tokens, writes, pull,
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
  Object.assign(f.pull, { state: 'closed', merged: true, 'merged_at': new Date().toISOString(), 'merge_commit_sha': landed });
  await refresh(12, null, false);
  assert.equal(f.data.requests[12].merged, landed);
  assert.equal(f.data.requests[12].queued, undefined);
  assert.equal(reviewProgress(f.data, [12])[0].status, 'merged');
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
