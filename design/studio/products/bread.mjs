import {
  at,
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
  line,
  oval,
  paper,
  path,
  red,
  snow,
  straw,
  tan,
  turn,
  wood,
} from './ink.mjs';

// A cut loaf leaves room for the crumb, scoring and seeds. The rolls
// keep the dome. Use a single strong fold for thin flatbreads.
export const baguette = box(16, 1, 16, 46, 8, gold) +
  line('M19 11l6-3m-6 13 7-4m-7 14 7-5m-7 14 7-5', cream, 3.8);
export const bun = (crust = gold) =>
  path('M4 28Q4 10 24 10t20 18q-1 10-20 10T4 28Z', crust) +
  path('M5 29q18 5 38 0-5 10-19 9T5 29Z', cream);
const seeds = line('M15 20l2-2m4 6h2m5-7 2 2m4 5 1-2m-13-7h1', paper, 2.4);
export const pretzel = (crust = brown) =>
  [ink, crust].map((c, i) =>
    line('M12 31C28 25 24 9 34 9 46 9 43 39 24 39S2 9 14 9C24 9 20 25 36 31', c, i ? 4.3 : 8.6)
  ).join('') + line('M12 32h1m8 7h2m8-2 1-1M13 9h1m18 0h1', cream, 2.2);
export const loaf = (crust, inside) =>
  path('M5 16Q7 5 32 6q14 1 11 15v14L31 42H5Z', crust) +
  path('M5 18q0-9 13-9t13 10v23H5Z', inside) + line('M31 22l12-6M31 35l12-6');
const flat = (dough = cream) =>
  path('M4 23q1-12 20-12t20 12v5q0 10-20 10T4 28Z', dough) + line('M4 24q9 14 40 0');
const sticks = (colour) =>
  [13, 24, 35].map((x, i) =>
    at(x, 24, 1, box(20, i === 1 ? 4 : 9, 8, i === 1 ? 39 : 34, 4, colour), 10 * (i - 1))
  ).join('');

