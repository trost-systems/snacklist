import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { generateKeyPairSync } from 'node:crypto';
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { owner, repoId } from '../lib/github.mjs';
import { digest, freshGrant, observe, snapshot } from '../lib/policy.mjs';
import { receive, parseSignals, enroll } from '../lib/signals.mjs';
import { claimWorker, localNotice, pair } from '../lib/worker.mjs';
import { repairFiles } from '../lib/repair.mjs';
import { evidence } from '../lib/repair-pr.mjs';
import { cycle, formattedProposal, notificationArgs, signedRequest } from '../../../scripts/release/repair-worker.mjs';
import { proof } from '../../../scripts/release/prove-repair.mjs';

const base = '1'.repeat(40);
const source = 'int first(List<int> values) => values.first;\n';
const job = { feature: 'list', target: 'list/example.dart', branch: 'incident/list-0123456789abcdef0123',
  platform: 'android', line: 1, category: 'StateError', build: 1723, source, base };
const answer = { outcome: 'propose', before: '=> values.first;', after: '=> values.isEmpty ? 0 : values.first;',
  test: "import 'package:family_groceries/list/example.dart';\nimport 'package:flutter_test/flutter_test.dart';\n\nvoid main() {\n  test('empty list', () {\n    expect(first([]), 0);\n  });\n}\n" };
const fixture = { rows: [['0c1470c2-5217-400a-a5f7-28047ea358e8', '1.0.5+1723', 'android', 5, 2, 'example.dart', 1, 'StateError']] };

test('signed claim, read-only isolated model, signed proposal and exact App-authored repair PR', async () => {
  const keys = generateKeyPairSync('ed25519');
  const key = keys.publicKey.export({ type: 'spki', format: 'der' }).toString('base64url');
  const state = { releases: {}, requests: {}, grants: {}, incidents: {}, last: { version: '1.0.5', build: job.build } };
  let now = Date.now();
  receive(state, fixture.rows, now);
  pair(state, { key, agent: 'local' }, now);
  enroll(state, { identity: parseSignals(fixture.rows)[0].identity, target: job.target, agent: 'local' }, now);
  const ping = signedRequest({ key, privateKey: keys.privateKey }, now, { ping: true });
  assert.deepEqual(claimWorker(state, ping, now), { paired: true, alert: { count: 1, at: now, publication: { count: 0, at: 0 } } });
  assert.equal(Object.values(state.jobs)[0].status, 'queued');
  assert.throws(() => claimWorker(state, { ...ping, payload: undefined }, now));
  let output;
  const send = payload => {
    now += 1000;
    const body = signedRequest({ key, privateKey: keys.privateKey }, now, payload);
    if (payload) {
      assert.throws(() => claimWorker(state, { ...body, payload: { ...payload, base: '2'.repeat(40) } }, now));
    }
    const result = claimWorker(state, body, now);
    if (result.job) return { job: { ...result.job, base, source } };
    assert(result.proposal);
    assert.throws(() => claimWorker(state, body, now));
    output = evidence(result.proposal, { source, base }, payload);
    return { number: 42 };
  };
  const exec = (_file, args, opts) => {
    assert.deepEqual(Object.keys(opts.env).sort(), ['HOME', 'LANG', 'PATH', 'TMPDIR']);
    if (args[0] === 'login') return { status: 0, stdout: '', stderr: 'Logged in using ChatGPT' };
    if (args[1] === 'format') {
      assert.equal(opts.cwd, opts.env.HOME);
      assert(!args.some(a => a.endsWith('.dart')));
      return { status: 0, stdout: opts.input };
    }
    if (args[0] === 'exec') {
      for (const word of ['--ignore-user-config', '--disable', 'apps', 'shell_tool', 'hooks', 'plugins',
        'agents.enabled=false', 'read-only', '--ephemeral', 'web_search="disabled"']) assert(args.includes(word));
      assert(!opts.input.includes(fixture.rows[0][0]));
      assert.match(opts.input, /StateError/);
      writeFileSync(join(opts.cwd, 'answer.json'), JSON.stringify(answer));
    }
    return { status: 0 };
  };
  assert.equal(await cycle(send, exec), 'proposed');
  assert.deepEqual(output.tree.map(f => f.path), ['app/lib/list/example.dart', 'app/test/list/example_repair_1723_test.dart']);
  const grant = Object.values(state.grants)[0];
  assert.equal(grant.author, owner);
  const head = 'a'.repeat(40);
  Object.assign(grant, { publishedHead: head, publishedBase: base,
    publishedTitle: output.title, publishedDescription: digest(output.body) });
  const pr = snapshot({ base: { repo: { id: repoId }, ref: 'main', sha: base },
    head: { repo: { id: repoId }, ref: grant.branch, sha: head }, number: 42, user: { id: 371076044 },
    commits: 1, changed_files: 2, additions: 13, deletions: 1, title: output.title, body: output.body,
    created_at: new Date(now).toISOString(), state: 'open' }, output.tree.map(f => ({ filename: f.path })));
  assert.equal(observe(state, pr, now).status, 'authorized');
  assert.equal(observe(state, { ...pr, author: owner, identity: 'forged' }, now, owner).status, 'pending');
  assert.equal(observe(state, { ...pr, description: digest('extra'), identity: 'notes' }, now).status, 'pending');
  assert.equal(observe(state, { ...pr, head: 'b'.repeat(40), identity: 'other' }, now).status, 'pending');
});

