import assert from 'node:assert/strict';
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { test } from 'node:test';
import { inspectDependencies } from '../../ops/release-guard/lib/lead-dependencies.mjs';
import { reproduceNpm } from './lead-npm.mjs';

const base = 'a'.repeat(40);
const json = value => JSON.stringify(value, null, 2) + '\n';
function files(name, updated) {
  const devDependencies = { [name]: updated ? '^1.2.4' : '^1.2.3', 'exact-tool': updated ? '2.4.0' : '2.3.4' };
  const packages = { '': { devDependencies } };
  for (const [key, spec] of Object.entries(devDependencies)) {
    const version = spec.replace(/^\^/, '');
    const leaf = key.split('/').at(-1);
    packages['node_modules/' + key] = {
      version, resolved: 'https://registry.npmjs.org/' + key + '/-/' + leaf + '-' + version + '.tgz',
      integrity: 'sha512-' + (updated ? 'b' : 'a').repeat(86) + '==', dev: true, license: 'MIT',
    };
  }
  return [json({ private: true, devDependencies }), json({ lockfileVersion: 3, packages })];
}

function fixture(name = '@example/runner') {
  const before = files(name, false);
  const after = files(name, true);
  const changes = ['e2e/package.json', 'e2e/package-lock.json'].map((path, i) =>
    ({ path, status: 'modified', before: before[i], after: after[i] }));
  const read = sha => { assert.equal(sha, base); return before; };
  return { before, after, changes, read };
}

test('npm sees only protected inputs, fixed options and exact numeric targets in an isolated directory', () => {
  const { before, after, changes, read } = fixture();
  const calls = [];
  let scratch;
  const result = reproduceNpm(base, changes.toReversed(), read, (cmd, args, options) => {
    const { cwd, env } = options;
    const bin = dirname(process.execPath);
    assert.equal(cmd, join(bin, 'npm'));
    assert.equal(options.stdio, 'ignore');
    assert(!options.shell && options.timeout > 0);
    assert.deepEqual(env, { PATH: bin + ':/usr/bin:/bin', HOME: cwd, TMPDIR: cwd, npm_config_cache: join(cwd, 'cache') });
    assert.deepEqual(readdirSync(cwd).sort(), ['package-lock.json', 'package.json']);
    assert.equal(lstatSync(cwd).mode & 0o777, 0o700);
    assert.equal(args[0], 'install');
    for (const flag of ['--ignore-scripts', '--package-lock-only', '--no-audit', '--no-fund', '--workspaces=false',
      '--save-dev', '--registry=https://registry.npmjs.org/', '--userconfig=' + join(cwd, 'user.ini'),
      '--globalconfig=' + join(cwd, 'global.ini')]) assert(args.includes(flag), flag);
    calls.push([args.find(arg => arg === '--save-exact' || arg.startsWith('--save-prefix=')), ...args.slice(args.indexOf('--') + 1)]);
    if (!scratch) scratch = cwd;
    assert.equal(cwd, scratch);
    for (const [i, file] of ['package.json', 'package-lock.json'].entries()) {
      const path = join(cwd, file);
      assert.equal(lstatSync(path).mode & 0o777, 0o600);
      assert.equal(readFileSync(path, 'utf8'), before[i]);
      if (calls.length === 2) writeFileSync(path, after[i]);
    }
    return { status: 0 };
  });
  assert.deepEqual(calls, [['--save-exact', 'exact-tool@2.4.0'], ['--save-prefix=^', '@example/runner@1.2.4']]);
  assert.equal(result, inspectDependencies(changes).npmDigest);
  assert.match(result, /^[a-f0-9]{64}$/);
  assert(!existsSync(scratch));
});

test('rejects invalid bases, sensitive packages and substituted input before starting npm', () => {
  let ran = false;
  const exec = () => { ran = true; return { status: 1 }; };
  const { changes, read } = fixture();
  for (const bad of ['HEAD', '0'.repeat(40), base + '^', '--help']) {
    assert.throws(() => reproduceNpm(bad, changes, read, exec), /manual review/);
  }
  assert.throws(() => reproduceNpm(base, changes, () => { throw new Error('not an ancestor'); }, exec), /not an ancestor/);
  for (const name of ['--flag', 'posthog-js']) {
    const other = fixture(name);
    assert.throws(() => reproduceNpm(base, other.changes, other.read, exec), /manual review/);
  }
  for (const edit of [
    f => { f.before[0] += ' '; }, f => { f.before[1] += ' '; },
    f => { f.changes[0].after = json({ ...JSON.parse(f.after[0]), scripts: { install: 'unexpected' } }); },
    f => { f.changes[1].after = f.after[1].replace('registry.npmjs.org', 'untrusted.invalid'); },
    f => { f.changes[1].after = f.after[1].replace('integrity', 'other'); },
    f => { f.changes.push({ path: 'e2e/.npmrc', status: 'added' }); },
    f => { f.changes.pop(); },
  ]) {
    const f = fixture();
    edit(f);
    assert.throws(() => reproduceNpm(base, f.changes, f.read, exec), /manual review/);
  }
  assert(!ran);
});

test('a failed or divergent resolution leaves no receipt, cache or working files', () => {
  const { changes, read, after } = fixture();
  for (const fault of [
    () => ({ status: 1 }), () => ({ status: null, error: new Error('timeout') }),
    () => { throw new Error('spawn error'); },
    cwd => { mkdirSync(join(cwd, 'node_modules')); },
    cwd => { writeFileSync(join(cwd, 'package.json'), after[0] + ' '); },
    cwd => { writeFileSync(join(cwd, 'package-lock.json'), after[1] + ' '); },
    cwd => { unlinkSync(join(cwd, 'package-lock.json')); symlinkSync('package.json', join(cwd, 'package-lock.json')); },
  ]) {
    let scratch;
    assert.throws(() => reproduceNpm(base, changes, read, (cmd, args, { cwd, env }) => {
      assert.equal(cmd, join(dirname(process.execPath), 'npm'));
      scratch = cwd;
      mkdirSync(env.npm_config_cache, { recursive: true });
      writeFileSync(join(cwd, 'package.json'), after[0]);
      writeFileSync(join(cwd, 'package-lock.json'), after[1]);
      return args.includes('--save-exact') ? { status: 0 } : fault(cwd) ?? { status: 0 };
    }), /manual review|spawn error/);
    assert(scratch && !existsSync(scratch));
  }
});
