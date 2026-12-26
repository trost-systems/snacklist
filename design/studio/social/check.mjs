// Download exactly what the reviewer can save. Keep the guides, proof
// screenshots and controls out of the media package.
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { deliver } from '../delivery.mjs';
import { notices, out } from '../lettering/assets.mjs';
import checks from '../web/checks.cjs';

const { offline, measure, widths } = checks;
const exporting = process.argv.includes('--export');
const bundle = new URL('social/', out);
const frames = new URL('social-frames/', out);
const original = readFileSync(new URL('copy.json', import.meta.url), 'utf8');
const texts = JSON.parse(original);
const sizes = {
  linkedin: [1080, 1350], x: [1600, 900], square: [1080, 1080], vertical: [1080, 1920],
};
const files = new Map();
const captions = [];
const app = 'market-social.html';

async function download(page, selector, filename) {
  const [file] = await Promise.all([page.waitForEvent('download'), page.locator(selector).click()])
    .catch(error => { throw Error('Could not download ' + filename, { cause: error }); });
  assert.equal(file.suggestedFilename(), filename);
  const bytes = await readFile(await file.path());
  await file.delete();
  return bytes;
}

// Catch a new word touching the illustration before it goes into a PNG.
// Inspect the actual filled area around each line, including the accents.
function auditText() {
  const proto = CanvasRenderingContext2D.prototype;
  const draw = proto.fillText;
  const problems = [];
  globalThis.collisions = problems;
  proto.fillText = function (line, x, y, ...rest) {
    const m = this.measureText(line);
    const scale = this.getTransform().a;
    const left = Math.floor((x - m.actualBoundingBoxLeft - 3) * scale);
    const top = Math.floor((y - m.actualBoundingBoxAscent - 3) * scale);
    const width = Math.ceil((m.actualBoundingBoxLeft + m.actualBoundingBoxRight + 6) * scale);
    const height = Math.ceil((m.actualBoundingBoxAscent + m.actualBoundingBoxDescent + 6) * scale);
    const rgba = this.getImageData(left, top, width, height).data;
    // Rasterising a scallop on its own paper can round a channel by one.
    if (rgba.some((value, i) => Math.abs(value - rgba[i % 4]) > 4)) {
      problems.push(this.canvas.closest('figure').id + ' · ' + line);
    }
    return draw.call(this, line, x, y, ...rest);
  };
}

