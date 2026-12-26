// node design/studio/platform/build.mjs [--check] [--sprig <versioned ZIP>]
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { png } from '../../app-icon/raster.mjs';
import { deliver } from '../delivery.mjs';
import { ink } from '../identity/marks.mjs';
import { out } from '../lettering/assets.mjs';
import { paper, symbol, tile } from '../lettering/signatures.mjs';
import {
  adaptive,
  catalog,
  composer,
  densities,
  icon,
  json,
  launchers,
  layers,
  res,
  set,
  vectors,
} from './art.mjs';
import { proof } from './proof.mjs';
import { render } from './render.mjs';

const { values: { check, sprig } } = parseArgs({
  options: { check: { type: 'boolean' }, sprig: { type: 'string' } },
});
const target = new URL('platform/', out);
const archive = 'Snacklist-Platform.zip';
const files = new Map();
const decode = (s) => Buffer.from(s, 'base64');
const rgb = (s) => png(1024, 1024, decode(s));
const digest = (data) => createHash('sha256').update(data).digest('hex');
const rows = [['Kit', 'File', 'Use', 'SHA-256']];
const source = sprig === undefined ? fileURLToPath(new URL('Snacklist-Sprig.zip', out)) : resolve(sprig);
if (sprig !== undefined) {
  const revision = /^Snacklist-Sprig-([0-9a-f]{16})\.zip$/.exec(basename(source));
  assert(revision, 'Use --sprig with a versioned Snacklist-Sprig ZIP');
  assert.equal(digest(readFileSync(source)).slice(0, 16), revision[1], 'Sprig ZIP digest mismatch');
}
const folder = 'lettering/symbol/';
const entries = execFileSync('unzip', ['-Z1', source], { encoding: 'utf8' }).trimEnd().split('\n');
const inputs = new Map();
function original(file) {
  const path = folder + file;
  assert.equal(entries.filter((name) => name === path).length, 1, 'Expected one ' + path);
  const data = execFileSync('unzip', ['-p', source, path]);
  assert(data.length, 'Empty ' + path);
  inputs.set(file, data);
  return data;
}

const references = {
  'avatar-180.png': 'Web touch icon',
  'avatar-512.png': 'Google Play and web manifest any 512 px',
  'maskable-192.png': 'Web manifest maskable 192 px',
  'maskable-512.png': 'Web manifest maskable 512 px',
  'tab.svg': 'SVG favicon',
  'tab-48.png': 'PNG favicon',
};
function add(path, content, usage) {
  const data = Buffer.from(content);
  assert(!files.has(path), path);
  files.set(path, data);
  rows.push(['Platform', path, usage, digest(data)]);
}

// Keep the Sprig archive and its output directory read-only.
for (
  const [file, svg] of Object.entries({
    'apple-full': symbol(),
    'apple-small': symbol('full', true),
    'apple-ink': symbol('ink'),
    'apple-reverse': symbol('reverse'),
    avatar: tile('avatar'),
    maskable: tile('maskable'),
    tab: tile('tab'),
  })
) {
  const existing = new URL(folder + file + '.svg', out);
  if (sprig === undefined && existsSync(existing)) {
    assert.equal(readFileSync(existing, 'utf8').trim(), svg, file);
  }
  assert.equal(original(file + '.svg').toString().trim(), svg, 'Sprig mark changed ' + file);
}
const rasters = ['avatar-1024.png', ...Object.keys(references).filter((name) => name.endsWith('.png'))]
  .map((file) => {
    const [, kind, size] = file.match(/^(avatar|maskable|tab)-(\d+)\.png$/);
    const data = original(file);
    assert(
      data.readUInt32BE(0) === 0x89504e47 && data[24] === 8 && data[25] === 6,
      'PNG format ' + file,
    );
    if (file === 'avatar-512.png') assert(data.length <= 1024 * 1024, 'Play PNG size');
    return { file, size: Number(size), svg: tile(kind), image: data.toString('base64') };
  });
const runner = new URL('../../../app/' + set + '/Contents.json', import.meta.url);
assert.deepEqual(catalog, JSON.parse(readFileSync(runner, 'utf8')), 'Runner appearances changed');

