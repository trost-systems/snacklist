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
  grey,
  ink,
  leaf,
  line,
  mirror,
  navy,
  orange,
  oval,
  paper,
  path,
  red,
  sky,
  steel,
  straw,
  tan,
  teal,
  turn,
  wood,
} from './ink.mjs';

import { bowl, caseBox, crate, flower, grain, packet, sack } from './vessels.mjs';
import { noodles, salad } from './deli.mjs';
import { herb } from './herbs.mjs';
import { corn } from './vegetables.mjs';

// Grain length, packaging and pasta shapes do the work at 32 px.
export const rice = (colour = cream) =>
  [0, 1, 2].map((n) => turn(-31 + n * 35, oval(24 + (n - 1) * 11, 23, 5.4, 15, colour, 3.4))).join('');
const riceBowl = (colour = paper, grains = tan, bowl = red) =>
  salad(colour, bowl, line('M12 17l3-3m1 8 4 1m1-11 3 3m4 6 3-3m2-5 3 2', grains, 3.3));
const grainsOnTop = (colour) =>
  dots([[11, 19], [15, 14], [18, 21], [24, 12], [25, 19], [29, 23], [33, 17]], 1.8, colour);
const spoon = line('M28 20 41 6', ink, 6.6) + line('M28 20 41 6', grey, 2.7);
const tube = (cut, length = 30) =>
  box(15, 9, 18, length, 4, straw, 3.4) +
  oval(24, 10, 9, 5, cut, 3) + line('M20 20v14m7-15v12', wood, 2.8);
const pair = (shape) => at(16, 20, .76, shape, 17) + at(31, 28, .76, shape, 15);
const spiral = line('M24 7v34', gold, 9) +
  [10, 23, 36].map((y) => turn(-29, box(10, y - 5, 28, 10, 5, straw, 2.9), 24, y)).join('');
const elbow = path('M6 30C2 4 39 3 42 17l-9 12Q22 19 21 32Z', straw, 3.1) +
  oval(14, 32, 8, 5, gold, 3.1) + line('M14 21q3-7 11-7', paper, 3.7);
const lasagna = path('M5 8q5-6 10-1t10 0q5-6 10 0l6-1v34l-6 1q-5-6-10 0t-10 0q-4-4-10 0Z', straw, 3) +
  line('M13 15v16m7-18v11', cream, 3.5);
const nest = (colour) =>
  oval(24, 25, 19, 15, colour) +
  line('M7 21q13 14 35 4M10 15q11 12 27 3M13 33q12 6 25-1', wood, 3.3) + oval(25, 16, 10, 5, cream, 2.2);
const flakes = (colour) => dots([[14, 14], [28, 10], [34, 26], [14, 31], [25, 38]], 6.5, colour, 2.9);
const chip = path('M24 6Q10 10 10 25C8 34 31 44 38 35q4-18-14-29Z', gold, 3.4) +
  line('M18 22l6-7', cream, 3);
const loose = (colour, paper) => sack(paper, colour, grain(colour));
export const cereal = (colour) =>
  salad(
    cream,
    colour,
    dots([[14, 17], [24, 20], [33, 15]], 4.8, gold, 1.9) +
      dots([[14, 17], [24, 20], [33, 15]], 1.5, brown),
  );

