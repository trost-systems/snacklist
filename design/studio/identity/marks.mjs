// Review drawings. The app icon and release masters are read-only inputs.
import { readFileSync } from 'node:fs';
import { marketLetters } from './market.mjs';

export const read = (file) => readFileSync(new URL(file, import.meta.url), 'utf8');
const readJSON = (file) => JSON.parse(read(file));
const original = readJSON('../../brand/motion/on-the-taps.json');
export const themes = readJSON('../pop/themes.json');
export const ink = readJSON('../controls/roles.json').onBright;
const yellow = '#ffe473';
const edge = '#ff8956';
const leaf = '#ace577';

function productionMark(mode) {
  const svg = read(`../../../app/web/splash/mark-${mode}.svg`);
  return svg.slice(svg.indexOf('<path'), svg.indexOf('</svg>'));
}

const monochrome = read('../../../app/android/app/src/main/res/drawable/ic_launcher_monochrome.xml')
  .match(/android:pathData="([^"]+)"/)[1];

// At small sizes the eye dots and opening of the bag need extra room.
// Drop the fold on the side. The silhouette, eyes and smile do all the work.
const bagHandle = 'M37 39C31 0 84 -3 84 36';
const bagFace = 'M18 40L91 33L99 108L14 113Q5 113 7 104Z';
const bagOutline = 'M18 40L91 33L103 41L112 101L100 109L14 113Q5 113 7 104Z';
const eyes = 'M35 58L35.7 64M59 56L59.7 62';
const smile = 'M33 81Q42 91 53 92L76 65';
const smallSmile = 'M34 84Q44 94 54 94L84 64';
const leaves = 'M58 37Q30 38 24 11Q54 7 58 37Q57 9 94 6Q91 37 58 37Z';
const fruit = 'M59 37C31 23 10 39 10 66C10 89 26 113 45 113Q52 113 60 109Q88 124 105 85C123 43 90 19 59 37Z';
const appleTick = 'M38 69L54 84L83 52';

