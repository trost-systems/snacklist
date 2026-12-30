import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import test from 'node:test';
import {
  confirm, context, identity, message, offer, owner, publicKey, receipt, repoId, target, workflow,
} from './receipt.mjs';
import { authorize, decisionVerifier } from './trust.mjs';
import { deliver } from './service.mjs';

const now = 1800000000000;
const main = 'a'.repeat(40);
const head = 'b'.repeat(40);
const tree = 'c'.repeat(40);
const merge = 'd'.repeat(40);
const app = 6298472;
const number = 10;
const repo = { id: repoId };
const branch = 't3/work';
const id = 100;
const job = { sha: merge, id, attempt: 1, event: 'pull_request' };

function fixture(event = 'pull_request') {
  const queue = event === 'merge_group';
  const landed = !queue && event !== 'pull_request';
  const group = 'gh-readonly-queue/main/pr-10-' + main;
  const sha = landed ? main : merge;
  const pr = { number, user: { id: owner, login: 'peter-trost' }, base: { repo, ref: 'main', sha: main },
    head: { repo, ref: branch, sha: head }, draft: false, state: 'open', labels: [], commits: 1, 'merge_commit_sha': merge };
  const run = { id, 'workflow_id': workflow, path: '.github/workflows/ci.yml', 'run_attempt': 1,
    actor: { id: owner }, 'head_sha': landed || queue ? sha : head, status: 'in_progress', event,
    'head_branch': landed ? 'main' : queue ? group : branch, repository: repo, 'head_repository': repo,
    'pull_requests': [{ number, head: { ref: branch, sha: head }, base: { ref: 'main', sha: main } }] };
  const broker = { 'run_id': id, 'run_attempt': 1, status: 'in_progress', name: 'mac', 'head_sha': run.head_sha,
    labels: ['ubuntu-24.04'], steps: [{ name: 'Offer native CI ' + sha, status: 'in_progress' }] };
  const jobs = { 'total_count': 1, jobs: [broker] };
  const row = { number, identity: '7'.repeat(64), status: 'approved', approvedBy: owner, approvedAt: now - 10000, author: owner,
    branch, head, base: main, open: true, hold: false, commits: 1 };
  const parent = landed ? 'e'.repeat(40) : main;
  const after = { ...row, base: parent };
  const before = { ...after, status: 'pending', approvedBy: undefined, approvedAt: undefined };
  const change = { sha: '8'.repeat(40), parents: [{ sha: '9'.repeat(40) }], author: { id: 371076044 },
    commit: { verification: { verified: true } } };
  const history = [change];
  const verify = decisionVerifier(time => {
    assert.equal(time, now - 10000);
    return history;
  }, ref => ({ requests: { [number]: ref === change.sha ? after : before } }));
  if (landed) {
    Object.assign(pr, { state: 'closed', merged: true, 'merge_commit_sha': main, 'merged_at': new Date(now - 1000).toISOString() });
    Object.assign(row, { status: 'closed', previous: 'approved', merged: main, mergedAt: now - 1000 });
  }
  const state = { requests: { [number]: row }, verify };
  const checks = [{ context: 'ci-ok', 'integration_id': 15368 },
    { context: 'Snacklist release authorization', 'integration_id': app }];
  const trunk = { name: 'main', protected: true, commit: { sha: main } };
  const rules = [{ type: 'pull_request' }, { type: 'required_status_checks', parameters: { 'required_status_checks': checks } }];
  const tip = { sha, tree: { sha: tree }, parents: queue || landed ? [{ sha: parent }] : [{ sha: parent }, { sha: head }] };
  const revision = { sha: head, tree: { sha: tree }, parents: [{ sha: parent }] };
  const ref = { ref: 'refs/heads/' + group, object: { sha } };
  const check = { name: 'Snacklist release authorization', app: { id: app }, 'head_sha': sha,
    status: 'completed', conclusion: 'success' };
  const api = new Map([
    ['/actions/runs/100', run], ['/actions/runs/100/attempts/1/jobs?per_page=100', jobs],
    ['/branches/main', trunk], ['/rules/branches/main?per_page=100', rules], ['/pulls/10', pr],
    ['/git/ref/heads/' + branch, { ref: 'refs/heads/' + branch, object: { sha: head, type: 'commit' } }],
    ['/git/commits/' + sha, tip], ['/git/commits/' + head, revision], ['/git/ref/heads/' + group, ref],
    ['/commits/' + merge + '/check-runs?check_name=Snacklist%20release%20authorization&filter=all&per_page=2',
      { 'total_count': 1, 'check_runs': [check] }],
  ]);
  const inspect = () => authorize(id, path => {
    assert.ok(api.has(path), 'unexpected read ' + path);
    return Promise.resolve(api.get(path));
  }, () => state, now);
  return { api, inspect, pr, run, broker, row, state, trunk, checks, rules, tip, revision, ref, check, jobs,
    history, change, before, after };
}

