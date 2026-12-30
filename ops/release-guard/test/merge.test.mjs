import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { Buffer } from 'node:buffer';
import { generateKeyPairSync } from 'node:crypto';
import process from 'node:process';
import { appId, bot, github, installation, owner, repo, repoId, resetGithubTokens,
  stateRepo } from '../lib/github.mjs';
import { freshGrant, revisionSender, snapshot } from '../lib/policy.mjs';
import { rememberGroup } from '../lib/queue-evidence.mjs';
import { bringUpToDate, refresh, retirePull } from '../lib/pulls.mjs';
import { gateFor } from '../lib/publication.mjs';
import { localNotice } from '../lib/worker.mjs';
import { settings } from './github-settings.mjs';

const branch = 'agent/tidy';
const base = '1'.repeat(40);
const head = '2'.repeat(40);
const landed = '3'.repeat(40);
const source = { number: 12, user: { id: bot }, title: 'Tidy list layout', body: '## Changelog',
  state: 'open', draft: true, 'changed_files': 1, commits: 1, additions: 2, deletions: 1,
  head: { ref: branch, sha: head, repo: { id: repoId } }, base: { ref: 'main', sha: base, repo: { id: repoId } },
  'created_at': new Date().toISOString() };
const files = [{ filename: 'app/lib/list/item_tile.dart' }];
const event = (action, pr) => ({ action, sender: { id: bot }, 'pull_request': pr });

test('only an exact GitHub revision event proves who introduced an owner-session change', () => {
  const s = snapshot(source, files);
  for (const action of ['opened', 'synchronize']) assert.equal(revisionSender(s, event(action, source)), bot);
  for (const action of ['ready_for_review', 'edited', 'labeled', 'reopened']) {
    assert.equal(revisionSender(s, event(action, source)), undefined);
  }
  for (const fields of [{ body: 'different' }, { title: 'different' }, { user: { id: 8 } },
    { base: { ...source.base, sha: head } }, { head: { ...source.head, repo: { id: 8 } } }]) {
    assert.equal(revisionSender(s, event('synchronize', { ...source, ...fields })), undefined);
  }
});

