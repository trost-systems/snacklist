import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import yaml from 'js-yaml';
import { DEPLOY_PATHS, decide, main, planFromGit, supportedPattern, touchesDeploy } from '../scripts/supabase-gate.mjs';
import { REPO_DIR, SITE_DIR, tempDir } from './helpers.mjs';

const LIMITS = { graceMs: 90_000, limitMs: 25 * 60_000 };
const run = (sha, status, conclusion = null) => ({ sha, status, conclusion, url: `https://github.com/runs/${sha}` });
const plan = (range, triggering, skipped = []) => {
  const head = range.at(-1);
  return { head, range, triggering, skipped, headTriggers: triggering.includes(head) && !skipped.includes(head) };
};

const CASES = [
  ['site-only push builds at once', plan(['b'], []), [], 0, 'build'],
  ['site-only push builds even when GitHub is down', plan(['b'], []), null, 0, 'build'],
  ['supabase push waits while its run is queued', plan(['a'], ['a']), [run('a', 'queued')], 0, 'wait'],
  ['supabase push waits while its run is in progress', plan(['a'], ['a']), [run('a', 'in_progress')], 60_000, 'wait'],
  ['supabase push builds once its run succeeded', plan(['a'], ['a']), [run('a', 'completed', 'success')], 60_000, 'build'],
  ['mixed push builds once its run succeeded', plan(['x', 'a'], ['a']), [run('a', 'completed', 'success'), run('x', 'completed', 'failure')], 0, 'build'],
  ['a failed run fails the build', plan(['a'], ['a']), [run('a', 'completed', 'failure')], 0, 'fail'],
  ['a cancelled run fails the build', plan(['a'], ['a']), [run('a', 'completed', 'cancelled')], 0, 'fail'],
  ['two close pushes: B waits for its own run, not A green one', plan(['b'], ['b']), [run('a', 'completed', 'success')], 5 * 60_000, 'wait'],
  ['HEAD run not created yet waits past the grace period', plan(['b'], ['b']), [], 5 * 60_000, 'wait'],
  ['the newest run of a SHA counts (API order)', plan(['a'], ['a']), [run('a', 'in_progress'), run('a', 'completed', 'failure')], 0, 'wait'],
  ['site-only commit after a live supabase commit builds at once', plan(['b'], []), [run('a', 'in_progress')], 0, 'build'],
  ['site-only commit after a not yet live supabase commit waits for it', plan(['a', 'b'], ['a']), [run('a', 'in_progress')], 0, 'wait'],
  ['site-only commit after a not yet live supabase commit builds once it is green', plan(['a', 'b'], ['a']), [run('a', 'completed', 'success')], 0, 'build'],
  ['site-only commit after a failed supabase commit fails', plan(['a', 'b'], ['a']), [run('a', 'completed', 'failure')], 0, 'fail'],
  ['a newer success supersedes an older failure before a site-only push', plan(['a', 'b', 'c'], ['a', 'b']), [run('a', 'completed', 'failure'), run('b', 'completed', 'success')], 0, 'build'],
  ['a newer success supersedes an older cancellation', plan(['a', 'b'], ['a', 'b']), [run('b', 'completed', 'success'), run('a', 'completed', 'cancelled')], 0, 'build'],
  ['a newer failure blocks an older success', plan(['a', 'b'], ['a', 'b']), [run('a', 'completed', 'success'), run('b', 'completed', 'failure')], 0, 'fail'],
  ['a newer pending run waits despite an older failure', plan(['a', 'b'], ['a', 'b']), [run('b', 'queued'), run('a', 'completed', 'failure')], 0, 'wait'],
  ['a successful HEAD covers an earlier pending run', plan(['a', 'b'], ['a', 'b']), [run('b', 'completed', 'success'), run('a', 'queued')], 120_000, 'build'],
  ['a successful HEAD covers an earlier missing run immediately', plan(['a', 'b'], ['a', 'b']), [run('b', 'completed', 'success')], 0, 'build'],
  ['a missing triggering HEAD waits past grace despite an earlier success', plan(['a', 'b'], ['a', 'b']), [run('a', 'completed', 'success')], 120_000, 'wait'],
  ['a missing triggering HEAD waits despite an earlier failure', plan(['a', 'b'], ['a', 'b']), [run('a', 'completed', 'failure')], 120_000, 'wait'],
  ['a skipped HEAD does not excuse an earlier failure', plan(['a', 'b'], ['a', 'b'], ['b']), [run('a', 'completed', 'failure')], 120_000, 'fail'],
  ['a missing trigger before a site-only HEAD waits past grace after a success', plan(['a', 'b', 'c'], ['a', 'b']), [run('a', 'completed', 'success')], 120_000, 'wait'],
  ['without any run a multi-commit push waits through grace', plan(['a', 'b'], ['a']), [], 60_000, 'wait'],
  ['without any run a multi-commit push builds after grace', plan(['a', 'b'], ['a']), [], 90_000, 'build'],
  ['a multi-commit push waits for the run on its site-only tip past grace', plan(['a', 'b'], ['a']), [run('b', 'in_progress')], 120_000, 'wait'],
  ['a multi-commit push succeeds on its site-only tip', plan(['a', 'b', 'c'], ['a', 'b']), [run('a', 'completed', 'failure'), run('c', 'completed', 'success')], 0, 'build'],
  ['runs outside the range never count', plan(['b'], ['b']), [run('z', 'completed', 'success')], 0, 'wait'],
  ['timeout fails', plan(['a'], ['a']), [run('a', 'in_progress')], 25 * 60_000, 'fail'],
  ['GitHub API error waits', plan(['a'], ['a']), null, 0, 'wait'],
  ['[skip ci] HEAD without a run waits through the grace period', plan(['a'], ['a'], ['a']), [], 30_000, 'wait'],
  ['[skip ci] HEAD without a run builds after the grace period', plan(['a'], ['a'], ['a']), [], 90_000, 'build'],
  ['[skip ci] HEAD with an older run in range follows that run', plan(['x', 'a'], ['x', 'a'], ['a']), [run('x', 'in_progress')], 5 * 60_000, 'wait'],
  ['[skip ci] HEAD after a successful run builds after grace', plan(['x', 'a'], ['x', 'a'], ['a']), [run('x', 'completed', 'success')], 90_000, 'build'],
  ['a skipped commit cannot excuse an earlier missing run after a success', plan(['a', 'b', 'c'], ['a', 'b', 'c'], ['c']), [run('a', 'completed', 'success')], 120_000, 'wait'],
];

