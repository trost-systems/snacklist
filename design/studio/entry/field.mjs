// Package real Flutter frames. The small edition keeps only the four steps
// above the keyboard. Both files work locally without a service or account.
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve as absolute } from 'node:path';
import process from 'node:process';
import { flavours, modes } from '../colour/palette.mjs';
import { out } from '../lettering/assets.mjs';
import { encodeFrame, silentFilm, source, swatches } from './captures.mjs';

const directory = process.argv[2];
if (!directory) throw Error('Pass the SCREENSHOT_DIR from the Market Flutter tests.');
const read = (file) => absolute(directory, file + '.png');
const readFrame = (name, ...args) => encodeFrame(read(name), ...args);

const screens = {
  list: '1-list', type: '2-type', add: '3-added', adjust: '3-quantity',
  match: '4-saved', shop: '4-list', tick: '5-undo', back: '6-restored',
};
const quick = ['type', 'add', 'adjust', 'match'];
// Preserve the 30 Hz test clock. Hold only the settled frames, so an
// observer can read before a tap and see how long the transition takes.
function motion(group) {
  const still = (name, count) => Array(count).fill('flow-pickle-light-' + screens[name]);
  const action = (name) => Array.from({ length: name === 'tick' ? 37 : 17 },
    (_, i) => 'motion-pickle-light-' + name + '-' + String(i).padStart(2, '0'));
  const clips = [
    ['add', 'type', 'Tap Olive oil', [
      ...still('type', 30), ...action('add'), ...still('add', 46),
    ]],
    ['undo', 'shop', 'Tick off, then Undo', [
      ...still('shop', 30), ...action('tick'), ...still('tick', 30),
      ...action('undo'), ...still('back', 42),
    ]],
  ];
  return clips.map(([id, poster, title, names]) => {
    const height = id === 'add' ? 453 : 699;
    const file = 'market-flutter-' + id + '.mp4';
    const data = silentFilm(read, file, names, height);
    return `<figure><figcaption id="caption-${id}">${title}</figcaption>
      <video playsinline controls muted loop preload="none" width="358" height="${height}"
        aria-labelledby="caption-${id}" poster="${group[poster]}" src="${data}"></video>
      <a href="${data}" download="${file}">Save ${(names.length / 30).toFixed(1)} s MP4</a></figure>`;
  }).join('');
}
mkdirSync(out, { recursive: true });

for (const compact of [true, false]) {
  const steps = compact ? quick : Object.keys(screens);
  const frames = {};
  const checks = [];
  for (const flavour of flavours) {
    for (const mode of modes) {
      const prefix = flavour.toLowerCase() + '-' + mode;
      const group = frames[prefix] = {};
      for (const step of steps) {
        const height = quick.includes(step) ? 1359 : 2097;
        group[step] = readFrame('flow-' + prefix + '-' + screens[step],
          compact ? 430 : 716, compact ? 61 : 78, '1074x' + height + '+0+141');
      }
    }
  }
  if (!compact) {
    for (const [file, alt, label, crop] of [
      ['settings-light','Berry selected in Settings, light mode','Personal choice · English','1074x1647+0+0'],
      ['settings-dark','Berry selected in Einstellungen, dark mode','Personal choice · German','1074x1647+0+0'],
      ['empty-light','Full Sprig lockup on Pickle paper','Empty list · Light'],
      ['empty-dark','Reversed Sprig lockup on dark green','Empty list · Dark'],
      ['flow-lemon-light-0-first','Lemon checklist above the first shop','First steps · Lemon'],
      ['flow-tomato-dark-0-first','Tomato checklist above the first shop','First steps · Tomato'],
      ['partner-358','The sign says 1 new from Mia Brandt above the new olive oil row','New from Mia · 358 px','1074x900+0+141'],
      ['partner-320','At double text size the sign shows 1 neu and an Edit icon. The store is visible.','New item · 320 px at 200%','960x804+0+141'],
      ['market-match-320','Saved item at twice the normal text size','320 px · Saved match','960x1161+0+60'],
      ['market-large-adjust','Large German labels and quantity stepper','320 px · Adjustments','960x1161+0+60'],
    ]) {
      const data = readFrame(file, 716, 76, crop ?? '1074x2097+0+141');
      checks.push(`<figure><figcaption>${label}</figcaption><img loading="lazy" src="${data}" alt="${alt}"></figure>`);
    }
  }
  const html = source('field.html')
    .replace('<!--TITLE-->', 'Last drop in Flutter')
    .replace('<!--INSTRUCTION-->', 'Try the indicated action or jump to a step.')
    .replace('/*STYLE*/', () => source('field.css'))
    .replace('<!--SWATCHES-->', () => swatches)
    .replace('<!--EXTRAS-->', () => compact ? '' : `
      <details><summary>Watch the taps in motion · Pickle</summary>
        <p>These silent replays use Flutter’s timing. The pauses before and after each action give you time to read.</p>
        <div class="extra">${motion(frames['pickle-light'])}</div>
      </details>
      <details><summary>Settings, first use, shared items and large text</summary><div class="extra">${checks.join('')}</div></details>`)
    .replace('/*FRAMES*/', () => 'const captures = ' + JSON.stringify(frames) + ';')
    .replace('/*SCRIPT*/', () => source('field.js'));
  const name = compact ? 'market-flutter-inline.html' : 'market-flutter.html';
  if (compact && html.length > 510000) throw Error('Inline review exceeds the host limit.');
  writeFileSync(new URL(name, out), html);
  console.log(name, steps.length * flavours.length * modes.length, 'Flutter frames,', checks.length, 'additional views,', html.length, 'characters');
}
