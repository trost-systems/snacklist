import { strict as assert } from 'node:assert';
import test from 'node:test';
import { batchReuse, queueReuse } from './queue-reuse.mjs';

const base = '1'.repeat(40);
const head = '2'.repeat(40);
const tip = '3'.repeat(40);
const tree = '4'.repeat(40);
const branch = 'gh-readonly-queue/main/pr-950-' + base;
const now = Date.parse('2026-12-26T20:20:00Z');
const all = 'heavy=true\nstack=true\napp=true\nnative=true\nfastlane=true\nemails=true\ndb=true\n';
const names = ['changes', 'lint', 'site', 'ci-ok', 'ios', 'ios-storekit', 'android', 'flutter (full)',
  'web-prod', 'db', 'deno', 'e2e (1)', 'e2e (2)', 'e2e (3)', 'e2e (4)', 'fastlane', 'emails'];

function fixture() {
  const repo = { id: 1429864759 };
  const env = {
    GITHUB_EVENT_NAME: 'merge_group', GITHUB_REF: 'refs/heads/' + branch, GITHUB_RUN_ID: '101',
    GITHUB_REPOSITORY: 'trost-systems/snacklist', GITHUB_REPOSITORY_ID: String(repo.id),
    GITHUB_SHA: tip, GROUP_BASE: base, GITHUB_RUN_ATTEMPT: '1',
  };
  const pr = { number: 950, state: 'open', draft: false, commits: 1, labels: [],
    head: { repo, ref: 'topic', sha: head }, base: { repo, ref: 'main', sha: base } };
  const revision = { sha: head, tree: { sha: tree }, parents: [{ sha: base }] };
  const run = { id: 100, event: 'pull_request', path: '.github/workflows/ci.yml', repository: repo,
    'created_at': new Date(now - 600000).toISOString(), status: 'completed', conclusion: 'success',
    'run_attempt': 1, 'workflow_id': 393139098, 'head_repository': repo, 'run_number': 55,
    'head_sha': head, 'head_branch': 'topic' };
  const group = { ...run, id: 101, event: 'merge_group', 'head_sha': tip, 'head_branch': branch,
    status: 'in_progress', conclusion: null };
  const jobs = [...names, 'nightly-report'].map((name, i) => ({
    id: 1000 + i, name, 'head_sha': head, 'run_attempt': 1, 'run_id': run.id, status: 'completed',
    conclusion: name === 'nightly-report' ? 'skipped' : 'success',
  }));
  const marker = { name: ['PR range', 950, base, head, tree].join(' '), conclusion: 'success' };
  jobs[0].steps = [marker];
  const groups = { 'total_count': 1, 'workflow_runs': [group] };
  const runs = { 'total_count': 2, 'workflow_runs': [run, { ...run, id: 90, 'run_number': 54, conclusion: 'skipped' }] };
  const result = { jobs, 'total_count': jobs.length };
  const root = '/actions/workflows/393139098/runs?event=';
  const responses = new Map([
    ['/pulls/950', pr], ['/git/commits/' + head, revision],
    [root + 'merge_group&branch=' + encodeURIComponent(branch) + '&per_page=100', groups],
    [root + 'pull_request&head_sha=' + head + '&per_page=100', runs],
    ['/actions/runs/100/attempts/1/jobs?per_page=100', result],
  ]);
  const read = path => {
    assert(responses.has(path), path);
    return responses.get(path);
  };
  const f = { env, pr, revision, run, marker, group, groups, runs, result, responses, read,
    checkout: [tip, base, tree].join(' '), selection: all };
  return { ...f, async check() { return await queueReuse(env, this.checkout, this.selection, this.read, now); } };
}

test('one fresh identical range reuses a complete successful PR and ignores an older draft run', async () => {
  assert.equal(await fixture().check(), 100);
});

function shortage(job, responses) {
  Object.assign(job, { 'runner_id': 0, steps: [], labels: ['xcode-27'], conclusion: 'cancelled' });
  const rows = [{ 'annotation_level': 'failure',
    message: 'The job was not acquired by Runner of type hosted even after multiple attempts' }];
  responses.set('/check-runs/' + job.id + '/annotations?per_page=100', rows);
  return rows;
}

