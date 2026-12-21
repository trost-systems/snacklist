import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve as path } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { chromium } from '../../../e2e/node_modules/playwright/index.mjs';
import { contrast, resolve } from '../colour/palette.mjs';
import { page } from '../lettering/assets.mjs';
import { signature } from '../lettering/signatures.mjs';
import { digest } from '../products/fingerprint.mjs';
import { checkedFrame } from '../products/recording.mjs';
import { libraryArt } from '../review/product-art.mjs';
import { scale as font } from '../type/scale.mjs';
import { uri } from '../web/assets.mjs';
import { cover } from './cover.mjs';
import { captions, fonts, review } from './review.mjs';
import { locales, records, root, sizes, strip } from './scenes.mjs';

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');
const inputs = process.argv.slice(2);
if (![0, 2].includes(inputs.length)) throw Error('Pass the squeeze and editor capture directories together.');
const plan = records();
function svg(source, width, height = width) {
  return uri(source.replace(/ width="\d+" height="\d+"/, '')
    .replace('<svg ', '<svg width="' + width + '" height="' + height + '" '));
}
const mark = svg(signature('sprig', 'horizontal-small'), 1280, 288);
const groceries = libraryArt();
const squeeze = read('../campaign/squeeze/parts.svg')
  .replace('viewBox="0 0 360 360"', 'viewBox="-80 -180 600 600"');
assert(squeeze.includes('data-art="brush"') && squeeze.includes('<g data-art="tube"'));
const art = {
  squeeze: svg(squeeze.replace('data-art="brush"', 'data-art="brush" display="none"'), 2400),
  brush: svg(squeeze.slice(0, squeeze.indexOf('<g data-art="tube"')) + '</svg>', 2400),
  tooth: svg(read('../campaign/squeeze/tooth.svg'), 688, 656),
  ...Object.fromEntries(['bread', 'paste', 'banana'].map(id => [id, svg(groceries['groceries/' + id + '.svg'], 640)])),
};

const work = mkdtempSync(join(tmpdir(), 'snacklist-listing-'));
const local = file => join(work, 'bundle', file);
function save(file, value) {
  mkdirSync(dirname(local(file)), { recursive: true });
  writeFileSync(local(file), value);
}

// Stage original files byte-for-byte, including the Flutter sidecars. The
// review ZIP keeps them in a visible folder so extraction cannot omit them.
function originals() {
  const sources = {};
  for (const { frame, required, crop } of plan) {
    if (sources[frame]) continue;
    const directory = inputs[frame.startsWith('editor-') ? 1 : 0] || fileURLToPath(new URL('evidence/', root));
    const receipts = existsSync(path(directory, '.products')) ? '.products' : 'receipts';
    const proof = readFileSync(path(directory, receipts, frame + '.json'));
    save('evidence/' + frame, readFileSync(path(directory, frame)));
    save('evidence/.products/' + frame + '.json', proof);
    const data = checkedFrame(local('evidence/' + frame), required);
    const height = frame.startsWith('editor-') ? 476 : 780;
    assert.deepEqual([data.readUInt32BE(16), data.readUInt32BE(20)], [crop[2], height * 3]);
    sources[frame] = { receipt: JSON.parse(proof), sha256: digest(proof) };
  }
  return sources;
}

function magick(args) {
  return execFileSync('magick', [...args, '-depth', '8', '-strip', 'png24:-'],
    { timeout: 30_000, maxBuffer: 8_000_000 });
}

async function render(tab, record) {
  const { frame, file, size, crop, theme } = record;
  const palette = resolve('whole', theme, 'light');
  assert(contrast(palette['on-cover'], palette.cover) >= 4.5);
  const { png, place, areas, ratio, failures } = await tab.evaluate(cover, { record, art, palette, font, mark });
  assert.deepEqual(failures, [], [file, ...failures].join(' · '));
  assert(ratio < .20, 'Too much lettering in ' + file);
  const [left, top, width, height] = place;
  const [x, y, w, h] = crop;
  assert.equal(height, Math.round(width * h / w));
  const coverFile = join(work, 'cover.png');
  writeFileSync(coverFile, Buffer.from(png, 'base64'));
  const pixels = magick([
    coverFile, '(', local('evidence/' + frame), '-crop', w + 'x' + h + '+' + x + '+' + y, '+repage',
    '-filter', 'Lanczos', '-resize', width + 'x', ')', '-geometry', '+' + left + '+' + top, '-composite',
  ]);
  save(file, pixels);
  return { file, size, sha256: digest(pixels), frame, crop, place, areas, ratio };
}

try {
  const sources = originals();
  const images = [];
  const browser = await chromium.launch();
  try {
    const tab = await browser.newPage({ offline: true });
    await tab.setContent(page('<style>/*STYLE*/</style>', fonts, ''));
    for (const record of plan) images.push(await render(tab, record));
  } finally {
    await browser.close();
  }
  const paper = resolve('whole', 'Tomato', 'light').paper;
  for (const locale of locales) {
    for (const set of sizes) {
      const group = plan.filter(r => r.locale === locale && r.set === set).map(r => local(r.file));
      for (const width of [112, 358]) {
        save(strip(locale, set, width), magick([
          ...group, '-resize', width + 'x', '-bordercolor', paper, '-border', '4x0', '+append',
        ]));
      }
    }
  }
  save('manifest.json', JSON.stringify({ status: 'draft', sources, images }, null, 2) + '\n');
  save('captions.md', captions(plan));
  save('index.html', review(plan, mark));
  save('copy.json', read('copy.json'));
  cpSync(local(''), root, { recursive: true });
  console.log(images.length, 'private phone screenshots from', Object.keys(sources).length, 'verified Flutter frames.');
} finally {
  rmSync(work, { recursive: true, force: true });
}
