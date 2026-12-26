import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve as path } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { chromium } from '../../../e2e/node_modules/playwright/index.mjs';
import { resolve } from '../colour/palette.mjs';
import { digest } from '../products/fingerprint.mjs';
import { checkedFrame } from '../products/recording.mjs';
import { coverTab, drawCover, mark } from './draw.mjs';
import { captions, review } from './review.mjs';
import { locales, records, root, sizes, strip } from './scenes.mjs';

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');
const inputs = process.argv.slice(2);
if (![0, 2].includes(inputs.length)) throw Error('Pass the squeeze and editor capture directories together.');
const plan = records();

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
  const { frame, file, size, crop } = record;
  const { png, place, areas, ratio } = await drawCover(tab, record);
  const [left, top, width] = place;
  const [x, y, w, h] = crop;
  const coverFile = join(work, 'cover.png');
  writeFileSync(coverFile, png);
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
    const tab = await coverTab(browser);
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
