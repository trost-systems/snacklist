import {
  at,
  berry,
  blue,
  blush,
  box,
  coral,
  cream,
  dot,
  gold,
  green,
  ink,
  lavender,
  leaf,
  line,
  mint,
  mirror,
  navy,
  orange,
  oval,
  paper,
  path,
  pink,
  plum,
  red,
  sky,
  snow,
  steel,
  straw,
  tan,
  teal,
  violet,
  wood,
} from './ink.mjs';

import { jug, trigger } from './cleaning.mjs';
import { caseBox, crate, drop, flake, flower, grain, shine, wave } from './vessels.mjs';
const vest = path('M17 5q7 13 14 0l14 11-7 9-5-3v20H14V22l-5 3-6-10Z', paper, 3.8);
const sock = (shade) =>
  path('M18 5h20v22q0 11-17 16-20 1-14-12l11-8Z', shade, 3.5) + line('M20 14h16m-24 15 9 10', ink, 3.8);
const petalRing = (colour) => at(24, 24, .81, flower(colour, straw));
const peg = (hue) =>
  path('M14 5h8l2 18 2-18h8l-3 23-3 15h-9l-3-15Z', hue) + dot(24, 23, 4, steel, 2) + line('M24 28v9');
export const glove = (hue, band) =>
  path('M14 33 5 21q-1-8 5-6l5 5V8q0-5 6-1 4-6 8 0 7-4 7 3 6-3 6 4l-3 12-5 8Z', hue) +
  line('M21 7v9m8-9v9m7-7v9') + box(13, 32, 23, 10, 2, band);
export const cloth = (shade, other) =>
  path('M7 10h31l5 23H8Z', other) + path('M6 11h30l-5 28H5Z', shade) +
  path('M31 39 20 38l13-10Z', other);
const grid = line('M12 13l-1 21m9-21-2 21m10-21-2 18M9 19h23M9 26h21', teal, 2.4);
const mopHead = (base, shade) =>
  path('M15 27q-3 9-9 13 4 5 10 2l6 1 7-1 8 1 6-5-9-11Z', shade) +
  box(14, 22, 21, 8, 2, base) + line('M18 34l-2 7m8-7v7m6-7 3 7');
const laundryBar = (shade, band) =>
  path('M7 15 17 9h26v23l-9 7H7Z', shade) + box(6, 15, 28, 24, 3, cream) +
  path('M14 15 24 9h12l-9 6v24H14Z', band);
