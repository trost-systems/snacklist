import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { contrast, resolve } from '../../../design/studio/colour/palette.mjs';
import { checkedFrame } from '../../../design/studio/products/recording.mjs';
import { MARKET_SETS, SETS } from '../sets.mjs';
import { art, draw } from './art.mjs';

export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const themes = { drop: 'Pickle', together: 'Berry', lists: 'Lemon', stores: 'Tomato',
  usual: 'Berry', details: 'Berry', undo: 'Pickle', bring: 'Pickle', feature: 'Pickle' };
const products = { drop: ['oil', 'tomatoes', 'basil'], together: ['bread'], lists: ['bread'],
  stores: ['bread', 'croissant'], usual: ['oil', 'olives'], details: ['oil'], undo: ['oil'], bring: ['bread'] };

// Coordinates are in the original Flutter pixels. Crop on the empty space
// between rows. Show the complete sheet, including the bottom action, and
// leave an OS keyboard outside the frame. Never stretch a screenshot.
export function windowFor(set, id, lang) {
  const [w, h] = MARKET_SETS[set].raw;
  if (!SETS[set].text) return [0, 0, w, h];
  if (set === 'appstore-ipad13') {
    if (id === 'lists') return [637, 3276, 2080, 1196];
    if (id === 'details') return [637, 2662, 2080, 1810];
    return [0, 0, w, id === 'stores' ? 1846 : 2210];
  }
  const apple = set === 'appstore-iphone69';
  const dpr = apple ? 4 : 3;
  const span = {
    drop: apple ? 343 : 295, together: apple ? 456 : 408,
    lists: lang === 'de' ? 374 : 356, stores: apple ? 351 : 303,
    usual: lang === 'de' ? 345 : 338, undo: apple ? 367 : 437,
  }[id] * dpr;
  return [0, ['lists', 'undo'].includes(id) ? h - span : 0, w, span];
}

function rgb(file, filter = 'format=rgb24') {
  return execFileSync('ffmpeg', ['-v', 'error', '-nostdin', '-i', file, '-vf', filter,
    '-frames:v', '1', '-pix_fmt', 'rgb24', '-f', 'rawvideo', 'pipe:1'], { timeout: 30_000, maxBuffer: 32 * 1024 ** 2 });
}

// The two 24 dp round sheet corners fall outside the modal. Let the cover
// show through the scrim there. No text, row, icon or action is repainted.
function clipSheet(pixels, width, radius, colour) {
  const fill = Buffer.from(colour.slice(1), 'hex');
  for (let y = 0; y < radius; y++) {
    for (let x = 0; x < radius; x++) {
      if (Math.hypot(radius - x, radius - y) < radius) break;
      for (const column of [x, width - x - 1]) fill.copy(pixels, (y * width + column) * 3);
    }
  }
}

function encode(file, width, height, input) {
  assert.equal(input.length, width * height * 3, file);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24',
    '-video_size', `${width}x${height}`, '-i', 'pipe:0', '-frames:v', '1', '-pix_fmt', 'rgb24', file], { input, timeout: 30_000 });
  assert(rgb(file).equals(input), `RGB round trip changed ${file}`);
}

function appRegion(out, set, lang, id, width, height) {
  const name = `${set}-${lang}-${id}.png`;
  const src = join(out, 'raw', name);
  const bytes = checkedFrame(src, products[id]);
  const raw = MARKET_SETS[set].raw;
  assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], raw, name);
  const [x, y, w, h] = windowFor(set, id, lang);
  const visible = Math.round(width * h / w);
  const split = height - visible;
  assert(x >= 0 && y >= 0 && x + w <= raw[0] && y + h <= raw[1] && w >= width && split >= 0, name);
  assert.equal(split > 0, SETS[set].text, name);
  const pixels = rgb(src, `format=rgb24,crop=${w}:${h}:${x}:${y},scale=${width}:${visible}:flags=lanczos`);
  const sheet = split && ['lists', 'details'].includes(id);
  const radius = sheet ? 24 * width / (id === 'details' || set === 'appstore-ipad13' ? 640 : set === 'play-phone' ? 360 : 358) : 0;
  if (radius) clipSheet(pixels, width, radius, resolve('whole', themes[id], 'light').cover);
  const capture = { file: 'raw/' + name, sha256: sha256(bytes), size: raw,
    receiptSha256: sha256(readFileSync(join(out, 'raw/.products', name + '.json'))),
    crop: [x, y, w, h], top: split, radius, rgbSha256: sha256(pixels) };
  return { pixels, capture };
}

// Rebuild from the checked source and compare every placed pixel. In
// particular, changing both the export and its file hash cannot hide a
// painted-over button, shifted row or second resample inside the app.
export function checkRegion(out, { set, shot, width, height, file, capture }, lang) {
  const expected = appRegion(out, set, lang, shot, width, height);
  assert.deepEqual(capture, expected.capture, file);
  const buffer = rgb(join(out, file));
  const placed = buffer.subarray(capture.top * width * 3);
  assert(placed.equals(expected.pixels), 'App pixels have changed in ' + file);
}

export async function renderFrame({ tab, file, out, set, lang, id, words, size: [width, height] }) {
  const palette = resolve('whole', themes[id], 'light');
  const proof = {};
  let split = height;
  let text = 0;
  let pixels = Buffer.alloc(0);
  if (id !== 'feature') {
    const region = appRegion(out, set, lang, id, width, height);
    proof.capture = region.capture;
    split = region.capture.top;
    pixels = region.pixels;
  }
  if (split) {
    assert(contrast(palette['on-cover'], palette.cover) >= 4.5, file);
    const { png, ratio, areas } = await tab.evaluate(draw, { art, palette, id, words, width, height, split });
    assert(ratio < .20, 'Too much lettering in ' + file);
    for (const { line, size, box: [x, y, w, h] } of areas) {
      assert(size >= 14 && x >= 0 && y >= 0 && x + w <= width && y + h < split, line + ' in ' + file);
    }
    // A PNG pipe in both directions can stall on macOS with large iPad covers.
    const scratch = join(out, 'work', 'cover.png');
    mkdirSync(join(out, 'work'), { recursive: true });
    writeFileSync(scratch, Buffer.from(png, 'base64'));
    const cover = rgb(scratch);
    if (id === 'feature') {
      // Play may add a video button. Require solid colour for the whole
      // central safe zone, including any art beyond its declared box.
      const centre = Buffer.alloc(160 * 3, Buffer.from(palette.cover.slice(1), 'hex'));
      for (let row = 170; row < 330; row++) {
        const offset = (row * width + 432) * 3;
        assert(cover.subarray(offset, offset + centre.length).equals(centre), 'Keep the centre clear');
      }
    }
    pixels = Buffer.concat([cover, pixels]);
    text = ratio;
  }
  encode(file, width, height, pixels);
  return { text, ...proof };
}