test('verified draft → ready → real CI → simultaneous close webhook and merge receipt → automatic next release', async t => {
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  process.env.GUARD_GITHUB = JSON.stringify({ id: appId, pem: privateKey.export({ type: 'pkcs8', format: 'pem' }) });
  process.env.GUARD_MODE = 'ship';
  const grant = freshGrant({ id: 'one', branch, author: bot, origin: 'owner-session', now: Date.now() - 5000 });
  let data = { schema: 1, requests: {}, grants: { one: grant }, releases: {}, incidents: {}, firstRelease: 42, last: { sha: base } };
  let seq = 0;
  let pull = structuredClone(source);
  const policy = settings();
  const checks = [];
  let merged = 0;
  let passed = false;
  const json = body => Response.json(body);
  t.mock.method(globalThis, 'fetch', async (input, options) => {
    const { pathname: p, origin } = new URL(input);
    assert.equal(origin, 'https://api.github.com');
    const body = options.body && JSON.parse(options.body);
    if (p === '/app/installations/' + installation + '/access_tokens') {
      return json({ token: 'fixture', 'expires_at': new Date(Date.now() + 3600000).toISOString() });
    }
    if (p === '/repos/' + stateRepo) return json({ id: 1503200288, private: true, 'default_branch': 'main' });
    if (p === '/repos/' + stateRepo + '/contents/guard.json') {
      if (options.method === 'PUT') {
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
    if (path === '/git/ref/heads/main') return json({ ref: 'refs/heads/main', object: { type: 'commit', sha: pull.base.sha } });
    if (path === '/actions/workflows/393139098/runs') return json({ 'workflow_runs': passed ? [{
      id: 11, 'run_number': 1, 'workflow_id': 393139098, repository: { id: repoId }, path: '.github/workflows/ci.yml',
      event: 'pull_request', 'head_sha': head, status: 'completed', conclusion: 'success',
    }] : [] });
    if (path === '/actions/runs/11/jobs') return json({ jobs: ['changes', 'lint', 'ci-ok'].map(name =>
      ({ name, conclusion: 'success', 'head_sha': head })) });
    if (path === '/commits/' + head + '/check-runs') return json({ 'check_runs': [] });
    if (path === '/check-runs') {
      assert.equal(body.head_sha, head);
      checks.push(body);
      return json({});
    }
    if (path === '/pulls/12/merge') {
      assert.equal(options.method, 'PUT');
      assert.deepEqual(body, { sha: head, 'merge_method': 'rebase' });
      assert.equal(checks.at(-1).conclusion, 'success');
      merged++;
      pull = { ...pull, state: 'closed', base: { ...pull.base, sha: landed } };
      await refresh(12, null, false, event('closed', pull));
      return json({ merged: true, sha: landed });
    }
    throw new Error('Unplanned GitHub operation ' + path);
  });
  await refresh(12, null, false, event('synchronize', pull));
  assert.equal(data.grants.one.pull, 12);
  assert.equal(checks.length, 0);
  pull.draft = false;
  assert.equal((await refresh(12, null, false, event('ready_for_review', pull))).status, 'authorized');
  assert.equal(checks.length, 1);
  assert.equal(checks[0].status, 'in_progress');
  assert(!Object.hasOwn(checks[0], 'conclusion'));
  assert.equal(merged, 0);
  passed = true;
  policy['/environments/ops'].can_admins_bypass = true;
  await assert.rejects(refresh(12, null, false), /Restore GitHub/);
  assert.equal(checks.at(-1).conclusion, 'failure');
  assert.match(checks.at(-1).output.title, /protection/i);
  assert.equal(merged, 0);
  policy['/environments/ops'].can_admins_bypass = false;
  await refresh(12, null, false);
  assert.equal(merged, 1);
  assert.equal(data.requests[12].merged, landed);
  assert.equal(data.requests[12].previous, 'authorized');
  const at = data.requests[12].mergedAt;
  assert(Number.isSafeInteger(at));
  await refresh(12, null, false, event('closed', pull));
  assert.equal(data.requests[12].mergedAt, at);
  assert.deepEqual(localNotice(data, owner).alert.merges, [{ number: 12, head, merged: landed }]);
  const notes = { de: 'Korrektur.', en: 'Layout fix.' };
  const evidence = { from: base, commits: [landed], notes: 'a'.repeat(64), store: { play: notes, 'app_store': notes } };
  assert.deepEqual(gateFor(data, { sha: landed }, evidence), []);
  assert.equal(gateFor(data, { sha: landed }, { ...evidence, commits: [head, landed] }).length, 1);
  pull.head.sha = '4'.repeat(40);
  await refresh(12, null, false, event('closed', pull));
  assert.equal(localNotice(data, owner).alert.merges, undefined);
});

test('an approved PR behind main is brought up to date without another owner decision', async () => {
  const item = snapshot(source, files);
  Object.assign(item, { status: 'approved', approvedBy: owner, approvedAt: Date.now(), contentKey: item.contentKey });
  const tip = '9'.repeat(40);
  let updated = false;
  const read = path => {
    if (path === '/git/ref/heads/main') return { object: { type: 'commit', sha: tip } };
    throw new Error(path);
  };
  const write = (path, method, body) => {
    assert.equal(path, '/pulls/12/update-branch');
    assert.equal(method, 'PUT');
    assert.deepEqual(body, { expected_head_sha: head });
    updated = true;
    return { message: 'Updating pull request branch.' };
  };
  assert.equal(await bringUpToDate(write, read, item, item), true);
  assert(updated);
  const current = path => {
    if (path === '/git/ref/heads/main') return { object: { type: 'commit', sha: base } };
    throw new Error(path);
  };
  assert.equal(await bringUpToDate(() => assert.fail('no write'), current, item, item), false);
});

test('inspect tokens never request merge_queues; queue tokens do', async t => {
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  process.env.GUARD_GITHUB = JSON.stringify({ id: appId, pem: privateKey.export({ type: 'pkcs8', format: 'pem' }) });
  resetGithubTokens();
  const seen = [];
  t.mock.method(globalThis, 'fetch', (input, options) => {
    const { pathname } = new URL(input);
    if (pathname === '/app/installations/' + installation + '/access_tokens') {
      const body = JSON.parse(options.body);
      seen.push(body.permissions);
      if (body.permissions.merge_queues) {
        return Response.json({ message: 'Resource not accessible by integration' }, { status: 403 });
      }
      return Response.json({ token: 'fixture-' + Object.keys(body.permissions).join(','),
        expires_at: new Date(Date.now() + 3600000).toISOString() });
    }
    throw new Error(pathname);
  });
  await github('inspect');
  assert.equal(Object.hasOwn(seen[0], 'merge_queues'), false);
  await assert.rejects(() => github('queue'), /Merge queue membership unavailable/);
  assert.deepEqual(seen[1], { 'merge_queues': 'read', 'pull_requests': 'read', contents: 'read' });
  await assert.rejects(() => github('enqueue'), /Merge queue enqueue unavailable/);
  assert.deepEqual(seen[2], { contents: 'write', 'pull_requests': 'write', 'merge_queues': 'write' });
  await github('publish');
  assert.deepEqual(seen[3], { contents: 'write', 'pull_requests': 'write' });
});

test('queued closure waits for an exact receipt and never lends it to another revision', () => {
  const now = Date.parse('2026-12-26T14:00:00Z');
  const open = { ...source, draft: false };
  const reviewed = snapshot(open, files);
  const closed = { ...open, state: 'closed', merged: true, 'merged_at': new Date(now).toISOString(),
    'merge_commit_sha': landed };
  const make = () => {
    const data = { grants: {}, incidents: {}, requests: {
      12: { ...reviewed, status: 'approved', approvedBy: owner, approvedAt: now - 1000, queued: { head } },
    } };
    rememberGroup(data, [{ number: 12, head, commit: landed, parent: base }],
      [data.requests[12]], now - 500).admittedAt = now - 500;
    return data;
  };
  const state = make();
  const close = (data, pr, at = now) => retirePull(data, snapshot(pr, files), pr, at, undefined,
    data.queueGroups[landed].external);
  close(state, { ...closed, merged: false, 'merge_commit_sha': null });
  const deadline = state.requests[12].receiptUntil;
  assert.equal(deadline, now + 600000);
  close(state, { ...closed, 'merge_commit_sha': null }, now + 10000);
  assert.equal(state.requests[12].receiptUntil, deadline);
  close(state, closed, now + 20000);
  assert.equal(state.requests[12].merged, landed);
  assert.equal(state.requests[12].mergedAt, now);
  assert.equal(state.requests[12].receiptUntil, undefined);
  close(state, { ...closed, 'merge_commit_sha': base });
  assert.equal(state.requests[12].merged, landed);
  for (const pr of [{ ...closed, head: { ...open.head, sha: '4'.repeat(40) } },
    { ...closed, title: 'Unreviewed change' }, { ...closed, labels: [{ name: 'do-not-merge' }] },
    { ...closed, 'merged_at': new Date(now + 72 * 3600000).toISOString() }]) {
    const changed = make();
    close(changed, pr);
    close(changed, pr);
    assert.equal(changed.requests[12].merged, undefined);
  }
});
