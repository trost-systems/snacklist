import {
  at,
  berry,
  box,
  brown,
  cocoa,
  cream,
  dot,
  dots,
  gold,
  green,
  line,
  oval,
  paper,
  path,
  pink,
  red,
  straw,
  tan,
  turn,
  wood,
} from './ink.mjs';

import { bun, loaf } from './bread.mjs';

export const cake = (crust, inside, icing) =>
  path('M5 19 23 9q20 2 20 10v17Q21 39 5 35Z', crust) +
  path('M5 20h27v17H5Z', inside) + path('M5 21 24 9q16 0 19 10l-11 5Z', icing) + line('M7 30h25');
export const muffin = (body, top) =>
  path('M8 21h32l-5 21H13Z', body) + line('M18 29l1 9m5-9v9m6-10-1 10') +
  path('M5 20Q5 10 14 12q4-11 14-6 10-1 10 8 10 4 3 12l-10-1-7 3-10-2Q4 29 5 20Z', top);
export const pancakes = [33, 27, 21, 15].map((y) => oval(24, y, 19, 7, tan, 2.4)).join('') +
  path('M9 15q10-10 27-1l-5 6-1 10q-3 3-6 0v-9l-12-1Z', wood, 1.9) +
  path('m17 9 10-4 5 6-11 4Z', straw, 2.1);
export const donut = (icing = pink) =>
  oval(24, 25, 20, 16, wood) +
  path('M5 26Q3 10 23 8q18 0 21 14-3 9-9 5-6 0-5 5-5 5-9-1-2-4-7-1-8 2-9-4Z', icing) +
  oval(24, 21, 7, 5, cream) + line('M10 19l3-3m5-3 2 2m10-2h3m3 7 3 2m-23 4h2m9 2 2-2', paper, 2.5);
export const croissant = path('M8 39Q-3 23 14 15 13 8 24 8t10 7q16 5 6 24L28 25h-8Z', gold) +
  path('M14 15q4 5 4 13h12q0-9 4-13M6 24l8 3m20 1 9-4') +
  line('M19 14q3-3 8-2', cream, 3.8);
export const spiral = (skin = tan) =>
  oval(24, 26, 19, 16, skin) +
  line('M7 27c6 15 33 8 30-7-4-14-26-8-23 3q2 9 15 3 3-8-6-5', brown, 3.5);
const base = (dough) => path('M4 20v9q0 8 20 8t20-8v-9Z', dough) + oval(24, 20, 20, 10, dough);
const dust = dots([[14, 19], [24, 17], [29, 14], [34, 21], [19, 15], [23, 21]], 1.5, paper);

