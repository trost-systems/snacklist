import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { execFileSync } from 'node:child_process';
import { createHmac, generateKeyPairSync, randomBytes, verify } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { test } from 'node:test';
import { POST } from '../api/webhook.js';
import { appId, installation, origin, repo, repoId, resetGithubTokens, stateRepo } from '../lib/github.mjs';
import { leadApp, leadCheck, leadInstallation, slug } from '../lib/lead-check.mjs';
import { leadDelivery } from '../lib/lead-proof.mjs';
import { rehearsalHead, rehearsalName, rehearsalPath, rehearsalRevision } from '../lib/lead-rehearsal.mjs';
import { confirmRehearsal, rehearsalSource, requireReceiver, sendRehearsal } from '../../../scripts/release/lead-rehearsal.mjs';

const revision = 'e'.repeat(40);
const secret = randomBytes(32).toString('hex');
const keys = generateKeyPairSync('rsa', { modulusLength: 2048 });
const publicRepo = '/repos/' + repo;
const privateRepo = '/repos/' + stateRepo;
const signature = raw => 'sha256=' + createHmac('sha256', secret).update(raw).digest('hex');
const storage = { id: 1503200288, private: true, 'default_branch': 'main' };

test('preflight verifies cross-App check delivery is subscribed on Guard, not just Checks write', () => {
  const receiver = { id: appId, slug: 'snacklist-release-guard', owner: { id: 267752722 },
    permissions: { checks: 'write' }, events: ['workflow_run', 'pull_request', 'check_run'] };
  const requests = [];
  requireReceiver(path => { requests.push(path); return receiver; });
  assert.deepEqual(requests, ['/apps/snacklist-release-guard']);
  for (const change of [{ id: leadApp }, { slug }, { owner: { id: 1 } }, { permissions: { checks: 'read' } },
    { events: ['deployment_protection_rule', 'merge_group', 'pull_request', 'workflow_run'] },
    { events: ['check_suite'] }, { events: 'check_run' }, { events: null }]) {
    assert.throws(() => requireReceiver(() => ({ ...receiver, ...change })), /subscription unconfirmed/);
  }
  assert.throws(() => requireReceiver(() => { throw new Error('provider details'); }),
    /^Error: Guard check_run subscription unconfirmed$/);
});

function checkout(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'guard-deployment-'));
  t.after(() => rmSync(cwd, { force: true, recursive: true }));
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: 'pipe',
    env: { PATH: process.env.PATH, HOME: cwd, GIT_CONFIG_NOSYSTEM: '1' } }).trim();
  git('init', '-q', '-b', 'main');
  const write = (file, value) => {
    mkdirSync(dirname(join(cwd, file)), { recursive: true });
    writeFileSync(join(cwd, file), value);
  };
  const commit = (file, value) => {
    write(file, value);
    git('add', '--', file);
    git('-c', 'user.name=Guard fixture', '-c', 'user.email=guard@example.invalid', 'commit', '-qm', 'Fixture');
    return git('rev-parse', 'HEAD');
  };
  const resolve = (head, live, protectedBranch = true) =>
    rehearsalSource(head, { protected: protectedBranch, commit: { sha: head } }, live, cwd);
  return { git, write, commit, resolve };
}

test('a scoped Git skip binds the rehearsal to the served ancestor, never the unrelated main SHA', t => {
  const { commit, write, resolve } = checkout(t);
  const live = commit('ops/release-guard/vercel-ignore.sh', [
    'set -eu',
    '[[ $VERCEL_ENV == production && $VERCEL_GIT_COMMIT_REF == main ]]',
    '[[ $VERCEL_GIT_COMMIT_SHA == "$(git rev-parse HEAD)" ]]',
    'git diff --quiet "$VERCEL_GIT_PREVIOUS_SHA" HEAD -- site/public/tokens.css',
  ].join('\n'));
  assert.equal(resolve(live, live), live);
  const head = commit('docs/internal.md', 'only docs');
  assert.equal(resolve(head, live), live);
  assert.throws(() => resolve(head, live, false));
  assert.throws(() => resolve(live, live));
  assert.throws(() => resolve(head, undefined));
  assert.throws(() => resolve(head, '0'.repeat(40)));
  assert.throws(() => resolve(head, '--help'));
  const changed = commit('site/public/tokens.css', 'shared input');
  assert.throws(() => resolve(changed, live));
  write('docs/local.md', 'untracked');
  assert.throws(() => resolve(changed, changed));
});

