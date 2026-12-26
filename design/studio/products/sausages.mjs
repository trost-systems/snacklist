import {
  at,
  berry,
  blush,
  box,
  brown,
  cocoa,
  coral,
  cream,
  dot,
  dots,
  green,
  grey,
  ink,
  leaf,
  line,
  olive,
  orange,
  oval,
  paper,
  path,
  pink,
  red,
  rust,
  steel,
  straw,
  tan,
  turn,
  wood,
} from './ink.mjs';

import { plate, tin, tray, tub } from './vessels.mjs';
import { chunk } from './cheeses.mjs';
import { herb } from './herbs.mjs';
import { medallion, slices } from './cuts.mjs';

export const burger = path('M7 23C2 4 43-3 42 23Z', tan) +
  dots([[19, 14], [25, 10], [31, 15]], 1.5, brown) +
  path('M6 30h36q1 11-7 11H13Q5 41 6 30Z', tan) + box(5, 24, 38, 10, 5, brown) +
  path('M7 22h34l-8 9-14-6-4 3Z', straw) + path('M6 19h36q6 9-7 6-7-4-10 0t-10-1q-11 5-9-5Z', leaf);
export const sausage = (skin = rust) =>
  path('M8 28 4 23l10-4m23 9 6-5-7-5', skin) +
  path('M9 29C-3 2 50-2 40 27Q35 39 29 28q-6-23-10 0-5 12-10 1Z', skin) +
  line('M14 18q3-5 11-5', blush, 2.7);
export const hotdog = path('M6 25C3 8 44 5 42 25v6H6Z', tan) +
  box(4, 17, 40, 14, 7, rust) + path('M7 27q1-5 17-4t17 5l-1 6q0 9-32 4Z', straw) +
  line('M10 22l6-3 6 3 6-3 7 3', straw, 2.8);
export const salami = (skin = brown, cut = red) =>
  path('M4 13l7 3V9l6 1 1 9L9 22Z', cream) +
  box(10, 12, 29, 25, 11, skin) + oval(33, 24, 10, 13, cut) +
  dots([[29, 20], [37, 23], [32, 29]], 2, cream);
export const pepperoni = dot(24, 24, 17, red, 2.6) +
  dots([[14, 23], [30, 15], [24, 28], [33, 28], [21, 16], [19, 35]], 2.6, cream);
export const link = (colour) =>
  path('M7 35q-8-7 0-12 3-10 20-16 17-5 16 6Q45 21 32 22 17 26 7 35Z', colour) +
  line('M13 21q4-6 15-9', cream, 2.4);
const pair = (colour) => at(21, 19, .84, link(colour)) + at(28, 31, .82, link(colour));
const sticks = (colour, n = 3) =>
  Array.from({ length: n }, (_, i) =>
    turn(
      (i - 1) * 11,
      box(12 + 9 * i, 8, 7, 33, 3, colour) +
        line('M' + (15 + 9 * i) + ' 5v4', ink, 2.4),
    )).join('');
const meatRoll = (skin = tan) =>
  path('M14 14C28-2 46 12 38 25L27 43 9 35Z', skin) +
  path('M8 34 12 15q5-6 10-1l6 15-6 10Z', cream) +
  path('M18 18q4-10 11-7l9 10-5 10Z', brown) + path('M9 21q4-12 10-1l6 9Z', leaf) +
  dot(20, 15, 4, red, 2);
const luncheon = (skin, cut) =>
  path('M4 24Q7 6 18 11h15q11 6 10 16-2 12-13 12H14Q4 38 4 24Z', skin) + oval(31, 25, 12, 14, cut);
const streaks = (colour) => line('M12 25l6 7m3-8 5 6m8-11 5 4', colour, 3.8);

