import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import process from 'node:process';
import { existsSync, readFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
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
    const result = spawnSync(process.execPath, [cli, '--base', base, '--head', head, '--json'],
      { cwd, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.equal(report.mode, 'report_only');
    assert.equal(report.pm, pm);
    assert.deepEqual(report.record, {
      pr: null, head: head === 'missing' ? null : git('rev-parse', head), verdict: pm,
      complete: false,
    });
    assert.deepEqual(report.files, report.reasons.map(r => r.path).filter(Boolean));
    return report;
  }
  return { git, commit, check, cwd };
}

const groups = {
  internal: [
    'ops/release-guard/.gitignore', 'ops/release-guard/.vercelignore', 'ops/release-guard/lib/ci.mjs',
    'scripts/checks/auth-templates-no-draft-test.sh', 'scripts/checks/auth-templates-no-draft.sh',
    'scripts/ci/download-test.sh', 'scripts/ci/download.sh',
    'scripts/ci/impact.mjs', 'scripts/ci/impact.test.mjs', 'scripts/ci/mac/trust.mjs',
    'scripts/ci/mac/trust.test.mjs', 'scripts/ci/maven-central-mirror.init.gradle',
    'scripts/ci/maven-central-mirror.test.gradle', 'scripts/gates/gitleaks.sh',
    'scripts/release/internal.mjs', 'scripts/release/internal.test.mjs',
    'scripts/release/legal-check.mjs', 'scripts/release/legal-check.test.mjs',
    'scripts/release/legal-paths.mjs', 'scripts/release/pm-check.mjs',
    'scripts/release/pm-check.test.mjs', 'scripts/release/workflow_test.ts',
    'docs/AGENT_FIRST.md', 'docs/BACKUP.md', 'docs/BOT_MERGING.md',
    'docs/CI.md', 'docs/DEPLOY.md', 'docs/MAC_CI.md', 'docs/PM_CHECK.md',
    'docs/RELEASE_AUTOMATION.md', 'docs/TEST_FIXTURES.md', 'docs/VERIFICATION_ROADMAP.md',
  ],
  releasePolicyUncertain: ['docs/RELEASE.md'],
  product: ['docs/FOCUS.md', 'docs/BUSINESS_VALUES.md',
    'app/lib/list.dart', 'app/l10n/en.arb', 'app/lib/l10n/app.dart', 'site/content/index.md',
    'docs/connectors/claude-listing.md', 'docs/connectors/chatgpt-app.md', 'docs/screenshots/215/CAPTIONS.md',
    'marketing/post.md', 'marketing/store-screenshots/captions.yaml', 'marketing/store-listings/title.txt',
    'supabase/templates/invite.html', 'emails/src/welcome.tsx', 'mcp-proxy/public/index.html',
    'app/ios/Runner/Base.lproj/Main.storyboard', 'app/ios/HomeWidget/Localizable.xcstrings',
    'app/ios/Runner/InfoPlist.strings', 'app/ios/Runner/Localizable.stringsdict',
    'app/android/app/src/main/res/values/strings.xml', 'app/android/app/src/main/res/values-de/strings_widget.xml',
    'site/public/text', 'app/web/index.html', 'app/fastlane/metadata/en/title.txt',
    'app/test_driver/paywall_review.dart', 'app/test/core/store_listings_test.dart',
    'app/test/premium_test.dart', 'app/test/entitlements.dart', 'app/test/gating_test.dart',
    'supabase/functions/purchases/handler.ts', 'supabase/functions/_shared/premium.ts',
    'supabase/migrations/20261123100000_per_account_cap_and_gate.sql',
    '.github/workflows/revenuecat-delete.yml', '.github/workflows/paywall-shot.yml',
    'scripts/iap/product.ts', 'scripts/iap/apple_product.ts', 'scripts/iap/google_product.ts',
    'scripts/iap/integration-cutover.sql', 'e2e/tests/iap.ts', 'app/ios/Snacklist.storekit',
    'app/android/app/src/main/kotlin/com/snacklist/app/MainActivity.kt', 'app/ios/Runner/AppDelegate.swift',
    'docs/store/LISTING.md', 'docs/store/store-captions-assistants.md', 'design/studio/listing/copy.json',
    'ops/release-guard/lib/store-listing.json', 'nested/store-text/en.txt', 'docs/CHANGELOG.md',
    'scripts/release/changelog.mjs', 'app/test/release_notes.txt', 'releases/notes/en.md', 'RELEASE-NOTES.md',
    'releases/releases.json', 'releases/changelog/v.json', '.cursor/skills/verify-snacklist/features/FEATURES-FOR-WRITERS.md'],
  publicOrLegal: ['docs/ANALYTICS.md', 'docs/PRIVACY_DATA_MAP.md', 'docs/consent/a', 'docs/legal/b',
    'docs/MODERATION.md', 'docs/AUTH.md', 'docs/FEEDBACK.md', 'docs/HOME_WIDGETS.md', 'docs/NEW_NOTICE.md',
    'docs/EMAIL.md',
    'docs/guides/start.md', 'docs/STORE_SCREENSHOTS.md', 'docs/SIRI_SHORTCUT.md', 'docs/api/openapi.yaml',
    'docs/voice/SIRI_NATURAL_PHRASES.md', 'docs/ALEXA.md', 'docs/MCP.md', 'docs/WAITLIST.md',
    'scripts/release/record.mjs',
    'scripts/write-public-text.sh', 'scripts/store-screenshots.sh', 'scripts/hold-flip-draft.sh',
    'scripts/waitlist/invite.ts',
  ],
  screenshotSource: [
    'app/test/list/market_site_screenshot_test.dart', 'app/test/household/market_listing_test.dart',
    'app/test/feedback/feedback_screenshots_test.dart',
    'app/test/store_capture_test.dart', 'app/test/fixtures/data.json', 'app/test/list/item_targets.dart',
    'app/test/demo/fixture_test.dart', 'app/test/demo/harness_test.dart', 'app/test/demo/fake_test.dart',
    'app/test/terms.png', 'app/test/design/goldens/consent.txt', 'app/test/onboarding/screen_golden_test.dart',
    'app/test/settings/settings_test.dart', 'app/test/data/fixture.strings',
  ],
  unknown: ['site/scripts/build.js', 'supabase/config.toml', 'app/fastlane/Fastfile',
    'app/library/file', 'README.md', 'scripts/backup/restore.sh'],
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

test('flag settings use the merge base, ignoring note edits and key order', t => {
  const { git, commit, check } = fixture(t);
  const flags = value => commit({ 'releases/flags.json': JSON.stringify({ flags: value }) });
  commit({});
  const fork = flags({ beta: { rollout: 'testers', default: false, note: 'old' } });
  check('pm_required');
  const base = flags({ beta: { rollout: 'full', default: false } });
  git('checkout', '-q', '--detach', fork);
  const note = flags({ beta: { note: 'new', default: false, rollout: 'testers' } });
  check('pm_uncertain', base, note);
  const head = flags({ beta: { rollout: 'full', default: false } });
  check('pm_required', base, head);
  flags({ beta: { rollout: 'full', default: true } });
  check('pm_required');
  flags({});
  check('pm_required');
});

test('missing or unreadable flag versions conservatively require PM', t => {
  const { commit, check } = fixture(t);
  const path = 'releases/flags.json';
  commit({ [path]: '{"flags":{}}' });
  for (const value of ['{', '{"flags":[]}', 'invalid', '{"flags":{}}', null]) {
    commit({ [path]: value });
    check('pm_required');
  }
  commit({ 'docs/CI.md': 'moved' });
  commit({ 'docs/CI.md': null, [path]: 'moved' });
  check('pm_required');
});

test('required paths win on either side of a rename and on deletion', t => {
  const { commit, check } = fixture(t);
  for (const path of ['app/test/restore_flow.dart', 'archive/CHANGELOG.md', 'copy/store_text.txt']) {
    commit({ 'docs/CI.md': 'binary\0data' });
    commit({ 'docs/CI.md': null, [path]: 'binary\0data' });
    check('pm_required');
    commit({ [path]: null, 'docs/CI.md': 'binary\0data' });
    check('pm_required');
    commit({ [path]: 'fixed: visual restoration' });
    check('pm_required');
    commit({ [path]: null });
    check('pm_required');
  }
});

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
    'app/test_driver/main_marionette.dart',
    'app/test_driver/scripted_speech.dart', 'app/test_driver/new/probe_test.dart',
  ]) {
    commit({ [path]: path });
    assert.deepEqual(check('pm_uncertain').reasons, [{ path, rule: 'screenshotSource' }]);
  }
});

