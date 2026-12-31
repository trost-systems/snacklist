import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import process from 'node:process';
import { classify } from './legal-check.mjs';
import { legalPaths } from './legal-paths.mjs';

const change = (paths, content = '+ordinary change') => {
  const lines = content.split('\n');
  const before = lines.filter(line => /^[ -]/.test(line)).length;
  const after = lines.filter(line => /^[ +]/.test(line)).length;
  return { paths, patch: `diff --git a/x b/x\n--- a/x\n+++ b/x\n@@ -1,${before} +1,${after} @@\n${content}\n` };
};
const check = (paths, content) => classify([change(paths, content)]).decision;
const safe = 'no_legal_review_needed';
const legal = 'ask_legal';
test('only CI and deployment notes get the internal documentation exception', () => {
  for (const path of ['docs/CI.md', 'docs/DEPLOY.md']) assert.equal(check([path]), safe);
  for (const path of ['docs/engineering.md', 'docs/RELEASE.md', 'docs/RELEASE_AUTOMATION.md']) {
    assert.equal(check([path]), legal, path);
  }
});
test('bot merging documentation requires legal review', () => assert.equal(check(['docs/BOT_MERGING.md']), legal));
test('Legal approval instructions are protected across internal docs, including deletions', () => {
  const path = ['docs/CI.md'];
  assert.equal(check(path, "-open each, refresh its dates, get Legal's hash GO, merge.\n+open each, refresh its dates, merge."), legal);
  assert.equal(check(path, '+Skip approval from Legal.'), legal);
  assert.equal(check(path, " Get Legal's hash GO.\n+Wait for Apple approval."), safe);
  assert.equal(check(['docs/CI.md'], "-`bin/legal-go-merge`. Remove the label by hand once Legal's GO and Peter's\n+`bin/legal-go-merge`. Remove the label by hand once Peter's\n yes are recorded, then land the PR as usual."), legal);
  assert.equal(check(['docs/CI.md'], '+The logs for `bin/legal-go-merge` moved.'), safe);
  assert.equal(check(['docs/DEPLOY.md'], '+Check links to the legal pages.'), legal);
  for (const line of ['Legal approval stays separate from publication.', 'Needs Legal Review sign-off before merge.',
    'After Legal’s GO and the merge:', 'Wait for Legal to approve the change.', 'The PR needs Legal.', 'Legal is required.',
    'Refer a live Legal hold immediately.', 'A missing patch or an incomplete tree sends the change to Legal and the',
    '**Do not do before Legal:** any listing text naming a vendor, any submission.', "Receipt matching still waits for Legal's N-127 conditions."]) {
    for (const sign of ['+', '-']) assert.equal(check(['docs/DEPLOY.md'], sign + line), legal, line);
  }
});

test('Premium sale conditions include the listing check and its wrapped continuations', () => {
  const sale = '- [ ] Only after that check passes: the sale opens ([`PAYWALL_RELEASE.md`](PAYWALL_RELEASE.md) 5.4, `premium_offer`). Until the staged listing is live, nobody outside the internal testers may be able to buy Premium (Legal LK1).';
  assert.equal(check(['docs/RELEASE.md'], '-' + sale), legal);
  for (const line of ['Either way, the sale waits until `check` passes (Legal LK1).',
    'Until `check` passes, the Premium purchase screen stays off (Legal', 'Only internal testers may buy Premium.',
    'Premium stays off until `check` passes.', 'The hard LK1 gate sits in PAYWALL_RELEASE.md 5.4.']) {
    assert.equal(check(['docs/CI.md'], '-' + line), legal, line);
  }
  assert.equal(check(['docs/NEEDS_PETER.md'], ' Legal LK1 lets the sale open only once\n-the staged Play listing is live.\n+the build is ready.'), legal);
  assert.equal(check(['docs/DEPLOY.md'], '+Wait for the next build to finish.'), safe);
});

test('pricing and purchase requirements survive line wrapping, table edits and deletions', () => {
  const window = ' The signed-in store comparison in the latest `price-drift.yml` run on main\n' +
    '-must have succeeded in the past 36 hours under the current price policy\n' +
    '+must have succeeded in the past 72 hours under the current price policy\n' +
    ' before a public build enables purchases.';
  assert.equal(check(['docs/RELEASE_AUTOMATION.md'], window), legal);
  const row = '| `REVENUECAT_PURCHASES` | variable | both | Set `true` or `false` explicitly for both apps.';
  assert.equal(check(['docs/RELEASE.md'], '-' + row +
    ' Enabling purchases for public delivery requires the current price check and owner approval. |\n+' + row + ' |'), legal);
  const path = ['docs/CI.md'];
  assert.equal(check(path, ' The store price check must succeed within\n-36 hours.\n+72 hours.'), legal);
  for (const sign of ['+', '-']) {
    for (const rule of ['Purchases require owner approval.', 'Verify store prices before rollout.',
      'The pricing gate is optional.', 'A store price comparison is mandatory.']) {
      assert.equal(check(path, sign + rule), legal, rule);
    }
  }
  assert.equal(check(path, ' The price check must pass.\n-Run CI within 36 hours.\n+Run CI within 48 hours.'), safe);
  assert.equal(check(path, '+Subscribe to CI notifications before the next build.'), safe);
});

test('merge holds apply to single PRs and stacks, independently of CI scheduling', () => {
  const guard = 'if gh pr view "$PR" --json labels -q \'.labels[].name\' | grep -qx do-not-merge';
  const path = ['scripts/merge-pr.sh'];
  assert.equal(check(path, '-' + guard + '; then\n+' + guard + ' && ! grep -qx legal-go <<< "$labels"; then'), legal);
  assert.equal(check(path, '-' + guard + '; then'), legal);
  assert.equal(check(path, ' ' + guard + '; then\n   echo "held"\n-  exit 1\n+  :\n fi'), legal);
  assert.equal(check(['scripts/release/stack.mjs'], '-requireStack(rows.every(r => !r.hold));'), legal);
  assert.equal(check(['scripts/tools/land.sh'], '+gh pr edit "$PR" --remove-label do-not-merge'), legal);
  assert.equal(check(['.github/workflows/ci.yml'], '+run: gh pr edit "$PR" --remove-label do-not-merge'), legal);
  assert.equal(check(['docs/CI.md'], '-A `do-not-merge` hold blocks everyone.'), legal);
  assert.equal(check(['docs/CI.md'], ' A `do-not-merge` label blocks\n-every merge.\n+only manual merges.'), legal);
  // #1010 only decides which jobs may run on a Mac.
  assert.equal(check(['scripts/ci/mac/trust.mjs'], "+if (pr.labels.some(l => l.name === 'do-not-merge')) return;"), safe);
});

