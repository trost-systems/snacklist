import {
  at,
  blue,
  blush,
  box,
  brown,
  cream,
  dot,
  dots,
  gold,
  green,
  grey,
  leaf,
  line,
  navy,
  orange,
  oval,
  paper,
  path,
  red,
  rust,
  sky,
  slate,
  straw,
  tan,
  teal,
  turn,
  wood,
} from './ink.mjs';

import { bowl, curls, grain, packet, plate, tray, tub, wave } from './vessels.mjs';
import { herb, rosemary } from './herbs.mjs';

// A rind, the shape of the cut and even the size of the holes tell the story.
export const wedge = (face = straw, rind = gold, top = cream) =>
  path('M5 24 31 8q9 2 12 12v15L5 39Z', rind) +
  path('M5 24 31 8q9 2 12 12Z', top) + path('M5 24 36 21v15L5 39Z', face);
export const swiss = wedge() + dots([[15, 30], [28, 29], [28, 17]], 3.2, gold, 1.9);
export const chunk = (face = cream, side = straw, top = paper) =>
  path('M5 18 17 10h26v19l-12 9H5Z', side) + box(5, 18, 26, 20, 1, face) +
  path('M5 18 17 10h26l-12 8Z', top);
const wheel = (side, top) => path('M5 19v12c0 12 38 12 38 0V19Z', side) + oval(24, 19, 19, 10, top);
const slice = (face, corner) =>
  box(8, 9, 32, 31, 3, face) +
  path('M28 40h10q2 0 2-2V27Z', corner) + line('M14 15h8', paper, 3);
const blueVein = line('M11 31l5 2 6-7 3 2 5-2m-5-7 3-4m-2 17 2 1', teal, 2.7);
const strips = (colour) => line('M13 21l8-5m0 7 11-7m-17 11 4 2m4 0 3-3m4-2 4 4m-6 4 5-1', colour, 3.8);
const pan = box(6, 7, 30, 26, 4, slate) + path('M21 33 33 43q3 2 7-3l1-2-9-6Z', wood);
const crumbles = (colour) =>
  path('M8 23q-4-7 4-9 0-7 9-5 5-8 12 1 11-1 7 10 5 7-9 8-11 5-23-5Z', colour) +
  dots([[15, 18], [26, 13], [25, 23], [33, 19]], 1.8, tan);
const pepper = dots([[13, 27], [20, 23], [25, 31], [15, 34]], 1.5, green) + dot(33, 14, 1.8, green);

