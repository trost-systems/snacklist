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
  grey,
  ink,
  lavender,
  line,
  mint,
  orange,
  oval,
  paper,
  path,
  pink,
  sky,
  snow,
  steel,
  tan,
  teal,
  violet,
} from './ink.mjs';

import { bottle, drop, flower, heart } from './vessels.mjs';
import { wipes } from './baby.mjs';
const lens = (hue) => path('M4 20q4 24 20 24t20-24Z', hue, 3.8) + oval(24, 20, 20, 7, snow, 3.7);
const lensBox = box(9, 17, 30, 17, 5, grey) + dot(13, 25, 9, sky, 2.4) + dot(35, 25, 9, mint, 2.4) +
  line('M9 24h8m14 0h8', paper, 3.2);
const swab = (hue) =>
  line('M24 13v23', hue, 4.3) + oval(24, 10, 5, 6.6, paper) + oval(24, 38, 5, 6.6, paper);
const pad = (hue) =>
  path('M18 7q-14 3-7 11 2 4-5 5v5q9 0 6 6-1 10 12 10t11-12q-1-4 7-5v-6q-8 0-5-7 0-12-19-7Z', hue) +
  box(17, 11, 14, 27, 6, snow, 2) + line('M24 18v12', blue, 3.1);
const cotton = (hue) =>
  dot(24, 24, 17, hue, 2.4) + dot(24, 24, 12, paper, 1.9) +
  dots([[19, 22], [26, 19], [27, 27], [21, 30]], 1.65, grey);
const tissue = path('M14 24 18 7l9 5 9-5-5 19Z', paper) + line('M21 13l3 9', steel, 2.3);
const tissueBox = (shade) =>
  path('M5 22 13 14h30v18l-8 7H5Z', shade) + line('M35 39V22l8-8M5 22h30') + tissue;
const glasses = (hue) =>
  path('M11 18 3 12m34 6 8-6M17 20q7-6 14 0', hue, 4) +
  box(4, 17, 15, 16, 6, sky, 3.6) + box(29, 17, 15, 16, 6, sky, 3.6);
const cord = line('M23 33q-1 7 11 8', berry, 2.7);
const testStick = box(19, 5, 10, 21, 3, blush) + box(16, 12, 16, 31, 5, snow) +
  box(20, 19, 8, 11, 3, sky, 1.9) +
  line('M22 24h4', berry, 1.9);
const earplug = (shade) =>
  path('M15 34V14q9-22 18 0v20Z', shade) +
  box(12, 31, 24, 10, 4, shade) + line('M20 17v9', cream, 3);
