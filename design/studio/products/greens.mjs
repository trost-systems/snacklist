import {
  at,
  berry,
  blush,
  coral,
  cream,
  dot,
  green,
  leaf,
  lime,
  line,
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
  tan,
  teal,
  turn,
} from './ink.mjs';

export const broccoli = path('M17 43q3-13-9-21l8-5 8 9 3-10 12 4q-12 8-10 23Z', leaf) +
  path('M14 25Q0 25 6 14q2-4 9-4Q16 3 24 4q7 0 8 6 12 0 11 11-2 7-11 5-6 7-12-2Z', green) +
  line('M11 18q0-3 4-3m5-4q2-3 6-2m4 8q3-3 5 0', lime, 2.4);
export const cabbage = (outer = green, inner = lime) =>
  dot(24, 24, 19, inner, 2.5) +
  line('M13 18Q25 2 37 18q-6 8-12-1') +
  path('M25 42Q3 45 4 16q17 2 21 26Z', outer) + path('M15 42Q29 19 44 17q0 28-29 25Z', outer) +
  line('M11 27l6 8m16-6-6 7', inner, 2.5);
export const lettuce = (outer = leaf, inner = lime) =>
  path('M24 37Q7 38 9 30q-9-8 0-13-2-9 10-7Q25 0 34 10q8 0 6 11 8 5-1 13Z', inner) +
  path('M16 40Q0 36 6 25q8-1 10-11Q29 19 31 37Z', outer) +
  path('M14 39q6-10 16-11l7-10q14 6 0 19-9 7-23 2Z', outer) + line('M16 29l4 4m7 4 7-5m-8-17v6');
export const salad = at(23, 19, .78, lettuce()) + dot(35, 21, 6, red, 2) + dot(13, 17, 5, coral, 2) +
  path('M4 23h40Q39 42 24 42T4 23Z', sky) + line('M8 30h32');
export const celery = path('M15 18Q6 21 4 10l9 1Q9 1 21 5l4 6q0-10 10-6l-1 6 10-1q-1 11-13 9Z', green) +
  path('M19 43 9 17l7-1 5 7-1-12h8l-1 13 6-9 5 4-9 24Z', lime) +
  line('M20 22l3 15m5-15-2 12', green, 2);
const heart = (fill, mid) =>
  path('M21 43C6 27 3 15 13 9Q22 0 31 8q19 1-4 35Z', fill) +
  line('M24 39V13m0 11-9-9m9 15 8-8', mid, 3.8) +
  path('M23 41Q14 19 5 19q2 21 18 22Zm3 1q8-19 16-22-2 19-16 22Z', mid, 2);
const veins = (fill, mid) =>
  path('M18 40Q8 38 10 29q-9-4-4-11-3-7 6-8 4-10 11-4 8-7 13 3 12 1 6 12 6 7-3 10 0 8-9 9Z', fill) +
  line('M24 43 23 14M23 24 14 17m9 15-9-5m9-7 7-7m-6 16 11-8', mid, 3);

