import {
  at,
  blush,
  box,
  brown,
  cocoa,
  coral,
  cream,
  dot,
  gold,
  grey,
  lavender,
  leaf,
  line,
  navy,
  orange,
  oval,
  paper,
  path,
  pink,
  plum,
  red,
  slate,
  steel,
  straw,
  tan,
  teal,
  wood,
} from './ink.mjs';

import { bottle, caseBox, crate, flower, sack } from './vessels.mjs';
const flame = path('M17 20 24 3q8 6 8 14l4-3c14 30-23 42-29 17q-2-9 5-18Z', orange, 3.8) +
  path('M24 24q-15 18 2 17 10-2-2-17Z', straw, 0);
const lit = (x, y) => at(x, y, .4, flame);
const candle = (shade) =>
  box(11, 19, 26, 24, 4, shade) + oval(24, 20, 13, 4, cream, 2) + line('M24 19v-7') + lit(24, 11);
const match = (wood) => box(21, 13, 6, 30, 2, wood) + oval(24, 11, 5, 7, red);
const log = (hue) =>
  path('M11 16h26q12 7 0 16H11Z', hue) + oval(11, 24, 7, 8, tan) + oval(11, 24, 3, 4, wood, 1.9) +
  line('M23 21h10m-9 6h14', cocoa, 2);
const carbon = (hue) =>
  path('M10 15 34 8l9 23-19 10-18-9Z', hue, 3) + line('M10 17l13 7 11-14m-11 14v16', steel, 3.4);
const cell = (shade, head) =>
  box(20, 4, 8, 7, 2, grey) +
  box(15, 9, 18, 34, 3, shade) + box(15, 9, 18, 12, 2, head) + line('M20 30h8m-4-4v8', paper, 2.4);
