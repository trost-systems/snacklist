// Real guard code, synthetic GitHub repository. No token, PR decision or
// network access leaves the test process.
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { Buffer } from 'node:buffer';
import { generateKeyPairSync } from 'node:crypto';
import { readFileSync } from 'node:fs';
import process from 'node:process';
import { appId, bot, checkName, github, installation, owner, repo, repoId, stateRepo } from '../lib/github.mjs';
import { observe, revisionSender, snapshot } from '../lib/policy.mjs';
import { inspectPull, publishCheck, react, refresh } from '../lib/pulls.mjs';
import { basis, inspectPrefix, layout } from '../lib/stack.mjs';
import { confirmedPrefix, mergeResult, reconcileStack, reservation, reserve } from '../lib/stack-merge.mjs';
import { localNotice } from '../lib/worker.mjs';
import { describe, land } from '../../../scripts/release/stack.mjs';
import { settings } from './github-settings.mjs';

const oid = n => n.toString(16).padStart(40, '0');
const now = new Date().toISOString();
const ref = (name, n) => ({ ref: name, sha: oid(n), repo: { id: repoId } });
const uid = '534858d0-52c3-4844-a828-e62ed2bf1c4e';
const pending = head => ({ status: 'pending', details: { uuid: uid, 'expected_head_sha': head,
  'merge_action': 'default', 'merge_method': 'rebase', 'bypass_rules': false } });
const key = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ type: 'pkcs8', format: 'pem' });
const tracked = (name, sha) => ({ ref: 'refs/heads/' + name, object: { type: 'commit', sha } });