for (const [name, p, runs, elapsed, action] of CASES) {
  test(`decide: ${name}`, () => {
    const verdict = decide(p, runs, elapsed, LIMITS);
    assert.equal(verdict.action, action, verdict.reason);
    assert.ok(verdict.reason.length > 0);
  });
}

test('decide: a failure names the SHA, the conclusion and the run', () => {
  const { reason } = decide(plan(['abcdef123456'], ['abcdef123456']), [run('abcdef123456', 'completed', 'failure')], 0, LIMITS);
  assert.match(reason, /abcdef12/);
  assert.match(reason, /failure/);
  assert.match(reason, /https:\/\/github\.com\/runs\/abcdef123456/);
});

test('decide: a timeout says to redeploy once supabase-deploy is green', () => {
  assert.match(decide(plan(['a'], ['a']), null, LIMITS.limitMs, LIMITS).reason, /Redeploy in Vercel/);
});

test('DEPLOY_PATHS equals the on.push.paths of supabase-deploy.yml', () => {
  const workflow = yaml.load(readFileSync(join(REPO_DIR, '.github/workflows/supabase-deploy.yml'), 'utf8'));
  assert.deepEqual(DEPLOY_PATHS, workflow.on.push.paths);
  for (const p of DEPLOY_PATHS) assert.ok(supportedPattern(p), `touchesDeploy cannot match ${p}; teach it the pattern`);
  assert.ok(!supportedPattern('scripts/*.sh') && !supportedPattern('supabase/**/x.sql'));
});