export const sausages = [
  ['burger', 'burger|burger|hamburger|cheeseburger|hamburgers|burgers', burger, -5],
  [
    'patties',
    'patty|burger patty|patties|burger patties|burgerpatties|burger pattys|burgerpatty|hamburger patties',
    at(23, 29, .92, medallion(brown, rust)) + at(24, 18, .86, medallion(cocoa, brown)) +
    line('M16 17l4-7m3 8 6-9m0 10 5-6', ink, 2.5),
    -7,
  ],
  [
    'wrap-kebab',
    'döner|doner kebab|döner kebab|dönerfleisch|dürüm|döner kebap|kebab|kebap',
    meatRoll(),
    9,
  ],
  [
    'gyros',
    'gyros|gyros meat|gyro',
    plate(straw, slices(wood, brown), .82) + dots([[18, 16], [28, 22]], 4, blush, 1.9) +
    at(32, 14, .48, herb()),
    -9,
  ],
  [
    'cevapcici',
    'cevapcici|cevapi|ćevapčići|ćevapi',
    [0, 1, 2].map((n) =>
      turn(
        -17,
        box(8 + n * 11, 10, 10, 28, 5, wood) + dots([[13 + n * 11, 17], [12 + n * 11, 30]], 1.7, brown),
      )
    ).join(''),
  ],
  [
    'cold-cuts',
    'aufschnitt|cold cuts|wurstaufschnitt|lunch meat|deli meat|wurstwaren',
    tray(
      straw,
      at(15, 21, .79, pepperoni) + at(29, 25, .82, dot(24, 24, 17, pink, 3)) +
        at(38, 28, .76, dot(24, 24, 17, blush, 3)),
    ),
    -12,
  ],
  [
    'ham',
    'schinken|ham|kochschinken|hinterschinken|cooked ham|schinkenscheiben',
    slices(blush, coral),
    -9,
  ],
  [
    'prosciutto',
    'prosciutto|parma ham|parmaschinken|serrano|serranoschinken|roher schinken|rohschinken',
    turn(12, slices(coral, cream)) + at(23, 14, .5, herb()),
    6,
  ],
  [
    'pastrami',
    'pastrami|beef pastrami|pastrami aufschnitt',
    slices(berry, tan) + dots([[15, 16], [28, 22], [37, 25]], 1.7, cocoa),
    -5,
  ],
  [
    'corned-beef',
    'corned beef|canned corned beef|cornedbeef',
    tin(grey, red, chunk(coral, berry, blush)) + box(35, 12, 7, 14, 3, steel),
    -10,
  ],
  [
    'aspic',
    'sülze|aspic|fleischsülze|sülzwurst',
    chunk(cream, tan, straw) + streaks(coral) + dots([[13, 31], [25, 25], [24, 14]], 1.8, olive),
    -13,
  ],
  [
    'meat-loaf',
    'fleischkäse|leberkäse|leberkaese|fleischkaese|leberkäs|leberkas|bavarian meat loaf',
    chunk(blush, rust, brown) + line('M11 20h18', coral, 3) +
    dots([[11, 26], [18, 33], [24, 28]], 1.7, coral),
    -10,
  ],
  [
    'liver-sausage',
    'leberwurst|liver sausage|liverwurst|kalbsleberwurst|braunschweiger',
    salami(wood, tan) + line('M13 29l8-10', orange, 3.5),
    21,
  ],
  [
    'spread-sausage',
    'teewurst|smoked sausage spread|rügenwalder teewurst',
    tub(blush, berry, sausage(rust)),
    -8,
  ],
  [
    'lyon',
    'lyoner|lyoner sausage|lyoner wurst|bologna',
    luncheon(rust, blush) + line('M11 17h9', tan, 3),
    -16,
  ],
  [
    'mortadella',
    'mortadella|italian mortadella',
    luncheon(coral, pink) + dots([[26, 20], [35, 28], [26, 33], [36, 19]], 2.9, paper) +
    dot(27, 26, 2, olive),
    18,
  ],
  [
    'sausage',
    'wurst|sausages|würste|sausage|wurstring',
    at(24, 26, .95, sausage(), 6) + line('M10 36l-2 5m23-8 2 5', ink, 3.2),
  ],
  [
    'ring-sausage',
    'fleischwurst|ring bologna|stadtwurst|krakauer',
    path('M19 38Q-3 36 8 13C19-3 48 10 42 30q-5 12-15 8v-9q7-2 1-10-12-5-12 7l4 4Z', coral) +
    path('M18 29 17 40h-4V28Zm12-2-2 11 5 1 2-12Z', blush, 2),
    9,
  ],
  ['frankfurter', 'frankfurter|frankfurters|frankfurter würstchen|frankfurter wurst', pair(orange), 7],
  [
    'wieners',
    'wiener|wieners|wienerle|würstchen|wuerstchen|wiener würstchen|wiener wurst|wiener würstel',
    pair(rust) + line('M16 15l4 5m3-8 4 5M24 28l4 5m3-8 4 5', cream, 2.4),
    -6,
  ],
  ['hot-dog', 'hotdog|hot dog|hot dogs|hotdogs|hot dog würstchen', hotdog, -17],
  [
    'bockwurst',
    'bockwurst|bockwurst sausage|bockwürste',
    at(24, 26, .95, link(rust)) + path('M7 28 5 37l10-1M38 11l2-5 3 6Z', rust, 2.2),
    -7,
  ],
  [
    'bratwurst',
    'bratwurst|grilled sausage|bratwürste|bratwürstchen|grillwurst|bratwurstschnecke',
    at(23, 27, .95, link(wood)) + line('M14 23l6 6m1-12 6 7m1-10 7 7', brown, 3.4),
    -14,
  ],
  [
    'chipolatas',
    'nürnberger|nuremberg sausages|nürnberger rostbratwürste|rostbratwürstchen',
    sticks(tan) + line('M13 18l4 2m4 6 5-2m4-5 4 2', brown, 3.5),
    9,
  ],
  [
    'white-sausages',
    'weißwurst|white sausage|weißwürste|weisswürstchen',
    pair(paper) + dots([[12, 21], [18, 17], [29, 14], [23, 30], [33, 24], [37, 28]], 1.6, green),
    4,
  ],
  [
    'currywurst',
    'currywurst|curry sausage|currywürste',
    tray(
      cream,
      turn(
        -16,
        box(3, 10, 42, 26, 10, wood) + line('M14 12v23m11-24v24m10-21v16') +
          line('M7 21q8-11 15-1t17 2', red, 6),
      ),
    ) + line('M30 19 39 5', ink, 2.9),
    -6,
  ],
  ['salami', 'salami|salami|salamischeiben|salami slices|ungarische salami', salami(), 16],
  [
    'pepperoni',
    'peperonisalami|pepperoni|peperoni salami|pepperoni slices',
    at(17, 21, .77, pepperoni) + at(30, 27, .78, pepperoni, 22),
  ],
  [
    'chorizo',
    'chorizo|spicy chorizo|chorizowurst',
    at(22, 25, .92, sausage(red), 18) + at(32, 31, .62, pepperoni),
  ],
  [
    'sucuk',
    'sucuk|turkish sausage|sujuk|knoblauchwurst',
    sausage(berry) + path('M9 31 16 32l1 7-10-1Zm23-1 7-2 4 7-10 2Z', red) +
    line('M27 8l-1 9', straw, 4),
    -11,
  ],
  [
    'cabanossi',
    'cabanossi|cabanossi sausage|kabanossi|cabanosi',
    sticks(rust) + line('M10 15l7 3m4 4 6 1m4 9 5-2', tan, 2.8),
    -11,
  ],
  [
    'kabanos',
    'kabanos|kabanos sausage|kabanosy',
    path('M9 38V12Q10 1 19 9l8 24 6-21q7-8 7 2v25h-7V28l-3 12h-8l-6-21v19Z', rust),
    -6,
  ],
  [
    'landjaeger',
    'landjäger|landjäger sausage|landjäger würstchen',
    box(11, 7, 12, 34, 2, wood) + box(24, 7, 12, 34, 2, rust) + line('M12 13h10m3 21h10', brown, 3),
    -17,
  ],
  [
    'pepper-sticks',
    'pfefferbeißer|pepper sausages|pfefferbeisser|pfefferwurst',
    sticks(brown) + dots([[13, 22], [16, 34], [24, 29], [33, 16], [34, 27]], 1.9, cream),
    19,
  ],
];
