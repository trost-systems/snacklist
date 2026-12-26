// Optional local SDK proof. All compiler outputs go to a fresh temporary
// directory. No signing, app builds, emulator launch or installation.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { out, page } from '../lettering/assets.mjs';
import { composer, densities, ios, launchers, res, vectors } from './art.mjs';

const root = fileURLToPath(new URL('platform/', out));
const temp = mkdtempSync(join(tmpdir(), 'launcher-'));
const run = (binary, ...args) => execFileSync(binary, args, { encoding: 'utf8' }).trim();
const read = (file) => readFileSync(new URL(file, import.meta.url), 'utf8');

function android() {
  const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT ||
    join(homedir(), 'Library/Android/sdk');
  const aapt = (...args) => run(join(sdk, 'build-tools/36.0.0/aapt2'), ...args);
  const source = read('../../../app/android/app/src/main/AndroidManifest.xml');
  const refs = ['icon', 'roundIcon'].map((key, i) => {
    const ref = `android:${key}="@mipmap/${launchers[i]}"`;
    assert(source.includes(ref), ref);
    return ref;
  });
  const manifest = join(temp, 'AndroidManifest.xml');
  const resources = join(temp, 'res.zip');
  const apk = join(temp, 'icons.apk');
  writeFileSync(
    manifest,
    `<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    package="com.snacklist.app"><application ${refs.join(' ')}/></manifest>`,
  );
  aapt('compile', '--dir', join(root, res), '-o', resources);
  aapt(
    'link',
    '--manifest',
    manifest,
    '--min-sdk-version',
    '24',
    '--target-sdk-version',
    '36',
    '-I',
    join(sdk, 'platforms/android-36/android.jar'),
    resources,
    '-o',
    apk,
  );
  const table = aapt('dump', 'resources', apk);
  for (const name of launchers) {
    const tree = aapt('dump', 'xmltree', apk, '--file', `res/mipmap-anydpi-v26/${name}.xml`);
    for (const layer of Object.keys(vectors)) {
      assert(tree.includes('E: ' + layer) && table.includes('drawable/ic_launcher_' + layer), layer);
    }
    for (const dp of Object.keys(densities)) assert(table.includes(`mipmap-${dp}-v4/${name}.png`), dp);
  }
  console.log('Android passed. Both adaptive launchers and all legacy sizes linked.');
}

const xcrun = (...args) => run('xcrun', '--sdk', 'iphonesimulator', ...args);
function compile(layered) {
  const dir = join(temp, layered ? 'combined' : 'catalog');
  mkdirSync(dir);
  const inputs = [join(root, ios, 'Assets.xcassets')];
  if (layered) inputs.unshift(join(root, composer));
  xcrun(
    'actool',
    ...inputs,
    '--compile',
    dir,
    '--platform',
    'iphonesimulator',
    '--target-device',
    'iphone',
    '--target-device',
    'ipad',
    '--minimum-deployment-target',
    '17.0',
    '--app-icon',
    'AppIcon',
    '--output-partial-info-plist',
    join(dir, 'Info.plist'),
    '--output-format',
    'human-readable-text',
    '--errors',
    '--warnings',
  );
  const raw = xcrun('assetutil', '--info', join(dir, 'Assets.car'));
  const entries = JSON.parse(raw).filter((entry) => entry.Name === 'AppIcon');
  for (const appearance of ['UIAppearanceLight', 'UIAppearanceDark', 'ISAppearanceTintable']) {
    if (layered) {
      assert(
        entries.some((e) => e.AssetType === 'IconImageStack' && e.Appearance === appearance),
        appearance + ' stack',
      );
    }
    for (const idiom of ['phone', 'pad']) {
      const entry = entries.find((e) =>
        e.AssetType === 'Icon Image' && e.Idiom === idiom &&
        (e.Appearance ?? 'UIAppearanceLight') === appearance
      );
      assert(entry?.PixelWidth === 1024 && entry.PixelHeight === 1024, idiom + ' ' + appearance);
      assert.equal(entry.Opaque, layered || appearance !== 'UIAppearanceDark', appearance);
    }
  }
  console.log(
    layered ? 'Combined iOS icon stacks and images passed.' : 'Standalone iOS catalog passed.',
  );
}

