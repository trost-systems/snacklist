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
  grey,
  ink,
  leaf,
  lime,
  line,
  mint,
  mirror,
  navy,
  oval,
  paper,
  path,
  pink,
  red,
  sky,
  snow,
  steel,
  tan,
  teal,
  wood,
} from './ink.mjs';

import { flake, grain, heart } from './vessels.mjs';

const wrap = (sheet, tube, edge) =>
  path('M7 9h30l-5 16 6 13-29 1 4-13Z', sheet) +
  path('M7 9h31v12H7Q0 14 7 9Z', tube) + oval(38, 15, 5, 6, edge) + dot(38, 15, 2, cocoa);
const zip = (rim, stamp) =>
  path('M9 10h30l-2 17 2 15H9l2-15Z', snow) +
  box(7, 6, 34, 8, 2, rim) + line('M16 20h15', sky, 3) + at(24, 30, .49, stamp);
const bag = (shade, side) =>
  path('M6 17 36 14l6 4v24H6Z', shade) + path('M34 16l8 2v24h-8Z', side) +
  line('M14 20V12a6 6 0 0 1 12 0v7', ink, 3.3);
const bin = (shade, tie) =>
  path('M19 11 14 5h20l-5 6q18 17 11 29-8 6-16 0-13 6-17-2-4-10 12-27Z', shade) +
  box(16, 10, 16, 5, 2, tie) + line('M17 23q-4 5-4 10', paper, 3);
const roll = (shade, paperSide) =>
  path('M9 10v28q0 11 29 3V10Z', shade) + oval(23.5, 10, 14.5, 6, shade) + oval(24, 10, 5, 2.4, tan, 2) +
  path('M21 16q13 1 17-6-2 17 4 25-7 6-19 4Z', paperSide);
const drinkStraw = (shade, stripe) =>
  path('M19 43V15h-9V8h16v35Z', shade) +
  line('M20.5 24l4-3m-4 11 4-3m-4 11 4-3', stripe, 2.7);