const { chromium } = createRequire(import.meta.url)('../../../e2e/node_modules/playwright');
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ offline: true, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('request', (request) => {
    if (/^https?:/.test(request.url())) errors.push(request.url());
  });
  const art = await page.evaluate(render, {
    layers,
    vectors,
    densities,
    rasters,
    maskable: tile('maskable'),
    paper,
    ink,
  });
  const normal = rgb(art.normal);
  const reverse = decode(art.reverse);
  const tinted = rgb(art.tinted);
  add(set + '/Contents.json', json(catalog), 'Xcode single-size catalog');
  for (const [index, data] of [normal, reverse, tinted].entries()) {
    const name = catalog.images[index].filename;
    const alpha = index === 1;
    assert.equal(data.readUInt32BE(16), 1024, name);
    assert.equal(data.readUInt32BE(20), 1024, name);
    assert.equal(data[25], alpha ? 6 : 2, name);
    add(set + '/' + name, data, ['iOS default and App Store', 'iOS dark', 'iOS grayscale tint'][index]);
  }
  add(composer + '/icon.json', json(icon), 'Icon Composer source');
  add(composer + '/Assets/Apple.png', decode(art.apple), 'Default transparent foreground');
  add(composer + '/Assets/Reverse.png', reverse, 'Dark and mono transparent foreground');
  for (const [name, xml] of Object.entries(vectors)) {
    add(res + '/drawable/ic_launcher_' + name + '.xml', xml, 'Adaptive ' + name);
  }
  for (const [i, name] of launchers.entries()) {
    add(res + '/mipmap-anydpi-v26/' + name + '.xml', adaptive, 'Adaptive launcher');
    for (const [density, size] of Object.entries(densities)) {
      const file = res + '/mipmap-' + density + '/' + name + '.png';
      const data = decode(art.legacy[density][i]);
      assert.equal(data.readUInt32BE(16), size, file);
      assert.equal(data.readUInt32BE(20), size, file);
      add(file, data, 'Legacy launcher ' + size + ' px');
    }
  }
  add('web/icons/Icon-192.png', decode(art.web), 'Web manifest any 192 px');
  const html = proof(art, normal.toString('base64'), tinted.toString('base64'));
  add('Start-here.html', html, 'Offline review');
  await page.setContent(html);
  await page.evaluate(async () => {
    await Promise.all([...document.images].map((image) => image.decode()));
    await document.fonts.ready;
  });
  for (const width of [320, 358, 595, 712, 781, 920, 1080]) {
    await page.setViewportSize({ width, height: 900 });
    const ok = await page.evaluate(() =>
      document.documentElement.scrollWidth <= innerWidth &&
      [...document.querySelectorAll('section')].every((s) => s.scrollWidth <= s.clientWidth) &&
      [...document.querySelectorAll('.strip img')].every((i, j) =>
        i.width === i.height && i.width === [16, 24, 32, 48, 60, 80][j]
      )
    );
    assert(ok, 'Layout at ' + width);
  }
  assert.deepEqual(errors, []);
  add('Proof.png', await page.locator('main').screenshot(), 'View at 100%');
  console.log('Measured bounds', art.geometry);
} finally {
  await browser.close();
}

add('Use.md', readFileSync(new URL('Use.md', import.meta.url)), 'Decisions and constraints');
for (const [file, use] of Object.entries(references)) {
  rows.push(['Sprig', folder + file, use, digest(inputs.get(file))]);
}
files.set('Index.csv', Buffer.from(rows.map((row) => row.join(',')).join('\r\n') + '\r\n'));

for (const [name, data] of files) {
  const file = new URL(name, target);
  if (check) {
    assert(readFileSync(file).equals(data), 'Stale file ' + name);
  } else {
    mkdirSync(new URL('.', file), { recursive: true });
    writeFileSync(file, data);
  }
}
if (!check) deliver(archive, files);
const packed = fileURLToPath(new URL(archive, out));
const list = execFileSync('unzip', ['-Z1', packed], { encoding: 'utf8' });
assert.deepEqual(list.trimEnd().split('\n'), Array.from(files.keys()).sort());
for (const [name, data] of files) {
  const copy = execFileSync('unzip', ['-p', packed, name], { maxBuffer: 8 * 1024 * 1024 });
  assert(copy.equals(data), 'Stale archive entry ' + name);
}
console.log('Verified', files.size, 'platform files and all archive entries.');
