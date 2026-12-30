// Mac reviewer only. Resolve the protected app and Widgetbook in a clean
// cache, then solve the proposed version changes offline. No PR checkout,
// project scripts, Flutter build, test process or signing key is needed.
import { Buffer } from 'node:buffer';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { inspectDependencies, pubDigest } from '../../ops/release-guard/lib/lead-dependencies.mjs';

const manifest = 'app/pubspec.yaml';
const lock = 'app/pubspec.lock';
const book = 'app/widgetbook/pubspec.yaml';
const bookLock = 'app/widgetbook/pubspec.lock';
const check = ok => { if (!ok) throw new Error('Pub update needs manual review'); };
const git = (cwd, ...args) => execFileSync('/usr/bin/git', ['--no-replace-objects', ...args], {
  cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 15000,
  env: { PATH: '/usr/bin:/bin', GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null' },
});

function protectedInputs(base) {
  const cwd = new URL('../../', import.meta.url);
  git(cwd, 'merge-base', '--is-ancestor', base, 'refs/remotes/origin/main');
  const read = path => git(cwd, 'cat-file', 'blob', base + ':' + path);
  const pin = JSON.parse(read('.fvmrc')).flutter;
  check(typeof pin === 'string' && /^\d+\.\d+\.\d+$/.test(pin));
  const sdk = join(homedir(), 'fvm/versions', pin);
  const info = JSON.parse(readFileSync(join(sdk, 'bin/cache/flutter.version.json'), 'utf8'));
  check(info.frameworkVersion === pin && info.channel === 'stable' &&
    info.frameworkRevision === git(sdk, 'rev-parse', 'HEAD').trim());
  return { sdk, files: new Map([manifest, lock, book, bookLock].map(path => [path, read(path)])) };
}

function bytes(path) {
  const st = lstatSync(path);
  check(st.isFile() && st.nlink === 1 && st.size > 0 && st.size <= 512 * 1024);
  return readFileSync(path);
}

// Require a real license and include nested attribution files. A moved,
// added, removed or even slightly edited notice needs manual review.
function licenseTree(cache, name, version, expected) {
  const id = name + '-' + version;
  check(bytes(join(cache, 'hosted-hashes/pub.dev', id + '.sha256')).toString() === expected);
  const dir = join(cache, 'hosted/pub.dev', id);
  check(lstatSync(dir).isDirectory());
  const files = [];
  let count = 0;
  function walk(prefix) {
    for (const entry of readdirSync(join(dir, prefix), { withFileTypes: true })) {
      check(++count <= 10000 && (entry.isFile() || entry.isDirectory()));
      const path = prefix + entry.name;
      if (entry.isDirectory()) walk(path + '/');
      else if (/licen[cs]e|copying|notice|copyright|patents|third[-_. ]?party/i.test(path)) {
        check(files.length < 100);
        files.push(path);
      }
    }
  }
  walk('');
  check(files.some(f => /^licen[cs]e(?:\.(?:txt|md))?$/i.test(f)));
  const hash = createHash('sha256');
  for (const path of files.sort()) {
    const data = bytes(join(dir, path));
    check(data.toString('utf8').trim());
    hash.update(JSON.stringify([path, data.length])).update(data);
  }
  return hash.digest('hex');
}

export function reproducePub(base, changes, readBase = protectedInputs, exec = spawnSync) {
  check(typeof base === 'string' && /^(?!0{40}$)[a-f0-9]{40}$/.test(base));
  const expected = inspectDependencies(changes);
  check(!expected.legal.length && expected.pubDigest && expected.pubArchives?.length);
  const { sdk, files } = readBase(base);
  check(changes.every(f => f.before === files.get(f.path)));
  const proposed = new Map(changes.map(f => [f.path, f.after]));
  const root = mkdtempSync(join(tmpdir(), 'snacklist-pub-review-'));
  const cache = join(root, 'cache');
  const pub = (cwd, ...args) => {
    const result = exec(join(sdk, 'bin/cache/dart-sdk/bin/dart'), ['pub', ...args], {
      cwd, stdio: 'ignore', timeout: 120000, env: {
        PATH: '/usr/bin:/bin', HOME: root, TMPDIR: root, DART_SUPPRESS_ANALYTICS: 'true',
        FLUTTER_ROOT: sdk, PUB_CACHE: cache, PUB_HOSTED_URL: 'https://pub.dev',
      },
    });
    check(result.status === 0 && !result.error && !result.signal);
  };
  try {
    const app = join(root, 'app');
    const widget = join(app, 'widgetbook');
    mkdirSync(widget, { recursive: true, mode: 0o700 });
    for (const path of [manifest, lock, book, bookLock]) {
      writeFileSync(join(root, path), files.get(path), { flag: 'wx', mode: 0o600 });
    }
    for (const dir of [app, widget]) pub(dir, 'get', '--no-example', '--enforce-lockfile');
    const licenses = [];
    for (const pair of expected.pubArchives) {
      const [name, from, to, previous, current] = pair;
      const old = licenseTree(cache, name, from, previous);
      pub(root, 'cache', 'add', name, '--version', to);
      const next = licenseTree(cache, name, to, current);
      check(old === next);
      licenses.push([...pair, old, next]);
    }
    // inspectDependencies only permits numeric substitutions at existing
    // version scalars. Never put either proposed lock in the solver's input.
    const input = join(root, manifest);
    check(bytes(input).equals(Buffer.from(files.get(manifest))));
    writeFileSync(input, proposed.get(manifest));
    for (const dir of [app, widget]) pub(dir, 'get', '--no-example', '--offline');
    const output = path => {
      const data = bytes(join(root, path));
      check(data.equals(Buffer.from(proposed.get(path) ?? files.get(path))));
      return data.toString('utf8');
    };
    output(book);
    const widgetText = output(bookLock);
    const digest = pubDigest(output(manifest), output(lock), proposed.has(bookLock) ? widgetText : undefined);
    check(digest === expected.pubDigest);
    return { digest, licenses };
  } finally { rmSync(root, { force: true, recursive: true }); }
}