test('a stale, unrelated or changed controller cannot pass even if the ignore step skips everything', t => {
  const { commit, git, resolve } = checkout(t);
  const first = commit('docs/old.md', 'no skip policy');
  const next = commit('docs/new.md', 'docs');
  assert.throws(() => resolve(next, first));
  const live = commit('ops/release-guard/vercel-ignore.sh', 'exit 0');
  git('checkout', '-qb', 'side');
  const side = commit('docs/side.md', 'same controller on a side branch');
  git('checkout', '-q', 'main');
  const head = commit('docs/main.md', 'docs');
  assert.throws(() => resolve(head, side));
  assert.throws(() => resolve(head, revision));
  const operator = commit('scripts/release/lead-rehearsal.mjs', 'operator changed');
  assert.throws(() => resolve(operator, live));
  const api = commit('ops/release-guard/api/webhook.js', 'handler changed');
  assert.throws(() => resolve(api, operator));
});

function fixture() {
  const permissions = { contents: 'read', 'pull_requests': 'read', metadata: 'read', checks: 'write' };
  const app = { id: leadApp, slug, 'client_id': 'Iv23lirgFnUD0LRTCciK', owner: { id: 267752722 }, permissions, events: [] };
  const installed = { id: leadInstallation, 'app_id': leadApp, account: app.owner, 'target_type': 'Organization',
    'repository_selection': 'selected', 'suspended_at': null, permissions };
  const external = 'probe-v1.' + revision + '.' + Date.now() + '.' + randomBytes(16).toString('hex');
  const run = { id: 567, app, name: rehearsalName, 'external_id': external, 'head_sha': rehearsalHead,
    conclusion: 'neutral', status: 'completed' };
  const event = { installation: { id: installation }, repository: { id: repoId }, action: 'completed', 'check_run': run };
  const f = { app, rows: [installed], access: { 'total_count': 1, repositories: [{ id: repoId, 'full_name': repo }] },
    external, run, event, listing: { 'total_count': 1, 'check_runs': [structuredClone(run)] },
    sent: [], issued: [], revoked: [], writes: [], reads: [], receipts: new Map(), revision, storage: { ...storage } };
  const receipt = privateRepo + rehearsalPath(external);
  f.get = path => {
    f.reads.push(path);
    if (path === publicRepo + '/check-runs/567') return run;
    if (path === publicRepo + '/commits/' + rehearsalHead + '/check-runs?check_name=' +
        encodeURIComponent(rehearsalName) + '&filter=all&per_page=100') return f.listing;
    if (path === receipt + '?ref=main') return f.receipts.get(receipt);
    throw new Error('Unexpected read');
  };
  f.call = (path, token, method = 'GET', body = undefined) => {
    if (path.startsWith('/app')) {
      const [header, claims, sig] = token.split('.');
      assert(verify('RSA-SHA256', Buffer.from(header + '.' + claims), keys.publicKey, Buffer.from(sig, 'base64url')));
      assert.equal(JSON.parse(Buffer.from(claims, 'base64url')).iss, app.client_id);
    }
    if (method === 'GET') {
      if (path === '/app') return app;
      if (path === '/app/installations?per_page=100') return f.rows;
      if (path === '/installation/repositories?per_page=100' && token === f.issued[0]) return f.access;
    }
    if (method === 'POST' && path === '/app/installations/' + leadInstallation + '/access_tokens') {
      assert.deepEqual(body, !f.issued.length ? { permissions: { metadata: 'read' } } :
        { 'repository_ids': [repoId], permissions: { metadata: 'read', checks: 'write' } });
      const value = randomBytes(18).toString('hex');
      f.issued.push(value);
      return { token: value, permissions: f.extra ? { ...body.permissions, secrets: 'write' } : body.permissions };
    }
    if (method === 'POST' && path === publicRepo + '/check-runs' && token === f.issued[1]) {
      assert.deepEqual(f.revoked, [f.issued[0]]);
      f.sent.push(body);
      if (f.ambiguous) throw new Error('Response lost');
      return { ...body, app, id: run.id };
    }
    if (method === 'DELETE' && path === '/installation/token') {
      f.revoked.push(token);
      if (f.refuseDelete === f.issued.length) throw new Error('Revoke failed');
      return;
    }
    throw new Error('Unexpected App action');
  };
  f.send = () => sendRehearsal(external, keys.privateKey, f.call, () => f.revision);
  f.confirm = sent => confirmRehearsal(external, sent, f.get, () => f.revision);
  f.guard = t => {
    resetGithubTokens();
    process.env.GUARD_MODE = 'gate';
    process.env.GUARD_GITHUB = JSON.stringify({ id: appId, 'webhook_secret': secret,
      pem: keys.privateKey.export({ type: 'pkcs8', format: 'pem' }) });
    return t.mock.method(globalThis, 'fetch', (url, opts) => {
      assert.equal(opts.redirect, 'error');
      if (url === origin + '/guard-revision.json') {
        assert(!opts.headers);
        return Response.json({ sha: f.revision });
      }
      assert.equal(new URL(url).origin, 'https://api.github.com');
      const path = url.slice('https://api.github.com'.length);
      if (path === '/app/installations/' + installation + '/access_tokens' && opts.method === 'POST') {
        return Response.json({ token: 'fixture', 'expires_at': new Date(Date.now() + 3600000).toISOString() });
      }
      if (opts.method === 'GET' && path === privateRepo) return Response.json(f.storage);
      if (opts.method === 'GET') return Response.json(f.get(path));
      assert.equal(opts.method, 'PUT');
      assert.equal(path, receipt);
      const body = JSON.parse(opts.body);
      assert.equal(body.branch, 'main');
      assert(!('sha' in body));
      if (f.receipts.has(path)) return new Response(null, { status: 422 });
      f.writes.push(path);
      f.receipts.set(path, { content: body.content, encoding: 'base64', type: 'file',
        size: Buffer.from(body.content, 'base64').length });
      return Response.json({ ok: true }, { status: 201 });
    });
  };
  f.receive = (payload = event, sig = undefined, kind = 'check_run') => {
    const body = Buffer.from(JSON.stringify(payload));
    return POST(new Request(origin + '/api/webhook', { method: 'POST', body,
      headers: { 'x-github-event': kind, 'x-hub-signature-256': sig ?? signature(body) } }));
  };
  return f;
}