function retry() {
  const f = fixture();
  const common = { 'run_id': id, 'run_attempt': 1, 'head_sha': head, status: 'completed', conclusion: 'success' };
  const jobs = ['changes', 'lint', 'android', 'ios', 'ios-storekit', 'ci-ok', 'mac']
    .map((name, i) => ({ ...common, name, id: i + 1 }));
  const message = 'The job was not acquired by Runner of type hosted even after multiple attempts';
  const annotation = { 'annotation_level': 'failure', message };
  for (const j of jobs.slice(3, 5)) {
    Object.assign(j, { conclusion: 'cancelled', labels: ['xcode-27'], 'runner_id': 0, steps: [] });
    f.api.set('/check-runs/' + j.id + '/annotations?per_page=100', [annotation]);
  }
  jobs[5].conclusion = 'failure';
  const step = { name: 'Offer native CI ' + merge, conclusion: 'success' };
  Object.assign(jobs[6], { labels: ['ubuntu-24.04'], steps: [step] });
  f.api.set('/actions/runs/100/attempts/1/jobs?per_page=100', { 'total_count': jobs.length, jobs });
  f.api.set('/actions/runs/100/attempts/2/jobs?per_page=100', f.jobs);
  f.run.triggering_actor = { id: 41898282 };
  f.run.run_attempt = f.broker.run_attempt = 2;
  return { ...f, prior: jobs, annotation, step };
}

test('a second PR offer needs a fresh decision check and two confirmed unassigned hosted jobs', async () => {
  const f = retry();
  assert.deepEqual(await f.inspect(), { ...job, attempt: 2, number, tree });
  f.run.triggering_actor.id = owner;
  assert.ok(await f.inspect());
  for (const change of [
    g => g.run.triggering_actor.id = 1, g => g.run.run_attempt++, g => g.broker.run_attempt--,
    g => g.prior[3].conclusion = 'success', g => g.prior[4].steps.push({ name: 'test' }),
    g => g.prior[3].runner_id++, g => g.prior[1].conclusion = 'failure', g => g.prior[2].head_sha = main,
    g => g.prior.pop(), g => g.annotation.message = 'cancelled', g => g.step.name = 'Offer native CI ' + main,
    g => g.step.conclusion = 'skipped',
  ]) {
    const wrong = retry();
    change(wrong);
    assert.equal(await wrong.inspect(), undefined, String(change));
  }
});

for (const event of ['merge_group', 'push', 'schedule', 'workflow_dispatch']) {
  test('accepts a single owner-approved ' + event + ' on current protected main', async () => {
    const result = await fixture(event).inspect();
    assert.deepEqual(result, { ...job, event, number, tree, sha: ['pull_request', 'merge_group'].includes(event) ? merge : main });
  });
  test('an approval carried from another revision cannot execute locally on ' + event, async () => {
    for (const mutate of [
      f => f.after.head = main, f => f.after.base = head, f => f.after.identity = '3'.repeat(64),
      f => f.after.approvedBy = 341616691, f => f.after.approvedAt--, f => f.before.status = 'approved',
      f => f.before.hold = true, f => f.before.head = main, f => f.change.author.id++,
      f => f.change.commit.verification.verified = false, f => f.history.pop(),
      f => f.change.parents.push({ sha: main }), f => f.change.parents[0].sha = 'other',
    ]) {
      const f = fixture(event);
      mutate(f);
      assert.equal(await f.inspect(), undefined);
    }
  });
}

