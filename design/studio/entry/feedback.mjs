// Rebuild both offline editions from market_feedback_test.dart.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import { flavours, modes } from '../colour/palette.mjs';
import { out } from '../lettering/assets.mjs';
import * as guide from './feedback-scenes.mjs';
import { encodeFrame, silentFilm, source, swatches } from './captures.mjs';

const directory = process.argv[2];
if (!directory) throw Error('Pass SCREENSHOT_DIR from market_feedback_test.dart.');
mkdirSync(out, { recursive: true });
const file = (name, ext = 'png') => resolve(directory, 'feedback-' + name + '.' + ext);
const read = name => JSON.parse(readFileSync(file(name, 'json'), 'utf8'));
const crop = '1074x2097+0+141';
const steps = Object.keys(guide.scenes);

function watch() {
  const wait = (step, frames) => Array(frames).fill('pickle-light-' + step);
  const motion = (name, frames) => Array.from({ length: frames }, (_, i) => 'motion-' + name + '-' + i);
  const sequence = [
    ...wait('list', 33), ...motion('tick', 23), ...wait('ticked', 52),
    ...motion('return', 14), ...wait('list', 38), ...motion('tick', 23),
    ...wait('ticked', 116), ...motion('expire', 10), ...wait('recent', 77),
    ...motion('restore', 12),
    ...wait('restored', 45),
  ];
  const movie = silentFilm(file, 'market-recovery.mp4', sequence, 699);
  const poster = encodeFrame(file('pickle-light-ticked'), 716, 82, crop);
  return `<details><summary>Watch both recoveries · ${(sequence.length / 30).toFixed(1)} seconds</summary>
    <p>Olive oil goes back twice. First watch the Undo button, then the Recently used section. Silent Flutter replay at 30 fps with reading pauses.</p>
    <figure><video controls playsinline muted preload="none" width="716" height="1398" poster="${poster}" src="${movie}" aria-label="Two ways to put olive oil back on the list"></video>
    <a download="market-recovery.mp4">Download the silent MP4</a></figure></details>`;
}

function inspect() {
  const views = [
    ['match-en', 'Suggestions · 358 px', 'Undo sits above the input while the keyboard is open.', '1074x1353+0+141'],
    ['match-de', 'Suggestions · German at 200%', 'The full German Undo action fits below the message.', '1074x1353+0+141'],
    ['ticked-de-3.1', 'German at 310% · 320 px', 'The message wraps above Rückgängig.', '960x1737+0+141'],
    ['failed-de-2.0', 'Sync paused · German at 200%', 'The explanation uses the full width beside the icon.', '960x1737+0+141'],
    ['shared-1-2-2.0', 'Same name · Private', 'Only you distinguishes a private Groceries list on a 320 px screen at 200%.', '960x1737+0+141'],
    ['shared-2-1-2.0-offline', 'Same name · Shared, offline', '2 people distinguishes the other Groceries list even beside the offline button.', '960x1737+0+141'],
    ['partner', 'Restored by another shopper', 'Undo is gone and the oil now says Mild.'],
    ['pickle-light-retry', 'While waiting for the server', 'Trying again. The local change stays in place.'],
    ['partner-offline', 'A shared update just before going offline', 'The item count from Lea sits between the offline message and the store.', '960x1737+0+141'],
    ['failed-de-3.1', 'Sync paused · German at 310%', 'The shorter wording leaves the first item within reach.', '960x1737+0+141'],
  ];
  return `<details><summary>Typing, large text and shared updates</summary>
    <p>The Suggestions views end where the software keyboard starts. The larger text examples use the phone’s text scaling. The two lists named Groceries show the independent sharing pilot.</p>
    <div class="extra">${views.map(([name, label, alt, area]) =>
      `<figure><figcaption>${label}</figcaption><img loading="lazy" src="${encodeFrame(file(name), 716, 81, area ?? crop)}" alt="${alt}"></figure>`
    ).join('')}</div></details>`;
}

