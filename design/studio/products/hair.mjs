import {
  at,
  berry,
  blue,
  blush,
  box,
  brown,
  cocoa,
  coral,
  cream,
  dot,
  dots,
  gold,
  ink,
  lavender,
  line,
  mint,
  navy,
  orange,
  paper,
  path,
  pink,
  plum,
  sky,
  slate,
  snow,
  steel,
  straw,
  tan,
  teal,
  violet,
  wood,
} from './ink.mjs';

import { aerosol } from './cleaning.mjs';
import { bottle, caseBox, crate, curls, flower, shine, tub, tube, wave } from './vessels.mjs';
import { oil, squeeze } from './bath.mjs';
const curl = (shade) =>
  path('M7 39Q-2 10 23 5q21-2 20 18Q41 38 24 31 16 22 32 19 24 6 16 23q-4 9 2 17Z', shade, 3.8);
const dye = (top, caseShade, stamp) =>
  box(6, 7, 23, 35, 3, caseShade) + at(17.5, 23, .5, stamp) +
  path('M30 19 33 8l3 11 5 5v17H25V24Z', paper) + line('M28 34h10', top, 4);
const tie = (colour) => dot(24, 24, 16, colour, 2.4) + dot(24, 24, 9, paper, 2.2);
const bobbyPin = (colour) =>
  line('M32 41 13 12q-4-10 5-6l4 4 2 8 6 4 1 7 6 5', ink, 5.6) +
  line('M32 41 13 12q-4-10 5-6l4 4 2 8 6 4 1 7 6 5', colour, 2.6);
const look = path('M3 25q20-24 42 0-22 22-42 0Z', paper, 3.8) + dot(24, 24, 8, brown, 3.2) +
  line('M10 15l-4-5m13 1-1-6m12 6 1-6m7 11 4-5', ink, 3.6);
const combTeeth = Array.from({ length: 7 }, (_, i) => 'M' + (7 + i * 5.5) + ' 19v13').join('');
const bottleSpray = (hue, lid, mark) =>
  box(12, 13, 24, 30, 4, hue) +
  box(17, 5, 14, 9, 2, lid) + at(24, 28, .52, mark) + dots([[36, 9], [41, 5], [42, 13]], 1.8, teal);
