// Compare the editable timeline with every RGBA frame of the approved master.
// Production exports come from the pinned kit, never from a design comparison.
const assert = require('node:assert/strict');
const { Buffer } = require('node:buffer');
const { execFileSync } = require('node:child_process');
const { mkdirSync, mkdtempSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
const process = require('node:process');
const { pathToFileURL } = require('node:url');
const { chromium, firefox, webkit } = require('../../../e2e/node_modules/playwright');

const root = resolve(__dirname, '../out');
const proof = join(root, 'review-frames');
const master = resolve(__dirname, '../../brand/market/dewdrop');
const title = pathToFileURL(join(root, 'lettering.html')).href;
const frames = 72;
const fps = 30;

function inspect() {
  const initial = [];
  const views = Array.from(document.querySelectorAll('.logo svg'));
  const close = (view) => view.closest('.hero').getBoundingClientRect();
  const fail = [];
  let drift = 0;
  let n = 0;
  for (let f = 0; f <= 72; f += .25) {
    globalThis.scene.seek(f * 1000 / 30);
    for (const [i, view] of views.entries()) {
      n++;
      const tick = view.querySelector('[data-tick]');
      for (const trail of view.querySelectorAll('[data-trail]')) {
        if (trail.children.length !== 1) fail.push([f, i, 'outline flash']);
      }
      if (Boolean(tick) !== (f >= 17.35)) fail.push([f, i, 'tick']);
      if (tick) {
        const p = tick.getPointAtLength(0).matrixTransform(tick.getScreenCTM());
        initial[i] ??= p;
        const motion = Math.hypot(p.x - initial[i].x, p.y - initial[i].y);
        drift = Math.max(drift, motion * 1080 / (view.getBoundingClientRect().width * 256 / 188));
      }
      const frame = close(view);
      const rect = view.getBBox();
      const matrix = view.getScreenCTM();
      const first = new DOMPoint(rect.x, rect.y).matrixTransform(matrix);
      const last = new DOMPoint(rect.x + rect.width, rect.y + rect.height).matrixTransform(matrix);
      if (
        rect.width > 0 && (
          first.x < frame.left + 2 || first.y < frame.top + 2 ||
          last.x > frame.right - 2 || last.y > frame.bottom - 2
        )
      ) fail.push([f, i, 'paths too close to crop']);
      if (f >= 50 && view.lastElementChild.children.length !== 9) fail.push([f, i, 'missing letters']);
      if (f >= 4 && view.childElementCount === 0) fail.push([f, i, 'lost drawing']);
    }
  }
  return { drift, n, errors: fail.slice(0, 4) };
}

async function pair(frame) {
  globalThis.scene.seek(frame * 1000 / 30);
  const items = [];
  for (const graphic of document.querySelectorAll('.logo svg')) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    const svg = graphic.cloneNode(true);
    svg.setAttribute('viewBox', '0 0 256 256');
    svg.setAttribute('width', '1080');
    svg.setAttribute('height', '1080');
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' +
      encodeURIComponent(new XMLSerializer().serializeToString(svg));
    await img.decode();
    ctx.drawImage(img, 0, 0);
    items.push(canvas.toDataURL('image/png').split(',')[1]);
  }
  return items;
}

async function compareMaster(page) {
  mkdirSync(proof, { recursive: true });
  const work = mkdtempSync(join(tmpdir(), 'dewdrop-'));
  try {
    let poster;
    for (let i = 0; i < frames; i++) {
      const pairData = await page.evaluate(pair, i);
      if (i < 35) assert.equal(pairData[0], pairData[1], 'the symbol moved between versions');
      if (i === 50) poster = pairData;
      if (i > 50) assert.deepEqual(pairData, poster, 'the finished image should rest');
      writeFileSync(join(work, String(i).padStart(2, '0') + '.png'), Buffer.from(pairData[1], 'base64'));
    }
    const hashes = (...args) =>
      execFileSync('ffmpeg', [
        '-v',
        'error',
        ...args,
        '-pix_fmt',
        'rgba',
        '-f',
        'framemd5',
        '-',
      ], { cwd: work, encoding: 'utf8' }).split('\n')
        .filter((line) => line && !line.startsWith('#')).map((line) => line.split(',').at(-1).trim());
    const approved = hashes('-i', join(master, 'dewdrop.mov'));
    const rendered = hashes('-framerate', String(fps), '-i', '%02d.png');
    assert.equal(approved.length, frames);
    assert.deepEqual(rendered, approved, 'Dewdrop picture changed');
    execFileSync('ffmpeg', [
      '-v',
      'error',
      '-y',
      '-i',
      join(master, 'dewdrop-4x5.mp4'),
      '-vf',
      "select='eq(n,4)+eq(n,8)+eq(n,12)+eq(n,17)+eq(n,22)+eq(n,27)+eq(n,31)+eq(n,35)+eq(n,38)+eq(n,41)+eq(n,44)+eq(n,53)',scale=232:290,tile=4x3",
      '-frames:v',
      '1',
      join(proof, 'dewdrop.png'),
    ]);
  } finally {
    rmSync(work, { force: true, recursive: true });
  }
  console.log('All 72 Dewdrop frames match the approved transparent master.');
}

async function run(engine) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({ offline: true, hasTouch: true, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await page.goto(title);
    assert.equal(await page.locator('audio,video').count(), 0);
    assert.equal(await page.locator('[data-tick]').count(), 2);
    let drift = 0;
    let count = 0;
    for (const width of [288, 358, 712, 1024]) {
      await page.setViewportSize({ width, height: 885 });
      const result = await page.evaluate(inspect);
      assert.deepEqual(result.errors, [], width + ' ' + JSON.stringify(result.errors));
      drift = Math.max(drift, result.drift);
      count += result.n;
    }
    assert(drift < .003);
    const play = page.locator('#replay');
    await play.tap();
    assert.equal(await play.textContent(), 'Pause');
    await play.press('Space');
    assert.equal(await play.textContent(), 'Resume');
    await play.tap();
    await page.waitForFunction(() => document.querySelector('#replay').textContent === 'Play both');
    await play.tap();
    await page.locator('[data-view=detail]').tap();
    assert.equal(await play.isVisible(), false);
    await page.locator('[data-view=close]').tap();
    assert.equal(await play.textContent(), 'Play both');
    assert.equal(await page.locator('[data-tick]').count(), 2);
    console.log(
      engine.name() + ': ' + count + ' positions. Maximum horizontal or vertical drift ' + drift.toFixed(3) +
        ' px at 1080.',
    );
    if (engine === chromium && process.argv.includes('--export')) await compareMaster(page);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
async function main() {
  for (const engine of (process.argv.includes('--all') ? [chromium, firefox, webkit] : [chromium])) {
    await run(engine);
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
