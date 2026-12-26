import {
  at,
  blush,
  box,
  brown,
  cocoa,
  cream,
  dot,
  dots,
  gold,
  green,
  leaf,
  line,
  orange,
  paper,
  path,
  pink,
  red,
  straw,
  tan,
  violet,
  wood,
} from './ink.mjs';

import { hazel } from './breakfast.mjs';
import { pumpkin } from './vegetables.mjs';
import { chunk } from './cheeses.mjs';
import { apple } from './staples.mjs';
import { bun, loaf } from './bread.mjs';
import { cake, croissant, muffin } from './pastries.mjs';
import { cold } from './frozen.mjs';
const fruitLoaf = loaf(wood, cream) +
  dots([[13, 17], [24, 18], [17, 25], [11, 35], [24, 33]], 2.5, cocoa);
const swissBun = (shade) =>
  bun(shade) + line('M23 11q-5 12 0 24', brown, 3.8) +
  line('M15 16q-6 7-4 10m19-8 3 6', cream, 3.2);
const strudel = (filling, detail) =>
  path('M7 17Q21 5 31 8q12 2 12 23L24 40 7 28Z', gold) +
  path('M4 23q0-9 10-10 15-1 16 24H4Z', tan) +
  path('M8 24q3-14 14-1l3 9H8Z', filling, 2) + line('M22 9l8 6m1-5 7 6', paper, 3) + detail;
const fruit = dots([[13, 24], [19, 28]], 2.7, brown);
const carrot = path('M7 12Q8 4 19 8l23 25-7 6Z', orange, 3.5) +
  line('M12 12 4 5m9 6L14 3M10 14 2 16', green, 5.3);
const icing = line('M9 33Q4 19 14 17t11-5q13 0 9 10t6 12', paper, 4.5);
const hotCross = bun(wood) + line('M9 22q16-10 30 1M23 11q-4 7 1 19', cream, 3.8) +
  dots([[17, 15], [30, 23], [16, 26]], 1.8, brown);
const teaBiscuit = dot(24, 24, 18, tan, 2.7) + dot(24, 24, 14, wood, 1.9) +
  dots([[18, 18], [30, 18], [18, 30], [30, 30], [24, 24]], 1.8, cream);
const spiced = (shade) =>
  box(10, 6, 28, 36, 4, shade, 2.8) +
  line('M16 12h16v24H16Z', tan, 2.4) +
  dots([[20, 18], [28, 18], [24, 27], [21, 32], [28, 32]], 1.6, straw);
const biscuitStar = path('M24 5 31 16 43 20 33 31 34 43 24 37 10 43 13 29 4 20 17 16Z', gold) +
  dot(24, 24, 6, orange, 2.2) + dots([[24, 14], [14, 22], [34, 22], [18, 34], [29, 34]], 1.7, brown);
const figRoll = box(6, 9, 36, 30, 3, wood, 3) + path('M6 17 16 9h26l-8 10H6Z', straw, 2.6) +
  box(6, 19, 29, 20, 3, tan, 2.4) + box(10, 23, 21, 12, 4, cocoa, 2);
const ginger = chunk(brown, cocoa, wood) + dots([[10, 24], [23, 31], [17, 36], [32, 20]], 1.6, cream);
const treeCake = path('M6 34 17 12l18-6 8 24-19 10Z', cocoa, 3) + path('M7 34 17 14l8 24Z', cream, 2.2) +
  line('M14 24l6 1m-9 4 11 2', wood, 3);
