import process from 'node:process';
import { Buffer } from 'node:buffer';
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { preflight } from '../../design/studio/products/check.mjs';
import { checkedFrame } from '../../design/studio/products/recording.mjs';
import { callRows, sceneProducts } from '../../design/studio/products/scenes.mjs';
import { dewdrop, outroFilm } from './dewdrop.mjs';
import { castMix } from './mix.mjs';
import { sketches } from './sketches.mjs';
import { quickCut, selectedCut } from './quick.mjs';
const arg = (name) => process.argv.find((a) => a.startsWith('--' + name + '='))?.split('=')[1];
const selected = arg('cut') ?? (!arg('quick') && !arg('sketch') ? 'call' : null);
const quickId = selected ?? arg('quick');
const actress = selected ? 'eryn' : (arg('voice') ?? 'eryn');
const quick = selected ? selectedCut(selected) : quickId ? quickCut(quickId, actress) : null;
const isAisle = quickId === 'call' || quickId === 'story';
const sketch = quick ? (isAisle || quickId === 'voices' ? 'pasta' : quickId) : arg('sketch');
if (!Object.hasOwn(sketches, sketch)) throw new Error('Choose yogurt, camping or pasta.');
const sceneArt = sceneProducts(sketch === 'pasta' ? 'call' : sketch);
const drawings = preflight(sceneArt.keys());
const assets = selected === 'yogurt' ? ['yogurt']
  : selected === 'camping' ? ['camping-0', 'camping-1', 'camping-2', 'camping-3', 'camping-4'] : [];
const images = assets.map((name) => {
  const shot = checkedFrame(new URL('assets/' + name + '.png', import.meta.url), drawings.map((p) => p.id));
  return 'data:image/png;base64,' + shot.toString('base64');
});
if (process.argv.includes('--check-art')) {
  console.log(sketch, drawings.map((p) => p.id).join(', '));
  process.exit(0);
}
const { lines, end } = quick ?? sketches[sketch];

const { chromium } = createRequire(new URL('../../e2e/package.json', import.meta.url))('playwright');
const cast = !!quick || process.argv.includes('--cast');
const proof = process.argv.includes('--proof');
const fps = 30;
mkdirSync('out', { recursive: true });
const run = (...args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args]);
const folder = selected ? 'dewdrop-cuts/' : 'callback/';
const output = quick ? folder + quickId + (isAisle ? '-' + actress : '') : '';
if (quick) mkdirSync('out/' + folder, { recursive: true });
const coverAt = quick?.cover ?? sketches[sketch].cover;

// Original notification sounds. No external music, microphone or API requests.
const rate = 48000;
// The audio and video end at the same whole frame, even for fractional cues.
const frameCount = Math.round(end * fps);
const duration = quick?.outroAt ?? frameCount / fps;
const pcm = new Float32Array(Math.round(duration * rate));
function pluck(time, hz, duration, level) {
  for (let i = 0; i < duration * rate; i++) {
    const t = i / rate;
    const phase = Math.PI * 2 * hz * t;
    const envelope = Math.min(1, t / 0.008) * Math.exp((-6 * t) / duration);
    pcm[Math.round(time * rate) + i] += level * envelope * (Math.sin(phase) + 0.17 * Math.sin(2 * phase));
  }
}
for (const [index, notes] of [
  [0, [587, 880]],
  [1, [440, 659]],
  [2, [587, 392]],
  [3, [294, 440, 554]],
  [4, [370, 554]],
  [5, [440, 659]],
  [6, [294, 440]],
  [7, [587, 740, 880]],
  [8, [440, 554, 659, 880]],
]) {
  if (!lines[index]) break;
  notes.forEach((hz, j) => pluck(lines[index][0] + 0.06 + j * 0.105, hz, 0.62, 0.19));
}
const cut = sketch;
if (!cast) writeFileSync('out/' + cut + '-cues.f32', new Uint8Array(pcm.buffer));
const audio = cast
  ? castMix(cut, lines, duration, pcm, quick, output || cut)
  : ['-f', 'f32le', '-ar', String(rate), '-ac', '1', '-i', 'out/' + cut + '-cues.f32'];
const filters = [cast ? '[1:a]loudnorm=I=-15:LRA=9:TP=-2.2,aresample=48000[bed]' : '[1:a]volume=0.85[bed]'];
// Append the same chime after speech normalization so it stays at the same
// level in every edit, including the stand-alone outro.
if (quick?.outroAt) {
  audio.push('-i', dewdrop('.wav'));
  filters.push(
    `[bed]apad,atrim=end_sample=${pcm.length},asetpts=N/SR/TB[dialogue]`,
    '[dialogue][2:a]concat=n=2:v=0:a=1[a]',
  );
} else if (cast) filters.push(`[bed]apad,atrim=end_sample=${pcm.length},asetpts=N/SR/TB[a]`);
else filters.push('[bed]alimiter=limit=0.9[a]');
if (process.argv.includes('--mix-only')) process.exit(0);
const formats = process.argv.includes('--feed-only') ? [false] : [false, true];
const baseName = (vertical) =>
  'out/' + (output || cut + (cast ? '-cast' : '-captions')) + (vertical ? '-vertical' : '-feed');
