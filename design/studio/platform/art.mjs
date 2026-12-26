// Native resources for the private study. Import the original fruit and
// placements directly so a clean build needs no other studio export.
import assert from 'node:assert/strict';
import { ink, marks } from '../identity/marks.mjs';
import { paper, tile } from '../lettering/signatures.mjs';

const apple = marks.apple;
export const ios = 'ios/Runner';
export const set = ios + '/Assets.xcassets/AppIcon.appiconset';
export const composer = ios + '/AppIcon.icon';
export const res = 'android/app/src/main/res';
export const densities = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
export const launchers = ['ic_launcher', 'ic_launcher_round'];
export const json = (object) => JSON.stringify(object, null, 2) + '\n';

const square = tile('avatar');
const group = square.match(/<g .*<\/g>/)[0];
assert(group.includes(apple.color));
const foreground = square.replace(/<path [^>]+\/>/, '');
export const layers = {
  default: square,
  apple: foreground,
  reverse: foreground.replace(apple.color, apple.mono).replaceAll(ink, paper),
  tinted: square.replace(apple.color, apple.mono).replaceAll(ink, '#ffffff').replace(paper, '#000000'),
};

// Keep the full-colour and reverse apples on one plane. No mask, shadow or
// glass treatment in the source images. Xcode lights the group as a whole.
const fill = (hex) => ({
  solid: 'srgb:' +
    [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(5)).join(',') + ',1.00000',
});
const modes = (normal, dark, tinted) => [
  { value: normal },
  { appearance: 'dark', value: dark },
  ...(tinted === undefined ? [] : [{ appearance: 'tinted', value: tinted }]),
];
export const icon = {
  'fill-specializations': modes(fill(paper), fill(ink)),
  groups: [{
    name: 'Snacklist',
    layers: [
      { name: 'Apple', 'image-name': 'Apple.png', 'opacity-specializations': modes(1, 0, 0) },
      {
        name: 'Reverse',
        'image-name': 'Reverse.png',
        'opacity-specializations': modes(0, 1, 1),
        'fill-specializations': modes(fill(paper), fill(paper), {
          solid: 'extended-gray:1.00000,1.00000',
        }),
      },
    ],
  }],
  'supported-platforms': { squares: 'shared' },
};

export const catalog = {
  images: ['default', 'dark', 'tinted'].map((appearance) => ({
    ...(appearance === 'default'
      ? {}
      : { appearances: [{ appearance: 'luminosity', value: appearance }] }),
    filename: 'AppIcon-1024' + (appearance === 'default' ? '' : '-' + appearance) + '.png',
    idiom: 'universal',
    platform: 'ios',
    size: '1024x1024',
  })),
  info: { author: 'xcode', version: 1 },
};

const xml = '<?xml version="1.0" encoding="utf-8"?>';
const ns = 'xmlns:android="http://schemas.android.com/apk/res/android"';
const names = ['background', 'foreground', 'monochrome'];
export const adaptive = `${xml}
<adaptive-icon ${ns}>
${names.map((name) => `    <${name} android:drawable="@drawable/ic_launcher_${name}"/>`).join('\n')}
</adaptive-icon>
`;

// Reuse the maskable tile's optical centre. Project its 120 units into the
// middle 78 dp of a 108 dp adaptive layer. Only the apple travels with the
// foreground. Its outline and the slightly larger one-ink cut both fit Ø66.
const placement = tile('maskable').match(/translate\(([\d.]+) ([\d.]+)\) scale\(([\d.]+)\)/);
const [tx, ty, scale] = placement.slice(1).map(Number);
const map = (n, offset = 0) => Number((offset + n * 78 / 120).toFixed(5));
const transform = `android:translateX="${map(tx, 15)}" android:translateY="${map(ty, 15)}"
        android:scaleX="${map(scale)}" android:scaleY="${map(scale)}"`;

function vector(paths, positioned = true) {
  return `${xml}
<vector ${ns}
    android:width="108dp" android:height="108dp"
    android:viewportWidth="108" android:viewportHeight="108">
    <group${positioned ? ' ' + transform : ''}>
${paths.map((path) => `        <path ${path}/>`).join('\n')}
    </group>
</vector>
`;
}

// Fail on unknown primitives to protect the strokes and open check.
export function paths(mark, currentColor = '#ff000000') {
  const attributes = {
    d: 'pathData',
    fill: 'fillColor',
    stroke: 'strokeColor',
    'stroke-width': 'strokeWidth',
    'stroke-linecap': 'strokeLineCap',
    'stroke-linejoin': 'strokeLineJoin',
    'fill-rule': 'fillType',
  };
  const colours = { none: '#00000000', currentColor, evenodd: 'evenOdd' };
  const tags = mark.match(/<path [^>]+\/>/g);
  assert.equal(tags.join(''), mark);
  return tags.map((tag) =>
    Array.from(tag.matchAll(/([\w-]+)="([^"]+)"/g), ([, key, value]) => {
      assert(Object.hasOwn(attributes, key), key);
      return `android:${attributes[key]}="${colours[value] ?? value}"`;
    }).join(' ')
  );
}

export const vectors = {
  background: vector([`android:fillColor="${paper}" android:pathData="M0 0H108V108H0Z"`], false),
  foreground: vector(paths(apple.color)),
  monochrome: vector(paths(apple.mono)),
};