test('signed neutral rehearsal reads GitHub twice, creates only its receipt and cannot satisfy merge evidence', async t => {
  const f = fixture();
  f.guard(t);
  const proof = await f.send();
  assert.equal(f.sent.length, 1);
  assert.equal(f.issued.length, 2);
  assert.deepEqual(f.revoked, f.issued);
  assert.equal(f.sent[0].name, rehearsalName);
  assert.equal(f.sent[0].head_sha, rehearsalHead);
  assert.equal(f.sent[0].conclusion, 'neutral');
  const raw = Buffer.from(JSON.stringify(f.event));
  assert.equal(leadDelivery(raw, signature(raw), secret), undefined);
  await assert.rejects(f.confirm(proof));
  assert.equal((await f.receive()).status, 200);
  assert.equal(await f.confirm(proof), f.run.id);
  assert.equal((await f.receive()).status, 200);
  assert.deepEqual(f.writes, [privateRepo + rehearsalPath(f.external)]);
  assert.equal(f.reads.filter(r => r.endsWith('/check-runs/567')).length, 3);
  assert.equal(f.reads.filter(r => r.includes('filter=all')).length, 3);
  await assert.rejects(f.confirm({ ...proof, id: 999 }));
  f.revision = 'b'.repeat(40);
  await assert.rejects(f.confirm(proof));
  f.revision = revision;
  f.receipts.get(f.writes[0]).content = Buffer.from('{}').toString('base64');
  assert.equal((await f.receive()).status, 409);
  await assert.rejects(f.confirm(proof));
});

