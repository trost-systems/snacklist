// One alternative entrance for motion B, paired with the original Round 4 sound.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { writePlayer } from './connection-player.mjs';
import { makePlayer } from './motion-player.mjs';
import { tween, palette } from './motion.mjs';

const { chromium } = createRequire(new URL('../../e2e/package.json', import.meta.url))('playwright');
const root = 'out/tap-sync/';
const work = root + 'work/';
const prev = 'out/marimba-check/mix';
const base = JSON.parse(readFileSync('out/connection/B.json', 'utf8'));
const synced = structuredClone(base);
synced.nm = 'Snacklist · One list · On the taps';
const taps = [
  ['brand', 127],
  ['tomato', 261],
  ['mint-edge', 392],
];
const frameAt = (ms) => Math.round((ms * base.fr) / 1000);
const meet = frameAt(598);
for (const [color, ms] of taps) {
  const stroke = synced.layers.find((l) => l.nm === color + ' stroke');
  const trim = stroke.shapes.find((s) => s.ty === 'tm');
  if (trim.e.k.at(-1).t !== meet) throw Error('Review the check timing against the current score.');
  // The colored dash needs to be visible on the attack. Grow its tip along
  // the existing curve and give the shorter runs an earlier release.
  const start = frameAt(ms);
  stroke.ip = start;
  // Hold each hue until contact. An early red-to-blue fade gives the
  // shortened red stroke a third color just as it reaches the others.
  const ink = stroke.shapes.find((s) => s.ty === 'st').c;
  if (ink.a) ink.k[0].t = meet - 1;
  const length = trim.e.k[0].s[0];
  const remaining = meet - start;
  trim.e = tween([start, length * 0.53], [meet, 100]);
  trim.e.k[0].o = { x: 0.23, y: 0.43 };
  trim.e.k[0].i = { x: 0.67, y: 0.84 };
  trim.s.k[0].t = start + remaining * 0.1;
  trim.s.k[0].o = { x: 0.33, y: 0.06 };
  trim.s.k[0].i = { x: 0.68, y: 0.61 };
}
mkdirSync(work, { recursive: true });
writeFileSync(root + 'on-the-taps.json', JSON.stringify(synced));
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const { frame } = await makePlayer(page, 'outro', synced);
  for (let n = 0; n < synced.op; n++) {
    const png = await frame(n, 1080, 1350, 1080, 'png');
    writeFileSync(work + 'frame' + n + '.png', png);
  }
} finally {
  await browser.close();
}

const ff = (...args) => execFileSync('ffmpeg', ['-hide_banner', '-v', 'error', '-y', ...args]);
const encode = [
  '-c:v',
  'libx264',
  '-threads',
  '4',
  '-preset',
  'fast',
  '-crf',
  '15',
  '-pix_fmt',
  'yuv420p',
  '-colorspace',
  'bt709',
  '-color_primaries',
  'bt709',
  '-color_trc',
  'bt709',
  '-c:a',
  'copy',
  '-movflags',
  '+faststart',
];
const clean = root + 'on-the-taps.mp4';
ff(
  '-framerate',
  String(base.fr),
  '-i',
  work + 'frame%d.png',
  '-i',
  prev + '.mp4',
  '-map',
  '0:v',
  '-map',
  '1:a',
  '-vf',
  'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
  ...encode,
  clean,
);
const label = (n, title) =>
  '[' +
  n +
  ':v]scale=960:1200:flags=lanczos,drawtext=fontfile=../../app/assets/fonts/BricolageGrotesque-ExtraBold.ttf:fontsize=58:text=' +
  title +
  ':x=(w-text_w)/2:y=90:fontcolor=' +
  palette('light', 'text') +
  '[v' +
  n +
  ']';
ff(
  '-i',
  prev + '.mp4',
  '-i',
  clean,
  '-filter_complex',
  [
    label(0, 'Round 4'),
    label(1, 'On the taps'),
    '[v0][v1]hstack=inputs=2,drawbox=x=959:y=55:w=2:h=1090:color=' +
      palette('light', 'divider') +
      ':t=fill[v]',
  ].join(';'),
  '-map',
  '[v]',
  '-map',
  '0:a',
  ...encode,
  root + 'compare.mp4',
);

writePlayer(
  root + 'listen.html',
  null,
  { clips: [base, synced], music: readFileSync(prev + '.mp3', 'base64') },
  'tap-sync.html',
);
