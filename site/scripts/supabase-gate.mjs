// Vercel's ignoreCommand for the site: a production build on main waits until the push-triggered
// supabase-deploy run covering the new site has succeeded, so the site never announces functions
// that are not live yet. Runs in site/ before `npm ci`: Node builtins and git only.
// Exit codes are Vercel's: 1 builds, 0 skips, anything else is an ERROR (the live site stays).
import process from 'node:process';
import { execFileSync } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

// Mirrors on.push.paths of .github/workflows/supabase-deploy.yml (a test keeps them equal).
export const DEPLOY_PATHS = ['supabase/**', '!supabase/tests/**', '!supabase/checks/**', '!supabase/functions/**/*_test.ts', 'scripts/smoke-remote.sh', 'scripts/mcp-smoke.sh', 'scripts/release/edge-inventory.mjs', '.github/workflows/supabase-deploy.yml'];

const SKIP_MARKERS = ['[skip ci]', '[ci skip]', '[no ci]', '[skip actions]', '[actions skip]'];
const SKIP_TRAILER = /^skip-checks: *true$/m;
// Vercel clones 10 commits deep. A live site further back gets the history fetched in these steps.
const DEEPEN_STEPS = [40, 160, 640];
const POLL_MS = 30_000;
const GRACE_MS = 90_000;
const LIMIT_MS = 25 * 60_000;
const FETCH_TIMEOUT_MS = 15_000;
const EXIT = { skip: 0, build: 1, fail: 2 };

// Match the ordered includes/excludes used by the backend workflow.
const testFiles = 'supabase/functions/**/*_test.ts';
export function supportedPattern(pattern) {
  const p = pattern.startsWith('!') ? pattern.slice(1) : pattern;
  return p === testFiles || !/[*?[\]{}!]/.test(p.endsWith('/**') ? p.slice(0, -3) : p);
}

export function touchesDeploy(file) {
  let include = false;
  for (const pattern of DEPLOY_PATHS) {
    const negative = pattern.startsWith('!');
    const p = negative ? pattern.slice(1) : pattern;
    const matches = p === testFiles ? /^supabase\/functions\/.*_test\.ts$/.test(file)
      : p.endsWith('/**') ? file.startsWith(p.slice(0, -2)) : file === p;
    if (matches) include = !negative;
  }
  return include;
}

// git(args) returns stdout and throws on a non-zero exit. remote is the repository's fetch URL.
// Without the live site's commit the range would shrink to HEAD and skip an earlier commit whose
// supabase-deploy failed, so a commit that stays unknown after deepening fails closed.
export function planFromGit(git, head, previous, remote) {
  const succeeds = (args) => {
    try {
      git(args);
      return true;
    } catch {
      return false;
    }
  };
  const present = () => succeeds(['cat-file', '-e', `${previous}^{commit}`]);
  let range = [head];
  if (previous) {
    for (const depth of DEEPEN_STEPS) {
      if (present() || git(['rev-parse', '--is-shallow-repository']).trim() !== 'true') break;
      git(['fetch', '--quiet', '--no-tags', `--deepen=${depth}`, remote, head]);
    }
    if (!present() || !succeeds(['merge-base', '--is-ancestor', previous, head])) {
      throw new Error(
        `the live site's commit ${short(previous)} is not an ancestor of ${short(head)} within ${DEEPEN_STEPS.reduce((a, b) => a + b, 10)} commits; check supabase-deploy for the commits in between, then Redeploy with the Ignore Build Step off`,
      );
    }
    range = git(['rev-list', '--reverse', `${previous}..${head}`]).split('\n').filter(Boolean);
  }
  if (range.at(-1) !== head) range.push(head);
  const triggering = range.filter((sha) =>
    git(['diff-tree', '--no-commit-id', '--name-only', '-r', '--root', '--diff-merges=first-parent', sha])
      .split('\n')
      .some((file) => file && touchesDeploy(file)),
  );
  const message = git(['log', '-1', '--format=%B', head]).toLowerCase();
  const headTriggers = triggering.includes(head) && !SKIP_MARKERS.some((m) => message.includes(m)) && !SKIP_TRAILER.test(message);
  return { head, range, triggering, headTriggers };
}

