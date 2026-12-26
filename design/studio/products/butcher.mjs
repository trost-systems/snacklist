import {
  at,
  berry,
  blush,
  box,
  brown,
  cocoa,
  coral,
  cream,
  dots,
  gold,
  green,
  ink,
  lavender,
  lime,
  line,
  mint,
  olive,
  orange,
  oval,
  paper,
  path,
  pink,
  red,
  rust,
  sky,
  slate,
  steel,
  straw,
  tan,
  turn,
  wood,
} from './ink.mjs';

import { bowl, packet, plate, tray, tub } from './vessels.mjs';
import { chunk } from './cheeses.mjs';
import { herb, rosemary } from './herbs.mjs';
import { citrus } from './fruit.mjs';
import { hamLeg, meat, meatball, medallion, mince, slices } from './cuts.mjs';
import { drumstick, fish, salad } from './deli.mjs';
import { link, salami, sausage } from './sausages.mjs';
import { fillet, prawn } from './seafood.mjs';
import { onion } from './vegetables.mjs';
const chops = (side, cut, etching) =>
  at(16, 18, .64, medallion(side, cut) + etching, -17) +
  at(29, 30, .76, medallion(side, cut) + etching, 12);
const steaks = (surface, side) =>
  medallion(side, surface) + line('M16 12q-6 7-1 13M24 10q-6 9-2 17m11-15q-6 5-2 12', cream, 2.4);
const marbling = line('M9 15q12 10 29-1', blush, 3);
const poultry = at(34, 30, .48, drumstick, 9);
const sausagePair = (skin, top) => at(21, 19, .83, link(skin) + top) + at(28, 30, .83, link(skin) + top);
const grill = line('M14 16l7 8m1-12 6 8m2-11 5 7', cocoa, 3.8);
const speckle = dots([[16, 22], [22, 14], [25, 20], [31, 11], [36, 17]], 2, straw);
const coralCube = chunk(coral, rust, blush) + line('M8 26h21l10-7', paper, 3.7);
const cray = path('M17 16q-3-7-11-8l3 9-5 1q-2 11 13 9Z', coral) +
  path('M30 13q1-8 9-9l-3 10 7-3q3 13-13 13Z', coral) +
  path('M21 33 12 41q15 6 23-1l-9-8Z', red) + oval(24, 22, 10, 14, orange) +
  dots([[21, 16], [27, 16]], 1.8) + line('M16 23q8 6 16 0M18 29q6 4 12 0', ink, 2.1);
const capers = dots([[18, 16], [22, 26], [31, 23], [27, 10]], 2.6, olive, 1.3);
const shell = path('M12 9C-1 20 9 42 21 41q20 3 21-18C38 11 22 0 12 9Z', steel) +
  path('M14 16q5-11 16-1 14 14-4 19-17 1-12-18Z', paper, 1.8) + oval(23, 24, 7, 9, tan, 2.2);
const liver = path('M6 20q10-19 33-6 7 11-2 21-8 7-13-3Q6 41 6 20Z', cocoa) +
  line('M27 15q5 7-3 17') + line('M13 21l6-5', rust, 3);
