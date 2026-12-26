// Build the vectors first. This also produces the transparent bitmap handoffs.
const assert = require('node:assert/strict');
const { Buffer } = require('node:buffer');
const { readdirSync, mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const path = require('node:path');
const process = require('node:process');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../../../e2e/node_modules/playwright');

const out = path.resolve(__dirname, '../out');
const base = path.join(out, 'lettering');
const frames = path.join(out, 'lettering-frames');
const record = process.argv.includes('--frames');

async function gallery(page) {
  await page.goto(pathToFileURL(path.join(out, 'lettering.html')).href);
  await page.evaluate(() => document.fonts.ready);
  let count = 0;
  for (const width of [288, 304, 320, 358, 390, 512, 587, 588, 712, 860, 1024]) {
    await page.setViewportSize({ width, height: 1120 });
    for (const colorScheme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      for (const view of ['close', 'header', 'detail']) {
        const target = page.locator(`[data-view="${view}"]`);
        if (width === 358) await target.tap();
        else await target.press('Space');
        assert.equal(await target.getAttribute('aria-pressed'), 'true');
        const issues = await page.evaluate(() => {
          const errors = [];
          const doc = document.documentElement;
          if (doc.scrollWidth > innerWidth) errors.push('overflow');
          if (document.querySelectorAll('button[aria-pressed="true"]').length !== 1) errors.push('selection');
          for (const node of document.querySelectorAll('article svg,button,.label')) {
            const box = node.getBoundingClientRect();
            if (!box.width) continue;
            const parent = node.closest('.hero,.scene,.sitebar,.sign,.specimen,main').getBoundingClientRect();
            if (
              box.x < parent.x - .1 || box.right > parent.right + .1 || box.y < parent.y - .1 ||
              box.bottom > parent.bottom + .1
            ) errors.push('clipped ' + node.parentElement.className);
            if (node.matches('button') && (box.width < 48 || box.height < 48)) errors.push('small tap');
          }
          for (const scene of document.querySelectorAll('.scene')) {
            const words = scene.querySelector('.headline');
            const art = scene.querySelector('.bottle').getBoundingClientRect();
            if (!art.width) continue;
            const range = document.createRange();
            range.selectNodeContents(words);
            if ([...range.getClientRects()].some((r) => r.right > art.x - 4)) errors.push('copy touches art');
          }
          return errors;
        });
        assert.deepEqual(issues, [], [view, width, colorScheme, issues].join(' '));
        if (record && [358, 712].includes(width)) {
          await page.locator('main').screenshot({
            path: path.join(frames, `${view}-${width}-${colorScheme}.png`),
          });
        }
        count++;
      }
    }
  }
  return count;
}

// Check every SVG as an independent image. The browser will discard a broken
// path even when HTML parser recovery makes the inline example look passable.
async function imageProof({ source, size, mask }) {
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(source);
  await img.decode();
  const box = new DOMParser().parseFromString(source, 'image/svg+xml').documentElement.viewBox.baseVal;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = Math.round(size * box.height / box.width);
  const c = canvas.getContext('2d', { willReadFrequently: true });
  c.drawImage(img, 0, 0, canvas.width, canvas.height);
  const { data } = c.getImageData(0, 0, canvas.width, canvas.height);
  let painted = 0;
  let edges = 0;
  let outside = 0;
  let clear = 0;
  for (let i = 0; i < data.length; i += 4) {
    const x = (i / 4) % size;
    const y = Math.floor(i / 4 / size);
    if (data[i + 3] === 0) clear++;
    if (data[i + 3] < 128) continue;
    painted++;
    if (x === 0 || x === size - 1 || y === 0 || y === canvas.height - 1) edges++;
    if (
      mask && Math.hypot(x + .5 - size / 2, y + .5 - size / 2) > size * .4 &&
      [0, 1, 2].some((v) => Math.abs(data[i + v] - data[v]) > 10)
    ) outside++;
  }
  return { painted, edges, clear, outside, bitmap: canvas.toDataURL('image/png').split(',')[1] };
}

async function assets(page) {
  const files = [];
  const jobs = [];
  for (const dir of ['market', 'sprig', 'symbol']) {
    const folder = path.join(base, dir);
    for (const file of readdirSync(folder).filter((s) => s.endsWith('.svg')).sort()) {
      const source = readFileSync(path.join(folder, file), 'utf8');
      assert(!/NaN|undefined|<text|<image|href=|<script/.test(source));
      const kind = path.basename(file, '.svg');
      files.push({ source, dir, kind });
      const tile = ['avatar', 'tab', 'maskable'].includes(kind);
      const result = await page.evaluate(imageProof, { source, size: 640, mask: kind === 'maskable' });
      assert(result.painted > 2500, file);
      assert(result.outside === 0, file + ' outside maskable core');
      if (!tile) {
        assert(result.clear > 2500, file + ' transparent gaps');
        assert.equal(result.edges, 0, file + ' cropped artwork');
      }
      if (dir === 'symbol') {
        if (kind === 'avatar') { for (const n of [180, 512, 640, 1024]) jobs.push([dir, kind, source, n]); }
        if (kind === 'maskable') { for (const n of [192, 512]) jobs.push([dir, kind, source, n]); }
        if (kind === 'tab') { for (const n of [16, 32, 48]) jobs.push([dir, kind, source, n]); }
        if (kind === 'apple-full') { for (const n of [48, 96, 256]) jobs.push([dir, kind, source, n]); }
        if (kind === 'apple-small') { for (const n of [16, 20, 24]) jobs.push([dir, kind, source, n]); }
      } else if (!kind.endsWith('-ink')) {
        const width = kind.startsWith('stacked') ? 940 : kind.includes('small') ? 360 : 1280;
        jobs.push([dir, kind, source, width]);
      }
    }
  }
  for (const [dir, kind, source, size] of jobs) {
    const { bitmap, painted, outside } = await page.evaluate(imageProof, {
      source,
      size,
      mask: kind === 'maskable',
    });
    assert(painted > 50, kind);
    assert.equal(outside, 0, kind + ' crop at ' + size);
    writeFileSync(path.join(base, dir, kind + '-' + size + '.png'), Buffer.from(bitmap, 'base64'));
  }
  return `${files.length} standalone vectors and ${jobs.length} PNGs`;
}

async function run() {
  if (record) mkdirSync(frames, { recursive: true });
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ offline: true, hasTouch: true });
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('request', (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 170));
    });
    const count = await gallery(page);
    const files = await assets(page);
    assert.deepEqual(errors, []);
    console.log(`${count} views plus ${files}. Offline, keyboard and touch passed.`);
  } finally {
    await browser.close();
  }
}
run().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
