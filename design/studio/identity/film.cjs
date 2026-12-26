// Optional 4:5 review films. Same lettering and audio for each variant.
// Render the actual review's SVG at 30 fps. Avoid browser capture jitter or a second score.
const { Buffer } = require('node:buffer');
const { execFileSync, spawn } = require('node:child_process');
const { once } = require('node:events');
const { mkdirSync, copyFileSync, writeFileSync } = require('node:fs');
const path = require('node:path');
const process = require('node:process');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../../../e2e/node_modules/playwright');

const out = path.resolve(__dirname, '../out');
const apple = process.argv.includes('--apple');
const dir = path.join(out, apple ? 'apple-motion' : 'identity-films');
const master = path.resolve(__dirname, '../../brand/sounds/17-R-on-the-taps.wav');
const ff = (...args) =>
  execFileSync('ffmpeg', ['-nostdin', '-y', '-loglevel', 'error', ...args], { cwd: dir });
const encode = [
  '-c:v',
  'libx264',
  '-preset',
  'fast',
  '-crf',
  '15',
  '-pix_fmt',
  'yuv420p',
  '-movflags',
  '+faststart',
];
const audio = ['-c:a', 'aac', '-b:a', '192k', '-ar', '48000'];

async function posters(browser) {
  const folder = path.join(out, 'identity-posters');
  mkdirSync(folder, { recursive: true });
  const page = await browser.newPage({
    viewport: { width: 728, height: 1000 },
    deviceScaleFactor: 3,
    offline: true,
    colorScheme: 'light',
    reducedMotion: 'reduce',
  });
  await page.goto(pathToFileURL(path.join(out, 'identity.html')).href);
  // Use the responsive artwork itself at 360 CSS px, without the review frame.
  // Align to whole pixels before capture. A fractional top edge adds a row of pixels.
  await page.addStyleTag({
    content: `
    .applications{display:block;position:absolute;top:0;left:0;width:360px;z-index:3;pointer-events:none}
    .applications .right,.applications figcaption{display:none}
    .poster{border-radius:0}
  `,
  });
  await page.evaluate(() => document.fonts.ready);
  const files = [];
  for (const [theme, lang] of [['Pickle', 'en'], ['Berry', 'de']]) {
    await page.locator(`[data-theme="${theme}"]`).click();
    await page.locator(`#use [data-lang="${lang}"]`).click();
    for (const key of ['tile', 'apple', 'bag']) {
      await page.locator(`[data-mark="${key}"]`).click();
      const file = 'identity-posters/' + key + '-' + lang + '.png';
      const data = await page.locator('.poster').screenshot({ path: path.join(out, file) });
      if (data.readUInt32BE(16) !== 1080 || data.readUInt32BE(20) !== 1350) {
        throw Error('Check the 4:5 crop.');
      }
      files.push(file);
    }
  }
  await page.close();
  return files;
}

// Rasterise the study's SVG directly. The four-up proof shares the transport,
// artwork and frame clock of the single takes. No composited audio tracks.
async function raster({ n, grid }) {
  globalThis.scene.seek(n * 1000 / 30);
  const canvas = document.createElement('canvas');
  canvas.width = grid ? 1536 : 1080;
  canvas.height = grid ? 1536 : 1350;
  const ctx = canvas.getContext('2d');
  const stage = document.querySelector('.film');
  ctx.fillStyle = getComputedStyle(stage).backgroundColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  async function draw(source, x, y, size) {
    const svg = source.cloneNode(true);
    svg.setAttribute('width', size);
    svg.setAttribute('height', size);
    const image = new Image();
    const xml = new XMLSerializer().serializeToString(svg);
    image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
    await image.decode();
    ctx.drawImage(image, x, y);
  }
  if (grid) {
    ctx.fillStyle = getComputedStyle(document.querySelector('#grid')).backgroundColor;
    ctx.fillRect(767, 0, 2, canvas.height);
    ctx.fillRect(0, 767, canvas.width, 2);
    ctx.fillStyle = getComputedStyle(stage).color;
    ctx.font = '650 38px Inter';
    ctx.textAlign = 'center';
    for (const [i, cell] of document.querySelectorAll('[data-cell]').entries()) {
      const x = (i % 2) * 768;
      const y = Math.floor(i / 2) * 768;
      ctx.fillText(cell.querySelector('b').textContent, x + 384, y + 84);
      await draw(cell.querySelector('svg'), x + 24, y + 55, 720);
    }
  } else {
    await draw(document.querySelector('#screen'), 0, 135, 1080);
  }
  return canvas.toDataURL('image/png').split(',')[1];
}

