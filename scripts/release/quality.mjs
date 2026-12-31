// Read-only release preflight. Unknown or stale provider data must fail closed.
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { stripVTControlCharacters } from 'node:util';
import process from 'node:process';
import { requireReceipt } from './edge-inventory.mjs';

const required = (condition, reason) => { if (!condition) throw new Error(reason); };
const categories = ['actions', 'javascript-typescript', 'python', 'ruby'];

// An analysis can finish on a newer main while the pinned checkout waits
// for environment review. Never ignore it or fetch and run different code.
export function evidenceChanges(sha, git = execFileSync) {
  try { git('git', ['merge-base', '--is-ancestor', sha, 'HEAD']); }
  catch {
    throw new Error('Release evidence is outside this checkout. Start a fresh Production check on current main.');
  }
  const paths = git('git', ['diff', '--name-only', '--no-renames', '-z', sha, 'HEAD'], { encoding: 'utf8' });
  return paths.split('\0').filter(Boolean);
}

const code = {
  actions: /^\.github\/(?:workflows|actions)\/.*\.ya?ml$/,
  'javascript-typescript': /\.[cm]?[jt]sx?$/i,
  python: /\.pyi?$/i,
  ruby: /(?:\.rb|\/(?:Gemfile|Fastfile)|\.gemspec)$/i,
};
function pendingCodeQL(analyses, now, changes) {
  let pending;
  for (const language of categories) {
    const latest = analyses.find(a => a.tool.name === 'CodeQL' && a.category === '/language:' + language);
    required(latest && !latest.error && /^[a-f0-9]{40}$/.test(latest.commit_sha) &&
      Date.parse(latest.created_at) > now - 8 * 86400000,
      'Missing, stale or failed CodeQL analysis for ' + language);
    if (changes(latest.commit_sha).some(path => code[language].test(path))) pending ||= language;
  }
  return pending;
}

// Main CI can finish before all the CodeQL categories do. Wait only for
// changed files since a valid ancestor analysis. A failed scan, bad response
// or newer checkout still stops this attempt immediately.
export async function awaitCodeQL(changes, read = github, sleep = delay, clock = Date.now) {
  const waits = [10000, 20000, 30000, 30000];
  for (let attempt = 0; ; attempt++) {
    const analyses = await read('code-scanning/analyses?ref=refs/heads/main&per_page=100');
    const pending = pendingCodeQL(analyses, clock(), changes);
    if (!pending) return analyses;
    const ms = waits[attempt];
    required(ms, 'Timed out waiting for CodeQL coverage for ' + pending);
    console.log('Waiting ' + ms / 1000 + 's for CodeQL coverage for ' + pending);
    await sleep(ms);
  }
}

// Flutter web shares the app lock. The static MCP proxy only has Vercel rewrites.
const shippedManifests = new Set([
  'app/pubspec.lock', 'app/pubspec.yaml', 'app/android/app/build.gradle.kts',
  'app/ios/Runner.xcworkspace/xcshareddata/swiftpm/Package.resolved',
  'app/ios/Runner.xcodeproj/project.xcworkspace/xcshareddata/swiftpm/Package.resolved',
  'supabase/functions/deno.json', 'supabase/functions/deno.lock',
  'app/web/manifest.json', 'vercel.json', 'site/package.json', 'site/package-lock.json',
  'site/vercel.json', 'mcp-proxy/vercel.json',
]);
// A trailing slash covers a directory.
const toolingManifests = [
  'marketing/', 'site/checks/', 'app/Gemfile', 'app/Gemfile.lock', 'app/widgetbook/',
  'e2e/', 'scripts/', 'tool/', 'docs/design/', '.cursor/skills/', 'supabase/checks/',
];
// emails/, analytics/ and supabase/classifier/ stay blocking (Legal, Dec 31: they shape mail, events or list data).