function fixture(t) {
  process.env.GUARD_GITHUB = JSON.stringify({ id: appId, pem: key });
  process.env.GUARD_MODE = 'gate';
  const names = ['main', 'agent/grants', 'agent/offline'];
  const pulls = [1, 2].map(n => ({
    number: n, state: 'open', draft: false, merged: false, 'merged_at': null,
    user: { id: bot }, title: n === 1 ? 'Check exact grants' : 'Mixed-version offline tests',
    body: '## Changelog\n\nnone', 'created_at': now, 'changed_files': 1,
    additions: 2, deletions: 1, commits: 1, labels: [],
    head: ref(names[n], n), base: ref(names[n - 1], n - 1),
    stack: { id: 333, number: 30, base: { ref: 'main', sha: oid(0) }, size: 2, position: n },
  }));
  const files = ['supabase/migrations/grants.sql', 'app/test/list/offline_test.dart'];
  const checks = new Map();
  const routes = settings();
  const writes = [];
  let seq = 0;
  let state = { schema: 1, requests: {}, grants: {}, releases: {}, incidents: {}, devices: [] };
  const ctx = {
    pulls, files, checks, routes, writes, checkWrites: [], ci: [true, true], main: oid(0),
    get state() { return state; },
    get job() { return state.stackMerges?.[333]; },
    info() { return { number: 30, id: 333, open: true, base: { ref: 'main' }, 'pull_requests': structuredClone(pulls) }; },
    merged(n) {
      const row = pulls[n - 1];
      Object.assign(row, { merged: true, state: 'closed', 'merged_at': now, 'merge_commit_sha': oid(n + 10) });
      ctx.main = row.merge_commit_sha;
    },
    success(item) {
      checks.set(item.head, { id: 50 + item.number, app: { id: appId }, name: checkName, 'head_sha': item.head,
        'external_id': item.identity, status: 'completed', conclusion: 'success', output: {} });
    },
    read(path) {
      const url = new URL('https://api.github.com' + path);
      const p = url.pathname;
      if (Object.hasOwn(routes, p)) return routes[p];
      if (p === '/stacks/30') return ctx.info();
      if (p === '/git/ref/heads/main') return tracked('main', ctx.main);
      if (p.startsWith('/git/ref/heads/')) {
        const r = pulls.find(r => p === '/git/ref/heads/' + r.head.ref);
        return tracked(r.head.ref, r.head.sha);
      }
      if (/^\/pulls\/[12]$/.test(p)) return structuredClone(pulls[Number(p.at(-1)) - 1]);
      if (p.endsWith('/files')) return [{ filename: files[Number(p.split('/')[2]) - 1] }];
      if (p.startsWith('/compare/')) {
        const [base, head] = p.slice(9).split('...');
        return { status: 'ahead', 'merge_base_commit': { sha: ctx.badParent || base }, 'total_commits': 1,
          commits: [{ sha: head, parents: [{ sha: base }] }] };
      }
      if (p === '/actions/workflows/393139098/runs') {
        const head = url.searchParams.get('head_sha');
        const row = pulls.find(r => r.head.sha === head);
        return { 'total_count': 1, 'workflow_runs': [{
          id: row.number, 'run_number': 8, 'workflow_id': 393139098, path: '.github/workflows/ci.yml',
          event: 'pull_request', 'head_sha': head, 'head_branch': row.head.ref, 'head_repository': { id: repoId },
          repository: { id: repoId }, status: ctx.running === row.number ? 'in_progress' : 'completed',
          conclusion: ctx.running === row.number ? null : ctx.ci[row.number - 1] ? 'success' : 'failure',
        }] };
      }
      if (p.endsWith('/jobs')) {
        const row = pulls[Number(p.split('/')[3]) - 1];
        const stamp = ['Stack', 30, row.number, row.number, row.base.sha, row.stack.base.sha].join(' ');
        return { jobs: ['changes', 'lint', 'ci-ok'].filter(n => n !== ctx.skip).map(name => ({
          name, 'head_sha': row.head.sha, conclusion: 'success',
          steps: [{ name: ctx.wrongBasis ? stamp + ' old' : stamp, conclusion: 'success' }],
        })) };
      }
      if (p.endsWith('/check-runs')) {
        const run = checks.get(p.split('/')[2]);
        return { 'check_runs': run ? [run] : [] };
      }
      if (p.includes('/merge-async/')) {
        assert(p.endsWith(uid));
        return ctx.result;
      }
      if (p.endsWith('/pulls')) return pulls;
      if (p.startsWith('/commits/')) {
        const sha = p.slice(9), n = Number.parseInt(sha, 16);
        return { sha, commit: { tree: { sha: oid(ctx.badTree && n > 10 ? 98 : n % 10 + 20) } },
          parents: [{ sha: n === 11 ? oid(0) : oid(n - 1) }] };
      }
      throw new Error('Unexpected GitHub route ' + path);
    },
  };
  t.mock.method(globalThis, 'fetch', (input, options) => {
    const { pathname, search, origin } = new URL(input);
    assert.equal(origin, 'https://api.github.com');
    const body = options.body && JSON.parse(options.body);
    const json = (obj, status = 200) => Response.json(obj, { status });
    if (pathname === '/app/installations/' + installation + '/access_tokens') {
      return json({ token: 'fixture-' + body.permissions.contents, 'expires_at': new Date(Date.now() + 3600000).toISOString() });
    }
    if (pathname === '/repos/' + stateRepo) return json({ id: 1503200288, private: true, 'default_branch': 'main' });
    if (pathname === '/repos/' + stateRepo + '/contents/guard.json') {
      if (options.method === 'PUT') {
        assert.equal(body.sha, String(seq++));
        state = JSON.parse(Buffer.from(body.content, 'base64'));
        return json({});
      }
      return json({ sha: String(seq), encoding: 'base64', content: Buffer.from(JSON.stringify(state)).toString('base64') });
    }
    assert(pathname.startsWith('/repos/' + repo));
    const p = pathname.slice(('/repos/' + repo).length) || '/';
    if (p.includes('/merge-async')) assert.equal(options.headers.Authorization, 'Bearer fixture-write');
    else if (options.method === 'GET') assert.equal(options.headers.Authorization, 'Bearer fixture-read');
    if (options.method === 'GET') return json(ctx.read(p + search));
    if (p.startsWith('/check-runs')) {
      const head = body.head_sha || [...checks.values()].find(c => p === '/check-runs/' + c.id)?.head_sha;
      assert(head);
      const old = checks.get(head);
      ctx.checkWrites.push([options.method, body.status, body.conclusion]);
      if (body.status === 'in_progress') {
        assert(!Object.hasOwn(body, 'conclusion'));
        assert.notEqual(old?.conclusion, 'success');
        if (old?.status === 'completed') assert.equal(options.method, 'POST');
        if (ctx.failWait) return json({}, 503);
      }
      const id = options.method === 'POST' ? 100 + ctx.checkWrites.length : old.id;
      const run = { id, 'head_sha': head, app: { id: appId }, conclusion: null, ...body };
      checks.set(head, run);
      return json(run);
    }
    assert.match(p, /^\/pulls\/[12]\/merge-async$/);
    assert.equal(options.headers['X-GitHub-Api-Version'], '2026-03-10');
    assert.equal(options.method, 'PUT');
    writes.push({ path: p, body });
    if (ctx.lost) throw new Error('Connection interrupted');
    return json(ctx.immediate || pending(body.sha), ctx.http || 202);
  });
  return ctx;
}
const decision = item => ({ action: 'approve', identity: item.identity });
async function approve(n) {
  const item = await refresh(n, null, false);
  assert.equal(item.status, 'pending');
  await refresh(n, decision(item), false);
}
const reconcile = async f => reconcileStack(structuredClone(f.job), await github('inspect'), publishCheck);

