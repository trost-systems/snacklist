// Build an offline tour from the app's first_trip_review_test captures.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import { encodeFrame, silentFilm } from './captures.mjs';
import { writeGuide } from './guided-page.mjs';
import * as guide from './trip-scenes.mjs';

const directory = process.argv[2];
if (!directory) throw Error('Pass the SCREENSHOT_DIR used for the Flutter review.');
const frame = name => resolve(directory, 'trip-' + name + '.png');
const still = step => frame('pickle-light-' + step);
const read = key => JSON.parse(readFileSync(resolve(directory, 'trip-' + key + '.json'), 'utf8'));

function extras() {
  const shot = (name, count) => Array(count).fill(name);
  const action = name => Array.from({ length: 21 }, (_, i) => 'motion-' + name + '-' + i);
  const frames = [
    ...shot('list', 86), ...action('open'), ...shot('menu', 90),
    ...action('meal'), ...shot('pasta', 62), ...action('spaghetti'), ...shot('salt', 24),
    ...action('salt'), ...shot('tomatoes', 45), ...action('preview'), ...shot('one', 104),
    ...action('confirm'), ...shot('result', 124), ...action('free'), ...shot('kept', 74),
  ];
  const name = 'market-trip.mp4';
  const movie = silentFilm(key => key.startsWith('motion-')
    ? resolve(directory, 'first-' + key + '.png') : still(key), name, frames, 699);
  const poster = encodeFrame(still('menu'), 716, 82, '1074x2097+0+141');
  return `<details><summary>Watch the free route · ${(frames.length / 30).toFixed(1)} seconds</summary>
    <p>Real Flutter frames with reading pauses. The shopper keeps the ingredients without opening plans.</p>
    <figure><video controls playsinline muted preload="none" width="716" height="1398" poster="${poster}"
      src="${movie}" aria-label="Tomato pasta, olive oil and one missing ingredient"></video>
    <a download="${name}">Download the silent MP4</a></figure></details>`;
}

// Share only identical rendered sections between variants of the same view.
function bandsFor(step) {
  if (['pasta', 'salt', 'tomatoes', 'covered', 'toast', 'kitchen'].includes(step)) {
    return [213, 276, 333, 390, 454, 579, 699];
  }
  if (['list', 'oil', 'paste', 'pasteOnly', 'kept', 'toastList'].includes(step)) {
    return [70, 180, 445, 592, 699];
  }
  if (['plans', 'life'].includes(step)) return [340, 699];
  if (['speaker', 'phone'].includes(step)) return [210, 569, 699];
  if (['menu', 'preview', 'one'].includes(step)) return [62, 578, 699];
  return [699];
}

for (const compact of [true, false]) {
  if (compact && process.argv.includes('--full')) continue;
  if (!compact && process.argv.includes('--compact')) continue;
  writeGuide({
    id: 'trip', title: 'What’s missing for dinner?', compact, file: frame, guide,
    instruction: 'Tap the guided choices. All prices are examples. No signup or purchase.',
    measurements: key => Object.assign({}, ...['', '-pasta', '-plans', '-toast', '-voice', '-invite'].map(suffix => read(key + suffix))),
    bandsFor, quality: 38, extras,
    style: `main{padding:10px clamp(8px,3.8vw,16px) 20px}
      .steps button{padding-inline:1px}
      @media(max-width:654px){
        .walk{gap:9px}.choices{order:6}.steps{order:0}.viewer{order:1}
        .screen{max-width:332px;max-width:clamp(252px,calc(51svh - 94px),358px)}
        #next{order:2}#second{order:3}#state{order:4;margin-block:6px}.meta{order:5}
      }`,
  });
}
