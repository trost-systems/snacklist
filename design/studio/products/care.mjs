import {
  at,
  berry,
  blue,
  blush,
  box,
  brown,
  coral,
  cream,
  dot,
  dots,
  gold,
  green,
  grey,
  ink,
  lavender,
  leaf,
  line,
  mint,
  navy,
  orange,
  oval,
  paper,
  path,
  pink,
  red,
  sky,
  slate,
  snow,
  steel,
  straw,
  tan,
  teal,
  violet,
} from './ink.mjs';

import { aerosol, bubbles } from './cleaning.mjs';
import {
  bottle,
  capsule,
  caseBox,
  drop,
  flask,
  flower,
  glass,
  grain,
  heart,
  packet,
  sack,
  seedPod,
  stars,
  sun,
  wave,
} from './vessels.mjs';
import { squeeze } from './bath.mjs';
import { careTube, creamPot, vial } from './skincare.mjs';
import { napkin, wipes } from './baby.mjs';
const foot = path('M7 25q-2-12 8-11 13-9 22 5-12 4-11 21-15 9-16-3Z', tan, 3.8) +
  dots([[9, 10], [19, 6], [31, 6], [40, 11]], 3.5, brown);
const tick = dots([[16, 24], [32, 24]], 9, slate, 3.6) +
  line('M16 19 9 10m10 22-9 7m22-20 7-9m-9 22 8 7', ink, 3.7);
const fizz = (hue) =>
  box(15, 9, 18, 33, 3, hue) + box(14, 5, 20, 8, 2, grey) +
  dot(24, 30, 6, paper, 1.9) + dots([[22, 18], [27, 21]], 1.7, paper);
const sip = box(8, 15, 32, 28, 5, snow) + path('M9 35q14-5 30 0v6H9Z', blue) +
  path('M12 16V9h7V5h10v4h7v7Z', teal);
const duck = path('M11 22Q2 28 9 36q4 8 21 5 10 0 11-16-4 5-11 0Q41 5 22 5q-11 1-10 15Z', straw) +
  path('M13 18H5q0 9 12 6Z', orange) + dot(19, 14, 2.4) + line('M18 31q9 7 14 0', orange, 3.6);
const ball = (hue) => dot(24, 24, 16, hue, 3) + line('M16 20q0-5 7-6', paper, 3.3);
const support = (hue, lid, mark) =>
  box(9, 8, 30, 35, 6, hue) + box(9, 5, 30, 10, 2, lid) +
  box(10, 21, 28, 16, 2, paper) + at(24, 29, .41, mark);
const ironMark = path('M6 17 20 7l21 8v17L24 42 6 33Z', steel, 3.9) +
  line('M6 18l18 11 17-11m-17 11v12', slate, 3.6);
export const dumbbell = line('M3 24h42', ink, 6) + box(8, 10, 9, 28, 2, grey, 3.4) +
  box(31, 10, 9, 28, 2, grey, 3.4);
export const protein = (hue, lid, mark) =>
  path('M14 9h20l-1 6 5 5v21q-14 3-28 0V20l5-5Z', hue) +
  box(12, 5, 24, 9, 2, lid) + box(9, 21, 30, 16, 1, paper) + at(24, 29, .46, mark);