function dependency(event) {
  const f = fixture(event);
  f.pr.user = { id: 49699333, login: 'dependabot[bot]', type: 'Bot' };
  f.row.author = f.pr.user.id;
  f.row.source = 'external';
  f.pr.head.ref = f.row.branch = 'dependabot/pub/app/pub-major-41273fac47';
  if (event === 'pull_request') {
    f.run.actor.id = f.pr.user.id;
    f.run.head_branch = f.run.pull_requests[0].head.ref = f.pr.head.ref;
  }
  return f;
}

for (const event of ['merge_group', 'push']) {
  test('official Dependabot needs an owner-approved same-repo revision on ' + event, async () => {
    const f = dependency(event);
    assert.ok(await f.inspect());
    if (event === 'pull_request') {
      f.run.actor.id = owner;
      assert.ok(await f.inspect());
    }
    for (const change of [g => delete g.row.approvedBy, g => g.row.approvedBy = 49699333,
      g => g.pr.head.repo = { id: 123 }, g => g.pr.user.type = 'User',
      g => g.pr.user.login = 'dependabot', g => g.pr.user.id = 123,
      g => g.pr.head.ref = 'other', g => g.pr.head.sha = 'e'.repeat(40),
      g => g.revision.tree.sha = 'f'.repeat(40)]) {
      const wrong = dependency(event);
      change(wrong);
      assert.equal(await wrong.inspect(), undefined);
    }
  });
}

for (const [reason, change] of Object.entries({
  'foreign workflow': f => f.run.workflow_id++,
  'altered path': f => f.run.path = 'build.yml',
  'other repository': f => f.run.repository = { id: 1 },
  'fork run': f => f.run.head_repository = { id: 1 },
  'fork PR even if the owner approved it': f => f.pr.head.repo = { id: 1 },
  'external contributor': f => f.row.author = f.pr.user.id = 1,
  'PR target': f => f.run.event = 'pull_request_target',
  'manual rerun': f => f.run.run_attempt++,
  'cancelled': f => f.run.status = 'completed',
  'stale job': f => f.broker.run_id++,
  'truncated jobs': f => f.jobs.total_count++,
  'unknown runner': f => f.broker.labels = ['self-hosted'],
  'stale offer': f => f.broker.steps[0].status = 'completed',
  'malformed offer': f => f.broker.steps[0].name += ' unsafe',
  'multiple offers': f => f.broker.steps.push(f.broker.steps[0]),
  'unprotected trunk': f => f.trunk.protected = false,
  'wrong provider': f => f.checks[1].integration_id++,
  'missing ci-ok': f => f.checks.shift(),
  'unprotected direct pushes': f => f.rules.shift(),
  'retargeted PR': f => f.pr.base.ref = 'other',
  'stack layer': f => f.pr.stack = { number: 42 },
  'held': f => f.pr.labels.push({ name: 'do-not-merge' }),
  'draft': f => f.pr.draft = true,
  'closed': f => f.pr.state = 'closed',
  'moved branch': f => f.pr.head.sha = main,
  'additional parent': f => f.tip.parents.push({ sha: head }),
})) test('rejects ' + reason, async () => {
  const f = fixture();
  change(f);
  assert.equal(await f.inspect(), undefined);
});

test('a regenerated merge ref remains valid after main advances, but a moved branch does not', async () => {
  const f = fixture();
  const newer = 'f'.repeat(40);
  f.trunk.commit.sha = newer;
  f.pr.base.sha = newer;
  f.pr.merge_commit_sha = 'e'.repeat(40);
  f.api.set('/compare/' + main + '...' + newer, { status: 'ahead' });
  assert.deepEqual(await f.inspect(), { ...job, number, tree });
  f.pr.head.sha = newer;
  f.api.get('/git/ref/heads/' + branch).object.sha = newer;
  assert.equal(await f.inspect(), undefined);
});

