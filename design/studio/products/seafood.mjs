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
  leaf,
  lime,
  line,
  mint,
  navy,
  olive,
  orange,
  oval,
  paper,
  path,
  red,
  rust,
  sky,
  slate,
  snow,
  steel,
  straw,
  tan,
  teal,
  turn,
  wood,
} from './ink.mjs';

import { plate, tray } from './vessels.mjs';
import { fish } from './deli.mjs';
import { citrus } from './fruit.mjs';

export const fillet = (colour = coral, edge = slate) =>
  path('M7 17Q12 8 25 10l18 13v9Q39 41 5 35Z', edge) +
  path('M7 17Q12 8 25 10l18 13Q41 35 5 30Z', colour) +
  line('M15 15q5 4-2 12m10-12q5 7-1 13m9-8q3 2 0 7', cream, 2.6);
const fin = path('M15 19 24 7l5 8M18 29l8 9 2-7', sky);
const trout = fin + fish(mint) + dots([[23, 21], [26, 27], [30, 22]], 1.65, rust);
export const prawn = (skin = orange) =>
  path('M20 5C42 5 55 38 29 40L14 44l4-7-8-6 15 2Q40 25 20 24 8 23 5 12Z', skin) +
  path('M16 7Q22 12 20 24M29 9l-3 15m12-8-8 9m12 2-12 1m8 10-10-6', null, 2) + dot(13, 15, 2.4);
const tentacle = line('M10 24Q7 32 12 39m6-12-1 9q0 8 7 6m5-15 2 11q2 5 7 0m-1-12 4 5', ink, 5.3);
const flesh = path('M9 29Q3 11 22 5q20-2 17 20-5 8-30 4Z', coral);
const shell = path('M18 36C-5 22 5 14 10 14q-1-6 8-5 5-9 13-1 7 0 8 7 13 3-9 21Z', blush) +
  path('M17 34h14l4 7H13Z', coral) + line('M14 18l7 12m3-17v17m10-13-7 13', berry, 2.6);