export function decide(plan, runs, elapsedMs, { graceMs, limitMs }) {
  if (plan.triggering.length === 0) return { action: 'build', reason: 'no supabase-deploy for the commits since the live site' };
  if (elapsedMs >= limitMs) {
    return { action: 'fail', reason: `timed out after ${Math.round(elapsedMs / 60_000)} min; Redeploy in Vercel once supabase-deploy is green` };
  }
  if (runs === null) return { action: 'wait', reason: 'GitHub API unavailable' };
  let newest;
  for (const run of runs) {
    const index = plan.range.indexOf(run.sha);
    if (index >= 0 && (newest === undefined || index > plan.range.indexOf(newest.sha))) newest = run;
  }
  if (plan.headTriggers && newest?.sha !== plan.head) return { action: 'wait', reason: `supabase-deploy for ${short(plan.head)} not created yet` };
  if (newest) {
    const what = `supabase-deploy for ${short(newest.sha)} ${newest.url}`;
    if (newest.status !== 'completed') return { action: 'wait', reason: `${what} is ${newest.status}` };
    if (newest.conclusion === 'success') return { action: 'build', reason: `${what} succeeded` };
    return { action: 'fail', reason: `${what} ended ${newest.conclusion}; Redeploy in Vercel once supabase-deploy is green` };
  }
  if (elapsedMs < graceMs) return { action: 'wait', reason: `no supabase-deploy run yet for ${plan.triggering.map(short).join(', ')}` };
  return { action: 'build', reason: `no supabase-deploy run started for ${plan.triggering.map(short).join(', ')} (skipped or not pushed alone)` };
}

const short = (sha) => sha.slice(0, 8);

// Resolves to { runs, waitMs }: runs is null when GitHub gave no list, waitMs how long GitHub asks us to
// back off (a rate limit's reset or Retry-After), else 0.
const repoPath = (env) => `${env.VERCEL_GIT_REPO_OWNER || 'trost-systems'}/${env.VERCEL_GIT_REPO_SLUG || 'snacklist'}`;

async function fetchRuns(fetch, env, log, now) {
  const url = `https://api.github.com/repos/${repoPath(env)}/actions/workflows/supabase-deploy.yml/runs?event=push&branch=main&per_page=50`;
  const headers = { accept: 'application/vnd.github+json', 'user-agent': 'snacklist-site-supabase-gate' };
  if (env.GITHUB_ACTIONS_READ_TOKEN) headers.authorization = `Bearer ${env.GITHUB_ACTIONS_READ_TOKEN}`;
  try {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    if (res.status !== 200) {
      const remaining = res.headers.get('x-ratelimit-remaining');
      const reset = Number(res.headers.get('x-ratelimit-reset'));
      const retryAfter = Number(res.headers.get('retry-after'));
      log(`supabase-gate: GitHub answered ${res.status} (rate limit remaining ${remaining}, reset ${res.headers.get('x-ratelimit-reset')})`);
      let waitMs = 0;
      if (retryAfter > 0) waitMs = retryAfter * 1000;
      else if (remaining === '0' && reset > 0) waitMs = reset * 1000 - now();
      return { runs: null, waitMs: Math.max(0, waitMs) };
    }
    const body = await res.json();
    return { runs: body.workflow_runs.map((r) => ({ sha: r.head_sha, status: r.status, conclusion: r.conclusion, url: r.html_url })), waitMs: 0 };
  } catch (error) {
    log(`supabase-gate: GitHub request failed: ${error.message}`);
    return { runs: null, waitMs: 0 };
  }
}

export async function main({ env, git, fetch, now, sleep, log }) {
  try {
    const ref = env.VERCEL_GIT_COMMIT_REF ?? '';
    if (ref === '') return EXIT.build;
    if (ref !== 'main') {
      log(`supabase-gate: skipping ${ref}, the site deploys from main only`);
      return EXIT.skip;
    }
    const head = env.VERCEL_GIT_COMMIT_SHA || git(['rev-parse', 'HEAD']).trim();
    const plan = planFromGit(git, head, env.VERCEL_GIT_PREVIOUS_SHA, `https://github.com/${repoPath(env)}.git`);
    const start = now();
    let lastReason;
    for (;;) {
      const { runs, waitMs } = plan.triggering.length === 0 ? { runs: [], waitMs: 0 } : await fetchRuns(fetch, env, log, now);
      const elapsed = now() - start;
      const verdict = decide(plan, runs, elapsed, { graceMs: GRACE_MS, limitMs: LIMIT_MS });
      if (verdict.reason !== lastReason) log(`supabase-gate: ${verdict.action}: ${verdict.reason}`);
      lastReason = verdict.reason;
      if (verdict.action !== 'wait') return EXIT[verdict.action];
      await sleep(Math.min(Math.max(POLL_MS, waitMs), LIMIT_MS - elapsed));
    }
  } catch (error) {
    log(`supabase-gate: failing closed: ${error.stack ?? error}`);
    return EXIT.fail;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = await main({
    env: process.env,
    git: (args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }),
    fetch: globalThis.fetch,
    now: Date.now,
    sleep: delay,
    log: (line) => console.log(line),
  });
}
