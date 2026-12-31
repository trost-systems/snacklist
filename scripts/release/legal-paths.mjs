// Legal / Engineering's full copy-review inventory, verified against
// cc44e089. Callers must import it from the protected controller, never
// from the revision under review.
export const legalPaths = Object.freeze(`
site/**
app/l10n/**
app/lib/l10n/**
app/l10n.yaml
**/*.arb
**/*.xcstrings
**/*.strings
**/*.stringsdict
**/*.lproj/**
app/lib/analytics/**
app/lib/oauth/**
app/lib/purchases/**
app/lib/settings/**
app/lib/onboarding/**
app/lib/session/**
app/lib/push/**
app/lib/siri/**
app/lib/home_widget/**
app/lib/feedback/**
app/lib/report/**
app/lib/review/**
app/lib/more/**
app/lib/household/**
app/lib/guides/**
app/lib/tips/**
app/lib/trip/**
app/lib/list/dictation.dart
app/lib/core/legal_links.dart
app/lib/core/guides.dart
app/lib/core/store_listings.dart
app/lib/core/deep_links.dart
app/lib/core/environment.dart
app/lib/core/device_cache.dart
app/lib/core/localizations.dart
app/lib/shell/router.dart
app/lib/main.dart
app/config/**
app/web/**
app/assets/**
app/ios/**
app/android/**
**/*.xcprivacy
app/fastlane/**
marketing/**
releases/**
emails/**
supabase/templates/**
supabase/config.toml
supabase/functions/**
supabase/migrations/**
supabase/deploy/**
supabase/backup/**
supabase/classifier/**
catalog/**
supabase/retailers/**
alexa/**
mcp-proxy/**
design/brand/**
design/app-icon/**
vercel.json
docs/PRIVACY_DATA_MAP.md
docs/consent/**
docs/legal/**
research/legal-review/**
docs/store/**
docs/connectors/**
docs/voice/**
docs/api/**
docs/ACCOUNT_DELETION.md
docs/ALEXA.md
docs/ALEXA_CERTIFICATION.md
docs/ANALYTICS.md
docs/API.md
docs/AUTH.md
docs/BACKUP.md
docs/CHANGELOG.md
docs/EMAIL.md
docs/FEEDBACK.md
docs/MCP.md
docs/PAYWALL_RELEASE.md
docs/PURCHASES.md
docs/PUSH.md
docs/SIRI_SHORTCUT.md
docs/STORE_SCREENSHOTS.md
docs/WAITLIST.md
app/test/analytics/**
app/test/oauth/**
app/test/purchases/**
app/test/settings/**
app/test/session/**
app/test/push/**
app/test/report/**
app/test/siri/**
app/test/feedback/**
app/test/l10n/**
app/test/onboarding/**
ast-grep/**
sgconfig.yml
tool/lint/**
scripts/ast-grep.sh
scripts/hold-flip-draft.sh
scripts/brand-names*
scripts/store-brands*
scripts/checks/**
scripts/waitlist/**
scripts/iap/**
scripts/posthog/**
scripts/posthog-js.sh
scripts/alexa/**
scripts/alexa-*
scripts/moderation/**
scripts/siri-*
scripts/store-screenshots.sh
scripts/configure-social-auth.mjs
scripts/ci-changes.sh
scripts/gates/**
scripts/lint.sh
scripts/verify.sh
scripts/release/**
ops/release-guard/**
.github/workflows/ci.yml
.github/workflows/play-listing.yml
.github/workflows/store-screenshots.yml
.github/workflows/paywall-shot.yml
.github/workflows/release.yml
.github/workflows/production.yml
.github/workflows/posthog-flag-sync.yml
.github/workflows/supabase-deploy.yml
.github/workflows/backup.yml
.github/workflows/feedback-digest-watch.yml
.github/workflows/price-drift.yml
.github/workflows/revenuecat-delete.yml
.github/workflows/revenuecat-grant.yml
scripts/retailers.ts
app/lib/core/document_language*
supabase/tests/**
scripts/lists/**
.cursor/skills/verify-snacklist/features/FEATURES-FOR-WRITERS.md
docs/BOT_MERGING.md
`.trim().split('\n'));