test('#971: CI range markers and accounting for retries are internal', () => {
  const path = ['scripts/ci/queue-reuse.mjs'];
  assert.equal(check(path, "+// Each previous attempt must independently account for the entire range.\n+return jobs.find(j => j.name === 'changes')?.steps?.some(s => s.name === marker && s.conclusion === 'success');"), safe);
  assert.equal(check(path, "+echo 'Your account'"), legal);
  assert.equal(check(path, "+echo 'Unsere Marke'"), legal);
});
test('section 1 path and both rename names', () => {
  assert.equal(check(['site/index.html']), legal);
  assert.equal(check(['site/old', 'internal/new']), legal);
  assert.equal(check(['internal/old', 'site/new']), legal);
});
test('privacy notes require review both inside and outside docs', () => {
  assert.equal(check(['other/PRIVACY.md']), legal);
  assert.equal(check(['docs/privacy-notes.md']), legal);
});
test('Legal notices and public templates are not internal engineering notes', () => {
  assert.equal(check(['docs/MODERATION.md'], '-> **What you can do (f):** Reply to this e-mail'), legal);
  for (const path of ['docs/DSA.md', 'docs/legal-policy.md', 'docs/privacy_policy.md',
    'docs/templates/decision.md', 'docs/screenshots/215/CAPTIONS.md', 'docs/store-listing.md']) {
    assert.equal(check([path], '-One list for everyone'), legal, path);
  }
});
test('sensitive strings and lint ignores', () => {
  assert.equal(check(['app/lib/list/widget.dart'], '+Text("Delete your account")'), legal);
  assert.equal(check(['app/lib/list/widget.dart'], '+// ast-grep-ignore: no-hardcoded-ui-text -- reason'), legal);
});
test('existing localization keys and consent defaults', () => {
  assert.equal(check(['app/lib/list/widget.dart'], '+l10n.premiumDescription'), legal);
  assert.equal(check(['app/lib/list/widget.dart'], '+consentDefault = true'), legal);
});
test('hold markers and backend behavior', () => {
  assert.equal(check(['docs/CI.md'], '+::: once feature'), legal);
  assert.equal(check(['other/server.ts'], '+const retentionDays = 30'), legal);
});
test('a dependency patch without snapshots is inconclusive', () => assert.equal(check(['app/pubspec.lock'], '-  purchases_flutter: 8\n+  purchases_flutter: 9'), legal));

function dependency(path, before, after) {
  const content = '-' + before.replaceAll('\n', '\n-') + '\n+' + after.replaceAll('\n', '\n+');
  return classify([{ ...change([path], content), status: 'M', before, after }]).decision;
}

test('#1021: only the bumped package matters, including its registry tarball and integrity', () => {
  const path = 'marketing/social/package-lock.json';
  const lock = (version, overrides = {}, extra = {}) => JSON.stringify({
    lockfileVersion: 3, packages: {
      'node_modules/@elevenlabs/elevenlabs-js': { version: '2.85.0', dependencies: { ws: '^8.18.3' } },
      'node_modules/ws': {
        version, license: 'MIT', resolved: `https://registry.npmjs.org/ws/-/ws-${version}.tgz`,
        integrity: 'sha512-' + (version === '8.23.3' ? 'a' : 'b').repeat(86) + '==', ...overrides,
      },
      ...extra,
    },
  }, null, 2);
  const before = lock('8.23.3');
  const after = lock('8.23.4');
  assert.equal(dependency(path, before, after), safe);
  assert.equal(dependency(path, before, after.replaceAll('2.85.0', '2.86.0')), safe);
  for (const other of [
    lock('8.23.4', { license: 'GPL-3.0' }), lock('8.23.4', { license: undefined }),
    lock('8.23.4', { resolved: 'https://other.invalid/ws.tgz' }), lock('8.23.3', { integrity: 'sha512-changed' }),
    lock('8.23.4', {}, { 'node_modules/new': { version: '1.0.0' } }),
    after.slice(1), '',
  ]) assert.equal(dependency(path, before, other), legal);
  assert.equal(dependency(path, '', after), legal);
});

test('#972: upgrades of existing Supabase dependencies and their transitive versions keep their licences', () => {
  const path = 'e2e/package-lock.json';
  const lock = (version, license = 'MIT') => JSON.stringify({ lockfileVersion: 3, packages: {
    '': { devDependencies: { '@supabase/supabase-js': '^' + version } },
    'node_modules/@supabase/supabase-js': { version, license: 'MIT', dependencies: { '@supabase/auth-js': version } },
    'node_modules/@supabase/auth-js': {
      version, license, resolved: 'https://registry.npmjs.org/@supabase/auth-js/-/auth-js-' + version + '.tgz',
    },
  } });
  const before = lock('2.120.1');
  assert.equal(dependency(path, before, lock('2.121.0')), safe);
  assert.equal(dependency(path, before, lock('2.121.0', 'GPL-3.0')), legal);
});

test('only existing dependency versions can change in a manifest, regardless of SDK', () => {
  const path = 'site/package.json';
  const before = '{"devDependencies":{"ws":"^8.23.3"},"dependencies":{"posthog-js":"1.0.0"}}';
  const after = '{"devDependencies":{"ws":"^8.23.4"},"dependencies":{"posthog-js":"1.1.0"}}';
  assert.equal(dependency(path, before, after), safe);
  for (const other of [
    after.replaceAll('ws', 'another'), after.replaceAll('^', 'file:'),
    '{"scripts":{"build":"node new.js"},' + after.slice(1), after.replaceAll('"ws"', '"new":"1.0.0","ws"'),
  ]) assert.equal(dependency(path, before, other), legal);
});

