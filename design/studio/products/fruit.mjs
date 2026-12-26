import {
  at,
  berry,
  blue,
  blush,
  brown,
  cocoa,
  coral,
  cream,
  dot,
  dots,
  gold,
  green,
  ink,
  lavender,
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
  plum,
  red,
  rust,
  sky,
  straw,
  turn,
  wood,
} from './ink.mjs';

// Leave enough solid flesh between the seeds for a fruit to read at 32 px.
export const sprig = path('M23 13Q26 3 39 5 35 15 23 13Z', leaf);
export const lemon = path('M8 15q5-10 21-7 12-1 12 7c7 12-2 23-19 24q-16 7-16-5Q1 23 8 15Z', straw) +
  line('M11 24q0-7 8-9', paper, 3) + dots([[28, 30], [33, 26]], 1.25, wood);
export const citrus = (skin, pulp, count = 6) =>
  dot(24, 24, 20, skin, 2.5) + dot(24, 24, 16, cream) + dot(24, 24, 13.8, pulp) +
  Array.from({ length: count }, (_, i) => turn(360 * i / count, line('M24 24V10', cream, 2.6))).join(
    '',
  ) +
  dot(24, 24, 3, cream);
export const strawberry = path('M24 14Q6 6 6 24q1 10 14 18 5 4 11-2 12-12 11-19-2-13-18-7Z', red) +
  path('M24 14Q15 16 11 8l9 1q-2-4 0-5l6 5q6-5 10-3l-5 6q6 0 7 6l-12-2-6 6Z', leaf) +
  line('M13 21v2m3 5 1 2m9-6v2m6 2-1 2m-7 4v2m12-15v1', cream, 2.6);
export const cherries = path('M11 31q2-12 14-24 0 12 10 22', null, 2.8) + sprig +
  dot(13, 33, 10, berry, 2.5) + dot(33, 31, 11, red, 2.5) + line('M8 31q1-3 4-3m16 0q1-3 4-3', blush, 3);
export const grapes = (colour = plum) =>
  line('M19 11 13 4') + sprig +
  dots([[24, 37], [17, 27], [31, 27], [11, 17], [24, 17], [37, 17]], 6.8, colour, 2.4) +
  dots([[8, 15], [22, 15], [35, 15], [15, 26], [29, 26], [22, 36]], 1.5, lavender);
export const pear =
  path('M17 16q2-7 7-7t7 8c0 5 10 7 10 16 0 7-8 11-17 11S7 40 7 33c0-9 9-11 10-17Z', leaf) +
  path('M24 10q5-7 14-6-4 8-14 6Z', green, 2) + line('M24 9 21 4') +
  line('M14 34q-1-4 3-7', cream, 3) + dots([[30, 35], [35, 32], [32, 29]], 1.15, brown);
export const peach = path('M22 14C7 8 1 24 9 35q4 6 15 9C40 39 48 19 35 14q-4-2-13 0Z', coral) +
  line('M20 14q12 6 4 22') + sprig + line('M12 25q0-4 3-5', blush, 3);
export const raspberry = (colour = berry, shade = pink) =>
  path('M24 13q-4-9-16-6l9 8q-8-1-9 7h30l-5-8q6-5 6-9-10-1-15 8Z', green) +
  dots([[24, 37], [17, 29], [31, 29], [12, 20], [35, 20], [24, 18], [24, 27]], 6.7, colour, 2.3) +
  dots([[10, 19], [22, 16], [33, 19], [22, 25], [16, 28], [22, 36]], 1.35, shade);
export const watermelon = path('M4 13h40q0 26-20 26T4 13Z', green) +
  path('M7 13h34q0 22-17 22T7 13Z', lime, 0) + path('M10 13h28q0 19-14 19T10 13Z', coral, 0) +
  line('M5 13h38m-27 6-1 2m9 2v3m8-7 1 2', ink, 2.5);
export const mango = path('M9 35C20 22 5 10 26 6c15-3 21 16 13 27-9 13-27 12-32 8q-2-3 2-6Z', gold) +
  path('M27 8q14-2 13 12-7-8-16-5Z', orange, 0) + line('M20 25q1-8 6-10', cream, 3) +
  path('M25 7Q15 0 7 9q13 6 18-2Z', green);
export const pineapple = path('M21 21Q21 9 9 8q5-3 11 2L22 3l6 8 8-5-4 9 6 1-13 8Z', green) +
  oval(24, 29, 14, 15, gold) +
  line('M12 23q6 10 19 16m-13-22q10 10 17 14M13 31q10-2 17-13m-11 22q14-9 16-17', brown, 2);