export const hair = [
  [
    'conditioner',
    'spülung|conditioner|haarspülung|haar spülung|hair conditioner|pflegespülung|haarconditioner|shampoo spülung',
    squeeze(lavender, plum, curl(paper)),
    -10,
  ],
  [
    'hair-mask',
    'haarkur|hair mask|haarmaske|haar kur|intensivkur|hair treatment|hair pack',
    tub(blush, pink, curl(berry)),
    13,
  ],
  [
    'hair-oil',
    'haaröl|hair oil|haar öl|arganöl haare|argan hair oil|haarserum|hair serum',
    oil(tan, cocoa, curl(cream)),
    12,
  ],
  [
    'dry-shampoo',
    'trockenshampoo|dry shampoo|trocken shampoo|trockenschampoo',
    aerosol(pink, blush, curl(cream)),
    9,
  ],
  [
    'hair-spray',
    'haarspray|hairspray|haar spray|taft haarspray|haar lack|hair spray|hair styling spray|haarlack|taft',
    bottleSpray(violet, plum, wave(paper)),
    9,
  ],
  [
    'hair-mousse',
    'festiger|hair mousse|schaumfestiger|haarfestiger|haarschaum|styling mousse|hair foam',
    aerosol(blue, navy, curls(snow)) + at(24, 11, .4, curls(paper)),
    -11,
  ],
  [
    'hair-gel',
    'haargel|hair gel|haar gel|styling gel|stylinggel|gel haare',
    at(23, 25, .89, tube(blue, navy, path('M8 40 4 10l12 9 5-15 9 17 13-9-6 28Z', sky, 3.6)), 12),
  ],
  [
    'hair-wax',
    'haarwachs|hair wax|wachs haare|pomade|stylingwachs|hair clay|styling wax',
    tub(slate, steel, shine(straw)),
    -12,
  ],
  [
    'hair-dye',
    'haarfarbe|hair dye|haar färben|haarfarben|haarfarbe braun|hair colour|hair color|permanent hair color',
    dye(orange, straw, curl(brown)),
    -6,
  ],
  [
    'hair-tint',
    'haartönung|hair tint|tönung|haartoenung|direkttönung|hair toner|hair gloss',
    bottle(plum, pink, curl(coral)),
    14,
  ],
  [
    'highlights',
    'strähnchenfarbe|highlighting kit|strähnchen|blondierung|hair highlights|highlighting dye|haaraufheller',
    dye(wood, cream, path('M8 6h13l6 36H14Zm15 0h13l6 36H29Z', gold, 3.2)),
    7,
  ],
  [
    'brow-tint',
    'augenbrauenfarbe|eyebrow tint|brauenfarbe|augenbrauentönung|augenbrauen farbe|brow dye|brow tint|eyebrow dye',
    caseBox(cream, tan, path('M3 32q15-34 42-7-25-10-42 7Z', cocoa, 3.6)),
    11,
  ],
  [
    'lash-tint',
    'wimpernfarbe|eyelash tint|wimperntönung|wimpern farbe|lash tint|eyelash dye',
    crate(lavender, plum, look),
    -7,
  ],
  [
    'beard-dye',
    'bartfarbe|beard dye|bart färben|barttönung|beard tint',
    crate(
      steel,
      slate,
      path('M4 13q20-13 40 0 0 19-20 30Q4 32 4 13Zm13 8h14', cocoa, 3) + line('M17 20h14', cream, 3.8),
    ),
    5,
  ],
  [
    'hairbrush',
    'haarbürste|hairbrush|haar bürste|haarbürsten|hair brush|hair brushes|paddle brush',
    box(20, 21, 8, 22, 4, wood) + box(12, 4, 24, 26, 10, tan) + box(16, 7, 16, 19, 7, coral, 1.9) +
    dots([[21, 13], [27, 13], [20, 19], [27, 19]], 1.7),
    25,
  ],
  [
    'comb',
    'kamm|comb|kämme|haarkamm|hair comb|combs',
    line(combTeeth, ink, 3.25) + box(5, 13, 38, 9, 3, mint),
    -21,
  ],
  [
    'hair-tie',
    'haargummi|hair ties|haargummis|haargummiband|zopfgummi|zopfgummis|haarbänder|hair tie|hair bands|hair bands elastic|hair elastics',
    at(19, 22, .81, tie(berry), 20) + at(30, 26, .76, tie(pink), -16),
  ],
  [
    'hair-clip',
    'haarklammer|hair clip|haarklammern|haarclip|haarclips|hair clips|claw clip',
    path('M6 17 16 8l8 5 8-5 10 8-2 9H8Z', pink) + dot(24, 20, 5, cream, 2.3) +
    path('M10 25h28l-3 13-5-9-6 12-6-12-5 9Z', coral),
    -15,
  ],
  [
    'barrette',
    'haarspange|barrette|haarspangen|haarspangen kinder|hair barrette|barrettes',
    path('M6 22q30-20 36-4 4 17-34 12Z', pink) + path('M13 24q21-10 22-4t-22 4Z', blush, 2) +
    at(15, 27, .42, flower(lavender)),
    12,
  ],
  [
    'hairpin',
    'haarnadel|hairpin|haarnadeln|haarpins|hair pin|bobby pins|bobby pin|hairpins',
    at(17, 24, .84, bobbyPin(tan), 13) + at(31, 23, .84, bobbyPin(blue), 13),
  ],
  [
    'scrunchie',
    'scrunchie|scrunchie|scrunchies|haarband|zopfband|stoffhaargummi',
    path(
      'M10 18q-3-11 8-9 7-10 14 0 10-1 9 11 9 6-1 12 0 10-10 8-8 9-14-1Q6 42 8 31q-9-6 2-13Z',
      lavender,
    ) +
    dot(24, 24, 8, cream, 2.5) + line('M17 16l-2-5m18 9 5-2m-5 12 5 3m-17 1-1 6', violet, 3),
    -10,
  ],
  [
    'curling-iron',
    'lockenzange|curling iron|lockenstab|lockenwickler elektrisch|curling tongs|curling wand',
    box(17, 4, 11, 28, 5, steel) + box(16, 26, 13, 17, 3, pink) +
    line('M33 8v15l5 8', slate, 3.7) + dot(23, 32, 1.8),
    31,
  ],
  [
    'hairdryer',
    'föhn|hair dryer|fön|haartrockner|haarföhn|blow dryer|hairdryer',
    path('M10 18l11-3 7 25-11 3Z', coral) +
    path('M9 10Q19 3 32 12h10v13H28Q12 32 6 22Z', pink) + dot(16, 17, 6, lavender, 2.4) +
    line('M35 13v11'),
    -10,
  ],
  [
    'shower-puff',
    'duschschwamm|bath puff|badeschwamm|duschpuschel|loofah|shower puff',
    line('M25 14q8-15 14-7 5 6-7 14', ink, 3.6) +
    path('M9 21q-2-10 8-8 6-9 13 0 12-2 10 10 7 7-3 13-5 10-14 3-10 7-13-3Q0 31 9 21Z', mint) +
    line('M14 23q7-11 13-2 2 6-7 5t1 8m7-3 5-5', teal, 3.2),
    9,
  ],
];
