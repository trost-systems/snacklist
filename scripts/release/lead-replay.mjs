#!/usr/bin/env node
// Run from the repository root with full main history. Replay code scope
// only. A past merge, label or test fixture can never mint a grant.
// Optional stdin contains the four public PR descriptions keyed by number.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import process from 'node:process';
import { matchesLegalPath, legalPaths } from '../../ops/release-guard/lib/lead-legal-paths.mjs';
import { inspectDependencies } from '../../ops/release-guard/lib/lead-dependencies.mjs';
import { reviewScope } from '../../ops/release-guard/lib/lead-scope.mjs';
import { reproduceNpm } from './lead-npm.mjs';
import { reproducePub } from './lead-pub.mjs';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
const files = (...args) => git(...args).split('\0').filter(Boolean);
const tracked = files('ls-tree', '-rz', '--name-only', 'cc44e08927bc894e2f34ce07aaa165dcc028d0ad');
const prior = tracked.filter(p => /^(site\/|releases\/flags\.json$|releases\/changelog\/|app\/l10n\/|app\/fastlane\/metadata\/|app\/web\/|docs\/PRIVACY_DATA_MAP\.md$)/.test(p));
assert.deepEqual([legalPaths.length, new Set(legalPaths).size, tracked.length, tracked.filter(matchesLegalPath).length,
  prior.length, prior.filter(p => !matchesLegalPath(p)).length], [138, 138, 7524, 2979, 1067, 0]);
console.log('Report only. Legal parity passed for 138 rules, 2,979/7,524 paths and 1,067/1,067 prior matches.');

