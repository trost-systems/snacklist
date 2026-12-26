// Build the static campaign for Sprig first. The moving props use its original paths.
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ink, themes } from '../../identity/marks.mjs';
import { orchard } from '../../lettering/orchard.mjs';
import { out, page, printArt } from '../../lettering/assets.mjs';
import { paper } from '../../lettering/signatures.mjs';
import { checkKitchen } from './products.mjs';

const read = (file, base = import.meta.url) => readFileSync(new URL(file, base), 'utf8');
const frames = (name) =>
  read('campaign-sprig/' + name + '.svg', out)
    .replace('<svg ', '<g ').replace('</svg>', '</g>').replace(/ viewBox="[^"]+"/, '');
const graphics = printArt();
const glyphs = JSON.parse(read('../../pop/material.json'));
const copy = JSON.parse(read('../copy.json'));
const script = {
  en: {
    hook: ['Last', 'drop?'],
    add: 'Add it now.',
    dinner: 'Back to dinner.',
    olives: 'Olives',
    list: 'Our shopping list',
  },
  de: {
    hook: ['Öl', 'alle?'],
    add: 'Auf die Liste.',
    dinner: 'Weiterkochen.',
    olives: 'Oliven',
    list: 'Unsere Einkaufsliste',
  },
};
for (const lang of Object.keys(script)) {
  const strings = JSON.parse(read('../../../../app/l10n/app_' + lang + '.arb'));
  Object.assign(script[lang], {
    header: strings.suggestionsTitle,
    typed: strings.suggestionTyped,
    history: strings.suggestionHistory,
    catalog: strings.suggestionCatalog,
    product: copy[lang].shared.product,
    saved: copy[lang].shared.added,
  });
}
const { Pickle, Berry, Lemon } = themes;
const colors = {
  yellow: orchard.marks.apple.motion.yellow,
  pickle: Pickle.cover,
  berry: Berry.cover,
  lemon: Lemon.cover,
  ...Pickle.light,
  ink,
  paper,
  sheet: Pickle.light.paper,
  label: Pickle.light.ink,
};
const variables = ':root{' + Object.entries(colors).map(([k, v]) => '--' + k + ':' + v).join(';') + '}';
const art = {
  bottle: frames('last-drop'),
  dinner: frames('dinner'),
  oil: graphics['groceries/oil.svg'],
  runner: graphics['characters/pickle.svg'],
  down: glyphs.expand_more,
  clear: glyphs.close,
  jar: graphics['groceries/olives.svg'],
};
checkKitchen({ art, script });
// The cover identifies the app and the saved item even when playback is off.
const posters = {};
for (const size of ['feed', 'vertical']) {
  for (const lang of ['en', 'de']) {
    const file = (size === 'feed' ? 'feed' : 'paid') + '-a-' + lang + '.png';
    const src = fileURLToPath(new URL('campaign-sprig/' + file, out));
    const still = execFileSync('magick', [
      src,
      '-resize',
      '684x',
      '-define',
      'heic:speed=7',
      '-define',
      'heic:chroma=444',
      '-quality',
      '56',
      'avif:-',
    ]);
    posters[size + lang] = 'data:image/avif;base64,' + still.toString('base64');
  }
}
const context = 'const draft=' +
  JSON.stringify({ art, script, orchard, posters }).replaceAll('<', '\\u003c') + ';';
const html = page(
  read('page.html'),
  variables + '\n' + read('page.css'),
  [
    read('../../identity/apple.js'),
    read('../../identity/lift.js'),
    context,
    read('still.js'),
    read('motion.js'),
    read('controls.js'),
  ].join('\n'),
);
if (html.length > 512000 || html.includes('>undefined<')) throw Error('Check film inputs');
writeFileSync(new URL('last-drop.html', out), html);
console.log('Last drop review · ' + html.length + ' characters.');
