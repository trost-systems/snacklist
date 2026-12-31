// Local review only. The ZIP uses an explicit allowlist to keep raw audio,
// production frames and generation metadata private.
import { execFileSync } from 'node:child_process';
import { writeFileSync, rmSync } from 'node:fs';
import { checkDewdrop, outroFrames } from './dewdrop.mjs';
import { selectedCut } from './quick.mjs';

const folder = 'out/dewdrop-cuts/';
const order = [
  ['call-eryn', 'C · The call', selectedCut('call')],
  ['camping', 'B · Four speakers', selectedCut('camping')],
  ['yogurt', 'A · The blue lid', selectedCut('yogurt')],
];
function time(t) {
  return new Date(Math.round(t * 1000)).toISOString().slice(11, 23).replace('.', ',');
}
function wrap(line) {
  if (line.length <= 38 || line.includes('\n')) return line;
  const middle = line.length / 2;
  const breaks = [...line.matchAll(/ /g)].map((m) => m.index);
  const pos = breaks.sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle))[0];
  return line.slice(0, pos) + '\n' + line.slice(pos + 1);
}
function subtitles(name, { lines, end, titles = [], outroAt, ohDelay }) {
  const cues = [...titles];
  for (const [i, [start, role, copy]] of lines.entries()) {
    const next = lines[i + 1]?.[0] ?? outroAt ?? end;
    const stop = titles.find(([, b]) => b === next)?.[0] ?? next;
    const label =
      name === 'call-eryn'
        ? { anna: 'Anna', list: 'Anna', shopper: 'Ben', cereal: 'Ben' }[role]
        : name === 'camping' && role !== 'title'
          ? role
          : null;
    const say = label ? '[' + label + '] ' : '';
    if (name === 'camping' && i === 4) {
      cues.push([start, start + 1.53, say + 'Four speakers.'], [start + 1.53, stop, 'No tent.']);
    } else if (name === 'call-eryn' && i === 3) {
      cues.push(
        [start, start + ohDelay, say + 'No, that’s it.'],
        [start + ohDelay, stop, 'Oh! Lasagna sheets for Sunday.'],
      );
    } else if (name === 'call-eryn' && i === 5) {
      cues.push([start, start + 1.13, say + 'And, um…'], [start + 1.13, stop, 'Penne?']);
    } else if (role === 'title' && name === 'yogurt') {
      cues.push([start, stop, copy + '\nYogurt · Plain · 10% fat · 500 g']);
    } else if (role === 'title' && name === 'camping') {
      cues.push([start, stop, copy.replace(' Pack', '\nPack')]);
    } else {
      cues.push([start, stop, say + copy]);
    }
  }
  return cues
    .sort(([a], [b]) => a - b)
    .map(([a, b, copy], i) => [i + 1, time(a) + ' --> ' + time(b), wrap(copy), ''].join('\n'))
    .join('\n');
}
let frames = 0;
const chapters = [';FFMETADATA1', 'title=Snacklist · The call, Four speakers and The blue lid'];
const segments = [];
const files = ['SKETCHES.md'];
for (const [name, title, story] of order) {
  const count = Math.round(story.end * 30);
  const path = folder + name;
  segments.push("file '" + name + "-feed.mp4'", 'duration ' + (count / 30).toFixed(6));
  chapters.push(
    '[CHAPTER]',
    'TIMEBASE=1/30',
    'START=' + frames,
    'END=' + (frames + count),
    'title=' + title,
  );
  frames += count;
  writeFileSync(path + '.en.srt', subtitles(name, story));
  files.push(path + '.en.srt');
  for (const format of ['feed', 'vertical']) {
    const base = path + '-' + format;
    const { streams } = JSON.parse(
      execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', base + '.mp4']),
    );
    const video = streams.find((s) => s.codec_type === 'video');
    const audio = streams.find((s) => s.codec_type === 'audio');
    if (
      video.codec_name !== 'h264' ||
      video.width !== 1080 ||
      video.height !== (format === 'feed' ? 1350 : 1920) ||
      Number(video.nb_frames) !== count ||
      audio.codec_name !== 'aac' ||
      audio.channels !== 2 ||
      Math.abs(Number(audio.duration) - count / 30) > 0.005
    )
      throw new Error('Check footage for ' + base);
    if (story.outroAt) checkDewdrop(base + '.mp4', format === 'vertical', count - outroFrames);
    files.push(base + '.mp4', base + '-cover.png');
  }
}
writeFileSync(folder + 'sequence.txt', segments.join('\n') + '\n');
writeFileSync(folder + 'chapters.txt', chapters.join('\n') + '\n');
// Decode each audio stream independently to strip AAC priming at the joins.
const audioFilters = order.map(
  ([, , story], i) =>
    `[${i + 2}:a]atrim=end_sample=${Math.round(story.end * 30) * 1600},asetpts=N/SR/TB[a${i}]`,
);
const inputs = order.map((_, i) => `[a${i}]`).join('');
audioFilters.push(inputs + `concat=n=${order.length}:v=0:a=1,volume=-0.7dB[mix]`);
execFileSync('ffmpeg', [
  '-v',
  'error',
  '-y',
  '-copyts',
  '-f',
  'concat',
  '-safe',
  '1',
  '-i',
  folder + 'sequence.txt',
  '-f',
  'ffmetadata',
  '-i',
  folder + 'chapters.txt',
  ...order.flatMap(([name]) => ['-i', folder + name + '-feed.mp4']),
  '-filter_complex',
  audioFilters.join(';'),
  '-map',
  '0:v',
  '-map',
  '[mix]',
  '-map_metadata',
  '1',
  '-map_chapters',
  '1',
  '-c:v',
  'copy',
  '-c:a',
  'aac',
  '-b:a',
  '160k',
  '-movflags',
  '+faststart',
  folder + 'snacklist-review-reel.mp4',
]);
const zip = folder + 'snacklist-voiced-review.zip';
rmSync(zip, { force: true });
execFileSync('zip', ['-q', '-X', '-j', zip, ...files]);
execFileSync('unzip', ['-t', zip]);
console.log('Reel length', frames / 30, 'seconds. Packaged', files.length, 'files.');
