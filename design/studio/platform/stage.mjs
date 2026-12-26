// Stage the chosen launchers and startup art outside the app and checkout.
// node design/studio/platform/stage.mjs --out /tmp/NEW-DIRECTORY [--check]
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { symbol } from '../lettering/signatures.mjs';
import { addStartup } from './startup.mjs';

const { values } = parseArgs({ options: { out: { type: 'string' }, check: { type: 'boolean' } } });
assert(values.out && isAbsolute(values.out), 'Pass an absolute --out path');
const target = resolve(values.out);
// A direct child of a host temp root, never the root itself or a symlink.
const roots = new Set(['/tmp', tmpdir()].map((p) => realpathSync(p)));
const parent = realpathSync(dirname(target));
assert(roots.has(parent) && basename(target) !== '.', '--out must be a direct child of a host temp directory');
const dest = join(parent, basename(target));
if (existsSync(dest)) assert(!lstatSync(dest).isSymbolicLink(), 'Output must not be a symlink');
assert(values.check ? existsSync(dest) : !existsSync(dest), values.check ? 'Output does not exist' : 'Output already exists');

const base = resolve(fileURLToPath(new URL('../out/', import.meta.url)));
const kit = join(base, 'platform');
assert(!lstatSync(base).isSymbolicLink(), 'Output kit root must not be a symlink');
// Reject symlinks inside the kit tree; do not follow a substituted source.
function noLinks(path) {
  const relative = path.slice(base.length).split('/').filter(Boolean);
  let current = base;
  for (const part of relative) {
    current = join(current, part);
    assert(!lstatSync(current).isSymbolicLink(), `Symlink in kit: ${current}`);
  }
}
noLinks(kit);
const zip = join(base, 'Snacklist-Sprig.zip');
noLinks(zip);
noLinks(join(kit, 'Index.csv'));
const index = readFileSync(join(kit, 'Index.csv'));
const digest = (data) => createHash('sha256').update(data).digest('hex');
const rows = new Map();
for (const line of index.toString('utf8').split(/\r?\n/)) {
  const match = /^(Platform|Sprig),([^,]+),.*?,([a-f0-9]{64})$/.exec(line);
  if (match) rows.set(`${match[1]}:${match[2]}`, match[3]);
}
const ios = 'ios/Runner/';
const res = 'android/app/src/main/res/';
const platform = [
  `${ios}AppIcon.icon/icon.json`,
  ...['Apple.png', 'Reverse.png'].map((name) => `${ios}AppIcon.icon/Assets/${name}`),
  ...['Contents.json', 'AppIcon-1024.png', 'AppIcon-1024-dark.png', 'AppIcon-1024-tinted.png']
    .map((name) => `${ios}Assets.xcassets/AppIcon.appiconset/${name}`),
  ...['background', 'foreground', 'monochrome'].map((name) => `${res}drawable/ic_launcher_${name}.xml`),
  ...['ic_launcher', 'ic_launcher_round'].map((name) => `${res}mipmap-anydpi-v26/${name}.xml`),
  ...['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi'].flatMap((density) =>
    ['ic_launcher', 'ic_launcher_round'].map((name) => `${res}mipmap-${density}/${name}.png`)),
  'web/icons/Icon-192.png',
];
const sprig = new Map([
  ['avatar-512.png', 'web/icons/Icon-512.png'],
  ['avatar-180.png', 'web/icons/apple-touch-icon.png'],
  ['maskable-192.png', 'web/icons/Icon-maskable-192.png'],
  ['maskable-512.png', 'web/icons/Icon-maskable-512.png'],
  ['tab.svg', 'web/favicon.svg'],
  ['tab-48.png', 'web/favicon.png'],
]);
const files = new Map();
for (const path of platform) {
  noLinks(join(kit, path));
  const data = readFileSync(join(kit, path));
  assert.equal(digest(data), rows.get(`Platform:${path}`), `Stale Platform asset: ${path}`);
  files.set(path, data);
}
const entries = execFileSync('unzip', ['-Z1', zip], { encoding: 'utf8' }).trimEnd().split('\n');
for (const [file, destPath] of sprig) {
  const path = `lettering/symbol/${file}`;
  assert.equal(entries.filter((entry) => entry === path).length, 1, `Expected one ${path}`);
  const data = execFileSync('unzip', ['-p', zip, path]);
  assert.equal(digest(data), rows.get(`Sprig:${path}`), `Stale Sprig asset: ${path}`);
  files.set(destPath, data);
}
assert.equal(files.size, 29, 'Expected 29 distinct launcher files');
// Pin just the selected files. Repacking or updating the surrounding
// guide must leave this digest unchanged.
function checksums() {
  return Buffer.from([...files].sort(([a], [b]) => a.localeCompare(b, 'en'))
    .map(([path, data]) => `${digest(data)}  ${path}\n`).join(''));
}
assert.equal(digest(checksums()), '546f9203b9445591ecabf510488671bf4e094c8e86c079bd4ce93e899cf78ddf',
  'The approved launcher files changed');
for (const edition of ['full', 'reverse']) {
  const name = `lettering/symbol/apple-${edition}.svg`;
  const source = execFileSync('unzip', ['-p', zip, name], { encoding: 'utf8' });
  assert.equal(source.trim(), symbol(edition).trim(), `Stale Sprig master ${name}`);
}
await addStartup(files);
assert.equal(files.size, 39, 'Expected 29 launcher and ten startup files');
files.set('SHA256SUMS', checksums());

function entriesBelow(dir, prefix = '') {
  const found = [];
  for (const name of readdirSync(dir).sort()) {
    const path = join(dir, name);
    const relative = prefix ? `${prefix}/${name}` : name;
    const stat = lstatSync(path);
    assert(!stat.isSymbolicLink(), `Symlink in overlay: ${relative}`);
    if (stat.isDirectory()) found.push(...entriesBelow(path, relative));
    else {
      assert(stat.isFile(), `Not a regular file: ${relative}`);
      found.push(relative);
    }
  }
  return found;
}
if (!values.check) {
  mkdirSync(dest); // Exclusive: never remove or overwrite another directory.
  for (const [path, data] of files) {
    const output = join(dest, path);
    mkdirSync(dirname(output), { recursive: true });
    writeFileSync(output, data, { flag: 'wx' });
  }
}
assert.deepEqual(entriesBelow(dest).sort(), [...files.keys()].sort(), 'Overlay contains missing or extra files');
for (const [path, data] of files) assert(readFileSync(join(dest, path)).equals(data), `Output mismatch: ${path}`);
console.log(`Checked 29 launcher and ten startup files in ${dest}`);
