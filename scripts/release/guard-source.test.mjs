import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { mainCI, checkWriters } from './guard-source.mjs';

const sha = 'a'.repeat(40);
const repo = { id: 1429864759 };
const push = { id: 17, 'workflow_id': 393139098, 'head_sha': sha, 'head_branch': 'main', repository: repo,
  'head_repository': repo, 'run_number': 4, 'run_attempt': 2, path: '.github/workflows/ci.yml', event: 'push',
  status: 'completed', conclusion: 'success' };
const green = name => ({ name, 'head_sha': sha, 'run_id': 17, status: 'completed', conclusion: 'success' });
const jobs = [green('changes'), green('ci-ok'), { ...green('lint'), conclusion: 'skipped' }];
const main = { protected: true, commit: { sha } };
const list = (field, values) => ({ 'total_count': values.length, [field]: values });
function client(runs = [push], rows = jobs, branch = main) {
  return path => {
    switch (path) {
      case '/actions/workflows/393139098/runs?event=push&branch=main&head_sha=' + sha + '&per_page=100':
        return list('workflow_runs', runs);
      case '/actions/runs/17/jobs?filter=latest&per_page=100': return list('jobs', rows);
      case '/branches/main': return branch;
      default: throw new Error('Unexpected read');
    }
  };
}

test('the latest protected main push can reuse trusted queue CI', () => {
  assert.equal(mainCI(sha, client([{ ...push, 'run_number': 2, conclusion: 'failure' }, push])), '17/2');
  for (const change of [{ 'run_attempt': 0 }, { 'workflow_id': 123 }, { 'head_branch': 'dev' }, { event: 'pull_request' },
    { repository: { id: 1 } }, { 'head_repository': { id: 1 } }, { 'head_sha': 'b'.repeat(40) }, { conclusion: 'failure' },
    { status: 'in_progress' }, { path: '.github/workflows/not-ci.yml' }]) {
    assert.throws(() => mainCI(sha, client([{ ...push, ...change }])), /green main/);
  }
  assert.throws(() => mainCI(sha, client([push, push])), /green main/);
  assert.throws(() => mainCI(sha, client([push, { ...push, 'run_number': 5, conclusion: 'cancelled' }])), /green main/);
  assert.throws(() => mainCI(sha, client([])), /green main/);
  assert.throws(() => mainCI(sha, () => ({ ...list('workflow_runs', [push]), 'total_count': 2 })), /Incomplete/);
  assert.throws(() => mainCI('main', client()), /full main/);
});

test('reject moved mains, changed jobs and ambiguous aggregate checks', () => {
  for (const branch of [{ ...main, protected: false }, { ...main, commit: { sha: 'b'.repeat(40) } }]) {
    assert.throws(() => mainCI(sha, client([push], jobs, branch)), /Protected main moved/);
  }
  for (const change of [{ 'run_id': 16 }, { 'head_sha': 'c'.repeat(40) }, { conclusion: 'skipped' }]) {
    assert.throws(() => mainCI(sha, client([push], [green('changes'), { ...green('ci-ok'), ...change }])), /ci-ok/);
  }
  assert.throws(() => mainCI(sha, client([push], [...jobs, green('ci-ok')])), /ci-ok/);
  assert.throws(() => mainCI(sha, client([push], [green('ci-ok')])), /changes/);
});

test('waiting store jobs including dynamic rollout labels retain their queue position', () => {
  const checkout = (workflow, rows, status) => path => {
    if (path === '/actions/runs/17/jobs?filter=latest&per_page=100') return list('jobs', rows);
    return list('workflow_runs', path === '/actions/runs?branch=main&status=' + status + '&per_page=100'
      ? [{ ...push, status, path: '.github/workflows/' + workflow + '.yml' }] : []);
  };
  for (const status of ['pending', 'queued', 'in_progress', 'waiting']) {
    for (const name of ['release', 'play-promote', 'play-listing']) {
      assert.throws(() => checkWriters(checkout(name, [{ name: 'android', status }], status)), /busy/);
      if (name === 'release' && status === 'queued') checkWriters(checkout(name, [], status));
      else assert.throws(() => checkWriters(checkout(name, [], status)), /busy/);
    }
    for (const name of ['reconcile', 'Publish 1.0.8', 'submit-review', 'approved-rollout']) {
      assert.throws(() => checkWriters(checkout('production', [{ name, status }], status)), /busy/);
    }
    assert.throws(() => checkWriters(checkout('production', [], status)), /busy/);
    checkWriters(checkout('production', [{ name: 'health', status }, green('reconcile')], status));
    checkWriters(checkout('ci', [], status));
  }
  assert.throws(() => checkWriters(() => ({ 'total_count': 101, 'workflow_runs': [] })), /Incomplete/);
  const queued = checkout('release', [], 'queued');
  assert.throws(() => checkWriters(path => path.includes('/jobs?') ?
    { jobs: [], 'total_count': 1 } : queued(path)), /Incomplete/);
});

test('the workstation only dispatches and the publish job never checks out or runs repository code', () => {
  const local = readFileSync(new URL('deploy-guard.sh', import.meta.url), 'utf8');
  assert.match(local, /gh workflow run deploy-guard\.yml .*--ref main/);
  assert.doesNotMatch(local, /\bvercel\s+deploy\b/i);
  const workflow = readFileSync(new URL('../../.github/workflows/deploy-guard.yml', import.meta.url), 'utf8');
  const [prepare, deploy] = workflow.split('\n  publish:\n');
  assert.match(prepare, /default: rehearse/);
  assert.doesNotMatch(prepare, /id-token: write/);
  assert.doesNotMatch(workflow, /secrets\.|pull_request|workflow_call|repository_dispatch|@latest/);
  for (const job of [prepare, deploy]) {
    for (const restriction of ["github.actor_id == '17020705'", 'github.triggering_actor == github.actor',
      "github.repository_id == '1429864759'", "github.event_name == 'workflow_dispatch'",
      "github.run_attempt == '1'", "github.ref == 'refs/heads/main'", 'github.ref_protected',
      'inputs.revision == github.sha']) assert.ok(job.includes(restriction), restriction);
  }
  assert.doesNotMatch(deploy, /checkout@|npm (?:install|ci)|\bnpx\b|\bbash scripts/);
  assert.match(deploy, /group: play-edits/);
  assert.match(deploy, /digest-mismatch: error/);
  assert.match(deploy, /if: inputs.operation == 'deploy'[^:]*\n[^]*?vercel" deploy --prod/);
  assert.match(deploy, /VERCEL_PROJECT_ID: prj_gHXc6MFAn3zUkXiyGJFj5Hrg4YiG/);
  assert.match(deploy, /guard-revision\.json\?run=/);
  assert.ok(deploy.indexOf('sha256sum --check') < deploy.indexOf('vercel/authenticate-cli-action@'));
});
