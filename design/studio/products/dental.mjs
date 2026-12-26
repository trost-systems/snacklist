import {
  at,
  blue,
  box,
  brown,
  coral,
  cream,
  dot,
  gold,
  grey,
  group,
  leaf,
  line,
  mint,
  navy,
  orange,
  paper,
  path,
  pink,
  sky,
  slate,
  snow,
  steel,
  straw,
  tan,
  teal,
  wood,
} from './ink.mjs';

import { aerosol } from './cleaning.mjs';
import { caseBox, curls, drop, flower, heart, shine, tube } from './vessels.mjs';
import { oil } from './bath.mjs';
const tooth = path(
  'M7 25Q-2 2 17 6l7 3q21-10 19 10l-6 21q-5 8-8 0l-3-12h-4l-3 11q-5 10-9 0Z',
  paper,
  3.8,
);
const interdental = (shade) =>
  box(20, 21, 8, 22, 4, shade) + line('M24 24V5', slate, 2.4) +
  line('M19 8h10m-11 5h12m-13 5h14', teal, 3.4);
const brushHead = (shade) =>
  box(18, 16, 12, 25, 2, paper) + box(18, 33, 12, 7, 2, shade) +
  dot(24, 16, 10, sky, 2.7) + dot(24, 16, 5.4, shade, 2.1);
const razorHead = (shade, blade) =>
  box(7, 6, 34, 14, 4, shade) + box(11, 10, 26, 6, 1, steel, 1.9) + line('M12 13h24', blade, 1.5);
const foam = curls(snow);
const sharp = (shade) =>
  box(9, 8, 30, 31, 5, shade) + box(9, 10, 30, 10, 3, steel) +
  line('M16 12v5m8-5v5m8-5v5') + dot(24, 29, 5, paper, 2.5);
const water = (body, cap, stamp) =>
  path('M14 9h20v7l5 8v17H9V24l5-8Z', body) +
  box(13, 5, 22, 12, 2, cap) + box(10, 23, 28, 14, 1, paper) + at(24, 30, .38, stamp);
const stick = (shade, cap) =>
  box(16, 6, 16, 37, 2, shade) + box(15, 4, 18, 24, 2, cap) + line('M21 34h6', slate, 2.6);
