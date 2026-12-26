// From the repo root, node design/studio/colour/build.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { marks, names, read, themes } from '../identity/marks.mjs';
import { approaches, buildPalettes, flavours, portable, product, roles, stylesheet } from './palette.mjs';

const file = (name) => new URL(name, import.meta.url);
const source = (name) => readFileSync(file(name), 'utf8');
const out = file('../out/colour/');
const fonts = '../../../site/public/fonts/';
const readFont = (name) => readFileSync(file(fonts + name + '.woff2'), 'base64');
const { entries, checks, risks } = buildPalettes();
mkdirSync(out, { recursive: true });

function save(name, value) {
  writeFileSync(new URL(name, out), value);
}
function csv(rows) {
  const values = rows.map((row) =>
    Object.values(row).map((v) => typeof v === 'number' ? v.toFixed(5) : v).join(',')
  );
  return [Object.keys(rows[0]).join(','), ...values].join('\n') + '\n';
}
const colors = stylesheet(entries);
save('market.css', colors);
save('market.tokens.json', JSON.stringify(portable(entries), null, 2) + '\n');
save('contrast.csv', csv(checks));
save('substitutions.csv', csv(risks));

const icons = JSON.parse(source('../pop/material.json'));
const labels = Object.fromEntries(['en', 'de'].map((lang) => {
  const arb = JSON.parse(source('../../../app/l10n/app_' + lang + '.arb'));
  const keys = ['addFieldHint', 'undo', 'retry', 'syncOffline'];
  return [lang, Object.fromEntries(keys.map((key) => [key, arb[key]]))];
}));
const data = {
  approaches,
  flavours,
  themes,
  checks: checks.filter((v) =>
    [
      'detail/paper',
      'success/highlight',
      'pending/highlight',
      'error/highlight',
      'boundary/field',
      'focus/paper',
      'focus-on-cover/cover',
    ].includes(v.front + '/' + v.back)
  ),
  labels,
  icons: { more: icons.expand_more },
  apple: marks.apple.small,
  lettering: names.market,
};
const variables = {
  ...roles.shape,
  title: roles.type.title,
  body: roles.type.body,
  'detail-size': roles.type.detail,
  target: product.size.target.$value.value,
};
const dims = '--on-bright:' + roles.onBright + ';' +
  Object.entries(variables).map(([k, v]) => `--market-${k}:${v}px;`).join('');
const styles = source('styles.css')
  .replace('/*INTER*/', readFont('inter-latin-wght-normal'))
  .replace('/*DISPLAY*/', readFont('bricolage-grotesque-latin-standard-normal'))
  .replace('/*DIMENSIONS*/', dims)
  .replace('/*PALETTES*/', colors);
const licenses = [
  source(fonts + 'OFL-inter.txt'),
  source(fonts + 'OFL-bricolage-grotesque.txt'),
  source('../pop/MaterialIcons_LICENSE.txt'),
].join('\n\n');
const html = source('page.html')
  .replace('/*STYLE*/', () => styles)
  .replace('/*DATA*/', () => JSON.stringify(data).replaceAll('<', '\\u003c'))
  .replace('/*ART*/', () => read('../pop/art.js'))
  .replace('/*REVIEW*/', () => source('review.js'))
  .replace('<!--LICENSES-->', () => licenses.replaceAll('&', '&amp;').replaceAll('<', '&lt;'));
writeFileSync(file('../out/colour.html'), html);
console.log(
  `Built colour.html. ${entries.length} systems, ${checks.length} contrast pairs, ${risks.length} comparisons.`,
);
for (const minimum of [4.5, 3]) {
  const group = checks.filter((check) => check.min === minimum);
  const lowest = group.reduce((a, b) => a.value < b.value ? a : b);
  console.log(
    `${group.length} pairs ≥ ${minimum}. Minimum ${
      lowest.value.toFixed(3)
    } on ${lowest.theme} ${lowest.mode}, ${lowest.front} / ${lowest.back}.`,
  );
}