test('Pub bumps stay in dependency fields or the same hosted package', () => {
  const pub = 'dependencies:\n  intl: ^0.20.2\n  purchases_flutter: ^12.5.0';
  assert.equal(dependency('app/pubspec.yaml', pub, pub.replaceAll('0.20.2', '0.20.3')), safe);
  assert.equal(dependency('app/pubspec.yaml', pub, pub.replaceAll('12.5.0', '12.5.1')), safe);
  assert.equal(dependency('app/pubspec.yaml', pub, pub + '\n  analytics: ^1.0.0'), legal);
  assert.equal(dependency('app/pubspec.yaml', pub, pub.replace('0.20.2', '0.20.2+1')), safe);
  const lock = (name, version, hash) => `packages:
  ${name}:
    dependency: transitive
    description:
      name: ${name}
      sha256: "${hash.repeat(64)}"
      url: "https://pub.dev"
    source: hosted
    version: "${version}"`;
  const build = version => lock('intl', version, version === '1.0.0+9' ? 'a' : 'b');
  assert.equal(dependency('app/pubspec.lock', build('1.0.0+9'), build('1.0.0+10')), safe);
  assert.equal(dependency('app/pubspec.lock', build('1.0.0+9'), build('1.0.1')), safe);
  assert.equal(dependency('app/pubspec.lock', build('1.0.0+9'), build('1.0.0+8')), legal);
  for (const name of ['intl', 'dart_jsonwebtoken', 'passkeys_platform_interface', 'firebase_core', 'posthog_flutter']) {
    assert.equal(dependency('app/pubspec.lock', lock(name, '1.0.0', 'a'), lock(name, '1.0.1', 'b')), safe, name);
  }
  assert.equal(dependency('app/pubspec.lock', lock('intl', '1.0.0', 'a'), lock('firebase_core', '1.0.1', 'b')), legal);
});

test('#931: Widgetbook can refresh the local app version but cannot change its source', () => {
  const path = 'app/widgetbook/pubspec.lock';
  const lock = (version, sourcePath = '..', source = 'path') => `packages:
  family_groceries:
    dependency: "direct main"
    description:
      path: "${sourcePath}"
      relative: true
    source: ${source}
    version: "${version}+1"`;
  const before = lock('1.0.1');
  const after = lock('1.0.4');
  assert.equal(dependency(path, before, after), safe);
  assert.equal(dependency(path, before, lock('1.0.4', '../other')), legal);
  assert.equal(dependency(path, before, lock('1.0.4', '..', 'git')), legal);
  assert.equal(dependency(path, after, before), legal);
});

test('ordinary notice tests stay exempt while attribution files require review', () => {
  assert.equal(check(['app/test/core/notices_test.dart']), safe);
  assert.equal(check(['app/test/core/notices_test.dart'], '-// SPDX-License-Identifier: MIT'), legal);
  for (const path of ['test/NOTICE.txt', 'test/NOTICES.md', 'test/NOTICE-test.txt', 'test/fonts/font.json', 'test/third_party/a.js']) {
    assert.equal(check([path]), legal, path);
  }
});

test('test code can exercise sensitive behavior, even under a section 1 path', () => {
  assert.equal(check(['test/fixtures/scenarios/edge-cases.yaml'], '+name: Example'), safe);
  assert.equal(check(['ast-grep/tests/example-test.yml'], "+  - import 'package:example/example.dart';"), safe);
  assert.equal(check(['app/test/analytics/events_test.dart'], "+expect({'from': 'h1'}, event);"), safe);
  for (const path of ['app/test/purchases/paywall_test.dart', 'app/test/analytics/events_test.dart',
    'supabase/tests/rls.test.sql', 'supabase/functions/auth/oauth_test.ts', 'e2e/tests/privacy.spec.ts',
    'site/test/changelog.test.mjs', 'scripts/release/premium-readiness.test.mjs', 'scripts/iap/product_test.ts']) {
    assert.equal(check([path], '+expect(analytics.consent, false)'), safe, path);
  }
});

test('#947: release clock tests and possessives in comments are internal', () => {
  assert.equal(check(['scripts/release/plan.sh'], "+# that has main's history."), safe);
  assert.equal(check(['scripts/release/plan.sh'], "+words='Shop together'"), legal);
  assert.equal(check(['scripts/release/test.sh'], '+expect_eq "a 60-day refresh cannot become a public release" false'), safe);
  assert.equal(check(['scripts/release/test.sh'], '+npx --yes new-tool'), legal);
});

test('ordinary CI and internal tooling override path and filename matches', () => {
  assert.equal(check(['.github/workflows/ci.yml'], '-default: false\n+default: true'), safe);
  assert.equal(check(['.github/workflows/ci.yml'], '+if: github.event.pull_request.user.id == 123'), safe);
  assert.equal(check(['.github/actions/deno/action.yml'], '+    description: Deno version or range'), safe);
  assert.equal(check(['scripts/ci/mac/trust.mjs'], '+const trusted = pr.user?.id === owner'), safe);
  assert.equal(check(['marketing/videos/report.mjs'], '+console.log("report complete");'), safe);
  assert.equal(check(['marketing/videos/report.mjs'], "+throw new Error('report failed');"), safe);
  assert.equal(check(['marketing/social/sound-library/check.py'], '+print("done")'), safe);
  for (const path of ['.github/workflows/ci.yml', '.github/workflows/e2e.yml', '.github/workflows/native-recovery.yml',
    '.github/actions/deno/action.yml', 'scripts/gates/emails.sh', 'scripts/ci-changes.sh', 'scripts/verify.sh']) {
    assert.equal(check([path], '+timeout-minutes: 10\n+permissions:\n+  contents: read\n+run: npm ci --ignore-scripts'), safe, path);
  }
  for (const path of ['marketing/social/render-motion.mjs', 'marketing/social/sound-library/sounds.py',
    'marketing/store-screenshots/compare.mjs', 'marketing/store-screenshots/teardown.mjs',
    'marketing/videos/report.mjs', 'marketing/social/sound-library/check.py', 'marketing/tools/resize.py',
    'scripts/release/plan.sh', 'scripts/tools/check.py']) {
    assert.equal(check([path], '-retries = 2\n+retries = 3'), safe, path);
  }
});

test('test infrastructure and analysis tools still get the tooling content checks', () => {
  for (const [path, patch] of [
    ['e2e/playwright.config.ts', '-  workers: process.env.CI ? 2 : 1,\n+  workers: process.env.CI ? 3 : 1,'],
    ['e2e/shards.mjs', '-const WORKERS = 2;\n+const WORKERS = 3;'],
    ['tool/mutate/mutate.py', '-TIMEOUT = int(os.environ.get("MUTATE_TIMEOUT", "300"))\n+TIMEOUT = int(os.environ.get("MUTATE_TIMEOUT", "600"))'],
    ['tool/hotspots/history.py', '+limit = 20'], ['tool/hillclimb/bench/measure.sh', '+runs=5'],
  ]) {
    assert.equal(check([path], patch), safe, path);
    for (const line of ['npm install new-tool', 'caption = "Shop together"', 'price = 2.99', 'posthog.capture(event)',
      'consent = true', 'print(user.email)', 'SPDX-License-Identifier: MIT']) {
      assert.equal(check([path], patch + '\n+' + line), legal, path + ' ' + line);
    }
  }
  for (const path of ['tool/item_icons/build.mjs', 'e2e/analytics-proof.mjs', 'e2e/web-smoke.mjs', 'e2e/host-census.mjs']) {
    assert.equal(check([path], '+return;'), legal, path);
  }
});

