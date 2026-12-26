// The default build verifies Flutter and exports the web kit. The lint gate
// checks the Dart tables and the portable kit without writing files.
import { Buffer } from 'node:buffer';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import process from 'node:process';
import { buildPalettes, portable, product, roles, stylesheet } from '../colour/palette.mjs';
import { dartPalette } from '../colour/flutter.mjs';
import { ink, marks, palettes } from '../identity/marks.mjs';
import { paper } from '../lettering/signatures.mjs';
import { dartStyles, scale, typeCss, typeTokens } from './scale.mjs';
import { wholeListFiles } from './whole.mjs';

const [mode, ...extra] = process.argv.slice(2);
if (extra.length || (mode !== undefined && !['--check', '--update-flutter'].includes(mode))) {
  throw Error('Expected --check, --update-flutter or no arguments.');
}
const tables = [
  ['app/lib/design/market_type.g.dart', dartStyles()],
  ['app/lib/design/market.g.dart', dartPalette()],
];
const stale = [];
for (const [path, contents] of tables) {
  const dest = new URL('../../../' + path, import.meta.url);
  if (mode === '--update-flutter') writeFileSync(dest, contents);
  if (!existsSync(dest) || readFileSync(dest, 'utf8') !== contents) stale.push(path);
}
if (stale.length) {
  for (const path of stale) console.error(`${path} is stale or missing.`);
  console.error('Run node design/studio/type/build.mjs --update-flutter and review the Dart diff.');
  process.exit(1);
}

const brand = {
  ink,
  paper,
  apple: marks.apple.motion.yellow,
  leaf: marks.apple.motion.leaf,
  'stroke-leaf': palettes.orchard.colors[0],
  'stroke-gold': palettes.orchard.colors[1],
  'stroke-ink': palettes.orchard.colors[2],
};
const shape = Object.fromEntries(
  Object.entries(roles.shape).map(([key, value]) => [key, { $value: { value, unit: 'px' } }]),
);
const swatches = Object.fromEntries(
  Object.entries(brand).map(([key, hex]) => [key, {
    $value: {
      colorSpace: 'srgb',
      components: hex.slice(1).match(/../g).map((v) => Number((Number.parseInt(v, 16) / 255).toFixed(6))),
      hex,
    },
  }]),
);
const { entries } = buildPalettes();
const tokens = {
  $description: 'Snacklist Market, including the neutral paper comparison. Use the whole-list branch.',
  brand: { $type: 'color', ...swatches },
  color: portable(entries).color,
  font: product.font,
  type: typeTokens(),
  space: product.space,
  border: product.border,
  shape: { $type: 'dimension', ...shape },
  depth: product.depth,
  size: product.size,
  focus: product.focus,
  motion: product.motion,
};

function dimensions(prefix, group) {
  return Object.entries(group).filter(([key]) => !key.startsWith('$')).map(([key, item]) => {
    const token = key.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());
    const value = item.$value;
    if (typeof value === 'string') {
      return '  --market-' + prefix + '-' + token + ': var(--market-' +
        value.slice(1, -1).replaceAll('.', '-') + ');';
    }
    return `  --market-${prefix}-${token}: ${value.value}${value.unit};`;
  });
}
const props = [
  ...Object.entries(brand).map(([k, hex]) => `  --market-brand-${k}: ${hex};`),
  ...dimensions('space', product.space),
  ...dimensions('border', product.border),
  ...dimensions('radius', shape),
  ...dimensions('depth', product.depth),
  ...dimensions('size', product.size),
  ...dimensions('focus', product.focus.ring),
  ...dimensions('duration', product.motion.duration),
  ...Object.entries(product.motion.easing).filter(([key]) => !key.startsWith('$')).map(([k, v]) =>
    `  --market-easing-${k}: cubic-bezier(${v.$value.join(', ')});`
  ),
];
const face = (family, path, weight) =>
  `@font-face {
  font-family: "${family}";
  src: url('./fonts/${path}.woff2') format('woff2');
  font-style: normal;
  font-weight: ${weight};
  font-display: swap;
}`;
const families = product.font.family;
const fonts = {};
const fontFaces = ['display', 'sans'].map((role) => {
  const info = families[role].$extensions['com.snacklist'];
  const file = info.files.replace('fonts/', '').replace('.woff2', '');
  fonts[info.files] = readFileSync(new URL('../../../site/public/' + info.files, import.meta.url));
  return face(families[role].$value[0], file, info.weight);
});
const css = [...fontFaces, ':root {\n' + props.join('\n') + '\n}', typeCss(), stylesheet(entries)].join(
  '\n\n',
);
if (/undefined|NaN/.test(css)) throw Error('Missing styles');
const { file, notices, out } = await import('../lettering/assets.mjs');
fonts['fonts/LICENCES.txt'] = notices;
if (mode === '--check') {
  const kit = new URL('../../brand/market/foundations/', import.meta.url);
  const selected = { ...wholeListFiles(tokens, css), ...fonts };
  for (const [name, content] of Object.entries(selected)) {
    const path = new URL(name, kit);
    if (!existsSync(path) || !readFileSync(path).equals(Buffer.from(content))) {
      console.error('design/brand/market/foundations/' + name + ' differs from the shared Market sources.');
      process.exitCode = 1;
    }
  }
  if (process.exitCode) {
    console.error('Review changes against design/brand/market/README.md before refreshing the kit.');
  }
  process.exit(process.exitCode ?? 0);
}

const output = new URL('foundations/', out);
mkdirSync(new URL('fonts/', output), { recursive: true });
const save = (name, value) => writeFileSync(new URL(name, output), value);
save('market.tokens.json', JSON.stringify(tokens, null, 2) + '\n');
save('market.css', css);
for (const [name, content] of Object.entries(fonts)) save(name, content);
save('README.md', file('../type/README.md'));
console.log(
  `Wrote ${
    Object.keys(scale).length
  } shared type styles, ${entries.length} theme sets, geometry and timing. Flutter and Widgetbook match.`,
);
