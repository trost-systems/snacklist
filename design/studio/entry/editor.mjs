// Run with the Flutter SCREENSHOT_DIR. Neither review makes network requests.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import { flavours, modes } from '../colour/palette.mjs';
import { out } from '../lettering/assets.mjs';
import { encodeFrame, silentFilm, source, swatches } from './captures.mjs';

const directory = process.argv[2];
if (!directory) throw Error('Pass SCREENSHOT_DIR from market_editor_test.dart.');
mkdirSync(out, { recursive: true });
const file = (name, ext = 'png') => resolve(directory, 'editor-' + name + '.' + ext);
const scenes = {
  list: '0-list', open: '1-open', five: '1-five', six: '2-six',
  note: '4-review', saved: '5-saved',
};

function replay() {
  const wait = (step, frames) => Array(frames).fill('pickle-light-' + scenes[step]);
  const frames = (prefix, length) => Array.from({ length }, (_, i) => prefix + '-' + i);
  const names = [
    ...wait('list', 34), ...frames('motion-open', 11), ...wait('open', 37),
    ...wait('five', 13), ...wait('six', 24), ...frames('typing', 9).flatMap(name => Array(3).fill(name)),
    ...wait('note', 30), ...frames('press', 8), ...frames('motion-done', 11), ...wait('saved', 60),
  ];
  const filename = 'market-editor.mp4';
  const video = silentFilm(file, filename, names, 699);
  const poster = encodeFrame(file('pickle-light-4-review'), 716, 82, '1074x2097+0+141');
  return `<details><summary>Watch one edit · ${(names.length / 30).toFixed(1)} seconds</summary>
    <p>Recorded in Flutter at 30 fps. The sheet and button move at app speed. The reading pauses are longer. This replay uses a hardware keyboard.</p>
    <figure><video controls playsinline muted preload="none" width="358" height="699"
      aria-label="Change the quantity, enter Two ripe and tap Done" poster="${poster}" src="${video}"></video>
      <a href="${video}" download="${filename}">Save silent MP4</a></figure></details>`;
}

function inspect() {
  const views = [
    ['pickle-light-3-details','Keyboard open', 'Done and Cancel above the keyboard, with Two ripe in Details.', '1074x1359+0+141'],
    ['new-store','Create a store', 'The store name has separate confirm and cancel buttons.', '1074x1359+0+141'],
    ['shared','Shared list · German', 'The current store, two shopping lists and a second shopper’s claim.'],
    ['claimed','Move and claim · German', 'The draft selects Hofladen and Camping. Lea brings two and the current shopper brings two.'],
    ['empty-name','Name required', 'An empty name disables Done. Cancel remains available.'],
    ['keyboard','Keyboard focus', 'A visible outline identifies the focused Done button.'],
    ['large-320-1.0','Short phone · 320 px', 'A German item with a 500 g quantity at normal text size.', '960x1461+0+141'],
    ['large-320-2.0','Large text · 200%', 'The German quantity control wraps and the buttons stack at 320 pixels.', '960x1677+0+141'],
  ];
  const examples = views.map(([name, title, alt, crop]) => {
    const src = encodeFrame(file(name), 716, 78, crop ?? '1074x2097+0+141');
    return `<figure><figcaption>${title}</figcaption><img loading="lazy" src="${src}" alt="${alt}"></figure>`;
  });
  return `<details><summary>Sharing, keyboard and accessibility</summary>
    <p>These are additional Flutter test views. The two shorter crops end where the software keyboard starts.</p>
    <div class="extra">${examples.join('')}</div></details>`;
}

// The short edition has a 512 kB host limit. Encode horizontal strips and
// reuse byte-identical ones. Every pixel comes from the corresponding frame.
// The full edition keeps each 2× capture intact.
function build(compact) {
  const parts = [];
  const ids = new Map();
  const frames = {};
  const targets = {};
  for (const flavour of flavours) {
    for (const mode of modes) {
      const id = flavour.toLowerCase() + '-' + mode;
      targets[id] = JSON.parse(readFileSync(file(id, 'json'), 'utf8'));
      const group = frames[id] = {};
      for (const [step, suffix] of Object.entries(scenes)) {
        const name = file(id + '-' + suffix);
        const bands = !compact ? [699]
          : step === 'saved' || step === 'list' ? [268, 342, 699]
          : [258, 318, 418, 482, 699];
        group[step] = bands.map((end, i) => {
          const y = bands[i - 1] ?? 0;
          const height = end - y;
          const crop = '1074x' + height * 3 + '+0+' + ((47 + y) * 3);
          const data = encodeFrame(name, compact ? 537 : 716, compact ? 63 : 79, crop);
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
    .replace('<!--TITLE-->', 'Six bananas, two ripe')
    .replace('<!--INSTRUCTION-->', 'Guided taps on real app frames. Details fills in “Two ripe” for this example.')
    .replace('/*STYLE*/', () => source('field.css') + '\n' + source('editor.css'))
    .replace('<!--SWATCHES-->', () => swatches)
    .replace('<!--EXTRAS-->', () => compact ? '' : replay() + inspect())
    .replace('/*FRAMES*/', () => 'const review = ' + JSON.stringify({ frames, parts, targets }) + ';')
    .replace('/*SCRIPT*/', () => source('editor.js'));
  const name = compact ? 'market-editor-inline.html' : 'market-editor.html';
  console.log(name, '·', parts.length, 'images ·', html.length, 'characters');
  if (compact && html.length > 510000) throw Error('Inline review exceeds the host limit.');
  writeFileSync(new URL(name, out), html);
}

build(true);
build(false);
