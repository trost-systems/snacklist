import {
  at,
  berry,
  box,
  brown,
  cocoa,
  coral,
  cream,
  dot,
  dots,
  gold,
  green,
  ink,
  leaf,
  line,
  navy,
  olive,
  orange,
  oval,
  paper,
  path,
  red,
  rust,
  sky,
  slate,
  steel,
  straw,
  tan,
  turn,
  wood,
} from './ink.mjs';

import { bowl, crate, drop, grain, packet, plate, sack, stars } from './vessels.mjs';
import { halfEgg, salad } from './deli.mjs';
import { rice } from './grains.mjs';
import { bow } from './staples.mjs';
import { potato } from './vegetables.mjs';
import { kernel } from './nuts.mjs';
import { chunk } from './cheeses.mjs';
import { chips } from './baking.mjs';
import { bar } from './chocolate.mjs';
const sticks = (pasta, band) =>
  path('M7 6h34l-7 11 6 25H8l5-25Z', pasta) +
  line('M15 7l4 14m5-14v14m9-14-4 14M15 39l3-14m5 1v13m8-1-3-13', ink, 2.1) +
  box(9, 17, 30, 11, 2, band);
const wavy = (fill, stroke) =>
  box(6, 6, 36, 36, 6, fill, 3.8) +
  line('M10 15q6-10 14 0t14 0M10 25q6-10 14 0t14 0M10 35q6-10 14 0t14 0', stroke, 3.5);
const short = (colour) =>
  path('M26 3 39 15 22 45 9 31Z', colour, 3.6) +
  line('M26 12 16 31m16-13L22 36', ink, 2.5);
const nest = (shade) =>
  oval(24, 24, 19, 17, shade, 3.4) + line('M7 21q17 19 34 0M13 14q12 11 21 0M16 33q8 6 16 0', ink, 2.7);
const duo = (sketch) => at(16, 19, .69, sketch, -21) + at(32, 29, .7, sketch, 10);
const balls = (shade) => dots([[14, 28], [33, 28], [23, 16]], 10, shade, 2.7);
const toast = (x, y) => at(x, y, .37, chunk(tan, wood, cream));
const bread = toast(23, 11) + toast(14, 22) + toast(33, 22) + toast(24, 33);
const round = (season) =>
  balls(cream) + dots([[19, 13], [25, 19], [15, 26], [28, 26], [35, 31]], 2.6, season);
const granola = (shade, lid, garnish) =>
  sack(shade, lid, dots([[14, 17], [30, 12], [31, 32], [17, 30]], 8, tan, 3.7) + garnish);