function requeue(...shortages) {
  const f = fixture();
  const macs = ['ios', 'ios-storekit'];
  const prior = shortages.map((missing, i) => {
    const sha = (5 + i).toString().repeat(40);
    const run = { ...f.group, id: 80 + i, 'run_number': 40 + i, 'head_sha': sha,
      'created_at': new Date(now - (10 - i) * 600000).toISOString(), status: 'completed', conclusion: 'failure' };
    const commit = { ...structuredClone(f.revision), sha };
    const basic = ['changes', 'lint', 'site', 'mac', 'ci-ok', 'android'];
    const selected = i ? [...basic, ...macs, 'db', 'deno', 'flutter', 'web-prod', 'e2e', 'fastlane', 'emails'] :
      [...names, 'mac'];
    const jobs = selected.map((name, j) => ({
      id: run.id * 100 + j, name, 'head_sha': sha, 'run_attempt': 1, 'run_id': run.id, status: 'completed',
      conclusion: name === 'ci-ok' ? 'failure' :
        i && !basic.includes(name) && !shortages[i - 1].includes(name) ? 'skipped' : 'success',
    }));
    const job = name => jobs.find(j => j.name === name);
    job('ci-ok').steps = [{ name: 'Run exit 1', conclusion: 'failure' }];
    for (const name of ['android', ...macs]) {
      if (job(name).conclusion !== 'success') continue;
      job(name).runner_id = 72;
      const step = i && name === 'android' ? 'Reuse Android from queue run 80' : 'Run scripts/gates/' + name + '.sh';
      job(name).steps = [{ name: step, conclusion: 'success' }];
    }
    const annotations = missing.map(name => shortage(job(name), f.responses));
    const page = { jobs, 'total_count': jobs.length };
    f.responses.set('/git/commits/' + sha, commit);
    f.responses.set('/actions/runs/' + run.id + '/attempts/1/jobs?per_page=100', page);
    return { run, commit, job, page, annotations };
  });
  f.groups.workflow_runs.push(...prior.map(p => p.run).reverse());
  f.groups.total_count += prior.length;
  return { ...f, prior };
}

test('only proven native passes carry over to a fresh queue commit with the same parent and tree', async () => {
  for (const [missing, reusedIos] of [[['ios'], 'ios-storekit'], [['ios-storekit'], 'ios'], [['ios', 'ios-storekit'], 'none']]) {
    const f = requeue(missing);
    // A branch behind main can produce the same two queue trees.
    f.revision.parents[0].sha = 'a'.repeat(40);
    f.revision.tree.sha = head;
    assert.deepEqual(await f.check(), { androidFrom: 80, reusedIos });
  }
});

test('repeated shortages recheck all groups and retain a Mac that passed on a later entry', async () => {
  const both = ['ios', 'ios-storekit'];
  for (const chain of [[both, both], [['ios'], ['ios']], [both, ['ios-storekit'], ['ios-storekit']]]) {
    const reusedIos = both.find(name => !chain.at(-1).includes(name)) ?? 'none';
    assert.deepEqual(await requeue(...chain).check(), { androidFrom: 80, reusedIos });
  }
  for (const index of [0, 1]) {
    for (const change of [
      p => p.commit.tree.sha = head, p => p.commit.parents[0].sha = head, p => p.commit.parents.push({ sha: head }),
      p => p.commit.sha = head, p => p.run.run_attempt++, p => p.run.path = 'other.yml',
      p => p.run.workflow_id++, p => p.run.repository = { id: 1 }, p => p.run.head_repository = { id: 1 },
      p => p.run.head_branch = branch.replace('950', '951'), p => p.run.event = 'pull_request',
      p => p.run.status = 'waiting', p => p.run.conclusion = 'cancelled', p => p.run.conclusion = 'success',
      p => p.run.created_at = new Date(now - 86400000).toISOString(), p => p.page.total_count++,
      p => p.job('ci-ok').conclusion = 'success', p => p.job('ci-ok').steps[0].name = 'Setup',
      p => p.job('lint').conclusion = 'failure',
      p => p.job('site').conclusion = 'skipped', p => p.job('mac').conclusion = 'cancelled',
      p => p.job('android').steps[0].name += ' stale', p => p.job('android').conclusion = 'skipped',
      p => p.job('ios').runner_id = 85, p => p.job('ios').steps.push({}), p => p.job('ios').run_id++,
      p => p.job('ios').head_sha = head, p => p.job('ios').run_attempt++, p => p.job('ios').conclusion = 'failure',
      p => p.annotations[0][0].message = 'Manually cancelled', p => p.annotations[0].push({}),
      p => { p.page.jobs.pop(); p.page.total_count--; },
    ]) {
      const f = requeue(['ios'], ['ios']);
      change(f.prior[index]);
      assert.equal(await f.check(), undefined, index + ': ' + change);
    }
  }
});

