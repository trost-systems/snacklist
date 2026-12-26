import {
  at,
  berry,
  blush,
  box,
  brown,
  cocoa,
  cream,
  green,
  lavender,
  leaf,
  line,
  olive,
  orange,
  oval,
  paper,
  path,
  plum,
  red,
  sky,
  slate,
  straw,
  tan,
  teal,
  turn,
  wood,
} from './ink.mjs';

import { flower, packet, sack } from './vessels.mjs';
import { hazel, peanut } from './breakfast.mjs';
import { berries, coconut, sprig } from './fruit.mjs';
export const almond = path('M24 4C-7 32 19 55 35 38Q48 25 24 4Z', wood, 3.8) +
  line('M24 14q-10 14-4 22m8-15q5 9 2 13', tan, 3.4);
export const walnut =
  path('M24 9Q13 1 11 14 2 17 7 28q-3 10 8 10 3 8 11 2 12 3 12-10 10-6 2-15-2-9-11-6Z', tan, 3.6) +
  line('M24 10q5 6-1 14 4 5 1 15M12 16q9-2 6 8m16-8q-8 3-3 10M13 32l3-3', brown, 3.4);
export const seed = (body = olive) =>
  path('M24 4C-4 30 18 53 33 39Q47 27 24 4Z', body, 3.7) +
  line('M22 18q-6 12 0 16', cream, 3.4);
export const kernel = (body) => oval(24, 24, 11, 20, body, 3.2) + line('M19 18l3-7', paper, 3);
export const trio = (body) =>
  at(15, 18, .62, body, -29) + at(32, 18, .62, body, 33) + at(23, 33, .6, body, 79);
export const cashew =
  path('M6 22C1 7 31-4 40 17c7 18-12 36-22 21q-4-7 5-10C35 24 21 9 17 22q-5 8-11 0Z', cream, 3.2) +
  line('M19 11q18-1 14 16', tan, 3.7);
export const pistachio = oval(24, 24, 13, 19, leaf, 3.3) +
  path('M25 42C5 43 2 10 21 5c-1 9-5 16 4 37Z', cream, 3.4) +
  path('M26 42q15-24 2-37c19 4 16 36-2 37Z', tan, 3.3);
export const date = box(10, 4, 28, 40, 13, brown, 3.4) + path('M23 8q-16 20 2 31-7-8 3-18Z', wood, 2.4);
const raisin = (colour) =>
  path('M23 7Q5 6 10 26 6 44 21 41q9 7 16-10 7-12-4-19-1-8-10-5Z', colour, 3.5) +
  line('M17 14q-4 7 2 13m10-4q4 5-2 11', blush, 2.4);
const flaked = (colour) =>
  [0, 1, 2].map((n) => turn(-50 + n * 37, oval(24, 19, 7, 17, colour, 3), 24, 37)).join('');
const dried = (body, fruit) => packet(body, tan, fruit);
const mixed = at(13, 23, .57, almond, -21) + at(34, 22, .55, cashew) + at(24, 29, .61, hazel, 9);
const sesame = (colour) =>
  [[16, 13, -30], [30, 12, 24], [9, 27, 19], [24, 27, -11], [37, 25, 24], [31, 39, 70], [14, 38, -62]]
    .map(([x, y, a]) => turn(a, oval(x, y, 3.8, 6, colour, 2.4), x, y)).join('');