if (isAisle && actress !== 'eryn' && !proof) {
  // Use the identical frames for the blind casting comparison.
  for (const vertical of formats) {
    const target = baseName(vertical) + '.mp4';
    const master = target.replace('-' + actress + '-', '-eryn-');
    run(
      '-i',
      master,
      ...audio,
      '-filter_complex',
      filters.join(';'),
      '-map',
      '0:v',
      '-map',
      '[a]',
      '-c:v',
      'copy',
      '-movflags',
      '+faststart',
      '-c:a',
      'aac',
      '-b:a',
      '160k',
      target,
    );
    console.log(target);
  }
  process.exit(0);
}
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ colorScheme: 'light' });
  await page.addInitScript(
    (src) => {
      globalThis.logoUrl = src;
    },
    'data:image/svg+xml;base64,' + readFileSync('../../site/public/favicon.svg', 'base64'),
  );
  await page.goto(new URL('scene.html', import.meta.url).href);
  await page.evaluate(() => globalThis.ready);
  await page.addScriptTag({ path: 'sketches.js' });
  if (sketch === 'pasta') await page.addScriptTag({ path: 'pasta.js' });
  if (isAisle || quickId === 'voices') {
    // Use the same ordered names and SVG masters that passed the shot list.
    const rows = callRows.map((label) => {
      const product = sceneArt.get(label.toLowerCase());
      return { label, src: 'data:image/svg+xml;base64,' + Buffer.from(product.svg).toString('base64') };
    });
    await page.evaluate(async (items) => {
      globalThis.shopping = await Promise.all(items.map(async ({ label, src }) => {
        const image = new Image(144, 144);
        image.src = src;
        await image.decode();
        return { label, image };
      }));
    }, rows);
    await page.addScriptTag({ path: 'aisle.js' });
  }
  if (selected) {
    await page.addScriptTag({ path: 'selected.js' });
    await page.evaluate(
      async ({ names, titles, claims, ohDelay }) => {
        const shots = await Promise.all(
          names.map(async (name) => {
            const img = new Image();
            img.src = name;
            await img.decode();
            return img;
          }),
        );
        globalThis.selected = { shots, titles, claims, ohDelay };
      },
      {
        names: images,
        titles: quick.titles,
        claims: quick.claims,
        ohDelay: quick.ohDelay,
      },
    );
  }
  for (const vertical of formats) {
    const name = baseName(vertical);
    const frame = async (t) => {
      if (quick?.outroAt && t >= quick.outroAt) {
        const index = Math.round((t - quick.outroAt) * fps);
        return run('-i', outroFilm(vertical), '-vf', `select=eq(n\\,` + index + ')',
          '-frames:v', '1', '-an', '-f', 'image2pipe', '-c:v', 'mjpeg', '-');
      }
      return Buffer.from(
        await page.evaluate((args) => globalThis.sketch(...args), [sketch, t, lines, vertical, quickId]),
        'base64',
      );
    };
    if (proof) {
      if (quick?.outroAt) {
        for (const i of [0, 4, 8, 12, 18, 27, 38, 50, 71])
          writeFileSync(name + '-outro-' + i + '.jpg', await frame(quick.outroAt + i / fps));
      }
      if (quick?.ohDelay) {
        for (const i of [-20, -5, 0, 3, 7, 18])
          writeFileSync(
            name + '-reaction-' + i + '.jpg',
            await frame(lines[3][0] + quick.ohDelay + i / fps),
          );
      }
      for (const [a, b] of quick?.titles ?? [])
        writeFileSync(name + '-title-' + a + '.jpg', await frame((a + b) / 2));
      for (const dt of quick?.claims ?? [])
        writeFileSync(name + '-claim-' + dt + '.jpg', await frame(lines.at(-1)[0] + dt + 0.38));
      for (const t of lines.flatMap(([start], i) =>
        isAisle && i === lines.length - 3
          ? [start + 0.67, start + 1.33, start + 2.18]
          : [
              (start +
                (quick?.titles?.find(([, b]) => b === lines[i + 1]?.[0])?.[0] ??
                  lines[i + 1]?.[0] ??
                  quick?.outroAt ??
                  end)) /
                2,
            ],
      ))
        writeFileSync(name + '-' + t + '.jpg', await frame(t));
      continue;
    }
    // Frame zero of the movie and sample zero of its lossless mix share the cut.
    // Map only the master picture here. Its own AAC would double the jingle.
    const picture = quick?.outroAt ? ['-i', outroFilm(vertical)] : [];
    const streams = [...filters];
    if (quick?.outroAt) {
      streams.push(
        '[0:v]setsar=1,format=yuv420p[story]',
        '[3:v]setsar=1[closing]',
        '[story][closing]concat=n=2:v=1:a=0[v]',
      );
    }
    const enc = spawn(
      'ffmpeg',
      [
        '-y',
        '-v',
        'error',
        '-f',
        'image2pipe',
        '-c:v',
        'mjpeg',
        '-framerate',
        String(fps),
        '-i',
        '-',
        ...audio,
        ...picture,
        '-filter_complex',
        streams.join(';'),
        '-map',
        quick?.outroAt ? '[v]' : '0:v',
        '-map',
        '[a]',
        '-c:v',
        'libx264',
        '-threads',
        '4',
        '-crf',
        '16',
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        '-c:a',
        'aac',
        '-b:a',
        '160k',
        name + '.mp4',
      ],
      { stdio: ['pipe', 'ignore', 'inherit'] },
    );
    const closed = once(enc, 'close');
    for (let i = 0; i < Math.round(duration * fps); i++) {
      const data = await frame(i / fps);
      if (!enc.stdin.write(data)) await once(enc.stdin, 'drain');
    }
    enc.stdin.end();
    if ((await closed)[0] !== 0) throw new Error('Video encoding failed');
    run('-ss', String(coverAt), '-i', name + '.mp4', '-frames:v', '1', name + '-cover.png');
    run(
      '-i',
      name + '.mp4',
      '-vf',
      `fps=1,scale=270:-2,tile=5x${Math.ceil(end / 5)}`,
      '-frames:v',
      '1',
      name + '-review.png',
    );
    console.log(name + '.mp4');
  }
} finally {
  await browser.close();
}