test('a failed or missing gate or ambiguous history cannot fall through to a green PR', async () => {
  for (const change of [
    f => f.env.GITHUB_RUN_ATTEMPT = '2', f => f.group.run_attempt++, f => f.group.id++,
    f => f.group.run_number = 40, f => f.groups.total_count++, f => f.prior[0].run.head_sha = tip,
    f => f.prior[0].run.id = f.group.id, f => f.prior[0].job('e2e (1)').conclusion = 'failure',
    f => f.prior[0].job('e2e (3)').conclusion = 'skipped', f => f.prior[0].job('ios').steps[0].conclusion = 'skipped',
    f => f.prior[0].job('ios').conclusion = 'failure', f => f.prior[0].job('ios').runner_id = 0,
    f => f.prior[0].job('ios').conclusion = 'skipped', f => f.selection = all.replace('native=true', 'native=false'),
  ]) {
    const f = requeue(['ios-storekit']);
    change(f);
    assert.equal(await f.check(), undefined, String(change));
  }
  const f = requeue(['ios', 'ios-storekit'], ['ios']);
  f.prior[1].job('ios-storekit').conclusion = 'skipped';
  assert.equal(await f.check(), undefined);
  assert.equal(await requeue(['ios'], ['ios-storekit']).check(), undefined);
  assert.equal(await requeue([]).check(), undefined);
});

test('a superseding attempt or API error invalidates the plan before any gates are skipped', async () => {
  const f = requeue(['ios']);
  const read = f.read;
  let first = true;
  f.read = path => {
    if (path.includes('event=merge_group')) {
      if (!first) {
        const latest = structuredClone(f.groups);
        latest.workflow_runs[1].run_attempt++;
        return latest;
      }
      first = false;
    }
    return read(path);
  };
  assert.equal(await f.check(), undefined);
  f.read = path => {
    if (path.includes('/annotations')) throw new Error('GitHub read failed');
    return read(path);
  };
  // The CLI catches failed reads and exits nonzero. ci-changes-test.sh
  // exercises the workflow's fallback on that exit status.
  await assert.rejects(f.check(), /GitHub read failed/);
});

function recovered(attempt = 3, missing = ['ios-storekit']) {
  const f = fixture();
  const prior = [];
  const root = '/actions/runs/100/attempts/';
  for (const name of ['ios', 'ios-storekit']) {
    const job = f.result.jobs.find(j => j.name === name);
    job.runner_id = 72;
    job.steps = [{ name: 'Run scripts/gates/' + name + '.sh', conclusion: 'success' }];
  }
  for (let i = 1; i < attempt; i++) {
    const run = { ...f.run, 'run_attempt': i, conclusion: 'failure' };
    const page = structuredClone(f.result);
    const annotations = [];
    for (const job of page.jobs) {
      job.run_attempt = i;
      job.id += i * 100;
      if (job.name === 'ci-ok') job.conclusion = 'failure';
      if (missing.includes(job.name)) annotations.push(shortage(job, f.responses));
    }
    f.responses.set(root + i, run);
    f.responses.set(root + i + '/jobs?per_page=100', page);
    prior.push({ run, page, annotations, job: name => page.jobs.find(j => j.name === name) });
  }
  f.run.run_attempt = attempt;
  for (const job of f.result.jobs) job.run_attempt = attempt;
  f.responses.set(root + attempt + '/jobs?per_page=100', f.result);
  return { ...f, prior };
}