function preview(name, source = join(root, composer), options = []) {
  const binary = join(
    run('xcode-select', '-p'),
    '../Applications/Icon Composer.app/Contents/Executables/ictool',
  );
  const file = join(temp, name + '.png');
  run(
    binary,
    source,
    '--export-image',
    '--output-file',
    file,
    '--platform',
    'iOS',
    '--rendition',
    name,
    '--width',
    '120',
    '--height',
    '120',
    '--scale',
    '1',
    ...options,
  );
  const img = readFileSync(file);
  assert.equal(img.readUInt32BE(16), 120);
  assert.equal(img.readUInt32BE(20), 120);
  return 'data:image/png;base64,' + img.toString('base64');
}

// Compare the bend in the check with the body at the same height. A local
// 3 x 3 median avoids treating one antialiased edge as an entire region.
async function contrast(src) {
  const img = new Image();
  img.src = src;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 120;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const linear = (v) => v < .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  function median(x) {
    const data = ctx.getImageData(x - 1, 75, 3, 3).data;
    const levels = [];
    for (let i = 0; i < data.length; i += 4) {
      levels.push(
        .2126 * linear(data[i] / 255) + .7152 * linear(data[i + 1] / 255) +
          .0722 * linear(data[i + 2] / 255),
      );
    }
    return levels.sort((a, b) => a - b)[4];
  }
  const a = median(55);
  const b = median(73);
  return ((Math.max(a, b) + .05) / (Math.min(a, b) + .05)).toFixed(2);
}

async function probe(tab) {
  const modes = ['TintedDark', 'TintedLight', 'ClearDark', 'ClearLight'];
  const measurements = [];
  for (const [gray, alpha] of [[1, 1], [.8, 1], [.55, 1], [1, .75]]) {
    const copy = join(temp, `Probe-${gray}-${alpha}.icon`);
    cpSync(join(root, composer), copy, { recursive: true });
    const file = join(copy, 'icon.json');
    const design = JSON.parse(readFileSync(file, 'utf8'));
    const reverse = design.groups[0].layers.find((layer) => layer.name === 'Reverse');
    const mono = (property) => reverse[property].find((item) => item.appearance === 'tinted');
    mono('fill-specializations').value.solid = 'extended-gray:' + gray.toFixed(5) + ',1.00000';
    mono('opacity-specializations').value = alpha;
    writeFileSync(file, JSON.stringify(design));
    const row = { gray, alpha };
    for (const name of modes) row[name] = await tab.evaluate(contrast, preview(name, copy));
    measurements.push(row);
  }
  console.table(measurements);
  for (const value of ['0.12', '0.30']) {
    const src = preview('TintedDark', join(root, composer), ['--tint-color', value]);
    console.log('TintedDark preview', value, await tab.evaluate(contrast, src));
  }
}

async function previews() {
  const variants = ['Default', 'Dark', 'TintedLight', 'TintedDark', 'ClearLight', 'ClearDark'];
  const samples = variants.map((name) => {
    const label = name.replace(
      /(Light|Dark)$/,
      (part) => name === part ? part : ' ' + part.toLowerCase(),
    );
    return `<figure><img alt="" src="${preview(name)}"><figcaption>${label}</figcaption></figure>`;
  });
  const version = run('xcodebuild', '-version').split('\n')[0];
  const html = `<!doctype html><meta charset="utf-8"><style>/*STYLE*/</style>
    <main><header><h1>Icon Composer</h1><span>${version} · iOS · 120 px · Private draft</span></header>
    <section class="samples">${samples.join('')}</section></main>`;
  const css = read('proof.css') + `
    body{background:#fff8e9;color:#29151c} section{padding:24px 38px;background:#ffe1cd}
    figure{min-width:0} img{width:120px}`;
  const { chromium } = createRequire(import.meta.url)('../../../e2e/node_modules/playwright');
  const browser = await chromium.launch();
  try {
    const tab = await browser.newPage({ offline: true });
    await tab.setContent(page(html, css, ''));
    await tab.evaluate(() => document.fonts.ready);
    await tab.locator('main').screenshot({ path: join(root, 'Xcode.png') });
    if (process.argv.includes('--probe')) await probe(tab);
  } finally {
    await browser.close();
  }
  console.log('Six native previews in out/platform/Xcode.png.');
}

try {
  const target = process.argv[2] ?? 'all';
  assert(['android', 'ios', 'all'].includes(target), 'Choose android, ios or all');
  if (target !== 'ios') android();
  if (target !== 'android') {
    compile(false);
    compile(true);
    await previews();
  }
} finally {
  rmSync(temp, { recursive: true, force: true });
}