test('missing refs deny authorization while transient API failures propagate', async () => {
  for (const path of ['/git/ref/heads/' + branch, '/compare/' + main + '...' + 'f'.repeat(40)]) {
    const f = fixture();
    f.trunk.commit.sha = 'f'.repeat(40);
    const inspect = error => authorize(id, requested => {
      if (requested === path) throw error;
      assert.ok(f.api.has(requested), 'unexpected read ' + requested);
      return f.api.get(requested);
    }, () => f.state, now);
    for (const error of [{ status: 404 }, { stderr: 'gh: Not Found (HTTP 404)\n' }]) {
      assert.equal(await inspect(error), undefined);
    }
    for (const error of [{ status: 503 }, { status: 403 }, new Error('network error')]) {
      await assert.rejects(inspect(error), rejected => rejected === error);
    }
  }
});

test('trusted authors and multiple commits need no Guard decision', async () => {
  for (const [id, login] of [[owner, 'peter-trost'], [341616691, 'petertrost-bot']]) {
    const f = fixture();
    f.pr.user = { id, login };
    f.pr.commits = 7;
    f.state.requests = {};
    assert.deepEqual(await f.inspect(), { ...job, number, tree });
  }
});

test('merge base must be an ancestor of live main and head must match the live branch', async () => {
  const base = 'e'.repeat(40);
  const path = '/compare/' + base + '...' + main;
  const f = fixture();
  f.tip.parents[0].sha = base;
  f.pr.base.sha = base;
  f.api.set(path, { status: 'ahead' });
  assert.ok(await f.inspect());
  for (const status of ['behind', 'diverged']) {
    f.api.set(path, { status });
    assert.equal(await f.inspect(), undefined);
  }
  for (const change of [
    g => g.tip.parents[1].sha = main,
    g => g.api.set('/git/ref/heads/' + branch, undefined),
    g => g.api.get('/git/ref/heads/' + branch).object.sha = main,
    g => g.api.get('/git/ref/heads/' + branch).ref = 'refs/heads/other',
    g => delete g.api.get('/git/ref/heads/' + branch).object.type,
    g => g.pr.user.login = 'someone-else',
    g => g.pr.head.repo = null,
  ]) {
    const wrong = fixture();
    change(wrong);
    assert.equal(await wrong.inspect(), undefined);
  }
});

test('accepts an offered direct PR head and binds its tree', async () => {
  const f = fixture();
  f.broker.steps[0].name = 'Offer native CI ' + head;
  assert.deepEqual(await f.inspect(), { ...job, sha: head, number, tree });
});

test('queue must still be a single live checked revision', async () => {
  for (const change of [f => f.ref.object.sha = main, f => f.check.app.id++, f => f.check.conclusion = 'failure',
    f => f.tip.parents[0].sha = head, f => f.row.status = 'pending', f => f.revision.tree.sha = main]) {
    const f = fixture('merge_group');
    change(f);
    assert.equal(await f.inspect(), undefined);
  }
});

test('main does not accept a missing, mismatched or unapproved merge receipt', async () => {
  for (const change of [f => f.row.merged = merge, f => f.row.previous = 'rejected',
    f => f.pr.merge_commit_sha = head, f => f.pr.head.repo = { id: 1 }, f => f.row.mergedAt++,
    f => f.run.head_branch = branch, f => f.run.actor.id++, f => f.revision.tree.sha = merge,
    f => f.tip.parents.push({ sha: head }), f => f.revision.parents[0].sha = main]) {
    const f = fixture('workflow_dispatch');
    change(f);
    assert.equal(await f.inspect(), undefined);
  }
});

const keys = generateKeyPairSync('ed25519');
const key = publicKey(keys.publicKey.export({ type: 'spki', format: 'der' }).toString('base64url'));
const signed = (state, signer = keys.privateKey) => {
  const signature = sign(null, message(job, state), signer).toString('base64url');
  return { creator: { id: owner }, context: context(job), state, 'target_url': target(job) + signature };
};

