// Deterministic local film render. The HTML has no remote dependencies.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { resolve, join } = require('node:path');
const { pathToFileURL } = require('node:url');
const process = require('node:process');
const { chromium } = require('../../../../e2e/node_modules/playwright');
const root = resolve(__dirname, '../../out');
const output = join(root, 'kitchen');
const frames = join(root, 'review-frames');
const input = pathToFileURL(join(root, 'last-drop.html')).href;
const duration = 300;
const quick = process.argv.includes('--one');
const ffmpeg = (...args) =>
  execFileSync('ffmpeg', ['-hide_banner', '-nostdin', '-loglevel', 'error', '-y', ...args]);
// Use the transparent editing master directly. Repainting small SVG letters
// in the browser can change antialiasing on an otherwise stationary frame.
function ending(temp, height, paper) {
  const stage = 'color=c=' + paper + ':s=1080x' + height * 3 + ':r=30:d=2.4,format=rgb24';
  const filter = '[1:v][0:v]overlay=y=' + (height * 3 - 1080) / 2 +
    ':format=rgb,trim=start_frame=4,setpts=PTS-STARTPTS,format=rgb24';
  ffmpeg(
    '-i',
    join(__dirname, '../../../brand/market/dewdrop/dewdrop.mov'),
    '-f',
    'lavfi',
    '-i',
    stage,
    '-filter_complex',
    filter,
    '-frames:v',
    '68',
    '-start_number',
    '232',
    join(temp, 'image-%03d.png'),
  );
  const png = (n) => readFileSync(join(temp, 'image-' + n + '.png'));
  const final = png(279);
  assert.equal(final.readUInt32BE(16), 1080);
  assert.equal(final.readUInt32BE(20), height * 3);
  for (let f = 280; f < duration; f++) assert.ok(png(f).equals(final), 'Closing movement at ' + f);
}
function film(temp, format, lang, height) {
  const name = format + '-' + lang;
  const file = join(output, name + '.mp4');
  const source = join(temp, 'image-%03d.png');
  ffmpeg(
    '-framerate',
    '30',
    '-i',
    source,
    '-an',
    '-map_metadata',
    '-1',
    '-vf',
    'scale=iw:ih:out_color_matrix=bt709:out_range=tv,format=yuv420p',
    '-color_primaries',
    'bt709',
    '-colorspace',
    'bt709',
    '-color_trc',
    'bt709',
    '-c:v',
    'libx264',
    '-preset',
    'medium',
    '-crf',
    '15',
    '-movflags',
    '+faststart',
    file,
  );
  const { streams } = JSON.parse(
    execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', file]),
  );
  assert.equal(streams.length, 1);
  const [v] = streams;
  assert.equal(v.width, 1080);
  assert.equal(v.height, height * 3);
  assert.equal(v.codec_type, 'video');
  assert.equal(v.codec_name, 'h264');
  assert.equal(v.pix_fmt, 'yuv420p');
  assert.equal(+v.duration, 10);
  assert.equal(v.avg_frame_rate, '30/1');
  assert.equal(+v.nb_frames, duration);
  // Inspect the compressed result, including the cut to the first green stroke.
  function sheet(id, select, width, layout) {
    const scale = width === 180 ? '180:' + height / 2 : width + ':' + height;
    ffmpeg(
      '-i',
      file,
      '-vf',
      "select='" + select + "',scale=" + scale + ',tile=' + layout + ':padding=2:color=0xefe9e1',
      '-frames:v',
      '1',
      join(frames, 'kitchen-' + name + '-' + id + '.png'),
    );
  }
  sheet(
    'story',
    [0, 24, 34, 41, 60, 78, 101, 111, 118, 124, 135, 161, 166, 200, 232, 241, 247, 254, 265, 299].map((n) =>
      'eq(n,' + n + ')'
    ).join('+'),
    180,
    '5x4',
  );
  if (format === 'feed' && lang === 'en') {
    sheet('pour', 'between(n,20,49)', 180, '6x5');
    sheet('tap', 'between(n,94,135)', 180, '7x6');
    sheet('dinner', 'between(n,139,178)', 180, '8x5');
    sheet('join', 'between(n,226,237)', 180, '6x2');
    for (let i = 0; i < 5; i++) {
      sheet(String(i), 'between(n,' + i * 60 + ',' + (i * 60 + 59) + ')', 180, '10x6');
    }
  }
  console.log(name + ' · ' + v.width + ' × ' + v.height + ', 300 frames, 10.0 s, video only.');
}
async function render() {
  const { checkKitchen } = await import('./products.mjs');
  const { paper } = await import('../../lettering/signatures.mjs');
  const browser = await chromium.launch({ args: ['--disable-gpu-rasterization'] });
  const temp = mkdtempSync(join(tmpdir(), 'snacklist-kitchen-'));
  const errors = [];
  try {
    mkdirSync(output, { recursive: true });
    mkdirSync(frames, { recursive: true });
    const page = await browser.newPage({
      deviceScaleFactor: 3,
      viewport: { width: 360, height: 640 },
      offline: true,
    });
    page.on('pageerror', (err) => errors.push(err.message));
    await page.goto(input);
    checkKitchen(await page.evaluate(() => ({ art: draft.art, script: draft.script })));
    await page.evaluate(() => document.documentElement.classList.add('capture'));
    for (const size of ['feed', 'vertical']) {
      const height = size === 'feed' ? 450 : 640;
      await page.setViewportSize({ width: 360, height });
      ending(temp, height, paper);
      for (const lang of ['en', 'de']) {
        const poster = (size === 'feed' ? 'feed' : 'paid') + '-a-' + lang + '.png';
        copyFileSync(join(root, 'campaign-sprig', poster), join(output, size + '-' + lang + '-poster.png'));
        await page.evaluate((opts) => {
          globalThis.scene.show(opts);
          globalThis.scene.seek(0);
          return document.fonts.ready;
        }, { size, lang, name: 'sprig' });
        // The original kitchen drawing holds across the four transparent
        // lead frames. The first green stroke enters at frame 228 + 4.
        // Freeze one raster for the entire still. Repainting an unchanged
        // SVG can vary a few antialiased edge pixels between frames.
        let hold;
        let dinner;
        for (let f = 0; f < 232; f++) {
          const pose = await page.evaluate((n) => {
            globalThis.scene.seek(n * 1000 / 30);
            if (n >= 192) return document.getElementById('second').outerHTML;
          }, f);
          if (f === 192) dinner = pose;
          if (f > 192) assert.equal(pose, dinner, 'Dinner moved at ' + f);
          const png = f > 192
            ? hold
            : await page.screenshot({ fullPage: false, omitBackground: false });
          assert.equal(png.readUInt32BE(16), 1080);
          assert.equal(png.readUInt32BE(20), height * 3);
          if (f === 192) hold = png;
          const frame = join(temp, 'image-' + String(f).padStart(3, '0') + '.png');
          writeFileSync(frame, png);
          if (f > 192) assert.ok(hold.equals(readFileSync(frame)), 'Still frame drift at ' + f);
        }
        assert.deepEqual(errors, []);
        film(temp, size, lang, height);
        if (quick) return;
      }
    }
  } finally {
    await browser.close();
    rmSync(temp, { recursive: true, force: true });
  }
}
render().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