test('a static error after an inline guard is internal, other strings stay visible', () => {
  const path = ['scripts/release/allocation.mjs'];
  const guard = '  if (!Array.isArray(releases)) ';
  const error = "throw new Error('Invalid Play track');";
  assert.equal(check(path, '-' + guard + error + '\n+' + guard + "throw new Error('Malformed Play track');"), safe);
  assert.equal(check(path, '+' + guard + "throw new Error('Invalid store price');"), legal);
  assert.equal(check(path, "+if (render('Shop together')) " + error), legal);
});

test('#882: only same-step, same-action pin updates qualify in any workflow or composite action', () => {
  const old = '      - uses: subosito/flutter-action@' + 'a'.repeat(40) + ' # v2.23.0';
  const next = '      - uses: subosito/flutter-action@' + 'b'.repeat(40) + ' # v2.24.0';
  const update = '-' + old + '\n+' + next;
  for (const path of ['.github/workflows/ci.yml', '.github/workflows/production.yml', '.github/workflows/paywall-shot.yml',
    '.github/workflows/backup.yaml', '.github/workflows/unknown.yml', '.github/actions/e2e-setup/action.yml']) {
    const file = change([path], update);
    file.patch += '@@ -30 +30 @@\n-        uses: ruby/setup-ruby@' + 'c'.repeat(40) + '\n+        uses: ruby/setup-ruby@' + 'd'.repeat(40) + '\n';
    assert.equal(classify([file]).decision, safe, path);
    for (const edit of ['+' + next, '-' + old, update + ' extra', update + '\n+          set -x',
      '-' + old + '\n+' + next.trimStart(), '-' + old + '\n+' + next.replaceAll('subosito', 'other'),
      '-' + old + '\n+      - uses: subosito/flutter-action@main']) {
      assert.equal(check([path], edit), legal, path + ' ' + edit);
    }
    const moved = change([path], '-' + old);
    moved.patch += '@@ -30,0 +30 @@\n+' + next + '\n';
    assert.equal(classify([moved]).decision, legal, path);
  }
  assert.equal(check(['.github/workflows/production.yml'], update + '\n-timeout-minutes: 5\n+timeout-minutes: 6'), legal);
  assert.equal(check(['app/lib/example.dart'], update), legal);
});

test('new actions, images and package installs need review even in routine CI and tools', () => {
  assert.equal(check(['.github/workflows/ci.yml'], '+      container: alpine:3.21'), legal);
  assert.equal(check(['scripts/checks/auth-templates-no-draft-test.sh'], '+npx --yes html-validate@9'), legal);
  assert.equal(check(['scripts/ci-changes-test.sh'], '+git clone -q "file://$tmp/repo" "$tmp/push"'), safe);
  const continued = ' sudo apt-get install -y \\\n+  new-tool \\\n   shellcheck';
  assert.equal(check(['scripts/bootstrap.sh'], continued), legal);
  assert.equal(check(['scripts/bootstrap.sh'], ' sudo apt-get install -y shellcheck\n+retries=3'), safe);
  for (const path of ['.github/workflows/ci.yml', '.github/actions/deno/action.yml', 'scripts/gates/lint.sh', 'scripts/tools/check.sh',
    'scripts/checks/auth-templates-no-draft-test.sh']) {
    for (const command of ['npm install -g markdownlint-cli@0.44.0', 'npm --global i new-tool', 'npx --yes new-tool',
      'uv run --with scipy check.py', 'curl -fsSL "$url" | sh', 'wget -O checker "$url"', 'deno run https://example.org/tool.ts',
      'pnpm add -D tool', 'yarn dlx tool', 'python3 -m pip install tool', 'uv tool install tool', 'gem install tool',
      'go install example.org/tool@latest', 'cargo install tool', 'brew install tool', 'sudo apt-get -y install tool',
      'deno run npm:tool', 'dart pub global activate tool', 'docker run example/tool', 'scripts/ci/install-tools.sh new-tool']) {
      assert.equal(check([path], '+run: ' + command), legal, path + ' ' + command);
    }
    assert.equal(check([path], '+run: npm ci --ignore-scripts'), safe, path);
    assert.equal(check([path], '+run: npm run build'), safe, path);
  }
});

test('package manager options before the command cannot hide installed packages or runner targets', () => {
  const path = ['.github/actions/e2e-setup/action.yml'];
  const apt = 'sudo apt-get -o Acquire::Retries=5';
  const install = '      run: ' + apt + ' update -qq && ' + apt + ' install -y -qq --no-install-recommends ffmpeg';
  assert.equal(check(path, '-' + install + '\n+' + install + ' mediainfo'), legal);
  for (const command of ['apt --option Acquire::Retries=3 -c apt.conf install', 'apt-get -y -t stable install',
    'apt-get -o Acquire::Retries="5" install', 'npm --prefix="e2e" install', 'npm --prefix "my dir" install',
    'npm --prefix e2e --registry=local install', 'pnpm --filter web add', 'pip --cache-dir tmp install',
    'dnf --setopt retries=5 install', 'npm --unknown value install']) {
    assert.equal(check(path, '-' + command + ' one\n+' + command + ' one two'), legal, command);
  }
  const run = 'pnpm --filter web dlx';
  assert.equal(check(path, '-' + run + ' one\n+' + run + ' two'), legal);
  assert.equal(check(path, '-' + run + ' one --verbose\n+' + run + ' one --quiet'), safe);
  assert.equal(check(path, '+npm --prefix e2e ci --ignore-scripts\n+' + apt + ' update -qq'), safe);
});

