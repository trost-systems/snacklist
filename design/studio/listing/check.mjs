import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { deliver } from '../delivery.mjs';
import { notices } from '../lettering/assets.mjs';
import { digest } from '../products/fingerprint.mjs';
import { checkedFrame } from '../products/recording.mjs';
import checks from '../web/checks.cjs';
import { captions } from './review.mjs';
import { copy, locales, records, root, sizes, strip } from './scenes.mjs';

const file = name => new URL(name, root);
const path = name => fileURLToPath(file(name));
const read = name => readFileSync(file(name));
const plan = records();
const manifest = JSON.parse(read('manifest.json'));
const entries = [];
const saved = new Set();

function pixels(name, [x, y, w, h], width) {
  const scale = width ? ['-filter', 'Lanczos', '-resize', width + 'x'] : [];
  return execFileSync('magick', [
    path(name), '-crop', w + 'x' + h + '+' + x + '+' + y, '+repage', ...scale, '-depth', '8', 'rgb:-',
  ], { timeout: 20_000, maxBuffer: 16_000_000 });
}

function checkImage(record, image) {
  const { file: name, frame, required, size, crop, words } = record;
  const png = read(name);
  assert.equal(image.file, name);
  assert.equal(image.sha256, digest(png));
  assert.equal(image.frame, frame);
  assert.deepEqual(image.crop, crop);
  assert.deepEqual(image.size, size);
  assert.equal(png.toString('ascii', 1, 4), 'PNG');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], size);
  assert.equal(png.readUInt16BE(24), 0x0802, 'Expected opaque 24-bit RGB ' + name);
  assert(png.length < 8_000_000);
  assert.deepEqual(image.areas.map(area => area.line), [...words.title, ...words.line]);
  assert(image.ratio > 0 && image.ratio < .20);
  const [left, top, width, height] = image.place;
  assert.equal(height, Math.round(crop[3] * width / crop[2]));
  assert.equal(top + height, size[1]);
  assert.equal(left, 0);
  assert.equal(width, size[0]);
  assert(image.areas.every(({ box: [x, y, w, h] }) => x > 0 && y > 0 && x + w < size[0] && y + h < top));
  const source = 'evidence/' + frame;
  if (!saved.has(frame)) {
    const raw = checkedFrame(file(source), required);
    const receipt = read('evidence/.products/' + frame + '.json');
    assert.deepEqual(manifest.sources[frame], { receipt: JSON.parse(receipt), sha256: digest(receipt) });
    entries.push([source, raw], ['evidence/receipts/' + frame + '.json', receipt]);
    saved.add(frame);
  }
  // An exact RGB comparison catches an overlay, shifted row, stale source,
  // edited checkbox or accidental second resample anywhere in the app.
  const sourcePixels = pixels(source, crop, width);
  const placedPixels = pixels(name, image.place);
  assert.equal(placedPixels.length, width * height * 3);
  assert(placedPixels.equals(sourcePixels), 'App pixels have changed in ' + name);
  entries.push([name, png]);
}

async function review(page, engine) {
  for (const [i, locale] of locales.entries()) {
    const lang = locale.slice(0, 2);
    const chosen = plan.filter(r => r.locale === locale);
    const gallery = page.locator('.strip img:visible');
    if (i) await page.locator('#de').tap();
    assert.equal(await gallery.count(), 8);
    assert.deepEqual(await gallery.evaluateAll(nodes => nodes.map(node => [
      node.closest('[lang]').lang, node.getAttribute('src'), node.closest('a').getAttribute('href'),
      node.alt, [node.naturalWidth, node.naturalHeight],
    ])), chosen.map(({ file: name, words, size }) => [lang, name, name, words.alt, size]));
    for (const width of [240, 320, 358, 390, 540, 541, 720, 721, 1200]) {
      await page.setViewportSize({ width, height: 900 });
      await checks.measure(page, engine + ' · ' + lang);
      if (width === 358 || width === 1200) {
        const tiny = page.locator('#tiny');
        await tiny.press('Space');
        assert.equal(await gallery.first().evaluate(node => node.clientWidth), 112);
        await checks.measure(page, engine + ' · thumbnail');
        await tiny.tap();
        if (engine === 'chromium' && process.argv.includes('--export')) {
          await page.screenshot({ path: path('proofs/review-' + lang + '-' + width + '.png'), fullPage: true });
        }
      }
    }
  }
  return '16 linked originals, both languages, full and 112 px layouts passed offline.';
}

assert.equal(manifest.status, 'draft');
assert.equal(manifest.images.length, 16);
assert.equal(new Set(manifest.images.map(row => row.sha256)).size, 16);
assert.equal(plan.length, 16);
assert.deepEqual(JSON.parse(read('copy.json')), copy);
assert.equal(read('captions.md').toString('utf8'), captions(plan));
for (const [i, record] of plan.entries()) checkImage(record, manifest.images[i]);
assert.equal(saved.size, 8);
assert.equal(Object.keys(manifest.sources).length, saved.size);
for (const locale of locales) {
  for (const set of sizes) {
    for (const width of [112, 358]) {
      const name = strip(locale, set, width);
      const data = read(name);
      assert.equal(data.readUInt32BE(16), 4 * (width + 8));
      entries.push([name, data]);
    }
  }
}
console.log('16 exact RGB app crops and eight receipts verified.');
await checks.offline('listing/index.html', review);
if (process.argv.includes('--export')) {
  for (const name of ['copy.json', 'manifest.json', 'captions.md', 'index.html']) entries.push([name, file(name)]);
  deliver('Snacklist-Listing.zip', [
    ...entries, ['FONT-LICENCES.txt', notices], ['README.md', new URL('README.md', import.meta.url)],
  ]);
}
