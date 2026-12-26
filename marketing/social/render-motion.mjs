// Exports a portable, font-free motion kit without touching the application.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { makePlayer } from './motion-player.mjs';
import { palette } from './motion.mjs';
import { signoffSound } from './signoff-sound.mjs';

const { chromium } = createRequire(new URL('../../e2e/package.json', import.meta.url))('playwright');
const root = 'out/brand/';
const files = ['MOTION.md'];
const asset = (name) => {
  const path = root + 'snacklist-' + name;
  files.push(path);
  return path;
};
mkdirSync(root, { recursive: true });
const browser = await chromium.launch();
const tmp = mkdtempSync(join(tmpdir(), 'snacklist-motion-'));
const ffmpeg = (...args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args]);
const video = [
  '-c:v',
  'libx264',
  '-threads',
  '4',
  '-crf',
  '15',
  '-pix_fmt',
  'yuv420p',
  '-movflags',
  '+faststart',
];
const input = (key) => ['-framerate', '30', '-i', join(tmp, key + '%03d.png')];
const save = (key, i, png) => writeFileSync(join(tmp, key + String(i).padStart(3, '0') + '.png'), png);
try {
  const rate = 48000;
  writeFileSync(join(tmp, 'chime.f32'), signoffSound(rate));
  const wav = asset('chime.wav');
  ffmpeg(
    '-f',
    'f32le',
    '-ar',
    String(rate),
    '-ac',
    '2',
    '-i',
    join(tmp, 'chime.f32'),
    '-c:a',
    'pcm_s24le',
    wav,
  );
  for (const variant of ['outro', 'light', 'dark']) {
    const page = await browser.newPage();
    const { data, frame } = await makePlayer(page, variant);
    const social = variant === 'outro';
    const name = social ? 'outro' : 'splash-' + variant;
    writeFileSync(asset(name + '.json'), JSON.stringify(data) + '\n');
    if (!social)
      writeFileSync(asset('still-' + variant + '.svg'), await frame(data.op - 1, 256, 256, 256, 'svg'));
    for (let i = 0; i < data.op; i++) {
      if (social) {
        save('alpha', i, await frame(i, 2160, 2160, 2160, 'alpha'));
        save('square', i, await frame(i, 1080, 1080, 1080, 'png'));
      } else save(name, i, await frame(i, 1074, 2340, 768, 'png'));
    }
    await page.close();
    if (social) {
      ffmpeg(
        ...input('alpha'),
        '-an',
        '-c:v',
        'prores_ks',
        '-profile:v',
        '4',
        '-pix_fmt',
        'yuva444p10le',
        '-alpha_bits',
        '16',
        '-threads',
        '4',
        asset('outro-alpha.mov'),
      );
      for (const [format, dimensions] of [
        ['feed', '1080:1350'],
        ['vertical', '1080:1920'],
        ['wide', '1920:1080'],
      ]) {
        ffmpeg(
          ...input('square'),
          '-i',
          wav,
          '-vf',
          'pad=' + dimensions + ':(ow-iw)/2:(oh-ih)/2:color=' + palette('light', 'surface'),
          ...video,
          '-c:a',
          'aac',
          '-b:a',
          '160k',
          asset('outro-' + format + '.mp4'),
        );
      }
    } else {
      ffmpeg(...input(name), ...video, asset(name + '.mp4'));
    }
  }
  // An extra hold in the comparison gives the reviewer time to study the result.
  ffmpeg(
    ...input('splash-light'),
    ...input('splash-dark'),
    '-filter_complex',
    '[0:v][1:v]hstack=inputs=2,scale=1074:1170,tpad=stop_mode=clone:stop_duration=0.8',
    ...video,
    asset('splash-comparison.mp4'),
  );
  const zip = root + 'snacklist-motion.zip';
  rmSync(zip, { force: true });
  execFileSync('zip', ['-q', '-X', '-j', zip, ...files]);
  execFileSync('unzip', ['-t', zip]);
  console.log('Saved ' + files.length + ' files in ' + zip);
} finally {
  await browser.close();
  rmSync(tmp, { recursive: true, force: true });
}
