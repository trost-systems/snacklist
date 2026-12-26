// A portable offline file. Download links are generated from the same
// sources as the handoff so moving the HTML never breaks a download.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { buildPalettes, flavours, stylesheet } from '../colour/palette.mjs';
import { themes } from '../identity/marks.mjs';
import { out, page } from '../lettering/assets.mjs';
import { libraryArt } from './product-art.mjs';
import { scale } from '../type/scale.mjs';

const read = (file) => readFileSync(new URL(file, import.meta.url), 'utf8');
const load = (file) => readFileSync(new URL(file, out), 'utf8');
const tokens = JSON.parse(load('foundations/market.tokens.json'));
const css = load('foundations/market.css').replace(
  './fonts/bricolage-grotesque-latin-standard-normal.woff2',
  'data:font/woff2;base64,/*BRICO*/',
)
  .replace('./fonts/inter-latin-wght-normal.woff2', 'data:font/woff2;base64,/*INTER*/');
const art = libraryArt();
for (const [file, source] of Object.entries(art)) {
  const dest = new URL('artwork/' + file, out);
  mkdirSync(new URL('.', dest), { recursive: true });
  writeFileSync(dest, source + '\n');
}
art['scenes/last-drop.svg'] = load('campaign-review/last-drop.svg');
art['scenes/dinner.svg'] = load('campaign-review/dinner.svg');
const names = ['market', 'sprig'];
const studies = [
  ['horizontal', 'Header', '160 px wide and up. Use this beside a site navigation or on a large end card.'],
  [
    'horizontal-small',
    'Small header',
    '116–159 px wide. The letters have more space, and the apple uses fewer details.',
  ],
  ['stacked', 'Closing shot', 'Use the centred version at 160 px or wider. Keep the apple over the name.'],
  ['word', 'Lettering', '160 px and up. Use it alone when the apple is already nearby.'],
  ['word-small', 'Small lettering', '96–159 px. At smaller sizes switch to the apple.'],
  ['apple', 'Apple', 'Use the apple on its own from 25 px, with enough contrast around the rim.'],
  ['apple-small', 'Tiny apple', '16–24 px. The larger gaps keep the check legible.'],
  ['avatar', 'Profile picture', 'Keep the square background. Let the platform apply its circular crop.'],
  [
    'maskable',
    'Masked icon',
    'All essential artwork fits in the central 80% circle. The kit also includes 192 and 512 px PNGs.',
  ],
  ['tab', 'Browser tab', 'Use the small apple on cream for tab icons. Check at 16 px.'],
];
const finishes = { full: 'Full colour', ink: 'Ink', reverse: 'Light on dark' };
const symbols = ['apple', 'apple-small', 'avatar', 'maskable', 'tab'];
const logos = {};
for (const [placement] of studies) {
  const symbol = symbols.includes(placement);
  const fixed = symbol && placement !== 'apple';
  const options = fixed
    ? ['full']
    : placement.startsWith('word')
    ? ['ink', 'reverse']
    : Object.keys(finishes);
  for (const name of symbol ? ['symbol'] : names) {
    for (const style of options) {
      const id = placement + (fixed ? '' : '-' + style);
      logos[name + '/' + id + '.svg'] = load('lettering/' + name + '/' + id + '.svg');
    }
  }
}
const brand = Object.fromEntries(
  Object.entries(tokens.brand).filter(([role]) => role !== '$type').map((
    [key, value],
  ) => [key, value.$value.hex]),
);
const descriptions = Object.fromEntries(
  Object.entries(tokens.color.whole.pickle.light).filter(([role]) => !role.startsWith('$')).map((
    [role, token],
  ) => [role, token.$description]),
);
const { entries } = buildPalettes();
const sets = entries.map((set) => ({ ...set, css: stylesheet([set]) }));
const accents = Object.fromEntries(flavours.map((name) => [name.toLowerCase(), themes[name].cover]));
const choices = {
  studies,
  logos,
  sets,
  accents,
  art,
  finishes,
  symbols,
  flavours,
  brand,
  descriptions,
  scale,
};
for (const selected of [true, false]) {
  const file = selected ? 'sprig.html' : 'market-library.html';
  const inventory = selected
    ? {
      ...choices,
      selected,
      logos: Object.fromEntries(Object.entries(logos).filter(([id]) => !id.startsWith('market/'))),
      sets: sets.filter((set) => set.approach === 'whole'),
    }
    : choices;
  const js = 'const library=' + JSON.stringify(inventory).replaceAll('<', '\\u003c') + ';\n' +
    read('library.js');
  const html = page(read('library.html'), css + '\n' + read('library.css'), js);
  writeFileSync(new URL(file, out), html);
  console.log(file, Object.keys(inventory.logos).length, 'marks,', Object.keys(art).length, 'drawings and', inventory.sets.length, 'themes.');
}
