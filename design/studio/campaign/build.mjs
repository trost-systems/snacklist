// From the repo root, node design/studio/campaign/build.mjs
import { Buffer } from 'node:buffer';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import process from 'node:process';
import { ink, themes } from '../identity/marks.mjs';
import { paper, signature } from '../lettering/signatures.mjs';

const read = (file, encoding = 'utf8') => readFileSync(new URL(file, import.meta.url), encoding);
const out = new URL('../out/', import.meta.url);
const sprig = process.argv.includes('--sprig');
const folder = sprig ? 'campaign-sprig' : 'campaign-review';
const bundle = new URL(folder + '/', out);
const save = (path, data) => writeFileSync(new URL(path, bundle), data);
const fonts = '../../../site/public/fonts/';
const roles = JSON.parse(read('../controls/roles.json'));
const copy = JSON.parse(read('copy.json'));
const graphics = JSON.parse(execFileSync(process.execPath, [
  '-e',
  `const themes=${JSON.stringify(themes)};\n${read('../pop/art.js')}\n${read('../pop/print-art.js')}`,
]));

// Keep the existing Pickle portrait. Lift its eyes a hair so cooking-scale
// outlines have clear space between the eyes and the corner of the smile.
const face = graphics['characters/pickle-face.svg'].replace(/<svg [^>]+>/, '<g>').replace('</svg>', '</g>')
  .replace('cx="76" cy="56"', 'cx="79" cy="54"').replace('cx="97" cy="56"', 'cx="97" cy="54"');
if (!face.includes('cx="79" cy="54"') || !face.includes('cx="97" cy="54"')) {
  throw Error('Review the updated Pickle portrait.');
}
const art = { a: read('last-drop.svg'), b: read('dinner.svg').replace('<!--PICKLE-->', () => face) };
const samples = { a: themes.Berry, b: themes.Lemon };
const brand = signature(sprig ? 'sprig' : 'market', 'horizontal-small');
const item = graphics['groceries/oil.svg'];
const kit = { art, samples, copy, brand, item };
const notices = ['bricolage-grotesque', 'inter'].map((key) => read(fonts + 'OFL-' + key + '.txt')).join(
  '\n\n',
);
const css = read('review.css')
  .replace('/*BRICO*/', read(fonts + 'bricolage-grotesque-latin-standard-normal.woff2', 'base64'))
  .replace('/*INTER*/', read(fonts + 'inter-latin-wght-normal.woff2', 'base64'))
  .replace(
    '/*TOKENS*/',
    `--ink:${ink};--paper:${paper};--round:${roles.shape.round}px;--small:${roles.shape.tight}px;`,
  );
const html = read('page.html')
  .replace('/*CSS*/', () => css)
  .replace('/*DATA*/', () => JSON.stringify(kit).replaceAll('<', '\\u003c'))
  .replace('/*REVIEW*/', () => read('review.js'))
  .replace('<!--NOTICES-->', () => notices.replaceAll('&', '&amp;').replaceAll('<', '&lt;'));
if (/\/\*\w+\*\//.test(html)) throw Error('Unfilled campaign placeholder.');

mkdirSync(bundle, { recursive: true });
writeFileSync(new URL(folder + '.html', out), html);
save('review.html', html);
save('last-drop.svg', art.a);
save('dinner.svg', art.b);
save('copy.json', read('copy.json'));
save('font-notices.txt', notices);
save(
  'READ-ME.txt',
  [
    'Snacklist campaign drafts',
    '',
    `Open review.html offline. All placements use the working apple and ${
      sprig ? 'Sprig' : 'Market'
    } lettering.`,
    'The shopping row illustrates a saved item. The examples have no shopping or navigation actions.',
    'The PNG bundle pairs each filename with its caption and alt text in captions.md.',
    'The editable lines for both languages are in copy.json.',
    'No part of these concept drafts has been published.',
  ].join('\n') + '\n',
);
console.log('Campaign review built · ' + Buffer.byteLength(html) + ' bytes.');
