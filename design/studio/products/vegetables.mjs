import {
  at,
  berry,
  blush,
  box,
  brown,
  coral,
  cream,
  dot,
  dots,
  gold,
  green,
  group,
  lavender,
  leaf,
  lime,
  line,
  olive,
  orange,
  oval,
  paper,
  path,
  plum,
  red,
  rust,
  sky,
  straw,
  tan,
  turn,
  wood,
} from './ink.mjs';

// Fresh vegetables. Use the cut, the stem or the root for fast recognition.
export const avocado =
  path('M14 13Q16 4 24 4t10 10c1 6 8 11 8 17q0 13-18 13T6 31c0-6 7-11 8-18Z', green) +
  path('M18 14q0-6 6-6t6 6q0 3 6 12 6 13-12 13T12 26q6-10 6-12Z', lime, 0) + dot(24, 30, 8, brown, 2.4) +
  line('M20 30q0-3 3-4', tan, 2);
export const eggplant = path('M28 10C14 14 26 19 10 24c-11 4-5 23 10 19q17-3 20-20 1-13-12-13Z', plum) +
  path('M22 14q4-6 11-4l4-6 5 1-5 7q6 5 3 12l-6-6-4 4-2-7-8 3Z', leaf) +
  line('M10 33q1-3 5-4', lavender, 3);
export const potato = path('M5 22q2-9 12-10c6 0 7-6 16-4q12 2 10 16c-2 14-17 19-30 15Q2 36 5 22Z', tan) +
  line('M11 24q1-5 6-5', cream, 3) + line('M16 33h2m5-9 2 1m5-11h2m1 14 1-2', brown, 2.6);
export const garlic =
  path('M23 16q-6-8-4-12h6q-1 6 5 11 16 6 12 19-4 9-16 8-2 2-6 0C1 44-1 20 23 16Z', paper) +
  path('M22 16Q5 33 19 41Zm5 1q17 13 3 24Z', blush, 1.9) + line('M21 13h6M18 43l1-2m4 0v3m5-3 1 2');
export const onion = (skin = wood) =>
  path('M21 13 16 5l8 3 4-4 1 10C50 21 45 42 25 42 1 43-3 21 21 13Z', skin) +
  line('M21 15Q6 29 20 41m6-25q13 13 2 24m-8 3 4-2 4 2') + line('M12 24q1-3 5-5', cream, 2.5);
export const ginger = path(
  'M11 18q-8-4-4-10t12 2l2 5 4 1 3-8q6-7 11 2c2 5-4 10-6 12q14 1 9 10-2 5-12 1-6-3-7-1l-6 9Q11 46 7 39t6-15Z',
  tan,
) +
  line('M9 15l7-5m13 8 5 3m-7 2-2 3m-11 4 6 5m15-3 2-6') + line('M16 24l2-4', cream, 2.7);
export const cucumber = path('M9 29 28 8q9-8 15 3c4 7-9 16-20 29Q6 51 9 29Z', green) +
  line('M15 31l13-14m2-2 4-4', leaf, 3) + line('M27 27l4-4m3-4 2-1') +
  turn(-31, oval(15, 32, 12, 10, lime) + dots([[10, 31], [15, 35], [19, 30]], 1.75, green), 15, 32);
export const pumpkin = (skin = orange) =>
  path('M21 15 18 5l8-2 1 12Z', olive) +
  oval(15, 28, 11, 14, skin) + oval(33, 28, 11, 14, skin) + oval(24, 28, 10, 16, skin) +
  line('M20 26q0-6 3-8', straw, 3);
export const pepper = (skin = red) =>
  path('M23 13q-19-7-17 11l3 13q3 7 11 4l5 2q6-1 7-3 7 1 8-8l2-12q-1-12-19-7Z', skin) +
  path('M18 14q10-2 5-10l7 1-1 7 6 3-8 3-5-2-7 3Z', green) +
  line('M16 26q0 12 4 15m10-16q2 11-1 15') + line('M11 23q0-4 3-5', cream, 2.5);