export const storage = [
  [
    'foil',
    'alufolie|aluminium foil|aluminiumfolie|tinfoil|kitchen foil',
    at(25, 24, .98, wrap(steel, grey, paper)) + line('M18 30l7-6m0 9 5-4', snow, 3.4),
    -12,
  ],
  [
    'film',
    'frischhaltefolie|cling film|folie|cling wrap|plastic wrap|klarsichtfolie|frischhaltefolien',
    wrap(snow, sky, teal) + path('M37 38 25 39l7-13Z', mint) + line('M14 14h13', paper, 3),
    13,
  ],
  [
    'parchment',
    'backpapier|baking paper|backpapierrollen|backpapierrolle|parchment|baking parchment',
    wrap(tan, cream, wood) + dots([[19, 29], [26, 33], [27, 26]], 1.54, brown),
    -9,
  ],
  [
    'roasting-bag',
    'bratschlauch|roasting bag|ofenschlauch|bratbeutel|ofenbeutel|oven bag',
    path('M11 18 5 10 5 35l7-5Q28 43 37 31l5 4V12l-6 6Q24 6 11 18Z', snow) +
    path('M13 29q4-13 17-9l5 10Z', wood) + line('M12 16v15m24-15v15', red, 2.8),
    -13,
  ],
  [
    'freezer-bag',
    'gefrierbeutel|freezer bags|tiefkühlbeutel|gefrierbeutel mit zip|gefrierbeutel mit verschluss|ziplock bags|ziploc bags',
    zip(blue, flake(navy)),
    -10,
  ],
  [
    'sandwich-bag',
    'brotbeutel|sandwich bags|pausenbrotbeutel|frühstücksbeutel|sandwich bag|sandwichbeutel|snack bags',
    zip(leaf, path('M4 35 27 9l17 26Z', gold, 4) + path('M4 35 27 9l1 26Z', cream, 4)),
    10,
  ],
  [
    'food-container',
    'frischhaltedose|food container|frischhaltedosen|vorratsdose|plastikdose|tupperdose|tupperware|lunchbox|brotdose|brotzeitdose|lunch box|food storage',
    path('M6 17h36l-4 20H10Z', sky) + path('M5 11h38v10H5Z', teal) +
    box(16, 17, 16, 7, 2, mint) + line('M14 27l1 6', snow, 3.1),
    -10,
  ],
  [
    'glass-jar',
    'schraubglas|mason jar|schraubgläser|einmachglas|einmachgläser|weckglas|weckgläser|marmeladengläser|canning jars|glass jar|glass jars',
    path('M13 11h22v5l4 4v18q0 5-6 5H15q-6 0-6-5V20l4-4Z', snow) +
    box(11, 5, 26, 9, 2, coral) + line('M17 8v3m7-3v3m7-3v3') + line('M15 23v10', sky, 3.2),
    11,
  ],
  [
    'screw-cap',
    'schraubverschluss|screw cap|schraubverschlüsse|glasdeckel|bottle caps|flaschenverschluss',
    path('M6 19h36v11c0 12-36 12-36 0Z', red) + oval(24, 17, 18, 8, coral) +
    line('M11 28v5m7-3v6m8-6v6m8-8v6'),
    -17,
  ],
  [
    'cool-pack',
    'kühlakku|ice pack|kühlakkus|kühlpack|kühlpacks|kühlkissen|cold pack|cool pack|freezer pack|kühlelement',
    box(18, 4, 12, 8, 2, navy) + box(8, 10, 32, 33, 6, blue) +
    box(13, 15, 22, 23, 5, sky) + at(24, 26, .42, flake(navy)),
    14,
  ],
  [
    'water-filter',
    'wasserfilter|water filter|wasserfilterkartusche|filterkartusche|brita filter|brita|filterkartuschen|water filters',
    path('M7 18h34l-4 18q-2 6-6 6H17q-4 0-6-6Z', snow) +
    path('M6 18v-6h10V6h16v6h10v6Z', sky) + line('M16 24l1 10m7-10v12m8-12-1 10', steel, 3.4),
    -13,
  ],
  [
    'paper-roll',
    'küchenrolle|kitchen roll|küchenrollen|küchenpapier|zewa|haushaltsrolle|küchenkrepp|kitchen paper|paper towel roll|küchenpapierrolle|küchenrollenpapier|paper towel',
    roll(paper, cream) + line('M29 19v3m0 4v3m0 4v3', wood, 2),
    -9,
  ],
  [
    'paper-core',
    'rolle|cardboard tube|papprolle|pappröhre|rollen|rollenpappe|cardboard roll',
    path('M15 8h18v31q-9 10-18 0Z', tan) + oval(24, 9, 9, 5, cocoa) + line('M15 27l18-9', wood, 2.5),
    39,
  ],
  [
    'napkins',
    'servietten|napkins|serviette|papierservietten|paper napkins|napkin|stoffservietten',
    box(7, 10, 31, 31, 2, sky) + path('M11 7h30v30H11Z', paper) +
    path('m11 7 30 30H11Z', pink) + line('M16 22v10h11', paper, 2.6),
    -10,
  ],
  [
    'paper-plates',
    'pappteller|paper plates|partyteller|einwegteller|paper plate',
    oval(24, 29, 19, 11, grey) + oval(24, 25, 19, 11, cream) + oval(24, 20, 19, 11, paper) +
    oval(24, 20, 13, 6, blush, 2),
    -17,
  ],
  [
    'paper-cups',
    'pappbecher|paper cups|einwegbecher|partybecher|paper cup',
    path('M10 15h28l-5 28H15Z', coral) + box(9, 5, 30, 7, 2, paper) + box(9, 11, 30, 6, 2, pink) +
    box(9, 17, 30, 6, 2, paper) + line('M18 28l1 9', paper, 3.2),
    14,
  ],
  [
    'straws',
    'strohhalm|straws|trinkhalm|strohhalme|trinkhalme|straw|drinking straws|paper straws',
    at(18, 23, .9, drinkStraw(sky, navy), -9) + at(30, 23, .9, mirror(drinkStraw(blush, berry)), 10),
  ],
  [
    'toothpicks',
    'zahnstocher|toothpicks|holzzahnstocher|toothpick',
    path('M13 24V10l2-5 3 6v14m4-1V9l3-5 2 6v14m4 0 2-12 4-4 2 5-2 11', tan) +
    path('M10 21h29l-4 22H14Z', leaf) + line('M17 26l1 7', lime, 3),
    -9,
  ],
  [
    'wooden-skewers',
    'holzspieß|wooden skewers|holzspieße|schaschlikspieße|spieße|grillspieße|bbq skewers|bamboo skewers',
    path('M15 43V11l2-6 3 6v32Zm13 0V10l2-6 3 6v33Z', tan) + line('M12 31h24', red, 3),
    36,
  ],
  [
    'shopping-bag',
    'tüte|shopping bag|tüten|tragetasche|einkaufstüte|tragetaschen|einkaufstasche|papiertüte|papiertüten|shopping bags|paper bags|paper bag|beutel|einkaufsbeutel|einkaufstaschen',
    bag(tan, wood) + at(20, 30, .45, grain(leaf)),
    -7,
  ],
  [
    'tote',
    'stoffbeutel|tote bag|stofftasche|jutebeutel|jute bag|reusable bag|reusable bags',
    line('M15 21V10q9-12 18 0v11', ink, 4) +
    path('M9 17h30l3 22q-5 6-18 4Q6 45 6 38Z', cream) + at(24, 30, .5, heart(coral)),
    9,
  ],
  [
    'trash-bags',
    'müllbeutel|bin bags|mülltüte|müllsack|müllsäcke|mülltüten|abfallsäcke|müllbeutel 35 l|müllbeutel 60 l|garbage bag|trash bag|refuse sacks|rubbish bags|waste bags|trash liners|mülleimerbeutel',
    bin(steel, red),
    10,
  ],
  [
    'sack',
    'sack|sack|säcke|jutesack|sacks|burlap sack',
    bin(tan, brown) + line('M24 28h10m-8-3v6m6-6v6', cocoa, 2),
    -13,
  ],
  [
    'tablecloth',
    'tischdecke|tablecloth|tischtuch|tischdecken|table cloth|tischdeko|table linen',
    path('M13 10h22l8 11v17l-8-3-7 5-6-5-7 5-10-4V21Z', blush) +
    path('M13 10h22l8 11H5Z', paper) + line('M15 24v11m12-11 1 11m6-11 1 6M10 29h29', coral, 3.2),
    -6,
  ],
  [
    'tea-towel',
    'geschirrtücher|tea towels|teehandtuch|geschirrtuch|küchentuch|küchentücher|handtücher küche|dish towels|dish towel|tea towel|kitchen towel',
    path('M11 10q5-10 10-2h17v30H10Z', blue) +
    path('M9 12q0-9 8-7 6 2 5 14l12 24H8Z', snow) +
    line('M14 11v25m-3-8h12m-12 7h15', teal, 3),
    -8,
  ],
];
