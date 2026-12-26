import {
  at,
  berry,
  blue,
  blush,
  box,
  brown,
  cocoa,
  coral,
  cream,
  dot,
  dots,
  gold,
  green,
  lavender,
  leaf,
  lime,
  line,
  mint,
  navy,
  orange,
  oval,
  paper,
  path,
  pink,
  plum,
  red,
  sky,
  snow,
  straw,
  tan,
  teal,
  turn,
  wood,
} from './ink.mjs';

import {
  bottle,
  carton,
  curls,
  drop,
  flask,
  flower,
  heart,
  jar,
  pot,
  seedPod,
  sun,
  tub,
  wave,
} from './vessels.mjs';
import { herb } from './herbs.mjs';

export const milkBottle = (cap, stamp) => bottle(paper, cap, stamp, cream);
export const egg = path('M7 16Q12 6 22 10C32 0 42 13 40 23q9 13-9 16-6 7-14-1C3 38-1 24 7 16Z', paper) +
  dot(24, 24, 10, gold, 2.4) + line('M19 23q1-3 5-4', cream, 2.6);
export const almond = path('M8 36Q5 16 38 5q8 33-14 37Q13 44 8 36Z', wood, 3.8) +
  line('M17 33q1-8 12-15m-4 16q5-2 7-6', cream, 3.1);