async function check(page, engine) {
  page.setDefaultTimeout(18000);
  const proof = exporting && engine === 'chromium';
  const native = Object.keys(sizes);
  const one = selector => page.locator(selector);
  await one('body[data-ready]').waitFor();
  await page.evaluate(auditText);
  await page.setViewportSize({ width: 1440, height: 880 });
  for (const id of ['oil', 'paste']) {
    await one('[data-id="' + id + '"]').tap();
    for (const lang of ['en', 'de']) {
      const copy = texts[id][lang];
      await one('[data-lang="' + lang + '"]').press('Enter');
      assert.equal(await one('#status').textContent(), '', id + ' ' + lang);
      assert.deepEqual(await page.evaluate(() => globalThis.collisions), []);
      assert.equal(await one('html').getAttribute('lang'), lang);
      assert.equal(await one('#edit').textContent(), lang === 'de' ? 'Text ändern' : 'Edit copy');
      assert.equal(await one('#action').inputValue(), copy.action);
      assert.equal(await one('#vertical canvas').evaluate(canvas => {
        const { width, height } = canvas;
        const pixels = canvas.getContext('2d').getImageData(0, height * .8, width, height * .2).data;
        return pixels.every((value, i) => Math.abs(value - pixels[i % 4]) <= 4);
      }), true, 'Keep the bottom fifth of the tall ad clear for controls.');
      const alt = copy.headline.replaceAll('\n', ' ') + ' ' + copy.action + ' ' + copy.description;
      const label = id + '-' + lang;
      if (proof) {
        await page.screenshot({ path: fileURLToPath(new URL(label + '.png', frames)), fullPage: true });
      }
      const click = native.shift();
      for (const [size, [w, h]] of Object.entries(sizes)) {
        const name = 'snacklist-' + id + '-' + size + '-' + lang + '.png';
        const canvas = one('#' + size + ' canvas');
        assert.equal(await canvas.getAttribute('aria-label'), alt);
        assert.equal(await canvas.getAttribute('lang'), lang);
        // Inspect every download URL and drive one real save per format.
        // Bursts of repeated downloads can trigger a browser's rate limit.
        const selector = '#' + size + ' a';
        const url = await one(selector).getAttribute('href');
        assert.equal(await one(selector).getAttribute('download'), name);
        assert(url.startsWith('data:image/png;base64,'));
        const png = Buffer.from(url.split(',')[1], 'base64');
        if (size === click) assert(png.equals(await download(page, selector, name)));
        assert.equal(png.toString('ascii', 1, 4), 'PNG');
        assert.equal(png.readUInt32BE(16), w);
        assert.equal(png.readUInt32BE(20), h);
        if (proof) files.set(name, png);
      }
      await one('summary').click();
      const saved = await download(page, '#captions', 'snacklist-' + label + '.md');
      const body = saved.toString('utf8');
      for (const size of Object.keys(sizes)) {
        const name = 'snacklist-' + id + '-' + size + '-' + lang + '.png';
        assert(body.includes('## ' + name + '\n\n' + (copy[size] ?? copy.ad)));
      }
      assert.equal(body.split(alt).length, 5);
      if (proof) captions.push(body.trim());
      await one('summary').click();
    }
  }

  await one('#edit').press('Space');
  assert.equal(await one('#edit').textContent(), 'Fertig');
  await one('summary').click();
  for (const width of [...widths, 300, 351, 416, 651, 761, 1061]) {
    await page.setViewportSize({ width, height: 800 });
    await measure(page, engine + ' · expanded');
    if (proof && width === 358) {
      await page.screenshot({ path: fileURLToPath(new URL('editor-358.png', frames)), fullPage: true });
    }
  }
  await one('summary').click();
  await page.setViewportSize({ width: 390, height: 844 });
  await one('#action').fill('W'.repeat(44));
  assert.equal(await one('#gallery').isVisible(), false);
  assert.equal(await one('a[href]').count(), 0);
  await one('#action').fill('Auf die Liste.');
  assert.equal(await one('#gallery').isVisible(), true);
  await one('[data-lang=en]').tap();
  assert.equal(await one('#action').inputValue(), texts.paste.en.action);
  await one('[data-lang=de]').tap();
  assert.equal(await one('#action').inputValue(), 'Auf die Liste.');
  const saved = JSON.parse(await download(page, '#save', 'copy.json'));
  assert.equal(saved.paste.de.action, 'Auf die Liste.');
  await one('#reset').click();
  assert.deepEqual(JSON.parse(await download(page, '#save', 'copy.json')), texts);
  await one('#edit').click();
  await one('#guide').tap();
  if (proof) {
    assert.equal(await one('#vertical canvas').evaluate(el => el.clientWidth), 358);
    await one('#vertical').screenshot({ path: fileURLToPath(new URL('vertical-guide-358.png', frames)) });
  }
  const after = await download(page, '#vertical a', 'snacklist-paste-vertical-de.png');
  if (proof) assert(after.equals(files.get('snacklist-paste-vertical-de.png')), 'Guides changed export.');
  await one('#guide').tap();
  for (const lang of ['de', 'en']) {
    await one('[data-lang="' + lang + '"]').tap();
    for (const width of [320, 358, 390, 416, 712, 761, 1024, 1061]) {
      await page.setViewportSize({ width, height: 800 });
      await measure(page, engine + ' · comparison');
      const wrapped = await page.evaluate(() => {
        const range = document.createRange();
        const controls = document.querySelectorAll('header button, figcaption a');
        return [...controls].filter(el => {
          range.selectNodeContents(el);
          return range.getBoundingClientRect().height > 25;
        }).map(el => el.innerText);
      });
      assert.deepEqual(wrapped, [], 'Wrapped controls ' + engine + ' ' + lang + ' at ' + width);
      if (proof && lang === 'de') {
        await page.screenshot({ path: fileURLToPath(new URL('compare-' + width + '.png', frames)), fullPage: true });
      }
    }
  }
  return '16 checked downloads, copy changes, captions, guides and compact layouts passed offline.';
}

await offline(app, check);
if (exporting) {
  assert.equal(files.size, 16);
  files.set('captions.md', captions.join('\n\n') + '\n');
  files.set('copy.json', original);
  await mkdir(bundle, { recursive: true });
  for (const [name, data] of files) await writeFile(new URL(name, bundle), data);
  deliver('Snacklist-Social.zip', [
    ...files, [app, new URL(app, out)], ['FONT-LICENCES.txt', notices], ['README.md', new URL('README.md', import.meta.url)],
  ]);
}
