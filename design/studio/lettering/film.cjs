// Optional silent editor assets. Only the two lettering proofs use this path.
// No sound file is opened, and the same SVG draws the poster and each frame.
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
const movies = join(root, 'orchard');
const faces = ['market', 'sprig'];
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

function encode(family, work, bg) {
  const ffmpeg = (...args) =>
    execFileSync('ffmpeg', ['-hide_banner', '-nostdin', '-loglevel', 'error', '-y', ...args], {
      cwd: work,
      maxBuffer: 9000000,
    });
  const base = join(movies, 'orchard-' + family);
  const series = family + '-%02d.png';
  const video = ['-framerate', String(fps), '-i', series];
  ffmpeg(...video, '-an', '-map_metadata', '-1', '-c:v', 'qtrle', '-pix_fmt', 'argb', base + '.mov');
  ffmpeg(
    ...video,
    '-f',
    'lavfi',
    '-i',
    'color=c=' + bg + ':s=1080x1350:r=30:d=2.4',
    '-filter_complex',
    '[1:v][0:v]overlay=y=135:format=rgb,format=yuv420p',
    '-an',
    '-map_metadata',
    '-1',
    '-c:v',
    'libx264',
    '-preset',
    'medium',
    '-crf',
    '15',
    '-movflags',
    '+faststart',
    base + '.mp4',
  );
  for (const ext of ['mov', 'mp4']) {
    const result = JSON.parse(
      execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', base + '.' + ext]),
    );
    assert.equal(result.streams.length, 1);
    const [stream] = result.streams;
    assert.equal(stream.codec_type, 'video');
    assert.equal(stream.width, 1080);
    assert.equal(stream.height, ext === 'mov' ? 1080 : 1350);
    assert.equal(Number(stream.nb_frames), frames);
    assert.equal(stream.avg_frame_rate, '30/1');
    assert.equal(Number(stream.duration), frames / fps);
    assert.equal(stream.pix_fmt, ext === 'mov' ? 'argb' : 'yuv420p');
  }
  // All channels, including alpha, must round-trip in the editing master.
  for (const f of [0, 5, 17, 27, 41, 71]) {
    const decode = ['-pix_fmt', 'rgba', '-frames:v', '1', '-f', 'rawvideo', '-'];
    const source = ffmpeg('-i', family + '-' + String(f).padStart(2, '0') + '.png', ...decode);
    const result = ffmpeg('-i', base + '.mov', '-vf', "select='eq(n," + f + ")'", ...decode);
    assert(source.equals(result), 'MOV differs at ' + f);
    if (f === 0) assert(source.every((byte) => byte === 0));
  }
  ffmpeg(
    '-i',
    base + '.mp4',
    '-vf',
    "select='eq(n,4)+eq(n,8)+eq(n,12)+eq(n,17)+eq(n,22)+eq(n,27)+eq(n,31)+eq(n,35)+eq(n,38)+eq(n,41)+eq(n,44)+eq(n,53)',scale=232:290,tile=4x3",
    '-frames:v',
    '1',
    join(proof, 'orchard-' + family + '.png'),
  );
}

async function exportClips(page) {
  const { paper } = await import('./signatures.mjs');
  mkdirSync(proof, { recursive: true });
  mkdirSync(movies, { recursive: true });
  const work = mkdtempSync(join(tmpdir(), 'market-films-'));
  try {
    let poster;
    for (let i = 0; i < frames; i++) {
      const pairData = await page.evaluate(pair, i);
      if (i < 35) assert.equal(pairData[0], pairData[1], 'the symbol moved between versions');
      if (i === 50) poster = pairData;
      if (i > 50) assert.deepEqual(pairData, poster, 'the finished image should rest');
      pairData.forEach((value, k) => {
        const filename = faces[k] + '-' + String(i).padStart(2, '0') + '.png';
        writeFileSync(join(work, filename), Buffer.from(value, 'base64'));
      });
    }
    for (const family of faces) encode(family, work, paper);
  } finally {
    rmSync(work, { force: true, recursive: true });
  }
  console.log('2 transparent MOVs, 2 silent 4:5 MP4s, 72 frames each. Alpha and timing verified.');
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
    if (engine === chromium && process.argv.includes('--export')) await exportClips(page);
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
