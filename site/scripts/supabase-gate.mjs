// Vercel's ignoreCommand for the site: when site inputs change on main, wait until a push-triggered
// supabase-deploy covers the backend changes since the live site, so the site never announces functions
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
const RUNS_PER_PAGE = 50;
const MAX_RUN_PAGES = 1000 / RUNS_PER_PAGE; // GitHub caps filtered workflow searches at 1,000 runs.
const EXIT = { skip: 0, build: 1, fail: 2 };
// Paths start at the repository root even when Vercel runs the command in site/.
const SITE_PATHS = [
  ':(top)site',
  ':(top)releases/releases.json',
  ':(top)app/pubspec.yaml',
  ':(top)app/web/posthog',
  ':(top)releases/flags.json',
  ':(top)docs/store/BRAND_LIVE.md',
  ':(top)docs/api/openapi.yaml',
  // Production validates drafts even though it hides them. Match draftFileNames in releases.mjs.
  ':(top,glob)releases/changelog/*.json',
  ':(top,exclude)releases/changelog/pending.json',
  ':(top,exclude)releases/changelog/rewords.json',
];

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
    // Compare the two trees before walking the full range for backend changes.
    if (!git(['diff', '--name-only', previous, head, '--', ...SITE_PATHS])) return null;
    range = git(['rev-list', '--reverse', `${previous}..${head}`]).split('\n').filter(Boolean);
  }
  if (range.at(-1) !== head) range.push(head);
  const triggering = range.filter((sha) =>
    git(['diff-tree', '--no-commit-id', '--name-only', '-r', '--root', '--diff-merges=first-parent', sha])
      .split('\n')
      .some((file) => file && touchesDeploy(file)),
  );
  const skipped = triggering.filter((sha) => {
    const message = git(['log', '-1', '--format=%B', sha]).toLowerCase();
    return SKIP_MARKERS.some((m) => message.includes(m)) || SKIP_TRAILER.test(message);
  });
  const headTriggers = triggering.includes(head) && !skipped.includes(head);
  return { head, range, triggering, skipped, headTriggers };
}

// Each deploy ships the whole functions tree. Walk backwards in commit order, including a
// multi-commit push's site-only tip. Only triggers newer than the latest run remain uncovered.
function coverage(plan, runs) {
  const triggering = new Set(plan.triggering);
  const missing = [];
  const first = plan.range.indexOf(plan.triggering[0]);
  for (let i = plan.range.length - 1; i >= first; i--) {
    const sha = plan.range[i];
    const run = runs.find((r) => r.sha === sha); // Newest attempt for this SHA comes first.
    if (run) return { run, missing };
    if (triggering.has(sha)) missing.push(sha);
  }
  return { run: null, missing };
}

export function decide(plan, runs, elapsedMs, { graceMs, limitMs }) {
  if (plan.triggering.length === 0) return { action: 'build', reason: 'no supabase-deploy for the commits since the live site' };
  if (elapsedMs >= limitMs) {
    return { action: 'fail', reason: `timed out after ${Math.round(elapsedMs / 60_000)} min; Redeploy in Vercel once supabase-deploy is green` };
  }
  if (runs === null) return { action: 'wait', reason: 'GitHub API unavailable' };
  const { run, missing } = coverage(plan, runs);
  // A later backend push needs its own deploy regardless of how the older run ended.
  const required = missing.find((sha) => sha === plan.head ? plan.headTriggers : run && !plan.skipped?.includes(sha));
  if (required) return { action: 'wait', reason: `supabase-deploy for ${short(required)} not created yet` };
  if (run) {
    const what = `supabase-deploy for ${short(run.sha)} ${run.url}`;
    if (run.status !== 'completed') return { action: 'wait', reason: `${what} is ${run.status}` };
    if (run.conclusion !== 'success') {
      return { action: 'fail', reason: `${what} ended ${run.conclusion}; Redeploy in Vercel once supabase-deploy is green` };
    }
    if (missing.length === 0) return { action: 'build', reason: `${what} succeeded` };
  }
  if (elapsedMs < graceMs) return { action: 'wait', reason: `no supabase-deploy run yet for ${missing.map(short).join(', ')}` };
  return { action: 'build', reason: `no supabase-deploy run started for ${missing.map(short).join(', ')} (skipped or not pushed alone)` };
}

const short = (sha) => sha.slice(0, 8);

// Resolves to { runs, waitMs }: runs is null when GitHub gave no list, waitMs how long GitHub asks us to
// back off (a rate limit's reset or Retry-After), else 0.
const repoPath = (env) => `${env.VERCEL_GIT_REPO_OWNER || 'trost-systems'}/${env.VERCEL_GIT_REPO_SLUG || 'snacklist'}`;

async function fetchRuns(fetch, env, log, now, page) {
  const url = `https://api.github.com/repos/${repoPath(env)}/actions/workflows/supabase-deploy.yml/runs?event=push&branch=main&per_page=${RUNS_PER_PAGE}&page=${page}`;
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

async function pollRuns(plan, read, now, start, searched) {
  const runs = [];
  if (plan.triggering.length === 0) return { runs, waitMs: 0 };
  for (let page = 1; page <= MAX_RUN_PAGES; page++) {
    const result = await read(page);
    if (result.runs === null || now() - start >= LIMIT_MS) return result;
    runs.push(...result.runs);
    // Any commit since the latest trigger can be the covering push's tip.
    const { run, missing } = coverage(plan, runs);
    if (!missing.length || result.runs.length < RUNS_PER_PAGE || result.runs.some(({ sha }) => searched.has(sha))) {
      // Refresh the matching run on the next poll, but don't rescan older pages.
      const boundary = run ?? runs[0];
      if (boundary) searched.add(boundary.sha);
      return { runs, waitMs: 0 };
    }
  }
  throw new Error('GitHub run history truncated before reaching the site deployment range');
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
    const previous = env.VERCEL_GIT_PREVIOUS_SHA;
    const plan = planFromGit(git, head, previous, `https://github.com/${repoPath(env)}.git`);
    if (plan === null) {
      log('supabase-gate: skipping, site inputs unchanged since the last successful deployment');
      return EXIT.skip;
    }
    const start = now();
    const read = (page) => fetchRuns(fetch, env, log, now, page);
    // The live site may have no deploy run. A push at or before it also ends the search.
    const searched = new Set(previous && plan.triggering.length
      ? git(['rev-list', '--max-count=50', previous]).trim().split('\n') : []);
    let lastReason;
    for (;;) {
      const { runs, waitMs } = await pollRuns(plan, read, now, start, searched);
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