const creamTub = (colour, mark) => tub(paper, colour, mark);
export const dairy = [
  [
    'whole-milk',
    'vollmilch|whole milk|full fat milk|bio vollmilch 3,5%|vollmilch 3,5%|vollmilch 3.5%',
    milkBottle(red, drop(red)),
    7,
  ],
  [
    'low-fat',
    'fettarme milch|semi skimmed milk|fettarme milch 1,5%|milch 1,5%|low fat milk|2% milk',
    carton(paper, mint, drop(teal)),
    -4,
  ],
  [
    'skim',
    'magermilch|skimmed milk|entrahmte milch|skim milk|fat free milk|1% milk',
    bottle(snow, blue, line('M4 28h40', navy, 6), sky),
    -6,
  ],
  [
    'uht',
    'haltbare milch|uht milk|h milch|haltbare vollmilch|long life milk',
    carton(sky, paper, sun(gold)),
    6,
  ],
  [
    'soy',
    'sojadrink|soy milk|sojamilch|soja drink|soya drink',
    carton(lime, cream, turn(-28, seedPod(green))),
    6,
  ],
  [
    'almond-milk',
    'mandelmilch|almond milk|mandeldrink|mandel drink|almond drink',
    carton(tan, paper, almond),
    -7,
  ],
  ['milk-powder', 'milchpulver|milk powder|powdered milk', jar(cream, blue, drop(sky)), -6],
  [
    'mum-milk',
    'muttermilch|breast milk',
    path('M17 15q1-6 4-6 0-6 4-5t4 6q4 1 4 6Z', tan) +
    box(11, 15, 26, 28, 5, cream) + box(10, 14, 28, 7, 2, sky) + at(24, 32, .43, heart(pink)),
    7,
  ],
  [
    'buttermilk',
    'buttermilch|buttermilk',
    pot(paper, blue, sun(straw)) + line('M15 37h15', teal, 2.6),
    7,
  ],
  [
    'kefir',
    'kefir|kefir drink|milchkefir',
    flask(cream, mint, dots([[15, 20], [30, 12], [30, 32], [12, 37]], 7, teal, 3)),
    4,
  ],
  [
    'ayran',
    'ayran|yogurt drink with salt',
    pot(paper, sky, wave(navy)) + path('M28 11V5h13', null, 2.7),
    -6,
  ],
  [
    'yogurt-shot',
    'actimel|probiotic shot|probiotic drink|joghurtdrink klein',
    path('M11 16V9h26v7Q30 28 38 34q1 9-5 9H15q-6 0-5-9 8-7 1-18Z', paper) +
    box(10, 5, 28, 7, 2, blue) + path('M13 21h22v12H13Z', sky) + at(24, 27, .34, heart(red)),
    8,
  ],
  [
    'yogurt-drink',
    'joghurtdrink|yogurt drinks|trinkjoghurt|drinking yogurt|yoghurt drink',
    flask(blush, berry, heart(coral)),
    -7,
  ],
  [
    'kids-yogurt',
    'fruchtzwerge|fruit yogurt cups|fruchtzwerge multipack',
    at(15, 21, .58, pot(blush, red, heart(paper)), -8) +
    at(33, 22, .58, pot(straw, orange, heart(cream)), 6) +
    at(23, 32, .64, pot(lavender, plum, heart(pink)), 4),
  ],
  [
    'greek-yogurt',
    'griechischer joghurt|greek yogurt|griechischer naturjoghurt|greek yoghurt|joghurt griechisch',
    creamTub(navy, line('M3 32V13h19v12h-9m32 7H29V13h14v11h-7', navy, 4.7)) +
    path('M9 10q8-11 27-4l4 4', null, 2.5),
  ],
  [
    'soy-yogurt',
    'sojajoghurt|soy yogurt|soja joghurt|soy yoghurt|soya yoghurt',
    pot(cream, leaf, turn(-30, seedPod(lime))),
    -8,
  ],
  [
    'skyr',
    'skyr|icelandic yogurt|skyr natur',
    tub(snow, blue, path('M3 38 17 10l9 13 7-5 12 20Z', paper, 4) + line('M10 24l9 4 6-4', navy, 4)),
    5,
  ],
  [
    'curd',
    'quark|quark cheese|topfen|magerquark|speisequark|low fat quark|curd cheese',
    tub(paper, sky, curls(cream)) + line('M6 13h8m20 0h8', teal, 3),
    -5,
  ],
  [
    'cream',
    'sahne|cream|rahm|heavy cream|schlagsahne flüssig|süße sahne',
    pot(cream, blush, curls(paper)),
    -5,
  ],
  [
    'whipping-cream',
    'schlagsahne|whipping cream|schlagobers|whipped cream',
    path('M6 25h36l-5 18H11Z', sky) + at(24, 17.5, .7, curls(paper)) +
    line('M16 28v9m7-8v8m8-9v9', navy, 2.2),
    4,
  ],
  [
    'cooking-cream',
    'cremefine|cooking cream|kochcreme|kochsahne|kochrahm',
    flask(paper, green, at(24, 24, 1, herb(), -10)),
    9,
  ],
  [
    'double-cream',
    'creme double|double cream|crème double',
    creamTub(coral, at(17, 25, .75, drop(red)) + at(32, 25, .75, drop(cream))),
    -7,
  ],
  [
    'sour-cream',
    'saure sahne|sour cream|sauerrahm',
    pot(
      paper,
      lime,
      path('M4 24Q22 0 44 15L37 35Q15 48 4 24Z', paper, 4) + line('M16 30l15-11', green, 4),
    ),
    4,
  ],
  [
    'creme-fraiche',
    'creme fraiche|crème fraîche|creme fraîche|crème fraiche|crème fraîche natur',
    creamTub(leaf, flower(paper, straw)),
    8,
  ],
  [
    'schmand',
    'schmand|cultured sour cream',
    tub(cream, red, line('M5 24Q24 6 42 24 40 38 19 34q-11-3 7-12', red, 5)),
    -8,
  ],
  [
    'cream-portion',
    'kaffeesahne|coffee creamer|kaffeemilch|half and half',
    at(19, 19, .68, pot(cream, tan, drop(brown)), -13) +
    at(30, 29, .63, pot(paper, brown, drop(cream)), 13),
  ],
  [
    'margarine',
    'margarine|margarine|pflanzenmargarine|streichfett|margarine spread',
    box(6, 14, 36, 25, 5, straw) + box(4, 9, 40, 9, 3, green) + at(24, 28, .47, sun(gold)),
    -7,
  ],
  [
    'herb-butter',
    'kräuterbutter|herb butter|knoblauchbutter|garlic butter',
    path('M6 14h26a12 12 0 0 1 0 24H6Z', straw) + oval(12, 26, 8, 12, cream) +
    line('M7 25l4-3m2 9 3-4m6-10 5 2m4 8 3 2m-11 4 2-4', green, 3.3) + at(32, 17, .6, herb()),
    -9,
  ],
  ['fried-egg', 'spiegelei|fried egg|spiegeleier|fried eggs|sunny side up egg', egg, -5],
  [
    'milk-bar',
    'milchschnitte|milk snack cake|milchschnitten',
    path('M4 19 12 10h32v18l-9 10H4Z', cocoa) + path('M4 19h31l9-9M35 19v19', null, 2.4) +
    path('M4 24h31l9-9v8l-9 9H4Z', paper, 2),
    -12,
  ],
];
