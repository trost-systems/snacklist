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
  orange,
  oval,
  paper,
  path,
  red,
  sky,
  straw,
  tan,
  turn,
  wood,
} from './ink.mjs';

import { grain, packet, stars, wafer } from './vessels.mjs';
import { pretzel } from './bread.mjs';
import { peanut } from './breakfast.mjs';
import { chili } from './vegetables.mjs';

export const cookie = (colour = tan, filling = cocoa) =>
  dot(24, 24, 18, colour, 2.7) +
  dots([[14, 17], [25, 12], [34, 23], [21, 27], [28, 34], [13, 31]], 2.6, filling) +
  dot(24, 20, 1.9, filling);
export const biscuit = (colour) =>
  box(6, 10, 36, 28, 5, colour) + box(10, 14, 28, 20, 4, colour, 1.9) +
  dots([[16, 20], [24, 20], [32, 20], [16, 28], [24, 28], [32, 28]], 1.65, brown);
export const chip = path('M7 17C12 3 28 3 34 12q14 9 3 23Q18 53 7 28Z', straw, 3.8) +
  line('M15 17q-3 10 5 17m3-21q-5 10 6 16m2-12 3 6', gold, 3.2);
export const cracker = box(8, 8, 32, 32, 6, tan) +
  dots([[15, 15], [33, 15], [33, 33], [15, 33], [24, 24]], 1.9, brown) +
  line('M9 24h5m21 0h4m-15-9V9m0 25v6', cream, 2.8);
export const triangle = path('M5 36 21 7q4-6 7 0l15 29q4 6-5 6H11q-10 0-6-6Z', gold, 3.5) +
  dots([[23, 18], [17, 28], [27, 33], [31, 25]], 2.1, brown);
const salted = (colour) =>
  pretzel(colour) + dots([[15, 16], [32, 14], [23, 33], [16, 30], [36, 23]], 1.5, paper);
const stack = (top, filling) =>
  box(7, 19, 34, 21, 9, top) + box(7, 23, 34, 10, 4, filling) +
  oval(24, 18, 17, 11, top) + dots([[14, 17], [21, 13], [25, 21], [33, 18]], 1.8, filling);
const kernel = (colour) =>
  path('M10 24q-6-15 9-15 11-13 18 2 15 1 4 17 2 17-17 10Q5 50 4 31Z', colour, 3.3) +
  line('M18 16q-2 12 13 9', gold, 3.6);
const rolled = (colour, surface) =>
  box(5, 14, 38, 20, 8, colour) + line('M16 15v18m18-18v18') +
  dot(24, 24, 8, surface, 2.1);
const bars = (colour, crust) =>
  turn(
    -5,
    box(6, 13, 35, 23, 4, crust) + box(6, 13, 35, 18, 3, colour) +
      line('M14 20l5 4m4-6-1 6m5 1 6-6', crust, 3.1),
  );
const finger = (colour) =>
  box(5, 16, 38, 16, 8, colour) + dots([[12, 21], [18, 26], [28, 20], [35, 25]], 1.7, cream);
const sticks = (colour) =>
  [-25, -7, 11, 28].map((n, i) =>
    turn(n, box(21, 5, 6, 38, 3, colour) + dot(24, 12 + i * 3, 1.4, paper), 24, 32)
  ).join('');
const flip = path('M5 21C9 6 31-4 42 17q4 14-8 16-6 0-7-10Q21 15 15 29 5 35 5 21Z', orange, 3.4) +
  line('M16 14l6-3', straw, 3.5);
const ear = (fill) =>
  dots([[11, 11], [37, 11]], 8, fill, 3.4) + dot(24, 25, 18, fill, 3.5) +
  dots([[17, 21], [31, 21]], 2.6) + oval(24, 30, 6, 4, brown, 1.8);
const rusks = path('M8 16q-8-7 0-10h11q6 0 2 11l-1 19q4 6-7 6t-6-7Z', straw) +
  line('M12 14v16', cream, 3.1);
const sleeve = (colour) =>
  path('M7 16h33l-4 26H12Z', colour) + path('M14 18h6l1 23h-4Zm13 0h6l-3 23h-5Z', paper, 0);