// Optional, matching captures of the same demo family in a phone browser.
// Keep the full viewport, including the tab bar. Never include sign-in.
function phones() {
  const views = [
    ['pixel-before', 'Pixel 7 · Before', 'Nine groceries fit above the input under the two-line banner.'],
    ['pixel-after', 'Pixel 7 · Market', 'Open in app uses one line. Ice cream is now in view.'],
    ['iphone-before', 'iPhone 15 · Before', 'The large banner and the original yellow tabs in dark mode.'],
    ['iphone-after', 'iPhone 15 · Market', 'The short banner and the tabs use Pickle. Rice is in view.'],
    ['pixel-undo', 'Pixel 7 · Just checked off', 'The prompt to undo checking off bananas.'],
    ['iphone-later', 'iPhone 15 · After Undo expires', 'Bread under Recently used with the current groceries folded.'],
  ];
  if (!views.some(([key]) => existsSync(file(key)))) return '';
  return `<details data-phones><summary>Compare the mobile web layouts</summary>
    <p>The same 15 groceries on two emulated phones. The new banner keeps Open in app and Close on separate buttons. The last pair shows the two ways to bring a grocery back.</p>
    <div class="extra">${views.map(([name, label, alt]) =>
      `<figure><figcaption>${label}</figcaption><img loading="lazy" src="${encodeFrame(file(name), 716, 81, '100%x100%+0+0')}" alt="${alt}"></figure>`
    ).join('')}</div></details>`;
}

// Share only byte-identical bands. Cuts sit between rows and outside the
// notice. The full edition keeps the complete 2× Flutter frame.
function build(compact) {
  const parts = [];
  const ids = new Map();
  const frames = {};
  const targets = {};
  for (const flavour of flavours) {
    for (const mode of modes) {
      const key = flavour.toLowerCase() + '-' + mode;
      targets[key] = { ...read(key), ...read(key + '-sync'), retry: read(key + '-retry') };
      const group = frames[key] = {};
      for (const step of steps) {
        // The open connection notice occupies 72 px above the store.
        // Align the crops with the same groceries in both layouts.
        const open = ['offline', 'queued', 'failing'].includes(step);
        const bands = !compact ? [699] : open
          ? [68, 140, 512, 554, 624, 699]
          : [68, 440, 554, 624, 699];
        group[step] = bands.map((end, i) => {
          const y = bands[i - 1] ?? 0;
          const height = end - y;
          const area = '1074x' + height * 3 + '+0+' + ((47 + y) * 3);
          const data = encodeFrame(file(key + '-' + step), compact ? 358 : 716, compact ? 47 : 81, area);
          if (!ids.has(data)) {
            ids.set(data, parts.length);
            parts.push(data);
          }
          return [height, ids.get(data)];
        });
      }
    }
  }
  const html = source('field.html')
    .replace('<!--TITLE-->', 'Still need olive oil?')
    .replace('<!--INSTRUCTION-->', 'Guided taps on Flutter frames. You control the pauses. Connection problems are simulated.')
    .replace('/*STYLE*/', () => [source('field.css'), source('editor.css'), source('feedback.css')].join('\n'))
    .replace('<!--SWATCHES-->', () => swatches)
    .replace('<!--EXTRAS-->', () => compact ? '' : watch() + phones() + inspect())
    .replace('/*FRAMES*/', () => 'const review = ' + JSON.stringify({ guide, frames, parts, targets }) + ';')
    .replace('/*SCRIPT*/', () => source('guided.js'));
  const name = compact ? 'market-recovery-inline.html' : 'market-recovery.html';
  console.log(name, '·', parts.length, 'images ·', html.length, 'characters');
  if (compact && html.length > 510000) throw Error('Inline review exceeds the host limit.');
  writeFileSync(new URL(name, out), html);
}

build(false);
build(true);