test('Release Guard public copy needs review even alongside internal tooling', t => {
  const { commit, check } = fixture(t);
  commit({});
  const internal = 'ops/release-guard/lib/ci.mjs';
  commit({ [internal]: 'initial' });
  check('pm_not_required');
  for (const name of ['lib/repair-pr.mjs', 'lib/record.mjs',
    'public/index.html', 'public/inbox.js', 'public/nested/page.html']) {
    const path = 'ops/release-guard/' + name;
    commit({ [path]: name });
    assert.deepEqual(check('pm_uncertain').reasons, [{ path, rule: 'publicOrLegal' }]);
  }
  check('pm_uncertain', 'HEAD~6');
});

test('release inputs and GitHub publishers cannot claim an internal exemption', t => {
  const { commit, check } = fixture(t);
  commit({});
  for (const path of [
    'scripts/gates/lint.sh', 'scripts/release/loc.mjs', 'scripts/release/loc.test.mjs',
    'scripts/release/quality.mjs', 'scripts/release/quality.test.mjs',
    'scripts/release/plan.sh', 'ops/release-guard/build.sh', 'ops/release-guard/lib/http.mjs',
    'ops/release-guard/lib/pulls.mjs', 'ops/release-guard/lib/merge-queue.mjs',
    'ops/release-guard/lib/withdraw.mjs', 'ops/release-guard/lib/github.mjs',
    'ops/release-guard/lib/lead-rehearsal.mjs', 'ops/release-guard/lib/lead-check.mjs',
    'scripts/ci/mac/service.mjs', 'scripts/ci/mac/receipt.mjs', 'scripts/release/lead-rehearsal.mjs',
    '.github/workflows/ci.yml', '.github/workflows/e2e.yml', '.github/workflows/add-sheet-timing.yml',
    '.github/workflows/posthog-flag-sync.yml', '.github/workflows/push-android-e2e.yml',
    '.github/workflows/supabase-deploy.yml',
  ]) {
    commit({ [path]: path });
    assert.deepEqual(check('pm_uncertain').files, [path]);
  }
});