function stroke(d, fill = 'none', width = 8) {
  return `<path d="${d}" fill="${fill}" stroke="${ink}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

function cutout(path) {
  return `<path fill="currentColor" fill-rule="evenodd" d="${path}"/>`;
}

const bagBody = stroke(bagHandle) + stroke(bagOutline, edge) + stroke(bagFace, yellow) + stroke(eyes);
const appleBody = stroke(leaves, leaf) + stroke(fruit, yellow);

// The reversed versions are solid shapes with transparent counters. No white overlays.
export const marks = {
  tile: {
    title: 'Tile',
    box: '0 0 1024 1024',
    color: productionMark('light'),
    dark: productionMark('dark'),
    mono: cutout(monochrome),
    monoBox: '178 178 668 668',
  },
  apple: {
    title: 'Apple',
    box: '0 0 120 120',
    color: appleBody + stroke(appleTick, 'none', 11),
    small: stroke(leaves, leaf, 9.5) + stroke(fruit, yellow, 10) + stroke(appleTick, 'none', 14),
    mono: cutout(
      'M58 29Q54 2 19 6Q22 21 32 28C-13 37 4 119 45 118Q52 118 60 114C105 137 142 30 88 28Q100 17 100 1Q64 2 58 29ZM32 74C26 67 36 58 43 64L54 74L78 47C85 40 95 50 89 57L60 90Q54 96 48 90Z',
    ),
    motion: { fruit, leaves, yellow, leaf, line: appleTick, width: 11 },
  },
  bag: {
    title: 'Bag',
    box: '0 0 120 120',
    color: bagBody + stroke(smile, 'none', 10.5),
    small: stroke('M36 38C32 0 84 -4 84 34', 'none', 10) +
      stroke('M16 40L99 33L112 109L16 113Q5 113 7 104Z', yellow, 10) +
      stroke('M34 57v1M59 55v1', 'none', 12.5) + stroke(smallSmile, 'none', 12.5),
    tinyInk: cutout(
      'M11 33L29 32C28 -6 88 -10 90 26L103 25L118 112L13 118Q0 119 2 103ZM42 31L77 28C74 5 41 8 42 31ZM27 58a7 7 0 1 1 14 0a7 7 0 1 1 -14 0ZM52 55a7 7 0 1 1 14 0a7 7 0 1 1 -14 0ZM28 89C22 82 32 73 39 80Q46 87 52 87L79 59C85 52 95 62 89 69L59 101C54 106 36 99 28 89Z',
    ),
    mono: cutout(
      'M13 36L31 34C30 -6 85 -11 89 28L94 27L107 39L117 103L101 114L13 118Q0 119 2 103ZM42 33L78 30C76 5 41 8 42 33ZM30 58a5.5 5.5 0 0 1 11 -1l.6 7a5.5 5.5 0 0 1 -11 1ZM54 56a5.5 5.5 0 0 1 11 -1l.6 6a5.5 5.5 0 0 1 -11 1ZM29 85C24 79 32 70 39 77Q46 84 51 85L72 61C77 55 87 62 81 70L58 97C53 102 37 95 29 85Z',
    ),
    motion: { body: bagBody, line: smile, width: 10.5 },
  },
};

// Keep both the geometry and the timing of the approved three incoming lines.
// Each Lottie vertex stores the Bézier handles relative to that vertex.
function curve({ v, i, o, c }) {
  const add = (point, delta) => point.map((n, k) => +(n + delta[k]).toFixed(4));
  let d = 'M' + v[0];
  for (let b = 1; b < v.length + Number(c); b++) {
    const next = b % v.length;
    const a = b - 1;
    const p = add(v[a], o[a]);
    const q = add(v[next], i[next]);
    d += `C${p} ${q} ${v[next]}`;
  }
  return d + (c ? 'Z' : '');
}

const byName = (name) => original.layers.find((l) => l.nm === name);
const glyphs = original.layers.filter((l) => l.nm.length === 1).reverse();
if (glyphs.map((g) => g.nm).join('') !== 'Snacklist') throw Error('Review the updated wordmark master.');

function outline(layer) {
  return layer.shapes.filter((shape) => shape.ty === 'sh').map((s) => curve(s.ks.k)).join('');
}

export const names = {
  current: {
    viewBox: '0 -33 181.524 35',
    paths: glyphs.map((l) => `<path fill-rule="evenodd" d="${outline(l)}"/>`),
  },
  market: marketLetters(),
};

function layer(name) {
  const l = byName(name);
  const a = l.shapes.find((s) => s.ty === 'st' || s.ty === 'fl');
  const trim = l.shapes.find((s) => s.ty === 'tm');
  return {
    path: outline(l),
    start: l.ip,
    end: l.op,
    color: a.c.k,
    position: l.ks.p.k,
    scale: l.ks.s.k,
    opacity: l.ks.o.k,
    width: a.w?.k,
    begin: trim?.s.k,
    finish: trim?.e.k,
  };
}

export const clock = {
  fps: original.fr,
  end: original.op,
  strokes: ['brand stroke', 'tomato stroke', 'mint-edge stroke'].map(layer),
  check: layer('Check'),
  parts: ['App tile', 'Honey ring', 'Inset'].map(layer),
  lift: glyphs.map((g) => ({ position: g.ks.p.k, opacity: g.ks.o.k })),
};

// Keep the first pass as a colour control. The more saturated fruit colours
// hold up on paper, while the outlined version can use the exact lighter fills.
export const palettes = {
  original: { name: 'Original', colors: ['#1b3fae', '#ff5b3a', '#3fbf8a'] },
  orchard: { name: 'Orchard', colors: ['#62a539', '#e7a722', ink] },
  outlined: { name: 'Outlined', colors: [leaf, yellow, ink], outline: true },
  ink: { name: 'Ink only', colors: [ink, ink, ink] },
};