export const care = [
  [
    'toilet-wipes',
    'feuchtes toilettenpapier|toilet wipes|feuchtes klopapier|feuchtpapier|feuchttücher wc|moist toilet tissue|moist toilet paper',
    wipes(mint, drop(sky)) + at(28, 14, .4, flower(paper)),
    9,
  ],
  [
    'silicone-plugs',
    'silikonohrstöpsel|silicone earplugs|silikon ohrstöpsel|schwimmohrstöpsel|silicone ear plugs',
    at(17, 21, .78, ball(orange)) + at(29, 31, .74, ball(straw)),
    7,
  ],
  [
    'foot-cream',
    'fußcreme|foot cream|fußbalsam|fußpflegecreme|fußsalbe|heel balm|foot lotion',
    careTube(snow, teal, foot, 19),
  ],
  ['foot-peel', 'fußpeeling|foot scrub|fuss peeling|foot peel', creamPot(mint, teal, foot), -9],
  [
    'denture-cream',
    'haftcreme|denture adhesive|prothesenhaftcreme|denture cream|denture glue',
    careTube(blue, slate, heart(snow), -12),
  ],
  [
    'lozenges',
    'halstabletten|throat tablets|halsschmerztabletten|lutschtabletten|halsbonbons|halsschmerzbonbons|lozenges',
    caseBox(blue, navy, grain(mint)) + dots([[34, 14], [38, 27], [27, 34]], 5.2, sky, 2.2),
    -7,
  ],
  [
    'effervescent',
    'brausetabletten|effervescent tablets|brausetablette|vitamin brausetabletten|fizzy tablets',
    at(18, 22, .86, fizz(orange), -17) + at(31, 28, .68, glass(sky, paper), 9) +
    dots([[31, 27], [35, 33]], 2.2, blue),
  ],
  [
    'swim-nappies',
    'schwimmwindeln|swim diapers|schwimmwindel|badewindel|badewindeln|swim nappies|swimming nappies',
    at(24, 20, .89, napkin(mint)) + at(24, 36, .57, wave(blue)),
    10,
  ],
  [
    'tick-spray',
    'zeckenspray|tick spray|zeckenschutz|zeckenmittel|tick repellent',
    aerosol(gold, orange, tick),
    14,
  ],
  [
    'heat-patch',
    'wärmepflaster|heat patches|wärmepads|wärmepad|heat patch|heat pads',
    box(6, 9, 36, 30, 6, blush) + box(11, 14, 26, 20, 4, red) +
    line('M17 29q4-3 0-10m7 10q5-3 0-10m7 10q4-3 0-10', cream, 2.8),
    -17,
  ],
  [
    'kids-sun',
    'kindersonnencreme|kids sunscreen|sonnencreme kinder|sonnencreme für kinder|kinder sonnencreme|sun cream for kids|sunscreen for kids',
    squeeze(straw, teal, sun(orange)) + dots([[21, 20], [27, 20]], 1.25) +
    line('M22 24q2 3 4 0', ink, 1.55),
    9,
  ],
  [
    'rubber-duck',
    'quietscheente|rubber duck|badeente|gummiente|quietscheentchen|rubber ducky|bath duck|bath toy',
    duck,
    10,
  ],
  [
    'bath-pearls',
    'badeölkugeln|bath pearls|badeperlen|bath oil pearls',
    at(17, 18, .74, ball(violet)) + at(31, 19, .68, ball(mint)) + at(25, 32, .65, ball(pink)),
    3,
  ],
  [
    'mitt',
    'peelinghandschuh|exfoliating mitt|peeling handschuh|waschhandschuh peeling|exfoliating glove',
    path('M12 41 5 25q-1-8 7-5 2-17 16-14 15 1 11 20l-4 15Z', blush) +
    box(12, 33, 24, 9, 2, coral) + dots([[19, 19], [32, 20], [25, 14], [24, 27], [30, 28]], 2, berry),
    12,
  ],
  [
    'pacifier-chain',
    'schnullerkette|pacifier clip|nuggikette|schnullerband|dummy clip|pacifier holder',
    dots([[11, 11], [10, 21], [14, 32], [25, 37], [34, 30]], 4.9, straw, 2.2) +
    dot(36, 16, 9, sky, 2.3) + dot(36, 16, 4, paper, 1.9) + at(12, 11, .43, heart(pink)),
    6,
  ],
  [
    'baby-cup',
    'trinklernbecher|sippy cup|trinkbecher baby|lerntasse|toddler cup',
    oval(24, 26, 20, 10, mint) + at(24, 24, .86, sip) + at(24, 26, .36, heart(coral)),
    -8,
  ],
  [
    'supplements',
    'nahrungsergänzung|supplements|nahrungsergänzungsmittel|supplement|dietary supplements|supplemente',
    support(sky, navy, capsule(mint)) + at(35, 34, .45, capsule(straw), -6),
    6,
  ],
  [
    'creatine',
    'kreatin|creatine|creatin|kreatin monohydrat|creatin monohydrat|creatine monohydrate|creatine powder|kreatinpulver',
    protein(paper, navy, at(24, 24, .92, dumbbell, -37)),
    9,
  ],
  [
    'protein',
    'proteinpulver|protein powder|eiweißpulver|protein pulver|protein|proteine|protein shake pulver|powdered protein',
    protein(slate, teal, dumbbell),
    -7,
  ],
  [
    'whey',
    'molkenprotein|whey protein|whey|whey pulver|whey proteinpulver|whey protein powder|molkenproteinpulver',
    protein(steel, blue, drop(sky)),
    8,
  ],
  [
    'pea-protein',
    'erbsenprotein|pea protein|erbsenproteinpulver|erbsen protein|pea protein powder|erbsen proteinpulver',
    sack(cream, leaf, seedPod(green)),
    7,
  ],
  [
    'protein-shake',
    'proteinshake|protein shake|eiweißshake|eiweiß shake|protein drink|protein shakes|proteindrink|protein drinks|proteinshakes|eiweißdrink|eweißshake|eiweiß drink|eiweiss shake|eiweissdrink|eiweißshakes|shake protein',
    path('M11 14h26l-4 29H15Z', steel) + box(17, 4, 14, 9, 2, teal) + box(9, 11, 30, 8, 2, blue) +
    at(24, 30, .41, dumbbell),
    -10,
  ],
  [
    'vitamin-b',
    'vitamin b12|vitamin b12|b12|vitamin b 12|vitamin b12 tabletten|vitamin b12 tropfen|vitamin b|b komplex|vitamin b komplex|b12 tablets|b vitamins',
    support(blush, berry, heart(coral)),
    10,
  ],
  [
    'calcium',
    'calcium|calcium|kalzium|calciumtabletten|calcium tabletten|calcium tablets|calcium supplement',
    fizz(sky) + at(35, 33, .44, ball(snow)),
    13,
  ],
  [
    'zinc',
    'zink|zinc|zinktabletten|zink tabletten|zink kapseln|zinc tablets|zinc supplements',
    flask(sky, teal, ironMark),
    10,
  ],
  [
    'iron-pills',
    'eisentabletten|iron tablets|eisen|eisenpräparat|eisen kapseln|iron supplement|iron supplements|iron pills',
    support(tan, brown, drop(coral)),
    -9,
  ],
  [
    'electrolytes',
    'elektrolyte|electrolytes|elektrolytpulver|elektrolyt pulver|elektrolytmischung|electrolyte powder|electrolyte tablets',
    packet(sky, navy, wave(blue)),
    7,
  ],
  [
    'fish-liver-oil',
    'lebertran|cod liver oil|dorschleberöl|cod liver oil capsules',
    bottle(brown, straw, path('M4 23q18-17 28-5l11-6v25l-11-7Q14 39 4 23Z', teal, 3.7) + dot(16, 23, 3)),
    9,
  ],
  [
    'probiotics',
    'probiotika|probiotics|probiotikum|probiotische kulturen|probiotic|probiotic capsules',
    support(paper, violet, bubbles(violet)),
    -9,
  ],
  [
    'folic-acid',
    'folsäure|folic acid|folat|folsäuretabletten|folate|folic acid tablets',
    flask(pink, blush, grain(teal)),
    9,
  ],
  [
    'melatonin',
    'melatonin|melatonin|melatoninspray|melatonin tabletten|melatonin gummies|melatonin spray',
    vial(navy, lavender) + at(24, 31, .41, stars(cream)),
    14,
  ],
  [
    'collagen',
    'kollagen|collagen|kollagenpulver|kollagen pulver|collagen powder|collagen peptides',
    protein(blush, berry, flower(pink)),
    -9,
  ],
];