export const grains = [
  ['basmati', 'basmatireis|basmati rice|basmati|basmati reis', sack(cream, teal, rice(paper)), -8],
  ['jasmine-rice', 'jasminreis|jasmine rice|jasmin reis|duftreis', sack(paper, green, flower(paper)), 6],
  ['brown-rice', 'vollkornreis|brown rice|naturreis|brauner reis', riceBowl(tan, brown, teal), -5],
  [
    'wild-rice',
    'wildreis|wild rice|wildreismischung',
    riceBowl(brown, straw, cream) + at(33, 14, .48, grain(green)),
    8,
  ],
  [
    'risotto',
    'risottoreis|risotto rice|arborio|risotto|risotto reis|arborio rice',
    packet(straw, red, flakes(paper)),
    7,
  ],
  [
    'long-grain',
    'langkornreis|long grain rice|parboiled reis',
    riceBowl(paper, steel, navy) + at(35, 12, .44, rice(cream), 12),
    -6,
  ],
  ['rice-pudding', 'milchreis|rice pudding|rundkornreis', riceBowl(cream, wood, red) + spoon, 5],
  [
    'rice-noodles',
    'reisnudeln|rice noodles|glasnudeln|rice vermicelli',
    bowl(red, cream) + at(24, 15, .71, mirror(noodles)) +
    line('M30 17 42 5M34 22l10-11', ink, 2.7),
    -6,
  ],
  [
    'rice-paper',
    'reispapier|rice paper|spring roll wrappers',
    dot(25, 22, 17, grey, 2.5) + dot(20, 25, 16, paper, 2.5) +
    path('M6 31 34 19q6 12-6 19Z', cream),
    8,
  ],
  ['fusilli', 'fusilli|fusilli|spirelli|spiralnudeln|spirali|rotini|corkscrew pasta', pair(spiral)],
  [
    'penne',
    'penne|penne pasta|rohrnudeln italienisch',
    pair(
      path('M16 14 32 4v30L16 44Z', straw, 3.5) + path('M16 14 32 4q0 13-16 10Z', wood, 2.8) +
        line('M21 19v13', paper, 3.5),
    ),
  ],
  ['rigatoni', 'rigatoni|rigatoni pasta|tortiglioni', pair(tube(gold))],
  [
    'macaroni',
    'makkaroni|macaroni|maccheroni|macaroni pasta|makkaronis|hörnchen nudeln|hörnchennudeln|hörnli|elbow pasta|elbow macaroni',
    at(18, 18, .72, elbow, -10) + at(29, 30, .74, elbow, 142),
  ],
  [
    'lasagne-sheets',
    'lasagneplatten|lasagna sheets|lasagneblätter|lasagne nudeln|lasagne sheets|lasagna noodles',
    at(18, 22, .75, lasagna, -8) + at(29, 26, .74, lasagna, 11),
  ],
  ['tagliatelle', 'tagliatelle|tagliatelle pasta|bandnudeln|fettuccine|nudelnester', nest(straw), -10],
  [
    'instant-noodles',
    'instantnudeln|instant noodles|instant nudeln|ramen|ramennudeln|cup noodles|ramen nudeln|instant ramen|ramen noodles|instant ramen noodles|instantnudel|nudeln instant',
    packet(red, straw, noodles),
    -10,
  ],
  [
    'dumpling-mix',
    'knödel|dumplings|klöße|kartoffelknödel|kartoffelklöße|kloß|kloss|kartoffelkloß|potato dumplings|dumpling',
    dots([[14, 28], [33, 28], [23, 16]], 10, cream, 2.6) +
    line('M12 26l3 4m15-3 4 4M21 14l3 3', green, 2.9),
    8,
  ],
  [
    'taco',
    'taco|tacos|taco shells|tacoschalen|tacoschiffchen',
    path('M5 27Q4 6 31 11q9 2 12 19L5 38Z', gold) +
    path('M10 29Q3 19 13 17q2-9 13-2 14-10 16 11Z', leaf) +
    dots([[15, 21], [27, 16], [34, 24]], 4, red, 1.9) +
    path('M5 34Q8 14 21 19q13-2 22 17-11 6-38-2Z', straw) +
    dots([[16, 29], [25, 26], [30, 32]], 1.6, wood),
    -7,
  ],
  ['bulgur', 'bulgur|bulgur wheat|bulgurweizen', sack(tan, brown, grain(straw)), 7],
  [
    'couscous',
    'couscous|couscous|cous cous|kuskus',
    salad(straw, teal, grainsOnTop(wood)) + at(28, 12, .47, herb()),
    5,
  ],
  ['millet', 'hirse|millet|goldhirse|hirsekörner', packet(cream, orange, grain(gold)), -7],
  [
    'quinoa',
    'quinoa|quinoa|quinoa tricolore|weiße quinoa|tricolor quinoa',
    salad(tan, navy, grainsOnTop(cocoa)) + dots([[19, 15], [24, 23], [31, 12]], 2.2, paper),
    -8,
  ],
  ['polenta', 'polenta|polenta|maisgrieß|cornmeal|maisgries', sack(straw, green, corn), -10],
  [
    'semolina',
    'grieß|semolina|gries|weizengrieß|hartweizengrieß|weichweizengrieß',
    loose(gold, cream),
    6,
  ],
  ['cornflakes', 'cornflakes|corn flakes|corn flakes natur', crate(gold, orange, flakes(straw)), 7],
  [
    'cereal',
    'cerealien|cereal|frühstücksflocken|frühstückscerealien|breakfast cereal',
    cereal(red) + spoon,
    -6,
  ],
  [
    'muesli',
    'müsli|muesli|müesli|früchtemüsli|birchermüsli|basismüsli|früchte müsli|bircher müsli|fruit muesli',
    salad(tan, sky, grainsOnTop(brown)) + dots([[14, 13], [25, 16], [33, 21]], 3.5, berry, 1.5) +
    dots([[20, 22], [32, 11]], 3.1, navy, 1.5),
    4,
  ],
  [
    'granola',
    'granola|granola|knuspermüsli|crunchy müsli',
    sack(cream, wood, flakes(tan)) + dots([[19, 21], [31, 31], [16, 28]], 2, berry),
    -8,
  ],
  [
    'flakes',
    'flocken|flakes|getreideflocken|dinkelflocken|spelt flakes|getreide flocken',
    packet(tan, brown, flakes(cream)),
    6,
  ],
  [
    'breadcrumbs',
    'paniermehl|breadcrumbs|semmelbrösel|panierbrösel|brösel|panko|bread crumbs',
    caseBox(straw, wood, path('M10 42V23Q-3 1 24 6q28-2 14 17v19Z', tan, 4)),
    -11,
  ],
  [
    'croutons',
    'croutons|croutons|croûtons|brotwürfel',
    [[16, 13, -24], [33, 22, 13], [18, 32, 24]].map(([x, y, a]) =>
      turn(
        a,
        box(x - 8, y - 7, 16, 15, 3, wood) + box(x - 5, y - 4, 9, 9, 2, straw, 0) +
          dot(x, y, 1.4, brown),
        x,
        y,
      )
    ).join(''),
  ],
  [
    'popcorn-kernels',
    'popcornmais|popcorn kernels|popcorn mais|puffmais|popping corn|popping kernels|popping corn kernels|popcorn kernmais|unpopped popcorn|pop corn kernels|popcorn kerne|popcornkerne|mais zum poppen|mais für popcorn|popcorn körner|popcornkörner',
    packet(cream, red, chip),
    7,
  ],
];