test('the native stack and current refs must agree on every edge back to protected main', async t => {
  const f = fixture(t);
  const target = f.pulls[1];
  assert.throws(() => snapshot(target, [{ filename: 'docs/test.md' }]));
  const trunk = tracked('main', oid(0));
  for (const breakIt of [
    info => { info.base.ref = 'outside'; },
    info => { info.open = false; },
    info => { info.pull_requests.reverse(); },
    info => { info.pull_requests[0].head.repo.id++; },
    info => { info.pull_requests[0].base.repo.id++; },
    info => { info.pull_requests[0].head.ref = 'release'; },
    info => { info.pull_requests[0].head.sha = oid(7); },
    info => { info.pull_requests[0].number = 2; },
    info => { info.pull_requests[0].state = 'closed'; },
    info => { info.pull_requests[1].base.ref = 'unrelated'; },
    info => { info.pull_requests.pop(); },
  ]) {
    const info = f.info();
    breakIt(info);
    assert.throws(() => layout(target, info, trunk));
  }
  await assert.rejects(inspectPull(2, p => p === '/pulls/1' ? { ...f.pulls[0], stack: null } : f.read(p)));
  f.badParent = oid(9);
  await assert.rejects(inspectPrefix(f.read, target), /must be rebased/);
  f.main = oid(10);
  await assert.rejects(inspectPrefix(f.read, target), /stale/);
  assert.equal(f.writes.length, 0);
});

test('each layer reviews its own files and an upper approval never authorizes the lower PR', async t => {
  const f = fixture(t);
  const [bottom, top] = await inspectPrefix(f.read, f.pulls[1]);
  assert.deepEqual(bottom.paths, [f.files[0]]);
  assert.deepEqual(top.paths, [f.files[1]]);
  assert.deepEqual(bottom.risky, [f.files[0]]);
  assert.deepEqual(top.risky, [f.files[1]]);
  assert.deepEqual(top.layer.below, [1]);
  const delivery = { action: 'synchronize', sender: { id: bot }, 'pull_request': f.pulls[1] };
  assert.equal(revisionSender(top, delivery), bot);
  assert.equal(revisionSender(top, { ...delivery, 'pull_request': f.pulls[0] }), undefined);
  const stale = structuredClone(delivery);
  stale.pull_request.stack.size++;
  assert.equal(revisionSender(top, stale), undefined);
  await approve(2);
  assert.equal(f.state.requests[1].status, 'pending');
  assert.equal(f.state.requests[2].approvedBy, owner);
  assert.equal(f.checks.get(top.head).status, 'in_progress');
  assert.equal(f.checks.get(top.head).conclusion, null);
  assert.match(f.checks.get(top.head).output.title, /lower layers/);
  assert.equal(f.checks.has(bottom.head), false);
  assert.equal(f.writes.length, 0);
  f.pulls[0].labels = [{ name: 'do-not-merge' }];
  await refresh(2, null, false);
  assert.equal(f.state.requests[1].status, 'held');
  assert.equal(f.writes.length, 0);
});