test('only the first group can reuse a complete PR after one or two confirmed Mac shortages', async () => {
  for (const attempt of [2, 3]) {
    for (const missing of [['ios'], ['ios-storekit'], ['ios', 'ios-storekit']]) {
      assert.equal(await recovered(attempt, missing).check(), 100);
    }
  }
  assert.equal(await recovered(4).check(), undefined);
  assert.equal(await recovered(2, []).check(), undefined);
  const both = recovered(2, ['ios', 'ios-storekit']);
  both.prior[0].annotations[1].pop();
  assert.equal(await both.check(), undefined);
});

test('reject any earlier test failure, manual cancellation, missing gate or changed range', async () => {
  for (const index of [0, 1]) {
    for (const change of [
      p => p.run.id++, p => p.run.run_number++, p => p.run.run_attempt++, p => p.run.head_sha = tree,
      p => p.run.workflow_id++, p => p.run.head_repository = { id: 7 }, p => p.run.event = 'merge_group',
      p => p.run.conclusion = 'cancelled', p => p.run.status = 'waiting', p => p.page.total_count++,
      p => p.job('changes').steps[0].name += ' stale', p => p.job('ci-ok').conclusion = 'success',
      p => p.job('e2e (1)').conclusion = 'failure', p => p.job('e2e (4)').conclusion = 'skipped',
      p => p.job('ios').run_attempt++, p => p.job('ios').run_id++, p => p.job('ios').head_sha = tree,
      p => p.job('ios').id = p.job('ios-storekit').id, p => p.job('ios-storekit').runner_id = 72,
      p => p.job('ios-storekit').steps.push({}), p => p.job('ios-storekit').labels = ['self-hosted'],
      p => p.annotations[0][0].message = 'Manually cancelled', p => p.annotations[0].push({}),
    ]) {
      const f = recovered();
      change(f.prior[index]);
      assert.equal(await f.check(), undefined, index + ': ' + change);
    }
  }
});

test('retry evidence never replaces missing final jobs or covers another queue or newer run', async () => {
  for (const change of [
    f => f.groups.total_count++, f => f.group.run_attempt++, f => f.env.GITHUB_RUN_ATTEMPT = '2',
    f => f.result.jobs[1].run_attempt--, f => f.marker.name += ' stale',
    f => f.result.jobs.find(j => j.name === 'ios-storekit').conclusion = 'skipped',
    f => f.result.jobs.find(j => j.name === 'ios-storekit').runner_id = 0,
    f => f.result.jobs.find(j => j.name === 'ios').steps[0].conclusion = 'skipped',
    f => f.result.jobs.find(j => j.name === 'ios-storekit').steps[0].name = 'Setup',
    f => f.selection = all.replace('native=true', 'native=false'),
  ]) {
    const f = recovered();
    change(f);
    assert.equal(await f.check(), undefined, String(change));
  }
  const f = recovered();
  const original = f.read;
  let seen = false;
  f.read = path => {
    if (path.includes('event=pull_request')) {
      if (seen) return { 'total_count': 1, 'workflow_runs': [{ ...f.run, id: 200, 'run_number': 56 }] };
      seen = true;
    }
    return original(path);
  };
  assert.equal(await f.check(), undefined);
});

