import {
  at,
  berry,
  blue,
  blush,
  box,
  brown,
  coral,
  cream,
  dot,
  gold,
  ink,
  lavender,
  line,
  oval,
  paper,
  path,
  pink,
  plum,
  red,
  sky,
  slate,
  snow,
  steel,
  tan,
  teal,
  violet,
  wood,
} from './ink.mjs';

import { drop, flower, heart, pump, shine } from './vessels.mjs';
import { creamPot } from './skincare.mjs';
const lip = (colour) =>
  path('M17 25V10Q31-3 31 12v13Z', colour) + box(15, 20, 18, 8, 1, gold) + box(13, 28, 22, 15, 2, slate);
const compact = (colour, caseHue) =>
  oval(24, 16, 15, 12, caseHue) + oval(24, 16, 11, 8, snow, 2) + line('M20 17l6-5', sky, 3) +
  oval(24, 31, 18, 11, caseHue) + oval(24, 31, 13, 7, colour, 2.1);
const pencil = (shade, point) =>
  box(18, 13, 12, 30, 2, shade) + path('M18 14 24 4l6 10Z', tan) +
  dot(24, 7, 2.5, point, 1.8) + box(18, 34, 12, 9, 1, point);
const lashBrush = (lid, tip) =>
  box(18, 28, 12, 15, 2, lid) + line('M24 13v15', ink, 3.8) + box(19, 5, 10, 14, 4, tip);
const palette = (a, b, c) =>
  box(6, 11, 36, 26, 4, slate) + box(9, 15, 10, 18, 2, a) +
  box(19, 15, 10, 18, 2, b) + box(29, 15, 10, 18, 2, c);
const brush = (handle, hair) => box(20, 18, 8, 25, 4, handle) + hair + box(18, 18, 12, 8, 2, steel);
const full = (hue) => path('M17 20Q5 4 24 4t7 16Z', hue);
const slant = (width, hue) => path(`M18 22l-${width}-9L33 5l-3 17Z`, hue);
const flat = (hue) => path('M17 21Q10 5 24 5q14 0 7 16Z', hue);
const round = (hue) => oval(24, 14, 8, 10, hue);
const pointed = (hue) => path('M19 23Q12 10 24 4q12 6 5 19Z', hue);
const brushSet = at(16, 25, .86, brush(berry, slant(3, brown)), -20) +
  at(32, 23, .85, brush(pink, full(tan)), 19);
const dropper = path('M17 22 22 4h4l5 18Z', slate);
const lashTongs = oval(15, 36, 6, 7, pink) + oval(32, 36, 6, 7, pink) +
  line('M17 30l15-14m-1 14L16 16M24 23l1 1', slate, 3.3) +
  path('M9 10Q23-1 39 10v10q-15-9-30 0Z', steel) + line('M10 15q13-9 28 0', paper, 2.4);
