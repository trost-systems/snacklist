import {
  at,
  berry,
  blue,
  blush,
  box,
  brown,
  cocoa,
  cream,
  dot,
  dots,
  gold,
  green,
  grey,
  ink,
  leaf,
  line,
  mint,
  orange,
  oval,
  paper,
  path,
  pink,
  plum,
  red,
  rust,
  sky,
  straw,
  tan,
  turn,
  violet,
  wood,
} from './ink.mjs';

import { bottle, curls, drop, flask, flower, grain, jar, pot, tin, tub, wafer } from './vessels.mjs';
import { berries, citrus, lemon, raspberry, strawberry } from './fruit.mjs';
import { herb } from './herbs.mjs';
import { cup } from './tea.mjs';

export const coffeeBean = (colour = brown) =>
  turn(
    31,
    oval(24, 24, 14, 20, colour, 3.8) +
      line('M24 7C38 21 9 23 24 41', cream, 4),
  );
export const peanut =
  path('M7 17C2 4 24-1 27 11Q28 19 39 23c11 9 0 25-12 20-7-3-7-13-13-14q-9-5-7-12Z', tan, 3.5) +
  line('M14 11l5 8M32 29l4 4', brown, 3.6);
export const hazel = path('M23 4C29 9 43 12 41 27c0 21-33 23-34 2Q4 14 23 4Z', wood, 3.6) +
  line('M15 27q1-9 5-12', straw, 3.3) + path('M10 35q9-9 28 0-5 9-14 8t-14-8Z', tan, 3.6);
export const maple = path('M24 3 30 16l8-5-1 10 8 2-14 11 2 4-9-2-9 2 2-4L3 23l8-3-1-9 9 5Z', red, 3) +
  line('M24 29v15', ink, 3.8);
export const honeycomb = path('M4 23 11 10h13l6 13-6 12H11Zm20-13 12-1 8 14-7 12H24', gold, 3.6) +
  dot(17, 21, 4, cream);
export const pancakes = [33, 25, 17].map((y) => oval(24, y, 20, 9, tan, 3.1)).join('') +
  path('M14 14q12-9 23 1l-4 14q-7 3-6-9Z', wood, 2.4) + box(15, 9, 16, 10, 3, cream, 2.4);
const filter = (outer) =>
  path('M5 10h38L30 39H18Z', outer) + line('M9 17h30m-21 5 4 11m7-11-3 11', tan, 3.2);
const pod = (colour) =>
  path('M8 13h32l-7 24H15Z', colour) + box(4, 8, 40, 9, 3, cream) +
  line('M17 22l2 9', paper, 3);
const jug = (colour, stamp) => path('M16 17q-14-3-10 15l9 1', cream) + flask(colour, wood, stamp);
export const jamJar = (colour, cap, stamp) =>
  jar(colour, cap, stamp) + line('M13 8h4m6 0h3m6 0h2', paper, 3.2);