test('changed ranges, forks, stack layers and holds require normal checks', async () => {
  for (const change of [
    f => f.env.GITHUB_EVENT_NAME = 'push', f => f.env.GITHUB_REPOSITORY_ID = '1',
    f => f.env.GITHUB_RUN_ATTEMPT = '2', f => f.env.GITHUB_REF += '-other',
    f => f.env.GROUP_BASE = tip, f => f.checkout += ' ' + head, f => f.checkout = [tip, tree, base].join(' '),
    f => f.pr.number++, f => f.pr.state = 'closed', f => f.pr.draft = true, f => f.pr.commits++,
    f => f.pr.head.repo = { id: 7 }, f => f.pr.base.ref = 'next', f => f.pr.base.sha = tip,
    f => f.pr.stack = { position: 1 }, f => f.pr.labels.push({ name: 'do-not-merge' }),
    f => f.revision.parents.push({ sha: tip }), f => f.revision.parents[0].sha = tip,
    f => f.revision.tree.sha = base, f => f.revision.sha = tip,
    f => f.marker.name = f.marker.name.replace(base, tip), f => f.marker.name = f.marker.name.replace(head, tip),
    f => f.marker.name = f.marker.name.replace('950', '951'), f => f.marker.name = f.marker.name.replace(tree, tip),
    f => f.marker.conclusion = 'skipped',
  ]) {
    const f = fixture();
    change(f);
    assert.equal(await f.check(), undefined, String(change));
  }
});

test('a later red, repeated, incomplete or stale run cannot be hidden behind green evidence', async () => {
  for (const change of [
    f => f.groups.total_count++, f => f.group.id++, f => f.group.head_sha = head, f => f.group.run_attempt++,
    f => f.runs.total_count++, f => f.runs.workflow_runs[1].run_number = 56, f => f.run.run_number--,
    f => f.run.run_attempt = 0, f => f.run.workflow_id++, f => f.run.head_repository = { id: 8 },
    f => f.run.status = 'in_progress', f => f.run.conclusion = 'failure', f => f.run.head_sha = base,
    f => f.run.event = 'workflow_dispatch', f => f.run.head_branch = 'other',
    f => f.run.created_at = new Date(now - 86400000).toISOString(),
    f => f.result.total_count++, f => f.result.jobs[1].head_sha = base,
    f => f.result.jobs[0].run_attempt++, f => f.result.jobs[1].run_id++,
    f => f.result.jobs.at(-1).conclusion = 'cancelled', f => f.result.jobs.at(-1).name = 'ci-ok',
    f => f.selection += 'new_gate=true\n', f => f.selection = all.replace('db=true', ''),
  ]) {
    const f = fixture();
    change(f);
    assert.equal(await f.check(), undefined, String(change));
  }
  for (const name of names) {
    const f = fixture();
    f.result.jobs.find(j => j.name === name).conclusion = 'skipped';
    assert.equal(await f.check(), undefined, name);
  }
});

test('the split Flutter selection needs all shards, even when native jobs are skipped', async () => {
  const f = fixture();
  f.selection = all.replaceAll('true', 'false').replace('app=false', 'app=true');
  const jobs = f.result.jobs;
  for (const j of jobs.slice(4)) {
    if (j.name !== 'web-prod') j.conclusion = 'skipped';
  }
  assert.equal(await f.check(), undefined);
  for (const part of ['checks', 'tests-1', 'tests-2', 'tests-3']) {
    jobs.push({ ...jobs[1], name: 'flutter (' + part + ')' });
    f.result.total_count++;
  }
  assert.equal(await f.check(), 100);
  jobs.at(-1).conclusion = 'skipped';
  assert.equal(await f.check(), undefined);
});

