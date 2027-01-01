import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { isDeepStrictEqual, parseArgs } from 'node:util';

const product = [
  'docs/connectors/', 'marketing/', 'supabase/templates/', 'emails/', 'mcp-proxy/public/',
  'app/lib/', 'app/l10n/', 'site/content/', 'site/public/', 'app/web/',
  'app/fastlane/metadata/', 'releases/changelog/', '.cursor/skills/verify-snacklist/features/',
];
// Exact paths only. Review new files for public copy and automated GitHub
// output before adding them, even when their neighbours are internal.
const internalFiles = new Set([
  'ops/release-guard/.gitignore', 'ops/release-guard/.vercelignore',
  'ops/release-guard/lib/ci.mjs',
  'scripts/checks/auth-templates-no-draft-test.sh', 'scripts/checks/auth-templates-no-draft.sh',
  'scripts/ci/download-test.sh', 'scripts/ci/download.sh',
  'scripts/ci/impact.mjs', 'scripts/ci/impact.test.mjs',
  'scripts/ci/mac/trust.mjs', 'scripts/ci/mac/trust.test.mjs',
  'scripts/ci/maven-central-mirror.init.gradle', 'scripts/ci/maven-central-mirror.test.gradle',
  'scripts/gates/gitleaks.sh',
  'scripts/release/internal.mjs', 'scripts/release/internal.test.mjs',
  'scripts/release/legal-check.mjs', 'scripts/release/legal-check.test.mjs', 'scripts/release/legal-paths.mjs',
  'scripts/release/pm-check.mjs', 'scripts/release/pm-check.test.mjs',
  'scripts/release/workflow_test.ts',
]);
// These paths can select or forward release notes, listings, screenshots and alerts.
const exceptions = new Set([
  // These workflows post status and alert text to public GitHub issues.
  '.github/workflows/backup.yml', '.github/workflows/ci-maintenance.yml',
  '.github/workflows/feedback-digest-watch.yml', '.github/workflows/keepalive.yml',
  '.github/workflows/retailers-verify.yml',
  '.github/workflows/price-drift.yml',
  '.github/workflows/release.yml', '.github/workflows/production.yml',
  '.github/workflows/play-listing.yml', '.github/workflows/play-promote.yml',
  '.github/workflows/store-screenshots.yml',
  'scripts/release/production.mjs', 'scripts/release/candidate.mjs', 'scripts/release/report.sh',
  'scripts/release/MacAlerts.swift', 'scripts/release/repair-worker.mjs',
  'ops/release-guard/lib/notify.mjs', 'ops/release-guard/lib/worker.mjs',
  'ops/release-guard/lib/listing.mjs', 'ops/release-guard/lib/publication.mjs',
  'ops/release-guard/lib/submission.mjs', 'ops/release-guard/lib/review-watch.mjs',
  'ops/release-guard/lib/repair-pr.mjs', 'ops/release-guard/lib/record.mjs',
  'scripts/release/record.mjs',
  'scripts/hold-flip-draft.sh', 'scripts/store-screenshots.sh', 'scripts/waitlist/invite.ts',
]);
// Top-level docs can contain notices and templates sent directly to shoppers.
// Only exempt known internal references. New Markdown files need review.
const internalDocs = new Set([
  'docs/AGENT_FIRST.md', 'docs/BACKUP.md', 'docs/BOT_MERGING.md',
  'docs/CI.md', 'docs/DEPLOY.md', 'docs/MAC_CI.md', 'docs/PM_CHECK.md',
  'docs/RELEASE_AUTOMATION.md', 'docs/TEST_FIXTURES.md', 'docs/VERIFICATION_ROADMAP.md',
]);

// Native store price and subscription handlers live in general entry points.
const productFiles = new Set([
  'docs/FOCUS.md', 'docs/BUSINESS_VALUES.md',
  'app/android/app/src/main/kotlin/com/snacklist/app/MainActivity.kt',
  'app/ios/Runner/AppDelegate.swift', 'app/ios/RunnerTests/RunnerTests.swift',
  'releases/releases.json', 'design/studio/listing/copy.json',
]);

function flagSettings(ref, path) {
  const data = JSON.parse(git('show', ref + ':' + path));
  const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  if (!record(data.flags)) throw Error('missing flags');
  // Compare all settings, including tester groups, ignoring only explanatory notes.
  for (const flag of Object.values(data.flags)) {
    if (!record(flag)) throw Error('invalid flag');
    delete flag.note;
  }
  return data;
}