export const butcher = [
  [
    'neck-steak',
    'Holzfällersteak|Pork neck steak|holzfäller steak|holzfällersteaks|schweinenackensteak|schweinesteak|schweinesteaks|pork steak|bone in pork steak',
    meat(coral, rust) + line('M12 27q1-6 8-7t8-11m-2 14 7 4', cream, 2.8) +
    dots([[22, 9], [26, 15], [33, 20]], 1.6, cocoa),
    -9,
  ],
  [
    'pork-medallion',
    'Schweinemedaillons|Pork medallions|schweinemedaillon|schweinefiletmedaillons|filetmedaillons schwein|pork medallion',
    chops(red, coral, marbling),
  ],
  [
    'turkey-medallion',
    'Putenmedaillons|Turkey medallions|putenmedaillon|puten medaillons|turkey medallion',
    chops(wood, blush, line('M14 13l11 8m-2-10 10 7', tan, 3.3)) + at(12, 30, .41, herb()),
    4,
  ],
  [
    'beef-medallion',
    'Rindermedaillons|Beef medallions|rindermedaillon|rinderfiletmedaillons|filetmedaillons rind|beef medallion',
    chops(cocoa, red, line('M11 18q13-9 24 1', coral, 3.2)) + at(33, 14, .47, rosemary),
    -5,
  ],
  [
    'medallion',
    'Medaillon|Meat medallion|medaillons|fleischmedaillons|filetmedaillons',
    medallion(brown, wood) + line('M10 15l13 13M18 9l15 16M28 10l10 9', cocoa, 2.4),
    -9,
  ],
  [
    'mince-turkey',
    'Putenhack|Turkey mince|putenhackfleisch|putenhackfleisch frisch|faschiertes von der pute|ground turkey|minced turkey|turkey ground',
    tray(straw, mince(blush)) + poultry,
    8,
  ],
  [
    'mince-lamb',
    'Lammhack|Lamb mince|lammhackfleisch|hackfleisch lamm|ground lamb|minced lamb',
    tray(mint, mince(rust)) + at(35, 24, .46, rosemary),
    -8,
  ],
  [
    'mince-chicken',
    'Hähnchenhack|Chicken mince|hähnchenhackfleisch|geflügelhack|geflügelhackfleisch|hühnerhackfleisch|minced chicken|ground chicken',
    tray(sky, mince(tan)) + at(13, 17, .45, drumstick, -21),
    8,
  ],
  [
    'turkey-slices',
    'Putenbrust-Aufschnitt|Turkey slices|putenbrustaufschnitt|putenaufschnitt|putenbrust in scheiben|putenbrust geschnitten|pute aufschnitt|deli turkey|sliced turkey|turkey breast slices|turkey cold cuts',
    tray(mint, slices(blush, wood)) + poultry,
    -9,
  ],
  [
    'turkey-ham',
    'Putenschinken|Turkey ham|putenschinken aufschnitt|geflügelschinken|sliced turkey ham',
    at(23, 24, .9, hamLeg(tan, pink), -8) + at(31, 30, .59, medallion(tan, blush), -10),
  ],
  [
    'loin-ham',
    'Lachsschinken|Cured pork loin|lachsschinken aufschnitt|lachsschinken geräuchert|lachs schinken|smoked pork loin',
    slices(berry, blush) + line('M16 19q-4 7 2 14M26 16q-4 7 1 11', paper, 2.6),
    9,
  ],
  [
    'onion-mett',
    'Zwiebelmettwurst|Onion pork spread|zwiebelmett|zwiebel mettwurst|zwiebel mett',
    at(23, 22, .95, salami(rust, coral), -5) + at(34, 31, .54, onion(lavender), 17),
  ],
  [
    'smoked-mett',
    'Mettwurst|Mettwurst|mettwürste|mettenden|mettenden geräuchert|geräucherte mettwurst|mettwürstchen',
    link(rust) + line('M9 29q4-7 11-9', coral, 3.8) +
    at(31, 30, .59, medallion(brown, red) + speckle, 26),
    -10,
  ],
  [
    'jerky',
    'Trockenfleisch|Beef jerky|getrocknetes rindfleisch|rindertrockenfleisch|jerky|beefjerky|biltong',
    packet(rust, cocoa, turn(24, box(12, 6, 9, 36, 3, brown, 3.6) + box(26, 9, 9, 33, 3, rust, 3.6))),
    -9,
  ],
  [
    'bacon-bits',
    'Speckwürfel|Bacon bits|schinkenwürfel|speck gewürfelt|speckwürfel geräuchert|schinkenspeck gewürfelt|baconwürfel|bauchspeck gewürfelt|diced bacon|bacon cubes|lardons',
    tray(
      blush,
      at(15, 18, .6, coralCube) + at(32, 18, .58, coralCube, 12) + at(22, 33, .66, coralCube, -8),
    ),
    7,
  ],
  [
    'liver-chicken',
    'Hühnerleber|Chicken liver|geflügelleber|hähnchenleber|hühnerlebern|chicken livers',
    tray(straw, liver) + poultry,
    -11,
  ],
  [
    'liver-pate',
    'Leberpastete|Liver pâté|leberpaté|leberpate|leberpatete|liver pate|pâté|pate|chicken liver pate',
    tub(blush, rust, liver),
    6,
  ],
  [
    'venison-salami',
    'Hirschsalami|Venison salami|wildsalami|hirsch salami|wild salami|deer salami',
    salami(cocoa, berry) + line('M8 28l9-10m1 18 10-10', wood, 3) +
    dots([[32, 23], [36, 31], [29, 34]], 2.5, paper),
    11,
  ],
  [
    'beer-sausage',
    'Bierknacker|Beer sausages|bierknackwurst|bierknacker geräuchert|beer sausage',
    sausagePair(rust, speckle),
    -8,
  ],
  [
    'knacker',
    'Knackwurst|Knackwurst|knackwürste|knacker|knackwurst geräuchert|knockwurst|garlic sausage',
    at(21, 17, .83, sausage(red), 9) + at(28, 31, .81, sausage(rust), -5),
  ],
  [
    'thuringian-brat',
    'Thüringer Rostbratwurst|Thuringian bratwurst|thüringer|thüringer bratwurst|thüringer rostbratwürste|rostbratwurst|rostbratwürste',
    sausagePair(tan, grill),
    7,
  ],
  [
    'pinkel',
    'Pinkel|Grain sausage|pinkelwurst|pinkel würstchen|bremer pinkel|grützwurst',
    sausage(wood) + dots([[14, 23], [20, 27], [21, 20], [27, 25], [33, 21]], 2.1, brown),
    -21,
  ],
  [
    'kale-sausage',
    'Pinkel mit Grünkohl|Kale with sausage|grünkohl mit pinkel|grünkohl und pinkel|kale and sausage',
    plate(straw, at(18, 23, .85, herb(green)) + at(28, 24, .88, link(wood), 17)),
    7,
  ],
  [
    'capers-meatballs',
    'Königsberger Klopse|Meatballs in caper sauce|königsberger klops|königsberger|konigsberger klopse|königsberg meatballs',
    bowl(sky, cream) + at(16, 18, .45, meatball) + at(31, 19, .47, meatball) + capers,
    4,
  ],
  [
    'tuna-steak',
    'Thunfischsteak|Tuna steak|thunfischsteaks|thunfisch steak|thunfischfilet|frischer thunfisch|tuna steaks|tuna fillet|fresh tuna',
    path('M5 18Q23 3 42 14l-2 18q-12 10-32 4Z', berry) +
    path('M5 18Q23 0 42 14l-2 11Q21 36 6 28Z', coral) +
    line('M13 16q10 3 9 10m0-14q9 3 9 11', blush, 3.2),
    -9,
  ],
  [
    'salmon-medallion',
    'Lachsmedaillons|Salmon medallions|lachsmedaillon|lachs medaillons|salmon medallion',
    at(17, 17, .65, steaks(slate, orange), -7) + at(30, 31, .68, steaks(slate, orange), 6),
  ],
  [
    'smoked-trout',
    'Räucherforelle|Smoked trout|forelle geräuchert|geräucherte forelle|geräucherte forellenfilets|smoked trout fillets',
    at(
      23,
      28,
      1,
      fish(wood) + line('M14 15q-4-4 2-9m10 5q-4-4 3-7', steel, 3.3) +
        dots([[19, 22], [26, 26], [31, 20]], 1.5, brown),
      -10,
    ),
  ],
  [
    'carp',
    'Karpfenfilet|Carp fillet|karpfenfilets|karpfen|carp|carp fillets',
    fillet(blush, brown) + at(12, 28, .48, herb()),
    -9,
  ],
  [
    'turbot',
    'Steinbuttfilet|Turbot fillet|steinbuttfilets|steinbutt|turbot|turbot fillets',
    tray(sky, fillet(cream, steel)) + at(33, 17, .42, citrus(gold, straw)),
    7,
  ],
  [
    'oysters',
    'Austern|Oysters|auster|frische austern|oyster|fresh oysters',
    at(17, 18, .72, shell, 26) + at(30, 30, .77, shell, -10),
  ],
  ['lobster', 'Hummer|Lobster|hummer frisch|lobsters|lobster meat', cray, 5],
  [
    'squid-salad',
    'Oktopussalat|Octopus salad|oktopus salat|tintenfischsalat|pulposalat|pulpo salat|squid salad',
    salad(
      lime,
      cream,
      line('M10 18q9-11 16 0t10-4', berry, 4) +
        dots([[11, 19], [15, 15], [23, 15], [28, 19], [32, 19]], 1.4, blush),
    ),
    -8,
  ],
  [
    'shrimp-pan',
    'Gambapfanne|Prawn stir-fry|gamba pfanne|gambas pfanne|garnelenpfanne|garnelen pfanne|shrimp stir fry|garlic prawns',
    line('M32 20 42 8', ink, 6) + oval(20, 27, 16, 12, slate, 2.4) + at(15, 24, .52, prawn(orange)) +
    at(26, 28, .52, prawn(coral), 90),
    -3,
  ],
];