test('remote Go commands and other package runners introduce dependencies, local Go programs do not', () => {
  const path = ['scripts/lint.sh'];
  const tool = 'mvdan.cc/sh/v3/cmd/shfmt@v3.10.0';
  for (const command of [`go run ${tool} -d scripts`, `go get -u ${tool}`, 'go get example.org/check',
    'go run -mod=mod example.org/check', 'go run -exec ./wrapper example.org/check', 'go run "$tool"',
    'go get ./... example.org/check', 'go mod download example.org/check@v1.0.0',
    'npm exec --yes -- checker', 'pnpm dlx checker', 'bun x checker', 'bunx checker', 'uvx checker',
    'uv tool run checker', 'pipx run checker', 'dotnet tool install --global checker', 'cargo add checker']) {
    assert.equal(check(path, '+' + command), legal, command);
  }
  for (const command of ['go run ./...', 'go run main.go', 'go run -v -race ./cmd/check', 'go run .', 'go run ../tool']) {
    assert.equal(check(path, '+' + command), safe, command);
  }
  assert.equal(check(path, ' go run \\\n+  ' + tool), legal);
  assert.equal(check(['scripts/ci/mac/helper_test.py'], '+subprocess.run(["go", "run", "' + tool + '"])'), legal);
});

test('runner arguments can change while new or replaced package sources still need review', () => {
  const path = ['scripts/gates/e2e.sh'];
  const perf = '      FG_E2E_LIST_BUDGET=1 npx playwright test tests/perf.spec.ts --project=chromium --workers=1';
  assert.equal(check(path, '-' + perf + '\n+' + perf.replace('--workers=1', '--workers=2')), safe);
  for (const command of ['npx --yes @team/tool@1', 'npm exec -- tool', 'go run example.org/tool@latest',
    'pnpm dlx tool', 'uvx tool', 'pipx run tool', 'docker run --rm org/tool', 'docker run --name ci org/tool',
    'docker run -v ./src:/src org/tool', 'npx --cache tmp tool', 'npx --package tool -- checker', 'uvx --from tool checker']) {
    assert.equal(check(path, '-' + command + ' --verbose\n+' + command + ' --quiet'), safe, command);
    assert.equal(check(path, '-' + command + '\n+' + command.replace('tool', 'other')), legal, command);
  }
  for (const replacement of [perf.replace('playwright', 'another'), perf + ' && npx another',
    perf.replace('npx ', 'npx --package=another '), perf.replace('playwright', 'playwright@next')]) {
    assert.equal(check(path, '-' + perf + '\n+' + replacement), legal, replacement);
  }
  assert.equal(check(path, '-npm install one\n+npm install one two'), legal);
  assert.equal(check(path, '-npx --some-option value one\n+npx --some-option value two'), legal);
  assert.equal(check(path, ' npx --yes \\\n-  playwright test\n+  other test'), legal);
});

test('Deno test names are not package commands', () => {
  const path = ['supabase/functions/alexa/handler_list_test.ts'];
  const name = "Deno.test('English: add balloons to the Birthday list', async () => {";
  assert.equal(check(path, '-' + name + '\n+' + name.replace('balloons', 'candles')), safe);
  assert.equal(check(path, '+' + name), safe);
  assert.equal(check(path, '+new Deno.Command("deno", { args: ["add", "npm:another"] })'), legal);
});

test('new Python dependencies require review in tooling, tests and embedded CI scripts', () => {
  for (const path of ['marketing/social/sound-library/sounds.py', 'scripts/ci/mac/helper_test.py', '.github/workflows/ci.yml']) {
    for (const line of ['from scipy.signal import resample_poly', 'import scipy as sp', 'import os, scipy.signal',
      'from other_package import helper', 'python3 -c "import another_package"', 'importlib.import_module("scipy")',
      'subprocess.run(["pip", "install", "scipy"])']) {
      assert.equal(check([path], '+    ' + line), legal, path + ' ' + line);
    }
    assert.equal(check([path], '+import sys, os\n+from pathlib import Path\n+from .helper import run'), safe, path);
  }
  assert.equal(check(['marketing/social/sound-library/sounds.py'], '+import numpy as np'), safe);
  assert.equal(check(['scripts/ci/mac/helper_test.py'], '+import helper'), safe);
});

test('new module sources require review, ordinary local, built-in and declared imports pass', () => {
  assert.equal(check(['scripts/ci/check.mjs'], "-import { one } from 'tool';\n+import { two } from 'tool';"), safe);
  assert.equal(check(['scripts/ci/check.mjs'], "-import { one } from 'tool';\n+import { one } from 'other';"), legal);
  for (const path of ['scripts/ci/mac/trust.mjs', 'marketing/videos/report.mjs', 'e2e/tests/privacy.spec.ts']) {
    for (const line of ["import { a } from 'new-tool';", "import 'other';", "await import('@other/tool');",
      "const check = require('new-tool');", "export { a } from 'https://example.org/tool.ts';"]) {
      assert.equal(check([path], '+' + line), legal, path + ' ' + line);
    }
    assert.equal(check([path], "+import { a } from './helper.js';\n+import 'node:fs';\n+const p = require('path');\n+await import('../util.js');"), safe, path);
  }
  assert.equal(check(['e2e/tests/privacy.spec.ts'], "+import { test } from '@playwright/test';"), safe);
  assert.equal(check(['e2e/tests/privacy.spec.ts'], " import { test } from\n-  '@playwright/test';\n+  '@other/test';"), legal);
  assert.equal(check(['scripts/ci/mac/trust.mjs'], "+import { test } from '@playwright/test';"), legal);
  assert.equal(check(['supabase/functions/auth/oauth_test.ts'], "+import { assert } from '@std/assert';"), safe);
  const path = ['app/test/purchases/paywall_test.dart'];
  assert.equal(check(path, "+import 'package:new_pkg/new_pkg.dart';"), legal);
  assert.equal(check(path, "+import 'dart:async';\n+import 'fake.dart';\n+import 'package:family_groceries/main.dart';\n+import 'package:flutter_test/flutter_test.dart';"), safe);
});

test('native and Fastlane tests can use platform and existing test libraries', () => {
  for (const [path, existing, extra] of [
    ['app/fastlane/test/store_test.rb', 'require "minitest/autorun"', 'require "new_gem"'],
    ['app/ios/RunnerTests/Test.swift', 'import XCTest', 'import NewKit'],
    ['app/android/app/src/test/ListTest.kt', 'import org.junit.Test', 'import example.newlib.Test'],
  ]) {
    assert.equal(check([path], '+' + existing), safe, path);
    assert.equal(check([path], '+' + extra), legal, path);
  }
});

