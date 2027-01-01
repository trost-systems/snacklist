import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import process from 'node:process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('./pm-check.mjs', import.meta.url));

function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'pm-check-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
  git('init', '-q', '-b', 'main');
  function commit(files) {
    for (const [path, content] of Object.entries(files)) {
      const file = join(cwd, path);
      mkdirSync(dirname(file), { recursive: true });
      if (content === null) rmSync(file);
      else writeFileSync(file, content);
    }
    git('add', '-A');
    git('-c', 'user.name=Test', '-c', 'user.email=test@example.org', 'commit', '-qm', 'change', '--allow-empty');
    return git('rev-parse', 'HEAD');
  }
  function check(pm, base = 'HEAD^', head = 'HEAD') {
    const result = spawnSync(process.execPath, [cli, '--base', base, '--head', head, '--pr', '42', '--json'],
      { cwd, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.equal(report.mode, 'report_only');
    assert.equal(report.pm, pm);
    assert.deepEqual(report.files, report.reasons.map(r => r.path).filter(Boolean));
    return report;
  }
  return { git, commit, check };
}

const groups = {
  internal: ['.github/workflows/ci.yml', 'scripts/release/legal-check.mjs',
    'scripts/ci/mac/trust.mjs', 'scripts/gates/lint.sh', 'scripts/checks/check.ts', 'docs/MAC_CI.md',
    'docs/CI.md', 'docs/PM_CHECK.md', 'ops/tool'],
  product: ['app/lib/list.dart', 'app/l10n/en.arb', 'app/lib/l10n/app.dart', 'site/content/index.md',
    'docs/connectors/claude-listing.md', 'docs/connectors/chatgpt-app.md', 'docs/screenshots/215/CAPTIONS.md',
    'marketing/post.md', 'marketing/store-screenshots/captions.yaml', 'marketing/store-listings/title.txt',
    'supabase/templates/invite.html', 'emails/src/welcome.tsx', 'mcp-proxy/public/index.html',
    'app/ios/Runner/Base.lproj/Main.storyboard', 'app/ios/HomeWidget/Localizable.xcstrings',
    'app/ios/Runner/InfoPlist.strings', 'app/ios/Runner/Localizable.stringsdict',
    'app/android/app/src/main/res/values/strings.xml', 'app/android/app/src/main/res/values-de/strings_widget.xml',
    'site/public/text', 'app/web/index.html', 'app/fastlane/metadata/en/title.txt',
    'releases/changelog/v.json', '.cursor/skills/verify-snacklist/features/FEATURES-FOR-WRITERS.md'],
  publicOrLegal: ['docs/ANALYTICS.md', 'docs/PRIVACY_DATA_MAP.md', 'docs/consent/a', 'docs/legal/b',
    'docs/MODERATION.md', 'docs/AUTH.md', 'docs/FEEDBACK.md', 'docs/HOME_WIDGETS.md', 'docs/NEW_NOTICE.md',
    'docs/store/LISTING.md', 'docs/store/store-captions-assistants.md', 'docs/EMAIL.md',
    'docs/guides/start.md', 'docs/STORE_SCREENSHOTS.md', 'docs/SIRI_SHORTCUT.md', 'docs/api/openapi.yaml',
    'docs/voice/SIRI_NATURAL_PHRASES.md', 'docs/ALEXA.md', 'docs/MCP.md', 'docs/WAITLIST.md',
    'docs/store/c', 'docs/CHANGELOG.md', 'scripts/release/changelog.mjs', 'scripts/release/record.mjs',
    'scripts/write-public-text.sh', 'scripts/store-screenshots.sh', 'scripts/hold-flip-draft.sh',
    'scripts/waitlist/invite.ts', 'scripts/iap/product.ts', 'scripts/iap/apple_product.ts',
    'scripts/iap/google_product.ts'],
  screenshotSource: [
    'app/test/list/market_site_screenshot_test.dart', 'app/test/household/market_listing_test.dart',
    'app/test/feedback/feedback_screenshots_test.dart', 'app/test/core/store_listings_test.dart',
    'app/test/store_capture_test.dart', 'app/test/fixtures/data.json', 'app/test/list/item_targets.dart',
    'app/test/demo/fixture_test.dart', 'app/test/demo/harness_test.dart', 'app/test/demo/fake_test.dart',
    'app/test/terms.png', 'app/test/design/goldens/consent.txt', 'app/test/onboarding/screen_golden_test.dart',
    'app/test/settings/settings_test.dart', 'app/test/data/fixture.strings',
  ],
  unknown: ['site/scripts/build.js', 'supabase/config.toml', 'app/fastlane/Fastfile', 'releases/releases.json',
    'app/library/file', 'README.md'],
};

for (const [rule, paths] of Object.entries(groups)) {
  test(rule, t => {
    const { commit, check } = fixture(t);
    commit({});
    commit(Object.fromEntries(paths.map(path => [path, path])));
    const pm = rule === 'internal' ? 'pm_not_required' : rule === 'product' ? 'pm_required' : 'pm_uncertain';
    assert.deepEqual(check(pm).reasons, paths.slice().sort().map(path => ({ path, rule })));
  });
}

test('ordinary test names cannot exempt screenshot sources', t => {
  const { commit, check } = fixture(t);
  commit({});
  for (const path of [
    'app/test/list/add_ae2_list_peeks_test.dart', 'app/test/list/add_match_rows_test.dart',
    'app/test/list/product_photo_test.dart', 'app/test/oauth/list_permission_page_test.dart',
    'app/test/onboarding/assistant_setup_test.dart', 'app/test/onboarding/first_trip_test.dart',
    'app/test/onboarding/first_trip_review_test.dart', 'app/test/new_test.dart',
  ]) {
    commit({ [path]: path });
    assert.deepEqual(check('pm_uncertain').reasons, [{ path, rule: 'screenshotSource' }]);
  }
  commit({ 'app/test/image.png': 'a\0b', 'app/lib/home.dart': 'visible' });
  assert.deepEqual(check('pm_required').reasons, [
    { path: 'app/lib/home.dart', rule: 'product' },
    { path: 'app/test/image.png', rule: 'screenshotSource' },
  ]);
});

test('release text and notification paths need review', t => {
  const { commit, check } = fixture(t);
  commit({});
  for (const path of [
    'scripts/release/production.mjs', 'ops/release-guard/lib/notify.mjs',
    'scripts/release/MacAlerts.swift', '.github/workflows/release.yml',
    '.github/workflows/backup.yml', '.github/workflows/feedback-digest-watch.yml',
    '.github/workflows/play-listing.yml', '.github/workflows/production.yml',
    'ops/release-guard/api/approved.js', 'ops/release-guard/lib/submission.mjs',
  ]) {
    commit({ [path]: path });
    assert.deepEqual(check('pm_uncertain').reasons, [{ path, rule: 'publicOrLegal' }]);
  }
});

test('individual store and website capture inputs remain uncertain', t => {
  const { commit, check } = fixture(t);
  commit({});
  // Covers the fixtures in marketing/store-screenshots/market/source.mjs plus website and driver inputs.
  for (const path of [
    'app/test/household/market_listing_test.dart', 'app/test/list/market_site_screenshot_test.dart',
    'app/test/list/fake_repository.dart', 'app/test/household/switcher_harness.dart',
    'app/test/list/list_preview.dart', 'app/test/design/recording_art.dart',
    'app/test/design/market_fixture.dart', 'app/test/design/shell_harness.dart',
    'app/test_driver/paywall_review.dart', 'app/test_driver/main_marionette.dart',
    'app/test_driver/scripted_speech.dart', 'app/test_driver/new/probe_test.dart',
  ]) {
    commit({ [path]: path });
    assert.deepEqual(check('pm_uncertain').reasons, [{ path, rule: 'screenshotSource' }]);
  }
});

test('Release Guard public copy and listing plan need review even alongside internal tooling', t => {
  const { commit, check } = fixture(t);
  commit({});
  const internal = 'ops/release-guard/lib/ci.mjs';
  commit({ [internal]: 'initial' });
  check('pm_not_required');
  for (const name of ['lib/repair-pr.mjs', 'lib/record.mjs', 'lib/store-listing.json',
    'public/index.html', 'public/inbox.js', 'public/nested/page.html']) {
    const path = 'ops/release-guard/' + name;
    commit({ [path]: name });
    assert.deepEqual(check('pm_uncertain').reasons, [{ path, rule: 'publicOrLegal' }]);
  }
  check('pm_uncertain', 'HEAD~7');
});

test('unlisted scripts and docs each default to uncertain', t => {
  const { commit, check } = fixture(t);
  commit({});
  for (const path of [
    'scripts/web-fonts.sh', 'scripts/store-brands.ts', 'scripts/build.sh', 'scripts/new/tool.mjs',
    'scripts/ci-extra/run.sh', 'docs/onboarding/PLAN.md', 'docs/households/W2.md', 'docs/households/W3.md',
    'docs/new/CI.md', 'docs/new/data.json', 'docs/new.txt',
  ]) {
    commit({ [path]: path });
    assert.deepEqual(check('pm_uncertain').files, [path]);
  }
});

test('the Claude directory listing alone needs PM input', t => {
  const { commit, check } = fixture(t);
  const path = 'docs/connectors/claude-listing.md';
  commit({ [path]: 'previous listing' });
  commit({ [path]: 'updated listing' });
  assert.deepEqual(check('pm_required').reasons, [{ path, rule: 'product' }]);
});

test('mixed changes and binary ambiguity', t => {
  const { commit, check } = fixture(t);
  commit({});
  commit({ 'docs/CI.md': 'a', 'scripts/build.sh': 'b' });
  check('pm_uncertain');
  commit({ 'docs/CI.md': 'changed', 'app/lib/a': 'c' });
  check('pm_required');
  commit({ 'ops/blob': 'a\0b' });
  assert.equal(check('pm_uncertain').reasons[0].rule, 'binary');
  check('pm_required', 'HEAD~3');
});

test('both rename and copy paths, deletion and unusual filenames', t => {
  const { commit, check } = fixture(t);
  const old = 'app/lib/old\tname\n.dart';
  commit({ [old]: 'text', 'app/web/source': 'copy me' });
  commit({ [old]: null, 'docs/new': 'text' });
  assert.deepEqual(check('pm_required').files, [old, 'docs/new']);
  commit({ 'ops/copy': 'copy me' });
  assert.deepEqual(check('pm_required').files, ['app/web/source', 'ops/copy']);
  commit({ 'app/web/source': null });
  assert.deepEqual(check('pm_required').files, ['app/web/source']);
});

test('only head changes since the merge base count', t => {
  const { git, commit, check } = fixture(t);
  const fork = commit({ 'docs/CI.md': 'old' });
  const base = commit({ 'app/lib/b': 'base only' });
  git('checkout', '-q', '--detach', fork);
  const head = commit({ 'docs/CI.md': 'new' });
  assert.deepEqual(check('pm_not_required', base, head).files, ['docs/CI.md']);
});

test('missing refs, unrelated histories and empty diffs still report successfully', t => {
  const { git, commit, check } = fixture(t);
  const base = commit({});
  assert.equal(check('pm_uncertain', base).reasons[0].rule, 'empty_diff');
  assert.equal(check('pm_uncertain', 'missing').reasons[0].rule, 'diff_error');
  check('pm_uncertain', base, 'missing');
  git('checkout', '-q', '--orphan', 'other');
  commit({ 'docs/new': 'unrelated' });
  check('pm_uncertain', base);
});

test('bad usage exits nonzero', () => {
  for (const args of [[], ['--base', 'main', '--head', 'HEAD', '--pr', 'bad', '--json']]) {
    assert.equal(spawnSync(process.execPath, [cli, ...args]).status, 1);
  }
});
