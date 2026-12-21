// Build an offline design study. No app, store or analytics dependencies.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Buffer } from 'node:buffer';
import { dinner, groceries } from './art.mjs';
import { printArt } from '../../lettering/assets.mjs';
import { flavours, modes, resolve } from '../../colour/palette.mjs';

const file = (path) => new URL(path, import.meta.url);
const read = (path) => readFileSync(file(path), 'utf8');
const data = (path, type) => 'data:' + type + ';base64,' + readFileSync(file(path)).toString('base64');
const fonts = '../../../../site/public/fonts/';
const artFiles = printArt();
const images = { 'sprig-full': data('../../../../app/assets/market/sprig-full.png', 'image/png') };
for (const [path, svg] of Object.entries(artFiles)) {
  if (path.includes('-face')) continue;
  const name = path === 'groceries/tomato.svg' ? 'tomatoes' : path.split('/')[1].split('.')[0];
  images[name] = 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
}
for (const [key, svg] of Object.entries({ ...groceries, dinner: dinner(artFiles) })) {
  images[key] = 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
}

const palettes = flavours.flatMap((flavour) =>
  modes.map((mode) => {
    const values = resolve('whole', flavour, mode);
    return '[data-flavour="' + flavour + '"][data-mode="' + mode + '"]{' +
      Object.entries(values).map(([key, color]) => '--' + key + ':' + color).join(';') + '}';
  })
).join('\n');
const css = read('journey.css')
  .replace('@@display@@', data(fonts + 'bricolage-grotesque-latin-standard-normal.woff2', 'font/woff2'))
  .replace('@@sans@@', data(fonts + 'inter-latin-wght-normal.woff2', 'font/woff2'));
const art = read('../../campaign/last-drop.svg');
const labels = JSON.stringify(images);
const licenses = ['inter', 'bricolage-grotesque'].map((family) => read(fonts + 'OFL-' + family + '.txt')).join(
  '\n',
);
const html = read('page.html')
  .replace('/*STYLES*/', () => palettes + '\n' + css)
  .replace('<!--LAST-DROP-->', () => art)
  .replace('/*SCRIPT*/', () => 'const assets = ' + labels + ';\n' + read('journey.js'))
  .replace('<!--FONT-LICENSES-->', () => licenses.replaceAll('&', '&amp;').replaceAll('<', '&lt;'));
if (/@@|\bhttps?:\/\/[^\s]+\.(?:png|webp|woff2)\b/.test(html)) throw Error('Unresolved local asset');
mkdirSync(file('../../out/'), { recursive: true });
writeFileSync(file('../../out/market-journey.html'), html);
console.log('market-journey.html · ' + Buffer.byteLength(html) + ' bytes');