function blocksRelease(scanner, path) {
  if (typeof path !== 'string') return true;
  const manifest = path.replace(/^\.?\//, '');
  if (manifest.split('/').some(part => !part || part === '.' || part === '..') || /[\\\r\n]/.test(manifest)) return true;
  const matches = entry => entry.endsWith('/') ? manifest.startsWith(entry) : manifest === entry;
  // Missing and unfamiliar manifests stay blocking until explicitly classified.
  if (shippedManifests.has(manifest) || !toolingManifests.some(matches)) return true;
  console.warn('::warning::' + scanner + ' alert in non-shipping manifest ' + manifest);
  return false;
}

export function securityGate({ analyses, alerts, dependabot, issues, nightly, deploy, backend },
  now, changes = () => [], git = execFileSync) {
  const pending = pendingCodeQL(analyses, now, changes);
  required(!pending, 'Missing, stale or failed CodeQL analysis for ' + pending);
  required(alerts.every(x => !['critical', 'high'].includes(x.rule.security_severity_level)),
    'Resolve high or critical CodeQL findings before publishing');
  required(Array.isArray(dependabot), 'Dependabot inventory unavailable');
  const blocking = dependabot.filter(alert =>
    !['low', 'medium', 'moderate'].includes(alert?.security_advisory?.severity) &&
    blocksRelease('Dependabot', alert?.dependency?.manifest_path));
  required(!blocking.length, 'Resolve high, critical or unscored Dependabot alerts before publishing');
  required(issues.every(issue => !issue.labels.some(label =>
    /^(?:severity[: -]*(?:critical|high)|release:blocker|p[01])$/i.test(label.name))),
  'An open high-priority issue blocks release');
  if (!(nightly?.conclusion === 'success' && nightly.workflow_id === 393139098 &&
      Date.parse(nightly.created_at) > now - 36 * 3600000)) {
    throw new Error('No recent successful full native and E2E run');
  }
  required(deploy?.workflow_id === 393205042 && deploy.event === 'push' && deploy.head_branch === 'main' &&
    deploy.status === 'completed' && deploy.conclusion === 'success' &&
    [backend, deploy.head_sha].every(sha => typeof sha === 'string' && /^[a-f0-9]{40}$/.test(sha)),
  'The backend deployment and its smoke tests have not succeeded');
  // A push can supersede the backend commit before Actions starts its run.
  if (deploy.head_sha !== backend) {
    try {
      git('git', ['merge-base', '--is-ancestor', backend, deploy.head_sha]);
      git('git', ['merge-base', '--is-ancestor', deploy.head_sha, 'HEAD']);
      git('git', ['diff', '--quiet', backend, deploy.head_sha, '--', ...deployPathspecs]);
    } catch {
      throw new Error('Cannot verify that the latest successful deployment covers the current backend');
    }
  }
}

export function denoGate(path, { status, stdout, stderr }) {
  if (status === 0) return;
  // Deno 2.9 exits 1 for registry errors too. Only accept a complete --level high report.
  const summary = /(?:^|\n)Found [1-9]\d* vulnerabilities\nSeverity: \d+ low, \d+ moderate, (\d+) high, (\d+) critical$/;
  const counts = summary.exec(stripVTControlCharacters(stdout).trimEnd());
  required(status === 1 && !stderr && counts && Number(counts[1]) + Number(counts[2]) > 0,
    'Deno audit failed for ' + path);
  required(!blocksRelease('Deno audit', path), 'High or critical Deno vulnerability in ' + path);
}

export function dependencyGate(report, expected = []) {
  const sources = report?.results;
  required(Array.isArray(sources) && sources.some(r => r.source.path.endsWith('Gemfile.lock')) &&
    sources.some(r => r.source.path.endsWith('package-lock.json')) &&
    sources.some(r => r.source.path.endsWith('pubspec.lock')), 'Missing dependency inventory');
  const present = new Set(sources.filter(r => r.packages?.length).map(r => resolve(r.source.path)));
  required(expected.every(path => present.has(resolve(path))), 'A committed lockfile was not scanned');
  let packages = 0;
  let risks = 0;
  for (const source of sources) {
    let findings = 0;
    for (const pkg of source.packages) {
      packages++;
      if (pkg.vulnerabilities?.length && !pkg.groups?.length) findings++;
      for (const group of pkg.groups ?? []) {
        const severity = Number(group.max_severity);
        if (!group.max_severity || !Number.isFinite(severity) || severity >= 7) findings++;
      }
    }
    if (findings && blocksRelease('OSV', relative(process.cwd(), source.source.path))) risks += findings;
  }
  required(!risks, risks + ' high, critical or unscored dependency alerts');
  return packages;
}

// The Management API reports ERROR/WARN/INFO. Public Actions logs must
// never contain database object names, SQL or a provider response body.
export function advisorGate(report, area) {
  required(Array.isArray(report?.lints), 'Missing Supabase ' + area + ' advice');
  let warnings = 0;
  for (const lint of report.lints) {
    required(typeof lint?.name === 'string' && lint.name && lint.name !== 'advisor_check_unavailable' &&
      ['INFO', 'WARN', 'ERROR'].includes(lint.level), 'Incomplete Supabase ' + area + ' assessment');
    required(lint.level !== 'ERROR', 'Resolve Supabase ' + area + ' errors before publication');
    if (lint.level === 'WARN') warnings++;
  }
  return warnings;
}

export async function advisors(env, query = fetch) {
  const project = 'jdwqrallbpdbshrdhenk';
  required(env.SUPABASE_PROJECT_REF === project && env.SUPABASE_ACCESS_TOKEN, 'Check the protected Supabase settings');
  const warnings = await Promise.all(['security', 'performance'].map(async area => {
    const response = await query('https://api.supabase.com/v1/projects/' + project + '/advisors/' + area, {
      method: 'GET', redirect: 'error', signal: AbortSignal.timeout(30000),
      headers: { Authorization: 'Bearer ' + env.SUPABASE_ACCESS_TOKEN, Accept: 'application/json' },
    });
    required(response.ok, 'Supabase ' + area + ' advisors unavailable (' + response.status + ')');
    let report;
    try { report = await response.json(); } catch { throw new Error('Invalid Supabase ' + area + ' response'); }
    return advisorGate(report, area);
  }));
  return warnings;
}

async function githubResponse(path) {
  const response = await fetch('https://api.github.com/repos/trost-systems/snacklist/' + path, {
    redirect: 'error', signal: AbortSignal.timeout(20000), headers: {
      Authorization: 'Bearer ' + process.env.GH_TOKEN, Accept: 'application/vnd.github+json',
    },
  });
  required(response.ok, 'Quality evidence unavailable (' + response.status + ')');
  return response;
}
async function github(path) {
  return (await githubResponse(path)).json();
}

// GitHub rejects numbered pages on this endpoint. Use just the opaque
// cursor, keeping the request origin, repository and filters fixed.
export async function dependabotAlerts(request = githubResponse) {
  const alerts = [];
  const seen = new Set();
  let after = '';
  for (let page = 0; page < 50; page++) {
    const response = await request('dependabot/alerts?state=open&per_page=100' + after);
    const batch = await response.json();
    required(Array.isArray(batch), 'Dependabot inventory unavailable');
    alerts.push(...batch);
    const link = response.headers.get('link') || '';
    const next = link.split(',').find(part => part.includes('rel="next"'));
    if (!next) return alerts;
    const url = /<([^>]+)>/.exec(next)?.[1];
    const cursor = url && new URL(url).searchParams.get('after');
    required(cursor && cursor.length <= 2048 && !seen.has(cursor), 'Invalid Dependabot cursor');
    seen.add(cursor);
    after = '&after=' + encodeURIComponent(cursor);
  }
  throw new Error('Review the unusually large Dependabot backlog');
}
async function pages(path) {
  const rows = [];
  for (let page = 1; page <= 50; page++) {
    const batch = await github(path + '&per_page=100&page=' + page);
    rows.push(...batch);
    if (batch.length < 100) return rows;
  }
  throw new Error('Review the unusually large alert or issue backlog');
}

// Runtime inputs to the signed-in comparison. The push filter in the price
// workflow refreshes exactly this evidence when the protected branch moves.
export const priceInputs = Object.freeze([
  '.github/workflows/price-drift.yml', '.github/actions/deno/action.yml', '.dvmrc',
  'scripts/ci/deno-toolcache.sh', 'scripts/ci/download.sh', 'scripts/iap/deno.json',
  'scripts/iap/deno.lock', 'scripts/iap/price_drift.ts', 'scripts/iap/product.ts',
  'scripts/iap/apple_product.ts', 'scripts/iap/google_product.ts',
]);

// PAYWALL_RELEASE step 2.4 applies only when a public build enables
// purchases. A test skipped for missing credentials is not price evidence.
export async function launchPricing(requiredForBuild, now, changed, read = github) {
  if (requiredForBuild === 'false') return;
  required(requiredForBuild === 'true', 'Missing purchase launch status');
  const list = await read('actions/workflows/403382823/runs?branch=main&per_page=1');
  const run = list.workflow_runs?.[0];
  const age = now - Date.parse(run?.created_at);
  required(run?.workflow_id === 403382823 && run.path === '.github/workflows/price-drift.yml' &&
    run.repository?.id === 1429864759 && run.head_repository?.id === 1429864759 && run.head_branch === 'main' &&
    (run.event === 'schedule' || run.event === 'push' ||
      run.event === 'workflow_dispatch' && [17020705, 341616691].includes(run.actor?.id)) &&
    run.status === 'completed' && run.conclusion === 'success' && age >= 0 && age < 36 * 3600000 &&
    Number.isSafeInteger(run.id) && Number.isSafeInteger(run.run_attempt) && /^[a-f0-9]{40}$/.test(run.head_sha),
  'Enabling purchases requires a recent green Store price drift run on main');
  required(!changed(run.head_sha).some(path => priceInputs.includes(path)), 'Price policy changed. Run Store price drift on main again.');
  const result = await read('actions/runs/' + run.id + '/attempts/' + run.run_attempt + '/jobs?per_page=100');
  required(result.jobs?.some(j => j.name === 'drift' && j.head_sha === run.head_sha && j.conclusion === 'success' &&
    j.steps?.some(step => step.name === "Compare the stores' prices with product.ts" && step.conclusion === 'success')),
  'The signed-in price comparison did not pass on this attempt');
}

// Keep the receipt lookup aligned with the actual push trigger. Explicit
// glob pathspecs make **/ match zero or more directories in Git as well.
export const deployPaths = Object.freeze([
  'supabase/**', '!supabase/tests/**', '!supabase/checks/**', '!supabase/functions/**/*_test.ts',
  'scripts/smoke-remote.sh', 'scripts/mcp-smoke.sh', 'scripts/release/edge-inventory.mjs', '.github/workflows/supabase-deploy.yml',
]);
const deployPathspecs = deployPaths.map(path => path.startsWith('!') ? ':(exclude,glob)' + path.slice(1) : ':(glob)' + path);

async function preflight() {
  const backend = execFileSync('git', ['log', '-1', '--format=%H', 'HEAD', '--', ...deployPathspecs], { encoding: 'utf8' }).trim();
  const since = new Map();
  const changed = sha => {
    if (!since.has(sha)) since.set(sha, evidenceChanges(sha));
    return since.get(sha);
  };
  // Read open findings after the scans finish, including any new alerts.
  const analyses = await awaitCodeQL(changed);
  const [alerts, dependabot, issues, nightly, deployed] = await Promise.all([
    pages('code-scanning/alerts?state=open&ref=refs/heads/main'),
    dependabotAlerts(),
    pages('issues?state=open'), github('actions/workflows/393139098/runs?event=schedule&branch=main&status=completed&per_page=1'),
    github('actions/workflows/393205042/runs?branch=main&event=push&status=success&per_page=1'),
  ]);
  securityGate({ analyses, alerts, dependabot, issues, nightly: nightly.workflow_runs[0], backend,
    deploy: deployed.workflow_runs[0] }, Date.now(), changed);
  if (process.env.GITHUB_ACTIONS || process.env.LAUNCH_PRICES) {
    await launchPricing(process.env.LAUNCH_PRICES, Date.now(), changed);
  }
  const run = deployed.workflow_runs[0];
  required(Number.isSafeInteger(run.id) && Number.isSafeInteger(run.run_attempt), 'Missing deployment attempt');
  const receipt = await github('actions/runs/' + run.id + '/attempts/' + run.run_attempt + '/jobs?per_page=100');
  requireReceipt(run.head_sha, process.env.LIVE_EDGE, receipt.jobs);
  console.log('CodeQL, Dependabot, release blockers, nightly suite and live backend passed.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv[2] === 'dependencies') {
    const scanned = dependencyGate(JSON.parse(readFileSync(process.argv[3])), process.argv.slice(4));
    console.log(scanned + ' dependency records checked.');
  } else if (process.argv[2] === 'deno-audit') {
    const path = process.argv[3];
    required(path, 'Missing Deno lockfile path');
    const audit = spawnSync('deno', ['audit', '--level', 'high', '--lock=' + path], { encoding: 'utf8' });
    if (audit.error) throw audit.error;
    process.stdout.write(audit.stdout);
    process.stderr.write(audit.stderr);
    denoGate(path, audit);
  } else if (process.argv[2] === 'github') await preflight();
  else if (process.argv[2] === 'advisors') {
    const [security, performance] = await advisors(process.env);
    console.log('Supabase advisors passed. Warnings to review in the dashboard (security, performance)', security, performance);
  } else throw new Error('Use github, advisors, deno-audit <lockfile> or dependencies <report.json>');
}