test('bad credentials, missing source and unsafe edits cannot produce a privileged change', async () => {
  await assert.rejects(() => cycle(() => { throw new Error('must never claim'); },
    () => ({ status: 0, stdout: 'Other login', stderr: '' })), /login/);
  assert.throws(() => evidence(job, { source, base }, { ...job, base: 'b'.repeat(40), answer }));
  assert.throws(() => repairFiles({ ...job, target: 'list/../../other' }, source, answer));
  assert.throws(() => repairFiles({ ...job, target: 'list/list_repository.dart' }, source, answer));
  for (const change of [{ test: '' }, { after: "import 'dart:io';" }, { after: 'http://example.test' },
    { after: 'print(credential);' }, { after: 'skip: true' }, { path: 'file.txt' },
    { test: answer.test + '\n// ignore: warning' }, { before: 'not present' }, { outcome: 'decline' }]) {
    assert.throws(() => repairFiles(job, source, { ...answer, ...change }));
  }
  assert.throws(() => repairFiles(job, source + source, answer));
  assert.throws(() => freshGrant({ id: 'one', author: owner, origin: 'incident', branch: job.branch,
    feature: 'session', now: Date.now() }));
});

test('proof requires an executed failing assertion or exception, never a build failure or skip', () => {
  const run = (name, error, skipped = false) => ({ status: 1, stdout: [
    { type: 'testStart', test: { name, id: 1 } }, { type: 'error', testID: 1, error },
    { type: 'testDone', testID: 1, result: 'failure', skipped },
  ].map(e => JSON.stringify(e)).join('\n') });
  proof(run('empty list', 'Bad state: No element'));
  assert.throws(() => proof(run('loading a file', 'failed')));
  assert.throws(() => proof(run('empty list', 'TimeoutException')));
  assert.throws(() => proof(run('empty list', 'failed', true)));
  assert.throws(() => proof({ ...run('empty list', 'failed'), status: 0 }));
});

test('Mac fallback exposes only unseen PR numbers, counts and timestamps unless the browser is paired', () => {
  const state = { requests: { 1: { number: 1, title: 'untrusted', status: 'pending', firstSeen: 100 },
    2: { number: 2, status: 'pending', seen: 121, firstSeen: 99 } },
    releases: { 3: { status: 'pending', firstSeen: 95, reminded: 125 } },
    incidents: { 4: { number: 4, status: 'pending', firstSeen: 99 } }, devices: [{ mac: false }] };
  const { alert } = localNotice(state, owner);
  assert.deepEqual(alert, { count: 2, at: 100, pulls: [1], publication: { count: 1, at: 125 } });
  assert.deepEqual(notificationArgs('update', alert), ['update', '100', '2', '1']);
  assert.deepEqual(localNotice(state, 341616691), {});
  state.devices.push({ mac: true });
  assert.deepEqual(localNotice(state, owner), { alert: { count: 0, at: 0, publication: { count: 0, at: 0 } } });
});

test('a workflow has its own Mac notification without forwarding job data or muting PRs', () => {
  const state = { requests: { 31: { number: 31, status: 'pending', firstSeen: 60 } }, incidents: {
    build: { kind: 'workflow', job: 12345, sequence: 707, head: base, stage: 'build', blocked: false,
      status: 'pending', firstSeen: 100, message: 'untrusted' },
  } };
  const { alert } = localNotice(state, owner);
  assert.deepEqual(alert.workflow, { count: 1, at: 100, stage: 'build', sequence: 707, blocked: false });
  assert.deepEqual(notificationArgs('update', alert), ['update', '60', '1', '31']);
  const args = patch => notificationArgs('workflow', { ...alert.workflow, ...patch });
  assert.deepEqual(args({}), ['workflow', '100', '1', 'build', '707']);
  assert.deepEqual(args({ stage: 'candidate' }), ['workflow', '100', '1', 'candidate', '707']);
  assert.deepEqual(args({ blocked: true }), ['workflow', '100', '1', 'blocked', '707']);
  for (const patch of [{ sequence: '707' }, { sequence: -1 }, { stage: 'untrusted' }]) {
    assert.deepEqual(args(patch), ['workflow', '100', '1']);
  }
  state.incidents.build.seen = 101;
  assert.equal(localNotice(state, owner).alert.workflow, undefined);
});

test('Mac notification arguments stay numeric, short and compatible with the original guard', () => {
  const channel = { count: 5, at: 170, pulls: [4, 'trusted?', 0, -5, 6, 6, 9, 8, 1.5, 1e30] };
  assert.deepEqual(notificationArgs('update', channel), ['update', '170', '5', '4', '6', '9']);
  assert.deepEqual(notificationArgs('publication', channel), ['publication', '170', '5']);
  assert.deepEqual(notificationArgs('update', { at: 1, count: 1 }), ['update', '1', '1']);
  assert.deepEqual(notificationArgs('update', { ...channel, count: 0 }), ['update', '170', '0']);
});

test('the formatter may change only the selected lines and standalone test', () => {
  const local = { ...job, source: source + 'int other() => 5;\n' };
  const expected = repairFiles(job, source, answer)[0].content;
  const draft = { ...answer, after: '=>values.isEmpty?0:values.first;' };
  const format = (_, args, opts) => {
    assert.equal(args[1], 'format');
    assert.equal(opts.cwd, opts.env.HOME);
    return { status: 0, stdout: opts.input.startsWith('int ') ? expected + 'int other() => 5;\n' : answer.test };
  };
  const result = formattedProposal(local, draft, '/tmp', format);
  assert.equal(repairFiles(local, local.source, result)[0].content, expected + 'int other() => 5;\n');
  assert.throws(() => formattedProposal(local, draft, '/tmp', () => ({ status: 1 })));
  assert.throws(() => formattedProposal(local, draft, '/tmp', () => ({ status: 0, stdout: 'Other code' })));
  assert.throws(() => formattedProposal(local, draft, '/tmp', () => ({ status: 0, stdout: 'import "dart:io";' })));
});
