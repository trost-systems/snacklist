import {
  at,
  blush,
  box,
  brown,
  coral,
  cream,
  dot,
  dots,
  gold,
  group,
  ink,
  leaf,
  line,
  mint,
  mirror,
  oval,
  paper,
  path,
  red,
  rust,
  straw,
  tan,
  turn,
  wood,
} from './ink.mjs';

import { plate, tray } from './vessels.mjs';
import { drumstick } from './deli.mjs';
import { herb } from './herbs.mjs';

export const roast = (crust = wood) =>
  oval(24, 25, 17, 14, crust) +
  at(13, 28, .58, drumstick, 6) + at(34, 24, .6, mirror(drumstick), 3) +
  line('M15 17q4-3 9-2', straw, 3.2);
export const wing = (skin = gold) =>
  path('M7 38C-1 24 11 14 21 21Q26 4 41 8 30 17 34 28 31 37 22 32q-6 10-15 6Z', skin) +
  line('M21 21q0 6 4 10m-13-5q4-2 6 2', brown, 2.4);
const breast = (colour) =>
  path('M5 22C6 3 35 1 36 20Q35 31 43 34C39 44 2 44 5 22Z', colour) +
  line('M12 20q1-6 10-7', paper, 3.2) + line('M16 33q12 4 17-2', coral, 2.4);
// The upper leg has a broad fold of skin and a recessed joint. A long
// exposed bone here makes both cuts look like drumsticks at list size.
const thigh = path('M5 21C4 8 25 4 34 9q11 6 6 17-2 6-2 11-6 9-16 2L7 30Z', coral, 3.4) +
  path('M6 31C-1 17 10 6 25 7Q41 4 41 22q-9-4-15 3T6 31Z', blush, 3.2) +
  line('M11 21q2-6 10-7', paper, 4) + dots([[19, 24], [24, 18]], 1.7, coral) +
  dot(30, 32, 4, cream, 2.4);
const skewers = (a, b) =>
  [0, 1].map((n) =>
    turn(
      -22 + n * 5,
      group(
        'translate(' + (n ? 8 : -8) + ' 0)',
        line('M24 7v36', ink, 3.5) +
          [0, 1, 2].map((n) => box(17, 7 + 9 * n, 14, 10, 3, n === 1 ? b : a)).join(''),
      ),
    )
  ).join('');
export const nuggets = (colour) =>
  [[16, 17, -22], [33, 20, 16], [21, 32, 14]].map(([x, y, a]) =>
    turn(
      a,
      box(x - 10, y - 7, 20, 14, 6, colour) + dots([[x - 1, y - 2], [x + 5, y + 2]], 1.5, brown),
      x,
      y,
    )
  ).join('');

export const poultry = [
  [
    'chicken',
    'hähnchen|chicken|hühnchen|huhn|chicken meat|hähnchenfleisch|chicken drumstick|keule|hähnchenkeule|hühnerkeule',
    drumstick,
    5,
  ],
  [
    'roast-chicken',
    'brathähnchen|roast chicken|chicken roast|grillhähnchen|hendl|rotisserie chicken',
    roast(),
    -7,
  ],
  [
    'poultry',
    'geflügel|poultry|geflügelfleisch',
    tray(leaf, at(15, 21, .8, drumstick) + at(34, 26, .76, mirror(drumstick))),
    -10,
  ],
  [
    'chicken-breast',
    'hähnchenbrust|chicken breast|brust|hühnerbrust|hähnchenbrustfilet|hähnchenfilet|chicken breasts|chicken fillets',
    breast(blush),
    -17,
  ],
  [
    'chicken-thighs',
    'schenkel|chicken thighs|hähnchenschenkel|hühnerschenkel|chicken legs|chicken thigh|hähnchenoberkeule|hähnchenoberkeulen|hühneroberkeule|hühneroberkeulen|hähnchenoberschenkel|hühneroberschenkel|bone in chicken thighs|skin on chicken thighs',
    at(18, 17, .7, thigh, 21) + at(29, 30, .76, thigh, 9),
  ],
  [
    'drumsticks',
    'hähnchenunterkeulen|chicken drumsticks|unterkeulen|drumsticks',
    plate(mint, at(15, 21, .78, drumstick, 45) + at(32, 24, .73, drumstick, 42)),
    -8,
  ],
  ['wings', 'wings|chicken wings|flügel|hähnchenflügel|chicken wing|chickenwings', wing(), -7],
  [
    'duck',
    'ente|duck|entenbrust|duck breast|entenfleisch',
    breast(rust) + line('M21 14l-8 9m15-5L18 29m13-3-7 7', straw, 2.8),
    -17,
  ],
  [
    'goose',
    'gans|goose|gänsebraten|weihnachtsgans',
    plate(paper, roast(brown), .94) + at(14, 14, .49, herb()),
    4,
  ],
  [
    'turkey',
    'pute|turkey|truthahn|putenfleisch|puter',
    path('M12 14 17 7l6 7 8-6 3 9Z', red) + at(23, 25, .92, roast(brown)) +
    dots([[26, 20], [19, 24]], 1.8, tan),
    6,
  ],
  [
    'turkey-breast',
    'putenbrust|turkey breast|putenbrustfilet|putenschnitzel',
    at(20, 19, .78, breast(coral), -23) + at(28, 27, .77, breast(blush), -16),
  ],
  ['poultry-skewers', 'hähnchenspieße|chicken skewers|hähnchenspieß|putenspieße', skewers(tan, red)],
  [
    'nuggets',
    'chicken nuggets|chicken nuggets|hähnchennuggets|chickennuggets|nuggets|nugget|chicken nugget',
    nuggets(gold),
  ],
  [
    'rabbit',
    'kaninchen|rabbit|kaninchenbraten|rabbit meat',
    tray(tan, at(23, 25, .89, breast(blush))) + at(32, 14, .47, herb()),
    -7,
  ],
];
