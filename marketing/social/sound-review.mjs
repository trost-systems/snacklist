import { Buffer } from 'node:buffer';
// Bundle local previews only. No account data, signed links or original takes.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, rmSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { outroFrames } from './signoff-sound.mjs';
import { set } from './sound-set.mjs';

const { root, stem, title, storage, waveformSeconds } = set;
const options = JSON.parse(readFileSync(root + '/mixes.json', 'utf8'));
const step = 940 / options.length;
const temp = mkdtempSync(join(tmpdir(), 'snacklist-sound-'));
const ff = (...args) =>
  execFileSync('ffmpeg', ['-hide_banner', '-v', 'error', '-y', ...args], { maxBuffer: 10e6 });
const bytes = (file) => readFileSync(file, 'base64');
const app = '../../app/assets/fonts/';
const site = '../../site/public/fonts/';
const heading = app + 'BricolageGrotesque-ExtraBold.ttf';
const ui = app + 'Inter-Bold.ttf';
const label = (fontfile, text, x, y, fontsize, fontcolor = '0x0f1530') =>
  `drawtext=fontfile=${fontfile}:text='${text}':x=${x}:y=${y}:fontsize=${fontsize}:fontcolor=${fontcolor}`;
const box = (x, y, w, h, c) => `drawbox=x=${x}:y=${y}:w=${w}:h=${h}:color=0x${c}:t=fill`;
const items = [];
const timeline = [];
const chapters = [';FFMETADATA1', 'title=Snacklist · ' + title];
const audio = [];
const second = 48000;
const slot = 2;
try {
  for (const [i, option] of options.entries()) {
    const { name, group, key } = option;
    const file = root + '/video/' + key + '.mp4';
    const wav = root + '/wav/' + key + '.wav';
    const pcm = ff('-i', wav, '-ac', '2', '-ar', String(second), '-f', 'f32le', '-');
    if (pcm.length !== (outroFrames / 30) * second * 8) throw Error(key + ' has incorrect duration');
    audio.push(pcm, Buffer.alloc(second * slot * 8 - pcm.length));
    // Keep the same waveform scale across each set of short sounds.
    const length = waveformSeconds ? Math.round(waveformSeconds * second) * 2 : pcm.length / 4;
    const a = new Float32Array(pcm.buffer, pcm.byteOffset, length);
    const waveform = Array.from({ length: 44 }, (_, k) => {
      const sample = a.subarray(Math.floor((k * a.length) / 44), Math.floor(((k + 1) * a.length) / 44));
      return Math.sqrt(sample.reduce((s, v) => s + v * v, 0) / sample.length);
    });
    const peaks = waveform.map((v) => Math.max(2, Math.round(23 * (v / Math.max(...waveform)) ** 0.61)));
    items.push({ name, group, key, peaks, video: bytes(file) });
    const filters = [
      'tpad=stop_mode=clone:stop=' + Math.round(slot * 30 - outroFrames),
      box(76, 84, 108, 76, group === 'Wild' ? '7fe3b8' : 'ffe24a'),
      label(heading, key.slice(0, 2), 101, 101, 47),
      label(ui, group.toUpperCase(), 212, 107, 33, '0x1b3fae'),
      label(heading, name, 74, 201, 76),
      ...options.map((_, j) => box(76 + step * j, 1224, step - 12, 12, j === i ? '1b3fae' : 'ccd2df')),
    ];
    const clip = 'track-' + key + '.mp4';
    ff(
      '-i',
      file,
      '-an',
      '-vf',
      filters.join(','),
      '-r',
      '30',
      '-c:v',
      'libx264',
      '-threads',
      '4',
      '-crf',
      '15',
      '-pix_fmt',
      'yuv420p',
      join(temp, clip),
    );
    timeline.push(`file '${clip}'`);
    chapters.push(
      '[CHAPTER]',
      'TIMEBASE=1/30',
      'START=' + i * slot * 30,
      'END=' + (i + 1) * slot * 30,
      'title=' + key.slice(0, 2) + ' · ' + name,
    );
  }
  writeFileSync(join(temp, 'sequence.txt'), timeline.join('\n') + '\n');
  writeFileSync(join(temp, 'audio.f32'), Buffer.concat(audio));
  writeFileSync(join(temp, 'labels.txt'), chapters.join('\n') + '\n');
  const sound = ['-f', 'f32le', '-ac', '2', '-ar', String(second), '-i', join(temp, 'audio.f32')];
  ff(
    '-f',
    'concat',
    '-safe',
    '1',
    '-i',
    join(temp, 'sequence.txt'),
    ...sound,
    '-f',
    'ffmetadata',
    '-i',
    join(temp, 'labels.txt'),
    '-map',
    '0:v',
    '-map',
    '1:a',
    '-map_chapters',
    '2',
    '-map_metadata',
    '2',
    '-c:v',
    'copy',
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-movflags',
    '+faststart',
    root + '/' + stem + '.mp4',
  );
  ff(...sound, '-c:a', 'libmp3lame', '-b:a', '256k', root + '/' + stem + '.mp3');
  const html = readFileSync('sound-review.html', 'utf8')
    .replaceAll('__TITLE__', title)
    .replace('__STORAGE__', storage)
    .replace('__DISPLAY__', bytes(site + 'bricolage-grotesque-latin-standard-normal.woff2'))
    .replace('__UI__', bytes(site + 'inter-latin-wght-normal.woff2'))
    .replace('__MARK__', bytes('../../app/web/splash/mark-light.svg'))
    .replace('__ITEMS__', () => JSON.stringify(items));
  writeFileSync(root + '/listen.html', html);
  const zip = stem + '.zip';
  rmSync(root + '/' + zip, { force: true });
  const files = [
    'listen.html',
    stem + '.mp4',
    stem + '.mp3',
    ...items.flatMap(({ key }) => ['video/' + key + '.mp4', 'wav/' + key + '.wav']),
  ];
  execFileSync('zip', ['-q', '-X', zip, ...files], { cwd: root });
  execFileSync('unzip', ['-t', root + '/' + zip]);
  console.log('Packaged ' + options.length + ' sounds in ' + root + '/' + zip);
} finally {
  rmSync(temp, { recursive: true, force: true });
}
