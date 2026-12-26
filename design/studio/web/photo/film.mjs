// The only moving frames come from the Flutter gesture test. A hold
// repeats a still, leaving all native transitions at their original speed.
import { resolve } from 'node:path';
import process from 'node:process';
import { silentFilm } from '../../entry/captures.mjs';

import { sceneProducts } from '../../products/scenes.mjs';

sceneProducts('photo');
const dir = process.argv[2];
if (!dir) throw Error('Pass SCREENSHOT_DIR from product_photo_test.dart.');
const still = (name, count) => Array(count).fill(name);
const motion = (name, count) => Array.from({ length: count }, (_, i) => name + '-' + i);
const frames = [
  ...still('list', 49), ...motion('open', 10), ...still('view', 29),
  ...motion('zoom', 17), ...still('zoom-16', 18),
  ...motion('label', 19), ...still('label-18', 47),
  ...motion('fit', 10), ...still('fit-9', 26),
  ...motion('down', 19), ...still('back', 26),
];

silentFilm(name => resolve(dir, 'photo-' + name + '.png'), 'market-photo.mp4', frames, 699);
console.log('market-photo.mp4', frames.length, 'frames ·', frames.length / 30, 'seconds');