test('wrong recipient, signature, kind, app, check, commit and expired markers cannot reach private state', async t => {
  const f = fixture();
  const requests = f.guard(t);
  assert.equal((await f.receive(f.event, '')).status, 401);
  assert.equal((await f.receive({ ...f.event, action: 'changed' },
    signature(Buffer.from(JSON.stringify(f.event))))).status, 401);
  assert.equal((await f.receive({ ...f.event, installation: { id: leadInstallation } })).status, 403);
  await f.receive(f.event, undefined, 'ping');
  await f.receive({ ...f.event, repository: { id: 7 } });
  await f.receive({ ...f.event, action: 'created' });
  for (const changes of [{ name: leadCheck }, { conclusion: 'success' }, { status: 'queued' }, { id: 0 },
    { app: { ...f.app, id: appId } }, { app: { ...f.app, slug: 'another-app' } },
    { 'head_sha': revision }, { 'external_id': 'a'.repeat(64) }, { 'external_id': f.external + '/..' },
    { 'external_id': f.external.replace(/\.\d{13}\./, '.' + (Date.now() - 600000) + '.') }]) {
    await f.receive({ ...f.event, 'check_run': { ...f.run, ...changes } });
  }
  process.env.GUARD_MODE = 'off';
  await f.receive();
  assert.equal(requests.mock.callCount(), 0);
  assert.throws(() => rehearsalPath('not/a/probe'));
  assert(!rehearsalRevision(f.external, Date.now() - 10000));
  assert(!rehearsalRevision(f.external.replace(revision, rehearsalHead), Date.now()));
});

test('a different deployment, stale listing, new check, extra repo or public state prevents a receipt', async t => {
  const f = fixture();
  f.guard(t);
  f.revision = 'c'.repeat(40);
  assert.equal((await f.receive()).status, 409);
  f.revision = revision;
  f.listing.total_count = 2;
  assert.equal((await f.receive()).status, 409);
  f.listing.check_runs.push({ ...f.run, id: 568, status: 'in_progress' });
  assert.equal((await f.receive()).status, 409);
  f.listing.check_runs.pop();
  f.listing.total_count = 1;
  f.listing.check_runs[0].external_id = 'bad';
  assert.equal((await f.receive()).status, 409);
  f.listing.check_runs[0].external_id = f.external;
  f.storage.private = false;
  assert.equal((await f.receive()).status, 503);
  assert.equal(f.writes.length, 0);
});

test('any installation drift, extra rights, extra access or failed revocation stops before the check', async () => {
  for (const edit of [f => { f.app.owner.id++; }, f => { f.rows.push(f.rows[0]); },
    f => { f.app.permissions.contents = 'write'; }, f => { f.app.events.push('push'); },
    f => { f.access.total_count++; }, f => { f.access.repositories[0].full_name = 'other/repo'; },
    f => { f.extra = true; }, f => { f.refuseDelete = 1; }, f => { f.revision = rehearsalHead; }]) {
    const f = fixture();
    edit(f);
    await assert.rejects(f.send());
    assert.equal(f.sent.length, 0);
    assert.deepEqual(f.revoked, f.issued);
  }
});

test('a successful check cannot hide failed revocation of the writing token', async () => {
  for (const ambiguous of [false, true]) {
    const f = fixture();
    f.refuseDelete = 2;
    f.ambiguous = ambiguous;
    await assert.rejects(f.send(), /Could not confirm revocation/);
    assert.equal(f.sent.length, 1);
    assert.equal(f.issued.length, 2);
  }
});

test('a change during write token issuance revokes the token without posting the neutral check', async () => {
  const f = fixture();
  await assert.rejects(sendRehearsal(f.external, keys.privateKey, f.call,
    () => f.issued.length === 2 ? 'd'.repeat(40) : revision));
  assert.equal(f.sent.length, 0);
  assert.equal(f.issued.length, 2);
  assert.deepEqual(f.revoked, f.issued);
});

test('lost response revokes both tokens and the public marker verifies the delivery without sending twice', async t => {
  const f = fixture();
  f.guard(t);
  f.ambiguous = true;
  await assert.rejects(f.send(), /Response lost/);
  assert.deepEqual(f.revoked, f.issued);
  assert.equal((await f.receive()).status, 200);
  assert.equal(await f.confirm(), f.run.id);
  assert.equal(f.sent.length, 1);
  assert.equal(f.issued.length, 2);
});
