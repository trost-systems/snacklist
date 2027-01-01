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
docs/PM_CHECK.md
scripts/release/legal-l10n-keys.json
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

// Report only. N1/N2 relax just these two folder globs. A second match
// (for example scripts/release/** or **/*.lproj/**) still protects the file.
const manifests = new Set(['package.json', 'package-lock.json', 'pubspec.yaml', 'pubspec.lock',
  'pubspec_overrides.yaml', 'deno.json', 'deno.jsonc', 'deno.lock', 'Gemfile', 'Gemfile.lock']);
export const dependencyManifest = path => manifests.has(path.split('/').at(-1));

// Native build trees override the basename, even for an otherwise
// verifiable package-lock.json. No checkout or project discovery is needed.
const nativeTree = /^app\/(?:android|ios|macos)\/|gradle|build[-_ ]?(?:src|logic)|included?[-_ ]?build|swift|\.xc[^/]*\//i;
const verifiable = new Set(['package.json', 'package-lock.json', 'deno.json', 'deno.lock']);
export const dr1VerifiablePath = path => !nativeTree.test(path) && verifiable.has(path.split('/').at(-1));

// A diff may omit the parent Gradle project and version catalogs can
// have arbitrary names. Treat TOML as potential build configuration.
const dependencyNames = [
  /^Package\.resolved$/i,
  /\.(?:dcl|kts?|java|groovy|scala|swift|m|mm|[ch](?:pp|xx|c|h)?|plist|xc.*|pbxproj|podspec(?:\.json)?|toml|cmake|bazel)$/i,
  /^(?:settings\.gradle.*|gradle(?:-wrapper)?\.properties|gradlew.*|Podfile.*|Cartfile.*)$/i,
  /^(?:AndroidManifest\.xml|Info\.plist|.*\.entitlements)$/i,
  /^(?:CMakeLists\.txt|Makefile|Dockerfile|BUILD|WORKSPACE|build)(?:$|\.(?:[cm]?[jt]s|py|rb|sh|xml|ya?ml|json|sbt))$/i,
  /(?:^tsconfig|^jsconfig|[.-]config)(?:\.[\w-]+)*\.(?:[cm]?[jt]s|jsonc?|ya?ml)$/i,
  /(?:^|[._-])(?:lock(?:file)?|shrinkwrap|deps|dependencies|dependency|versions)(?:[._-]|$)/i,
  /^(?:package|pubspec|deno|gemfile|pipfile|requirements|constraints|composer|cargo|pyproject|pnpm|yarn|bun|import[_-]?map)(?:[._-]|$)/i,
  /^(?:go\.(?:mod|sum)|pom\.xml|.*\.(?:csproj|gemspec)|\.npmrc|\.yarnrc.*|setup\.(?:cfg|py))$/i,
];
export function dependencyPath(path) {
  const name = path.split('/').at(-1);
  return nativeTree.test(path) || dependencyManifest(path) || dependencyNames.some(pattern => pattern.test(name));
}

const otherPatterns = legalPaths.filter(path => !['site/**', 'marketing/**'].includes(path)).map(compile);
export function dr1ProtectedPaths(paths, verdict, nativeContent = new Set()) {
  return paths.filter(path => verdict === 'skip' && dr1VerifiablePath(path)
    ? otherPatterns.some(re => re.test(path))
    : nativeContent.has(path) || matchesLegalPath(path) || dependencyPath(path));
}