function batch(size = 2) {
  const { env, run, result } = fixture();
  const commits = Array.from({ length: size + 1 }, (_, i) => String(i + 1).repeat(40));
  const rows = commits.slice(1).map((commit, i) => [commit, commits[i]]).reverse();
  Object.assign(env, { GITHUB_EVENT_NAME: 'push', GITHUB_REF: 'refs/heads/main',
    GITHUB_REF_PROTECTED: 'true', BEFORE: commits[0], GITHUB_SHA: commits.at(-1) });
  const responses = new Map();
  const layers = rows.map(([commit, parent], i) => {
    const id = 200 + i;
    const group = { ...run, id, event: 'merge_group', 'head_sha': commit,
      'head_branch': 'gh-readonly-queue/main/pr-' + (953 - i) + '-' + parent };
    const page = { 'total_count': 1, 'workflow_runs': [group] };
    const jobs = { ...result, jobs: result.jobs.map(job => ({ ...job, 'run_id': id, 'head_sha': commit })) };
    const auth = { name: 'Snacklist release authorization', app: { id: 6298472 },
      'head_sha': commit, status: 'completed', conclusion: 'success' };
    const checks = { 'total_count': 1, 'check_runs': [auth] };
    responses.set('/actions/workflows/393139098/runs?event=merge_group&head_sha=' + commit + '&per_page=2', page);
    responses.set('/actions/runs/' + id + '/attempts/1/jobs?per_page=100', jobs);
    responses.set('/commits/' + commit + '/check-runs?check_name=Snacklist%20release%20authorization&filter=all&per_page=2', checks);
    return { page, group, jobs, checks, auth };
  });
  const read = path => {
    assert(responses.has(path), path);
    return responses.get(path);
  };
  return { env, layers, rows, selection: all, check() {
    return batchReuse(env, rows.map(row => row.join(' ')).join('\n'), this.selection, read, now);
  } };
}

test('a protected main batch needs the entire push selection on the last commit', async () => {
  assert.deepEqual(await batch().check(), [200, 201]);
  assert.deepEqual(await batch(5).check(), [200, 201, 202, 203, 204]);
  for (const name of names) {
    const f = batch();
    // Even a green lower job cannot cover the untested final tree.
    f.layers[0].jobs.jobs.find(j => j.name === name).conclusion = 'skipped';
    assert.equal(await f.check(), undefined, name);
  }
  const f = batch();
  f.layers[1].jobs.jobs.find(j => j.name === 'fastlane').conclusion = 'skipped';
  assert.deepEqual(await f.check(), [200, 201]);
});

test('a missing or untrusted queue run, failed job or withdrawn authorization at any layer stops reuse', async () => {
  for (const index of [0, 1]) {
    for (const change of [
      l => l.page.total_count++, l => l.page.workflow_runs.pop(), l => l.group.head_repository = { id: 1 },
      l => l.group.event = 'pull_request', l => l.group.path = 'other.yml', l => l.group.head_sha = tree,
      l => l.group.head_branch += '0', l => l.group.run_attempt++, l => l.group.conclusion = 'failure',
      l => l.group.created_at = new Date(now - 86400000).toISOString(),
      l => l.jobs.total_count++, l => l.jobs.jobs[1].conclusion = 'skipped', l => l.jobs.jobs[2].status = 'queued',
      l => l.jobs.jobs[0].run_id++, l => l.jobs.jobs[0].head_sha = tree, l => l.jobs.jobs.at(-1).conclusion = 'failure',
      l => l.checks.total_count++, l => l.checks.check_runs.pop(), l => l.auth.app.id++, l => l.auth.head_sha = tree,
      l => l.auth.status = 'pending', l => l.auth.conclusion = 'action_required', l => l.auth.name = 'ci-ok',
    ]) {
      const f = batch();
      change(f.layers[index]);
      assert.equal(await f.check(), undefined, index + ': ' + change);
    }
  }
});

test('only a bounded, contiguous queue on the actual protected push can reuse CI', async () => {
  for (const size of [1, 6]) assert.equal(await batch(size).check(), undefined);
  for (const change of [
    f => f.env.GITHUB_EVENT_NAME = 'merge_group', f => f.env.GITHUB_REF = 'refs/heads/other',
    f => f.env.GITHUB_REF_PROTECTED = 'false', f => f.env.GITHUB_RUN_ATTEMPT = '2',
    f => f.env.GITHUB_REPOSITORY_ID = '1', f => f.env.GITHUB_SHA = tree, f => f.env.BEFORE = head,
    f => f.rows[0][1] = base, f => f.rows[1].push(tree), f => f.rows[1].pop(),
    f => f.layers[1].group.head_branch = 'gh-readonly-queue/main/pr-953-' + base,
    f => f.selection += 'future=true\n',
  ]) {
    const f = batch();
    change(f);
    assert.equal(await f.check(), undefined, String(change));
  }
});