export const pastries = [
  ['croissant', 'croissant|croissants|buttercroissant|buttercroissants|gipfeli', croissant, 10],
  [
    'brioche',
    'brioche|brioche loaf|brioche buns',
    path('M6 22q0-12 8-11 5-9 15-3 13-1 13 14l-3 16H9Z', gold) +
    path('M7 25l2 14h30l2-14q-15 6-34 0Z', wood) +
    line('M14 11q6 5 4 14M29 8q5 7 2 17') + line('M21 13l1 5m12-5 2 4', cream, 2.7),
    -8,
  ],
  [
    'plait',
    'hefezopf|braided bread|zopf|butterzopf|challah|plaited loaf',
    at(
      25,
      23,
      .94,
      [0, 1, 2].map((i) => turn(-26, oval(15 + i * 9, 19, 9, 13, gold), 15 + i * 9, 19)).join('') +
        [0, 1, 2].map((i) =>
          turn(32, oval(15 + i * 9, 29, 8, 13, tan), 15 + i * 9, 29) +
          line(`M${12 + i * 9} 30l4-6`, cream, 3)
        ).join(''),
      -26,
    ),
  ],
  [
    'berliner',
    'berliner|jam doughnut|krapfen|kreppel|jam donut|jam donuts|jelly donut|jelly doughnut',
    bun(wood) + path('M6 21q3-11 19-11 13 0 17 10H31l-6 5-8-5Z', paper, 2) + dot(33, 28, 4, berry, 1.9),
    -8,
  ],
  [
    'quark-balls',
    'quarkbällchen|quark doughnuts|quark balls',
    dots([[24, 17], [14.5, 31], [33, 31]], 10.7, wood, 2.4) +
    dots(
      [[19, 15], [25, 10], [28, 14], [15, 26], [8, 30], [13, 33], [31, 31], [30, 25], [36, 26], [
        36,
        35,
      ]],
      1.6,
      paper,
    ),
  ],
  ['donut', 'donut|doughnut|donuts', donut(), 14],
  [
    'american',
    'amerikaner|black and white cookie|black and white cookies',
    oval(24, 26, 20, 16, tan) + oval(24, 23, 19, 15, paper) + path('M24 8q20 0 19 15t-19 15Z', cocoa),
    -20,
  ],
  [
    'brownie',
    'brownie|brownies',
    path('M5 18 18 8h25v22L31 40H5Z', cocoa) + path('M5 18 18 8h25L31 18Z', brown) + line('M31 18v22') +
    path('m15 17 4-4 7-1 2-4m-6 5v4m-6 4-4 6m6 11 2-8 10-1', null, 2) +
    dots([[24, 24], [12, 33], [26, 35]], 1.6, tan),
    -7,
  ],
  [
    'cinnamon',
    'schnecke|cinnamon rolls|zimtschnecke|zimtschnecken|cinnamon roll|zimt schnecke|cinnamon bun',
    spiral() + line('m10 30 9-15m-4 19 9-22m-3 22 9-22m-4 20 8-15', cream, 2.2),
    -11,
  ],
  [
    'franz',
    'franzbrötchen|hamburg cinnamon bun|franzbroetchen',
    path('M6 12q10-5 18 6 7-9 18-6l1 24q-9 2-19-5-7 7-19 5Z', tan) +
    line('M10 18q3-2 9 5t-9 8m5-5-6-1M38 18q-8 0-8 7t8 5m-6-6 6 1M24 21v9', brown, 3.1),
    -13,
  ],
  [
    'danish',
    'plunder|danish pastries|plundergebäck|danish pastry',
    path('M5 24 23 4l21 20-20 20Z', gold) + path('M13 18q8-11 14-3l11 9-14 12-10-5Z', cream, 2.2) +
    dot(25, 24, 7, berry, 2) + path('M5 24q9-2 13 4l6 16Zm39 0q-10 4-22-20Z', tan),
  ],
  [
    'pastry',
    'teilchen|pastry|süße teilchen|pastries',
    box(6, 10, 36, 29, 7, wood) + box(10, 14, 28, 21, 5, cream) +
    dots([[16, 22], [23, 28], [31, 21]], 4, berry, 1.8) + line('M13 12l18 25M25 12l13 17', tan, 4),
    -12,
  ],
  [
    'buchteln',
    'rohrnudel|sweet yeast buns|buchteln|rohrnudeln|buchtel',
    [14, 32].map((x) => box(x - 10, 15, 20, 24, 7, tan)).join('') + box(12, 9, 23, 26, 8, gold) +
    dust + line('M18 33h11', wood, 2.6),
    -10,
  ],
  [
    'stollen',
    'stollen|stollen|christstollen|fruit loaf',
    path('M5 27Q16 3 37 10l6 13-9 15H5Z', wood) +
    path('M5 27Q12 10 24 15L36 9q6 0 7 8-9 11-16 7Z', paper) +
    path('M5 37Q3 21 17 22q16-2 15 15Z', tan) + dots([[11, 31], [19, 27], [24, 32]], 2, berry),
    -10,
  ],
  [
    'strawberry-cake',
    'torte|layer cake|sahnetorte|erdbeertorte|birthday cake|geburtstagstorte|strawberry cake|strawberry gateau|erdbeerkuchen|strawberry layer cake',
    cake(tan, paper, pink) + line('M8 31h22', berry, 4) + dot(29, 12, 5, red, 2.2) +
    line('M29 9l2-5', green, 2.5),
    4,
  ],
  [
    'cake',
    'kuchen|cake|sponge cake|rührkuchen',
    path('M4 31Q6 10 24 10t20 21q-2 9-20 9T4 31Z', tan) +
    path('M8 20q4-11 16-11t16 12q-6 0-7 5-2 5-6 0-1-5-5 0-3 7-6 0-1-6-8-6Z', paper) +
    oval(24, 14, 6, 3, brown, 2) + line('M11 28v6m25-6v5m-13-1v6'),
  ],
  [
    'cheesecake',
    'käsekuchen|cheesecake|cheese cake|käsesahnekuchen',
    path('M4 26Q20 11 39 9q4 6 4 23-19 9-39 6Z', wood) +
    path('m4 23 37-8 1 12q-15 9-38 7Z', cream) + path('M4 23 28 8q11 0 15 11-16 7-39 4Z', straw) +
    line('M21 17l7-5', paper, 3),
    -5,
  ],
  [
    'marble',
    'marmorkuchen|marble cake|marmorgugelhupf',
    loaf(brown, tan) + path('M6 25q8-15 13-5t10 2v12q-8 7-13-2t-10 4Z', cocoa, 0) +
    line('M9 26q6-7 10 1t9 3', cream, 2.6),
    5,
  ],
  [
    'crumb-cake',
    'streuselkuchen|crumb cake|streusel cake',
    cake(brown, tan, cream) + dots([[17, 18], [23, 15], [28, 19], [34, 14], [37, 17]], 2.5, wood, 1.1) +
    line('M7 30h24', berry, 2.8),
    -10,
  ],
  [
    'sponge-base',
    'biskuitboden|sponge cake base|tortenboden|biskuitböden|tortenböden|flan base',
    base(tan) + oval(24, 20, 15, 6, cream, 2.1) +
    dots([[17, 21], [22, 18], [28, 22], [32, 19]], 1.4, wood),
    -7,
  ],
  [
    'muffin',
    'muffin|muffins',
    muffin(gold, tan) + dots([[12, 20], [21, 13], [25, 22], [32, 16], [36, 20]], 2.25, cocoa),
    -8,
  ],
  ['pancakes', 'pfannkuchen|pancakes|eierkuchen|palatschinken|pancake', pancakes, 4],
  [
    'crumpet',
    'crumpets|crumpet',
    base(tan) +
    dots([[11, 21], [16, 16], [21, 20], [27, 14], [24, 25], [30, 19], [34, 23], [16, 24]], 1.9, brown),
    -15,
  ],
  [
    'scones',
    'scones|scone',
    bun(wood) + path('M7 28q12 4 18-1 10-4 16 1l-1 5q-11 6-31 0Z', berry) +
    path('M6 23q7-6 18-1 5 2 15-1l3 5q-8 0-16 4-5 3-20-2Z', paper) + dust,
    9,
  ],
  [
    'mince-pies',
    'mince pies|mince pie',
    path('M5 18h38l-6 20q-11 4-25 0Z', tan) + oval(24, 18, 19, 10, cocoa) +
    path('M23 10 28 15l10 1-7 4 1 5-9-3-7 3 1-6-7-3 10-1Z', straw, 1.7) +
    line('M16 31l1 5m7-5v7m8-7-1 5'),
    -8,
  ],
  [
    'banana-bread',
    'bananenbrot|banana bread',
    loaf(wood, tan) + path('M12 32q12 1 6-14h5q9 18-11 17Z', straw, 1.9) +
    dots([[12, 20], [25, 37], [15, 26]], 1.55, brown),
    8,
  ],
];