async function render(page, key) {
  const grid = key === 'compare';
  const control = apple ? 'palette' : 'mark';
  await page.locator(grid ? '#compare' : `[data-${control}="${key}"]`).click();
  const output = key + '.mp4';
  const pipe = spawn('ffmpeg', [
    '-loglevel',
    'error',
    '-y',
    '-framerate',
    '30',
    '-f',
    'image2pipe',
    '-c:v',
    'png',
    '-i',
    'pipe:0',
    '-i',
    master,
    '-map',
    '0:v',
    '-map',
    '1:a',
    ...encode,
    ...audio,
    output,
  ], { cwd: dir, stdio: ['pipe', 'ignore', 'inherit'] });
  const result = once(pipe, 'close');
  try {
    for (let frame = 0; frame < 72; frame++) {
      const png = await page.evaluate(raster, { n: frame, grid });
      if (!pipe.stdin.write(Buffer.from(png, 'base64'))) await once(pipe.stdin, 'drain');
    }
  } finally {
    pipe.stdin.end();
  }
  const [code] = await result;
  if (code !== 0) throw Error(`FFmpeg failed to render ${output}`);
  ff(
    '-i',
    output,
    '-vf',
    (grid ? 'scale=240:240' : 'scale=180:225') + ',tile=9x8:padding=2:color=0xd7d1ca',
    '-frames:v',
    '1',
    key + '-frames.png',
  );
  console.log(`${output} · 72 frames + master mix`);
}

async function appleFilms(page) {
  await page.goto(pathToFileURL(path.join(out, 'apple-motion.html')).href);
  await page.evaluate(() => document.fonts.ready);
  const keys = await page.locator('[data-palette]').evaluateAll((buttons) =>
    buttons.map((b) => b.dataset.palette)
  );
  const still = await page.locator('#screen').evaluate((svg) => {
    svg = svg.cloneNode(true);
    svg.removeAttribute('id');
    svg.setAttribute('aria-label', 'Snacklist');
    return new XMLSerializer().serializeToString(svg);
  });
  writeFileSync(path.join(dir, 'apple-final.svg'), still + '\n');
  keys.push('compare');
  for (const key of keys) await render(page, key);
  const files = keys.map((k) => 'apple-motion/' + k + '.mp4');
  execFileSync('zip', [
    '-q',
    '-X',
    '-FS',
    'Snacklist-apple-motion.zip',
    'apple-motion.html',
    'apple-motion/apple-final.svg',
    ...files,
  ], { cwd: out });
}

async function run() {
  mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ offline: true, reducedMotion: 'reduce' });
    if (apple) {
      await appleFilms(page);
      return;
    }
    await page.goto(pathToFileURL(path.join(out, 'identity.html')).href);
    await page.locator('[data-view=type]').click();
    await page.locator('[data-type=market]').click();
    await page.locator('[data-view=close]').click();
    for (const key of ['tile', 'apple', 'bag']) await render(page, key);
    ff(
      '-i',
      'tile.mp4',
      '-i',
      'apple.mp4',
      '-i',
      'bag.mp4',
      '-i',
      master,
      '-filter_complex',
      '[0:v][1:v][2:v]hstack=inputs=3,crop=3240:1080,scale=2160:720:flags=lanczos[marks]',
      '-map',
      '[marks]',
      '-map',
      '3:a',
      ...encode,
      ...audio,
      'compare.mp4',
    );
    const prints = await posters(browser);
    const films = ['tile', 'apple', 'bag', 'compare'].map((key) => 'identity-films/' + key + '.mp4');
    const archive = 'Snacklist-identity-review.zip';
    copyFileSync(path.join(out, 'Snacklist-identity-study.zip'), path.join(out, archive));
    execFileSync('zip', ['-q', '-X', archive, ...prints, ...films], { cwd: out });
    console.log('Packaged the study, six post proofs, three closes and a side-by-side comparison.');
  } finally {
    await browser.close();
  }
}
run().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
