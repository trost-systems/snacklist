import {
  at,
  box,
  brown,
  cream,
  dot,
  dots,
  gold,
  green,
  group,
  ink,
  leaf,
  lime,
  line,
  mirror,
  olive,
  oval,
  paper,
  path,
  tan,
  teal,
  turn,
  wood,
} from './ink.mjs';

// Herbs are easiest to tell apart by the edge and the way they cluster.
export const mintLeaf = (colour = leaf) =>
  path('M17 35Q7 34 8 25l-3-6 5-1-2-8 9 2 3-8 7 3 8-3 2 10 5 4-5 5 3 6q-8 11-23 6Z', colour) +
  line('M9 43 31 12m-9 13-4-8m1 12 9-1');
export const herb = (colour = leaf) =>
  path('M24 24Q4 27 4 10q16 0 20 14Zm2-1Q24 5 41 4q0 17-15 19Zm-3 11q5-13 20-10-4 14-20 10Z', colour) +
  line('M15 43 30 17m-11 0 6 8m-5 8 10-3');
export const rosemary = line('M8 43 35 6', brown, 3) +
  path(
    'M16 32Q8 25 12 13q6 5 4 19Zm9-12Q16 11 23 4q5 6 2 16Zm-9 13q11-10 18-3-6 7-18 3Zm9-12q9-10 17-6-4 8-17 6Z',
    green,
    2.1,
  );
export const parsley =
  path('M17 29Q0 24 6 15q5-6 12 0C11 4 29-1 29 10q12-9 14 2 1 4-7 9 11 5 3 11-7 5-16-2Z', leaf) +
  line('M11 43Q24 32 26 16m-3 10-8-6m6 11 12-6');
const spinachLeaf = path('M20 33C4 40 1 18 19 13 29 8 38 3 40 6q4 8-2 23c-4 10-13 11-18 4Z', green) +
  line('M10 43 33 14m-9 11-3-6m-2 11 12-3', lime, 2.6) + line('M10 43l9-11');
const tuft = path('M8 37 4 9l8 13 1-17 6 16 6-16v22l8-21-1 18L44 9l-8 28Z', leaf) +
  line('M16 31l-2-6m9 6v-8m8 8 3-6');
const pot = (colour) => path('M9 26h30l-5 17H14Z', colour) + box(7, 22, 34, 7, 2, tan);