export const dental = [
  [
    'kids-paste',
    "kinderzahnpasta|kids toothpaste|kinderzahncreme|zahnpasta kinder|elmex kinder|kid toothpaste|children’s toothpaste|children's toothpaste|babyzahnpasta",
    at(23, 25, .89, tube(straw, coral, tooth), 22),
  ],
  [
    'kids-toothbrush',
    'kinderzahnbürste|kids toothbrush|zahnbürste kinder|kinderzahnbürsten|babyzahnbürste|child toothbrush|kids toothbrushes',
    box(16, 20, 13, 22, 6, leaf) + path('M19 23V6h6v17Z', gold) + box(24, 6, 9, 11, 2, cream) +
    at(22, 28, .32, flower(orange)),
    32,
  ],
  [
    'electric-toothbrush',
    'elektrische zahnbürste|electric toothbrush|elektrozahnbürste|schallzahnbürste|e zahnbürste|sonic toothbrush',
    box(21, 8, 6, 17, 2, grey) + dot(24, 10, 6, mint, 2.6) + box(16, 19, 16, 24, 6, paper) +
    dot(24, 26, 3.2, blue, 2) + line('M21 37h6', teal, 2.6),
    28,
  ],
  [
    'brush-head',
    'aufsteckbürste|toothbrush heads|aufsteckbürsten|zahnbürstenköpfe|bürstenköpfe|ersatzzahnbürsten|bürstenkopf|ersatzbürsten|toothbrush head|replacement brush heads',
    at(17, 21, .85, brushHead(blue), -15) + at(31, 27, .84, brushHead(teal), 12),
  ],
  [
    'interdental',
    'interdentalbürste|interdental brushes|interdentalbürsten|interdental bürsten|zwischenraumbürsten|zahnzwischenraumbürste|zahnzwischenraumbürsten|interdental brush|interdental sticks|interdentalreiniger',
    at(16, 23, .88, interdental(coral), -12) + at(31, 24, .87, interdental(mint), 15),
  ],
  [
    'floss',
    'zahnseide|dental floss|zahnseide gewachst|floss|zahnseide sensitiv|dental tape',
    box(7, 13, 32, 29, 8, mint) + path('M7 24v-4q0-7 7-7h18q7 0 7 11Z', teal) + at(23, 32, .39, tooth) +
    line('M14 16C14 3 35 1 40 10'),
    -10,
  ],
  [
    'floss-picks',
    'zahnseidesticks|floss picks|zahnseide sticks|zahnseidehalter|flosser|dental picks|flossers|zahnseidestick|zahnseide halter|zahnseidensticks|floss sticks|dental floss picks|dental flossers|floss holder|floss stick',
    path('M9 7h6v13h18V7h6v18H27v17h-6V25H9Z', sky) + line('M15 10h18', teal, 2.7),
    19,
  ],
  [
    'mouthwash',
    'mundspülung|mouthwash|mundwasser|mundspülungen|mundspülung sensitiv|odol|listerine|mundpflege|mouth wash|mouth rinse',
    water(mint, navy, tooth),
    -9,
  ],
  [
    'tongue-scraper',
    'zungenschaber|tongue scraper|zungenreiniger|zungenbürste',
    box(20, 18, 8, 25, 3, blue) + path('M24 26Q-4 4 24 4t0 22Z', mint) +
    path('M24 19Q10 10 24 10t0 9Z', paper, 2),
    13,
  ],
  [
    'denture-cleaner',
    'gebissreiniger|denture cleaner|prothesenreiniger|reinigungstabletten|zahnspangenreiniger|denture tablets',
    caseBox(blue, sky, tooth) + dot(37, 13, 7, snow, 2.3) + line('M33 16l8-6', steel, 2),
    -7,
  ],
  [
    'razor',
    'rasierer|razor|einwegrasierer|nassrasierer|rasierer damen|rasierer herren|rasierer einmal|rasierapparat|disposable razor|razors|disposable razors|safety razor',
    box(19, 15, 10, 28, 4, teal) + line('M20 30h8m-8 5h8') + razorHead(blue, navy),
    17,
  ],
  [
    'blades',
    'rasierklingen|razor blades|rasierklinge|ersatzklingen|rasierköpfe|rasierer klingen|klingen rasierer|razor blade|razor cartridges|replacement razor blades',
    group('translate(-2 2)', razorHead(navy, slate)) + group('translate(2 19)', razorHead(mint, teal)),
    -12,
  ],
  [
    'shaver',
    'elektrorasierer|electric razor|elektrischer rasierer|barttrimmer|bartschneider|beard trimmer|electric shaver|beard shaver',
    sharp(navy),
    -15,
  ],
  [
    'shave-gel',
    'rasiergel|shaving gel|rasier gel|shave gel|rasiergel sensitiv',
    aerosol(navy, sky, drop(mint)),
    -11,
  ],
  [
    'shave-foam',
    'rasierschaum|shaving foam|rasiercreme|rasierschaum sensitiv|shave foam|shaving cream|shave cream|rasierschaum männer',
    box(12, 13, 24, 30, 4, sky) + box(10, 13, 28, 7, 2, teal) + at(23, 11, .42, foam) +
    at(24, 30, .52, foam),
    12,
  ],
  [
    'aftershave',
    'aftershave|aftershave|rasierwasser|after shave|aftershave balsam|aftershave balm',
    path('M17 11h14v6l10 5v18H7V22l10-5Z', blue) + box(15, 5, 18, 9, 1, slate) +
    box(11, 23, 26, 12, 1, cream) + at(24, 29, .28, shine(sky)),
    10,
  ],
  [
    'shave-brush',
    'rasierpinsel|shaving brush|rasierbürste|shave brush',
    path('M14 22Q-3 4 23 4q26 0 11 18Z', cream) + line('M18 10l2 11m9-11-2 11', tan, 2.9) +
    path('M15 22h18l-3 8q9 13-6 13T18 30Z', wood) + box(14, 20, 20, 7, 1, steel),
    18,
  ],
  [
    'lip-balm',
    'lippenpflege|lip balm|labello|lippenpflegestift|lippenbalsam|lipcare|lippenpflege stift|fettstift|chapstick|lipbalm',
    stick(paper, blue) + at(24, 16, .33, heart(pink)),
    21,
  ],
  ['beard-oil', 'bartöl|beard oil|bart öl|bartpflege', oil(tan, slate, drop(brown)), 9],
];
