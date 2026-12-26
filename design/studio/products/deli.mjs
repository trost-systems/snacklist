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
  grey,
  group,
  ink,
  leaf,
  lime,
  line,
  navy,
  olive,
  orange,
  oval,
  paper,
  path,
  pink,
  red,
  rust,
  sky,
  slate,
  straw,
  tan,
  teal,
  turn,
  violet,
  wood,
} from './ink.mjs';

import { bowl, caseBox, curls, flower, grain, plate, pot, tray } from './vessels.mjs';
import { chunk } from './cheeses.mjs';
import { avocado, cucumber, potato } from './vegetables.mjs';

// What shows over the rim matters more than the pattern on the bowl.
export const dip = (colour, porcelain) =>
  bowl(porcelain, colour) +
  path('M7 23Q3 17 14 15 13 9 23 10q8-10 14 5 10 5 3 9-17 8-33-1Z', colour, 2) +
  line('M15 20q4-6 14-4', paper, 2.7);
export const salad = (colour, porcelain, filling) =>
  bowl(porcelain, colour) +
  path('M6 22q-5-7 5-10 1-7 11-3 7-6 12 1 11-2 8 12Z', colour) +
  path('M7 21h34v3q-16 7-34 0Z', colour, 0) + filling;
export const fish = (skin = blue) =>
  path('M5 24Q17 5 34 19l9-8v26l-9-8Q18 43 5 24Z', skin, 3) +
  dot(15, 23, 2.2) + line('M21 16q6 8 0 16', ink, 2.9);
export const drumstick = path('M11 8Q3 3 4 12q-1 5 8 5l7 8 6-7-8-7q1-12-6-3Z', cream, 2.8) +
  path('M14 24Q15 12 27 14C47 17 48 36 36 42S13 36 14 24Z', wood, 3) +
  line('M21 25q0 7 6 9', straw, 3.8);
export const halfEgg = oval(24, 24, 16, 20, paper, 3.7) + dot(24, 27, 9, gold, 2.7);
export const noodles = line('M8 16q7-15 17 0t15 0M6 25q8-14 17 0t18 0M8 34q5-10 16 0t14 1', ink, 6) +
  line('M8 16q7-15 17 0t15 0M6 25q8-14 17 0t18 0M8 34q5-10 16 0t14 1', straw, 3.4);
const tumbler = (colour, filling, stamp) =>
  path('M9 34 6 14h36l-4 20q-15 13-29 0Z', colour) +
  oval(24, 14, 18, 6, filling) + at(24, 29, .46, stamp);
const stripes = (colour, colour2) =>
  line('M11 19l5-4m-1 7 5-2m4-8 7 4m-4 5 4 2m6-10-2 7', colour, 3.6) +
  line('M18 11l3 4m2 8 2-4m9-7 3 3', colour2, 3);
const jelly = (top, body) =>
  path('M6 35 12 12q11-10 24 0l6 23q-7 9-14 5-5 5-11 0-8 3-11-5Z', body) +
  oval(24, 13, 12, 6, top) + line('M16 23l-2 9m11-9v12m7-12 2 9', top, 3.6);
const pastaSquare = path(
  'M5 8q5-6 10-1 6-7 12-1 7-5 15 2-3 6 1 11-4 6 0 12-2 4-1 9-5 6-11 1-7 5-14 0-5 5-12-1 3-6-1-12 5-5 0-11Z',
  straw,
  3,
) + box(13, 13, 22, 22, 6, gold, 2.4);
export const dumpling = (skin = cream) =>
  path('M5 24C5 1 41 2 43 25q-5 15-19 6-16 12-19-7Z', skin, 3.2) +
  path('M18 32Q25 6 31 33c3 9-19 11-13-1Z', gold, 2.6);
const pillow = box(8, 3, 32, 42, 15, cream, 3.6) + line('M15 21h17m-17 7h17m-16-14h14', tan, 4);
const cluster = (shape) =>
  at(16, 16, .56, shape, -46) + at(32, 21, .55, shape, 34) + at(22, 33, .52, shape, -13);
const roll = (top, outer) =>
  path('M5 12h26q12 1 12 13v13H10V25Q3 21 5 12Z', outer) +
  path('M10 31V11h23v10q1 10-10 10Z', top) + oval(10, 21, 6, 10, top) + line('M11 24q-4 1-3-4t5-3');
const tart = (edge, centre) => oval(24, 26, 20, 16, edge) + oval(24, 24, 16, 12, centre);
const grainDots = dots([[13, 19], [19, 12], [23, 18], [29, 14], [34, 23], [21, 24]], 1.8, wood);
const strips = (colour) =>
  line('M10 17q8-11 17-3l11 6M8 26l5-6q4-3 11 1t13 3M11 34l7-7 18 5', ink, 6) +
  line('M10 17q8-11 17-3l11 6M8 26l5-6q4-3 11 1t13 3M11 34l7-7 18 5', colour, 3.6);