export const breakfast = [
  [
    'coffee-beans',
    'kaffeebohnen|coffee beans|kaffee bohnen|bohnenkaffee|kaffeebohne|whole bean coffee',
    at(17, 20, .78, coffeeBean(), -9) + at(32, 29, .68, coffeeBean(wood), 17),
  ],
  [
    'espresso',
    'espresso|espresso coffee|espressokaffee',
    oval(24, 36, 19, 6, cream) + at(26, 22, .86, cup(paper, cocoa, coffeeBean())),
    -9,
  ],
  [
    'cappuccino',
    'cappuccino|cappuccino coffee|cappuchino',
    cup(tan, cream) + at(20, 19, .49, curls(paper)) + dots([[17, 16], [22, 19], [15, 21]], 1.3, brown),
    -6,
  ],
  [
    'chai',
    'chai|chai tea|chai latte|masala chai|chai tee',
    cup(straw, wood, flower(red)) + line('M29 20 38 7', ink, 6) + line('M29 20 38 7', rust, 3),
    4,
  ],
  [
    'instant-coffee',
    'instantkaffee|instant coffee|löslicher kaffee|kaffee löslich|kaffee instant|nescafé',
    jar(cocoa, red, cup(red, brown)),
    -6,
  ],
  [
    'coffee-filter',
    'kaffeefilter|coffee filters|filtertüte|filtertüten|kaffee filter|coffee filter|filtertüten 4',
    at(24, 24, .95, filter(cream), -12) + at(25, 19, .41, coffeeBean()),
  ],
  [
    'coffee-pods',
    'kaffeepads|coffee pods|kaffeepad|senseo pads|kaffee pads',
    dot(18, 19, 14, cream, 2.6) + dot(18, 19, 10, brown, 1.9) + dot(30, 29, 14, paper, 2.6) +
    dot(30, 29, 10, wood, 2.1) + line('M25 29l5-4', tan, 2.7),
    -5,
  ],
  [
    'coffee-capsules',
    'kaffeekapseln|coffee capsules|kaffee kapseln|espressokapseln|nespresso|nespresso kapseln',
    at(18, 18, .69, pod(berry), -14) + at(30, 30, .67, pod(leaf), 14),
  ],
  [
    'whitener',
    'kaffeeweißer|coffee whitener|coffee mate|creamer powder',
    flask(paper, blue, coffeeBean()),
    -8,
  ],
  [
    'condensed-milk',
    'kondensmilch|condensed milk|gezuckerte kondensmilch|evaporated milk|sweetened condensed milk',
    tin(grey, sky, drop(paper)),
    6,
  ],
  [
    'spread',
    'aufstrich|spread|brotaufstrich|brotbelag|vegetarischer aufstrich|sandwich spread',
    tub(cream, leaf, herb()),
    -6,
  ],
  [
    'jam',
    'marmelade|jam|fruchtaufstrich|erdbeermarmelade|strawberry jam|erdbeer marmelade|erdbeerkonfitüre|erdbeer konfitüre|erdbeeraufstrich',
    jamJar(red, red, strawberry),
    -8,
  ],
  [
    'preserves',
    'konfitüre|fruit preserves|himbeermarmelade|himbeerkonfitüre|raspberry jam|himbeer marmelade|himbeer konfitüre|himbeeraufstrich|raspberry preserves',
    jamJar(berry, pink, raspberry()),
    6,
  ],
  [
    'marmalade',
    'orangenmarmelade|marmalade|orange marmalade',
    jamJar(orange, leaf, citrus(orange, straw)),
    -6,
  ],
  [
    'jelly-spread',
    'gelee|jelly|johannisbeergelee|traubengelee|grape jelly',
    jamJar(plum, violet, berries),
    8,
  ],
  ['puree', 'mus|fruit puree|fruchtmus|obstmus', pot(blush, orange, curls(straw)), 7],
  ['lemon-curd', 'zitronencreme|lemon curd|zitronenaufstrich', jamJar(straw, gold, lemon), 7],
  [
    'mince-filling',
    'englische früchtemischung|mincemeat|fruit mincemeat',
    jar(brown, straw, berries),
    7,
  ],
  [
    'peanut-butter',
    'erdnussbutter|peanut butter|erdnussmus|peanut spread|erdnusscreme|erdnuss butter|peanutbutter',
    jar(tan, blue, peanut),
    -10,
  ],
  [
    'nut-cream',
    'nusscreme|hazelnut spread|nuss nougat creme|nussmus|haselnusscreme|haselnussmus',
    jar(wood, brown, hazel),
    9,
  ],
  [
    'chocolate-spread',
    'schokocreme|chocolate spread|nutella|schokoaufstrich|schoko creme|nuss-nougat-creme schoko|chocolate hazelnut spread',
    jar(cocoa, paper, wafer(brown)),
    -7,
  ],
  [
    'honey',
    'honig|honey|waldhonig|blütenhonig|bienenhonig|akazienhonig',
    jar(gold, orange, honeycomb) + line('M30 14v5q1 7 4 1v-5', gold, 3.2),
    7,
  ],
  [
    'syrup',
    'sirup|syrup|fruchtsirup|holundersirup|elderflower syrup',
    bottle(berry, straw, drop(red)),
    7,
  ],
  [
    'agave',
    'dicksaft|agave syrup|agavendicksaft|agaven sirup|agavensirup|agave nectar',
    bottle(gold, leaf, grain(mint)),
    -7,
  ],
  ['maple-syrup', 'ahornsirup|maple syrup|ahorn sirup', jug(wood, maple), -9],
  [
    'golden-syrup',
    'zuckerrübensirup|golden syrup|rübenkraut|treacle|molasses|melasse',
    tin(gold, green, drop(gold)),
    9,
  ],
  ['pancake-syrup', 'pfannkuchensirup|pancake syrup|breakfast syrup', jug(brown, pancakes), 8],
];
