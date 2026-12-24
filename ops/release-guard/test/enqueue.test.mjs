// Guard's merge-queue enqueue: token scope, pending UUID polls, and tick.
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { Buffer } from 'node:buffer';
import { generateKeyPairSync } from 'node:crypto';
import process from 'node:process';
import { GET } from '../api/tick.js';
import { appId, installation, owner, repo, repoId, resetGithubTokens, stateRepo } from '../lib/github.mjs';
import { snapshot } from '../lib/policy.mjs';
import { reviewProgress } from '../lib/progress.mjs';
import { refresh } from '../lib/pulls.mjs';
import { settings } from './github-settings.mjs';

const branch = 'agent/queue';
const base = '1'.repeat(40);
const head = '2'.repeat(40);
const landed = '3'.repeat(40);
const uid = '534858d0-52c3-4844-a828-e62ed2bf1c4e';
const nextUid = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
const secret = 't'.repeat(32);
const source = { number: 12, user: { id: owner }, title: 'Queue this change', body: '## Changelog',
  state: 'open', draft: false, 'changed_files': 1, commits: 1, additions: 2, deletions: 1,
  head: { ref: branch, sha: head, repo: { id: repoId } }, base: { ref: 'main', sha: base, repo: { id: repoId } },
  'created_at': new Date().toISOString() };
const files = [{ filename: 'scripts/smoke-remote.sh', patch: '@@\n+# deploy\n', status: 'modified',
  sha: '4'.repeat(40), additions: 1, deletions: 0 }];
const pending = (uuid = uid) => ({ status: 'pending', details: { uuid, 'expected_head_sha': head,
  'merge_action': 'merge_queue', 'merge_method': 'default', 'bypass_rules': false } });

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
  const polls = [];
  const json = (body, status = 200) => Response.json(body, { status });
  t.mock.method(globalThis, 'fetch', async (input, init = {}) => {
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
    if (path === '/pulls') return json([pull]);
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
    if (path === '/pulls/12/merge-async' && init.method === 'PUT') {
      writes.push(body);
      assert.equal(init.headers.Authorization, 'Bearer fixture-write');
      if (options.put) return json(options.put, options.putStatus || 202);
      return json(pending(writes.length === 1 ? uid : nextUid), 202);
    }
    if (path === '/pulls/12/merge-async/' + uid) {
      polls.push(path);
      assert.equal(init.method, 'GET');
      if (options.pollStatus === 404) return json({ message: 'Not Found' }, 404);
      return json(options.poll || pending());
    }
    throw new Error('Unplanned GitHub operation ' + path + ' ' + (init.method || 'GET'));
  });
  return {
    get data() { return data; },
    tokens, writes, polls, pull,
    async approve() {
      const item = await refresh(12, null, false);
      assert.equal(item.status, 'pending');
      return refresh(12, { action: 'approve', identity: snapshot(pull, files).identity }, false);
    },
  };
}

test('a pending merge-queue PUT is reconciled by GET instead of a second enqueue', async t => {
  const f = fixture(t, { poll: { status: 'enqueued', details: { message: 'Queued' } } });
  await f.approve();
  assert.equal(f.writes.length, 1);
  assert.deepEqual(f.writes[0], { sha: head, 'merge_action': 'merge_queue', 'bypass_rules': false });
  assert.equal(f.data.requests[12].queued.phase, 'pending');
  assert.equal(f.data.requests[12].queued.uuid, uid);
  assert.equal(reviewProgress(f.data, [12])[0].status, 'merging');
  assert(f.tokens.some(p => p.merge_queues === 'write' && p.contents === 'write' && p.pull_requests === 'write'));
  await refresh(12, null, false);
  assert.equal(f.writes.length, 1);
  assert.deepEqual(f.polls, ['/pulls/12/merge-async/' + uid]);
  assert.equal(f.data.requests[12].queued.phase, 'enqueued');
  assert.equal(reviewProgress(f.data, [12])[0].status, 'merging');
});

test('a failed merge-queue poll clears Merging and logs GitHub’s message', async t => {
  const warnings = [];
  t.mock.method(console, 'warn', (...args) => { warnings.push(args); });
  const f = fixture(t, { poll: { status: 'failed', details: { message: 'Enqueuer is not authorized to merge' } } });
  await f.approve();
  assert.equal(reviewProgress(f.data, [12])[0].status, 'merging');
  await refresh(12, null, false);
  assert.equal(f.writes.length, 1);
  assert.equal(f.data.requests[12].queued, undefined);
  assert.equal(f.data.requests[12].status, 'approved');
  assert.equal(reviewProgress(f.data, [12])[0].status, 'approved');
  assert(warnings.some(args => args.includes('Enqueuer is not authorized to merge')));
});

test('an immediate failed enqueue does not leave the inbox on merging', async t => {
  const warnings = [];
  t.mock.method(console, 'warn', (...args) => { warnings.push(args); });
  const f = fixture(t, { put: { status: 'failed', details: { message: 'Merge queue is disabled' } } });
  await f.approve();
  assert.equal(f.data.requests[12].queued, undefined);
  assert.equal(reviewProgress(f.data, [12])[0].status, 'approved');
  assert(warnings.some(args => args.includes('Merge queue is disabled')));
});

test('a merged async result records the receipt like the immediate merge path', async t => {
  const f = fixture(t, { poll: { status: 'merged', details: { sha: landed } } });
  await f.approve();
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

test('tick polls a pending merge-queue UUID on an idle odd tick without another PUT', async t => {
  const f = fixture(t, { poll: { status: 'enqueued', details: { message: 'Queued' } } });
  await f.approve();
  // Force the idle odd two-minute window that used to skip the pass.
  const slot = Math.floor(Date.now() / 120000);
  const odd = (slot % 2 ? slot : slot + 1) * 120000;
  t.mock.method(Date, 'now', () => odd);
  f.data.requests[12].checked = odd;
  const response = await GET(new Request('https://snacklist-release-guard.vercel.app/api/tick', {
    headers: { authorization: 'Bearer ' + secret },
  }));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ready: true });
  assert.equal(f.writes.length, 1);
  assert.deepEqual(f.polls, ['/pulls/12/merge-async/' + uid]);
  assert.equal(f.data.requests[12].queued.phase, 'enqueued');
});