test('a lost status response reads back the matching receipt, without replacing a conflicting result', async () => {
  const offline = () => Promise.reject(new Error('timeout'));
  for (const state of ['pending', 'success', 'failure', 'error']) {
    const result = signed(state);
    let writes = 0;
    await deliver(job, key, state, () => { writes++; return offline(); }, () => [result]);
    assert.equal(writes, 1);
    writes = 0;
    await deliver(job, key, state, () => ++writes === 1 ? offline() : Promise.resolve(result),
      () => state === 'pending' ? [] : [signed('pending')]);
    assert.equal(writes, 2);
  }
  let writes = 0;
  await assert.rejects(deliver(job, key, 'success', () => { writes++; return offline(); },
    () => [signed('failure'), signed('pending')]), /Missing receipt/);
  assert.equal(writes, 1);
  await assert.rejects(deliver(job, key, 'success', offline, () => [signed('pending')]), /Missing receipt/);
  await assert.rejects(deliver(job, key, 'success', offline, () => [{ ...signed('success'), creator: { id: 1 } }]));
});

test('each result is bound to the signer, gates, event, exact SHA, run, state and attempt', () => {
  const success = signed('success');
  const { signature } = receipt([success], job, key);
  confirm(job, key, signature);
  for (const changed of [{ id: 2 }, { event: 'schedule' }, { sha: main }, { attempt: 2 }]) {
    assert.throws(() => confirm({ ...job, ...changed }, key, signature));
  }
  for (const wrong of [signed('success', generateKeyPairSync('ed25519').privateKey),
    { ...success, creator: { id: 1 } }, { ...success, context: 'ci-ok' }, { ...signed('pending'), state: 'success' },
    { ...success, 'target_url': success.target_url + 'x' }]) assert.equal(receipt([wrong], job, key), undefined);
  assert.throws(() => publicKey(''));
  assert.throws(() => identity({ GITHUB_REPOSITORY: 'some/fork' }));
});

test('a fresh second attempt cannot claim or finish using a first attempt status', async () => {
  const env = { GITHUB_REPOSITORY: 'trost-systems/snacklist', GITHUB_REPOSITORY_ID: String(repoId),
    GITHUB_SHA: merge, GITHUB_EVENT_NAME: 'pull_request', GITHUB_RUN_ID: String(id), GITHUB_RUN_ATTEMPT: '2' };
  const next = identity(env);
  assert.deepEqual(next, { ...job, attempt: 2 });
  assert.throws(() => identity({ ...env, GITHUB_RUN_ATTEMPT: '3' }));
  assert.throws(() => identity({ ...env, GITHUB_EVENT_NAME: 'push' }));
  let ms = 0;
  const old = signed('success');
  assert.equal(await offer(next, key, () => Promise.resolve([old]), () => ms, n => { ms += n; }), undefined);
  assert.equal(ms, 2 * 60000);
  const proof = sign(null, message(next, 'success'), keys.privateKey).toString('base64url');
  const row = { ...old, context: context(next), 'target_url': target(next) + proof };
  assert.equal(receipt([row], job, key), undefined);
  confirm(next, key, receipt([old, row], next, key).signature);
  assert.throws(() => confirm(job, key, proof));
});

test('no signed claim or an unavailable Mac selects hosted, a real failure stays red', async () => {
  const run = read => {
    let ms = 0;
    return offer(job, key, read, () => ms, n => { ms += n; });
  };
  assert.equal(await run(() => Promise.resolve([])), undefined);
  assert.equal(await run(() => Promise.reject(new Error('offline'))), undefined);
  assert.equal(await run(() => Promise.resolve([signed('error')])), undefined);
  await assert.rejects(run(() => Promise.resolve([signed('failure')])), /failed/);
  await assert.rejects(run(() => Promise.resolve([signed('pending')])), /Missing final/);
  const responses = [[signed('pending')], [signed('success')]];
  confirm(job, key, await run(() => Promise.resolve(responses.shift())));
});

test('a later owner approval can still claim the PR and gets the full test window', async () => {
  let ms = 0;
  const result = await offer(job, key, () => {
    if (ms < 9 * 60000) return Promise.resolve([]);
    return Promise.resolve([signed(ms < 64 * 60000 ? 'pending' : 'success')]);
  }, () => ms, n => { ms += n; });
  confirm(job, key, result);
  assert.equal(ms, 64 * 60000);
  for (const [event, minutes] of [['pull_request', 10], ['merge_group', 2], ['push', 2]]) {
    ms = 0;
    assert.equal(await offer({ ...job, event }, key, () => Promise.resolve([]), () => ms, n => { ms += n; }), undefined);
    assert.equal(ms, minutes * 60000);
  }
});