export const pasta = [
  [
    'whole-pasta',
    'Vollkornnudeln|Wholemeal pasta|vollkornpasta|vollkorn nudeln|vollkorn penne|vollkornpenne|wholewheat pasta|whole wheat pasta|wholegrain pasta|whole grain pasta',
    packet(cream, rust, duo(short(wood))),
    -7,
  ],
  [
    'whole-spaghetti',
    'Vollkornspaghetti|Wholewheat spaghetti|vollkorn spaghetti|spaghetti vollkorn|whole wheat spaghetti|wholemeal spaghetti|wholegrain spaghetti',
    sticks(wood, berry) + at(24, 22, .24, grain(cream)),
    7,
  ],
  [
    'spelt-pasta',
    'Dinkelnudeln|Spelt pasta|dinkel nudeln|dinkelpasta|dinkel penne|dinkelspirelli|dinkelspiralen|spelt noodles',
    sack(tan, wood, bow(straw)),
    7,
  ],
  [
    'spelt-spaghetti',
    'Dinkelspaghetti|Spelt spaghetti|dinkel spaghetti|spaghetti dinkel',
    sticks(tan, green) + at(24, 21, .28, grain(straw)),
    -6,
  ],
  [
    'egg-pasta',
    'Eierteigwaren|Egg pasta|eiernudel|eier nudeln|eierbandnudeln|pasta mit ei|tagliatelle all uovo',
    packet(straw, gold, halfEgg),
    9,
  ],
  [
    'spinach-pasta',
    'Spinatnudeln|Spinach pasta|spinat nudeln|spinatpasta|spinatbandnudeln|grüne nudeln|spinach noodles|spinach tagliatelle',
    at(24, 24, .94, duo(nest(leaf)), -4),
  ],
  [
    'lentil-pasta',
    'Linsennudeln|Lentil pasta|linsen nudeln|rote linsen nudeln|rote linsennudeln|linsenpasta|red lentil pasta',
    packet(orange, rust, duo(short(tan))),
    9,
  ],
  [
    'gf-pasta',
    'Glutenfreie Nudeln|Gluten-free pasta|glutenfreie pasta|glutenfreie spaghetti|nudeln glutenfrei|pasta glutenfrei|gf pasta|gluten free noodles',
    packet(sky, navy, bow(gold) + line('M9 39 39 7', red, 5)),
    -8,
  ],
  [
    'soup-pasta',
    'Suppennudeln|Soup pasta|suppennudel|buchstabennudeln|suppen nudeln|sternchennudeln|suppensterne|pastina|soup noodles|alphabet pasta',
    sack(straw, red, stars(gold)),
    8,
  ],
  [
    'shell-pasta',
    'Muschelnudeln|Pasta shells|conchiglie|muschel nudeln|shells pasta|shell pasta',
    duo(
      path('M8 11Q28-6 39 18 42 37 26 41 1 36 8 11Z', straw, 3.5) +
        line('M13 16q17 0 17 20M22 10q13 5 13 15', wood, 3.1),
    ),
  ],
  [
    'mie',
    'Mie-Nudeln|Mie noodles|mie|mienudeln|mie nudeln|mie nudel|mii nudeln|wok nudeln|chinesische eiernudeln|chow mein noodles|chinese egg noodles',
    at(23, 24, .98, wavy(straw, wood), 8) + path('M6 17 42 24l-2 10-36-7Z', red) +
    dots([[14, 23], [23, 25], [32, 27]], 1.9, cream),
  ],
  [
    'udon',
    'Udon|Udon noodles|udon nudeln|udonnudeln|udon nudel|udon noodle',
    box(6, 7, 36, 35, 3, paper) + line('M11 16q13-9 24 0t-12 8-7 10q12 6 21 0', steel, 3.8) +
    path('M7 9h12v31H7Z', navy, 1.9) + dots([[13, 17], [13, 24], [13, 31]], 1.8, paper),
    -8,
  ],
  [
    'soba',
    'Soba|Soba noodles|soba nudeln|sobanudeln|buchweizennudeln|buckwheat noodles',
    sticks(tan, navy) + line('M17 22h14', paper, 3.5),
    9,
  ],
  [
    'paella-rice',
    'Paella-Reis|Paella rice|paellareis|bomba reis|reis für paella|bomba rice',
    sack(straw, orange, rice(paper) + dots([[11, 17], [35, 32], [25, 11]], 4, green, 2)),
    7,
  ],
  [
    'sushi-rice',
    'Sushireis|Sushi rice|sushi reis|reis für sushi|sticky rice|japanese rice',
    sack(paper, navy, box(6, 9, 36, 31, 13, paper, 3.4) + box(16, 21, 16, 19, 1, slate, 3)),
    8,
  ],
  [
    'nori',
    'Noriblätter|Nori sheets|nori|nori blätter|algenblätter|sushi nori|noriblaetter|seetangblätter|sushi algen|sushi seaweed|nori seaweed|nori sheet|seaweed sheets',
    turn(12, box(8, 7, 30, 35, 2, olive)) + turn(
      -6,
      box(6, 6, 30, 34, 2, green) +
        line('M12 14h18m-18 6h18m-18 6h9', olive, 3.2),
    ) + dot(33, 31, 10, slate, 2.4) + dot(33, 31, 7, paper, 2) + dot(33, 31, 3, coral),
  ],
  [
    'dumpling-bread',
    'Knödelbrot|Bread cubes|semmelwürfel|würfelbrot|brot für knödel|bread for dumplings',
    packet(cream, wood, bread),
    8,
  ],
  [
    'bread-dumplings',
    'Semmelknödel|Bread dumplings|semmelknödel im kochbeutel|brezenknödel|brotknödel|bread dumpling',
    round(wood) + dots([[26, 12], [12, 32], [36, 25]], 1.7, green),
    -10,
  ],
  [
    'thuringian',
    'Thüringer Klöße|Thuringian dumplings|thüringer kloss|thüringer kloß|thüringer knödel|thüringer kartoffelklöße',
    plate(red, round(leaf)),
    6,
  ],
  [
    'dumplings-half',
    'Klöße halb und halb|Half-and-half dumplings|knödel halb und halb|halb und halb klöße|halb und halb knödel',
    crate(cream, green, round(wood)),
    5,
  ],
  [
    'dumpling-dough',
    'Kloßteig|Dumpling dough|knödelteig|kloßmasse|kloßteig fertig|kartoffelkloßteig|kartoffelknödelteig|potato dumpling dough',
    packet(tan, green, potato + at(35, 25, .64, dot(24, 24, 17, cream, 4))),
    -9,
  ],
  [
    'choc-granola',
    'Schoko-Knuspermüsli|Chocolate granola|knuspermüsli schoko|schoko knuspermüsli|schokoknuspermüsli|schoko crunch|schoko crunchy|schoko granola|knuspermüsli schokolade|chocolate crunch granola|choc granola',
    granola(cream, cocoa, chips),
    8,
  ],
  [
    'choc-muesli',
    'Schokomüsli|Chocolate muesli|schoko müsli|müsli schoko|schokoladenmüsli|schokoladen müsli|choc muesli',
    salad(tan, cream, dots([[13, 18], [22, 14], [30, 18], [34, 14], [25, 22]], 2.9, cocoa, 1)) +
    at(35, 14, .48, bar(brown, red), 14),
    -6,
  ],
  [
    'choc-cereal',
    'Schokoflakes|Chocolate cereal|schoko flakes|schoko pops|schokopops|schoko cornflakes|schokocornflakes|schokobällchen|schokocerealien|cocoa puffs|coco pops|chocolate flakes',
    crate(brown, wood, dots([[13, 12], [34, 15], [23, 23], [12, 35], [35, 35]], 7, tan, 3.3)),
    8,
  ],
  [
    'nut-granola',
    'Nussmüsli|Nut muesli|nuss müsli|müsli nuss|nussknuspermüsli|nussmischung müsli|nuss granola|nut granola',
    granola(tan, green, at(30, 26, .88, kernel(brown), 38)),
    -7,
  ],
  [
    'chocolate-porridge',
    'Schokoporridge|Chocolate porridge|porridge schoko|schoko porridge|schokoladen porridge|chocolate oatmeal',
    bowl(sky, wood) + dots([[14, 22], [22, 24], [30, 21], [34, 25]], 2.6, cocoa) +
    at(30, 14, .4, drop(brown)),
    8,
  ],
];