export const fireside = [
  [
    'candle',
    'kerze|candle|kerzen|candle stick|candles|stumpenkerze|stumpenkerzen|wachskerzen|wachskerze',
    candle(coral),
    -8,
  ],
  [
    'tea-light',
    'teelicht|tea light|teelichter|tealights|tealight candle|tealight candles|tea candles',
    path('M7 25h34v11q-17 11-34 0Z', steel) + oval(24, 25, 17, 7, cream) + line('M24 25V14') +
    at(24, 14, .49, flame),
    10,
  ],
  [
    'scented-candle',
    'duftkerze|scented candle|duftkerze vanille|duftkerzen|scented candles|vanilla candle',
    box(9, 18, 30, 25, 6, lavender) + box(8, 16, 32, 5, 1, plum) + lit(24, 10) +
    at(24, 31, .46, flower(pink)),
    -9,
  ],
  [
    'scent-plug',
    'duftstecker|plug in freshener|duftstecker nachfüller|air freshener plug|plug in air freshener',
    line('M26 14l14-4M29 22l14-4', slate, 4) + box(9, 16, 27, 26, 7, blush) +
    box(6, 7, 27, 18, 6, paper) +
    at(19, 16, .36, flower(pink)) + line('M15 31h14', coral, 3.5),
    12,
  ],
  [
    'lamp-oil',
    'lampenöl|lamp oil|petroleum für lampen|lampenpetroleum|lampen öl',
    bottle(tan, cocoa, flame),
    -11,
  ],
  [
    'match',
    'streichholz|matchstick|zündholz|match stick|wooden match',
    at(17, 24, .94, match(tan), -16) + at(30, 23, .9, match(cream), 16),
  ],
  [
    'matches',
    'streichhölzer|matches|zündhölzer|streichholzschachtel|box of matches|lange streichhölzer|streichhölzer lang|fireplace matches',
    box(17, 5, 23, 30, 1, tan) + at(23, 18, .59, match(cream)) + at(33, 18, .59, match(cream)) +
    box(8, 14, 32, 28, 2, coral) + path('M8 14h8v28H8Z', brown) + at(28, 28, .53, flame),
    11,
  ],
  [
    'lighter',
    'feuerzeug|lighter|feuerzeuge|gasfeuerzeug|taschenfeuerzeug|cigarette lighter|lighters',
    box(14, 18, 20, 25, 3, red) + box(14, 13, 20, 11, 2, steel) + dot(30, 13, 4, slate, 2.1) +
    lit(20, 11) +
    line('M20 29v8', blush, 3),
    17,
  ],
  [
    'coal',
    'Kohlebriketts|Coal briquettes|kohlebrikett|braunkohlebriketts|kaminbriketts|kohle|steinkohle|braunkohle|heizbriketts|heizkohle|coal|coal blocks',
    box(6, 23, 36, 15, 4, slate) + box(6, 10, 36, 16, 4, slate) + line('M16 11v14m15-14v14m-7 2v10') +
    line('M11 14v4m10-4v4m15-4v4M12 30h6m12 0h6', steel, 2.4),
    -12,
  ],
  [
    'charcoal',
    'grillkohle|charcoal|holzkohle|grillbriketts|grillkohlen|briketts|bbq charcoal|briquettes|kohle zum grillen|charcoal briquettes',
    sack(slate, wood, flame) + at(35, 37, .42, carbon(cocoa)),
    4,
  ],
  [
    'firelighters',
    'grillanzünder|firelighters|kaminanzünder|anzünder|fire starters|firelighter|anzündhilfe|grill anzünder|feueranzünder',
    caseBox(cream, red, flame) + at(34, 13, .4, flame),
    -8,
  ],
  [
    'fire-cubes',
    'anzündwürfel|lighter cubes|grillanzündwürfel|anzündwürfel grill|firelighter cubes',
    at(29, 18, .71, crate(cream, wood, flame)) + at(16, 30, .61, crate(tan, wood, flame)),
    -3,
  ],
  [
    'grill-wood',
    'grillholz|bbq wood|brennholz|kaminholz|scheitholz|holzscheite|feuerholz|firewood|fire wood|fire logs|fireplace wood',
    at(23, 27, .91, log(wood), 18) + at(25, 19, .89, log(brown), -20),
  ],
  [
    'kindling',
    'anzündholz|kindling|anzündhölzer|kleinholz|kindling wood',
    box(9, 7, 8, 36, 1, tan) + box(20, 3.8, 8, 39, 1, wood) + box(30, 10, 8, 32, 1, cream) +
    box(7, 22, 32, 9, 1, coral),
    19,
  ],
  [
    'smoking-wood',
    'räucherholz|smoking chips|räucherchips|räuchermehl|smoking wood|wood chips for smoking|bbq wood chips',
    at(22, 31, .92, log(brown), 3) + line('M16 19q8-2 2-12m9 12q-7-8 1-15m8 13q5-2 1-8', steel, 3),
    8,
  ],
  [
    'battery',
    'batterie|batteries|batterien|batterien aa|aa batterien|aa batterie|aa batteries|battery|alkaline batteries|mignon batterien|haushaltsbatterien|aa battery|aa|lr6',
    at(16, 22, .86, cell(slate, gold), -8) + at(32, 26, .86, cell(navy, orange), 9),
  ],
  [
    'small-battery',
    'aaa batterien|aaa batteries|batterie aaa|batterien aaa|aaa batterie|micro batterien|aaa|aaa battery|lr03',
    at(16, 23, .76, cell(teal, leaf), -10) + at(32, 23, .75, cell(slate, leaf), -10),
  ],
  [
    'block-battery',
    '9v block|9v battery|9 volt batterie|9v batterie|9v blockbatterie|9v|9 volt battery',
    box(13, 5, 7, 7, 2, steel) + box(28, 5, 8, 7, 1, steel) + box(10, 11, 28, 32, 4, slate) +
    box(10, 11, 28, 11, 2, orange) + line('M15 31h8m-4-4v8m8-4h5', cream, 2.7),
    15,
  ],
  [
    'coin-cell',
    'knopfzelle|button cell|knopfzellen|cr2032|cr 2032|cr2025|knopfzelle cr2032|coin cell|coin batteries|coin cells|button battery|button batteries',
    path('M6 22h36v6c0 19-36 19-36 0Z', steel) + oval(24, 21, 18, 13, grey) +
    line('M17 21h14m-7-5v10', slate, 3.4),
    -19,
  ],
  [
    'rechargeables',
    'akkus|rechargeable batteries|akku|wiederaufladbare batterien|aufladbare batterien|aa akkus|rechargeable battery|batterieakku',
    cell(teal, leaf) + path('M33 14 20 28h9l-3 13 14-18h-9Z', straw, 2.2),
    18,
  ],
];