export const seafood = [
  [
    'fish',
    'fisch|fish|fische|fischfilet|frischer fisch|fish fillet',
    at(23, 24, .98, fin + fish(), -19),
  ],
  [
    'salmon',
    'lachs|salmon|wildlachs|fresh salmon|wild salmon',
    path('M21 7C7 8-1 31 12 40L22 33Q11 20 24 18q13 2 2 15l10 7C49 32 43 2 21 7Z', slate) +
    path('M20 6C7 9 0 31 11 37l11-6Q12 19 24 16q12 4 2 15l11 6C47 27 39 2 20 6Z', coral) +
    line('M12 16l6 3M8 26l7-1m15-6 6-4m-3 10 7 2', cream, 3.3),
    -13,
  ],
  [
    'salmon-fillet',
    'lachsfilet|salmon fillet|lachsfilets|salmon filet|salmon fillets|lachssteak',
    fillet(),
    -14,
  ],
  [
    'smoked-salmon',
    'räucherlachs|smoked salmon|lachs geräuchert|lox|graved lachs|gravlax',
    tray(
      navy,
      [0, 1, 2].map((n) =>
        turn(
          -26,
          box(6, 5 + n * 12, 36, 14, 7, coral, 3.3) + line('M13 ' + (12 + n * 12) + 'l8 1', blush, 3),
        )
      ).join(''),
    ) +
    at(33, 14, .53, citrus(straw, gold)),
    -7,
  ],
  [
    'cod',
    'kabeljau|cod|dorsch|cod fillet|kabeljaufilet',
    fillet(paper, steel) + line('M11 34l22 1', sky, 2),
    -9,
  ],
  [
    'pollock',
    'seelachs|pollock|coley|alaska seelachs|seelachsfilet',
    tray(
      blue,
      turn(
        -19,
        box(7, 6, 36, 16, 6, paper) + box(4, 23, 36, 16, 6, snow) +
          line('M12 14h16m-9 17h15', steel, 3.3),
      ),
    ),
    -12,
  ],
  [
    'haddock',
    'schellfisch|haddock',
    at(23, 26, .94, fin + fish(grey) + line('M20 20l14 3', slate, 3) + dot(25, 27, 2.5), -20),
  ],
  ['trout', 'forelle|trout|forellen|regenbogenforelle|rainbow trout', trout, 12],
  [
    'zander',
    'zander|pike perch|zanderfilet|pikeperch',
    at(
      23,
      25,
      .94,
      path('M14 20 18 10l3 4 5-6 4 9Z', olive) + fish(lime) + line('M24 17v7m5-7v6', green, 2.4),
      -16,
    ),
  ],
  [
    'bream',
    'dorade|sea bream|goldbrasse|doraden|bream',
    path('M5 24Q17 1 32 18l10-9v28l-9-7Q13 49 5 24Z', steel) +
    path('M14 14q10 8 2 20l5 1q8-11-1-23Z', straw, 2) + dot(12, 23, 2),
    -9,
  ],
  [
    'plaice',
    'scholle|plaice|schollenfilet|flounder',
    path('M5 19q13-20 27-2l10-2-3 21-9-7Q9 39 5 19Z', wood) +
    dots([[14, 17], [12, 23]], 1.9) + dots([[23, 15], [20, 25], [27, 21]], 2.3, rust),
    24,
  ],
  [
    'pangasius',
    'pangasius|swai|pangasiusfilet|basa fillet',
    path('M9 17C12 3 43 8 41 21 40 35 9 48 6 36L12 24Z', blush) +
    line('M13 34q12-6 21-17', paper, 3.3) + line('M17 17q8-6 14-3', coral, 3),
    -4,
  ],
  [
    'mackerel',
    'makrele|mackerel|makrelen',
    at(
      23,
      27,
      .91,
      fish(teal) + line('M19 18l4 6m1-7 4 5m1-4 3 4', mint, 2.5) + line('M20 30l11-4', cream, 2.4),
      -27,
    ),
  ],
  [
    'herring',
    'hering|herring|heringe',
    at(19, 18, .76, fish(sky), -13) + at(28, 30, .75, fish(steel), -20),
  ],
  [
    'soused-herring',
    'matjes|soused herring|matjesfilet',
    plate(blue, fillet(blush, slate)) + at(28, 16, .47, citrus(gold, gold)),
    -15,
  ],
  [
    'rollmops',
    'rollmops|pickled herring rolls|rollmöpse',
    path('M9 11h20q14 1 14 14 0 12-14 12H9Z', steel) + oval(13, 24, 8, 13, paper) +
    oval(13, 24, 4, 8, leaf, 2.3) + line('M26 6v32', ink, 4) + line('M26 6v32', tan, 1.9),
    -21,
  ],
  [
    'prawn',
    'garnele|prawn|garnelen|prawns|riesengarnelen|king prawns|crevetten|black tiger garnelen',
    prawn(),
    -6,
  ],
  [
    'shrimp',
    'shrimps|shrimp|krabbenfleisch|nordseekrabben',
    at(18, 18, .68, prawn(coral), -22) + at(32, 29, .65, prawn(orange), 33),
  ],
  [
    'scampi',
    'scampi|langoustine|kaisergranat',
    at(26, 24, .9, prawn(red), 16) + line('M10 15Q4 14 5 8m8 6q1-9 10-9') +
    dots([[12, 25], [17, 28]], 1.8, red),
  ],
  [
    'crab',
    'krabbe|crab|krabben|krebs|taschenkrebs',
    line('M13 24q-7 0-5-8m3 13-6 3m9 2-5 5m24-15q9 0 6-9m-3 13 7 4m-11 1 7 6', ink, 3.2) +
    path('M12 21C3 23 1 11 9 7l1 7 5-5q6 8-3 12Zm24 0q-10-5-2-13l3 6 3-6q9 8-4 13Z', orange) +
    oval(24, 28, 14, 10, red) + dots([[19, 24], [29, 24]], 3.5, paper, 2) +
    dots([[19, 24], [29, 24]], 1.4),
    -6,
  ],
  [
    'mussels',
    'muschel|mussels|muscheln|miesmuscheln|mussel|clams',
    path('M18 42C-16 7 26-9 27 19L24 40Z', slate) + path('M18 42C11 9 43 1 43 20q0 17-25 22Z', navy) +
    oval(30, 26, 8, 9, orange) + line('M11 24q-3-7 2-11', steel, 2.6),
    4,
  ],
  ['scallop', 'jakobsmuscheln|scallops|jakobsmuschel|scallop', shell, 9],
  [
    'calamari',
    'calamari|squid rings|tintenfischringe|kalamari',
    [[16, 31], [32, 30], [22, 16]].map(([x, y]) => dot(x, y, 11, gold, 2.5) + dot(x, y, 5, cream, 2.3))
      .join(''),
    9,
  ],
  [
    'squid',
    'tintenfisch|squid|kalmar|kalmare',
    tentacle +
    path('M9 26 6 15 22 4l18 10-2 12-7 4H15Z', blush) + line('M17 28 15 17l7-7m8 17 3-10', coral, 3.6),
    10,
  ],
  [
    'octopus',
    'oktopus|octopus|krake|pulpo|polpo',
    tentacle + flesh + dots([[17, 21], [29, 21]], 2.2) + line('M14 14l6-3', blush, 3.4),
    -7,
  ],
  [
    'fish-cakes',
    'fischfrikadellen|fish cakes|fischfrikadelle|fish cake|fischküchlein',
    plate(
      blue,
      oval(15, 22, 12, 16, wood, 3) + oval(32, 22, 12, 16, gold, 3) +
        dots([[13, 15], [12, 27], [27, 17], [35, 24]], 2.2, brown),
    ) +
    at(34, 12, .46, citrus(straw, gold)),
    6,
  ],
];
