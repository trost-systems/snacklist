import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import process from 'node:process';
import { classify } from './legal-check.mjs';
import { legalPaths } from './legal-paths.mjs';

const check = (paths, content = '+ordinary change') => {
  const lines = content.split('\n');
  const before = lines.filter(line => line.startsWith('-')).length;
  const after = lines.filter(line => line.startsWith('+')).length;
  return classify([{ paths, patch: `diff --git a/x b/x\n--- a/x\n+++ b/x\n@@ -1,${before} +1,${after} @@\n${content}\n` }]).decision;
};
const legal = 'ask_legal';
test('safe internal documentation', () => assert.equal(check(['docs/engineering.md']), 'no_legal_review_needed'));
test('bot merging documentation requires legal review', () => assert.equal(check(['docs/BOT_MERGING.md']), legal));
test('section 1 path and both rename names', () => {
  assert.equal(check(['site/index.html']), legal);
  assert.equal(check(['site/old', 'internal/new']), legal);
  assert.equal(check(['internal/old', 'site/new']), legal);
});
test('filename fallback and internal docs exception', () => {
  assert.equal(check(['other/PRIVACY.md']), legal);
  assert.equal(check(['docs/privacy-notes.md']), 'no_legal_review_needed');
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
  assert.equal(check(['docs/engineering.md'], '+::: once feature'), legal);
  assert.equal(check(['other/server.ts'], '+const retentionDays = 30'), legal);
});
test('sensitive dependency bump', () => assert.equal(check(['app/pubspec.lock'], '-  purchases_flutter: 8\n+  purchases_flutter: 9'), legal));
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
  for (const patch of ['', 'diff --git a/x b/x\n', 'diff --git a/x b/x\n--- a/x\n+++ b/x\n@@ -1,2 +1,2 @@\n-old\n+new\n']) {
    assert.equal(classify([{ paths: ['other/file'], patch }]).decision, legal);
  }
  const truncated = 'diff --git a/x b/x\n--- a/x\n+++ b/x\n@@ -1 +1 @@\n-old\n+new';
  assert.equal(classify([{ paths: ['other/file'], patch: truncated }]).decision, legal);
  assert.equal(classify([{ paths: ['other/file'], patch: `${truncated}\n\\ No newline at end of file` }]).decision, 'no_legal_review_needed');
  assert.equal(classify([{ paths: ['other/file'], patch: `${truncated}\n\\ invalid marker\n` }]).decision, legal);
});
test('manual metadata checks are reported', () => {
  assert.match(classify([]).reminders.join(' '), /4\.8.*4\.9/);
});