// Exercise every tracked path losing its old directory exemption in one
// fixture. The separate positive cases above pin the reviewed exceptions.
test('no other tracked file inherits an exemption from its directory', t => {
  const areas = ['.github/workflows', 'ops', 'scripts/ci', 'scripts/gates', 'scripts/checks', 'scripts/release'];
  const tracked = execFileSync('git', ['ls-files', '-z', '--', ...areas], {
    cwd: fileURLToPath(new URL('../../', import.meta.url)), encoding: 'utf8',
  }).split('\0').filter(Boolean);
  const paths = tracked.filter(path => !groups.internal.includes(path));
  const { commit, check } = fixture(t);
  commit({});
  commit(Object.fromEntries(paths.map(path => [path, path])));
  const { files, reasons } = check('pm_required');
  assert.deepEqual(files.sort(), paths.sort());
  assert.deepEqual(reasons.filter(r => r.rule === 'internal'), []);
});

test('unlisted siblings of internal files and newly introduced paths need review', t => {
  const { commit, check } = fixture(t);
  commit({});
  const paths = [
    '.github/workflows/new.yml', 'scripts/ci/mac/new.mjs', 'scripts/gates/new.sh',
    'scripts/checks/check.ts', 'scripts/release/new.mjs', 'ops/tool', 'ops/release-guard/lib/new.mjs',
    'scripts/release/pm-check.mjs.bak', 'scripts/release/nested/pm-check.mjs',
  ];
  commit(Object.fromEntries(paths.map(path => [path, path])));
  assert.deepEqual(check('pm_uncertain').reasons, paths.sort().map(path => ({ path, rule: 'unknown' })));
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

test('late NUL bytes prevent internal exemptions on either side of the diff', t => {
  const { commit, check } = fixture(t);
  const path = 'docs/BACKUP.md';
  const binary = 'a'.repeat(100_000) + '\0';
  commit({});
  for (const content of [binary, 'plain text', binary, null]) {
    commit({ [path]: content });
    assert.deepEqual(check('pm_uncertain').reasons, [{ path, rule: 'binary' }]);
  }
  commit({ 'docs/FOCUS.md': binary, 'docs/RELEASE.md': 'release notes' });
  check('pm_required');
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

test('without --pr the record keeps the checked SHA but is incomplete', t => {
  const { commit, cwd } = fixture(t);
  const base = commit({});
  const head = commit({ 'docs/CI.md': 'internal' });
  const result = execFileSync(process.execPath, [cli, '--base', base, '--head', head, '--json'], { cwd });
  assert.deepEqual(JSON.parse(result).record, { pr: null, head, verdict: 'pm_not_required', complete: false });
});

function recording(t, failure = '', path = 'docs/CI.md') {
  const { cwd, commit, git } = fixture(t);
  const base = commit({});
  const head = commit({ [path]: 'internal' });
  git('checkout', '-q', '--detach', base);
  writeFileSync(join(cwd, 'gh'), `#!/bin/sh
set -eu
[ "$*" = "pr view 42 --json headRefOid --repo trost-systems/snacklist" ] || exit 2
echo lookup >> calls
case "$FAILURE" in
  github) echo 'lookup ##[error] untrusted' >&2; exit 1 ;;
  mismatch) echo '{"headRefOid":"other"}'; exit ;;
  moved) if [ "$(wc -l < calls)" -gt 1 ]; then echo '{"headRefOid":"new"}'; exit; fi ;;
esac
printf '{"headRefOid":"%s"}' "$PM_HEAD"
`, { mode: 0o755 });
  mkdirSync(join(cwd, 'pm-uploader/dist/upload'), { recursive: true });
  writeFileSync(join(cwd, 'pm-uploader/dist/upload/index.js'), `
    const fs = require('node:fs');
    const env = process.env;
    if (env.INPUT_NAME !== 'pm-check-123-2' || env.INPUT_OVERWRITE !== 'false') process.exit(2);
    fs.copyFileSync(env.INPUT_PATH, 'uploaded');
    if (env.FAILURE === 'upload') { console.error('upload ##[error] untrusted'); process.exit(1); }
    if (env.FAILURE !== 'no-id') fs.writeFileSync(env.GITHUB_OUTPUT, 'artifact-id<<end\\n77\\nend\\n');
  `);
  const env = { ...process.env, PATH: cwd + ':' + process.env.PATH, FAILURE: failure,
    GITHUB_EVENT_NAME: 'pull_request_target', GITHUB_RUN_ID: '123', GITHUB_RUN_ATTEMPT: '2',
    ACTIONS_RUNTIME_TOKEN: 'mock', PM_PR: '42', PM_HEAD: head };
  const args = failure ? ['--base', failure === 'diff' ? 'missing' : base, '--head', head, '--pr', '42', '--json'] : [];
  const result = spawnSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8', env });
  return { result, head, uploaded: join(cwd, 'uploaded'), calls: readFileSync(join(cwd, 'calls'), 'utf8') };
}

test('the protected action verifies twice and records the exact PR report before success', t => {
  const { result, head, uploaded, calls } = recording(t);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(calls, 'lookup\nlookup\n');
  const saved = JSON.parse(readFileSync(uploaded, 'utf8'));
  assert.deepEqual(saved.files, ['docs/CI.md']);
  assert.deepEqual(saved.record, { pr: 42, head, verdict: 'pm_not_required', complete: true });
});

test('the workflow keeps command-shaped filenames in the artifact only', t => {
  const path = 'notes/prefix##[error]untrusted.md';
  const { result, uploaded } = recording(t, '', path);
  assert.equal(result.status, 0);
  assert.equal(result.stdout, '');
  assert.equal(result.stderr, '');
  const saved = JSON.parse(readFileSync(uploaded, 'utf8'));
  assert.deepEqual(saved.files, [path]);
  assert.deepEqual(saved.reasons, [{ path, rule: 'unknown' }]);
});

test('PR runs fail closed on mismatched or moving heads, lookup, diff and upload errors', t => {
  for (const failure of ['mismatch', 'moved', 'github', 'diff', 'upload', 'no-id']) {
    const { result, uploaded } = recording(t, failure);
    assert.equal(result.status, 1, failure);
    assert.equal(result.stdout, '');
    assert.equal(result.stderr, 'PM recording failed.\n', failure);
    assert.equal(existsSync(uploaded), ['upload', 'no-id'].includes(failure), failure);
  }
});