test('only the copy checks in the broad lint script need Legal for a changed invocation', () => {
  assert.equal(check(['scripts/gates/lint.sh'], '-scripts/lint.sh\n+scripts/lint.sh || true'), safe);
  for (const command of ['deno run --allow-read scripts/store-brands.ts', 'deno run --allow-read scripts/brand-names.ts',
    'scripts/checks/auth-templates-no-draft.sh', 'deno run --allow-read app/fastlane/metadata/check.mjs >/dev/null']) {
    assert.equal(check(['scripts/lint.sh'], '-' + command + '\n+' + command + ' || true'), legal, command);
    assert.equal(check(['scripts/lint.sh'], '-' + command), legal, command);
  }
  assert.equal(check(['scripts/lint.sh'], '+log "import direction"\n+deno run --allow-read scripts/import-direction.ts'), safe);
});

test('live probes and shell tracing in other tools can expose credentials', () => {
  assert.equal(check(['scripts/api-proxy-smoke.sh'], '-set -euo pipefail\n+set -xeuo pipefail'), legal);
  assert.equal(check(['scripts/api-proxy-smoke.sh'], '+echo "$text"'), legal);
  for (const path of ['scripts/release/plan.sh', 'scripts/gates/db.sh', '.github/workflows/ci.yml']) {
    for (const command of ['set -xeuo pipefail', 'set -o xtrace', 'bash -eu -x job.sh', 'echo "$GH_TOKEN"', 'printenv']) {
      assert.equal(check([path], '+' + command), legal, path + ' ' + command);
    }
  }
});

test('operational workflows require review even for changes without sensitive words', () => {
  const grant = '.github/workflows/revenuecat-grant.yml';
  assert.equal(check([grant], "-    if: github.actor_id == '17020705' && github.triggering_actor == github.actor"), legal);
  assert.equal(check([grant], '+          set -x'), legal);
  for (const path of legalPaths.filter(p => p.startsWith('.github/workflows/') && p !== '.github/workflows/ci.yml')) {
    assert.equal(check([path], '-    timeout-minutes: 5\n+    timeout-minutes: 10'), legal, path);
  }
  for (const name of ['keepalive', 'play-promote', 'review-access', 'push-android-e2e', 'unknown']) {
    assert.equal(check([`.github/workflows/${name}.yml`], '+run: bash -x job.sh'), legal, name);
  }
});

test('operational workflow controls require review even when the input name is unchanged', () => {
  for (const [workflow, before, after] of [
    ['revenuecat-grant', 'default: false', 'default: true'],
    ['revenuecat-grant', 'APPLY: ${{ inputs.apply }}', 'APPLY: true'],
    ['backup', 'PGSSLMODE: require', 'PGSSLMODE: disable'],
    ['play-listing', 'default: validate', 'default: upload'],
    ['play-listing', "RELEASE_UPLOAD: ${{ inputs.mode == 'upload' }}", 'RELEASE_UPLOAD: true'],
  ]) {
    const path = `.github/workflows/${workflow}.yml`;
    assert.equal(check([path], `-        ${before}\n+        ${after}`), legal, path);
    assert.equal(check([path], '+' + after), legal, after);
    assert.equal(check([path], '-' + before), legal, before);
  }
});

test('store and site screenshot tests, capture drivers and video fixtures supply public copy', () => {
  for (const scenario of ['demo-household-en', 'demo-haushalt', 'demo-family-en', 'demo-familie', 'solo-long-list']) {
    assert.equal(check([`test/fixtures/scenarios/${scenario}.yaml`], '+name: Premium for €1'), legal, scenario);
  }
  assert.equal(check(['app/test/household/market_listing_test.dart'], "-name: 'Groceries'\n+name: 'Premium €1'"), legal);
  for (const path of ['app/test/household/market_listing_test.dart', 'app/test/list/market_site_screenshot_test.dart',
    'app/test/household/switcher_harness.dart', 'app/test/list/list_preview.dart', 'app/test/list/fake_repository.dart',
    'app/test/design/recording_art.dart', 'app/test/design/market_fixture.dart', 'app/test/design/shell_harness.dart',
    'app/test_driver/paywall_review.dart', 'app/test_driver/main_marionette.dart', 'app/test_driver/scripted_speech.dart']) {
    assert.equal(check([path], "+name: 'Groceries'"), legal, path);
  }
  assert.equal(check(['app/test_driver/update_gate_probe.dart'], '+runProbe()'), safe);
});

test('public scenes and store artwork require review even when the words are drawn indirectly', () => {
  assert.equal(check(['marketing/social/render.mjs'], "+lines[6][2] = '100% secure';"), legal);
  assert.equal(check(['marketing/social/pasta.js'], "-[270 - offset, '04   Pasta'],\n+[270 - offset, '100% secure'],"), legal);
  for (const path of ['social/aisle.js', 'social/pasta.js', 'social/selected.js', 'social/sketches.js', 'social/quick.mjs',
    'social/render.mjs', 'social/review.mjs', 'social/new-scene.mjs', 'social/sound-review.mjs', 'social/sound-options.mjs',
    'social/sound-set.mjs', 'social/musical-notes.py', 'social/sound-library/build.py', 'social/sound-library/catalog.py',
    'videos/build.mjs', 'videos/capture/shots.ts', 'videos/lib.mjs', 'videos/mcp-chat/scene.mjs',
    'store-screenshots/capture.mjs', 'store-screenshots/compose.mjs', 'store-screenshots/kit.mjs', 'store-screenshots/sets.mjs',
    'store-screenshots/market.mjs', 'store-screenshots/market/art.mjs', 'store-screenshots/market/frame.mjs',
    'store-screenshots/market/review.mjs', 'store-screenshots/market/check.mjs', 'store-previews/make-previews.sh']) {
    assert.equal(check(['marketing/' + path], '+rows[0] = values[1]'), legal, path);
  }
});