export const greens = [
  ['broccoli', 'brokkoli|broccoli|broccoli florets|brokkoliröschen', broccoli, 14],
  [
    'cauliflower',
    'blumenkohl|cauliflower|karfiol|blumenkohlröschen|cauliflower florets',
    path('M15 36Q2 33 7 19q-1-9 9-9 6-10 14-1 10-1 10 11 10 10-4 17Z', paper) +
    path('M24 42Q4 45 4 22q16 4 20 20Zm0 0q1-16 20-20 1 21-20 20Z', leaf) +
    line('M12 19q1-5 6-3 6-6 11-1 6-1 5 5m-15 5q0-6 6-3', tan, 2.4),
  ],
  [
    'romanesco',
    'romanesco|romanesco broccoli|romanesco cauliflower',
    path('M9 32 6 13l9 4 9-13 8 12 10-4-4 21Z', lime) +
    path('M4 22q15 1 20 19Q7 43 4 22ZM24 41q5-17 20-19-4 20-20 19Z', green) +
    path('M13 27l4-9 6 4 7-5 5 10-10 13Z', leaf, 2) + path('M16 31l9-10 7 11-8 8Z', lime, 2) +
    dot(24, 30, 2, green),
  ],
  [
    'artichoke',
    'artischocke|artichoke|artischocken',
    path('M20 34h8v10h-8Z', green) + path('M24 40Q6 29 11 10l7-1 6-5 8 7 6-2q3 21-14 31Z', leaf) +
    path('M9 23 24 11l13 11-9 13H18Z', olive) +
    path('M23 39Q8 38 6 18q15 1 17 21ZM23 39q4-22 19-21-3 19-19 21Z', leaf) +
    path('M24 41Q11 33 24 21q10 10 0 20Z', lime, 2),
    17,
  ],
  ['celery', 'staudensellerie|celery|sellerie|stangensellerie|celery sticks', celery, 8],
  ['chard', 'mangold|chard|swiss chard', veins(green, coral), -12],
  [
    'kale',
    'grünkohl|kale|kale leaves',
    path(
      'M21 35q-12 3-9-7-11-1-5-9-6-9 4-9Q14 0 22 7q8-7 12 1 12 0 7 9 5 7-4 10 1 12-10 8l-1 8h-6Z',
      green,
    ) +
    line('M23 39V13m0 7-9-5m9 14-7-3m7-3 9-7m-8 15 8-5', lime, 2.5),
    12,
  ],
  [
    'savoy',
    'wirsing|savoy cabbage|wirsingkohl',
    veins(leaf, green) +
    path('M22 42Q2 40 4 20l8 3 4 8 8 4 9-7 4-7 7-3q-1 23-22 24Z', olive) +
    line('M12 29l5 8m13-1 6-7', lime, 2),
  ],
  [
    'pointed-cabbage',
    'spitzkohl|pointed cabbage|sweetheart cabbage',
    path('M5 31Q6 8 40 5q8 35-20 38Z', lime) + line('M15 31q2-14 19-19m-4 6q3 8-4 12') +
    path('M8 39 5 19q11 1 16 13l19-7Q34 48 8 39Z', leaf),
  ],
  ['cabbage', 'kohl|cabbage|kraut|kohlkopf', cabbage()],
  [
    'white-cabbage',
    'weißkohl|white cabbage|weißkraut|weißer kohl|white cabbages',
    cabbage(lime, cream) + line('M14 15 24 25l9-11M24 25l-1 6', leaf, 2.5),
    -11,
  ],
  [
    'red-cabbage',
    'rotkohl|red cabbage|rotkraut|blaukraut|roter kohl',
    cabbage(plum, blush) + path('M14 16q5-13 19-7 5 5 4 13l-11 9Z', berry) +
    line('M19 16q2-5 8-5t7 7l-6 3-4-4m3 9-4-3', blush, 2),
    9,
  ],
  [
    'sprouts',
    'rosenkohl|brussels sprouts|kohlsprossen|brussel sprouts|brussels sprout',
    at(23, 15, .53, cabbage(), -2) + at(15, 31, .56, cabbage(), -12) + at(33, 31, .56, cabbage(), 24),
  ],
  [
    'pak-choi',
    'pak choi|bok choy|pakchoi|pak choy|bok choi',
    path('M16 26C1 15 5 6 14 10c6-11 15-5 14 5 9-8 18 6 4 13Z', green) +
    path('M17 23C2 23 2 10 11 13l21 8c0-15 19-9 8 7L31 34Z', leaf) +
    path('M14 20q11 6 9 16c3-8 10-11 14-13l-3 13q-2 7-12 7-9-1-9-6Z', paper) +
    line('M22 39V14', lime, 3),
    13,
  ],
  [
    'napa',
    'chinakohl|napa cabbage|chinese cabbage',
    heart(leaf, cream) + line('M10 15Q15 4 22 7l3 4 3-5q10 4 8 10', green, 3.8),
    18,
  ],
  [
    'chicory',
    'chicoree|chicory|chicorée|belgian endive',
    path('M22 5Q6 17 14 42h19Q42 15 22 5Z', cream) +
    path('M12 17 21 4l5 5 5-1 4 12-12 7Z', straw) +
    path('M20 42Q12 23 8 18q20 0 22 24Zm0 0q4-14 20-27 3 15-10 27Z', paper),
    20,
  ],
  [
    'endive',
    'endivie|endive|endivien|endiviensalat',
    veins(lime, green) + line('M9 13l7-3 3 3m9-2 5 3 4-2', leaf, 3) +
    path('M23 43q-9-3-12-17l8 5 5-13 3 12 9-6q-4 16-13 19Z', cream, 2),
  ],
  [
    'radicchio',
    'radicchio|red chicory',
    dot(24, 23, 18, berry, 2.5) + line('M21 31q-6-18 3-25M20 20l-7-7m9 8 10-8m-7 12 9-5', blush, 3) +
    path('M23 42Q4 39 4 17q19 3 19 25ZM23 42q5-22 21-25-3 22-21 25Z', plum) +
    line('M13 28l10 13 12-13', blush, 3),
  ],
  ['lettuce', 'kopfsalat|lettuce|head of lettuce|butter lettuce', lettuce()],
  [
    'iceberg',
    'eisbergsalat|iceberg lettuce|eissalat|iceberg',
    dot(24, 24, 19, lime, 2.5) + path('M7 16Q17 5 26 15 36 6 43 22q-9 4-9 14L20 42Z', leaf) +
    path('M11 38q3-16 17-11l4-6q8-2 11 5-7 23-32 12Z', green) + line('M12 18l7 6m5 13 10-7', lime, 2.6),
  ],
  [
    'batavia',
    'batavia|batavia lettuce|bataviasalat',
    lettuce(lime, leaf) + line('M10 14q7-9 11 0m3-4 7-3 5 6m2 8 4 5', rust, 3.2),
    7,
  ],
  [
    'oak-leaf',
    'eichblattsalat|oak leaf lettuce|eichblatt',
    path(
      'M22 42q-10-6-4-13-11 2-11-7 0-3 7-4-8-12 6-8 6-13 11 0 13-6 6 10 9 3 1 9-5 1-8-1 6 9-8 14Z',
      olive,
    ) +
    line('M23 43 25 15m0 11 6-4m-7 10-8-9', lime, 2.6),
    16,
  ],
  [
    'lollo',
    'lollo rosso|red leaf lettuce|lollo rossa|lollo rosso salat',
    veins(plum, pink) + path('M7 21q6-2 11 7l4-2 3 5 9-3 6-7q3 19-16 22Q9 41 7 21Z', olive) +
    line('M16 31l7 7 10-7', lime, 2.5),
  ],
  ['romaine', 'römersalat|romaine lettuce|romanasalat|romana salat', heart(green, lime), -14],
  [
    'lettuce-heart',
    'salatherz|lettuce heart|salatherzen|lettuce hearts|romana salatherzen|romaine hearts',
    at(16, 23, .72, heart(leaf, cream), -18) + at(31, 28, .76, heart(green, lime), 26),
  ],
  [
    'lambs-lettuce',
    'feldsalat|lambs lettuce|lamb’s lettuce|vogerlsalat|nüsslisalat|corn salad',
    Array.from(
      { length: 5 },
      (_, i) => turn(i * 72, oval(24, 15, 7, 11, green) + line('M24 25V15', lime, 2.4)),
    ).join('') + dot(24, 24, 4, leaf, 2),
  ],
  ['salad', 'salat|salad|salate|gemischter salat|mixed salad|gartensalat|garden salad', salad],
  [
    'soup-greens',
    'suppengemüse|soup vegetables|suppengrün|soup greens|mirepoix',
    at(17, 19, .63, celery, -12) + path('M14 34 33 11q12-1 9 9L25 39Z', orange) +
    path('M32 13Q23 3 36 6l1 5 6-4-2 10Z', leaf) + line('M31 19l3 4m-9 4 3 2') +
    path('M5 31h38l-8 12H12Z', cream) + line('M10 37h28', teal, 3),
  ],
];
