// Shared by the product reference and the landing page studies.
// Keep the type, colour and shape source identical to the Flutter catalogue.
import { Buffer } from 'node:buffer';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { buildPalettes, stylesheet } from '../colour/palette.mjs';
import { out, page } from '../lettering/assets.mjs';
import { libraryArt } from '../review/product-art.mjs';

export const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
export const uri = (source, mime = 'image/svg+xml') =>
  'data:' + mime + ';base64,' + Buffer.from(source).toString('base64');

export function symbols(keys) {
  const icons = {
    ...JSON.parse(read('../lists/material.json')),
    ...JSON.parse(read('../pop/material.json')),
  };
  return Object.fromEntries(keys.map(key => {
    const path = icons[key];
    if (!path) throw Error('Missing Material icon ' + key);
    return [key, `<svg class="market-icon" aria-hidden="true" viewBox="0 0 512 512"><path transform="translate(0 512) scale(1 -1)" fill="currentColor" d="${path}"/></svg>`];
  }));
}

export function images(keys) {
  const drawings = libraryArt();
  return Object.fromEntries(keys.map(name => {
    const character = /^(pickle|berry|lemon|tomato)(-face)?$/.test(name);
    const key = name === 'tomatoes' ? 'tomato' : name;
    const source = drawings[(character ? 'characters/' : 'groceries/') + key + '.svg'];
    if (!source) throw Error('Missing drawing ' + name);
    return [name, uri(source)];
  }));
}

export function wholeCss() {
  const { entries } = buildPalettes();
  const generated = readFileSync(new URL('foundations/market.css', out), 'utf8');
  const all = stylesheet(entries);
  if (!generated.endsWith(all)) throw Error('Rebuild design/studio/type/build.mjs before exporting.');
  return generated.slice(0, -all.length) + stylesheet(entries.filter(e => e.approach === 'whole'));
}

export function marketCss() {
  return wholeCss()
    .replace('./fonts/bricolage-grotesque-latin-standard-normal.woff2', 'data:font/woff2;base64,/*BRICO*/')
    .replace('./fonts/inter-latin-wght-normal.woff2', 'data:font/woff2;base64,/*INTER*/') +
    '\n' + read('controls.css');
}

// JSON inside a classic script must never be able to end that script.
export const embedded = value => JSON.stringify(value).replaceAll('<', '\\u003c');

export function exportStudy({ name, html, css, script }) {
  const doc = page(html, marketCss() + '\n' + css, script);
  if (/\/\*(?:STYLE|REVIEW|INTER|BRICO)\*\/|(?:href|src)="https?:/i.test(doc)) {
    throw Error('Unexpected resource in ' + name);
  }
  mkdirSync(out, { recursive: true });
  writeFileSync(new URL(name, out), doc);
  console.log(name, Buffer.byteLength(doc), 'bytes');
}