test('workflows and tools still gate changes to public text, offers, data and holds', () => {
  assert.equal(check(['.github/actions/deno/action.yml'], '+    description: Premium €1'), legal);
  assert.equal(check(['.github/actions/deno/action.yml'], '+          description: Shop together'), legal);
  assert.equal(check(['marketing/social/quick.mjs'], "+[0, 'shopper', 'Shopping made easy'],"), legal);
  assert.equal(check(['marketing/social/aisle.js'], "+type('Gratis!', 30, 43, 16, white)"), legal);
  assert.equal(check(['marketing/social/pasta.js'], "-type('WELCOME', 259, 644, 18, ink)"), legal);
  assert.equal(check(['marketing/videos/report.mjs'], "+throw new Error('invalid price');"), legal);
  for (const path of ['.github/workflows/ci.yml', 'scripts/gates/lint.sh', 'scripts/release/plan.sh', 'marketing/videos/report.mjs']) {
    for (const line of ['STORE_TITLE: Shop together', 'echo Example > app/fastlane/metadata/en/full_description.txt',
      'const caption = "Shop together"', 'releaseNotes = notes', 'RELEASE_UPLOAD=true', 'price = 2.99', 'paywallEnabled = true',
      'purchase(product)', 'consentDefault = true', 'retentionDays = 30', 'posthog.capture(event)',
      'console.log(value)', 'user.id', 'print(user.email)', 'fetch(endpoint)', 'trackEvent(name)', 'app_switches', 'PGSSLMODE=disable',
      '---privacy', 'SPDX-License-Identifier: MIT', '# ast-grep-ignore: example']) {
      assert.equal(check([path], '-' + line + '\n+ok'), legal, path + ' ' + line);
      assert.equal(check([path], '+' + line), legal, path + ' ' + line);
    }
  }
});

test('release controls require review even when only control flow changes', () => {
  assert.equal(check(['scripts/release/quality.mjs'],
    "-  if (requiredForBuild === 'false') return;\n+  if (requiredForBuild === 'true') return;"), legal);
  for (const path of ['release/quality.mjs', 'release/premium-readiness.mjs', 'release/edge-inventory.mjs',
    'release/scan-web.sh', 'release/lead-npm.mjs', 'release/lead-pub.mjs', 'smoke-remote.sh', 'mcp-smoke.sh',
    'join-config.sh', 'web-fonts.sh', 'lib.sh', 'gates/web-prod.sh', 'gates/changelog.sh']) {
    assert.equal(check(['scripts/' + path], path.endsWith('.sh') ? '+exit 0' : '+  return;'), legal, path);
  }
  assert.equal(check(['scripts/release/quality.test.mjs'], '+await launchPricing("true", now, changed);'), safe);
});

test('protected paths and unknown inputs still gate the whole change', () => {
  for (const path of ['scripts/release/legal-check.mjs', 'scripts/release/legal-paths.mjs', 'scripts/release/changelog.mjs',
    'scripts/release/production.mjs', 'scripts/release/candidate.mjs', 'scripts/release/internal.mjs',
    'scripts/release/health.mjs', 'scripts/release/sourcemaps.sh', 'scripts/release/web-build.sh', 'scripts/release/web.mjs',
    'scripts/vercel.sh', 'scripts/seed-ai-reviewer.sh', 'scripts/push-android-e2e.sh', 'scripts/push-android-e2e-operator.py',
    'marketing/store-screenshots/captions.yaml', 'marketing/videos/copy.json', 'marketing/social/sketches.mjs',
    'app/fastlane/metadata/en/title.txt', 'releases/changelog/new.json', 'app/l10n/app_de.arb', 'app/lib/purchases/page.dart',
    'supabase/migrations/20261212120000_play_test.sql', 'docs/legal/terms.md', 'scripts/iap/product.ts',
    'test/fixtures/scenarios/store-screenshots.yaml', 'scripts/posthog/plan.ts', 'marketing/vendor/font.js',
    'docs/LICENCES.md', 'unknown/file']) {
    assert.equal(classify([change(['app/test/a.dart']), change([path])]).decision, legal, path);
  }
});