// Git's numstat samples only a prefix. Check both complete blobs before
// granting an exemption, including the old content on edits and deletions.
function hasNul(oid) {
  return execFileSync('git', ['cat-file', 'blob', oid], {
    stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 << 20,
  }).includes(0);
}

function ruleFor(path, binary, blobs, start, tip) {
  if (path === 'docs/RELEASE.md') return 'releasePolicyUncertain';
  if (path === 'releases/flags.json') {
    try {
      return isDeepStrictEqual(flagSettings(start, path), flagSettings(tip, path)) ? 'unknown' : 'product';
    } catch {
      return 'product'; // Added, removed or unreadable on either side.
    }
  }
  if (productFiles.has(path) || /premium|paywall|gating|entitlement|purchase|revenue[-_]?cat/i.test(path) ||
      /storekit|store[-_]?price|billing|subscription/i.test(path) ||
      /(^|[\/_.-])(iap|gated)([\/_.-]|$)/i.test(path) ||
      (!path.startsWith('scripts/backup/') && /(^|[\/_.-])restore([\/_.-]|$)/i.test(path)) ||
      /^supabase\/.*[\/_-]gate[._-]/i.test(path)) return 'product';
  if (/change[-_ ]?log|releases?[\/ _-]?notes?|what['’]?s[-_ ]?new/i.test(path) ||
      /store[\/ _-]?(text|copy|listing|caption|description|metadata|title|subtitle|keywords)/i.test(path) ||
      /^(docs\/store|fastlane\/metadata|docs\/listings?)\//i.test(path)) return 'product';

  // Even ordinary Flutter tests can generate screenshots or supply their copy.
  if (path.startsWith('app/test/') || path.startsWith('app/test_driver/')) return 'screenshotSource';
  if (product.some(prefix => path.startsWith(prefix))) return 'product';
  if (/^docs\/screenshots\/.*\/CAPTIONS\.md$/i.test(path)) return 'product';
  if (/^app\/ios\/.*\.lproj\//.test(path) || /\.(xcstrings|strings|stringsdict)$/.test(path) ||
      /^app\/android\/(?:.*\/)?strings[^/]*\.xml$/.test(path)) return 'product';
  if (path.startsWith('ops/release-guard/public/') || path.startsWith('ops/release-guard/api/')) return 'publicOrLegal';
  if (binary) return 'binary';
  try {
    if (blobs.some(hasNul)) return 'binary';
  } catch {
    return 'unreadable';
  }
  if (/^docs\/[^/]+\.md$/i.test(path) && !internalDocs.has(path)) return 'publicOrLegal';
  if (exceptions.has(path) || /^docs\/(consent|legal|store|public|api|voice|guides?|emails?|listings?)\//.test(path) ||
      /^scripts\/.*(public[-_]?(text|copy|notes)|(?:write|generate)[-_]?(copy|changelog|release[-_]notes|store[-_]listing))/i.test(path)) {
    return 'publicOrLegal';
  }
  if (internalDocs.has(path) || internalFiles.has(path)) return 'internal';
  return 'unknown';
}

function git(...args) {
  const data = execFileSync('git', args, { stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 << 20 });
  return new TextDecoder('utf-8', { fatal: true }).decode(data);
}

function changes(base, tip) {
  const resolve = ref => git('rev-parse', '--verify', '--end-of-options', ref + '^{commit}').trim();
  const start = git('merge-base', '--all', resolve(base), tip).trim();
  if (!start || start.includes('\n')) throw Error('ambiguous merge base');
  const diff = git('diff', '--raw', '--no-abbrev', '--numstat', '-z', '--no-relative', '--no-ext-diff', '--no-textconv',
    '--ignore-submodules=none', '--find-copies-harder', '-C', '-l0', start, tip, '--');
  const fields = diff.split('\0');
  if (fields.pop() !== '') throw Error('incomplete diff');
  const files = new Map();
  // Raw records precede numstat. Keep blob IDs by path so product rules
  // can take priority without having to read large product assets.
  const blobs = new Map();
  let i = 0;
  while (fields[i]?.startsWith(':')) {
    const [, , before, after, status] = fields[i++].split(' ');
    const source = fields[i++];
    const target = /^[RC]/.test(status) ? fields[i++] : source;
    for (const [path, oid] of [[source, before], [target, after]]) {
      if (!blobs.has(path)) blobs.set(path, []);
      if (!/^0+$/.test(oid)) blobs.get(path).push(oid);
    }
  }
  while (i < fields.length) {
    const [, added, removed, name] = /^(\d+|-)\t(\d+|-)\t(.*)$/s.exec(fields[i++]);
    // With -z a rename or copy has an empty name followed by two NUL-delimited paths.
    for (const path of name ? [name] : [fields[i++], fields[i++]]) {
      if (!path) throw Error('missing path');
      files.set(path, files.get(path) || added === '-' || removed === '-');
    }
  }
  return { files, blobs, start, tip };
}

function report({ base, head, pr }) {
  let reasons;
  let sha = null;
  try {
    sha = git('rev-parse', '--verify', '--end-of-options', head + '^{commit}').trim();
    const { files, blobs, start, tip } = changes(base, sha);
    reasons = Array.from(files, ([path, binary]) => ({ path, rule: ruleFor(path, binary, blobs.get(path), start, tip) }));
    if (!reasons.length) reasons.push({ path: null, rule: 'empty_diff' });
  } catch {
    reasons = [{ path: null, rule: 'diff_error' }];
  }
  const pm = reasons.some(r => r.rule === 'product') ? 'pm_required'
    : reasons.every(r => r.rule === 'internal') ? 'pm_not_required' : 'pm_uncertain';
  // No PM verdict decides Legal review. pm_uncertain means ask PM.
  const record = { pr: pr ? Number(pr) : null, head: sha, verdict: pm,
    complete: Boolean(pr && sha && !reasons.some(r => r.rule === 'diff_error')) };
  return { record, mode: 'report_only', pm, reasons, files: reasons.map(r => r.path).filter(Boolean) };
}

function verifyHead(pr, head) {
  const view = execFileSync('gh', ['pr', 'view', pr, '--json', 'headRefOid', '--repo', 'trost-systems/snacklist'],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  if (JSON.parse(view).headRefOid !== head) throw Error('PR head mismatch');
}

function publish(result) {
  const { GITHUB_RUN_ID: run, GITHUB_RUN_ATTEMPT: attempt } = process.env;
  if (!result.record.complete || process.env.GITHUB_EVENT_NAME !== 'pull_request_target' ||
      !run || !attempt || !process.env.ACTIONS_RUNTIME_TOKEN) throw Error('incomplete report or missing Actions runtime');
  const dir = mkdtempSync(join(tmpdir(), 'pm-report-'));
  try {
    const path = join(dir, 'report.json');
    const output = join(dir, 'output');
    writeFileSync(path, JSON.stringify(result) + '\n');
    writeFileSync(output, '');
    verifyHead(String(result.record.pr), result.record.head);
    execFileSync(process.execPath, ['pm-uploader/dist/upload/index.js'], {
      stdio: 'ignore',
      env: { ...process.env, GITHUB_OUTPUT: output, INPUT_PATH: path, INPUT_NAME: 'pm-check-' + run + '-' + attempt,
        INPUT_OVERWRITE: 'false', INPUT_ARCHIVE: 'true', 'INPUT_INCLUDE-HIDDEN-FILES': 'false',
        'INPUT_IF-NO-FILES-FOUND': 'error' },
    });
    if (!/^artifact-id<<[^\n]+\n[1-9]\d*$/m.test(readFileSync(output, 'utf8'))) throw Error('missing artifact ID');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

let options;
try {
  const ref = { type: 'string' };
  const args = process.argv.length === 2 && process.env.PM_PR
    ? ['--base', 'HEAD', '--head', process.env.PM_HEAD, '--pr', process.env.PM_PR, '--json']
    : process.argv.slice(2);
  const { values } = parseArgs({ args, options: { base: ref, head: ref, pr: ref, json: { type: 'boolean' } } });
  if (!values.base || !values.head || !values.json ||
      (values.pr !== undefined && (!/^[1-9]\d*$/.test(values.pr) || !Number.isSafeInteger(Number(values.pr))))) throw Error('invalid arguments');
  options = values;
} catch {
  console.error('Usage: node scripts/release/pm-check.mjs --base <ref> --head <sha> [--pr N] --json');
  process.exitCode = 1;
}
if (options) {
  try {
    if (options.pr) {
      options.head = git('rev-parse', '--verify', '--end-of-options', options.head + '^{commit}').trim();
      verifyHead(options.pr, options.head);
    }
    const result = report(options);
    // Actions interprets legacy commands even mid-line in filenames or diagnostics.
    if (options.pr) publish(result);
    else console.log(JSON.stringify(result));
  } catch {
    console.error('PM recording failed.');
    process.exitCode = 1;
  }
}