export const cheeses = [
  ['cheese-wedge', 'käse|cheese|käsekeil|cheese wedge', swiss, -8],
  [
    'alpine-cheese',
    'bergkäse|mountain cheese|alpine cheese',
    wedge(straw, wood, straw) + path('M8 19 18 6l4 5 5-5 8 12Z', paper, 2.1) +
    dots([[15, 30], [28, 27]], 1.85, wood),
    4,
  ],
  [
    'brie',
    'brie|brie cheese|französischer brie',
    wedge(cream, paper, paper) + line('M15 22l13-8m-3 7 8-5', grey, 2.7) +
    line('M9 35l23-2', paper, 3),
    -10,
  ],
  [
    'burrata',
    'burrata|burrata cheese|burata',
    path('M19 14Q5 1 21 7q8-7 8 0 14-4 0 8C50 26 41 43 23 43S-1 25 19 14Z', paper) +
    line('M17 14h14m-11 6q-8 7-6 12m14-12 4 5') + line('M17 14h14', leaf, 3.3),
    9,
  ],
  [
    'butter-cheese',
    'butterkäse|butter cheese',
    chunk(straw, gold, cream) +
    path('M6 32q10-6 24 0v5H6Z', gold, 0) + line('M11 24h9', cream, 3),
    -13,
  ],
  [
    'camembert',
    'camembert|camembert cheese',
    wheel(cream, paper) + line('M13 21l9-8m-2 11 10-10m-3 11 8-7', tan, 2.4) +
    line('M12 32v3m8-1v3m8-3v3'),
    -8,
  ],
  [
    'cheddar',
    'cheddar|cheddar cheese|chesterkäse|chester',
    chunk(gold, orange, straw) + path('M6 33h24v4H6Z', orange, 0) +
    dots([[12, 25], [24, 28]], 2.2, orange),
    7,
  ],
  [
    'edam',
    'edamer|edam|edam cheese',
    dot(24, 24, 18, red, 2.6) + path('M24 24 37 10q8 8 5 21Z', cream) +
    line('M12 21q2-6 8-8', blush, 3),
    13,
  ],
  [
    'emmental',
    'emmentaler|emmental|swiss cheese|emmentaler käse|emmenthal',
    chunk(straw, gold, cream) + dots([[13, 26], [24, 31], [24, 14]], 3.6, gold, 2.1) +
    dot(38, 23, 2.8, wood, 1.8),
    -5,
  ],
  [
    'feta',
    'feta|feta cheese|fetawürfel|fetakaese',
    chunk(paper, cream, paper) + line('M14 18v19m9-19v19M6 28h24m-16-10 11-8m-2 8 11-8m-3 17 12-8') +
    at(33, 14, .51, herb()),
    -6,
  ],
  [
    'cream-cheese',
    'frischkäse|cream cheese|creamcheese|frischkäse natur|doppelrahmfrischkäse',
    tub(sky, navy, curls(paper)),
    -8,
  ],
  ['gorgonzola', 'gorgonzola|gorgonzola cheese', wedge(cream, grey, paper) + blueVein, 4],
  [
    'blue-cheese',
    'blauschimmelkäse|blue cheese|bleu cheese|schimmelkäse|roquefort|stilton',
    chunk(paper, sky, cream) + line('M9 32l7-7 3 2 7-5m-6 10 6-2m9-3 4-7M21 13h5', teal, 2.9),
    -8,
  ],
  [
    'gouda',
    'gouda|gouda cheese|gouda jung|gouda mittelalt',
    path('M5 20C6 3 42 3 43 20v10C42 45 5 45 5 30Z', red) +
    path('M5 20C8 28 40 28 43 20v10C41 44 6 44 5 30Z', straw) +
    line('M12 17q2-3 8-4', cream, 3) + dots([[15, 30], [33, 31]], 1.85, wood),
    -10,
  ],
  [
    'grana',
    'grana padano|grana padano cheese|grana',
    wedge(straw, tan, wood) + line('M20 20l5-6m2 5 5-6m1 6 3-3') +
    line('M10 31l14-2', cream, 3.5),
    -5,
  ],
  [
    'grill-cheese',
    'grillkäse|grilling cheese|grillkaese natur',
    chunk(cream, tan, straw) + line('M13 16l7-5m2 5 7-5m2 5 7-5', brown, 2.8) +
    at(19, 28, .39, herb()),
    -10,
  ],
  [
    'halloumi',
    'halloumi|halloumi cheese|haloumi',
    turn(16, box(7, 8, 18, 31, 4, cream) + line('M11 17h10m-10 6h10m-10 6h10', brown, 3)) +
    turn(-13, box(21, 10, 18, 31, 4, straw) + line('M25 19h10m-10 6h10m-10 6h10', rust, 3)),
  ],
  [
    'harzer',
    'harzer|harz cheese|harzer käse|handkäse|harzer roller',
    at(21, 16, .8, wheel(gold, straw)) + at(28, 30, .82, wheel(gold, cream)) +
    line('M19 26l4 1m5-4 3 1m-2 5 4-1', brown, 2.8),
    -12,
  ],
  [
    'white-cheese',
    'hirtenkäse|white salad cheese|hirten käse|salatkäse',
    chunk(paper, sky, paper) + at(18, 28, .45, wave(navy)) + line('M14 16l5-3', blue, 3.3),
    -13,
  ],
  [
    'cottage-cheese',
    'hüttenkäse|cottage cheese|körniger frischkäse|cottagecheese',
    bowl(blue, paper) + crumbles(paper),
    4,
  ],
  [
    'herb-cheese',
    'kräuterkäse|herb cheese|kräuterfrischkäse',
    chunk(cream, green, paper) + pepper + at(33, 15, .53, herb()),
    -9,
  ],
  [
    'leerdam',
    'leerdammer|maasdam|maasdamer|maasdammer',
    turn(-10, slice(straw, gold)) +
    turn(10, slice(cream, straw) + dots([[18, 25], [30, 18], [23, 33]], 3.4, gold, 1.9)),
  ],
  [
    'mascarpone',
    'mascarpone|mascarpone cheese|mascarponecreme',
    tub(paper, green, grain(red)) + line('M11 9v9m26-9v9', red, 3),
    6,
  ],
  [
    'mini-mozzarella',
    'mozzarellakugeln|mozzarella balls|mini mozzarella|mozzarellakugel|bocconcini',
    bowl(red, cream) + dots([[15, 19], [27, 14], [34, 23], [21, 25]], 7, paper, 2.4) +
    at(14, 12, .44, herb()),
    -4,
  ],
  [
    'obatzda',
    'obatzda|bavarian cheese spread|obazda|obatzter',
    bowl(straw, orange) + crumbles(gold) + line('M15 20l4 2m10-6 4-1', rust, 3) +
    line('M13 13l-2-5m13 14 6 2', green, 2.9),
    7,
  ],
  [
    'parmesan',
    'parmesan|parmesan cheese|parmigiano|parmigiano reggiano|parmesankäse',
    wedge(cream, wood, tan) + dots([[13, 30], [20, 27], [25, 33], [31, 28]], 1.8, wood) +
    line('M13 24l7-6 4 3 5-5 7 5'),
    -12,
  ],
  [
    'pecorino',
    'pecorino|pecorino romano|pecorino cheese',
    wheel(tan, cream) + path('M24 18 42 13v13l-18 4Z', straw) +
    line('M24 18v12M12 30v5m6-4v5'),
    -5,
  ],
  [
    'raclette',
    'raclette|raclette cheese|raclettekäse|raclette käse',
    pan + box(10, 11, 22, 18, 3, straw) + dots([[16, 17], [25, 23]], 2.6, gold, 1.9),
    -7,
  ],
  [
    'grated-cheese',
    'reibekäse|grated cheese|streukäse|shredded cheese|geriebener käse|käse gerieben|raspelkäse',
    packet(cream, orange, '') + strips(gold),
    -8,
  ],
  [
    'pizza-cheese',
    'pizzakäse|pizza cheese|pizza mozzarella|mozzarella gerieben',
    packet(
      straw,
      red,
      path('M5 6q19-7 38 0L24 42Z', cream, 4) + dots([[17, 15], [30, 16], [23, 27]], 4, red, 2.5),
    ),
    7,
  ],
  [
    'ricotta',
    'ricotta|ricotta cheese',
    path('M6 34 12 14h24l6 20q-20 11-36 0Z', paper) + oval(24, 14, 12, 6, cream) +
    line('M15 24l-2 9m8-9-1 11m7-11 1 11m5-12 2 10', tan, 3),
    -7,
  ],
  [
    'sheep-cheese',
    'schafskäse|sheep cheese|schafkäse|sheep milk cheese',
    tray(blue, chunk() + dots([[13, 26], [23, 31]], 2.8, tan)) + at(34, 12, .52, herb()),
    7,
  ],
  [
    'cheese-slices',
    'scheibenkäse|cheese slices|schnittkäse|käsescheiben|sliced cheese|käsescheibe|käse in scheiben',
    turn(-12, slice(orange, gold)) + turn(8, slice(straw, gold)),
    3,
  ],
  [
    'processed-cheese',
    'schmelzkäse|processed cheese|schmelzkäsescheiben|schmelzkäse scheiben|processed cheese slices',
    at(20, 19, .77, slice(gold, orange), -10) + at(29, 29, .77, slice(straw, gold), 10) +
    line('M22 23h10m-10 6h6', orange, 3),
  ],
  [
    'soft-cheese',
    'weichkäse|soft cheese|weichkaese natur',
    wheel(paper, paper) + path('M24 19 42 23v10q-8 7-18 7Z', straw) + line('M24 19v20'),
    -9,
  ],
  [
    'goat-cheese',
    'ziegenkäse|goat cheese|chèvre|ziegenfrischkäse|ziegenrolle|goats cheese',
    path('M6 13h26q10 0 10 11T32 35H6Z', paper) + oval(12, 24, 8, 11, cream) +
    line('M22 14q8 10 0 20', tan, 3) + at(32, 21, .58, rosemary),
    -22,
  ],
  [
    'paneer',
    'panir|paneer|indischer frischkäse',
    plate(teal, at(15, 21, .71, chunk()) + at(32, 27, .73, chunk())) +
    dots([[14, 21], [29, 24], [34, 28]], 1.65, tan),
    -10,
  ],
];
