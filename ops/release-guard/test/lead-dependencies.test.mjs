import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inspectDependencies } from '../lib/lead-dependencies.mjs';
import { reviewScope } from '../lib/lead-scope.mjs';

const encode = value => JSON.stringify(value, null, 2) + '\n';
const change = (path, before, after) => ({ path, status: 'modified', before, after });
const npmRow = (name, version, symbol) => ({
  version, resolved: 'https://registry.npmjs.org/' + name + '/-/' + name.split('/').at(-1) + '-' + version + '.tgz',
  integrity: 'sha512-' + symbol.repeat(86) + '==', dev: true, license: 'MIT',
});
function npm(next = '1.2.4', nested = 'runner', alter = () => {}) {
  const versions = ['1.2.3', next].map((version, i) => {
    const file = { private: true, scripts: { test: 'playwright test' }, devDependencies: { '@playwright/test': '^' + version } };
    const node = npmRow('@playwright/test', version, i ? 'B' : 'A');
    node.dependencies = { [nested]: version };
    const child = npmRow(nested, version, i ? 'D' : 'C');
    const lock = { lockfileVersion: 3, packages: {
      '': { devDependencies: { ...file.devDependencies } }, 'node_modules/@playwright/test': node,
      ['node_modules/' + nested]: child,
    } };
    if (i) alter({ file, lock, node, child });
    return { file: encode(file), lock: encode(lock) };
  });
  return [change('e2e/package.json', versions[0].file, versions[1].file),
    change('e2e/package-lock.json', versions[0].lock, versions[1].lock)];
}

function pub(nested = 'characters') {
  const entry = (name, type, version, symbol) => '  ' + name + ':\n    dependency: ' + type +
    '\n    description:\n      name: ' + name + '\n      sha256: "' + symbol.repeat(64) +
    '"\n      url: "https://pub.dev"\n    source: hosted\n    version: "' + version + '"\n';
  const lock = (v, s) => 'packages:\n' + entry('bloc', '"direct main"', v, s) +
    entry(nested, 'transitive', v, s) + 'sdks:\n  dart: ">=3.13.0 <4.0.0"\n';
  const file = 'environment:\n  sdk: ^3.13.0\ndependencies:\n  bloc: ^1.2.3\n';
  return [change('app/pubspec.yaml', file, file.replace('1.2.3', '1.2.4')),
    change('app/pubspec.lock', lock('1.2.3', 'a'), lock('1.2.4', 'b'))];
}

test('routine updates need reproduced locks, including widgetbook where changed, and pub license checks', () => {
  const result = inspectDependencies(npm());
  assert.deepEqual(result.legal, []);
  assert.equal(result.targeted, false);
  assert.deepEqual(result.proofs, ['reproduced-npm-lock']);
  assert.deepEqual(result.updates.map(x => x.name), ['@playwright/test', 'runner']);
  const changes = pub();
  changes.push({ ...changes[1], path: 'app/widgetbook/pubspec.lock' });
  const dart = inspectDependencies(changes);
  assert.deepEqual(dart.legal, []);
  assert.deepEqual(dart.proofs, ['unchanged-pub-licenses', 'reproduced-pub-lock', 'reproduced-widgetbook-lock']);
  assert.match(dart.pubDigest, /^[a-f0-9]{64}$/);
  assert.equal(dart.pubArchives.length, 2);
  assert.deepEqual(inspectDependencies(changes.toReversed()).pubArchives, dart.pubArchives);
  assert.equal(inspectDependencies(changes.toReversed()).pubDigest, dart.pubDigest);
  assert.notEqual(inspectDependencies(changes.slice(0, 2)).pubDigest, dart.pubDigest);
  assert.equal(dart.targeted, false);
  assert.equal(inspectDependencies(npm('2.0.0')).targeted, true);
  changes[0].after = changes[0].after.replace('3.13.0', '3.14.0');
  assert.equal(inspectDependencies(changes).targeted, true);
});