test('one owner decision changes into an idempotent CI wait, then a confirmed bottom-only merge', async t => {
  const f = fixture(t);
  f.running = 1;
  await approve(1);
  const current = f.checks.get(oid(1));
  assert.match(current.output.title, /trusted CI on this revision/);
  assert.equal(current.external_id, f.state.requests[1].identity);
  await refresh(1, null, false);
  assert.deepEqual(f.checkWrites, [
    ['POST', 'completed', 'action_required'],
    ['POST', 'in_progress', undefined],
  ]);
  assert.equal(f.writes.length, 0);
  f.running = null;
  f.ci[0] = false;
  await refresh(1, null, false);
  assert.equal(f.checks.get(oid(1)).conclusion, 'failure');
  assert.match(f.checks.get(oid(1)).output.title, /CI failed/);
  assert.equal(f.writes.length, 0);
  f.running = 1;
  await refresh(1, null, false);
  assert.equal(f.checks.get(oid(1)).status, 'in_progress');
  f.running = null;
  f.ci[0] = true;
  await refresh(1, null, false);
  assert.deepEqual(f.checkWrites.at(-1), ['PATCH', 'completed', 'success']);
  assert.equal(f.state.requests[1].approvedBy, owner);
  assert.equal(f.writes.length, 1);
  assert.deepEqual(f.job.members.map(m => m.number), [1]);
  f.merged(1);
  f.result = { status: 'merged', details: { sha: oid(11) } };
  await reconcile(f);
  assert.equal(f.state.requests[1].merged, oid(11));
});

test('the CI workflow records the stack and bases that the guard expects', async t => {
  const f = fixture(t);
  const top = await inspectPull(2, f.read);
  const workflow = readFileSync(new URL('../../../.github/workflows/ci.yml', import.meta.url), 'utf8');
  const format = workflow.match(/- id: filter\s+name: .*?format\('([^']+)', ([^)]+)\)/);
  assert(format);
  const meta = { github: { event: { 'pull_request': f.pulls[1] } } };
  const values = format[2].split(', ').map(path => path.split('.').reduce((value, key) => value[key], meta));
  assert.equal(format[1].replace(/\{(\d+)\}/g, (_, i) => values[i]), basis(top));
  assert.match(workflow, /pull_request:\s+types: \[[^\]]*\bedited\b/);
});

test('an upper refresh notices a missed hold event and withdraws both green checks', async t => {
  const f = fixture(t);
  f.ci[0] = false;
  await approve(1);
  await approve(2);
  const layers = await inspectPrefix(f.read, f.pulls[1]);
  layers.forEach(f.success);
  f.ci[0] = true;
  f.pulls[0].labels = [{ name: 'do-not-merge' }];
  await refresh(2, null, false);
  assert.equal(f.writes.length, 0);
  assert.equal(f.checks.get(oid(1)).conclusion, 'failure');
  assert.equal(f.checks.get(oid(2)).status, 'in_progress');
  assert.equal(f.checks.get(oid(2)).conclusion, null);
  assert.deepEqual(f.checkWrites.slice(-2), [['PATCH', 'completed', 'failure'], ['POST', 'in_progress', undefined]]);
  assert.equal(f.state.requests[1].status, 'held');
});

test('a failed attempt to start a new wait cannot leave a previous pass in place', async t => {
  const f = fixture(t);
  const [bottom] = await inspectPrefix(f.read, f.pulls[0]);
  const approved = { ...bottom, status: 'approved' };
  f.success(approved);
  f.failWait = true;
  await assert.rejects(publishCheck(approved, f.read, false), /GitHub request failed/);
  assert.equal(f.checks.get(bottom.head).conclusion, 'failure');
  f.failWait = false;
  await publishCheck(approved, f.read, false);
  assert.equal(f.checks.get(bottom.head).status, 'in_progress');
  await publishCheck({ ...bottom, status: 'pending' }, f.read, false);
  assert.equal(f.checks.get(bottom.head).conclusion, 'action_required');
  assert.equal(f.writes.length, 0);
});