export const makeup = [
  [
    'cosmetics',
    'kosmetik|cosmetics|schminke|kosmetika|makeup set|make up set|make up kit|beauty products',
    at(18, 19, .78, lip(red), -12) + at(31, 25, .67, brush(pink, full(brown)), 16) +
    path('M7 25h34l-3 17H10Z', pink) + at(24, 33, .36, heart(blush)),
  ],
  [
    'makeup',
    'make up|makeup|foundation|flüssig make up|flüssig foundation|liquid foundation|grundierung gesicht',
    pump(tan, slate, drop(wood)),
    -8,
  ],
  ['lipstick', 'lippenstift|lipstick|lippenstifte|lippenstift rot|red lipstick|lipsticks', lip(red), 19],
  [
    'lip-gloss',
    'lipgloss|lip gloss|lippen gloss|lippenglanz|lip gloss rosa',
    box(11, 17, 14, 26, 3, pink) + box(13, 11, 10, 6, 2, paper) + line('M15 23v12', blush, 2.8) +
    at(33, 22, .86, lashBrush(berry, coral), 180),
    9,
  ],
  [
    'mascara',
    'mascara|mascara|wimperntusche|tusche|mascara schwarz|wimpern tusche',
    box(10, 14, 14, 29, 5, slate) + box(12, 10, 10, 7, 2, steel) +
    at(33, 23, .97, lashBrush(plum, slate), 10) + line('M29 9l9 1m-10 4 9 2', violet, 2.3),
    -5,
  ],
  [
    'eyeliner',
    'eyeliner|eyeliner|lidstrich|eyeliner schwarz|eyeliner pen|eyeliner pencil|eye liner',
    box(17, 17, 14, 26, 3, plum) + dropper + line('M20 24h8', lavender, 3),
    34,
  ],
  ['kohl', 'kajal|kohl pencil|kajalstift|kajal schwarz|kohl eyeliner', pencil(berry, slate), 24],
  [
    'eyeshadow',
    'lidschatten|eyeshadow|lidschattenfarbe|lidschattenpalette|eye shadow|eyeshadow palette',
    palette(coral, lavender, blue),
    -14,
  ],
  [
    'concealer',
    'concealer|concealer|abdeckstift|abdeckcreme|concealer stick',
    box(16, 5, 16, 37, 5, blush) + box(16, 5, 16, 17, 4, slate) + line('M20 28v9', cream, 2.9),
    22,
  ],
  ['blush', 'rouge|blush|blush|rouge puder|blusher|powder blush|wangenrouge', compact(coral, berry), -9],
  [
    'face-powder',
    'puder|face powder|gesichtspuder|kompaktpuder|loses puder|makeup powder|setting powder|pressed powder',
    creamPot(blush, slate, flower(cream)) + oval(24, 10, 11, 5, cream),
    11,
  ],
  [
    'bronzer',
    'bronzer|bronzer|bronzepuder|bräunungspuder|bronzing powder',
    compact(wood, slate) + line('M13 30h22', tan, 2.8),
    8,
  ],
  [
    'makeup-sponge',
    'schminkschwamm|makeup sponge|make up schwamm|beauty blender|beautyblender|makeup schwamm|blending sponge|make up sponge',
    path('M24 4C-19 48 67 62 24 4Z', pink) + line('M16 26q-1 8 6 10', blush, 3),
    17,
  ],
  [
    'lash-curler',
    'wimpernzange|eyelash curler|wimpernformer|lash curler|eyelash curlers',
    lashTongs,
    13,
  ],
  [
    'makeup-brushes',
    'schminkpinsel|makeup brushes|kosmetikpinsel|makeuppinsel|makeup pinsel|make up pinsel|make up brushes|makeup brush|make up brush|cosmetic brush|cosmetic brushes|pinselset kosmetik',
    brushSet,
  ],
  [
    'blush-brush',
    'rougepinsel|blush brush|blushpinsel|rouge pinsel|blusher brush',
    brush(pink, full(coral)),
    23,
  ],
  [
    'bronzer-brush',
    'bronzerpinsel|bronzer brush|bronzer pinsel|bronzing brush',
    brush(wood, full(brown)) + line('M16 10q8-5 16 0', tan, 2.7),
    -23,
  ],
  ['lip-brush', 'lippenpinsel|lip brush|lippen pinsel|lipstick brush', brush(pink, pointed(red)), 29],
  [
    'fan-brush',
    'fächerpinsel|fan brush|fächer pinsel|fan makeup brush',
    at(
      24,
      25,
      .92,
      brush(berry, path('M18 21 5 11Q23-1 43 11L30 21Z', blush)) +
        line('M15 8l6 7m3-8v8m9-7-6 7', coral, 2.2),
      11,
    ),
  ],
  [
    'highlight-brush',
    'highlighterpinsel|highlighter brush|highlighter pinsel|highlighting brush',
    at(21, 24, 1, brush(violet, pointed(cream)) + at(35, 17, .4, shine(gold)), 19),
  ],
  [
    'contour-brush',
    'konturpinsel|contour brush|kontur pinsel|contouring brush',
    brush(slate, slant(5, tan)) + line('M20 14l9-4', wood, 2.7),
    -20,
  ],
  [
    'liner-brush',
    'eyelinerpinsel|eyeliner brush|lidstrichpinsel|eyeliner pinsel|liner brush',
    brush(berry, path('M21 21 25 4l3 17Z', slate)),
    34,
  ],
  [
    'foundation-brush',
    'foundationpinsel|foundation brush|foundation pinsel',
    brush(wood, flat(cream)) + line('M18 12h12', tan, 3.1),
    17,
  ],
  [
    'kabuki-brush',
    'kabukipinsel|kabuki brush|kabuki pinsel|kabuki',
    path('M14 30Q-5 6 24 6t10 24Z', tan) + box(12, 26, 24, 16, 5, plum) +
    line('M16 13l4 9m4-10v10m8-9-4 9', wood, 3),
    -13,
  ],
  [
    'brow-brush',
    'augenbrauenpinsel|eyebrow brush|augenbrauen pinsel|brow brush|spoolie',
    brush(slate, box(20, 5, 8, 18, 3, brown)) + line('M17 9h14m-14 5h14', ink, 2.6),
    -27,
  ],
  [
    'nail-art-brush',
    'nagelpinsel|nail art brush|nagel pinsel|nail polish brush',
    brush(teal, box(18, 5, 12, 16, 2, pink)) + line('M20 10h8', berry, 2.9),
    -19,
  ],
  [
    'concealer-brush',
    'concealerpinsel|concealer brush|concealer pinsel',
    brush(blush, round(cream)),
    -14,
  ],
  [
    'powder-brush',
    'puderpinsel|powder brush|puder pinsel|face powder brush',
    brush(slate, full(blush)) + line('M19 10l2 5m8-5-2 5', tan, 2.5),
    12,
  ],
  [
    'shadow-brush',
    'lidschattenpinsel|eyeshadow brush|lidschatten pinsel|eye shadow brush',
    brush(lavender, round(violet)) + dot(24, 11, 3.7, plum),
    -26,
  ],
  [
    'spatula-beauty',
    'kosmetikspachtel|cosmetic spatula|kosmetikspatel|makeup spatula|cream spatula',
    at(
      26,
      25,
      .89,
      box(21, 17, 6, 26, 3, pink) + path('M11 5h26l-6 18H17Z', steel) + line('M17 10h14', snow, 2.7),
      -26,
    ),
  ],
];