export const berries = dot(15, 27, 11, navy, 2.5) + path('M10 25l4-1 2-4 2 4 4 2-6 4Z', sky, 1.8) +
  at(28, 19, .78, strawberry, 14) + at(29, 31, .64, raspberry(), -14);
export const coconut = dot(28, 20, 16, brown, 2.5) + dots([[23, 11], [32, 13], [25, 18]], 2, cocoa) +
  turn(
    15,
    path('M5 30c1 20 34 19 35-1Z', brown) + oval(22.5, 29, 17.5, 9, paper) +
      oval(22.5, 29, 10.5, 4, cream, 2),
    23,
    28,
  );
const currants = (c, l) =>
  sprig + line('M23 11q-15 8 1 25m-6-17 16 8m-14-6-9 5') +
  dots([[10, 27], [23, 20], [35, 28], [25, 37]], 6.7, c, 2.4) +
  dots([[8, 25], [21, 18], [33, 26], [23, 35]], 1.65, l);

export const fruit = [
  ['lemon-fruit', 'zitrone|lemon|zitronen', lemon, -20],
  ['lime', 'limette|lime|limetten', citrus(green, lime, 7), 8],
  [
    'orange',
    'orange|oranges|apfelsine|apfelsinen',
    dot(24, 26, 17.5, orange, 2.5) + sprig + line('M24 10 20 4') + line('M12 24q0-4 4-6', cream, 3) +
    dots([[32, 29], [28, 34], [34, 33]], 1.2, rust),
    6,
  ],
  [
    'clementine',
    'clementine|clementines|satsuma|satsumas',
    oval(24, 28, 20, 15, orange) + turn(15, sprig) + path('m18 13 7 1 4-4 1 5 4 1-11 3Z', green) +
    line('M12 25q1-3 5-4', cream, 3) + line('M17 39q-6-8 0-15m15 0q5 9 0 15', rust),
    -11,
  ],
  [
    'mandarin',
    'mandarine|mandarin|mandarinen',
    path('M5 18q-1 20 14 20 10 0 18-19Q19 37 5 18Z', orange) +
    turn(-23, oval(15, 22, 10, 14, gold) + path('M7 22Q18 19 20 10', null, 2.1), 15, 22) +
    turn(16, oval(30, 23, 11, 15, orange) + line('M26 10q2 21 13 21', cream, 2.5), 30, 23) +
    path('M7 35q24 5 37-6-8 16-22 14Z', gold),
  ],
  ['blood-orange', 'blutorange|blood orange|blutorangen', citrus(orange, red, 8), 22],
  ['grapefruit', 'grapefruit|grapefruits|pampelmuse|pampelmusen', citrus(straw, coral, 10), 14],
  [
    'pomelo',
    'pomelo|pomelos',
    path('M22 8c-5 1-6 9-12 12-11 10-3 23 14 23 18 0 23-16 13-23-8-6-7-13-15-12Z', straw) +
    turn(-10, sprig) + at(27, 30, .68, citrus(lime, blush, 7), -12),
  ],
  ['pear', 'birne|pear|birnen', pear, 8],
  [
    'quince',
    'quitte|quince|quitten',
    path('M22 10c6-3 10 4 11 8 14 4 10 20 4 21q-5 6-11 3-7 4-11-2-12-1-9-14-2-9 9-9 2-8 7-7Z', straw) +
    line('M23 12 17 4m15 19q8 11-4 16') + sprig + line('M12 28q0-4 4-5', paper, 3),
    -10,
  ],
  [
    'apricot',
    'aprikose|apricot|aprikosen',
    dot(20, 21, 15, orange, 2.5) + line('M14 8q9 13 5 22') + sprig +
    oval(29, 31, 14, 12, gold) + oval(29, 31, 5, 7, brown),
    -6,
  ],
  ['peach', 'pfirsich|peach|pfirsiche', peach, 6],
  [
    'nectarine',
    'nektarine|nectarine|nektarinen',
    dot(23, 26, 18, red, 2.5) + sprig + path('M11 26q6-16 18-11 6 1 6 9L25 39Q14 36 11 26Z', gold, 0) +
    oval(26, 26, 5, 8, brown) + line('M9 20q4-6 8-6', cream, 2),
    11,
  ],
  [
    'plum',
    'pflaume|plum|pflaumen',
    oval(23, 27, 17, 16, plum) + sprig + line('M22 12q14 6 7 25') + line('M12 24q1-5 6-6', lavender, 3),
    -5,
  ],
  [
    'damson',
    'zwetschge|damson|zwetschgen|zwetschke|zwetschken',
    turn(9, oval(16, 21, 10, 16, navy) + line('M12 22q-1-7 3-9', lavender, 3), 16, 21) +
    turn(
      24,
      oval(30, 28, 11, 16, plum) + oval(30, 28, 8, 13, straw, 0) + oval(30, 28, 4, 8, brown),
      30,
      28,
    ),
  ],
  [
    'mirabelle',
    'mirabelle|mirabelle plums|mirabellen',
    turn(-5, sprig) + line('M27 12 15 25m14-15 4 18') + dot(15, 26, 11, gold, 2.5) +
    dot(32, 32, 11, straw, 2.5) +
    dots([[9, 25], [13, 21], [14, 26], [36, 35], [32, 38], [38, 31]], 1.45, rust),
  ],
  ['cherries', 'kirsche|cherries|kirschen|kirsch', cherries, 4],
  ['strawberry', 'erdbeere|strawberry|erdbeeren', strawberry, 10],
  ['raspberry', 'himbeere|raspberry|himbeeren', raspberry(red, blush), -7],
  [
    'blackberry',
    'brombeere|blackberry|brombeeren',
    turn(-12, raspberry(plum, lavender)) +
    dot(32, 35, 6.6, plum, 2.3) + dot(30, 33, 1.5, lavender),
  ],
  [
    'blueberry',
    'blaubeere|blueberry|blaubeeren|heidelbeere|heidelbeeren',
    dot(17, 19, 12, navy, 2.5) + sprig + dot(23, 31, 12, blue, 2.5) + dot(32, 22, 11, navy, 2.5) +
    path('m27 19 5 1 4-4 1 6 2 2-6 1-2 3-2-5Z', lavender, 1.8) +
    line('M10 17q2-4 5-4m0 18 2-3', sky, 2.5),
  ],
  [
    'gooseberry',
    'stachelbeere|gooseberry|stachelbeeren',
    oval(23, 25, 17, 16, lime) +
    line('M23 9q-23 13-1 31M23 9q19 18 0 31M23 9v32m-3 2 3-3 3 3M23 9l-5-5') +
    sprig,
    17,
  ],
  ['redcurrant', 'johannisbeere|redcurrants|johannisbeeren|rote johannisbeeren', currants(red, blush)],
  [
    'blackcurrant',
    'schwarze johannisbeeren|blackcurrants|schwarze johannisbeere|cassis',
    currants(plum, lavender) + dot(11, 14, 6, plum, 2.2) + dot(9, 12, 1.6, lavender),
    8,
  ],
  ['berries', 'beere|berries|beeren|berry mix|mixed berries', berries],
  ['grapes', 'trauben|grapes|traube|weintrauben|weintraube|rote trauben', grapes()],
  [
    'green-grapes',
    'grüne trauben|green grapes|grüne weintrauben|helle trauben|white grapes',
    at(25, 25, .96, grapes(leaf), -13) +
    dot(13, 35, 6, leaf, 2.4) + dot(11, 33, 1.7, cream),
  ],
  ['watermelon', 'wassermelone|watermelon|wassermelonen', at(26, 24, 1, watermelon, -14)],
  [
    'melon',
    'melone|melon|melonen',
    oval(24, 23, 20, 17, leaf) + line('M23 6q-23 17 0 34M24 6q21 19 1 34M24 6v34') +
    path('M8 22l35 4q-3 19-16 17T8 22Z', straw, 2) +
    path('M10 24q14 18 31 4-2 12-14 13T10 24Z', green, 0) + line('M16 27h4m4 1 4 1m4 0 3-1', wood, 2),
  ],
  [
    'honeydew',
    'honigmelone|honeydew|honigmelonen',
    path('M4 17q10 5 40 1Q36 60 4 17Z', lime) +
    path('M5 17Q21 1 43 18q-10 24-38-1Z', cream) + oval(24, 18, 10, 4, straw, 2) +
    line('M13 31q13 8 25-2', green, 3),
    -17,
  ],
  [
    'cantaloupe',
    'cantaloupemelone|cantaloupe|cantaloupes',
    oval(23, 24, 18, 20, olive) + oval(23, 24, 15, 17, orange, 0) + oval(23, 24, 7, 10, cream, 2) +
    line('m21 19 1 2m4 0-1 2m-4 1v2m4 2-1 2', wood, 2.5),
    23,
  ],
  [
    'kiwi',
    'kiwi|kiwis',
    oval(20, 23, 15, 17, brown) + dot(29, 28, 15, leaf, 2.5) + oval(29, 28, 5, 7, cream, 0) +
    dots([[21, 24], [25, 20], [30, 18], [35, 22], [38, 26], [37, 32], [33, 36], [27, 38], [22, 34], [
      20,
      29,
    ]], 1.25),
  ],
  ['coconut', 'kokosnuss|coconut|kokosnüsse', coconut],
  ['mango', 'mango|mangoes|mangos', mango],
  ['pineapple', 'ananas|pineapple|pineapples', pineapple, 10],
  [
    'lychee',
    'litschi|lychee|litschis|lychees',
    dot(18, 19, 14, berry, 2.5) + dots([[10, 15], [15, 11], [22, 12], [13, 21], [19, 17]], 1.7, blush) +
    dot(31, 27, 13, paper, 2.4) + path('M16 24l7 6 4-3 5 4 9-7Q45 44 31 44T16 24Z', coral),
  ],
  [
    'papaya',
    'papaya|papayas',
    path('M17 14q2-9 8-9c10 0 7 8 14 17q9 20-14 21C9 44 1 31 17 14Z', orange) +
    oval(25, 27, 8, 12, gold, 0) +
    dots([[25, 18], [21, 23], [28, 22], [25, 26], [21, 29], [29, 30], [24, 34]], 2.25),
    27,
  ],
  [
    'passion-fruit',
    'maracuja|passion fruit|passionsfrucht|passionsfrüchte|maracujas',
    dot(19, 20, 15, plum, 2.5) + line('M11 18q1-5 6-6', lavender, 3) +
    dot(29, 29, 15, cream, 2.5) + dot(29, 29, 11, gold, 1.5) +
    dots([[30, 22], [24, 25], [33, 27], [29, 30], [23, 32], [29, 36], [35, 33]], 1.55),
  ],
  [
    'fig',
    'feige|fig|feigen',
    path('M23 5q0 6 11 14c17 10 5 26-11 24C5 45-3 25 15 16q6-5 3-12Z', plum) +
    path('M22 13q0 4 10 10c9 6 4 15-9 15S7 27 16 22Z', pink, 1.8) +
    dots([[22, 22], [18, 26], [26, 27], [22, 30], [29, 32], [17, 33]], 1.5, berry),
    12,
  ],
  [
    'pomegranate',
    'granatapfel|pomegranate|granatäpfel',
    path('M17 12 15 4l8 3 8-3-1 8Q44 15 43 27q-2 16-19 16T5 27q0-10 12-15Z', berry) +
    path('M12 19q13 7 24 0 6 18-12 19T12 19Z', cream, 2) +
    dots([[16, 25], [22, 27], [29, 26], [34, 24], [19, 32], [26, 33], [32, 31]], 2.35, red),
    -12,
  ],
  [
    'persimmon',
    'kaki|persimmon|kakis|sharonfrucht',
    path('M5 23q1-12 19-12t19 12q0 17-19 18T5 23Z', orange) +
    path('M22 10q-4-5-13-2l8 7-7 3q8 5 14-1 3 6 14 4l-7-7 7-7q-8-3-16 3Z', olive) +
    line('M13 26q0 4 5 6', straw, 3),
    -6,
  ],
  [
    'physalis',
    'physalis|cape gooseberries|kapstachelbeere',
    path('M20 34Q4 29 6 9q9 1 15 9L23 4q12 6 9 16l11-6q1 12-10 20Z', cream) +
    line('M13 17l9 13 4-15') + dot(25, 31, 13, gold, 2.5) + line('M18 29q2-4 5-4', paper, 3),
  ],
  [
    'plantain',
    'kochbanane|plantains|kochbananen',
    path('M27 5h10l-2 6q14 17 0 28c-6 6-23 4-29-2l-1-6q21 4 22-12Z', leaf) +
    line('M33 16Q41 41 9 35M30 11h5') + path('M28 5h9v5h-8Z', brown),
    -10,
  ],
  [
    'fruit',
    'obst|fruit|früchte|frisches obst',
    at(16, 21, .69, pear, -24) + at(31, 19, .59, lemon, -17) + at(24, 31, .6, strawberry, 19),
  ],
];