export const chili = path('M27 10Q39 9 40 20 35 44 5 42q18-11 16-24 0-5 6-8Z', red) +
  path('M19 16q3-8 12-8l5-5 5 2-5 6 6 9-8-4-4 4-3-6Z', green) + line('M24 28q4-3 3-7', blush, 3);
export const snap = path('M6 38Q0 22 17 20q10 0 12-11l6 4c7 12-15 33-29 25Z', leaf) +
  dots([[14, 32], [22, 27], [29, 20]], 4.7, lime, 2) +
  path('M6 38q18-6 29-25c11 9-12 39-29 25Z', green) + line('M32 13q0-9 8-8 5 1 2 5');
export const corn = path('M12 36Q10 19 19 8q7-8 15 0t-2 28Z', gold) +
  line('M16 13h18m-20 6 21 1m-21 6h21M21 7l-4 22m11-22-3 22', brown, 1.9) +
  path('M23 41Q4 36 8 16q15 7 15 25Zm0 1q-3-14 17-22-1 19-17 22Z', leaf) + line('M20 43h6');
export const cornTilt = turn(24, corn);
const smallTomato = dot(24, 27, 17, red, 2.8) +
  path('M19 11 9 6l12 1 5-4 2 6 10-3-5 7-11 5Z', green, 2.8) +
  line('M13 25q0-3 5-5', paper, 3);
const cherryTomatoes = at(17, 28, .66, smallTomato, -21) + at(32, 27, .64, smallTomato, 13);
const radish = (shade = red) =>
  path('M22 16C9 10 3 27 16 35q8 4 9 9l2-7c13-2 16-25-5-21Z', shade) +
  path('M16 33q6-4 18-3-2 5-8 6l-2 5-3-5Z', paper, 0) +
  path('M22 17Q6 12 10 6q10-3 13 7 1-11 13-9 2 9-14 13Z', leaf) +
  line('M16 24q1-3 4-3', blush, 2.8);
const bulb = (colour) =>
  path('M20 24Q7 17 10 4l10 14 5-15 1 15 9-13q1 14-8 19Z', green) +
  path('M18 20q5-2 10 0Q49 34 29 42H18Q1 33 18 20Z', colour) + line('M20 23q-6 11-1 14m6-14q-1 9 3 14');
const mushroom = (shade, stalk = cream) =>
  path('M19 18h10q0 12 4 20 0 5-9 5t-9-5q4-11 4-20Z', stalk) +
  path('M5 23Q7 6 24 6t19 17q0 5-19 4T5 23Z', shade) +
  line('M13 19q1-5 7-7', paper, 3);

