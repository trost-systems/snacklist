// Four self-contained comparisons. Each embedded document gets one copy of
// the same local fonts on demand. No fetch, account or tracking is involved.
import { Buffer } from 'node:buffer';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { flavours } from '../colour/palette.mjs';
import { themes } from '../identity/marks.mjs';
import { out, page, printArt } from '../lettering/assets.mjs';
import { lettering, signature } from '../lettering/signatures.mjs';
import { tripControls } from './controls.mjs';

const read = (file) => readFileSync(new URL(file, import.meta.url), 'utf8');
const readOutput = (file) => readFileSync(new URL(file, out), 'utf8');
const names = ['bricolage-grotesque-latin-standard-normal', 'inter-latin-wght-normal'];
const fonts = names.map((name) =>
  readFileSync(new URL('foundations/fonts/' + name + '.woff2', out), 'base64')
);
const ref = ['@@TITLE@@', '@@BODY@@'];
function child(name) {
  let source = readOutput(name + '.html');
  for (const [i, font] of fonts.entries()) {
    if (!source.includes(font)) throw Error(name + ' needs the shared fonts.');
    source = source.replaceAll(font, ref[i]);
  }
  return source.replace('</body>', () => '<script>' + read('bridge.js') + '</script></body>');
}
const allArt = printArt();
const covers = Object.fromEntries(flavours.map((name) => [name, themes[name].cover]));
const graphics = {};
for (const name of [...flavours.map((f) => f.toLowerCase()), 'banana', 'milk']) {
  const art = allArt['characters/' + name + '.svg'] ?? allArt['groceries/' + name + '.svg'];
  if (!art) throw Error('Missing art for ' + name);
  graphics[name] = art;
}
function image(file) {
  const source = fileURLToPath(new URL(file, out));
  const result = execFileSync('magick', [
    source,
    '-resize',
    '470x',
    '-define',
    'heic:speed=7',
    '-define',
    'heic:chroma=444',
    '-quality',
    '56',
    'avif:-',
  ]);
  return 'data:image/avif;base64,' + result.toString('base64');
}
const sources = {
  lettering: child('lettering'),
  colour: child('colour'),
  campaign: child('campaign-review'),
  sizes: ['1.0', '2.0', '3.1'].map((id) => image('type-frames/pickle-light-de-' + id + '.png')),
  native: ['focus', 'pickle-light-colour-de-2'].map((id) => image('selection-frames/' + id + '.png')),
  single: read('kit.css'),
  comparison: read('embedded.css'),
  added: Object.fromEntries(
    Object.entries(JSON.parse(read('../campaign/copy.json'))).map(([key, v]) => [key, v.shared.added]),
  ),
  logos: Object.keys(lettering).map((key) => signature(key, 'horizontal-small')),
  words: Object.values(lettering).map((draw) => draw(3)),
  covers,
  art: graphics,
};
const payload = gzipSync(JSON.stringify(sources), { level: 9 }).toString('base64');
const css = readOutput('foundations/market.css');
const system = css.replace('./fonts/' + names[0] + '.woff2', 'data:font/woff2;base64,/*BRICO*/')
  .replace('./fonts/' + names[1] + '.woff2', 'data:font/woff2;base64,/*INTER*/');
const style = read('review.css').replace('/*SYSTEM*/', () => system)
  .replace('/*PICKLE*/', themes.Pickle.cover) + '\n' + read('controls.css');
const js = read('review.js').replace('/*TRIP*/', () => tripControls.toString());
const html = page(read('index.html'), style, js).replace('/*DATA*/', payload);
if (/\/\*[A-Z]+\*\//.test(html) || /undefinedpx/.test(html)) {
  throw Error('Review has an unfilled placeholder.');
}
if (html.length > 512000) throw Error('Review exceeds the inline budget at ' + html.length + ' characters.');
writeFileSync(new URL('market-review.html', out), html);
console.log(
  `Offline review built · ${
    Buffer.byteLength(html)
  } bytes · ${payload.length} characters of compressed samples.`,
);
