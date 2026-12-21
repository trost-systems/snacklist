import {
  at,
  blush,
  box,
  brown,
  cocoa,
  coral,
  cream,
  dot,
  dots,
  gold,
  ink,
  leaf,
  line,
  orange,
  oval,
  paper,
  path,
  red,
  slate,
  straw,
  tan,
  turn,
  violet,
  wood,
} from './ink.mjs';

import { flower, heart, stars, tray, twist } from './vessels.mjs';
import { coconut, strawberry } from './fruit.mjs';
import { hazel, peanut } from './breakfast.mjs';
import { almond } from './nuts.mjs';
import { chunk } from './cheeses.mjs';

// Render the contents. A familiar shopping term never requires redrawing
// a manufacturer's brand mark, typeface or wrapper.
export const bar = (choc = brown, wrapper = coral) =>
  box(11, 5, 26, 38, 2, choc) +
  line('M24 6v20M12 15h24M12 24h24') + path('M9 29 39 19v24H9Z', wrapper) +
  path('M9 27 39 18v6l-30 9Z', paper, 2.1);
export const egg = (colour) =>
  path('M9 28C9 11 22 1 27 6c13 7 19 36-2 37Q8 44 9 28Z', colour, 3.3) +
  line('M16 21q0-5 5-9', cream, 3.2);
export const bunny = (colour) =>
  path('M12 23C4 6 14-4 23 19 29-8 43 4 33 23c14 25-35 27-21 0Z', colour) +
  dots([[19, 29], [30, 29]], 1.8) + dot(24, 33, 2.4, coral) + line('M14 10l3 6m14 1 2-7', tan, 2.4);
const candyBar = (inside, coat, stamp = '') =>
  box(5, 13, 38, 24, 7, coat) + box(20, 16, 23, 21, 5, inside) +
  path('M5 22q6-8 16-9h16l6 7H23Z', coat) + stamp;
const layers = (edge, centre, top) => chunk(edge, centre, top) + line('M7 25h23m-23 7h23', centre, 3.3);
const ridges = (colour, inside) =>
  [0, 1, 2].map((n) =>
    turn(
      -12,
      box(8 + n * 11, 7, 10, 34, 4, colour) +
        line('M' + (12 + n * 11) + ' 12v15', inside, 2.4),
    )
  ).join('');
const cup = (top, shell) =>
  path('M7 20h34l-4 19H11Z', shell) +
  line('M14 22l3 14m6-12v13m8-13-1 13', ink, 2.1) + oval(24, 20, 17, 11, top);
const ball = (filling, dust) =>
  dot(24, 24, 18, filling, 2.8) +
  dots([[15, 16], [28, 14], [34, 22], [22, 22], [17, 33], [31, 32]], 2.3, dust);
const praline = (colour, top) =>
  cup(colour, brown) + dot(24, 17, 8, top, 2.2) + line('M21 15l3-2', blush, 2.3);
const fingers = (a, b) =>
  box(6, 14, 36, 23, 4, cocoa) + box(6, 9, 36, 22, 4, a) +
  line('M10 15h28m-28 9h28', b, 4.4);
const ginger = path('M7 22Q9 6 23 8 40 4 42 23q2 13-7 16H11Q4 35 7 22Z', brown) +
  line('M13 20q4-6 10-5m6-1 5 5', tan, 2.9) + dots([[13, 27], [24, 32], [34, 27]], 2.7, cream, 1.6);
const hat = path('M9 23Q12-2 36 9l4 15Z', red) + box(7, 18, 34, 9, 4, paper) +
  dot(35, 11, 6, paper, 2.4);
const santa = (colour) =>
  oval(24, 29, 15, 14, colour) + dot(24, 35, 5, cream, 1.8) + dots([[17, 29], [31, 29]], 1.9) + hat;
const blocks = (a, b) =>
  at(17, 17, .59, chunk(a, b, b), -6) + at(32, 25, .61, chunk(a, b, b), 9) +
  at(15, 32, .56, chunk(b, a, a), 2);
