import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { affected, editorial, onlyDocumentation, select } from './impact.mjs';

const old = { hintStoreOrderBody: 'Move stores into the order you visit them.' };
const next = { hintStoreOrderBody: 'Arrange stores in the order you visit them.' };
const read = which => JSON.stringify(which === 'before' ? old : next);
const unused = () => false;
const arb = 'app/l10n/app_en.arb';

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