const records = [
  [930, 'b0902c556bef74ed28b2082b3845e1d04672869f', '7c7e263d03fe53cf938fff36c58ff9fc393d0a4e',
    'dependabot/npm_and_yarn/e2e/npm-minor-556cb771cf', 'Build(deps-dev): bump the npm-minor group in /e2e with 3 updates'],
  [932, '53b5ddb969d1fc0e47926f7acd4a44904baca9f1', '05da3ec13f70e786ff3a064e016de66c1881546e',
    'dependabot/pub/app/pub-major-fbe3e04ac5', 'Build(deps): bump purchases_flutter from 11.0.0 to 12.5.0 in /app in the pub-major group'],
  [973, '97efef64ce8df94beede71822a50aca5a320b532', '022fd0467c59995f14a5a2ef7bf643f025a70c78',
    'dependabot/github_actions/actions-4fb0285834', 'Build(deps): bump google-github-actions/auth from 3.0.0 to 3.1.0 in the actions group'],
  [974, '8d696ef52497660a7634a0770f7ffcfb68cea7be', '88ef9696a165d58a636c66b3f13918c213a77a8f',
    'dependabot/pub/app/pub-minor-599b1a5d0a', 'Build(deps): bump the pub-minor group in /app with 2 updates'],
];
const flags = process.argv.slice(2);
assert(flags.every(flag => ['--bodies', '--reproduce-npm', '--reproduce-pub'].includes(flag)), 'Unknown replay option');
const bodies = flags.includes('--bodies') ? JSON.parse(readFileSync(0, 'utf8')) : null;
const summary = [];
// A *synthetic* control extracted from the original #930 graph. Isolate
// the ordinary test-runner patch from the other two direct upgrades.
// No PR, check, CI run or actor is attributed to this subset.
function runnerOnly(entries, base) {
  const subset = entries.map(file => {
    const before = JSON.parse(file.before);
    const after = JSON.parse(file.after);
    const left = before.packages?.[''] || before;
    const right = after.packages?.[''] || after;
    left.devDependencies['@playwright/test'] = right.devDependencies['@playwright/test'];
    if (before.packages) {
      for (const name of ['@playwright/test', 'playwright', 'playwright-core']) {
        before.packages['node_modules/' + name] = after.packages['node_modules/' + name];
      }
    }
    return { path: file.path, status: 'modified', before: file.before, after: JSON.stringify(before, null, 2) + '\n' };
  });
  const graph = inspectDependencies(subset);
  assert.deepEqual(graph.legal, []);
  assert.equal(graph.targeted, false);
  assert.equal(graph.updates.length, 3);
  assert.deepEqual(graph.proofs, ['reproduced-npm-lock']);
  if (flags.includes('--reproduce-npm')) {
    assert.equal(reproduceNpm(base, subset), graph.npmDigest);
    console.log('Reproduced both Playwright-only files from protected history. Independent review still required.');
  } else {
    console.log('Synthetic test-runner-only control passed scope triage. Lock reproduction and independent review still required.');
  }
}
// A second synthetic control isolates the dev tool from #974. Neither
// Supabase nor that PR's test edit is included in this solver exercise.
function dartToolOnly(entries, base) {
  const subset = ['app/pubspec.yaml', 'app/pubspec.lock'].map(path => {
    const { before, after } = entries.find(f => f.path === path);
    const field = path.endsWith('.yaml') ? /^ {2}marionette_flutter: .*$/m :
      /^ {2}marionette_flutter:\n(?: {4}.*\n)+/m;
    const target = field.exec(after)?.[0];
    assert(target && field.test(before));
    return { path, status: 'modified', before, after: before.replace(field, () => target) };
  });
  const graph = inspectDependencies(subset);
  assert.deepEqual(graph.legal, []);
  assert.deepEqual(graph.updates, [{ name: 'marionette_flutter', from: '1.0.0', to: '1.1.0' }]);
  assert.deepEqual(graph.proofs, ['unchanged-pub-licenses', 'reproduced-pub-lock']);
  if (flags.includes('--reproduce-pub')) {
    const receipt = reproducePub(base, subset);
    assert.equal(receipt.digest, graph.pubDigest);
    assert.equal(receipt.licenses.length, 1);
    console.log('Reproduced the isolated Dart upgrade, unchanged Widgetbook lock and matching licenses. Independent review still required.');
  } else {
    console.log('Synthetic Dart control passed scope triage. Lock reproduction, license comparison and independent review still required.');
  }
}
for (const [number, landed, head, branch, title] of records) {
  const parent = git('rev-parse', landed + '^').trim();
  const base = git('merge-base', parent, head).trim();
  const changes = (from, to) => git('diff', '--no-textconv', '--no-ext-diff', '--binary', '--full-index',
    '--no-renames', from, to);
  // All four controls were modifications. Compare full patches including
  // both blob IDs so branch updates cannot be mistaken for PR content.
  assert.equal(changes(base, head) === changes(parent, landed), true, 'Squash mismatch #' + number);
  const paths = files('diff', '--no-renames', '--name-only', '-z', base, head);
  const modified = files('diff', '--no-renames', '--name-only', '--diff-filter=M', '-z', base, head);
  assert.deepEqual(paths, modified);
  const entries = paths.map(path => {
    const patch = git('diff', '--no-textconv', '--no-ext-diff', '--unified=0', base, head, '--', path);
    assert(patch.includes('\n@@ '));
    const lines = patch.slice(patch.indexOf('\n@@ ')).split('\n');
    return { path, status: 'modified',
      before: git('cat-file', 'blob', base + ':' + path), after: git('cat-file', 'blob', head + ':' + path),
      oldId: git('rev-parse', base + ':' + path).trim(), newId: git('rev-parse', head + ':' + path).trim(),
      added: lines.filter(line => line.startsWith('+')).map(line => line.slice(1)),
      removed: lines.filter(line => line.startsWith('-')).map(line => line.slice(1)) };
  });
  if (number === 930) runnerOnly(entries, parent);
  if (number === 974) dartToolOnly(entries, parent);
  const body = bodies ? bodies[number] : '';
  assert(typeof body === 'string');
  const commits = Number(git('rev-list', '--count', base + '..' + head));
  const owner = { id: 1429864759 };
  // Only "open" is simulated. Never infer signed provenance, historical
  // approvals, a completed review or clean CI from a PR or its commit.
  const pull = { state: 'open', draft: false, number, title, body, commits, 'changed_files': entries.length,
    labels: [{ id: 12821852054, name: 'dependencies' }, { id: 12821852115, name: 'agent-ready' }],
    user: { id: 49699333, login: 'dependabot[bot]', type: 'Bot' },
    base: { ref: 'main', sha: parent, repo: owner }, head: { ref: branch, sha: head, repo: owner },
    additions: entries.reduce((n, f) => n + f.added.length, 0),
    deletions: entries.reduce((n, f) => n + f.removed.length, 0) };
  const report = reviewScope(pull, { head, base: parent, mergeBase: base, files: entries,
    message: git('log', '-1', '--format=%B', head) });
  assert.equal(report.route, 'dependabot');
  assert(!report.manual.includes('dependency-origin'));
  assert(report.manual.length + report.legal.length > 0);
  summary.push({ number, head, commits, baseMoved: base !== parent, descriptions: Boolean(bodies),
    count: entries.length, legalPaths: paths.filter(matchesLegalPath).length,
    legal: report.legal, manual: report.manual, dependencyChanges: report.upgrades?.updates.length || 0 });
}
for (const row of summary) console.log(JSON.stringify(row));
const [npm, purchase, workflow, mixed] = summary;
assert.equal(npm.legalPaths, 0);
assert(npm.legal.includes('sensitive-sdk'));
assert(!npm.manual.includes('mixed-or-unsupported-dependencies'));
assert.equal(purchase.legalPaths, 4);
assert(purchase.legal.includes('legal-path') && purchase.manual.includes('reserved-path'));
assert(workflow.manual.includes('reserved-path') && workflow.manual.includes('mixed-or-unsupported-dependencies'));
assert(mixed.manual.includes('mixed-or-unsupported-dependencies'));
assert(mixed.legal.includes('sensitive-sdk'));