const baked = (colour) => path('M7 8h34v32H7Z', colour) + line('M11 13h26m-26 22h26', tan, 2.6);
export const snacks = [
  [
    'snack',
    'snack|snacks|knabberzeug|knabbereien|snacks salzig|salty snacks',
    packet(orange, red, salted(tan)),
    -9,
  ],
  [
    'crisps',
    'chips|crisps|chipstüte|kartoffelchips|potato chips|tüte chips|paprikachips|kartoffel chips',
    packet(red, straw, chip),
    9,
  ],
  [
    'paprika-crisps',
    'chips paprika|paprika crisps|paprika chips',
    packet(red, orange, chip) + at(32, 32, .43, chili),
    -7,
  ],
  [
    'nachos',
    'nachos|nachos|nacho|käsenachos',
    at(17, 21, .7, triangle, -18) + at(29, 23, .76, triangle, 25) +
    path('M18 28q2-9 10-5 3-5 8 3l-5 11Z', straw, 2),
    -4,
  ],
  [
    'tortilla-chips',
    'tortilla chips|tortilla chips|tortillachips|corn chips|maischips',
    packet(orange, green, triangle),
    -11,
  ],
  [
    'peanut-puffs',
    'flips|peanut puffs|erdnussflips|erdnuss flips|maissnack',
    packet(straw, red, flip) + at(34, 31, .46, peanut),
    8,
  ],
  [
    'bear-crisps',
    'bärenchips|bear crisps|pombär|pom bär|pom-bär|bear chips',
    packet(gold, red, ear(tan)),
    -6,
  ],
  [
    'popcorn',
    'popcorn|popcorn|popkorn|kinopopcorn',
    sleeve(red) + at(14, 15, .53, kernel(straw)) + at(28, 13, .52, kernel(cream)) +
    at(36, 18, .38, kernel(straw)),
    7,
  ],
  [
    'pretzels',
    'salzbrezel|pretzels|salzbrezeln|mini brezeln|mini pretzels|salted pretzels',
    at(17, 18, .67, salted(wood), -18) + at(31, 30, .66, salted(brown), 14),
  ],
  [
    'pretzel-sticks',
    'salzstangen|pretzel sticks|salzstange|salzstangerl|salzstängel|soletti',
    sticks(wood),
    -3,
  ],
  [
    'crackers',
    'cracker|crackers|salzcracker|crackern|salzgebäck',
    at(21, 20, .8, cracker, -15) + at(27, 28, .8, cracker, 11),
  ],
  [
    'rice-cakes',
    'reiswaffeln|rice cakes|reiswaffel|rice cake|naturreiswaffeln',
    oval(24, 32, 18, 9, tan) + oval(24, 25, 18, 9, cream) + oval(24, 18, 18, 9, paper) +
    dots([[14, 16], [20, 20], [26, 13], [32, 17], [27, 23]], 1.8, tan),
    -17,
  ],
  [
    'oat-bar',
    'müsliriegel|granola bars|granola bar|muesli bars|haferriegel|granolariegel|granola riegel',
    bars(tan, brown) + dots([[14, 25], [27, 19], [32, 25]], 2.5, berry),
    -14,
  ],
  [
    'cereal-bar',
    'getreideriegel|cereal bars|cereal bar|corny|schoko müsliriegel',
    bars(straw, wood) + path('M7 35 24 11H7Z', sky),
    9,
  ],
  ['biscuits', 'keks|biscuits|kekse|plätzchen|biscuit|gebäck|teegebäck', biscuit(tan), -19],
  [
    'butter-biscuits',
    'butterkekse|butter biscuits|butterkeks|butter cookies|leibniz',
    at(21, 19, .89, biscuit(straw), -9) + at(27, 28, .88, biscuit(tan), 12),
  ],
  [
    'choc-chip-cookie',
    'cookies|cookies|cookie|chocolate chip cookies|chocolate chip cookie|schokocookies',
    cookie(),
    -9,
  ],
  [
    'chocolate-biscuits',
    'schokokekse|chocolate biscuits|schokokeks|schokoladenkekse|chocolate cookies',
    cookie(brown, tan) + path('M8 30Q17 44 31 40l3-10Z', cocoa),
    -9,
  ],
  [
    'shortbread',
    'mürbeteigkekse|shortbread|mürbeteigplätzchen',
    at(19, 17, .83, finger(cream), -17) + at(28, 30, .84, finger(straw), -17),
  ],
  [
    'spelt-biscuits',
    'dinkelkekse|spelt biscuits|dinkelkeks',
    biscuit(straw) + at(22, 22, .55, grain(wood)),
    13,
  ],
  [
    'wholegrain-biscuits',
    'vollkornkekse|wholegrain biscuits|vollkornkeks',
    cookie(wood, tan) + at(24, 24, .6, grain(straw)),
    9,
  ],
  [
    'double-biscuits',
    'doppelkekse|sandwich cookies|doppelkeks|doppelkakao|sandwich biscuits',
    stack(tan, cocoa),
    -11,
  ],
  [
    'biscuits-roll',
    'keksrolle|sandwich biscuit roll|prinzenrolle|prinzen rolle',
    rolled(sky, tan) + at(14, 30, .51, stack(tan, brown)),
    -17,
  ],
  [
    'cocoa-sandwich',
    'kakao doppelkekse|chocolate sandwich cookies|oreo|oreos|oreo kekse',
    stack(cocoa, paper),
    10,
  ],
  [
    'speculoos',
    'spekulatius|speculoos|speculaas|gewürzspekulatius|lotus kekse',
    baked(wood) + at(24, 23, .55, stars(tan)),
    11,
  ],
  [
    'letter-biscuits',
    'russisch brot|alphabet cookies|buchstabenkekse',
    path('M6 38 15 9h8l10 29h-8l-1-5h-9l-2 5Zm11-12h5l-3-9Z', brown) +
    dot(33, 18, 10, wood, 2.4) + dot(33, 18, 4, cream, 2.2),
    -9,
  ],
  [
    'ladyfingers',
    'löffelbiskuit|ladyfingers|löffelbiskuits|biskotten|sponge fingers|savoiardi',
    at(27, 24, .9, rusks, -8) + at(41, 24, .9, rusks, 5),
    -11,
  ],
  [
    'wafer',
    'waffel|wafers|waffeln|wafer biscuits|eiswaffeln|neapolitaner|wafer',
    at(18, 21, .72, wafer(tan), -10) + at(30, 27, .69, wafer(straw), 13),
  ],
  [
    'waffles',
    'frische waffeln|waffles|belgische waffeln|belgische waffel|waffle|belgian waffles',
    at(24, 24, .92, wafer(gold), 9) + box(17, 17, 14, 14, 3, cream),
  ],
];