test('a session can cover ordinary tests while the grant preflight still needs independent review', async t => {
  const f = fixture(t);
  f.files[1] = 'app/test/list/quantity_test.dart';
  f.pulls[1].title = 'Quantity formatting tests';
  for (const p of f.pulls) f.state.grants[p.number] = {
    branch: p.head.ref, author: bot, issued: Date.parse(now) - 1000, expires: Date.now() + 600000,
    origin: 'owner-session',
  };
  for (const number of [2, 1]) {
    const delivery = { action: 'synchronize', sender: { id: bot }, 'pull_request': f.pulls[number - 1] };
    await refresh(number, null, false, delivery);
  }
  assert.equal(f.state.requests[2].status, 'authorized');
  assert.equal(f.state.requests[1].status, 'pending');
  assert.equal(f.state.requests[1].source, 'owner-session');
  assert.equal(f.writes.length, 0);
  await refresh(1, decision(f.state.requests[1]), false);
  assert.deepEqual(f.job.members.map(m => m.status), ['approved', 'authorized']);
  assert.deepEqual(f.writes.map(w => w.path), ['/pulls/2/merge-async']);
});

test('bottom-only merge, delayed close receipt, then retargeted layer at position two needs fresh review', async t => {
  const f = fixture(t);
  await approve(2);
  const old = f.state.requests[2];
  f.ci[1] = false;
  await approve(1);
  assert.deepEqual(f.writes.map(x => x.path), ['/pulls/1/merge-async']);
  f.merged(1);
  f.pulls[1].base = ref('main', 11);
  f.pulls[1].head.sha = oid(7);
  for (const p of f.pulls) p.stack.base.sha = f.main;
  await refresh(1, null, false);
  f.result = { status: 'merged', details: { sha: oid(11) } };
  await reconcile(f);
  assert.equal(f.state.requests[1].merged, oid(11));
  assert.deepEqual(localNotice(f.state, owner).alert.merges, [{ number: 1, head: oid(1), merged: oid(11) }]);
  f.ci[1] = true;
  await assert.rejects(refresh(2, decision(old), false), /moved/);
  const next = await refresh(2, null, false);
  assert.equal(next.status, 'pending');
  assert.deepEqual(next.layer.below, []);
  assert.equal(next.layer.position, 2);
  assert.notEqual(next.identity, old.identity);
  await refresh(2, decision(next), false);
  assert.equal(f.writes[1].body.sha, oid(7));
  assert.deepEqual(f.job.members.map(m => m.number), [2]);
});

test('one async request for a reviewed prefix, independent receipts despite out-of-order webhooks', async t => {
  const f = fixture(t);
  f.http = 409; // Same pending request already accepted by GitHub.
  await approve(2);
  await approve(1);
  assert.deepEqual(f.writes, [{ path: '/pulls/2/merge-async', body: { sha: oid(2),
    'merge_action': 'default', 'merge_method': 'rebase', 'bypass_rules': false } }]);
  assert.equal(f.job.phase, 'pending');
  await refresh(2, null, false);
  assert.equal(f.writes.length, 1);
  f.result = pending(oid(2));
  await reconcile(f);
  assert.equal(f.state.requests[2].merged, undefined);
  f.result = { status: 'enqueued', details: { message: 'Queued' } };
  await reconcile(f);
  assert.equal(f.job.phase, 'enqueued');
  assert.equal(f.state.requests[1].merged, undefined);
  f.merged(1);
  await refresh(1, null, false);
  await reconcile(f);
  assert.equal(f.state.requests[1].merged, undefined);
  assert.equal(localNotice(f.state, owner).alert.merges, undefined);
  f.merged(2);
  await refresh(2, null, false);
  await reconcile(f);
  assert.equal(f.job, undefined);
  assert.equal(f.state.requests[1].merged, oid(11));
  assert.equal(f.state.requests[2].merged, oid(12));
  assert.equal(f.state.requests[2].previous, 'approved');
  assert.deepEqual(localNotice(f.state, owner).alert.merges,
    [1, 2].map(n => ({ number: n, head: oid(n), merged: oid(10 + n) })));
});