export const deli = [
  [
    'antipasti',
    'antipasti|antipasto|vorspeisen',
    plate(
      straw,
      turn(
        27,
        box(5, 14, 15, 22, 6, red) + box(18, 9, 13, 29, 6, leaf) + box(30, 14, 15, 22, 6, orange),
      ) +
        dots([[14, 14], [27, 26]], 5, olive, 2.9) + dots([[14, 14], [27, 26]], 1.9),
    ),
    -8,
  ],
  [
    'dip',
    'dip|dips|gemüsedip|party dip',
    dip(blush, orange) + path('M18 14 41 6l-7 20Z', straw) + dots([[32, 14], [29, 17]], 1.1, tan),
    -7,
  ],
  [
    'egg-salad',
    'eiersalat|egg salad|eier salat',
    salad(straw, teal, at(17, 17, .51, halfEgg, -37) + at(31, 18, .47, halfEgg, 29)),
    6,
  ],
  ['meat-salad', 'fleischsalat|meat salad|wurstsalat', salad(paper, coral, stripes(coral, green)), -4],
  [
    'chicken-salad',
    'geflügelsalat|chicken salad|hähnchensalat',
    salad(
      cream,
      leaf,
      dots([[15, 16], [32, 17], [21, 21]], 3.2, wood) + dots([[13, 21], [25, 12]], 2.3, leaf),
    ) +
    at(33, 22, .55, drumstick, 77),
    -5,
  ],
  [
    'herring-salad',
    'heringssalat|herring salad|roter heringssalat',
    salad(pink, navy, stripes(berry, paper)) + at(26, 18, .62, fish(), 18),
    -4,
  ],
  [
    'hummus',
    'hummus|chickpea dip|houmous|hummous',
    dip(cream, teal) + line('M34 17q5 8-11 7t-1-9m4 5h-3', gold, 3.8) +
    dots([[12, 21], [16, 23], [19, 13]], 1.7, rust),
    7,
  ],
  [
    'potato-salad',
    'kartoffelsalat|potato salad|erdäpfelsalat',
    salad(
      cream,
      green,
      at(15, 16, .5, potato, -13) + at(30, 16, .47, potato, 19) + at(22, 21, .42, potato, 7),
    ),
    -7,
  ],
  [
    'coleslaw',
    'krautsalat|coleslaw|kraut salat|weisskrautsalat|cole slaw',
    salad(lime, violet, stripes(green, orange)),
    -5,
  ],
  [
    'pasta-salad',
    'nudelsalat|pasta salad|macaroni salad',
    salad(leaf, red, at(24, 18, .76, noodles, 6) + dots([[11, 14], [30, 22]], 3.2, red, 1.3)),
    5,
  ],
  [
    'tuna-salad',
    'thunfischsalat|tuna salad|tunfischsalat',
    salad(blush, sky, at(22, 17, .77, fish(coral), -9) + dots([[14, 11], [32, 22]], 2, green)),
    7,
  ],
  [
    'tzatziki',
    'tzatziki|cucumber dip|tsatsiki|zaziki',
    dip(paper, blue) + line('M15 16l7-2m-5 9 4-1m7-2 4-5', green, 2.8) + at(32, 14, .51, cucumber, 27),
    -7,
  ],
  [
    'guacamole',
    'guacamole|avocado dip|guac',
    dip(lime, green) + dots([[12, 19], [21, 13], [25, 23]], 2.1, red) + at(33, 15, .55, avocado, 18),
    4,
  ],
  [
    'seitan',
    'seitan|wheat gluten|weizeneiweiß',
    chunk(wood, brown, tan) + line('M10 26q6-4 16 0m-16 6q6-4 16 0', brown, 2.8) +
    at(32, 14, .46, grain()),
    -10,
  ],
  [
    'tempeh',
    'tempeh|fermented soybeans',
    chunk(tan, wood, cream) +
    dots([[12, 24], [20, 25], [27, 28], [16, 32], [23, 33], [36, 23]], 3, cream, 1.6),
    -10,
  ],
  [
    'tofu',
    'tofu|bean curd|naturtofu|tofu natur',
    chunk(paper, cream, paper) +
    dots([[11, 24], [17, 30], [25, 24], [11, 33], [35, 27], [21, 14]], 1.7, tan) +
    at(33, 12, .51, grain(leaf)),
    -4,
  ],
  [
    'smoked-tofu',
    'räuchertofu|smoked tofu|tofu geräuchert',
    chunk(tan, brown, wood) + dots([[12, 24], [17, 30], [25, 24]], 1.9, brown) +
    line('M19 11q5-2 1-6m9 6q5-2 1-6', slate, 2.8),
    6,
  ],
  [
    'fresh-pasta',
    'frische pasta|fresh pasta|frische nudeln|pasta frisch|frischnudeln',
    tray(green, at(23, 23, .91, noodles) + line('M11 36q9 7 22-1', gold, 4)),
    -9,
  ],
  ['gnocchi', 'gnocchi|potato gnocchi|gnocci|kartoffelgnocchi', cluster(pillow)],
  [
    'maultaschen',
    'maultaschen|swabian dumplings|maultasche|gemüsemaultaschen',
    turn(9, box(7, 7, 30, 17, 5, cream) + line('M14 11h18', gold, 3)) +
    turn(
      -12,
      box(9, 23, 31, 16, 5, straw) + path('M31 24v14q13 3 11-7-1-9-11-7Z', green) +
        dots([[34, 28], [37, 34]], 1.75, leaf),
    ),
  ],
  ['ravioli', 'ravioli|stuffed pasta|raviolo', at(24, 24, .82, pastaSquare, 10)],
  ['tortellini', 'tortellini|tortelloni|tortellino', cluster(dumpling(straw))],
  [
    'potato-noodles',
    'schupfnudeln|potato noodles|finger nudeln',
    [0, 1, 2].map((n) =>
      turn(
        -26 + n * 11,
        group('translate(0 ' + (n * 10 - 10) + ')', path('M8 24q18-11 32 0-15 11-32 0Z', straw)),
      )
    ).join(''),
  ],
  ['spaetzle', 'spätzle|spaetzle|knöpfle|eierspätzle', plate(leaf, strips(straw), .88), -11],
  ['jelly', 'götterspeise|jello|wackelpudding|jell-o|gelatine dessert', jelly(pink, berry), -9],
  [
    'semolina-pudding',
    'grießbrei|semolina pudding|grießpudding',
    salad(cream, tan, grainDots) + line('M29 19 41 7', ink, 6) + line('M29 19 41 7', grey, 2.7),
    5,
  ],
  [
    'berry-pudding',
    'grütze|red berry pudding|rote grütze',
    tumbler(berry, red, curls(paper)) + dots([[14, 13], [23, 16], [30, 12]], 3, pink, 1.8),
    -5,
  ],
  [
    'panna-cotta',
    'panna cotta|pannacotta|panna cota',
    jelly(paper, cream) + path('M12 12q5-10 23-3 4 4 0 10-4 8-8-2-12 4-15-5Z', red),
    8,
  ],
  [
    'pudding',
    'pudding|chocolate pudding|schokopudding|schokoladenpudding',
    tumbler(cocoa, tan, curls(cream)) + at(24, 12, .41, curls(paper)),
    -8,
  ],
  [
    'custard',
    'vanillecreme|custard|vanillepudding|vanillesoße|vanillesauce|vanilla pudding',
    pot(cream, straw, flower(paper)),
    6,
  ],
  [
    'flatbread-pizza',
    'flammkuchen|tarte flambée|flammkuchenteig',
    path('M9 10Q41 3 42 17q6 19-4 22T8 38Q0 24 9 10Z', wood) +
    box(10, 13, 28, 22, 5, cream) + line('M15 20l5-1m-2 11 5-2m7-7 2 5', coral, 3.7) +
    dots([[16, 24], [27, 17], [31, 31]], 1.9, green),
    -10,
  ],
  [
    'baking-dough',
    'teig|dough|fertigteig|backteig',
    path('M6 23Q10 10 25 10q16 0 18 18C45 42 12 44 6 34Q3 30 6 23Z', cream) +
    line('M12 23q4-6 10-6', paper, 4) + dots([[31, 27], [23, 32], [34, 23]], 1.6, tan),
    -12,
  ],
  [
    'puff-pastry',
    'blätterteig|puff pastry|blätterteigrolle|frischer blätterteig',
    roll(cream, straw),
    -10,
  ],
  [
    'filo',
    'strudelteig|filo pastry|phyllo dough|filoteig|yufka|filo dough|yufkateig',
    [27, 20, 13].map((y, i) => turn((i - 1) * 8, box(8, y - 4, 32, 16, 2, i === 2 ? paper : cream)))
      .join(''),
    -4,
  ],
  [
    'shortcrust',
    'mürbeteig|shortcrust pastry|pie crust|tarteboden',
    tart(tan, cream) + line('M12 18l3 2m3-7 1 4m6-5v4m7-2-1 3m6 1-3 2', brown, 2.4) +
    dots([[19, 24], [25, 22], [30, 25], [23, 29]], 1.6, wood),
    -13,
  ],
  [
    'cookie-dough',
    'keksteig|cookie dough|plätzchenteig',
    roll(tan, wood) + dots([[16, 17], [22, 23], [28, 15], [15, 26], [28, 29], [37, 34]], 2.3, cocoa),
    12,
  ],
  [
    'pizza-base',
    'pizzaboden|pizza base|pizza crust|pizzaböden',
    tart(wood, straw) + dots([[13, 24], [24, 18], [21, 24], [31, 22], [29, 29], [18, 30]], 1.6, wood),
    -8,
  ],
  [
    'yeast-dough',
    'hefeteig|yeast dough|germteig',
    bowl(sky, cream) + path('M6 23C1 1 43-5 42 23q-17 9-36 0Z', cream) +
    line('M17 15q1 5-3 8m14-11q2 6-1 9', tan, 3.4),
    9,
  ],
  [
    'fresh-yeast',
    'hefewürfel|fresh yeast|frische hefe|hefe frisch|frischhefe|würfel hefe|germwürfel',
    caseBox(cream, tan, grain(wood)) + path('M5 18 15 9h11l-9 9Z', red),
    -14,
  ],
];
