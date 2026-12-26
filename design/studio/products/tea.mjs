import {
  at,
  berry,
  blue,
  blush,
  box,
  brown,
  cocoa,
  cream,
  dots,
  gold,
  green,
  group,
  ink,
  leaf,
  lime,
  line,
  mint,
  olive,
  oval,
  paper,
  path,
  pink,
  red,
  rust,
  sky,
  straw,
  tan,
  turn,
} from './ink.mjs';

import { flower, grain } from './vessels.mjs';
import { herb, mintLeaf } from './herbs.mjs';
import { ginger } from './vegetables.mjs';
import { berries } from './fruit.mjs';

export const cup = (colour, drink, stamp = '') =>
  path('M33 21q10-4 11 2 2 10-13 11Z', paper) +
  path('M4 20h31q0 17-11 20H15Q5 36 4 20Z', colour) +
  oval(19.5, 20, 15.5, 5, drink) + line('M16 11q-5-3 0-7m8 7q-4-3 0-7', brown, 2.4) +
  at(20, 32, .34, stamp);
const teabag = (colour, inside) =>
  path('M12 43V23l6-6h10l6 6v20Z', colour) +
  path('M13 29q9 5 20 0v13H13Z', inside, 0) + line('M22 18Q22 1 36 5q6 0 5 11') +
  path('M33 15h10v12H33Z', straw);
const infusion = (body, drink, label, angle = 0) =>
  at(20, 24, .87, cup(body, drink)) +
  at(35, 33, .52, label, angle);
const steam = (drink, band, stamp) =>
  box(6, 7, 30, 34, 2, band) + box(6, 7, 30, 7, 1, drink) +
  at(21, 27, .56, stamp) + at(34, 31, .6, teabag(paper, drink), 12);

export const tea = [
  [
    'tea',
    'tee|tea|tee lose|loose tea|loseblatttee',
    cup(paper, brown) + path('M13 20q11-6 15 0v11', null, 2) +
    turn(8, box(24, 28, 10, 9, 1, green), 27, 28),
  ],
  [
    'teabag',
    'teebeutel|tea bags|tea bag|teefilterbeutel',
    group('translate(-4)', teabag(cream, brown)) + line('M15 22h7') +
    dots([[14, 35], [22, 38], [19, 32]], 1.45, tan),
    -10,
  ],
  ['green-tea', 'grüner tee|green tea|grüntee|sencha', infusion(mint, lime, grain(leaf), 15)],
  [
    'black-tea',
    'schwarzer tee|black tea|schwarztee|assam|earl grey|breakfast tea',
    cup(blue, cocoa) + box(12, 40, 16, 3, 1, blue, 2) + at(19, 31, .32, grain(cream)),
    -4,
  ],
  [
    'mint-tea',
    'pfefferminztee|peppermint tea|minztee|mint tea|pfefferminz tee',
    infusion(cream, leaf, mintLeaf(), -7),
  ],
  ['fruit-tea', 'früchtetee|fruit tea|beerentee|waldfrüchtetee', infusion(pink, berry, berries, 3)],
  ['ginger-tea', 'ingwertee|ginger tea|ingwer tee', infusion(sky, straw, ginger, 17)],
  ['herbal-tea', 'kräutertee|herbal tea|kräuter tee', at(23, 24, .98, steam(green, cream, herb()), -6)],
  [
    'chamomile',
    'kamillentee|chamomile tea|kamillen tee|camomile tea',
    infusion(straw, gold, flower(paper, gold)),
  ],
  [
    'fennel-tea',
    'fencheltee|fennel tea|fenchel anis kümmel',
    steam(
      olive,
      lime,
      line('M5 38 23 14m-7 12L9 8m16 33 12-28M20 17l-1-8M29 33l-4-11M9 33 4 23', green, 5),
    ),
    5,
  ],
  [
    'rooibos',
    'rooibostee|rooibos tea|rooibos|rotbuschtee',
    steam(rust, blush, path('M4 37Q8 3 43 7 37 32 4 37Z', rust, 3.8) + line('M3 42 26 20', ink, 4)),
    3,
  ],
  [
    'matcha',
    'matcha|matcha powder|matchapulver|matcha tee|matcha tea',
    path('M4 22h40q-4 19-20 19T4 22Z', cream) + oval(24, 22, 20, 6, leaf) +
    path('M17 25 24 11l4 2 3-10 5 2-4 9 2 2-5 10Z', tan) +
    line('M23 23l4-9m0 9 5-9', brown, 1.9) + dots([[10, 21], [14, 24], [37, 22]], 1.6, green),
  ],
  [
    'hot-chocolate',
    'kakao|hot chocolate|trinkschokolade|heiße schokolade|hot cocoa',
    cup(red, cocoa) + box(10, 17, 8, 7, 2, paper, 1.8) + box(19, 14, 9, 7, 3, cream, 1.8) +
    line('M13 31h12', cream, 2.8),
  ],
  [
    'marshmallow',
    'marshmallows|marshmallow|mäusespeck',
    turn(16, box(20, 8, 21, 24, 7, blush) + oval(30.5, 11, 10.5, 6, paper), 30, 19) +
    turn(-19, box(8, 19, 21, 22, 6, paper) + oval(18.5, 22, 10.5, 6, blush), 18, 29) +
    line('M15 31l1 5', pink, 3),
  ],
];