test('a lower SHA-only update keeps stack approvals; a changed lower contribution needs a fresh decision', async t => {
  const f = fixture(t);
  f.ci[0] = false;
  await approve(1);
  await approve(2);
  const old = f.state.requests[2];
  // Same patches, new heads: contentKeys and contentLineage stay put. Leave CI
  // red so this refresh only checks the carried decisions.
  f.pulls[0].head.sha = oid(7);
  f.pulls[1].base.sha = oid(7);
  await refresh(2, null, false);
  assert.equal(f.state.requests[1].status, 'approved');
  assert.equal(f.state.requests[2].status, 'approved');
  assert.equal(f.state.requests[2].contentKey, old.contentKey);
  assert.notEqual(f.state.requests[2].identity, old.identity);
  assert.equal(f.writes.length, 0);
  // A real lower contribution change updates contentLineage for every layer above.
  f.files[0] = 'supabase/migrations/grants_v2.sql';
  f.pulls[0].head.sha = oid(8);
  f.pulls[1].base.sha = oid(8);
  await refresh(2, null, false);
  assert.equal(f.state.requests[1].status, 'pending');
  assert.equal(f.state.requests[2].status, 'pending');
  assert.notEqual(f.state.requests[2].contentKey, old.contentKey);
  f.pulls[1].base.ref = 'external';
  await assert.rejects(refresh(2, null, false), /parent/);
  assert.notEqual(f.checks.get(oid(2)).conclusion, 'success');
});

