import assert from 'node:assert/strict';
import { test } from 'node:test';
import { legalPaths, matchesLegalPath } from '../lib/lead-legal-paths.mjs';
import { reviewScope } from '../lib/lead-scope.mjs';

const base = '1'.repeat(40);
const head = '2'.repeat(40);
const id = 1429864759;
const url = 'https://eu.posthog.com/project/319492/error_tracking/12345678-9abc-4def-a234-56789abcdef0';
function file(path, line = 'final count = entries.length;') {
  return { path, status: 'modified', oldId: '4'.repeat(40), newId: '5'.repeat(40),
    added: [line], removed: ['final count = entries.toList().length;'] };
}
function inputs() {
  const pull = { number: 123, user: { id: 341616691, login: 'petertrost-bot', type: 'User' },
    base: { ref: 'main', sha: base, repo: { id } }, head: { ref: 'bot/change', sha: head, repo: { id } },
    labels: [], title: 'Count rows without copying', body: '## Changelog\nnone',
    state: 'open', draft: false, commits: 1, 'changed_files': 1, additions: 1, deletions: 1 };
  return [pull, { head, base, mergeBase: base, message: 'Count rows', files: [file('app/lib/list/count.dart')] }];
}
function posthog() {
  const [p, diff] = inputs();
  p.labels.push({ id: 9, name: 'posthog-bug' });
  p.body = 'PostHog-Issue: ' + url + '\n\n' + p.body;
  p.changed_files = 2;
  p.additions++;
  diff.files.push({ ...file('app/test/list/count_test.dart', "test('counts existing rows', () {"), removed: [] });
  return [p, diff];
}

test('match reserved paths in dot-directories, root-level extensions, future directories and globs', () => {
  assert.equal(legalPaths.length, 138);
  assert.equal(new Set(legalPaths).size, 138);
  for (const path of ['site/public/.well-known/data', '.hidden/other.lproj/Info.plist', 'test.xcprivacy',
    'app/lib/l10n/data.dart', 'app/lib/core/document_language_2.dart', 'app/test/analytics/future.dart',
    'app/ios/private/file', 'scripts/store-brands2', 'scripts/gates/new', 'ops/release-guard/lib/lead-legal-paths.mjs']) {
    assert(matchesLegalPath(path), path);
  }
  for (const path of ['site_other/a.txt', 'data.stringsx', 'app/test/x.dart', 'scripts/store-brands/a', 'brand/arbitrary']) {
    assert(!matchesLegalPath(path), path);
  }
});

test('ordinary refactor still needs task reservation, independent review, provenance, clearance, CI and Lead', () => {
  const [p, d] = inputs();
  const report = reviewScope(p, d);
  assert.equal(report.route, 'maintenance');
  assert.deepEqual(report.manual, []);
  assert.deepEqual(report.legal, []);
  assert.deepEqual(report.proofs, ['green-ci', 'independent-codex', 'lead-signoff', 'legal-clearance',
    'reserved-maintenance-task', 'revision-origin']);
  for (const change of [
    q => { q.labels.push({ name: 'reviewed', id: 100 }); },
    q => { q.body += '\n\n'; },
    q => { q.title += ' now'; },
    q => { q.head.ref = 'bot/other'; },
    (_, diff) => { diff.files[0].newId = 'c'.repeat(40); },
    (_, diff) => { diff.message += '!'; },
    (q, diff) => { q.base.sha = diff.base = 'a'.repeat(40); },
    (q, diff) => { q.head.sha = diff.head = 'b'.repeat(40); },
  ]) {
    const pair = inputs();
    change(...pair);
    assert.notEqual(reviewScope(...pair).digest, report.digest, String(change));
  }
});

test('reject foreign and impersonated authors, feature work, tests weakened, privileges and ordinary holds', () => {
  for (const change of [
    p => { p.head.repo.id++; },
    p => { p.user.id++; },
    p => { p.user.login = 'peter-trost'; },
    p => { p.user.type = 'Bot'; },
    p => { p.base.ref = 'some-branch'; },
    p => { p.title = 'feat: add a new tab'; },
    p => { p.labels.push({ id: 1, name: 'feature' }); },
    p => { p.additions = 2000; },
    p => { p.draft = true; },
    p => { p.commits = 2; },
    (_, d) => { d.mergeBase = 'a'.repeat(40); },
    (_, d) => { d.files[0].path = 'docs/AGENTS.md'; },
    (_, d) => { d.files[0] = file('app/test/list/count_test.dart', 'skip: true'); },
    (_, d) => { d.files[0] = file('e2e/tests/count.spec.ts', 'test.only("example")'); },
    (_, d) => { d.files[0].status = 'added'; },
    (_, d) => { d.files[0].added = ["import 'dart:io';"]; },
    (_, d) => { d.files[0].path = 'scripts/release/approve.mjs'; },
    (_, d) => { d.files[0].path = '.github/workflows/test.yml'; },
    (_, d) => { d.files[0].path = 'docs/credentials.md'; },
    (_, d) => { d.files[0].path = 'app/lib/list/list_repository.dart'; },
  ]) {
    const pair = inputs();
    change(...pair);
    assert(reviewScope(...pair).manual.length, String(change));
  }
  for (const label of [{ id: 12892604149, name: 'renamed' }, { id: 1, name: 'do-not-merge' }]) {
    const [p, diff] = inputs();
    p.labels.push(label);
    assert.equal(reviewScope(p, diff).hold, true);
  }
});