export const pastrycase = [
  [
    'raisin-bread',
    'Rosinenbrot|Raisin bread|rosinen brot|rosinenstuten|korinthenbrot|raisin loaf|cinnamon raisin bread',
    fruitLoaf,
    7,
  ],
  [
    'dark-bread',
    'Dunkles Brot|Dark bread|dunkelbrot|brot dunkel|dunkler laib|brown bread|dark rye bread',
    loaf(cocoa, brown) + line('M11 18l6-3m-6 13 6-2m4 8 4-5', tan, 3.3),
    -7,
  ],
  ['weggli', 'Weggli|Swiss milk roll|milchweggli|schoggiweggli|swiss milk bun', swissBun(gold), -11],
  [
    'buerli',
    'Bürli|Swiss crusty rolls|paar bürli|doppelbürli|st galler bürli|swiss crusty roll',
    at(17, 19, .68, swissBun(wood), 17) + at(29, 29, .68, swissBun(tan), 20),
  ],
  [
    'cross-buns',
    'Kreuzbrötchen|Hot cross buns|osterbrötchen|karfreitagsbrötchen|hot cross bun',
    at(19, 17, .75, hotCross, -12) + at(29, 31, .7, hotCross, 9),
  ],
  [
    'pretzel-croissant',
    'Laugenhörnchen|Pretzel croissant|laugencroissant|laugencroissants|laugen gipfel|laugengipfel|laugen croissant|pretzel croissants',
    path('M7 37Q-1 13 21 9q20-2 21 27L27 25h-9Z', brown) + line('M13 13l5 13m15-14-6 14') +
    line('M11 25l2-3m8-6h5m8 5 3 2', paper, 3.4),
    7,
  ],
  [
    'nut-croissant',
    'Nussgipfel|Nut croissant|nussgipfeli|nusshörnchen|nusscroissant|haselnusscroissant|hazelnut croissant',
    croissant + icing + at(28, 29, .47, hazel),
    -5,
  ],
  [
    'apple-strudel',
    'Apfelstrudel|Apple strudel|strudel|apfel strudel|apfelstrudel frisch|wiener apfelstrudel|apple pastry',
    strudel(straw, fruit) + at(34, 30, .49, apple(leaf)),
    -7,
  ],
  [
    'curd-strudel',
    'Topfenstrudel|Quark strudel|quarkstrudel|topfen strudel|rahmstrudel|curd strudel|cream cheese strudel',
    strudel(paper, dots([[15, 25], [20, 30]], 1.9, wood)) + line('M12 13q10-2 15 7', paper, 3.6),
    7,
  ],
  [
    'strudel-frozen',
    'TK-Strudel|Frozen strudel|tk apfelstrudel|strudel tk|apfelstrudel tk|tiefkühlstrudel|tiefkühlapfelstrudel|frozen apple strudel',
    cold(cream, strudel(straw, fruit)),
    -7,
  ],
  [
    'pumpkin-pie',
    'Kürbiskuchen|Pumpkin pie|kürbis pie|pumpkin tart|pumpkin cake',
    cake(wood, orange, straw) + at(23, 16, .47, pumpkin()),
    -6,
  ],
  [
    'carrot-cake',
    'Karottenkuchen|Carrot cake|möhrenkuchen|rüblikuchen|karotten kuchen|rüeblikuchen|rüeblitorte|rüblitorte|karottentorte|möhrentorte',
    cake(tan, wood, paper) + at(25, 14, .5, carrot, -27),
    6,
  ],
  [
    'cupcake',
    'Cupcakes|Cupcakes|cupcake|cup cakes|cup cake',
    at(24, 25, .89, muffin(violet, blush)) + line('M13 17q8-11 20 1', pink, 3) +
    dot(24, 9, 4.8, red, 2.4),
    -7,
  ],
  [
    'fig-rolls',
    'Feigenkekse|Fig rolls|feigenplätzchen|fig roll|fig bars|fig cookies',
    at(17, 17, .65, figRoll, 11) + at(29, 30, .72, figRoll, -9),
  ],
  [
    'digestive',
    'Digestive-Kekse|Digestive biscuits|digestive kekse|digestives|digestive biscuit|digestive cookies|wheatmeal biscuits',
    at(18, 19, .72, teaBiscuit, -11) + at(29, 29, .77, teaBiscuit, 11),
  ],
  [
    'printen',
    'Printen|Spiced Aachen biscuits|aachener printen|aachener printe|printe|kräuterprinten|aachener kräuterprinten|aachen gingerbread',
    at(16, 21, .78, spiced(brown), -15) + at(31, 26, .8, spiced(cocoa), 8),
  ],
  [
    'ginger-cubes',
    'Magenbrot|Spiced gingerbread bites|basler magenbrot|schweizer magenbrot|magen brot',
    at(16, 17, .58, ginger, -12) + at(32, 19, .57, ginger, 17) + at(23, 31, .69, ginger, 5),
  ],
  [
    'tree-cake',
    'Baumkuchenspitzen|Layered cake bites|baumkuchen spitzen|baumkuchenecken|baumkuchen|baumkuchen ecken|baumkuchen bites',
    at(15, 18, .62, treeCake, -13) + at(29, 29, .77, treeCake, 12),
  ],
  [
    'butter-stars',
    'Butterplätzchen|Cut-out butter cookies|platzerl|butterplätzle|butterplaetzchen|ausstecherle|ausstechplätzchen|butter stars|homemade butter cookies|cutout cookies',
    at(21, 19, .79, biscuitStar, 15) + at(32, 31, .6, biscuitStar, -11),
  ],
];