test('latest CI, its tested base, protection and each app check are mandatory even for manual landing', async t => {
  const f = fixture(t);
  const layers = await inspectPrefix(f.read, f.pulls[1]);
  const plan = await describe(2, f.read);
  let count = 0;
  const dry = () => land(plan, true, 0, f.read, () => { count++; });
  await assert.rejects(dry(), /authorization for #1/);
  layers.forEach(f.success);
  assert.match(await dry(), /#1, #2/);
  f.ci[0] = false;
  await assert.rejects(dry(), /ci-ok for #1/);
  f.ci[0] = true;
  f.wrongBasis = true;
  await assert.rejects(dry(), /ci-ok/);
  f.wrongBasis = false;
  f.skip = 'ci-ok';
  await assert.rejects(dry(), /ci-ok/);
  f.skip = null;
  f.checks.get(oid(1)).app.id++;
  await assert.rejects(dry(), /authorization/);
  f.success(layers[0]);
  f.checks.get(oid(2)).external_id = 'stale';
  await assert.rejects(dry(), /authorization/);
  f.success(layers[1]);
  f.routes['/rules/branches/main'].pop();
  await assert.rejects(dry(), /Restore GitHub/);
  f.routes['/rules/branches/main'] = settings()['/rules/branches/main'];
  f.pulls[0].draft = true;
  await assert.rejects(dry(), /draft/);
  f.pulls[0].draft = false;
  f.pulls[0].labels = [{ name: 'do-not-merge' }];
  await assert.rejects(dry(), /hold/);
  assert.equal(count, 0);
});

test('retarget or hold during final verification blocks the whole group', async t => {
  const f = fixture(t);
  const before = await inspectPrefix(f.read, f.pulls[1]);
  before.forEach(f.success);
  await assert.rejects(confirmedPrefix(path => {
    const data = f.read(path);
    if (path.includes('/check-runs')) f.pulls[0].labels.push({ name: 'do-not-merge' });
    return data;
  }, before), /changed/);
  assert.equal(f.writes.length, 0);
});

test('a failed merge withdraws checks and requires fresh decisions without automatic resubmission', async t => {
  const f = fixture(t);
  await approve(2);
  await approve(1);
  f.result = { status: 'failed', details: { message: 'untrusted text' } };
  await reconcile(f);
  assert.equal(f.job, undefined);
  for (const row of f.pulls) {
    assert.equal(f.state.requests[row.number].status, 'pending');
    assert.equal(f.checks.get(row.head.sha).conclusion, 'action_required');
    await refresh(row.number, null, false);
    assert.equal(f.state.requests[row.number].approvedBy, undefined);
  }
  assert.equal(f.writes.length, 1);
});

test('a lost response is quarantined and incorrect merged trees earn no credit', async t => {
  const f = fixture(t);
  f.lost = true;
  await approve(1);
  assert.equal(f.job.phase, 'unknown');
  await refresh(1, null, false);
  assert.equal(f.writes.length, 1);
  f.merged(1);
  f.badTree = true;
  await assert.rejects(reconcile(f), /Merged tree/);
  assert.equal(f.state.requests[1].merged, undefined);
  f.job.created -= 86400001;
  await reconcile(f);
  assert.equal(f.job, undefined);
  assert.equal(f.state.requests[1].merged, undefined);
  assert.equal(f.state.requests[1].status, 'pending');
});

test('the private reservation checks each approval again, including expiry and revocation', async t => {
  const f = fixture(t);
  f.ci[0] = false;
  await approve(1);
  await approve(2);
  const layers = await inspectPrefix(f.read, f.pulls[1]);
  const job = reservation([f.state.requests[1], f.state.requests[2]]);
  assert.throws(() => reserve(structuredClone(f.state), layers, job, Date.now() + 73 * 3600000), /expired/);
  f.state.requests[1].status = 'pending';
  assert.throws(() => reserve(f.state, layers, job, Date.now()), /decision/);
  assert.equal(f.job, undefined);
  assert.equal(f.writes.length, 0);
});

for (const n of [1, 2]) {
  test('manual landing polls one async request and proves each commit through #' + n, async t => {
    const f = fixture(t);
    const plan = await describe(n, f.read);
    const layers = await inspectPrefix(f.read, f.pulls[n - 1]);
    layers.forEach(f.success);
    let polls = 0;
    const result = await land(plan, false, 0, path => {
      if (path.includes('/merge-async/')) {
        assert.equal(path, '/pulls/' + n + '/merge-async/' + uid);
        polls++;
        for (let i = 1; i <= n; i++) f.merged(i);
        return { status: 'merged', details: { sha: oid(10 + n) } };
      }
      return f.read(path);
    }, (path, body) => {
      f.writes.push({ path, body });
      assert.equal(path, '/pulls/' + n + '/merge-async');
      assert.equal(body.bypass_rules, false);
      assert.equal(body.sha, oid(n));
      return pending(body.sha);
    });
    assert.equal(polls, 1);
    assert.equal(f.writes.length, 1);
    assert.equal(result, 'Verified landed stack commits ' + layers.map(r => oid(10 + r.number)).join(' '));
    if (n === 1) assert.equal(f.pulls[1].merged, false);
  });
}

test('wrong request, bypass, untrusted merge strategy or partial UUID fails closed', () => {
  for (const change of [{ 'expected_head_sha': oid(9) }, { 'bypass_rules': true },
    { 'merge_method': 'merge' }, { uuid: 'oops' }]) {
    const result = pending(oid(1));
    Object.assign(result.details, change);
    assert.throws(() => mergeResult(result, oid(1)));
  }
  assert.throws(() => mergeResult({ status: 'unknown' }, oid(1)));
  assert.throws(() => mergeResult(pending(oid(1)), oid(1), 'different'));
});

test('upper webhook, CI completion, hold removal and non-stack retarget all use current server state', async t => {
  const f = fixture(t);
  const event = { repository: { id: repoId }, number: 2, 'pull_request': f.pulls[1], action: 'stacked' };
  await react('pull_request', event);
  assert.equal(f.state.requests[2].status, 'pending');
  f.pulls[1].labels = [{ name: 'do-not-merge' }];
  await react('workflow_run', { ...event, action: 'completed', 'workflow_run': {
    'workflow_id': 393139098, event: 'pull_request', 'head_sha': oid(2),
  } });
  assert.equal(f.state.requests[2].status, 'held');
  f.pulls[1].labels = [];
  await react('pull_request', { ...event, action: 'unlabeled' });
  assert.equal(f.state.requests[2].status, 'pending');
  delete f.pulls[1].stack;
  await assert.rejects(react('pull_request', { ...event, action: 'edited', changes: { base: {} } }));
  assert.equal(f.state.requests[2].status, 'held');
  assert.equal(f.writes.length, 0);
});

test('a private decision on an ordinary PR cannot authorize the same SHA after joining a stack', async t => {
  const f = fixture(t);
  const single = snapshot({ ...f.pulls[0], stack: null }, [{ filename: f.files[0] }]);
  const state = f.state;
  state.requests[1] = { ...single, status: 'approved', approvedBy: owner, approvedAt: Date.now() };
  const bottom = await inspectPull(1, f.read);
  assert.equal(observe(state, bottom, Date.now()).status, 'pending');
});
