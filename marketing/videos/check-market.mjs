// Validate a Market delivery before replacing the bilingual landing films.
// From the repo root: node marketing/videos/check-market.mjs (FFmpeg and ffprobe).
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { preflight } from '../../design/studio/products/check.mjs';

const media = new URL('../../site/public/media/', import.meta.url);
const file = (name) => fileURLToPath(new URL(name, media));
const stories = {
  'add-tick': [11, ['Honey', 'Honeydew', 'Bread', 'Milk', 'Butter']],
  'household-sync': [12, ['Oat milk', 'Bread', 'Milk', 'Butter']],
  'voice-add': [10.8, ['Milk', 'Eggs', 'Butter', 'Tomatoes', 'Bread', 'Olive oil']],
  'mcp-chat': [13, ['Bread', 'Tomatoes', 'Mozzarella', 'Lasagna sheets', 'Ground beef', 'Parmesan']],
};
const de = {
  Honey: 'Honig', Honeydew: 'Honigmelone', Bread: 'Brot', Milk: 'Milch', Butter: 'Butter',
  'Oat milk': 'Hafermilch', Eggs: 'Eier', Tomatoes: 'Tomaten', 'Olive oil': 'Olivenöl',
  Mozzarella: 'Mozzarella', 'Lasagna sheets': 'Lasagneplatten', 'Ground beef': 'Rinderhack',
  Parmesan: 'Parmesan', Lemons: 'Zitronen',
};

function image(name, width, height) {
  const { streams } = probe(name);
  assert.equal(streams.length, 1, name);
  const stream = streams[0];
  assert.deepEqual([stream.codec_name, stream.width, stream.height], ['webp', width, height], name);
  assert.ok(readFileSync(file(name)).length < 120000, name);
}

function probe(name) {
  return JSON.parse(execFileSync('ffprobe', [
    '-v', 'error', '-show_streams', '-show_format', '-of', 'json', file(name),
  ], { encoding: 'utf8' }));
}

function movie(name, seconds, width, height) {
  const buffer = readFileSync(file(name));
  assert.ok(buffer.length < 900000, name);
  const mp4 = name.endsWith('.mp4');
  if (mp4) assert.ok(buffer.indexOf('moov') > 0 && buffer.indexOf('moov') < buffer.indexOf('mdat'), name);
  const { streams, format } = probe(name);
  assert.equal(streams.length, 1, 'Expected one silent video track in ' + name);
  const video = streams[0];
  assert.deepEqual(
    [video.codec_name, video.width, video.height, video.r_frame_rate, video.pix_fmt],
    [mp4 ? 'h264' : 'vp9', width, height, '30/1', 'yuv420p'], name,
  );
  assert.ok(Math.abs(Number(format.duration) - seconds) < 1 / 30, name);
  // Decode the entire loop. Only the two endpoints need to cross the process boundary.
  const actual = execFileSync('ffmpeg', [
    '-v', 'error', '-xerror', '-threads', '2', '-i', file(name), '-filter_threads', '1',
    '-vf', `select='eq(n,0)+eq(n,${Math.round(seconds * 30) - 1})',scale=192:108:flags=area`,
    '-fps_mode', 'passthrough', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-',
  ]);
  const frame = 192 * 108 * 3;
  assert.equal(actual.length, frame * 2, 'Missing the last frame in ' + name);
  let delta = 0;
  for (let i = 0; i < frame; i++) delta += Math.abs(actual[i] - actual[frame + i]);
  const fraction = delta / (frame * 255);
  assert.ok(fraction < 0.01, `${name} ends ${(100 * fraction).toFixed(2)}% from its start. Inspect the loop.`);
  return fraction;
}

// Titles, secondary rows and untapped suggestions need art too. Check the
// canonical drawings and app sheet hashes for both spellings of every item.
const products = new Set(['Lemons', ...Object.values(stories).flatMap(([, names]) => names)]);
const drawings = new Set();
for (const name of products) {
  assert.ok(de[name], 'Missing German name for ' + name);
  const art = preflight([name, de[name]]);
  assert.equal(art.length, 1, name + ' must use one drawing in both locales');
  assert.ok(!drawings.has(art[0].id), 'Repeated drawing for ' + name);
  drawings.add(art[0].id);
}

let maximum = 0;
for (const lang of ['de', 'en']) {
  for (const size of ['compact', 'wide']) {
    const wide = size === 'wide';
    for (const suffix of ['', '-dark']) {
      image(`hero-${lang}-${size}${suffix}.webp`, wide ? 1000 : 716, wide ? 1080 : 800);
    }
    for (const [slot, [seconds]] of Object.entries(stories)) {
      const base = `${slot}-${lang}-${size}`;
      image(base + '.webp', wide ? 1152 : 716, wide ? 648 : 896);
      for (const ext of ['webm', 'mp4']) {
        const delta = movie(base + '.' + ext, seconds, wide ? 1920 : 1080, wide ? 1080 : 1350);
        maximum = Math.max(maximum, delta);
      }
      console.log('Checked', base);
    }
  }
}
console.log(`${drawings.size} drawings, 8 stills, 16 posters and 32 films. Largest loop difference ${(100 * maximum).toFixed(3)}%.`);
