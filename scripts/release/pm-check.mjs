import { execFileSync } from 'node:child_process';
import process from 'node:process';
import { parseArgs } from 'node:util';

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
  'scripts/checks/hummlist-allow.txt', 'scripts/checks/no-hummlist-test.sh', 'scripts/checks/no-hummlist.sh',
  'scripts/ci/download-test.sh', 'scripts/ci/download.sh',
  'scripts/ci/impact.mjs', 'scripts/ci/impact.test.mjs',
  'scripts/ci/mac/trust.mjs', 'scripts/ci/mac/trust.test.mjs',
  'scripts/ci/maven-central-mirror.init.gradle', 'scripts/ci/maven-central-mirror.test.gradle',
  'scripts/gates/gitleaks.sh', 'scripts/gates/lint.sh',
  'scripts/release/internal.mjs', 'scripts/release/internal.test.mjs',
  'scripts/release/legal-check.mjs', 'scripts/release/legal-check.test.mjs', 'scripts/release/legal-paths.mjs',
  'scripts/release/loc.mjs', 'scripts/release/loc.test.mjs',
  'scripts/release/pm-check.mjs', 'scripts/release/pm-check.test.mjs',
  'scripts/release/quality.mjs', 'scripts/release/quality.test.mjs',
  'scripts/release/workflow_test.ts',
]);
// These paths can select or forward release notes, listings, screenshots and alerts.
const exceptions = new Set([
  // These workflows post status and alert text to public GitHub issues.
  '.github/workflows/backup.yml', '.github/workflows/ci-maintenance.yml',
  '.github/workflows/feedback-digest-watch.yml', '.github/workflows/keepalive.yml',
  '.github/workflows/retailers-verify.yml', '.github/workflows/revenuecat-delete.yml',
  '.github/workflows/price-drift.yml',
  '.github/workflows/release.yml', '.github/workflows/production.yml',
  '.github/workflows/play-listing.yml', '.github/workflows/play-promote.yml',
  '.github/workflows/store-screenshots.yml', '.github/workflows/paywall-shot.yml',
  'scripts/release/production.mjs', 'scripts/release/candidate.mjs', 'scripts/release/report.sh',
  'scripts/release/MacAlerts.swift', 'scripts/release/repair-worker.mjs',
  'ops/release-guard/lib/notify.mjs', 'ops/release-guard/lib/worker.mjs',
  'ops/release-guard/lib/listing.mjs', 'ops/release-guard/lib/publication.mjs',
  'ops/release-guard/lib/submission.mjs', 'ops/release-guard/lib/review-watch.mjs',
  'ops/release-guard/lib/repair-pr.mjs', 'ops/release-guard/lib/record.mjs',
  'ops/release-guard/lib/store-listing.json',
  'scripts/release/changelog.mjs', 'scripts/release/record.mjs',
  'scripts/hold-flip-draft.sh', 'scripts/store-screenshots.sh', 'scripts/waitlist/invite.ts',
  'scripts/iap/product.ts', 'scripts/iap/apple_product.ts', 'scripts/iap/google_product.ts',
]);
// Top-level docs can contain notices and templates sent directly to shoppers.
// Only exempt known internal references. New Markdown files need review.
const internalDocs = new Set([
  'docs/AGENT_FIRST.md', 'docs/BACKUP.md', 'docs/BOT_MERGING.md', 'docs/BUSINESS_VALUES.md',
  'docs/CI.md', 'docs/DEPLOY.md', 'docs/FOCUS.md', 'docs/MAC_CI.md', 'docs/PM_CHECK.md',
  'docs/RELEASE.md', 'docs/RELEASE_AUTOMATION.md', 'docs/TEST_FIXTURES.md', 'docs/VERIFICATION_ROADMAP.md',
]);

function ruleFor(path, binary) {
  // Even ordinary Flutter tests can generate screenshots or supply their copy.
  if (path.startsWith('app/test/') || path.startsWith('app/test_driver/')) return 'screenshotSource';
  if (product.some(prefix => path.startsWith(prefix))) return 'product';
  if (/^docs\/screenshots\/.*\/CAPTIONS\.md$/i.test(path)) return 'product';
  if (/^app\/ios\/.*\.lproj\//.test(path) || /\.(xcstrings|strings|stringsdict)$/.test(path) ||
      /^app\/android\/(?:.*\/)?strings[^/]*\.xml$/.test(path)) return 'product';
  if (path.startsWith('ops/release-guard/public/') || path.startsWith('ops/release-guard/api/')) return 'publicOrLegal';
  if (binary) return 'binary';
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

function changes(base, head) {
  const resolve = ref => git('rev-parse', '--verify', '--end-of-options', ref + '^{commit}').trim();
  const tip = resolve(head);
  const start = git('merge-base', '--all', resolve(base), tip).trim();
  if (!start || start.includes('\n')) throw Error('ambiguous merge base');
  const diff = git('diff', '--numstat', '-z', '--no-relative', '--no-ext-diff', '--no-textconv',
    '--ignore-submodules=none', '--find-copies-harder', '-C', '-l0', start, tip, '--');
  const fields = diff.split('\0');
  if (fields.pop() !== '') throw Error('incomplete diff');
  const files = new Map();
  for (let i = 0; i < fields.length;) {
    const [, added, removed, name] = /^(\d+|-)\t(\d+|-)\t(.*)$/s.exec(fields[i++]);
    // With -z a rename or copy has an empty name followed by two NUL-delimited paths.
    for (const path of name ? [name] : [fields[i++], fields[i++]]) {
      if (!path) throw Error('missing path');
      files.set(path, files.get(path) || added === '-' || removed === '-');
    }
  }
  return files;
}

function report({ base, head }) {
  let reasons;
  try {
    reasons = Array.from(changes(base, head), ([path, binary]) => ({ path, rule: ruleFor(path, binary) }));
    if (!reasons.length) reasons.push({ path: null, rule: 'empty_diff' });
  } catch {
    reasons = [{ path: null, rule: 'diff_error' }];
  }
  const pm = reasons.some(r => r.rule === 'product') ? 'pm_required'
    : reasons.every(r => r.rule === 'internal') ? 'pm_not_required' : 'pm_uncertain';
  return { mode: 'report_only', pm, reasons, files: reasons.map(r => r.path).filter(Boolean) };
}

let options;
try {
  const ref = { type: 'string' };
  const { values } = parseArgs({ options: { base: ref, head: ref, pr: ref, json: { type: 'boolean' } } });
  if (!values.base || !values.head || !values.json ||
      (values.pr !== undefined && !/^[1-9]\d*$/.test(values.pr))) throw Error('invalid arguments');
  options = values;
} catch {
  console.error('Usage: node scripts/release/pm-check.mjs --base <ref> --head <sha> [--pr N] --json');
  process.exitCode = 1;
}
if (options) console.log(JSON.stringify(report(options)));