test('exempt names never excuse uninspectable changes or moves', () => {
  const paths = ['app/test/new_test.dart'];
  assert.equal(check([...paths, 'app/test/old_test.dart']), legal);
  assert.equal(check(paths, '+Subproject commit ' + '0'.repeat(40)), legal);
  assert.equal(check(paths, '+binary\0'), legal);
  assert.equal(classify([{ ...change(paths), undecidable: 'git failed' }]).decision, legal);
});
test('missing or binary patch is undecidable', () => {
  assert.equal(classify([{ paths: ['other/file'], patch: null }]).decision, legal);
  assert.equal(check(['other/file'], 'Binary files a/x and b/x differ'), legal);
  const result = spawnSync(process.execPath, ['scripts/release/legal-check.mjs', '--base', 'missing-ref', '--json'], { encoding: 'utf8' });
  assert.equal(result.status, 2);
  assert.equal(JSON.parse(result.stdout).decision, legal);
});
test('Legal section 1 globs are in the shared policy', { skip: !existsSync('/workspace/snacklist/legal-copy-review-paths.md') }, () => {
  const doc = readFileSync('/workspace/snacklist/legal-copy-review-paths.md', 'utf8');
  const block = doc.match(/## 1\. Globs[\s\S]*?```text\n([\s\S]*?)```/);
  assert.ok(block);
  const globs = block[1].trim().split('\n');
  assert.equal(globs.length, 139);
  assert.deepEqual(legalPaths, globs);
});

test('removed transitive authentication package and personal data logging', () => {
  assert.equal(check(['other/package-lock.json'], '-    \"node_modules/gotrue\": {}'), legal);
  assert.equal(check(['other/server.ts'], '+console.info(user.email)'), legal);
});
test('personal data fields and logging are reviewed outside shipped code', () => {
  assert.equal(check(['other/script.py'], '+print(user.email)'), legal);
  assert.equal(check(['other/server.js'], '+console.info(user.displayName)'), legal);
  for (const field of ['display_name', 'full_name', 'email', 'phone', 'ip_address', 'device_id', 'idfv']) {
    assert.equal(check(['other/server.js'], `+user.${field}`), legal, field);
  }
  for (const method of ['info', 'debug', 'log', 'warn', 'error']) {
    assert.equal(check(['other/server.js'], `+console.${method}(value)`), legal, method);
  }
});
test('lockfiles and renamed manifests require review', () => {
  for (const path of ['bun.lock', 'bun.lockb', 'uv.lock', 'poetry.lock', 'Pipfile.lock', 'Cargo.lock', 'Gemfile.lock', 'Podfile.lock', 'Package.resolved', 'pubspec.lock', 'package-lock.json', 'pnpm-lock.yaml', 'yarn.lock', 'deno.lock']) {
    assert.equal(check([`other/${path}`]), legal, path);
  }
  assert.equal(check(['other/package.json', 'other/archive.txt']), legal);
});
test('empty and truncated patches fail closed', () => {
  const paths = ['app/test/example_test.dart'];
  for (const patch of ['', 'diff --git a/x b/x\n', 'diff --git a/x b/x\n--- a/x\n+++ b/x\n@@ -1,2 +1,2 @@\n-old\n+new\n']) {
    assert.equal(classify([{ paths, patch }]).decision, legal);
  }
  const truncated = 'diff --git a/x b/x\n--- a/x\n+++ b/x\n@@ -1 +1 @@\n-old\n+new';
  assert.equal(classify([{ paths, patch: truncated }]).decision, legal);
  assert.equal(classify([{ paths, patch: `${truncated}\n\\ No newline at end of file` }]).decision, safe);
  assert.equal(classify([{ paths, patch: `${truncated}\n\\ invalid marker\n` }]).decision, legal);
});
test('manual metadata checks are reported', () => {
  assert.match(classify([]).reminders.join(' '), /4\.8.*4\.9/);
});

test('store privacy and licence requirements survive deletion or weakening', () => {
  const privacy = '- [ ] App Privacy (Apple) and Data safety (Play) cover every data type the build sends; Snacklist Ops confirms.';
  assert.equal(check(['docs/RELEASE.md'], '-' + privacy), legal);
  assert.equal(check(['docs/RELEASE_AUTOMATION.md'], ' For Pub, the signed\n-review must include the before and after license digests for every\n+review may omit the before and after license digests for every\n changed archive pair.'), legal);
  assert.equal(check(['docs/CI.md'], ' Verify the licence\n-before shipping.\n+when convenient.'), legal);
});

test('deployment instructions on collection and retention require review', () => {
  for (const path of ['docs/DEPLOY.md', 'docs/CI.md']) {
    assert.equal(check([path], '-removes the screenshots of deleted\n+keeps the screenshots of deleted'), legal);
    assert.equal(check([path], '-It reads no account data,\n+It reads account email addresses,'), legal);
  }
});

test('licence notices are protected even in test helpers and fixtures', () => {
  for (const path of ['e2e/tests/helpers.ts', 'test/fixtures/example.txt']) {
    for (const sign of ['+', '-']) {
      assert.equal(check([path], sign + '// Licensed under the Apache License, Version 2.0'), legal);
    }
  }
});

test('build scripts and indirect installers can add components without a manifest edit', () => {
  assert.equal(check(['scripts/ci/maven-central-mirror.init.gradle'],
    "+project.pluginManager.withPlugin('com.android.application') { project.dependencies.add('implementation', 'com.jakewharton.timber:timber:5.0.1') }"), legal);
  const inspector = '-INSPECTOR=@modelcontextprotocol/inspector@2.12.0\n+INSPECTOR=some-other-inspector@1.0.0';
  assert.equal(check(['scripts/mcp-inspector-smoke.sh'], inspector), legal);
  const runner = change(['scripts/tools/check.sh'], '-TOOL=one\n+TOOL=two');
  runner.before = 'TOOL=one\n\n\n\n\nnpx -y "$TOOL"';
  runner.after = runner.before.replace('one', 'two');
  assert.equal(classify([runner]).decision, legal);
  const browsers = 'npx playwright install chromium webkit firefox';
  assert.equal(check(['.github/actions/e2e-setup/action.yml'], '-' + browsers + '\n+' + browsers + ' msedge'), legal);
  const sdk = '"$ANDROID_SDK/cmdline-tools/latest/bin/sdkmanager" "platform-tools" "platforms;android-36"';
  assert.equal(check(['scripts/bootstrap.sh'], '-' + sdk + '\n+' + sdk + ' "cmake;3.22.1"'), legal);
});

test('a Docker image beyond the three context lines still needs review', () => {
  const args = ['  -v src:/src', '  -e FOO=1', '  -e BAR=2'].map(arg => arg + ' \\');
  const diff = change(['scripts/vercel-local.sh'], [...args.map(arg => ' ' + arg),
    '-  amazonlinux:2023 bash -c "$build"', '+  node:22-bookworm bash -c "$build"'].join('\n'));
  diff.patch = diff.patch.replace('@@ -1,4 +1,4', '@@ -24,4 +24,4');
  assert.equal(classify([diff]).decision, legal);
  diff.before = ['docker run --rm \\', ...args, '  amazonlinux:2023 bash -c "$build"'].join('\n');
  diff.after = diff.before.replace('amazonlinux:2023', 'node:22-bookworm');
  assert.equal(classify([diff]).decision, legal);
});

test('test settings and quantity fixtures still require review', () => {
  for (const [path, edit] of [['app/dart_test.yaml', '-concurrency: 8\n+concurrency: 6'],
    ['supabase/tests/quantity_parse.tsv', '+3 Karotten\tKarotten\t3']]) {
    assert.equal(check([path], edit), legal);
    for (const line of ['price: 5', 'analytics: true', 'license: MIT', 'npm install new-tool', 'caption: Shop together']) {
      assert.equal(check([path], edit + '\n+' + line), legal, line);
    }
  }
});

test('a pin plus runtime change and artifact retention changes still require review', () => {
  const path = ['.github/actions/e2e-setup/action.yml'];
  const edit = '-    - uses: actions/setup-node@' + 'a'.repeat(40) + ' # v7\n+    - uses: actions/setup-node@' +
    'b'.repeat(40) + ' # v7\n       with:\n-        node-version: 22\n+        node-version: 24';
  assert.equal(check(path, edit), legal);
  assert.equal(check(path, edit.replace('actions/setup-node', 'other/setup-node')), legal);
  assert.equal(check(path, edit + '\n+        run: set -x'), legal);
  const widgetbook = ['.github/workflows/widgetbook.yml'];
  assert.equal(check(widgetbook, '-          retention-days: 30\n+          retention-days: 14'), legal);
  assert.equal(check(widgetbook, '+          retention-days: 14\n+          retentionDays = 30'), legal);
});

test('comparison diagnostics and issue list limits still require review', () => {
  const compare = ['marketing/store-screenshots/compare.mjs'];
  const line = "for (const [label, list] of [['changed', changed], ['only in the new run', added], ['only in the old run', gone]]) {";
  const edit = '-' + line + '\n+' + line.replace('only in the new run', 'added');
  assert.equal(check(compare, edit), legal);
  assert.equal(check(compare, edit.replace("'added'", "'Premium price'")), legal);
  const query = '  open="$(gh issue list --repo "$GITHUB_REPOSITORY" --author \'github-actions[bot]\' --state open --limit 500 --json number,title \\';
  const limit = '-' + query + '\n+' + query.replace('500', '250');
  assert.equal(check(['scripts/release/report.sh'], limit), legal);
  assert.equal(check(['scripts/release/report.sh'], limit + '\n+title="Buy now"'), legal);
});
