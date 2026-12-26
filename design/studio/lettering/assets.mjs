// Static examples use the same locally bundled fonts and illustrations as the Market studies.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import process from 'node:process';
import { read, themes } from '../identity/marks.mjs';

export const out = new URL('../out/', import.meta.url);
export const file = (name) => readFileSync(new URL(name, import.meta.url), 'utf8');
const fontDir = new URL('../../../site/public/fonts/', import.meta.url);
const font = (name) => readFileSync(new URL(name + '.woff2', fontDir), 'base64');
export const notices = ['inter', 'bricolage-grotesque'].map((name) =>
  readFileSync(new URL('OFL-' + name + '.txt', fontDir), 'utf8')
).join('\n\n');

export function page(source, styles, script) {
  const css = styles.replace('/*INTER*/', font('inter-latin-wght-normal'))
    .replace('/*BRICO*/', font('bricolage-grotesque-latin-standard-normal'));
  return source.replace('/*STYLE*/', () => css)
    .replace('/*REVIEW*/', () => script)
    .replace('<!--LICENSES-->', () => notices.replaceAll('&', '&amp;').replaceAll('<', '&lt;'));
}

export function printArt() {
  const source = `const themes = ${JSON.stringify(themes)};\n${read('../pop/art.js')}\n${
    read('../pop/print-art.js')
  }`;
  return JSON.parse(execFileSync(process.execPath, ['-e', source]));
}