test('SQL tests and Edge Function tests do not hold the site or deploy production', () => {
  for (const file of ['tests/rls.test.sql', 'checks/schema_check.ts', 'functions/foo_test.ts', 'functions/foo/a_test.ts']) {
    assert.equal(touchesDeploy('supabase/' + file), false);
  }
  for (const file of ['functions/foo/index.ts', 'functions/deno.lock', 'migrations/20261201000000.sql']) {
    assert.equal(touchesDeploy('supabase/' + file), true);
  }
});

test('vercel.json runs the gate as its ignoreCommand', () => {
  const config = JSON.parse(readFileSync(join(SITE_DIR, 'vercel.json'), 'utf8'));
  assert.equal(config.ignoreCommand, 'node scripts/supabase-gate.mjs');
});

function tempRepo(dir = tempDir()) {
  const git = (args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  git(['init', '-q', '-b', 'main']);
  git(['config', 'user.email', 'test@example.com']);
  git(['config', 'user.name', 'test']);
  git(['config', 'uploadpack.allowReachableSHA1InWant', 'true']);
  const commit = (message, files) => {
    for (const file of files) {
      mkdirSync(dirname(join(dir, file)), { recursive: true });
      writeFileSync(join(dir, file), message);
    }
    git(['add', '-A']);
    git(['commit', '-q', '-m', message]);
    return git(['rev-parse', 'HEAD']).trim();
  };
  return { dir, git, commit };
}

test('planFromGit: range, triggering commits, [skip ci] and an unknown previous SHA', () => {
  const { git, commit } = tempRepo();
  const root = commit('root', ['README.md']);
  const site = commit('site only', ['site/index.md']);
  const mixed = commit('mixed', ['site/guide.md', 'supabase/functions/api/index.ts']);
  const smoke = commit('smoke script', ['scripts/smoke-remote.sh', 'scripts/other.sh']);
  const lookalike = commit('lookalike paths', ['supabase-notes.md', 'site/supabase/x.md']);

  assert.deepEqual(planFromGit(git, lookalike, root), plan([site, mixed, smoke, lookalike], [mixed, smoke]));
  assert.deepEqual(planFromGit(git, mixed, site), plan([mixed], [mixed]));

  const skipped = commit('migration [skip ci]', ['supabase/migrations/1.sql', 'site/guide.md']);
  assert.deepEqual(planFromGit(git, skipped, lookalike), plan([skipped], [skipped], [skipped]));
  const trailer = commit('migration\n\nskip-checks: true', ['supabase/migrations/2.sql', 'site/guide.md']);
  assert.equal(planFromGit(git, trailer, skipped).headTriggers, false);

  for (const previous of [undefined, '']) {
    assert.deepEqual(planFromGit(git, lookalike, previous).range, [lookalike], `previous ${previous}`);
  }
  const missing = '0123456789abcdef0123456789abcdef01234567';
  for (const previous of [missing, skipped]) {
    assert.throws(() => planFromGit(git, lookalike, previous), /not an ancestor/, `previous ${previous} fails closed`);
  }
});

test('planFromGit: a live site older than the shallow clone deepens it and keeps the failed commit in range', () => {
  const origin = tempRepo();
  const live = origin.commit('live site', ['site/index.md']);
  const failed = origin.commit('mixed, its supabase-deploy failed', ['site/policy.md', 'supabase/functions/api/index.ts']);
  for (let i = 0; i < 12; i += 1) origin.commit(`site only ${i}`, [`site/page${i}.md`]);
  const head = origin.git(['rev-parse', 'HEAD']).trim();
  const dir = tempDir();
  execFileSync('git', ['clone', '-q', '--depth', '10', `file://${origin.dir}`, dir]);
  const git = (args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  assert.throws(() => git(['cat-file', '-e', `${live}^{commit}`]), 'the live commit is outside the clone');

  const plan = planFromGit(git, head, live, `file://${origin.dir}`);
  assert.equal(plan.range.length, 13);
  assert.deepEqual(plan.triggering, [failed]);
  assert.equal(decide(plan, [{ sha: failed, status: 'completed', conclusion: 'failure', url: 'u' }], 0, LIMITS).action, 'fail');

  const unreachable = '0123456789abcdef0123456789abcdef01234567';
  assert.throws(() => planFromGit(git, head, unreachable, `file://${origin.dir}`), /Redeploy with the Ignore Build Step off/);
});

function harness({ files = ['site/index.md', 'supabase/functions/x.ts'], previous, ...options } = {}) {
  const { dir, git, commit } = tempRepo();
  const base = commit('base', ['site/index.md']);
  const head = commit('change', files);
  return pollGate({ ...options, head, previous: previous ?? base, git: (args) => git(['-C', join(dir, 'site'), ...args]) });
}

function pollGate({ git, head, previous, ref = 'main', responses = [], rateLimitReset = 0 }) {
  const lines = [];
  const urls = [];
  let clock = 0;
  let sleeps = 0;
  const slept = [];
  const fetch = (url) => {
    urls.push(url);
    const next = responses.length > 1 ? responses.shift() : responses[0];
    if (typeof next === 'number') {
      return Promise.resolve(new Response('{}', { status: next, headers: { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(rateLimitReset) } }));
    }
    const runs = next.map(([status, conclusion, sha = head]) => ({ head_sha: sha, status, conclusion, html_url: `https://github.com/r/${sha}` }));
    return Promise.resolve(Response.json({ workflow_runs: runs }));
  };
  const env = { VERCEL_GIT_COMMIT_REF: ref, VERCEL_GIT_COMMIT_SHA: head, VERCEL_GIT_PREVIOUS_SHA: previous };
  const result = main({
    env,
    git,
    fetch,
    now: () => clock,
    sleep: (ms) => {
      sleeps += 1;
      slept.push(ms);
      clock += ms;
      return Promise.resolve();
    },
    log: (line) => lines.push(line),
  });
  return { result, lines, urls, slept, sleeps: () => sleeps };
}

test('main: a branch other than main skips without asking GitHub', async () => {
  const h = harness({ ref: 'job/x' });
  assert.equal(await h.result, 0);
  assert.equal(h.urls.length, 0);
});

test('main: unrelated and backend-only changes skip without asking GitHub', async () => {
  const h = harness({ files: [
    'site-notes.md', 'releases/releases.json.bak', 'app/lib/main.dart', 'supabase/functions/x.ts',
    'releases/flags.json.bak', 'docs/store/README.md', 'docs/api/notes.yaml',
    'releases/changelog/pending.json', 'releases/changelog/rewords.json', 'releases/changelog/1.2.3.override.md',
  ] });
  assert.equal(await h.result, 0);
  assert.equal(h.urls.length, 0);
});

test('main: no previous deployment builds even for unrelated changes', async () => {
  const h = harness({ files: ['README.md'], previous: '' });
  assert.equal(await h.result, 1);
  assert.equal(h.urls.length, 0);
});

for (const file of [
  'site/index.md', 'releases/releases.json', 'app/pubspec.yaml', 'app/web/posthog/array.js', 'releases/flags.json',
  'releases/changelog/1.2.3.json', 'docs/store/BRAND_LIVE.md', 'docs/api/openapi.yaml',
]) {
  test(`main: ${file} alone builds without asking GitHub`, async () => {
    const h = harness({ files: [file] });
    assert.equal(await h.result, 1);
    assert.equal(h.urls.length, 0);
  });
}

test('planFromGit: a later flag change waits on a skipped backend push even with an unrelated HEAD', () => {
  const { git, commit } = tempRepo();
  const live = commit('live', ['site/index.md']);
  const backend = commit('backend', ['supabase/functions/x.ts']);
  assert.equal(planFromGit(git, backend, live), null);
  const flags = commit('flags', ['releases/flags.json']);
  const head = commit('docs', ['README.md']);
  assert.deepEqual(planFromGit(git, head, live), plan([backend, flags, head], [backend]));
});

test('a flags change after two backend-only pushes waits for B regardless of how A ended', () => {
  const { git, commit } = tempRepo();
  const live = commit('live', ['site/index.md']);
  const a = commit('backend A', ['supabase/functions/x.ts']);
  const b = commit('backend B', ['supabase/functions/x.ts']);
  assert.equal(planFromGit(git, a, live), null);
  assert.equal(planFromGit(git, b, live), null);
  const flags = commit('flags', ['releases/flags.json']);
  const p = planFromGit(git, flags, live);
  assert.deepEqual(p.triggering, [a, b]);
  for (const conclusion of ['success', 'failure', 'cancelled']) {
    const older = run(a, 'completed', conclusion);
    assert.equal(decide(p, [older], 0, LIMITS).action, 'wait');
    assert.equal(decide(p, [older], LIMITS.graceMs, LIMITS).action, 'wait');
    assert.equal(decide(p, [older], LIMITS.limitMs - 1, LIMITS).action, 'wait');
    assert.equal(decide(p, [older], LIMITS.limitMs, LIMITS).action, 'fail');
    assert.equal(decide(p, [run(b, 'in_progress'), older], LIMITS.graceMs, LIMITS).action, 'wait');
    assert.equal(decide(p, [run(b, 'completed', 'failure'), older], LIMITS.graceMs, LIMITS).action, 'fail');
    assert.equal(decide(p, [run(b, 'completed', 'success'), older], LIMITS.graceMs, LIMITS).action, 'build');
  }
});

test('a later site change allows grace for explicitly skipped backend commits after a success', () => {
  const { git, commit } = tempRepo();
  const live = commit('live', ['site/index.md']);
  const a = commit('backend A', ['supabase/functions/x.ts']);
  const b = commit('backend B [skip ci]', ['supabase/functions/x.ts']);
  const c = commit('backend C\n\nskip-checks: true', ['supabase/functions/x.ts']);
  const site = commit('site change', ['site/index.md']);
  const p = planFromGit(git, site, live);
  assert.deepEqual(p.skipped, [b, c]);
  const greenA = run(a, 'completed', 'success');
  assert.equal(decide(p, [greenA], LIMITS.graceMs - 1, LIMITS).action, 'wait');
  assert.equal(decide(p, [greenA], LIMITS.graceMs, LIMITS).action, 'build');
});

const recent = Array.from({ length: 50 }, (_, i) => ['completed', 'success', `other-${i}`]);
const pages = (h) => h.urls.map((url) => Number(new URL(url).searchParams.get('page')));

test('main: a full page of successes cannot hide a failed deploy on a backend or site-only push tip', async () => {
  const { git, commit } = tempRepo();
  const previous = commit('live', ['site/index.md']);
  const backend = commit('backend', ['supabase/functions/x.ts']);
  const site = commit('site-only tip', ['site/index.md']);
  const head = commit('flags', ['releases/flags.json']);
  for (const tip of [backend, site]) {
    const second = [['completed', 'failure', tip], ...recent.slice(1)];
    const h = pollGate({ git, previous, head, responses: [recent, second] });
    assert.equal(await h.result, 2);
    assert.deepEqual(pages(h), [1, 2]);
    assert.equal(h.sleeps(), 0);
    assert.match(h.lines.at(-1), /ended failure/);
  }
});

test('main: a run before the live site ends pagination while a newer backend push awaits its run', async () => {
  const { git, commit } = tempRepo();
  const old = commit('old deploy', ['supabase/functions/x.ts']);
  const previous = commit('live', ['site/index.md']);
  const a = commit('backend A', ['supabase/functions/x.ts']);
  const b = commit('backend B', ['supabase/functions/x.ts']);
  const head = commit('site', ['site/index.md']);
  const first = [['completed', 'failure', a], ['completed', 'success', old], ...recent.slice(2)];
  const h = pollGate({ git, previous, head, responses: [first, [['completed', 'success', b], ...first.slice(0, -1)]] });
  assert.equal(await h.result, 1);
  assert.deepEqual(pages(h), [1, 1]);
  assert.equal(h.sleeps(), 1);
});

test('main: a missing run checks older pages once and keeps polling for new pushes', async () => {
  const h = harness({ responses: [recent, [], recent, [['completed', 'success']]] });
  assert.equal(await h.result, 1);
  assert.deepEqual(pages(h), [1, 2, 1, 1]);
  assert.equal(h.sleeps(), 2);
});

test('main: truncated history fails closed at the GitHub search limit', async () => {
  const h = harness({ responses: [recent] });
  assert.equal(await h.result, 2);
  assert.match(h.lines.at(-1), /history truncated/);
  assert.equal(h.urls.length, 20);
  assert.equal(h.sleeps(), 0);
});

test('main: pending then success builds after sleeping, asking only for push runs on main', async () => {
  const h = harness({ responses: [[], [['queued', null]], [['in_progress', null]], [['in_progress', null]], [['completed', 'success']]] });
  assert.equal(await h.result, 1);
  assert.equal(h.sleeps(), 4);
  const url = new URL(h.urls[0]);
  assert.equal(url.pathname, '/repos/trost-systems/snacklist/actions/workflows/supabase-deploy.yml/runs');
  assert.equal(url.searchParams.get('event'), 'push');
  assert.equal(url.searchParams.get('branch'), 'main');
  assert.equal(h.lines.filter((l) => l.includes('in_progress')).length, 1, `one line per state change: ${h.lines.join('\n')}`);
});

test('main: a failed run exits 2', async () => {
  const h = harness({ responses: [[['completed', 'failure']]] });
  assert.equal(await h.result, 2);
});

test('main: a run that never finishes times out with exit 2', async () => {
  const h = harness({ responses: [[['in_progress', null]]] });
  assert.equal(await h.result, 2);
  assert.match(h.lines.at(-1), /timed out/);
});

test('main: GitHub errors wait and log the rate limit', async () => {
  const h = harness({ responses: [403, [['completed', 'success']]] });
  assert.equal(await h.result, 1);
  assert.match(h.lines.join('\n'), /403.*remaining 0/);
});

test('main: a spent rate limit sleeps until its reset, never past the limit', async () => {
  const h = harness({ responses: [403, [['completed', 'success']]], rateLimitReset: 600 });
  assert.equal(await h.result, 1);
  assert.deepEqual(h.slept, [600_000]);
  const late = harness({ responses: [403], rateLimitReset: 3600 });
  assert.equal(await late.result, 2);
  assert.deepEqual(late.slept, [25 * 60_000]);
});

test('main: a live site commit git cannot find fails closed', async () => {
  const h = harness({ responses: [[['completed', 'success']]], previous: 'not-a-sha' });
  assert.equal(await h.result, 2);
  assert.match(h.lines.join('\n'), /not an ancestor/);
});

test('main: an unexpected error fails closed', async () => {
  const git = () => {
    throw new Error('no git');
  };
  const offline = () => Promise.reject(new Error('no network'));
  const code = await main({ env: { VERCEL_GIT_COMMIT_REF: 'main' }, git, fetch: offline, now: () => 0, sleep: () => Promise.resolve(), log: () => {} });
  assert.equal(code, 2);
});