export const vegetables = [
  ['avocado', 'avocado|avocados', avocado, 17],
  ['aubergine', 'aubergine|eggplant|auberginen|eggplants', eggplant],
  ['potato', 'kartoffel|potato|kartoffeln|erdäpfel|erdapfel', potato],
  [
    'sweet-potato',
    'süßkartoffel|sweet potato|süßkartoffeln|batate|bataten|yam',
    path('M6 34C7 17 23 10 42 8q0 11-5 18C32 40 5 45 6 34Z', berry) +
    line('M18 21l4 4m6-10 3 3m-15 9-5-1', blush, 2.5) +
    turn(29, oval(33, 31, 9, 13, orange) + line('M32 24l-3 5', straw, 2.5), 33, 31),
  ],
  [
    'jerusalem-artichoke',
    'topinambur|jerusalem artichoke|sunchoke|sunchokes',
    path('M9 25Q2 17 9 12t12 0C25 1 38 6 38 15c7 4 6 12-2 17q-3 11-12 7-12 7-16-3-6-5 1-11Z', wood) +
    path('M21 12q9 9-6 15m23-12q-2 5-8 7m-6 17q5-9-3-12M10 23l4 2') +
    line('M12 17l3-2m12-2 2-1', cream, 3),
  ],
  ['ginger', 'ingwer|ginger|ingwerwurzel|ginger root', ginger],
  ['garlic', 'knoblauch|garlic|knoblauchzehen|knoblauchzehe|garlic cloves|garlic bulb', garlic, -12],
  ['onion', 'zwiebel|onion|zwiebeln|speisezwiebel|speisezwiebeln|gelbe zwiebeln', onion(), 7],
  [
    'red-onion',
    'rote zwiebeln|red onion|rote zwiebel|red onions',
    at(20, 25, .89, onion(berry), -13) + oval(33, 31, 11, 13, blush) + oval(33, 31, 7, 9, berry, 0) +
    oval(33, 31, 4, 6, paper, 0) + dot(33, 31, 1.8, berry),
  ],
  [
    'sweet-onion',
    'gemüsezwiebel|sweet onion|gemüsezwiebeln|sweet onions',
    path('M19 9 29 8l-1 6c24 3 18 26-4 26C1 40-3 17 20 14Z', cream) +
    line('M21 15q-20 15-1 24m6-24q17 16 1 24M23 19v13m-3 10 4-2 3 2') + line('M11 23l4-4', paper, 3),
    -13,
  ],
  [
    'shallot',
    'schalotte|shallot|schalotten',
    turn(12, oval(17, 24, 10, 17, berry) + line('M17 7V4m1 12q9 14-1 24'), 17, 23) +
    turn(20, oval(32, 28, 9, 16, blush) + line('M32 12V6m1 13q-8 10-2 20'), 32, 27),
  ],
  ['radish', 'radieschen|radish|radishes', radish(), 14],
  [
    'beet',
    'rote bete|beetroot|rote beete|beets|randen|roten bete',
    at(24, 26, .94, radish(berry), -18) + dot(31, 30, 12, plum, 2.5) + dot(31, 30, 9, blush) +
    dot(31, 30, 7, berry) + dot(31, 30, 3.8, coral),
  ],
  [
    'turnip',
    'rübe|turnip|rüben|speiserüben|speiserübe',
    path('M20 13Q9 11 11 5l10 3 3-5 5 6 6-4q1 7-8 9Z', green) +
    path('M23 13c-22-4-25 16-3 26l6 5 1-5c20-5 21-29-4-26Z', paper) +
    path('M9 24Q5 16 23 14q17-2 17 11l-9-2-8 5-7-4Z', plum, 0),
    -6,
  ],
  [
    'rutabaga',
    'steckrübe|rutabaga|steckrüben|kohlrübe|kohlrüben',
    path('M18 14 14 7l6 1 4-4 4 5 6-3-3 8Z', olive) + oval(24, 27, 19, 15, cream) +
    path('M6 24q4-15 19-12 14-2 17 13l-11-3-7 3-10-2Z', plum, 2) + line('M10 32l5-1m14 7 5-3m-12 1 3-1'),
    10,
  ],
  [
    'white-radish',
    'rettich|daikon|weißer rettich|mooli|white radish',
    path('M27 13q-9-11-2-9 6-2 7 7 4-9 10-6l-4 10q8-2 5 4-4 3-11 1Z', leaf) +
    path('M20 16q8-6 14 2 8 10-13 18L4 43q3-13 16-27Z', paper) + line('M16 22l4 4m-9 3 3 3m15-5 3 2'),
  ],
  [
    'parsnip',
    'pastinake|parsnip|pastinaken',
    path('M26 14q-1-9 2-10l7 6 4-5 3 4-6 10Z', olive) +
    path('M5 43q8-13 9-19 4-19 17-10 12 12-5 17-7 7-21 12Z', cream) +
    line('M16 21l5 3m4 3 4 3m-15 2 3 2', brown, 2.4),
  ],
  [
    'celeriac',
    'knollensellerie|celeriac|sellerieknolle|celery root',
    path('M22 18Q6 16 8 7q3-4 10 2 0-6 7-6l3 8q7-8 11-5 2 9-13 13Z', leaf) +
    path('M9 19q5-7 15-3 8-3 14 3 9 4 2 12 1 8-8 8-4 7-10 3-10 2-10-4-10-3-6-10-5-5 3-9Z', cream) +
    line('M12 23q2-3 7-1m9 10 5 2m-13-5-3 3m4 6 3-2m4-13 3 1', brown, 2),
  ],
  [
    'kohlrabi',
    'kohlrabi|kohlrabi|kohlrabies|kohlrabis',
    path('M18 21Q4 20 4 9q13-2 14 12Zm10-1Q24 6 40 5q0 12-12 15Z', green) +
    line('M24 24 17 13m7 11 6-9M20 42h7') + oval(24, 29, 17, 13, lime) +
    line('M12 28q1-5 6-6', paper, 3) + line('M31 34l4-2m1-8 1 1m-20 9 3 1'),
  ],
  ['fennel', 'fenchel|fennel|fenchelknolle|fennel bulb', at(24, 26, .97, bulb(paper), 19)],
  [
    'spring-onion',
    'frühlingszwiebel|spring onion|frühlingszwiebeln|frühlingslauch|lauchzwiebel|lauchzwiebeln|scallion|green onion',
    at(
      22,
      25.5,
      .97,
      [-1, 1].map((s) =>
        turn(
          12 * s,
          path('M17 27 14 5l5-1 2 18 2-15 5 1-4 21Z', leaf) +
            path('M17 26h8q-1 4 2 10 1 5-5 6t-7-4Z', paper) + line('M19 44l2-3 2 2'),
          21,
          24,
        )
      )
        .map((v, i) => group('translate(' + (i * 10 - 3) + ' 0)', v)).join(''),
      18,
    ),
  ],
  [
    'leek',
    'lauch|leek|porree|lauchstange|lauchstangen',
    path('M17 26 8 9l7-2 5 12V4h7v15l5-13 7 3-8 17Z', green) + path('M16 20h15v20H16Z', paper) +
    path('M17 20h13v6H17Z', lime, 0) + line('M18 43l1-3m5 3v-3m5 3-1-3'),
    29,
  ],
  [
    'rhubarb',
    'rhabarber|rhubarb',
    at(
      22,
      26,
      .97,
      path('M14 42V14h6v28Zm10-2V16h8v24Z', coral) +
        path('M15 18Q3 14 11 8q4-8 13-1 5-7 11 0 8 3 2 8l-8 4-6-5Z', leaf) +
        line('M16 18l1 5m13-5-2 8', berry),
      21,
    ),
  ],
  [
    'asparagus',
    'spargel|asparagus|grüner spargel|green asparagus',
    [14, 24, 34].map((x, i) =>
      group(
        'translate(' + (x - 24) + ' ' + (i === 1 ? -2 : 1) + ')',
        path('M20 40V17q-1-7 4-11 5 4 4 11v23Z', leaf) + line('M20 14l4 3 4-4m-8 8 4-3'),
      )
    ).join('') +
    box(9, 27, 30, 7, 2, coral),
    12,
  ],
  [
    'white-asparagus',
    'weißer spargel|white asparagus|spargel weiß',
    [14, 24, 34].map((x, i) =>
      group(
        'translate(' + (x - 24) + ' ' + (i === 1 ? 2 : 0) + ')',
        path('M20 38V12Q23 3 26 8l2 8v22Z', cream) + line('M21 13l4 3 2-2'),
      )
    ).join('') + box(8, 24, 32, 7, 2, sky),
    -16,
  ],
  ['cucumber', 'gurke|cucumber|gurken|salatgurke|salatgurken', cucumber],
  [
    'courgette',
    'zucchini|courgette|courgettes|zucchinis',
    path('M33 8q-8 1-11 9c-5 9-24 7-15 22 9 14 29-10 32-24Z', green) +
    line('M11 38q16-4 22-20', lime, 2.8) + line('M14 31 24 25', olive, 2.7) +
    path('m27 10 8-1 2-5 6 4-5 4v7Z', leaf),
  ],
  ['pumpkin', 'kürbis|pumpkin|kürbisse|squash', pumpkin()],
  [
    'hokkaido',
    'hokkaido|red kuri squash|hokkaidokürbis|hokkaido kürbis',
    path('M19 5h9l-2 10-4 3Z', olive) + path('M22 11Q-2 23 9 37q4 6 15 6 23 0 17-14-1-9-15-18Z', rust) +
    path('M22 12Q8 36 22 42m5-30q14 25 1 30') + line('M12 25l4-5', orange, 3),
    -10,
  ],
  [
    'butternut',
    'butternut|butternut squash|butternutkürbis|butternut kürbis',
    path('M21 4h7l-1 8h-6Z', olive) +
    path('M15 12q0-4 9-4t9 4q-3 9 3 12 14 18-12 20Q1 44 9 26q7-6 6-14Z', tan) +
    oval(24, 32, 9, 8, orange, 0) + dots([[21, 29], [26, 31], [21, 35], [27, 36]], 1.9, cream),
    21,
  ],
  [
    'bell-pepper',
    'paprika|bell pepper|rote paprika|paprikaschote|red pepper|red bell pepper',
    pepper(),
    -8,
  ],
  [
    'green-pepper',
    'grüne paprika|green pepper|green peppers|green bell pepper|green bell peppers',
    pepper(leaf) + line('M34 14v3m-1 5q2 4 0 10', lime, 3),
    12,
  ],
  [
    'yellow-pepper',
    'gelbe paprika|yellow pepper|yellow peppers|yellow bell pepper|yellow bell peppers',
    turn(-14, pepper(straw) + line('M21 25v6', paper, 3)),
  ],
  [
    'pointed-pepper',
    'spitzpaprika|pointed pepper|spitze paprika|spitzpaprikas|sweet pointed pepper',
    path('M9 44q7-9 5-20-2-14 13-13 19 2 7 16Q21 39 9 44Z', red) +
    path('M17 15q6-7 11-6 5-8 12-4l-7 7 5 8-10-5-5 4Z', leaf) + line('M26 21q-1 8-9 13', blush, 2.7),
  ],
  [
    'chilli',
    'chili|chilli|chilis|chillies|chili pepper|chilischote|chilischoten|chillischote|peperoni',
    chili,
  ],
  [
    'cherry-tomatoes',
    'cherrytomate|cherry tomatoes|cherrytomaten|kirschtomate|kirschtomaten|cherry tomate|cherry tomaten|cocktailtomaten',
    line('M15 21Q9 2 25 10l5 6 5-10', green, 3.6) + cherryTomatoes,
  ],
  [
    'grape-tomatoes',
    'datteltomate|grape tomatoes|datteltomaten|plum tomatoes|date tomatoes',
    turn(25, oval(17, 25, 10, 17, red) + line('M12 21l1-5', cream, 3), 17, 23) +
    turn(19, oval(33, 25, 9, 15, rust) + line('M29 22l2-5', blush, 3), 33, 24) +
    path('M12 9 18 4l4 4 5-1 6 4 8-2-4 6-12-4-5 3Z', green),
  ],
  [
    'vine-tomatoes',
    'rispentomate|vine tomatoes|rispentomaten|tomaten am strauch|tomatoes on the vine',
    line('M18 4q6 18 18 19m-14-8-7 9m14-4-4 9', green, 4) +
    at(15, 18, .53, smallTomato, -20) + at(32, 19, .58, smallTomato, 20) +
    at(24, 32, .59, smallTomato, 8),
  ],
  ['corn-cob', 'maiskolben|corn on the cob|zuckermais am kolben|corn cob', cornTilt],
  [
    'snap-peas',
    'zuckerschoten|sugar snap peas|zuckererbsen|zuckererbse|zuckerschote|kaisererbsen|snap pea|snap peas',
    snap,
  ],
  [
    'green-beans',
    'bohne|green beans|bohnen|grüne bohnen|brechbohnen',
    path('M6 36Q29 19 28 7l6 2Q32 29 6 36Z', leaf) + path('M9 42Q37 27 36 11l6 5Q38 38 9 42Z', green) +
    line('M31 8l-2-4m9 8 4-3') + dots([[33, 30], [38, 22], [27, 35], [27, 18], [21, 25]], 1.5, lime),
  ],
  [
    'okra',
    'okra|okra pods|okraschoten|okraschote',
    path('M6 42Q15 17 26 9l13 8q-6 10-33 25Z', green) + line('M9 38l22-24M20 30l15-14', lime, 2.3) +
    path('M23 11 31 9l5-6 7 6-6 6-1 6Z', leaf) + line('M24 8l14 11'),
  ],
  ['button-mushroom', 'champignon|button mushroom|champignons|weiße champignons', mushroom(tan), 13],
  [
    'mushrooms',
    'pilz|mushrooms|pilze|mushroom mix',
    at(20, 21, .78, mushroom(brown), -16) + at(32, 31, .64, mushroom(cream), 23),
  ],
  [
    'king-oyster',
    'kräuterseitling|king oyster mushroom|kräuterseitlinge|king oyster mushrooms',
    path('M19 13h10q1 8 7 21t-12 9q-18 0-12-9t7-21Z', paper) +
    path('M8 16Q10 5 24 5t16 11q0 5-16 5T8 16Z', brown) + line('M20 23l-4 11m9-10-1 9', tan, 2.3),
    -19,
  ],
  [
    'porcini',
    'steinpilz|porcini|steinpilze|cep|ceps',
    path('M18 20h12l5 17q0 6-10 6t-12-5Z', cream) + path('M5 21Q3 4 24 5q20-1 19 16l-9 5H12Z', brown) +
    line('M10 21h29M19 29v4m5 1v5m5-10v4') + line('M14 13l6-3', tan, 3),
    9,
  ],
  [
    'shiitake',
    'shiitake|shiitake mushrooms|shiitakepilze|shiitake mushroom',
    mushroom(brown) + path('M22 14 18 8l7 4 8-2-5 6 5 6-8-3-7 3Z', cream, 1.8),
    -17,
  ],
  [
    'chanterelle',
    'pfifferling|chanterelle|pfifferlinge',
    at(
      22,
      25,
      .98,
      path('M4 13q-2-9 11-6 8-7 14 0 13-5 15 5-13 16-14 29H18Q16 25 4 13Z', gold) +
        line('M5 13q11-3 17 3 9-8 19-4m-28 3 8 11m3-7v12m12-16-8 13', rust, 2.4),
      13,
    ),
  ],
  [
    'oyster-mushrooms',
    'austernpilze|oyster mushrooms|austernpilz|austernseitling|austernseitlinge',
    [-24, 24, 0].map((d, i) =>
      turn(
        d,
        at(
          24,
          i === 2 ? 29 : 19,
          i === 2 ? .73 : .66,
          path('M19 43Q19 27 5 18 3 4 24 5q23-2 18 13-12 6-14 25Z', i === 2 ? cream : tan) +
            line('M7 17q18-7 33 0m-26 1 8 12m3-14v14m9-11-6 9', brown, 2.6),
        ),
        24,
        35,
      )
    ).join(''),
  ],
  [
    'vegetables',
    'gemüse|vegetables|mixed vegetables|frisches gemüse|veggies',
    at(15, 24, .6, pepper(), -26) + at(30, 18, .67, corn, 13) + at(27, 30, .66, eggplant, 18),
  ],
];
