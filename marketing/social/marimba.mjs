import process from 'node:process';
// The selected B master supplies every video frame. Only replace its soundtrack.
import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync, existsSync } from 'node:fs';
import { writePlayer } from './connection-player.mjs';

const combined = process.argv.includes('--mix');
const root = combined ? 'out/marimba-check/' : 'out/marimba/';
const motion = 'out/connection/B';
if (!existsSync(motion + '.mp4') || !existsSync(motion + '.json'))
  throw Error('Run npm run connection first to build motion B.');
const ffmpeg = (...args) => execFileSync('ffmpeg', ['-hide_banner', '-v', 'error', '-y', ...args]);
const studies = JSON.parse(readFileSync(root + 'scores.json', 'utf8'));
const names = Object.keys(studies);
const inputs = [];
const labels = [];
const encode = ['-c:a', 'aac', '-b:a', '224k', '-movflags', '+faststart'];
for (const [i, id] of names.entries()) {
  const file = root + id;
  ffmpeg(
    '-i',
    motion + '.mp4',
    '-i',
    file + '.wav',
    '-map',
    '0:v:0',
    '-map',
    '1:a:0',
    '-c:v',
    'copy',
    ...encode,
    file + '.mp4',
  );
  ffmpeg('-i', file + '.wav', '-c:a', 'libmp3lame', '-b:a', '192k', file + '.mp3');
  studies[id].music = readFileSync(file + '.mp3', 'base64');
  if (id === 'mix') studies[id].badge = '3+4';
  inputs.push('-i', file + '.wav');
  const label = (id === 'mix' ? '3 + 4' : id) + '   ' + studies[id].title;
  labels.push(
    'drawtext=fontfile=../../app/assets/fonts/BricolageGrotesque-ExtraBold.ttf:fontsize=62:text=' +
      "'" +
      label +
      "'" +
      ":x=(w-text_w)/2:y=99:fontcolor=#0f1530:enable='between(n," +
      72 * i +
      ',' +
      (72 * i + 71) +
      ")'",
  );
}
const tracks = names.map((_, i) => '[' + (i + 1) + ':a]').join('');
ffmpeg(
  '-stream_loop',
  String(names.length - 1),
  '-i',
  motion + '.mp4',
  ...inputs,
  '-filter_complex',
  '[0:v]' + labels.join(',') + '[v];' + tracks + 'concat=n=' + names.length + ':v=0:a=1[a]',
  '-map',
  '[v]',
  '-map',
  '[a]',
  '-c:v',
  'libx264',
  '-threads',
  '4',
  '-crf',
  '15',
  '-pix_fmt',
  'yuv420p',
  ...encode,
  root + 'compare.mp4',
);
ffmpeg(
  '-ss',
  '2',
  '-i',
  motion + '.mp4',
  '-frames:v',
  '1',
  '-vf',
  'crop=1080:1080,scale=640:640',
  root + 'poster.png',
);
writePlayer(root + 'listen.html', root + 'poster.png', {
  motion: JSON.parse(readFileSync(motion + '.json', 'utf8')),
  studies,
});
const zip = root + (combined ? 'snacklist-marimba-mix.zip' : 'snacklist-marimba.zip');
rmSync(zip, { force: true });
execFileSync('zip', [
  '-qj',
  zip,
  root + 'listen.html',
  root + 'compare.mp3',
  root + 'compare.mp4',
  motion + '.json',
  ...names.flatMap((id) => ['.wav', '.mid', '.mp4'].map((ext) => root + id + ext)),
]);