const stripe = line('M14 17h8m-8 7h6', paper, 2.6);
export const laundry = [
  [
    'colour-wash',
    'colorwaschmittel|colour detergent|buntwaschmittel|color waschmittel|persil color|ariel color|color detergent|colorwaschpulver|colours detergent',
    crate(pink, berry, petalRing(lavender)),
    7,
  ],
  [
    'wool-wash',
    'feinwaschmittel|delicates detergent|wollwaschmittel|wollwaschgel|wool wash|delicate wash|wool detergent|perwoll',
    jug(lavender, violet, sock(blush)),
    9,
  ],
  [
    'wash-gel',
    'waschgel|laundry gel|flüssigwaschmittel|waschmittel flüssig|washing liquid|liquid laundry detergent|laundry liquid|flüssig waschmittel|liquid detergent',
    jug(teal, leaf, drop(mint)),
    -7,
  ],
  [
    'washing-powder',
    'waschpulver|washing powder|vollwaschpulver|pulverwaschmittel|laundry powder|pulver waschmittel',
    crate(cream, wood, vest),
    -8,
  ],
  [
    'laundry-pods',
    'waschmittel pods|laundry pods|waschmittel caps|waschmittel tabs|waschkapseln|waschpads|washing pods|detergent pods|detergent caps|ariel pods',
    box(6, 8, 36, 32, 10, snow) + path('M11 20q0-8 9-7 14 5 16 15-3 9-14-2-9-6-11-6Z', teal) +
    path('M12 24q-2 14 12 11 1-8-12-11Z', blue) + dot(32, 18, 4, red, 2.2),
    -12,
  ],
  [
    'softener',
    'weichspüler|fabric softener|lenor|vernel|laundry softener|softener|weichspülmittel',
    path('M16 9h16v6q8 8 4 15 4 12-5 12H17q-9 0-5-12-4-7 4-15Z', pink) +
    box(14, 4, 20, 10, 3, plum) + at(24, 28, .54, flower(paper, gold)),
    12,
  ],
  [
    'stain-remover',
    'fleckentferner|stain remover|fleckenentferner|fleckenspray|fleckensalz|stain spray|vanish',
    trigger(pink, berry, vest),
    -11,
  ],
  [
    'water-softener',
    'wasserenthärter|water softener|calgon|wasserenthärter tabs|enthärter|anti limescale tablets',
    caseBox(blue, navy, drop(paper)),
    -10,
  ],
  [
    'gall-soap',
    'gallseife|gall soap|gallseife fest|fleckenseife|ox gall soap',
    laundryBar(cream, leaf) + at(21, 27, .27, grain(green)),
    -14,
  ],
  [
    'curd-soap',
    'kernseife|curd soap|haushaltsseife|laundry bar|laundry soap',
    box(5, 12, 38, 25, 5, cream) + box(9, 16, 30, 17, 5, paper, 1.9) + at(24, 24, .47, shine(straw)),
    16,
  ],
  [
    'dryer-sheets',
    'trocknertücher|dryer sheets|trocknertuch|wäschetrocknertücher|dryer sheet',
    path('M14 19 23 5q9 7 17 6l-7 15Z', paper) +
    path('M6 20h36v21H6Z', lavender) + at(24, 30, .43, wave(plum)),
    12,
  ],
  [
    'wash-bag',
    'wäschenetz|laundry net|wäschebeutel|waschbeutel|wäschenetze|wash bag|mesh laundry bag|laundry bags',
    box(9, 9, 30, 33, 5, snow) +
    line('M11 21h26m-26 8h26m-26 8h24M16 16v23m8-23v24m8-24v23', blue, 2.5) +
    box(8, 6, 32, 9, 3, sky) + box(13, 5, 6, 11, 2, coral),
    -11,
  ],
  [
    'clothes-peg',
    'wäscheklammer|clothes pegs|wäscheklammern|klammer|holzklammern|pegs|clothes pins|clothespin|clothes peg',
    at(17, 21, .78, peg(wood), -30) + at(30, 26, .88, peg(tan), 24),
  ],
  [
    'clothesline',
    'wäscheseil|clothesline|wäscheleine|wäscheleinen|washing line|clothes line',
    line('M5 10Q23 19 42 10', ink, 3) +
    path('M10 15h20l-4 27H6Z', sky) + path('M28 15h11l3 16H28Z', gold) +
    box(12, 7, 5, 13, 2, wood) + box(28, 7, 5, 13, 2, tan),
    9,
  ],
  [
    'coat-hanger',
    'kleiderbügel|coat hanger|bügel|kleiderhaken|hanger|coat hangers|clothes hangers|clothes hanger',
    line('M18 11c0-10 14-9 12 0l-6 6v5', steel, 4) +
    path('M20 20h8l15 13q3 6-4 6H9q-7 0-4-6Zm4 7-10 8h20Z', tan),
    -8,
  ],
  [
    'iron',
    'bügeleisen|clothes iron|dampfbügeleisen|steam iron|flat iron',
    path('M5 32q5-10 20-13l9-2-1-4H18q-6-7 4-7h14l7 28Z', sky) +
    path('M5 30h38v8H5Z', steel) + box(19, 15, 9, 7, 2, coral) + line('M25 25h10', teal, 2.8),
    -10,
  ],
  [
    'dish-cloth',
    'spültuch|dish cloth|spültücher|spüllappen|spühllappen|dishcloth|dishcloths|geschirrlappen|dish rag',
    cloth(mint, teal) + grid,
    -13,
  ],
  [
    'cleaning-rag',
    'putzlappen|cleaning cloth|lappen|tuch|tücher|putztücher|putztuch|wischtuch|wischtücher|rag|rags|cleaning rag|reinigungstücher|cleaning cloths',
    cloth(sky, blue) + stripe,
    11,
  ],
  [
    'microfibre',
    'mikrofasertuch|microfibre cloth|mikrofasertücher|microfasertuch|mikrofaserlappen|microfiber cloth|microfibre cloths|microfiber towel|microfasertücher',
    cloth(pink, berry) + at(18, 23, .44, shine(paper)),
    -12,
  ],
  [
    'chamois',
    'fensterleder|chamois|lederlappen|chamois leather',
    path('M9 9q13 5 22-4l8 6q-6 13 3 21l-10 9q-9-5-18 2L5 33q7-11 0-19Z', tan) +
    line('M14 17q6 4 13-1M13 33q6-8 14-6', wood, 3.6),
    7,
  ],
  [
    'rubber-gloves',
    'gummihandschuhe|rubber gloves|putzhandschuhe|spülhandschuhe|haushaltshandschuhe|gummihandschuh|rubber glove|dishwashing gloves|cleaning gloves',
    at(18, 21, .8, mirror(glove(gold, orange)), -9) + at(31, 26, .76, glove(straw, gold), 10),
  ],
  [
    'glove',
    'handschuh|glove|handschuhe|gloves|winterhandschuhe|winter gloves',
    glove(blue, navy) + at(25, 23, .35, flake(snow)),
    14,
  ],
  [
    'mop',
    'mopp|mop|wischmopp|wischmob|moppe|bodenwischer|wischer',
    at(26, 22, .86, box(21, 4, 7, 24, 3, teal) + mopHead(blue, sky), 16),
  ],
  [
    'mop-pad',
    'wischbezug|mop pad|ersatzbezug|moppbezug|wischbezüge|mop refill|mop head|mop pads',
    box(5, 11, 38, 25, 8, mint) + box(11, 15, 26, 17, 3, paper) + line('M9 24h30', teal, 3),
    -17,
  ],
  [
    'bucket',
    'eimer|bucket|putzeimer|wassereimer|wischeimer|kunststoffeimer|plastic bucket|mop bucket',
    path('M7 16h34l-4 25H11Z', teal) + oval(24, 16, 17, 6, mint) +
    line('M8 20Q16-9 40 20', ink, 2.4) + line('M15 25l2 10', sky, 3.3),
    -12,
  ],
];
