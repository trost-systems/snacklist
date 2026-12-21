import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { chmodSync, mkdtempSync, readFileSync, writeFileSync, mkdirSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { affected, editorial, onlyDocumentation, select } from './impact.mjs';

test('only an append to public history with its own retired drafts skips app and stack tests', t => {
  const root = mkdtempSync(join(tmpdir(), 'ci-ledger-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
  const put = (path, data) => writeFileSync(join(root, path), JSON.stringify(data));
  const file = 'releases/releases.json';
  const real = JSON.parse(readFileSync(new URL('../../' + file, import.meta.url), 'utf8'));
  const history = { ...real, releases: real.releases.slice(0, 2) };
  const baseline = { ...history, releases: history.releases.slice(0, 1) };
  const pending = 'releases/changelog/pending.json';
  const draft = 'releases/changelog/' + history.releases[1].version + '.json';
  const override = draft.replace('.json', '.override.md');
  const other = 'releases/changelog/9.9.9.json';
  const feature = '.cursor/skills/verify-snacklist/features/tips.md';
  git('init', '-q', '-b', 'main');
  git('config', 'core.filemode', 'true');
  mkdirSync(join(root, 'releases/changelog'), { recursive: true });
  mkdirSync(join(root, feature, '..'), { recursive: true });
  writeFileSync(join(root, feature), 'Earlier prose');
  put(file, baseline);
  for (const name of [draft, override, other]) put(name, {});
  const commit = () => {
    git('add', '-A');
    git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'record');
  };
  commit();
  const runner = fileURLToPath(new URL('../ci-changes.sh', import.meta.url));
  const check = (edit, expectedStack = true) => {
    git('checkout', '-q', '--detach', 'main');
    const changed = structuredClone(history);
    edit(changed);
    put(file, changed);
    commit();
    const output = execFileSync('bash', [runner, 'main', 'HEAD'], { cwd: root, encoding: 'utf8' });
    const gates = Object.fromEntries(output.trim().split('\n').map(line => line.split('=')));
    assert.equal(gates.heavy, 'true', 'the PostHog reader is tested in Deno');
    for (const gate of ['stack', 'db', 'app']) assert.equal(gates[gate], String(expectedStack), String(edit));
  };
  check(() => {}, false);
  const linked = join(root, 'linked.mjs');
  symlinkSync(fileURLToPath(new URL('./impact.mjs', import.meta.url)), linked);
  assert.equal(execFileSync(process.execPath, [linked, 'main', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(),
    'public-record', 'the Mac checkout can be reached through a symlink');
  rmSync(linked);
  check(next => {
    const last = next.releases.at(-1);
    next.releases.push({ ...last, sha: 'c'.repeat(40), previous_sha: last.sha,
      version: '1.0.4', build: last.build + 1 });
  }, false);
  check(() => {
    put(pending, { items: [] });
    for (const path of [draft, override]) rmSync(join(root, path));
  }, false);
  check(() => put('releases/flags.json', {}));
  check(() => writeFileSync(join(root, feature), 'Updated prose'));
  check(() => put('README.md', {}));
  check(() => put('extra.dart', {}));
  check(() => put(draft, { status: 'draft' }));
  check(() => rmSync(join(root, other)));
  check(() => put(pending, { wrong: 'shape' }));
  check(() => symlinkSync('9.9.9.json', join(root, pending)));
  check(() => chmodSync(join(root, file), 0o755));
  check(next => { next.releases[0].notes = { en: 'edited', de: 'geändert' }; });
  check(next => { next.releases[1].stores.play = false; });
  check(next => { next.releases[1].previous_sha = 'f'.repeat(40); });
  check(next => { next.project.name = 'Replacement'; });
});

const old = { hintStoreOrderBody: 'Move stores into the order you visit them.' };
const next = { hintStoreOrderBody: 'Arrange stores in the order you visit them.' };
const read = which => JSON.stringify(which === 'before' ? old : next);
const unused = () => false;
const arb = 'app/l10n/app_en.arb';

test('feature documentation follows the actual change and never hides another gate', t => {
  const root = mkdtempSync(join(tmpdir(), 'ci-feature-notes-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const run = (...args) => execFileSync(args[0], args.slice(1), { cwd: root, encoding: 'utf8' }).trim();
  const git = (...args) => run('git', ...args);
  const runner = fileURLToPath(new URL('../ci-changes.sh', import.meta.url));
  const folder = '.cursor/skills/verify-snacklist/features/';
  const feature = folder + 'more-help.md';
  const writers = folder + 'FEATURES-FOR-WRITERS.md';
  const extra = folder + 'more/help.md';
  const note = '# Help\n\nLocal guides and prices.\n';
  const put = (path, body = note) => {
    mkdirSync(join(root, path, '..'), { recursive: true });
    writeFileSync(join(root, path), body);
  };
  const save = () => {
    git('add', '-A');
    git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'change');
  };
  git('init', '-q', '-b', 'main');
  git('config', 'core.filemode', 'true');
  put(writers, note.repeat(9000));
  put(feature);
  put(extra);
  put(arb, read('before'));
  put('app/lib/tips/count.dart', 'int length(List<int> rows) {\n  final count = rows.length;\n  return count;\n}\n');
  save();
  const check = (edit, want = 'heavy stack app db') => {
    git('checkout', '-q', '--detach', 'main');
    put(writers, note.repeat(9001));
    edit();
    save();
    const result = run('bash', runner, 'main', 'HEAD');
    const on = result.split('\n').filter(line => line.endsWith('=true')).map(line => line.split('=')[0]);
    assert.equal(on.join(' '), want, String(edit));
  };
  check(() => put(feature, '# Hilfe\nEinkaufslisten.'), 'heavy');
  check(() => { put(feature, 'Guide'); put('site/build.mjs'); put('docs/RELEASE_AUTOMATION.md'); }, 'heavy');
  check(() => put('site/content/guides/de/example.md'), 'heavy app');
  check(() => put('docs/RELEASE.md'), 'heavy app');
  check(() => put(arb, read('after')), 'heavy app');
  check(() => put('app/lib/tips/count.dart',
    'int length(List<int> rows) {\n  final size = rows.length;\n  return size;\n}\n'), 'heavy app');
  check(() => put('supabase/migrations/20260101_role.sql'), 'heavy stack db');
  check(() => put('app/android/build.gradle.kts'), 'heavy stack app native db');
  check(() => put('app/lib/session/auth.dart'));
  check(() => put('app/lib/list/unknown.dart'));
  check(() => put(arb, '{'));
  check(() => put('releases/releases.json', '{}'));
  check(() => {
    for (let i = 0; i < 12; i++) put('docs/note-' + i + '.md');
  });
  check(() => put(folder + 'new.md'));
  check(() => put(extra, 'nested'));
  check(() => put(folder + 'not-md.sh'));
  check(() => put('.cursor/skills/verify-family-groceries/features/list.md'));
  check(() => put('.cursor/skills/verify-snacklist/helpers/env.sh'));
  check(() => put('.cursor/skills/verify-snacklist/recipes/test.md'));
  check(() => put('.claude/skills/verify-snacklist/features/list.md'));
  check(() => git('mv', feature, folder + 'moved.md'));
  check(() => rmSync(join(root, feature)));
  check(() => { rmSync(join(root, feature)); symlinkSync('FEATURES-FOR-WRITERS.md', join(root, feature)); });
  check(() => chmodSync(join(root, feature), 0o755));
  for (const data of ['', '\n\t', 'a\u0000b', '\u202Ex', 'x'.repeat(530000), Uint8Array.of(0xff, 0x61)]) {
    check(() => put(feature, data));
  }
});

test('only allowlisted static copy can skip integration coverage', () => {
  assert.equal(select([arb, 'app/lib/l10n/app_localizations_en.dart'], read, unused), 'copy');
  assert.equal(select([arb], read, () => true), 'full');
  for (const extra of ['app/lib/list/logic.dart', 'supabase/functions/list/index.ts', 'app/lib/l10n/other.dart',
    'app/ios/Runner/App.swift', 'app/lib/session/login.dart', 'app/l10n/app_it.arb', 'app/test/list/a.dart']) {
    assert.equal(select([arb, extra], read, unused), 'full');
  }
  for (const after of [{}, { ...next, extra: 'new' }, { hintStoreOrderBody: 'move {count} stores' },
    { hintStoreOrderBody: 'See https://example.com' }, { hintStoreOrderBody: 'x'.repeat(71) },
    { hintStoreOrderBody: 'Change the subscription price' }]) {
    assert(!editorial(JSON.stringify(old), JSON.stringify(after), unused));
  }
  for (const key of ['updateRequiredBody', 'tipPrivacyBody', 'addFieldHint', '@hintStoreOrderBody']) {
    assert(!editorial(JSON.stringify({ [key]: 'Previous wording' }), JSON.stringify({ [key]: 'Changed wording' }), unused));
  }
});

test('executable code, multiline strings, lint pragmas and missing files always retain integration tests', () => {
  const code = 'const milk = 3;';
  assert(onlyDocumentation(code, '// A unit.\n\n' + code));
  for (const changed of ['const milk = 4;', '/* ignored */\n' + code, '// ignore: lint\n' + code,
    "const v = '''\n// retained\n''';", '']) assert(!onlyDocumentation(code, changed));
});

test('impact follows reverse imports across exports, cycles and tests', () => {
  const graph = new Map([['screen', ['model', 'shared']], ['model', ['shared']], ['shared', ['model']],
    ['test', ['screen']], ['unrelated', []]]);
  assert.deepEqual(affected(graph, ['model']), ['model', 'screen', 'shared', 'test']);
});

test('the real CI filter narrows immutable copy, retaining full coverage for a broken diff', () => {
  const root = mkdtempSync(join(tmpdir(), 'ci-impact-'));
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
  const runner = fileURLToPath(new URL('../ci-changes.sh', import.meta.url));
  const run = () => execFileSync('bash', [runner, 'HEAD^1', 'HEAD'], { cwd: root, encoding: 'utf8' });
  const commit = body => {
    writeFileSync(join(root, arb), body);
    git('add', '.');
    git('-c', 'commit.gpgsign=false', '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'change');
  };
  try {
    git('init', '-q', '-b', 'main');
    mkdirSync(join(root, 'app/l10n'), { recursive: true });
    commit(read('before'));
    commit(read('after'));
    assert.match(run(), /heavy=false\nstack=false\napp=true/);
    commit('{');
    assert.match(run(), /heavy=true\nstack=true\napp=true/);
  } finally { rmSync(root, { recursive: true }); }
});

test('only a fresh local final rename in a single straight-line block is equivalent', () => {
  const file = 'app/lib/tips/row_count.dart';
  const base = 'int count(List<int> items) {\n  final size = items.length;\n  return size + 1;\n}\n';
  const classify = (a, b, paths = [file]) => select(paths, which => which === 'before' ? a : b, unused);
  const rename = a => a.replaceAll('size', 'rowCount');
  assert.equal(classify(base, rename(base)), 'local-rename');
  for (const other of ['app/lib/list/sync_manager.dart', 'app/lib/session/parse.dart', 'app/lib/list/repository.dart']) {
    assert.equal(classify(base, rename(base), [other]), 'full');
  }
  assert.equal(classify(base, rename(base), [file, 'app/lib/list/other.dart']), 'full');
  assert.equal(classify(base, rename(base).replace('+ 1', '+ 2')), 'full');
  assert.equal(classify(base, base.replace('size', 'rowCount')), 'full');
  assert.equal(classify(base, base.replaceAll('size', 'items')), 'full');
  for (const suspect of [
    base.replace('size + 1', 'item.size + 1'), base.replace('size + 1', 'item. size + 1'),
    base.replace('size + 1', 'f(size: size)'), base.replace('size + 1', "get('size')"),
    base.replace('size + 1', '(:size)'), base.replace('size + 1', '1'),
    base.replace('  return', '  if (true) {\n    return'), base.replace('int count(List<int> items)', 'class Count'),
    base + "final another = '''size''';", base + '/* size */', base.replace('size + 1', '#size'),
    base.replace('size + 1', "message('$size')"),
  ]) assert.equal(classify(suspect, rename(suspect)), 'full');
});
