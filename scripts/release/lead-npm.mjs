// Independent reviewer only. No PR checkout, credentials, install scripts,
// repository npm configuration, or shared cache. Never run this in Guard.
import { Buffer } from 'node:buffer';
import { execFileSync, spawnSync } from 'node:child_process';
import { lstatSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { inspectDependencies, npmDigest } from '../../ops/release-guard/lib/lead-dependencies.mjs';

const check = ok => { if (!ok) throw new Error('npm update needs manual review'); };
const manifest = 'e2e/package.json';
const lock = 'e2e/package-lock.json';
const version = /^\^?\d+\.\d+\.\d+$/;
const packageName = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/;

function protectedFiles(base) {
  const git = (...args) => execFileSync('git', ['--no-replace-objects', ...args], {
    cwd: new URL('../../', import.meta.url), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
  });
  git('merge-base', '--is-ancestor', base, 'refs/remotes/origin/main');
  return [manifest, lock].map(path => git('cat-file', 'blob', base + ':' + path));
}

function directChanges(before, after) {
  const from = JSON.parse(before);
  const to = JSON.parse(after);
  check(from.private === true && !from.workspaces && !from.overrides && !from.optionalDependencies &&
    !from.peerDependencies && !from.bundleDependencies && !from.bundledDependencies);
  const exact = [];
  const caret = [];
  for (const [name, old] of Object.entries(from.devDependencies)) {
    const next = to.devDependencies[name];
    check(packageName.test(name) && typeof old === 'string' && version.test(old) &&
      typeof next === 'string' && version.test(next));
    if (old !== next) (next.startsWith('^') ? caret : exact).push(name + '@' + next.replace(/^\^/, ''));
  }
  check(exact.length + caret.length > 0);
  return [[exact, '--save-exact'], [caret, '--save-prefix=^']];
}

function run(cwd, specs, flag, exec) {
  const bin = dirname(process.execPath);
  const result = exec(join(bin, 'npm'), ['install', '--package-lock-only', '--ignore-scripts',
    '--no-audit', '--no-fund', '--no-update-notifier', '--workspaces=false', '--save-dev', flag,
    '--registry=https://registry.npmjs.org/', '--fetch-retries=1', '--fetch-timeout=20000',
    '--userconfig=' + join(cwd, 'user.ini'), '--globalconfig=' + join(cwd, 'global.ini'), '--', ...specs], {
    cwd, stdio: 'ignore', timeout: 90000, env: {
      PATH: bin + ':/usr/bin:/bin', HOME: cwd, TMPDIR: cwd, npm_config_cache: join(cwd, 'cache'),
    },
  });
  check(result.status === 0 && !result.error);
}

// Only the two original blobs go on disk. A PR can propose a new numeric
// version for an existing dependency, never a package source or command.
export function reproduceNpm(base, changes, readBase = protectedFiles, exec = spawnSync) {
  check(typeof base === 'string' && /^(?!0{40}$)[a-f0-9]{40}$/.test(base));
  const expected = inspectDependencies(changes);
  check(expected.npmDigest && !expected.legal.length);
  const [pkg, graph] = readBase(base);
  const target = changes.find(f => f.path === manifest);
  const targetLock = changes.find(f => f.path === lock);
  check(pkg === target.before && graph === targetLock.before);
  for (const [name, item] of Object.entries(JSON.parse(graph).packages)) {
    if (!name) continue;
    check(!item.link && !item.hasInstallScript && typeof item.resolved === 'string' &&
      item.resolved.startsWith('https://registry.npmjs.org/'));
  }
  const updates = directChanges(pkg, target.after);
  const root = mkdtempSync(join(tmpdir(), 'snacklist-npm-review-'));
  try {
    const a = join(root, 'package.json');
    const b = join(root, 'package-lock.json');
    writeFileSync(a, pkg, { flag: 'wx', mode: 0o600 });
    writeFileSync(b, graph, { flag: 'wx', mode: 0o600 });
    for (const [specs, flag] of updates) {
      if (specs.length) run(root, specs, flag, exec);
    }
    check(!lstatSync(join(root, 'node_modules'), { throwIfNoEntry: false }));
    const output = (path, expectedText) => {
      const st = lstatSync(path);
      check(st.isFile() && st.nlink === 1 && st.size <= 512 * 1024);
      const bytes = readFileSync(path);
      check(bytes.equals(Buffer.from(expectedText)));
      return bytes.toString('utf8');
    };
    const digest = npmDigest(output(a, target.after), output(b, targetLock.after));
    check(digest === expected.npmDigest);
    return digest;
  } finally { rmSync(root, { force: true, recursive: true }); }
}