export const herbs = [
  ['mint', 'minze|mint|pfefferminze|frische minze|fresh mint', mintLeaf()],
  [
    'lemon-balm',
    'melisse|lemon balm|zitronenmelisse',
    at(17, 21, .73, mirror(mintLeaf(lime)), -3) + at(32, 23, .71, mintLeaf(leaf), 15) +
    line('M20 42l4-13'),
  ],
  [
    'sage',
    'salbei|sage|frischer salbei|fresh sage',
    line('M11 44 31 10') + turn(27, oval(24, 16, 6.5, 13, olive) + line('M24 27V10'), 24, 21) +
    turn(-23, oval(12, 21, 6.5, 13, olive) + line('M12 32V16'), 12, 22) +
    turn(68, oval(30, 31, 7, 14, leaf) + line('M30 43V26'), 30, 31),
  ],
  ['parsley', 'petersilie|parsley|glatte petersilie|frische petersilie|fresh parsley', parsley],
  [
    'coriander',
    'koriander|cilantro|frischer koriander|fresh coriander',
    path(
      'M22 30C4 35-2 17 13 20Q1 8 16 9l5 8C16 1 33 1 30 12q14-7 10 5l-8 6q14-6 10 4-3 8-20 3Z',
      green,
    ) +
    line('M12 43Q24 30 27 16m-6 13-5-4m6 5 11-3'),
  ],
  ['rosemary', 'rosmarin|rosemary|frischer rosmarin|fresh rosemary', rosemary],
  [
    'thyme',
    'thymian|thyme|frischer thymian|fresh thyme',
    line('M9 43 31 11m-9 14L12 8m5 23 21-1M28 16l11 1', brown, 3) +
    dots(
      [[27, 10], [35, 9], [39, 18], [31, 22], [12, 9], [9, 17], [19, 15], [11, 24], [31, 32], [39, 28], [
        23,
        36,
      ]],
      4.15,
      leaf,
      2.1,
    ),
  ],
  [
    'dill',
    'dill|dill weed|frischer dill|fresh dill',
    line(
      'M9 43 29 19 27 6m2 13 7-13m-7 13 13-8m-26 22 17-6 6-7m-6 7 10-1m-10 1 7 6M16 33V17L5 9m11 8-3-13m3 13 5-9',
      green,
      3.8,
    ) +
    line('M9 43 29 19m-13 14 16-6M16 33V17'),
  ],
  [
    'chives',
    'schnittlauch|chives|fresh chives|schnittlauchröllchen',
    line('M17 41 9 10m12 31L18 5m7 36 2-36m3 36 9-30', ink, 6) +
    line('M17 41 9 10m12 31L18 5m7 36 2-36m3 36 9-30', green, 2.5) +
    box(11, 26, 25, 7, 2, gold),
    10,
  ],
  [
    'wild-garlic',
    'bärlauch|wild garlic|ramsons',
    path('M14 39Q-2 22 12 5q16 16 2 34Zm6-2Q15 9 40 5q-1 27-20 32Z', green) +
    line('M14 42V19m4 23 13-25') + dots([[36, 32], [32, 36], [40, 36], [36, 40]], 4.3, paper, 1.9) +
    dot(36, 36, 2, gold),
  ],
  [
    'lemongrass',
    'zitronengras|lemongrass|zitronengrasstängel|lemon grass',
    at(
      23,
      25,
      .97,
      [18, 29].map((x, i) =>
        turn(
          i ? 7 : -7,
          group(
            'translate(' + (x - 24) + ' 0)',
            path('M22 26 19 4l5 1 1 14 4-13-2 21Z', green, 2.2) + path('M21 20h6l2 21H18Z', lime) +
              line('M20 34h7', cream, 4),
          ),
          x,
          21,
        )
      ).join(''),
      19,
    ),
  ],
  [
    'herbs',
    'kräuter|herbs|frische kräuter|mixed herbs|fresh herbs',
    at(16, 21, .73, mirror(parsley), 15) + at(30, 20, .72, rosemary) + at(28, 30, .63, herb(), 27) +
    line('M14 43l9-13'),
  ],
  [
    'basil-pot',
    'basilikumpflanze|basil plant|basilikumtopf|basilikum im topf|potted basil',
    at(24, 18, .8, herb()) + pot(wood),
  ],
  ['herb-pot', 'kräuterpflanze|potted herbs|kräutertopf|topfkräuter|herb pot', tuft + pot(teal)],
  [
    'cress',
    'kresse|cress|gartenkresse|garden cress',
    line('M13 25V14m11 11V12m11 14V16', green, 3.5) +
    dots([[9, 11], [17, 14], [25, 9], [31, 14], [39, 12]], 5.1, leaf, 2.3) +
    path('M4 23h40l-5 17H9Z', tan) + line('M8 28h32'),
  ],
  [
    'watercress',
    'brunnenkresse|watercress',
    line('M13 42 23 27l-9-11m9 11L28 8m-6 22 15-6') +
    dots([[11, 14], [19, 12], [26, 19], [32, 10], [37, 25], [31, 33], [14, 27]], 6.5, green, 2.3) +
    dots([[9, 13], [25, 17], [32, 9], [30, 31], [13, 26]], 1.45, lime),
  ],
  ['spinach', 'spinat|spinach|blattspinat|frischer spinat|fresh spinach', spinachLeaf],
  [
    'baby-spinach',
    'babyspinat|baby spinach|baby spinat',
    at(15, 21, .66, spinachLeaf, -56) + at(30, 17, .68, spinachLeaf, 3) +
    at(30, 33, .6, spinachLeaf, 42) +
    line('M12 43 21 29m-8 11 14-4'),
  ],
  [
    'rocket',
    'rucola|arugula|rauke|rocket leaves',
    path(
      'M16 35Q4 34 6 26l9-2-4-9 11 2L22 7q6-4 11 0 8-6 10 1 2 11-12 11 12 6 2 12l-7-2q3 10-10 6Z',
      leaf,
    ) +
    line('M8 43 33 12'),
  ],
  [
    'bean-sprouts',
    'sprossen|bean sprouts|sojasprossen|keimlinge|mungobohnensprossen',
    line('M7 39q19-7 7-21M17 43q19-6 9-20m-1 19q17-5 12-19', ink, 6) +
    line('M7 39q19-7 7-21M17 43q19-6 9-20m-1 19q17-5 12-19', cream, 2.6) +
    turn(-32, oval(12, 15, 8, 6, lime), 12, 15) + turn(17, oval(25, 21, 7, 5, leaf), 25, 21) +
    path('M37 24Q24 14 26 4q9 1 11 11l6-8q2 11-6 17Z', leaf),
  ],
];