export const bread = [
  ['baguette', 'baguette|baguettes|stangenbrot|french bread', baguette, 42],
  [
    'baguette-roll',
    'baguettebrötchen|baguette roll|baguette rolls',
    box(4, 13, 40, 22, 10, tan) + line('M14 14l4 10m5-10 4 10m5-10 3 7', cream, 3.3),
    -33,
  ],
  [
    'roll',
    'brötchen|bread rolls|semmel|semmeln|weckle|wecken|schrippe|schrippen|roll|brötle|weizenbrötchen',
    oval(24, 24, 20, 16, tan) + path('M10 28q14-18 28-8-12-2-28 8Z', paper, 2) +
    line('M18 35q10 2 17-5', wood, 3),
    -19,
  ],
  [
    'kaiser',
    'kaiserbrötchen|kaiser roll|kaiser rolls|kaisersemmel|kaisersemmeln',
    dot(24, 24, 19, tan, 2.5) +
    Array.from({ length: 5 }, (_, i) => turn(i * 72, line('M24 24q10-8 1-18'))).join('') +
    dot(24, 24, 2.2, brown),
  ],
  [
    'part-baked',
    'aufbackbrötchen|part baked rolls|aufback brötchen|bake at home rolls',
    box(7, 5, 34, 38, 3, snow) +
    [17, 31].map((y) =>
      [16, 32].map((x) =>
        turn(-20, oval(x, y, 7, 6, tan, 2) + line(`M${x - 3} ${y}h6`, paper, 2.5), x, y)
      ).join('')
    ).join('') +
    line('M8 9h32M8 39h32', red, 2.5),
    -7,
  ],
  [
    'burger-buns',
    'burgerbrötchen|burger buns|burger brötchen|burger bun|hamburgerbrötchen',
    bun() + seeds,
    -9,
  ],
  [
    'hotdog-roll',
    'hotdog brötchen|hot dog buns|hot dog brötchen|hotdogbrötchen|hotdog buns',
    box(3, 14, 42, 20, 10, tan) + path('M7 25q3-9 34 0-18 8-34 0Z', cream, 2) +
    line('M12 19h8', paper, 2.5),
    -36,
  ],
  [
    'wholemeal-roll',
    'vollkornbrötchen|wholemeal roll|körnerbrötchen|wholemeal rolls|whole grain buns',
    oval(24, 24, 20, 16, brown) + path('M7 23q17-7 33-4Q26 29 7 23Z', cream, 1.8) +
    line('M13 17l3-1m6-3 3 1m9 13-3 4m-7-3v3m-7 1-4-3', tan, 2.4),
    -16,
  ],
  [
    'pretzel',
    'brezel|pretzel|brezeln|laugenbrezel|laugenbrezeln|brezen|soft pretzel|soft pretzels|brezn',
    pretzel(),
    -10,
  ],
  [
    'pretzel-roll',
    'laugenbrötchen|pretzel bun|laugenweck|laugenweckle|pretzel buns',
    dot(24, 24, 18, brown, 2.5) + path('M14 10 24 20l11-8-7 12 9 11-13-7-11 9 7-13Z', cream, 1.9) +
    dots([[13, 22], [25, 35], [35, 22], [23, 14]], 1.35, paper),
    12,
  ],
  [
    'pretzel-stick',
    'laugenstange|soft pretzel stick|laugenstangen|laugenstick',
    box(4, 14, 40, 20, 10, brown) + line('M14 15l4 6m5-6 4 6m4-6 4 6', cream, 4) +
    dots([[11, 26], [18, 30], [25, 25], [32, 29], [38, 24]], 1.35, paper),
    -42,
  ],
  [
    'milk-roll',
    'milchbrötchen|milk rolls|milchweckchen|milk bun|milk buns',
    at(23, 18, .91, bun(tan), -12) + at(25, 31, .85, bun(straw), 11) +
    line('M15 27l4 4m3-5 5 4', paper, 3),
  ],
  [
    'raisin-roll',
    'rosinenbrötchen|raisin bun|rosinenweckchen|raisin buns',
    bun(tan) + dots([[13, 24], [19, 16], [23, 25], [29, 19], [36, 25]], 2.5, cocoa),
    17,
  ],
  [
    'breadsticks',
    'grissini|bread sticks|breadstick|breadsticks|brotstangen',
    sticks(gold) + box(8, 27, 32, 8, 2, coral),
    -5,
  ],
  [
    'bagel',
    'bagel|bagels',
    oval(24, 24, 20, 17, wood) + oval(24, 23, 7, 6, cream) + line('M17 25q4-6 14 0') +
    line('M10 24v-2m6-7 3-2m7 0 3 1m6 5 2 2m-1 8-2 2m-8 3h-3m-6-2-2-2', cream, 2.6),
    -20,
  ],
  [
    'ciabatta',
    'ciabatta|ciabatta|ciabattabrot|ciabattas',
    path('M6 17q2-4 9-4l22 2q6 0 6 8t-6 11l-23 1q-12-1-8-18Z', tan) +
    line('M7 27q1 7 14 3l20-2', wood, 2.6) + line('M10 21l8-2m7 1 11-1', cream, 4) +
    dots([[16, 25], [31, 24], [36, 22]], 1.5, brown),
    -30,
  ],
  [
    'farmhouse',
    'bauernbrot|farmhouse loaf|holzofenbrot|bauernlaib|country bread',
    path('M4 26Q4 9 24 9t20 17q0 13-20 13T4 26Z', brown) +
    line('M10 24l16-12m-7 16 15-13m-5 14 10-8M12 17l13 11m-2-16 12 11', tan, 2.7) +
    line('M7 30q17 7 34 0'),
    -9,
  ],
  [
    'spelt',
    'dinkelbrot|spelt bread|dinkellaib',
    loaf(wood, tan) +
    path('M19 30q-10-1-9-9 10 0 9 9Zm0 4q-1-9 8-9 1 8-8 9Z', cream, 1.9) + line('M19 28v10'),
    -5,
  ],
  [
    'multigrain',
    'mischbrot|mixed grain bread|graubrot|multigrain bread|mehrkornbrot|körnerbrot',
    loaf(brown, tan) + line('M9 33 23 16m-6 21 9-12', wood, 2.6) +
    dots([[13, 20], [23, 32], [17, 28]], 1.8, cocoa),
    5,
  ],
  [
    'wholemeal',
    'vollkornbrot|wholemeal bread|whole grain bread|wholegrain bread|whole wheat bread',
    loaf(wood, brown) + line('M12 16l2 3m6 0h3m-9 9 2-1m7 1 2-3m-14 8 3 3m7-1 3-1', cream, 2.7),
    -6,
  ],
  [
    'rye',
    'roggenbrot|rye bread',
    path('M4 24q0-13 18-13t21 10v14Q18 41 4 35Z', brown) +
    path('M4 24q0-9 12-9t11 9l-1 14H4Z', wood) + line('M29 22l14-3M20 11l6 4m2-4 6 4', cream, 2.8) +
    dots([[10, 24], [19, 22], [16, 31], [22, 27], [9, 32]], 1.5, cocoa),
    -9,
  ],
  [
    'pumpernickel',
    'pumpernickel|pumpernickel|schwarzbrot|black bread',
    box(12, 9, 30, 27, 3, wood) + box(6, 14, 30, 27, 3, cocoa) +
    line('M11 21h2m8-1 1 4m6-5 2 2m-12 7-3 2m11-1 1 1m-15 5h2m9 1 1-2', tan, 2.5),
    -9,
  ],
  [
    'crisp',
    'knäckebrot|crispbread|knäcke|knäckebrote|crisp bread',
    turn(12, box(15, 6, 23, 34, 2, wood)) + turn(
      -11,
      box(10, 9, 22, 34, 2, tan) +
        [15, 22, 29, 36].map((y, i) =>
          dots(i % 2 ? [[15, y], [21, y], [27, y]] : [[18, y], [24, y]], 1.7, brown)
        ).join(''),
    ),
  ],
  [
    'rusk',
    'zwieback|rusks|rusk',
    turn(13, box(14, 8, 25, 32, 7, wood)) +
    turn(
      -7,
      box(9, 11, 24, 31, 8, gold) + box(13, 15, 16, 23, 6, cream, 0) +
        dots([[18, 22], [24, 27], [17, 32]], 1.6, tan),
    ),
  ],
  [
    'flatbread',
    'fladenbrot|flatbread|fladenbrote|flat bread',
    flat(tan) + line('M9 19l17-7m-12 13 23-10m-13 13 16-8M13 15l15 12m-5-15 12 12', brown, 2),
    -12,
  ],
  [
    'naan',
    'naan|naan bread|knoblauch naan|garlic naan',
    path('M4 31Q6 10 33 6q13-2 9 15-2 18-22 20-16 4-16-10Z', cream) +
    line('M12 23q0-4 5-5m6-3 6-2m6 9q0 5-5 6m-11 7q-6 1-8-3', wood, 3.7) +
    dots([[21, 22], [17, 28], [25, 31], [30, 20], [38, 14]], 1.7, green),
  ],
  [
    'focaccia',
    'focaccia|italian flatbread',
    path('M5 20 13 9h30l-5 23-7 8H5Z', wood) + path('M5 28 13 9h30l-8 19Z', tan) + line('M35 28l-4 12') +
    dots([[16, 17], [24, 22], [33, 14]], 3.4, red, 1.8) +
    line('M17 22l-5 2m10-10 5 1m3 8 4-3', green, 2.8),
    -9,
  ],
  [
    'pita',
    'pita|pita bread|pitta|pitabrot|pitataschen|pita pockets',
    path('M5 19q8-11 18-10t19 10q1 22-18 22T5 19Z', tan) + oval(24, 19, 19, 8, cream) +
    path('M10 19q10-9 28 0-13 6-28 0Z', brown, 2) + line('M15 30l4 3m7 2 5-2', wood, 3),
    -13,
  ],
  [
    'tortilla',
    'tortilla|tortillas|weizentortillas|maistortillas|tortilla wraps',
    oval(24, 31, 20, 8, tan) + oval(24, 25, 20, 9, cream) + oval(24, 19, 20, 10, cream) +
    line('M11 18l3-1m9-3 3 1m3 6 3-3m-13 4h3', wood, 2.8),
    -7,
  ],
  [
    'wrap',
    'wrap|wraps|tortilla wrap|wrap fladen',
    path('M10 12Q8 6 24 6t14 6l-7 31H17Z', cream) + oval(24, 13, 14, 7, tan) +
    path('M18 13q5-6 14 1-3 12-14 2l6-3 2 2M14 25l19 11') +
    dots([[14, 19], [30, 24], [21, 35]], 1.4, wood),
    18,
  ],
];
