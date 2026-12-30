import assert from 'node:assert/strict';
import { existsSync, lstatSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { inspectDependencies } from '../../ops/release-guard/lib/lead-dependencies.mjs';
import { reproducePub } from './lead-pub.mjs';

const base = '1'.repeat(40);
const sdk = '/test/pinned-sdk';
const yaml = 'app/pubspec.yaml';
const lock = 'app/pubspec.lock';
const widget = 'app/widgetbook/pubspec.lock';
const book = 'app/widgetbook/pubspec.yaml';
const get = (root, path) => readFileSync(join(root, path), 'utf8');
function write(path, value) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, value);
}
function fixture({ changedWidget = true, name = 'bloc' } = {}) {
  const spec = version => 'name: app\ndependencies:\n  ' + name + ': ^' + version + '\n';
  const graph = (v, hash) => 'packages:\n  ' + name + ':\n    dependency: "direct main"\n' +
    '    description:\n      name: ' + name + '\n      sha256: ' + hash.repeat(64) +
    '\n      url: "https://pub.dev"\n    source: hosted\n    version: "' + v + '"\nsdks:\n  dart: ">=3.13.0"\n';
  const files = new Map([[yaml, spec('1.0.0')], [lock, graph('1.0.0', 'a')], [book, 'name: book\n'],
    [widget, changedWidget ? graph('1.0.0', 'a') : 'unchanged\n']]);
  const paths = changedWidget ? [yaml, lock, widget] : [yaml, lock];
  const changes = paths.map(path => ({ path, before: files.get(path), status: 'modified',
    after: path === yaml ? spec('1.0.1') : graph('1.0.1', 'b') }));
  const f = { changes, files, calls: [] };
  const load = sha => { assert.equal(sha, base); return { files, sdk }; };
  const exec = (command, args, { env, cwd, timeout, stdio, shell }) => {
    const root = env.HOME;
    if (!f.root) f.root = root;
    assert.equal(f.root, root);
    assert.equal(lstatSync(root).mode & 0o777, 0o700);
    assert.equal(command, join(sdk, 'bin/cache/dart-sdk/bin/dart'));
    assert(!shell && timeout > 0 && stdio === 'ignore');
    assert.deepEqual(env, { HOME: root, TMPDIR: root, PATH: '/usr/bin:/bin', FLUTTER_ROOT: sdk,
      PUB_CACHE: join(root, 'cache'), PUB_HOSTED_URL: 'https://pub.dev', DART_SUPPRESS_ANALYTICS: 'true' });
    const add = args[1] === 'cache';
    const offline = args.includes('--offline');
    f.calls.push([cwd.slice(root.length), ...args]);
    if (!offline) {
      for (const [file, value] of files) assert.equal(get(root, file), value);
      const id = name + (add ? '-1.0.1' : '-1.0.0');
      const dir = join(env.PUB_CACHE, 'hosted/pub.dev', id);
      const sha = join(env.PUB_CACHE, 'hosted-hashes/pub.dev', id + '.sha256');
      write(sha, (add ? 'b' : 'a').repeat(64));
      write(join(dir, 'LICENSE'), 'same license');
      if (add) f.alter?.(dir, sha);
    } else {
      assert.equal(get(root, yaml), spec('1.0.1'));
      const path = cwd.endsWith('/widgetbook') ? widget : lock;
      assert.equal(get(root, path), files.get(path));
      if (path === lock || changedWidget) write(join(root, path), graph('1.0.1', 'b'));
      if (path === widget) f.after?.(root);
    }
    return { status: 0 };
  };
  f.run = () => reproducePub(base, changes.toReversed(), load, exec);
  return f;
}

test('Pub uses only protected locks online and reproduces both projects offline, including an omitted Widgetbook lock', () => {
  for (const changedWidget of [true, false]) {
    const f = fixture({ changedWidget });
    const result = f.run();
    assert.deepEqual(f.calls, [
      ['/app', 'pub', 'get', '--no-example', '--enforce-lockfile'],
      ['/app/widgetbook', 'pub', 'get', '--no-example', '--enforce-lockfile'],
      ['', 'pub', 'cache', 'add', 'bloc', '--version', '1.0.1'],
      ['/app', 'pub', 'get', '--no-example', '--offline'],
      ['/app/widgetbook', 'pub', 'get', '--no-example', '--offline'],
    ]);
    assert.equal(result.digest, inspectDependencies(f.changes).pubDigest);
    assert.deepEqual(result.licenses[0].slice(0, 5), ['bloc', '1.0.0', '1.0.1', 'a'.repeat(64), 'b'.repeat(64)]);
    assert.equal(result.licenses[0][5], result.licenses[0][6]);
    assert(!existsSync(f.root));
  }
});

test('untrusted sources, sensitive packages and substituted base files never reach Pub', () => {
  const f = fixture();
  for (const id of ['HEAD', '0'.repeat(40), base + '^']) {
    assert.throws(() => reproducePub(id, f.changes, () => assert.fail()), /manual review/);
  }
  for (const edit of [
    x => { x.changes[0].after += 'dependency_overrides:\n'; },
    x => { x.changes[1].after = x.changes[1].after.replace('pub.dev', 'example.com'); },
    x => { x.files.set(lock, 'other'); }, x => { x.changes.push({ path: book }); },
  ]) {
    const x = fixture();
    edit(x);
    assert.throws(x.run, /manual review/);
    assert.equal(x.calls.length, 0);
  }
  const sensitive = fixture({ name: 'gotrue' });
  assert.throws(sensitive.run, /manual review/);
  assert.equal(sensitive.calls.length, 0);
});

test('archive substitution, license drift, extra notices, links and mismatched solver output stop and clean up', () => {
  for (const alter of [
    (_, sha) => write(sha, 'c'.repeat(64)), dir => write(join(dir, 'LICENSE'), 'new license'),
    dir => write(join(dir, 'LICENSE'), ' '), dir => write(join(dir, 'vendor/NOTICE'), 'new requirement'),
    dir => write(join(dir, 'THIRD_PARTY_NOTICES.md'), 'new requirement'),
    dir => write(join(dir, 'vendor/licenses/extra.txt'), 'new requirement'),
    dir => symlinkSync('LICENSE', join(dir, 'COPYING')),
  ]) {
    const f = fixture();
    f.alter = alter;
    assert.throws(f.run, /manual review/);
    assert(!existsSync(f.root));
  }
  for (const path of [yaml, lock, widget, book]) {
    const f = fixture({ changedWidget: false });
    f.after = root => write(join(root, path), 'unexpected');
    assert.throws(f.run, /manual review/);
    assert(!existsSync(f.root));
  }
  const f = fixture();
  for (const failure of [{ status: 1 }, { status: null, signal: 'SIGTERM' }, { status: 0, error: new Error() }]) {
    let scratch;
    assert.throws(() => reproducePub(base, f.changes, () => ({ files: f.files, sdk }), (_, __, { env }) => {
      scratch = env.HOME;
      return failure;
    }), /manual review/);
    assert(!existsSync(scratch));
  }
});