test('inspect prior names and all files beyond both inbox summary limits', () => {
  for (const path of ['.github/workflows/ci.yml', 'app/l10n/app_de.arb', 'app/lib/core/environment.dart',
    'marketing/x', 'releases/flags.json', 'app/test/telemetry_test.dart', 'docs/COPY_NEEDED.md',
    'ops/release-guard/lib/lead-scope.mjs', 'supabase/migrations/new.sql']) {
    const [p, diff] = inputs();
    diff.files = Array.from({ length: 49 }, (_, n) => file('docs/file' + n + '.md'));
    diff.files.push({ ...file('docs/moved.md'), status: 'renamed', previous: path });
    p.changed_files = 50;
    const result = reviewScope(p, diff);
    assert(result.legal.includes('legal-path'), path);
    assert(result.paths.includes(path));
  }
});

test('hold switches, data, lint suppressions, new public copy, Legal labels and editable public notes', () => {
  for (const line of ['context.l10n.privacyConsent', 'askForPermission();', 'defaultConsent = true;',
    '::: once future', 'until=hold', 'app_switches', 'mcp_lists_stores', 'setFeatureFlag(true)',
    '"released": false', 'console.log(value)', 'requestPermissions();', 'https://new.example',
    'Text(label)', 'debugPrint(item)', '// ignore: rule', 'sendEmail(data)', 'posthog.capture(id)',
    'final message = "Ohne Kosten";', 'offerPrice = other;', 'switchOnTelemetry()', 'logEvent(args)']) {
    for (const side of ['added', 'removed']) {
      const [p, diff] = inputs();
      diff.files[0][side] = [line];
      assert(reviewScope(p, diff).legal.length, side + ' ' + line);
    }
  }
  for (const change of [
    p => { p.labels.push({ id: 1, name: 'legal-go' }); },
    p => { p.labels.push({ id: 1, name: 'copy-review' }); },
    p => { p.head.ref = 'hold-flip/something'; },
    p => { p.body = '## Changelog\nfixed\nde: Jetzt gratis\nen: Now free'; },
    (_, d) => { d.message = '## Changelog\nfixed\nde: Kaufen\nen: Purchase'; },
  ]) {
    const pair = inputs();
    change(...pair);
    assert(reviewScope(...pair).legal.length, String(change));
  }
});

test('an incident needs the exact project, one assigned issue, one feature, regression and strictly bounded fix', () => {
  const ok = reviewScope(...posthog());
  assert.equal(ok.route, 'posthog');
  assert.deepEqual(ok.manual, []);
  assert.deepEqual(ok.legal, []);
  assert.equal(ok.incident.feature, 'list');
  assert.equal(ok.incident.issue, url.split('/').at(-1));
  assert(ok.proofs.includes('assigned-incident') && ok.proofs.includes('regression-before-after'));
  for (const change of [
    p => { p.labels = []; },
    p => { p.body = '## Changelog\nnone'; },
    p => { p.body = p.body.replace('319492', '2'); },
    p => { p.body = p.body.replace('eu.posthog.com', 'eu.posthog.com.example'); },
    p => { p.body += '\nPostHog-Issue: ' + url; },
    p => { p.additions = 250; },
    (_, d) => { d.files[1].added = ['expect(true, isTrue);']; },
    (_, d) => { d.files[1].path = 'app/test/design/count_test.dart'; },
    (_, d) => { d.files.pop(); },
    (_, d) => { d.files.push(file('docs/test.md')); },
  ]) {
    const pair = posthog();
    change(...pair);
    const result = reviewScope(...pair);
    assert.equal(result.route, 'posthog', String(change));
    assert(result.manual.length, String(change));
  }
});

test('a manifest, Dependabot branch or label cannot smuggle work into maintenance', () => {
  for (const change of [
    p => { p.head.ref = 'dependabot/pub/app/patch'; },
    p => { p.labels.push({ id: 12821852054, name: 'dependencies' }); },
    (_, d) => { d.files[0].path = 'app/pubspec.yaml'; },
    p => { p.user.id = 49699333; },
  ]) {
    const pair = inputs();
    change(...pair);
    const result = reviewScope(...pair);
    assert.equal(result.route, 'dependabot');
    assert(result.manual.includes('dependency-origin'));
  }
});