export const nuts = [
  ['nut', 'nuss|nuts|nüsse|nut|nuesse', mixed, -9],
  [
    'mixed-nuts',
    'nussmischung|mixed nuts|studentenfutter|trail mix|nussmix|nuss mix|nussmischungen|nüsse gemischt',
    packet(straw, green, mixed),
    -7,
  ],
  [
    'almonds',
    'mandel|almonds|mandeln|almond|mandelkerne',
    at(18, 23, .83, almond, -19) + at(31, 26, .76, almond, 15),
  ],
  [
    'flaked-almonds',
    'mandelblättchen|flaked almonds|gehobelte mandeln|mandelsplitter|sliced almonds|mandelstifte',
    at(25, 26, .84, flaked(cream), 12),
  ],
  [
    'almond-meal',
    'gemahlene mandeln|ground almonds|mandeln gemahlen|mandelmehl|almond flour|almond meal',
    packet(cream, tan, almond),
    7,
  ],
  ['walnuts', 'walnüsse|walnuts|walnuss|walnusskerne|walnut|walnut halves|walnuß', walnut, -13],
  [
    'hazelnuts',
    'haselnüsse|hazelnuts|haselnuss|haselnusskerne|hazelnut',
    at(17, 21, .75, hazel, -24) + at(31, 27, .73, hazel, 21),
  ],
  ['peanuts', 'erdnüsse|peanuts|erdnuss|peanut', at(24, 23, .98, peanut), -6],
  [
    'cashew',
    'cashew|cashews|cashewkerne|cashewnüsse|cashew nuts|cashewkern',
    at(17, 17, .7, cashew, -10) + at(30, 31, .7, cashew, 134),
  ],
  [
    'pistachio',
    'pistazien|pistachios|pistazie|pistachio|pistazienkerne',
    at(16, 24, .75, pistachio, -25) + at(31, 23, .78, pistachio, 18),
  ],
  ['pine-nuts', 'pinienkerne|pine nuts|pinienkern|pine nut', trio(kernel(cream)), -7],
  [
    'kernel',
    'kern|kernels|kerne|körner|körnermix|kernmischung|kerne mix',
    at(15, 20, .75, seed(tan), -17) + at(31, 25, .77, seed(leaf), 29),
  ],
  [
    'seeds',
    'samen|seeds|saaten|saatenmischung|mixed seeds',
    at(15, 22, .68, seed(cream), -21) + at(32, 21, .7, seed(slate), 22) +
    at(24, 33, .54, seed(olive), 65),
  ],
  ['pumpkin-seeds', 'kürbiskerne|pumpkin seeds|pepitas|kürbiskern', trio(seed(olive)), -6],
  [
    'sunflower-seeds',
    'sonnenblumenkerne|sunflower seeds|sonnenblumenkern',
    packet(cream, orange, flower(straw, brown)) + at(35, 32, .46, seed(slate), 28),
    -7,
  ],
  ['chia', 'chiasamen|chia seeds|chia|chia samen', packet(lavender, plum, sesame(slate)), 8],
  [
    'poppy-seeds',
    'mohn|poppy seeds|mohnsamen|blaumohn|backmohn',
    sack(cream, slate, flower(red, slate)),
    5,
  ],
  [
    'sesame',
    'sesam|sesame seeds|sesamsamen|sesamkörner|sesame|sesamsaat',
    at(24, 24, .92, sesame(tan), -7),
  ],
  [
    'dried-fruit',
    'trockenobst|dried fruit|trockenfrüchte|dörrobst|dried fruits|früchtemix',
    dried(cream, berries),
    -9,
  ],
  [
    'dates',
    'datteln|dates|dattel|medjool dates|medjool datteln',
    at(16, 22, .71, date, 23) + at(31, 27, .74, date, 15),
  ],
  [
    'prunes',
    'trockenpflaumen|prunes|backpflaumen|getrocknete pflaumen|dried plums',
    at(17, 18, .72, raisin(plum), -7) + at(29, 29, .74, raisin(plum), 24) + at(31, 12, .48, sprig),
  ],
  ['raisins', 'rosine|raisins|rosinen|sultaninen|sultanas|raisin|korinthen', trio(raisin(cocoa)), 14],
  [
    'cranberries',
    'cranberries|dried cranberries|cranberry|getrocknete cranberries',
    trio(raisin(berry)) + at(20, 12, .55, sprig, 12),
  ],
  [
    'coconut-flakes',
    'kokosraspel|desiccated coconut|kokosraspeln|shredded coconut|raspel|kokosflocken|coconut flakes',
    packet(sky, teal, coconut),
    -9,
  ],
];