const berryMark = at(31, 27, .42, strawberry);
const crunch = dots([[13, 17], [24, 13], [36, 19], [15, 26], [28, 23]], 3.5, tan, 1.9);
export const chocolate = [
  [
    'chocolate',
    'schokolade|chocolate|schoko|schoki|tafel schokolade|chocolate bar|vollmilchschokolade|milchschokolade|milk chocolate|milk chocolate bar|schokolade vollmilch|vollmilch schokolade',
    bar(),
    -11,
  ],
  ['white-chocolate', 'weiße schokolade|white chocolate|schokolade weiß', bar(cream, leaf), 9],
  [
    'dark-chocolate',
    'zartbitterschokolade|dark chocolate|schokolade zartbitter|dunkle schokolade|bitterschokolade',
    bar(cocoa, slate),
    -8,
  ],
  [
    'milk-bar-chocolate',
    'alpenmilchschokolade|alpine milk chocolate|milka|milka schokolade|alpenmilch',
    bar(brown, violet) + at(25, 34, .39, flower(paper)),
    9,
  ],
  [
    'chocolate-squares',
    'schokostücke|chocolate squares|schogetten|schokostückchen',
    blocks(brown, cocoa),
    -13,
  ],
  [
    'chocolate-bar',
    'riegel|candy bar|schokoriegel|chocolate bars',
    candyBar(tan, brown) + line('M24 27h14', cocoa, 3.2),
    -17,
  ],
  ['nut-bar', 'erdnussriegel|peanut bar|snickers', candyBar(wood, cocoa, at(31, 27, .39, peanut)), 11],
  [
    'nougat-bar',
    'nougatriegel|nougat bar|milky way|milkyway',
    candyBar(cream, brown) + line('M25 25h11', tan, 3),
    -13,
  ],
  [
    'caramel-bar',
    'karamellriegel|caramel chocolate bar|mars',
    candyBar(tan, cocoa) + path('M22 22q8-1 18 2v6q-8-4-18-1Z', gold, 1.8),
    11,
  ],
  [
    'coconut-bar',
    'kokosriegel|coconut bar|bounty',
    candyBar(paper, brown, at(31, 26, .42, coconut)),
    -9,
  ],
  ['strawberry-bar', 'erdbeerriegel|strawberry bar|yogurette', candyBar(blush, brown, berryMark), -13],
  ['wafer-bar', 'waffelriegel|chocolate wafer fingers|kitkat|kit kat', ridges(brown, tan), -7],
  ['chocolate-fingers', 'schokofinger|chocolate fingers|duplo', fingers(brown, wood), 10],
  ['crunch-bar', 'knusperriegel|crunch bar|lion', candyBar(wood, brown, crunch), -13],
  [
    'biscuit-bar',
    'keksriegel|chocolate biscuit bar|balisto',
    candyBar(tan, brown) + dots([[26, 25], [31, 33], [37, 25]], 1.9, brown) + line('M12 18v11', wood, 3),
    8,
  ],
  [
    'twin-bar',
    'karamellkekse|caramel fingers|twix',
    box(6, 10, 36, 14, 5, brown) + box(6, 24, 36, 14, 5, cocoa) + line('M12 17h20m-20 13h20', tan, 3.2),
    -16,
  ],
  [
    'filled-bar',
    'gefüllter waffelriegel|filled wafer bar|kinder bueno|bueno',
    layers(brown, cream, wood) + dots([[15, 15], [24, 15], [33, 15]], 5, brown, 1.9),
    9,
  ],
  [
    'wafer-block',
    'haselnusswaffel|hazelnut wafer|hanuta',
    layers(tan, cocoa, straw) + line('M16 14l4-3m5 3 4-3', wood, 2.8),
    -8,
  ],
  [
    'milk-wafer',
    'milchwaffel|milk wafer|knoppers',
    layers(cocoa, cream, tan) + dots([[16, 14], [24, 13], [32, 14]], 1.9, brown),
    -14,
  ],
  [
    'triangles',
    'dreieckschokolade|triangular chocolate|toblerone',
    path('M4 35 13 12l9 23 9-23 12 23v4H4Z', brown) +
    line('M13 17v16m18-16v16', wood, 2.9) + line('M10 36h27', cocoa, 2.7),
    -7,
  ],
  [
    'chocolate-box',
    'schokoladenkonfekt|assorted chocolate|merci|schokoladenmischung',
    tray(red, ridges(brown, straw)),
    -7,
  ],
  [
    'praline',
    'praline|pralines|pralinen|chocolates|bonbon chocolat|chocolate bonbons',
    praline(cocoa, brown),
    -10,
  ],
  ['hazelnut-cup', 'karamellschale|hazelnut caramel cup|toffifee', praline(wood, cocoa), 8],
  [
    'peanut-cups',
    'erdnussbuttercups|peanut butter cups|erdnussbutter cups|peanut butter cup',
    at(18, 18, .74, cup(tan, cocoa), -9) + at(30, 28, .76, cup(brown, cocoa), 13),
  ],
  [
    'truffle',
    'trüffel|truffles|trüffelpralinen|schokotrüffel|chocolate truffles',
    ball(cocoa, brown) + line('M11 22q9-10 15-12', wood, 3),
    7,
  ],
  [
    'hazelnut-ball',
    'haselnusskugel|hazelnut chocolate ball|ferrero rocher|rocher',
    ball(brown, tan) + path('M6 28q17 8 36 0L37 42H10Z', gold) +
    line('M14 32l1 7m9-6v7m9-8-1 7', wood, 2.5),
    9,
  ],
  [
    'coconut-ball',
    'kokoskugel|coconut praline|raffaello|rafaello',
    ball(paper, tan) + at(32, 15, .53, almond, 19),
    -9,
  ],
  [
    'malt-balls',
    'malzkugeln|chocolate malt balls|malteser|maltesers',
    dots([[15, 27], [25, 15], [33, 29]], 10, cocoa, 2.4) + dot(33, 29, 6, tan, 1.8) +
    dots([[16, 22], [22, 12]], 2, tan),
    -8,
  ],
  [
    'clusters',
    'schokoknusper|chocolate clusters|choco crossies|schokocrossies',
    dots([[16, 19], [29, 14], [33, 27], [14, 31], [26, 33]], 9, brown, 2.1) +
    dots([[23, 17], [14, 29], [31, 31]], 4, wood),
    -7,
  ],
  [
    'nougat',
    'nougat|nougat|schnittnougat|nussnougat',
    chunk(wood, brown, tan) + at(29, 15, .53, hazel),
    9,
  ],
  [
    'toffee',
    'toffee|toffee|karamell|karamellbonbons|toffees|caramel',
    twist(wood, tan) + line('M18 18v9', cream, 2.8),
    13,
  ],
  ['fudge', 'weichkaramell|fudge|karamellwürfel', blocks(tan, wood), 8],
  [
    'roasted-almonds',
    'gebrannte mandeln|candied almonds|gebrannte mandel',
    path('M6 15h36L21 43Z', red) + at(17, 14, .51, almond, -20) + at(29, 14, .56, almond, 18) +
    at(25, 24, .4, heart(paper)),
    6,
  ],
  [
    'mallow-dome',
    'schokokuss|chocolate marshmallow dome|schokoküsse|schaumkuss|schaumküsse|schwedenbombe',
    path('M9 34V19C9-2 39-2 39 19v15Z', cocoa) + oval(24, 36, 17, 6, tan) +
    line('M15 22q0-10 9-12', wood, 3.1),
    -10,
  ],
  ['gingerbread', 'lebkuchen|gingerbread|elisenlebkuchen|pfefferkuchen', ginger, -10],
  [
    'dominoes',
    'dominosteine|layered gingerbread cubes|dominostein',
    layers(brown, orange, cocoa) + line('M7 29h23', cream, 2.4),
    7,
  ],
  [
    'advent-calendar',
    'adventskalender|advent calendar|schokokalender',
    box(8, 6, 32, 36, 3, red) + line('M24 7v34M10 23h28') +
    at(16, 14, .28, stars(straw)) + at(31, 32, .29, heart(paper)) +
    dots([[31, 14], [15, 32]], 2.7, cream),
    -9,
  ],
  [
    'santa',
    'weihnachtsmann|chocolate santa|nikolaus|schokonikolaus|schokoweihnachtsmann',
    santa(tan),
    -9,
  ],
  [
    'bunny',
    'osterhase|easter bunny|schokohase|schoko osterhase|schokohasen|chocolate bunny',
    bunny(wood),
    7,
  ],
  [
    'easter-eggs',
    'schokoeier|chocolate eggs|ostereier|schokoei|easter eggs',
    at(16, 23, .71, egg(violet), -17) + at(32, 26, .73, egg(coral), 18) +
    line('M23 27l15 5', cream, 3.6),
  ],
  [
    'surprise-egg',
    'überraschungsei|surprise egg|überraschungseier|ü-ei|kinder überraschung|kinder surprise',
    egg(paper) + path('M10 24q6 6 13 2l7 3 8-4q1 23-22 16Z', red, 2.2) + at(23, 16, .4, stars(gold)),
    11,
  ],
];