export const hygiene = [
  [
    'cotton-wool',
    'watte|cotton wool|baumwollwatte|kosmetikwatte|verbandwatte|cotton batting',
    path('M9 19q-4-10 7-10 7-9 13-1 13-2 12 12 6 10-4 14 1 11-13 6-8 7-15-4-10-2 0-17Z', paper) +
    line('M14 19q8-10 14-1m-15 9q6 8 15 3t9-8', grey, 3.1),
    -13,
  ],
  [
    'cotton-balls',
    'wattebällchen|cotton balls|wattebällchen weiß|wattebälle|cotton ball',
    dots([[17, 20], [31, 17], [24, 31]], 11, paper, 2.5) + line('M18 30q0 5 7 5', grey, 3.4),
    9,
  ],
  [
    'cotton-buds',
    'wattestäbchen|cotton swabs|ohrenstäbchen|ohrstäbchen|q tips|q tip|qtips|ohrenputzer|cotton buds|cotton bud|cotton swab|ear swabs',
    at(17, 24, .92, swab(teal), -17) + at(32, 23, .9, swab(blue), 14),
  ],
  [
    'cotton-pads',
    'wattepads|cotton pads|wattepad|watte pads|kosmetikpads|cotton pad|cotton rounds',
    at(19, 20, .89, cotton(snow), 8) + at(30, 28, .85, cotton(snow), 16),
  ],
  [
    'makeup-pads',
    'abschminkpads|makeup pads|abschminkpad|abschmink pads|reinigungspads|reusable makeup pads|makeup remover pads|make up pads',
    cotton(blush) + at(23, 24, .42, heart(pink)),
    8,
  ],
  [
    'makeup-wipes',
    'abschminktücher|makeup wipes|abschminktuch|gesichtsreinigungstücher|make up wipes|makeup remover wipes|facial wipes',
    wipes(blush, heart(berry)),
    13,
  ],
  [
    'wet-wipes',
    'feuchttücher|wet wipes|feuchte tücher|feuchttuch|feucht tücher|feuchte waschlappen|wet wipe|wipes|moist wipes',
    wipes(sky, drop(blue)) + tissue,
    -7,
  ],
  [
    'tissue-box',
    'taschentuchbox|tissue box|taschentücher box|taschentuch box|taschentücher in box|box of tissues|tissue boxes',
    tissueBox(blue) + at(20, 31, .32, flower(cream)),
    7,
  ],
  [
    'facial-tissues',
    'kosmetiktücher|facial tissues|kosmetiktuch|kosmetik tücher|beauty tissues|facial tissue',
    tissueBox(blush) + at(19, 31, .33, heart(coral)),
    -9,
  ],
  [
    'tissues',
    'taschentücher|tissues|taschentuch|tempo|papiertaschentücher|tempos|taschentuchpäckchen|tempo taschentücher|packet of tissues|pocket tissue|tissue|paper tissues',
    box(9, 11, 30, 31, 4, sky) + tissue + path('M9 16q15 9 30 0v9q-15 8-30 0Z', paper) +
    line('M16 33h16', teal, 3.4),
    -12,
  ],
  [
    'earplugs',
    'ohrstöpsel|earplugs|ohropax|ohrstopfen|ohrstöpsel schlafen|ear plugs|ear plug|earplug',
    at(15, 21, .78, earplug(gold), -12) + at(32, 27, .76, earplug(orange), 17),
  ],
  [
    'pads',
    'binde|sanitary pads|binden|monatsbinden|damenbinden|periodenbinden|damenbinde|nachtbinden|period pads|sanitary pad|period pad|sanitary towels|sanitary napkins',
    pad(blush),
    14,
  ],
  [
    'liners',
    'slipeinlage|panty liners|slipeinlagen|slip einlagen|slip einlage|pantyliner|panty liner|pantyliners',
    box(14, 5, 20, 38, 10, paper) + box(18, 10, 12, 28, 6, lavender, 2) + line('M24 15v17', violet, 2.6),
    28,
  ],
  [
    'pads-care',
    'einlage|incontinence pad|einlagen|inkontinenzeinlagen|inkontinenzeinlage|incontinence pads',
    at(18, 21, .73, pad(mint), -21) + at(30, 26, .76, pad(paper), 12),
  ],
  [
    'adult-nappies',
    'erwachsenenwindeln|adult diapers|inkontinenzslip|windeln für erwachsene|adult nappies|adult diaper',
    path('M7 9h34v20l-9 10H16L7 29Z', snow) + box(6, 7, 36, 9, 2, sky) +
    line('M8 26q6 1 10 12m13 0q1-8 8-12', blue, 3),
    -10,
  ],
  [
    'tampons',
    'tampon|tampons|o.b.|ob tampons|tampons normal|tampons super|tampons mini|period tampons',
    cord + box(15, 5, 18, 28, 8, blush) + line('M21 13v14m6-14v14', berry, 2.4),
    24,
  ],
  [
    'cup-period',
    'menstruationstasse|menstrual cup|periodentasse|menstruationscup|menstrual cups|period cup',
    path('M8 12h32q-3 23-13 24v7h-6v-7Q10 32 8 12Z', pink) + oval(24, 11, 16, 6, blush) +
    line('M16 21l3 7', paper, 2.8),
    -17,
  ],
  [
    'condom',
    'kondom|condoms|kondome|verhüterli|condom|durex',
    box(7, 7, 34, 34, 3, violet) + dot(24, 24, 12, lavender, 2.4) +
    dot(24, 24, 7, pink, 2.1) + line('M18 12h12', lavender, 2.5),
    12,
  ],
  [
    'pregnancy',
    'schwangerschaftstest|pregnancy test|schwangerschaftstests|schwangerschaftsfrühtest|pregnancy tests|frühtest',
    testStick,
    36,
  ],
  [
    'birth-control',
    'antibabypille|birth control pills|pille|verhütungspille|contraceptive pill|birth control pill',
    box(9, 5, 30, 38, 4, lavender) +
    Array.from(
      { length: 12 },
      (_, i) => dot(15 + i % 3 * 9, 11 + Math.floor(i / 3) * 8, 3.2, i > 8 ? pink : paper, 1.5),
    ).join(''),
    -10,
  ],
  [
    'contacts',
    'kontaktlinsen|contact lenses|kontaktlinse|monatslinsen|lenses contacts|contacts|contact lens',
    at(20, 17, .7, lens(sky), 12) + at(25, 31, .91, lensBox, -9),
  ],
  [
    'daily-lenses',
    'tageslinsen|daily lenses|einweglinsen|tageslinse|daily contact lenses|daily contacts',
    box(11, 5, 26, 38, 8, snow) + dot(24, 20, 10, sky, 2.1) +
    line('M18 18q6 6 12 0', paper, 3) + line('M20 35h8', blue, 2.8),
    13,
  ],
  [
    'contact-solution',
    'kontaktlinsenlösung|contact lens solution|linsenlösung|kontaktlinsenflüssigkeit|kontaktlinsenmittel|linsenflüssigkeit|contact solution|lens solution',
    bottle(snow, blue, lens(teal)),
    10,
  ],
  [
    'reading-glasses',
    'lesebrille|reading glasses|brille|brillen|lesebrillen|glasses|eyeglasses|spectacles',
    at(25, 25, .89, glasses(ink), -12),
  ],
  [
    'lens-wipes',
    'brillenputztücher|lens wipes|feuchte brillenputztücher|brillentücher|brillen reinigungstücher|brillenreinigungstücher|glasses wipes|eyeglass wipes|lens cleaning wipes',
    box(8, 7, 32, 34, 3, cream) + at(24, 25, .66, glasses(brown)) + line('M10 12h28', tan, 2.8),
    9,
  ],
];
