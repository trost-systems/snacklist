import {
  at,
  berry,
  blush,
  box,
  brown,
  cocoa,
  coral,
  cream,
  dot,
  dots,
  gold,
  group,
  ink,
  leaf,
  line,
  navy,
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

import { tray, tub } from './vessels.mjs';
import { chunk } from './cheeses.mjs';
import { herb, rosemary } from './herbs.mjs';
import { citrus } from './fruit.mjs';

export const meat = (cut = red, side = rust) =>
  path('M7 17C7 3 35 3 37 17q0 7 6 13v6q-5 9-22 0C11 31 1 32 7 17Z', side) +
  path('M6 17C10 1 36 4 37 17q0 5 6 12 0 8-17 1C13 26 3 28 6 17Z', cut) +
  oval(17, 17, 5, 4, cream, 2.1) + line('M28 13q3 10 8 13', blush, 3);
const chop = (cut = coral) =>
  path('M6 14Q6 5 21 5c20 0 8 16 21 32l-6 5q-7-11-18-12C5 30 3 19 6 14Z', cream) +
  path('M10 15C13 2 36 10 27 21 24 31 6 26 10 15Z', cut, 2.2) + line('M14 18l3-3', blush, 3.8);
export const hamLeg = (colour = rust, cut = coral) =>
  path('M6 14Q5 5 12 7q8-7 7 5l8 9-7 7L11 17Z', cream) +
  path('M10 18l10-7Q44 8 43 31 38 46 21 41 6 33 10 18Z', colour) +
  oval(30, 29, 13, 12, cut) + dot(29, 28, 4.4, cream, 1.9);
const rib = (cut, glaze) =>
  path('M7 15Q22 6 42 13L38 35q-13-7-32 1Z', cut) +
  [12, 22, 32].map((x) => turn(7, path('M' + x + ' 33v5q-3 7 2 5 6 2 3-5v-6Z', paper), x, 33)).join('') +
  path('M9 29q11-6 28-2l1-8q-8-4-27 2Z', glaze, 0) + line('M17 16l-2 14m12-16-3 14m12-13-3 14');
const loin = (skin, cut) =>
  path('M9 13Q41 3 43 19 45 34 14 38Z', skin) + oval(14, 26, 9, 13, cut) +
  line('M24 13q4 2 5 8m2-9q4 2 5 7', cream, 2.7);
export const medallion = (skin, cut) =>
  path('M6 19v12q3 15 33 5 7-5 3-19Z', skin) + oval(24, 18, 18, 11, cut);
export const mince = (colour) =>
  [12, 19, 26, 33].map((y, i) =>
    line('M9 ' + y + 'q' + (7 + i) + ' -5 16 0t14 0', ink, 8) +
    line('M9 ' + y + 'q' + (7 + i) + ' -5 16 0t14 0', colour, 4.5)
  ).join('');
const roast = (crust, cut) =>
  loin(crust, cut) + line('M10 23q0-5 5-4', cream, 3) +
  line('M24 15q5 7 4 17m3-17q5 7 4 15', ink, 2.7);
const block = (skin, strip) =>
  chunk(skin, rust, coral) +
  path('M6 24h24l12-9v5l-12 9H6Z', strip, 0) + line('M7 35h21', strip, 3);
export const slices = (colour, edge) =>
  [0, 1, 2].map((n) =>
    turn(
      -24 + n * 4,
      oval(14 + n * 10, 24, 10, 16, colour) +
        line('M' + (12 + n * 10) + ' 12q-7 14 2 23', edge, 3.3),
    )
  ).join('');
const strips = (colour) =>
  [11, 21, 31].map((x) =>
    turn(
      x - 12,
      box(x - 3, 6, 9, 36, 4, colour, 2.9) +
        line('M' + (x + 1) + ' 13v13', blush, 3),
      x,
      20,
    )
  ).join('');
const sear = line('M14 21l8-10m1 13 8-10m-1 13 4-5', cocoa, 3.6);
const crumb = dots([[16, 22], [22, 15], [24, 27], [33, 24], [13, 30], [28, 34]], 1.8, brown);
export const meatball = dot(24, 24, 18, wood, 3.4) +
  dots([[15, 17], [29, 14], [26, 22], [18, 30], [32, 31]], 2.2, brown);
const roastPan = (skin, top) => chunk(skin, brown, top) + line('M11 25q9-4 14 3', blush, 2.9);

export const cuts = [
  ['meat', 'fleisch|meat|frischfleisch|suppenfleisch', hamLeg(), -7],
  [
    'steak',
    'steak|steak|steaks|rindersteak|rindersteaks|beef steaks|beef steak',
    meat(wood, brown) + sear,
    8,
  ],
  ['beef', 'rind|beef|rindfleisch|steakfleisch', meat(), -9],
  ['pork', 'schwein|pork|schweinefleisch|schweinebraten', hamLeg(wood, blush), 10],
  ['lamb', 'lamm|lamb|lammfleisch|lammkeule', hamLeg(brown, red) + at(29, 14, .62, rosemary, 50), -4],
  ['veal', 'kalb|veal|kalbfleisch|kalbsbraten', meat(blush, coral) + at(33, 14, .5, herb()), -3],
  [
    'venison',
    'wild|venison|wildfleisch|reh|hirsch|hirschfleisch',
    loin(cocoa, berry) + at(24, 16, .68, rosemary, 37),
    -16,
  ],
  ['chops', 'kotelett|pork chops|koteletts|kotelette|schweinekotelett|pork chop|chops', chop(), -11],
  [
    'lamb-chops',
    'lammkoteletts|lamb chops|lammkotelett|lamb chop',
    at(17, 20, .75, chop(red), 18) + at(29, 26, .76, chop(red), 6),
  ],
  ['lard', 'schmalz|lard|schweineschmalz|gänseschmalz', tub(paper, coral, hamLeg()), 7],
  [
    'shank',
    'beinscheibe|beef shank|beinscheiben|ossobuco|osso buco',
    medallion(rust, red) + oval(23, 18, 8, 7, paper, 2) + dot(23, 18, 3.6, blush, 1.7),
    -14,
  ],
  ['roast', 'braten|roast|schmorbraten|sonntagsbraten|rinderbraten', roast(brown, tan), -16],
  [
    'roast-beef',
    'roastbeef|roast beef|rostbraten',
    roast(cocoa, coral) + at(32, 32, .49, rosemary, 60),
    -5,
  ],
  [
    'gammon',
    'kassler|gammon|kasseler|kasslerbraten|kasseler braten',
    roast(wood, blush) + dots([[12, 26], [17, 31]], 1.5, coral),
    -4,
  ],
  [
    'pork-knuckle',
    'haxe|pork knuckle|schweinshaxe|schweinshaxen|haxen|stelze',
    path('M15 19V9q-7-7 6-4 12-4 6 5v8Z', cream) +
    path('M11 16C-6 42 26 46 39 38q6-19-9-24Z', wood) +
    line('M13 21l12 15M21 19l11 15m-4-14L15 34m20-8-8 9', brown, 3.4),
    -12,
  ],
  [
    'ham-hock',
    'eisbein|ham hock|schweinshaxe gepökelt',
    path('M9 21q-3-9 5-8 11 2 19-8 15 7 3 17 10 20-10 20Q9 42 9 21Z', blush) +
    oval(18, 27, 12, 13, coral) + dot(18, 27, 6.1, paper, 2) + dot(18, 27, 2.6, tan),
    -6,
  ],
  ['pork-belly', 'bauch|pork belly|schweinebauch|bauchfleisch|bauchspeck', block(coral, paper), -12],
  [
    'belly-roll',
    'pancetta|pancetta|italienischer bauchspeck',
    loin(brown, coral) + line('M13 32q-6-3-2-10t7 2q2 5-3 5', paper, 3.3),
    -16,
  ],
  [
    'speck',
    'speck|speck|schinkenspeck|räucherspeck|speck am stück',
    block(red, cream) + line('M7 20h22', brown, 3.5),
    7,
  ],
  [
    'bacon',
    'bacon|bacon|frühstücksspeck|frühstücks speck|bacon strips|streaky bacon',
    [0, 1].map((n) =>
      turn(
        n ? 9 : -9,
        group(
          'translate(' + (n ? 9 : -9) + ' 0)',
          path('M18 5q-6 9 0 19t0 19h12q7-10 0-19t0-19Z', coral) +
            line('M24 9q-4 6 1 15t0 15', cream, 3.3),
        ),
      )
    ).join(''),
  ],
  [
    'filet',
    'filet|fillet|rinderfilet|filetsteak|filet mignon|beef tenderloin',
    medallion(rust, coral) + line('M13 18q5-6 13-4', blush, 3.4) + at(31, 26, .45, herb()),
    -6,
  ],
  [
    'tenderloin',
    'lende|pork tenderloin|schweinefilet|schweinelende|filets|lungenbraten',
    loin(blush, coral),
    -17,
  ],
  [
    'neck',
    'nacken|pork neck|nackensteak|schweinenacken|nackensteaks',
    slices(coral, paper) + line('M19 11l5 8m9 6 3 7', blush, 4),
    -9,
  ],
  [
    'shoulder',
    'schäufele|pork shoulder|schweineschulter|schäuferla',
    roastPan(tan, wood) + line('M14 14l5-3m3 4 5-4m4 4 4-3', brown, 2.3),
    -13,
  ],
  [
    'liver',
    'leber|liver|rinderleber|kalbsleber',
    path('M5 22C4 7 28 11 35 9c16 9 5 21-7 18Q21 39 10 38Z', berry) +
    line('M24 14q-4 11 4 13M11 21q1-3 7-4', blush, 3),
    -7,
  ],
  [
    'schnitzel',
    'schnitzel|schnitzel|wiener schnitzel|schweineschnitzel|kalbsschnitzel|breaded cutlet',
    path('M13 12Q18 4 32 12q9 0 10 14 0 15-19 14C7 45 0 22 13 12Z', gold) + crumb +
    at(33, 15, .53, citrus(straw, gold)),
    -8,
  ],
  [
    'meatballs',
    'bällchen|meatballs|hackbällchen|fleischbällchen|meatball|köttbullar|klopse|klops|fleischklopse',
    at(14, 29, .58, meatball) + at(33, 29, .58, meatball) + at(23, 15, .6, meatball),
  ],
  [
    'rissole',
    'frikadelle|rissole|bulette|buletten|frikadellen|fleischpflanzerl|fleischküchle',
    medallion(brown, wood) + crumb + at(30, 15, .54, herb()),
    -10,
  ],
  [
    'strips',
    'geschnetzeltes|meat strips|putengeschnetzeltes|hähnchengeschnetzeltes|stir fry strips',
    tray(straw, strips(coral)),
    7,
  ],
  [
    'goulash',
    'gulasch|goulash|gullasch|rindergulasch|stewing beef|beef chunks',
    tray(
      red,
      at(15, 17, .64, chunk(red, berry, coral)) + at(35, 21, .58, chunk(red, berry, coral)) +
        at(21, 33, .65, chunk(coral, red, blush)),
    ),
    -9,
  ],
  [
    'mince',
    'hackfleisch|minced meat|gehacktes|hack|hackfleisch gemischt|gemischtes hack|mixed mince|ground meat',
    tray(leaf, mince(coral)),
    -11,
  ],
  [
    'beef-mince',
    'rinderhack|ground beef|rinderhackfleisch|hackfleisch rind|minced beef|beef mince|beef mince meat',
    tray(navy, mince(red)) + box(25, 6, 12, 10, 2, paper) + line('M28 11h6', red, 2.2),
    7,
  ],
  [
    'mett',
    'mett|minced pork|schweinehack|schweinemett|schweinehackfleisch|hackepeter|ground pork',
    medallion(coral, blush) + dots([[12, 20], [21, 15], [25, 23], [32, 18]], 2, coral) +
    line('M15 32l3 2m4-2 4 2m4-3 4 1', blush, 3),
    9,
  ],
  [
    'tartare',
    'tatar|steak tartare|rindertatar|tartar',
    medallion(berry, red) + dots([[13, 21], [32, 22], [25, 28], [23, 33]], 1.85, cream) +
    dot(24, 15, 7, gold, 2.3),
    -6,
  ],
  ['ribs', 'rippchen|ribs|schweinerippchen|rippen|bbq ribs', at(24, 23, .95, rib(brown, wood), -10)],
  [
    'spare-ribs',
    'spareribs|spare ribs|spare ribs mariniert|spare-ribs|bbq spareribs',
    tray(rust, rib(rust, tan)),
    -8,
  ],
  [
    'roulade',
    'roulade|beef roulade|rouladen|rinderrouladen|rindsrouladen',
    roast(brown, wood) + line('M14 32q-6-2-2-7t6 1', brown, 3.1) + line('M31 13l-2-7', ink, 3),
    -10,
  ],
  [
    'meatloaf',
    'hackbraten|meatloaf|hackfleischbraten|meat loaf',
    roastPan(wood, brown) + dots([[13, 31], [17, 24], [23, 30]], 1.7, brown),
    -6,
  ],
];