test('sensitive SDK in a direct or transitive update always routes to Legal', () => {
  for (const dep of ['purchases_flutter', 'firebase_core', 'revenuecat', 'posthog_flutter', 'supabase_flutter', 'gotrue',
    'google_sign_in', 'sign_in_with_apple', 'camera', 'device_info_plus', 'speech_to_text', 'geolocator']) {
    assert.deepEqual(inspectDependencies(pub(dep)).legal, ['sensitive-sdk'], dep);
  }
  for (const name of ['@modelcontextprotocol/core', '@supabase/auth-js', '@sentry/node', 'resend', 'posthog-js']) {
    assert.deepEqual(inspectDependencies(npm('1.3.0', name)).legal, ['sensitive-sdk'], name);
  }
});

test('a sole ordinary dependency bump reaches evidence review, a major adds targeted review, an SDK goes to Legal', () => {
  const head = 'f'.repeat(40);
  const base = '1'.repeat(40);
  const repo = { id: 1429864759 };
  const pull = { user: { id: 49699333, login: 'dependabot[bot]', type: 'Bot' }, number: 200,
    title: 'Update the test runner', body: '## Changelog\nnone', labels: [{ id: 12821852054, name: 'dependencies' }],
    base: { ref: 'main', sha: base, repo }, head: { ref: 'dependabot/npm_and_yarn/e2e/patch', sha: head, repo },
    state: 'open', draft: false, commits: 1, 'changed_files': 2, additions: 8, deletions: 8 };
  const triage = files => reviewScope(pull, { base, mergeBase: base, head, message: pull.title, files });
  const patch = triage(npm());
  assert.deepEqual(patch.legal, []);
  assert.deepEqual(patch.manual, []);
  assert.equal(patch.route, 'dependabot');
  assert(patch.proofs.includes('independent-codex') && patch.proofs.includes('reproduced-npm-lock'));
  assert(!patch.proofs.includes('targeted-review'));
  assert(triage(npm('2.0.0')).proofs.includes('targeted-review'));
  assert(triage(npm('1.2.4', '@modelcontextprotocol/core')).legal.includes('sensitive-sdk'));
  pull.labels[0].id++;
  assert(triage(npm()).manual.includes('dependency-origin'));
});

test('ambiguous npm changes cannot be disguised as a version-only update', () => {
  for (const alter of [
    f => { f.node.resolved = 'file:../../source'; },
    f => { f.child.license = 'AGPL'; },
    f => { f.child.dev = false; },
    f => { f.child.hasInstallScript = true; },
    f => { f.file.scripts.test = 'something else'; },
    f => { f.file.dependencies = { other: '1.0.0' }; },
    f => { f.child.bin = { run: 'cli' }; },
    f => { f.node.dependencies.runner = 'git+ssh://invalid'; },
    f => { f.lock.packages['node_modules/new'] = npmRow('new', '1.2.3', 'Z'); },
    f => { f.lock.packages[''].devDependencies['@playwright/test'] = '2.0.0'; },
    f => { f.node.version = '1.2.3'; },
    f => { f.node.integrity = 'sha512-' + 'A'.repeat(86) + '=='; },
  ]) assert(inspectDependencies(npm('1.2.4', 'runner', alter)).legal.length, String(alter));
  const duplicate = npm();
  duplicate[0].after = duplicate[0].after.replace('{\n', '{\n  "private": false,\n');
  for (const files of [duplicate, npm('1.2.2'), npm('1.2.4-beta'), npm().slice(1), [...pub(), ...npm()]]) {
    assert(inspectDependencies(files).legal.includes('unverified-dependencies'));
  }
});

test('reject pub overrides, moved files, new packages, source and digest drift', () => {
  for (const alter of [
    f => { f[0].after += 'dependency_overrides:\n  bloc: any\n'; },
    f => { f[0].after = f[0].after.replace('^1.2.4', 'any'); },
    f => { f[1].previous = 'app/ios/secret'; },
    f => { f[1].after = f[1].after.replace('pub.dev', 'example.com'); },
    f => { f[1].after = f[1].after.replace('    source: hosted', '    source: path'); },
    f => { f[1].after = f[1].after.replace('b'.repeat(64), 'a'.repeat(64)); },
    f => { f[1].after = f[1].after.replace('sdks:', '  new_package:\n    source: hosted\nsdks:'); },
    f => { f[1].after = f[1].after.replace('1.2.4', '1.2.5'); },
    f => { f[1].after = f[1].after.replace('direct main', 'direct dev'); },
  ]) {
    const files = pub();
    alter(files);
    assert(inspectDependencies(files).legal.includes('unverified-dependencies'), String(alter));
  }
});