// Match repository paths, including dotfiles. Support only the three
// wildcard forms in the inventory. No glob libraries or OS path rules.
function compile(pattern) {
  const below = pattern.endsWith('/**');
  const anyDepth = pattern.startsWith('**/');
  const body = pattern.replace(/^\*\*\//, '').replace(/\/\*\*$/, '');
  if (!/^[\w.*/-]+$/.test(body) || body.includes('**')) throw new Error('Invalid Legal glob');
  return new RegExp('^' + (anyDepth ? '(?:[^/]+/)*' : '') +
    body.replaceAll('.', '\\.').replaceAll('*', '[^/]*') + (below ? '/.+' : '') + '$');
}

const patterns = legalPaths.map(compile);
export const matchesLegalPath = path => patterns.some(re => re.test(path));

// Keep the inventory verbatim. These exceptions apply only to inspected files,
// never to a rename or a whole directory of possible publication inputs.
// Gradle init scripts can inject application dependencies during the build.
export const isSource = path => /\.(?:[cm]?[jt]sx?|py|sh|bash|rb|dart|swift|kt)$/.test(path);

// A checklist edit can remove a safeguard without naming it in the diff.
export const isInternalDoc = path => path === 'docs/CI.md' || path === 'docs/DEPLOY.md';

// These tests and fixtures supply store, site and social captures. Keep in
// sync with marketing/store-screenshots/market/source.mjs and the video drivers.
const captureInputs = new Set([
  'app/test/household/market_listing_test.dart', 'app/test/household/switcher_harness.dart',
  'app/test/list/market_site_screenshot_test.dart', 'app/test/list/list_preview.dart', 'app/test/list/fake_repository.dart',
  'app/test/design/recording_art.dart', 'app/test/design/market_fixture.dart', 'app/test/design/shell_harness.dart',
  'app/test_driver/paywall_review.dart', 'app/test_driver/main_marionette.dart', 'app/test_driver/scripted_speech.dart',
]);

export function isTest(path) {
  if (captureInputs.has(path) || /^test\/fixtures\/scenarios\/(?:store-screenshots|demo-|solo-long-list)/.test(path)) return false;
  if (path === 'scripts/release/test.sh') return true;
  if (/^(?:supabase\/tests\/.*\.sql|ast-grep\/tests\/.*\.ya?ml)$/.test(path)) return true;
  if (/^(?:app\/test|test|emails\/test|site\/test)\/.*\.(?:json|txt|ya?ml)$/.test(path)) return true;
  if (!isSource(path)) return false;
  if (/^app\/(?:test_driver|android\/app\/src\/(?:test|androidTest)|ios\/RunnerTests)\//.test(path)) return true;
  if (/^(?:(?:app(?:\/(?:fastlane|widgetbook))?|e2e|site|emails|nexus|ops\/release-guard|supabase)\/)?(?:tests?|integration_test|__tests__)\//.test(path)) return true;
  // A suffix alone could also name shipped code or a real migration.
  return /^(?:supabase\/(?:functions|checks|classifier|deploy)|site\/checks|scripts|marketing|e2e|analytics|tool|design\/studio|\.cursor\/skills)\//.test(path)
    && /(?:[._-](?:test|spec)\.[^.]+$|\/test_[^/]+\.py$)/.test(path);
}

export const isActionFile = path => /^\.github\/(?:workflows\/[^/]+|actions\/.+\/action)\.ya?ml$/.test(path);

// An actor check or a shell option can affect every step in an operational
// workflow. Only the pin exception above the CI check applies to those files.
export const isCI = path => /^\.github\/workflows\/(?:ci|e2e|add-sheet-timing|native-recovery|retailers-verify|widgetbook)\.ya?ml$/.test(path)
  || /^\.github\/(?:actions\/(?:db-setup|deno|e2e-report|e2e-setup|xcode)\/action|actionlint|dependabot)\.ya?ml$/.test(path)
  || (isSource(path) && /^scripts\/(?:ci[-/]|gates\/|(?:lint|verify|check-gates)\.sh$)/.test(path)
    && !/^scripts\/gates\/(?:changelog|web-prod)\.sh$/.test(path));

// Renderers can replace words by index, including captions, store exports
// and labels in review reels. Keep only tools outside that text path.
const marketingTools = new Set([
  'social/render-motion.mjs', 'social/sound-library/sounds.py',
  'social/sound-library/check.py', 'social/sound-library/check_auditions.py',
  'store-screenshots/compare.mjs', 'store-screenshots/teardown.mjs',
  'videos/check-market.mjs', 'videos/report.mjs',
]);

export function isTool(path) {
  if (path === 'scripts/fg') return true;
  if (!isSource(path) || !/^(?:e2e|marketing|scripts|tool)\//.test(path)) return false;
  if (/legal|listing|caption|copy|changelog|release[-_]?notes|pricing|price|(?:^|\/)(?:assets|store-assets|backup|voice|record|sketches|scene)[./]/i.test(path)) return false;
  // Test infrastructure still gets the tool content checks. Keep live probes,
  // privacy checks and shipped asset generators under full review.
  if (/^e2e\/(?:web-smoke|host-census)\./.test(path) || /^tool\/(?:item_icons|retailers)\//.test(path)) return false;
  if (path.startsWith('marketing/')) {
    return marketingTools.has(path.slice('marketing/'.length))
      || /^marketing\/(?:tools|scripts)\//.test(path);
  }
  // Control flow alone can bypass a single PR or stack hold, pricing,
  // purchase, licence or privacy checks. Live probes handle real keys.
  if (path === 'scripts/merge-pr.sh' || path === 'scripts/release/stack.mjs') return false;
  if (/^scripts\/release\/(?:candidate|internal|production|premium-readiness|quality|edge-inventory|lead-npm|lead-pub)\./.test(path)
    || /^scripts\/release\/(?:health|scan-web|sourcemaps|web|web-build)\./.test(path)
    || /^scripts\/(?:lib|smoke-remote|(?:api-proxy|mcp|mcp-inspector)-smoke|join-config|web-fonts|vercel|seed-ai-reviewer|push-android-e2e(?:-operator)?)\./.test(path)) return false;
  // Keep the specific section 1 script rules, including IAP, analytics and mail.
  return !matchesLegalPath(path) || path.startsWith('scripts/release/');
}
