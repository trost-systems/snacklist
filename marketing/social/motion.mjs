// One vector master for the social sign-off and the two launch handoffs.
// The paths come from the shipping splash and the type comes from BrandBlock.
import { readFileSync } from 'node:fs';
import opentype from 'opentype.js';
import svgpath from 'svgpath';
import { check, checkPoints } from '../../design/app-icon/geom.mjs';

import { fileURLToPath } from 'node:url';
import { outroFrames } from './signoff-sound.mjs';
const local = (file) => new URL('../../' + file, import.meta.url);
const words = opentype.loadSync(fileURLToPath(local('app/assets/fonts/BricolageGrotesque-ExtraBold.ttf')));
const tokens = JSON.parse(readFileSync(local('design/tokens/snacklist.tokens.json'), 'utf8'));
function resolveColor(value) {
  if (typeof value !== 'string') return value.hex;
  return resolveColor(
    value
      .slice(1, -1)
      .split('.')
      .reduce((n, k) => n[k], tokens).$value,
  );
}
export const palette = (mode, role) => resolveColor(tokens.color[mode][role].$value);
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const fixed = (k) => ({ a: 0, k });
const scalar = (n) => (Array.isArray(n) ? n : [n]);
const xyz = (x, y) => [x, y, 0];
const scale = (n) => [n, n, 100];
function tween(...keys) {
  return {
    a: 1,
    k: keys.map(([t, v], i) => {
      const state = { t, s: scalar(v) };
      if (i === keys.length - 1) return state;
      return { ...state, e: scalar(keys[i + 1][1]), o: { x: 0.22, y: 0.02 }, i: { x: 0.24, y: 1 } };
    }),
  };
}
const point = (x, y) => [x, y].map((n) => Math.round(n * 1000) / 1000);
const vector = ([x, y], [a, b], k = 1) => point((x - a) * k, (y - b) * k);

// Lottie stores incoming and outgoing cubic handles relative to their vertices.
function contours(data) {
  const paths = [];
  let path;
  for (const [cmd, ...args] of svgpath(data).abs().unarc().segments) {
    if (cmd === 'M') {
      path = { v: [args], i: [[0, 0]], o: [[0, 0]], c: true };
      paths.push(path);
    } else if (cmd === 'Z') {
      if (path.v.length > 1 && path.v[0].every((v, k) => v === path.v.at(-1)[k])) {
        path.v.pop();
        path.o.pop();
        path.i[0] = path.i.pop();
      }
    } else {
      if (!['C', 'L', 'Q'].includes(cmd)) throw Error('Unsupported path segment ' + cmd);
      const start = path.v.at(-1);
      const end = point(...args.slice(-2));
      const weight = cmd === 'Q' ? 2 / 3 : 1;
      path.o[path.o.length - 1] = cmd === 'L' ? [0, 0] : vector(args, start, weight);
      path.v.push(end);
      path.i.push(cmd === 'L' ? [0, 0] : vector(args.slice(-4), end, weight));
      path.o.push([0, 0]);
    }
  }
  return paths;
}
const shape = (path) => ({ ty: 'sh', ks: fixed(path) });
const painted = (d, hex) => [
  ...contours(d).map(shape),
  { ty: 'fl', c: fixed(rgb(hex)), o: fixed(100), r: 1 },
];
function tickStroke(hex) {
  const points = checkPoints(407, 415, 210);
  const flat = () => points.map(() => [0, 0]);
  return [
    shape({ v: points, i: flat(), o: flat(), c: false }),
    { ty: 'st', c: fixed(rgb(hex)), o: fixed(100), w: fixed(70), lc: 2, lj: 1, ml: 4 },
    { ty: 'tm', s: fixed(0), e: tween([3, 0], [10, 100]), o: fixed(0), m: 1 },
  ];
}
export function animation(variant) {
  const intro = variant !== 'outro';
  const mode = variant === 'dark' ? 'dark' : 'light';
  const end = intro ? 27 : outroFrames;
  const svg = readFileSync(local('app/web/splash/mark-' + mode + '.svg'), 'utf8');
  const icon = [...svg.matchAll(/<path fill="([^"]+)" d="([^"]+)"/g)];
  if (icon.length !== 4 || icon[3][2] !== check(407, 415, 210, 70).d)
    throw Error('Update the check animation to match the current splash mark.');
  const layers = [];
  function layer(nm, shapes, ks) {
    layers.unshift({
      ty: 4,
      nm,
      ind: layers.length + 1,
      ddd: 0,
      ip: 0,
      op: end,
      st: 0,
      sr: 1,
      ao: 0,
      bm: 0,
      ks: {
        a: fixed(xyz(0, 0)),
        p: fixed(xyz(0, 0)),
        s: fixed(scale(100)),
        r: fixed(0),
        o: fixed(100),
        ...ks,
      },
      shapes,
    });
  }
  // Start at the native splash's 128 logical pixels, fully checked. The
  // video starts with a clear box so the tick can register as the last action.
  const iconSize = (n) => scale((n / 1024) * 100);
  const lift = intro ? 4 : 10;
  const iconMotion = {
    a: fixed(xyz(512, 512)),
    p: tween([lift, xyz(128, 128)], [lift + 10, xyz(128, 102)], [lift + 14, xyz(128, 104)]),
    s: intro
      ? tween([0, iconSize(128)], [3, iconSize(120)], [14, iconSize(88)])
      : tween(
          [0, iconSize(93)],
          [5, iconSize(111)],
          [9, iconSize(102)],
          [12, iconSize(107)],
          [21, iconSize(88)],
        ),
    r: intro ? fixed(0) : tween([0, -6], [5, 1.8], [9, 0]),
  };
  icon.forEach(([, hex, d], i) => {
    layer(
      ['App tile', 'Honey ring', 'Inset', 'Check'][i],
      !intro && i === 3 ? tickStroke(hex) : painted(d, hex),
      iconMotion,
    );
  });
  const letters = [];
  const size = 42;
  words.forEachGlyph('Snacklist', 0, 0, size, { letterSpacing: -0.035, kerning: true }, (g, x, y) => {
    letters.push(g.getPath(x, y, size));
  });
  const bounds = letters.map((g) => g.getBoundingBox());
  const x = 128 - (bounds[0].x1 + bounds.at(-1).x2) / 2;
  const baseline = 158 - Math.min(...bounds.map((b) => b.y1));
  letters.forEach((glyph, i) => {
    const t = lift + 2 + i * 0.55;
    layer('Snacklist'[i], painted(glyph.toPathData(3), palette(mode, 'text')), {
      p: tween([t, xyz(x, baseline + 10)], [t + 7, xyz(x, baseline - 0.8)], [t + 10, xyz(x, baseline)]),
      o: tween([t, 0], [t + 5, 100]),
    });
  });
  return {
    v: '5.12.2',
    nm: 'Snacklist · ' + variant,
    fr: 30,
    ip: 0,
    op: end,
    w: 256,
    h: 256,
    ddd: 0,
    assets: [],
    layers,
  };
}

export { fixed, rgb, scale, tween, xyz };
