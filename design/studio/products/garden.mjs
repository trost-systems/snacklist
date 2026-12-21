import {
  at,
  berry,
  blue,
  box,
  brown,
  cocoa,
  coral,
  cream,
  dot,
  dots,
  gold,
  green,
  grey,
  lavender,
  leaf,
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
  snow,
  steel,
  straw,
  tan,
  teal,
  wood,
} from './ink.mjs';

import { glove } from './laundry.mjs';
import { flex } from './electrical.mjs';
import { trigger } from './cleaning.mjs';
import { bottle, crate, drop, flask, flower, grain, packet, sack, seedPod } from './vessels.mjs';
const soil = (shade) =>
  path('M4 35q2-9 10-10 1-9 11-8 12-1 13 10l6 10-19 4Z', shade, 2.9) +
  dots([[15, 32], [25, 24], [30, 33]], 2.2, wood);
const bark = path('M5 25 12 7l13 11-5 18Zm15 3L35 9l8 13-16 20Z', wood, 3.8) +
  line('M12 16l5 8M35 21l-7 11', brown, 3.6);
const grass = (shade) => path('M12 41Q14 24 4 9l16 16L25 4l5 22 13-13-7 28Z', shade, 3.8);
const bulb = (colour) =>
  path('M17 17 20 5l5 7 6-7-2 14q21 20-5 21Q-2 37 17 17Z', colour) +
  line('M19 18l7 3M17 29l3 5', cream, 2.8) + line('M20 39l-3 4m8-3v3m5-4 3 4', brown, 2.2);
const tulip = (hue) =>
  path('M8 16V4l11 9 5-9 7 10L41 4v13q0 11-17 11T8 16Z', hue, 3) +
  line('M24 28v16', green, 4.1) + path('M24 42 9 27q15 0 15 15Zm1-3q1-9 14-10l-14 13Z', leaf, 2.6);
const bunch = (a, b, c) =>
  path('M9 17 24 43l15-26Z', mint) + line('M15 22l13 19m6-19L20 41', green, 2.8) +
  at(13, 16, .47, flower(a)) + at(29, 13, .44, flower(b)) + at(34, 24, .4, flower(c)) +
  box(18, 30, 13, 6, 2, pink);
const pot = (shade, top) => path('M8 14h32l-5 26H13Z', shade) + box(6, 9, 36, 10, 2, top);
const planter = (shade) =>
  path('M6 17h36l-5 21H11Z', shade) + oval(24, 16, 18, 6, shade) + oval(24, 16, 13, 3, brown, 1.9);
const plant = path('M24 34C-7 27 3-1 22 17q2-15 17-11 13 26-15 28Z', leaf) +
  line('M11 18l14 15 7-17M24 33l-1 9', green, 3.5);
const shovel = (head, handle) =>
  box(21, 8, 6, 24, 1, handle) + box(15, 4, 18, 9, 2, handle) +
  path('M12 25h24v10L24 44 12 35Z', head) + line('M24 27v8', grey, 2.7);
const spring = (hue) => path('M4 32q17-24 23-5 1-9 10-15Q26 42 4 32Z', hue, 3.7);
const snips = (handles, cutters) =>
  path('M12 41 25 19 36 41h-7l-4-10-6 10Z', handles) + cutters + dot(25, 21, 4, steel, 2.3);
const pipe = flex('M40 36Q10 51 9 24T37 13C49 25 29 40 20 28q-6-10 7-12', green, 8.4);
const coil = line('M8 41h30M18 29 9 40m22-11 7 11', slate, 4.1) +
  dot(24, 22, 17, orange, 2.6) + dot(24, 22, 12, leaf, 2.4) + dot(24, 22, 7, teal, 2.4) +
  line('M24 23l10-10', cream, 3.7);
const snail = dot(20, 21, 15, tan, 3.6) + line('M6 38h32l3-24m0 9-7-9', green, 4.4) +
  line('M22 30q-12-5-7-11 7-8 10 1l-4 2', brown, 3.7);
const fern = (shade) =>
  path('M22 41Q-5 29 8 5q20 25 33 8Q46 41 22 41Z', shade, 3.7) +
  line('M25 42 14 20m7 13 11-10', green, 3.6);
export const garden = [
  [
    'topsoil',
    'erde|soil|gartenerde|gartenerden|muttererde|pflanzerde|topsoil|garden soil|earth',
    soil(brown) + at(24, 14, .51, grain(leaf)),
    -4,
  ],
  [
    'potting-soil',
    'blumenerde|potting soil|blumenerde 10l|blumenerde 20l|blumenerde 40l|kakteenerde|zimmerpflanzenerde|potting mix|potting compost',
    sack(tan, brown, flower(pink)),
    -7,
  ],
  [
    'compost',
    'kompost|compost|komposterde|reifekompost|gartenkompost|garden compost',
    sack(tan, green, fern(leaf)),
    7,
  ],
  [
    'peat',
    'torf|peat|gartentorf|torferde|peat moss',
    at(23, 18, .9, soil(cocoa)) + at(25, 27, .91, soil(brown)),
    8,
  ],
  ['mulch', 'mulch|mulch|mulcherde|gartenmulch|garden mulch', sack(cream, wood, grain(olive)), -9],
  [
    'bark-mulch',
    'rindenmulch|bark mulch|pinienrinde|rindendekor|mulch bark|bark chips',
    sack(cream, brown, bark),
    7,
  ],
  [
    'fertiliser',
    'dünger|fertilizer|düngemittel|pflanzendünger|gartendünger|blumendünger|flüssigdünger|fertiliser|plant food|plant fertilizer|plant fertiliser',
    bottle(leaf, green, grain(leaf)),
    10,
  ],
  [
    'lawn-food',
    'rasendünger|lawn fertilizer|rasen dünger|lawn fertiliser|lawn feed',
    sack(straw, teal, grass(leaf)),
    6,
  ],
  [
    'horn-shavings',
    'hornspäne|horn shavings|hornspäne dünger|hornspäne fein|horn chips',
    sack(tan, teal, bark),
    -9,
  ],
  [
    'horn-meal',
    'hornmehl|horn meal|horngrieß|horndünger|horn meal fertilizer',
    crate(cream, wood, spring(wood)),
    9,
  ],
  [
    'flower-seeds',
    'blumensamen|flower seeds|blumensaat|blumensaatgut|wildblumensamen|wildblumensaat|wildflower seeds|flower seed',
    packet(cream, green, flower(coral)),
    -7,
  ],
  [
    'lawn-seed',
    'rasensamen|grass seed|grassamen|rasensaat|rasensaatgut|rasensamen nachsaat|lawn seed|grass seeds',
    packet(straw, olive, grass(green)),
    8,
  ],
  [
    'garden-seeds',
    'saatgut|garden seeds|seeds for planting|gemüsesamen|saat|gemüsesaatgut|vegetable seeds|seed packets',
    packet(tan, leaf, seedPod(green)),
    7,
  ],
  [
    'flower-bulb',
    'blumenzwiebel|flower bulbs|blumenzwiebeln|blumen zwiebeln|flower bulb|bulbs for planting',
    at(16, 21, .78, bulb(tan), -16) + at(30, 26, .76, bulb(wood), 18),
  ],
  [
    'tulip-bulb',
    'tulpenzwiebel|tulip bulb|tulpenzwiebeln|tulip bulbs',
    at(19, 26, .85, bulb(wood), -13) + at(32, 19, .59, tulip(coral), 18),
  ],
  [
    'seedling',
    'setzling|seedling|setzlinge|keimling|jungpflanzen|pflanzensetzlinge|seedlings|plant starts',
    at(24, 18, .74, grain(leaf)) + line('M24 21v19', green, 3.3) + at(24, 27, .88, soil(brown)),
    7,
  ],
  [
    'plant',
    'pflanze|plant|pflanzen|zimmerpflanze|zimmerpflanzen|topfpflanze|grünpflanze|grünpflanzen|plants|houseplant|houseplants|indoor plant|potted plant',
    plant + at(24, 34, .59, pot(wood, rust)),
    5,
  ],
  [
    'flowers',
    'blumen|flowers|schnittblumen|blumenstrauß|blumensträuße|strauß blumen|blume|frische blumen|schnittblumen frisch|blumen kaufen|bouquet|bouquet of flowers|flower bouquet|cut flowers|flower',
    bunch(coral, paper, lavender),
    -8,
  ],
  [
    'tulips',
    'tulpen|tulips|tulpe|tulpenstrauß|tulip|bunch of tulips',
    at(17, 26, .63, tulip(gold), -10) + at(29, 23, .74, tulip(coral), 11),
  ],
  [
    'roses',
    'rosen|roses|rose|rote rosen|rosenstrauß|rose bouquet|red roses',
    bunch(berry, pink, red) + line('M10 15l4 4 3-4m9-3 4 3 3-4', red, 2.2),
    9,
  ],
  [
    'sunflowers',
    'sonnenblumen|sunflowers|sonnenblume|sunflower',
    at(24, 19, .72, flower(gold, brown)) + line('M24 33v10', green, 3.5) + at(24, 36, .4, grain(leaf)),
    -6,
  ],
  [
    'orchid',
    'orchidee|orchid|orchideen|orchids',
    line('M24 38q-8-35 16-23', green, 3.5) + at(20, 13, .46, flower(pink)) +
    at(34, 21, .45, flower(lavender)) +
    at(19, 35, .56, pot(snow, sky)),
    7,
  ],
  [
    'cactus',
    'kaktus|cactus|kakteen|cacti|succulent|sukkulente',
    path('M18 32V24Q4 24 6 13h7q-1 6 5 5v-8q6-11 12 0v12h6v-8h6q1 14-12 14v4Z', green) +
    at(24, 36, .54, pot(tan, wood)) + dots([[22, 14], [26, 18], [22, 23]], 1.35, lime),
    -7,
  ],
  [
    'plant-pot',
    'blumentopf|plant pot|blumentöpfe|tontopf|pflanztopf|pflanztöpfe|flower pots|flowerpot|flower pot|plant pots',
    pot(wood, rust) + line('M15 24l2 10', tan, 3.1),
    -13,
  ],
  [
    'cachepot',
    'übertopf|decorative pot|übertöpfe|blumenübertopf|cachepot|pot cover',
    planter(blue) + line('M13 25l5 5 6-5 6 5 5-5', snow, 2.9),
    9,
  ],
  [
    'planter',
    'pflanzkübel|planter|blumenkübel|großer blumentopf|pflanzenkübel|planters|outdoor planter',
    planter(steel) + line('M15 22l2 10m7-9v11m8-12-1 10', grey, 3.2),
    -9,
  ],
  [
    'flower-box',
    'blumenkasten|window box|blumenkästen|balkonkasten|balkonkästen|flower box|balcony planter',
    at(15, 17, .51, flower(coral)) + at(32, 16, .54, flower(straw)) +
    path('M6 22h36l-4 17H10Z', wood) + box(5, 19, 38, 7, 1, tan),
    -8,
  ],
  [
    'raised-bed',
    'hochbeet|raised bed|hochbeete|hochbeet bausatz|raised garden bed|raised beds',
    path('M6 18 17 11h24v23l-11 7H6Z', tan) + path('M6 18 17 11h24l-11 7Z', brown) +
    line('M30 18v23M6 29h24l11-7', brown, 2.7) + at(22, 12, .43, grain(leaf)),
    6,
  ],
  [
    'weed-fabric',
    'unkrautvlies|weed fabric|gartenvlies|unkrautschutzvlies|landschaftsvlies|weed membrane|weed barrier|landscape fabric',
    box(9, 8, 31, 32, 1, slate) + box(6, 6, 13, 36, 6, steel) + oval(12, 10, 6, 4, grey) +
    line('M26 13v20m8-20v20m-11-8h15', steel, 2.5),
    12,
  ],
  [
    'weed-killer',
    'unkrautvernichter|weed killer|unkrautmittel|unkrautspray|unkrautfrei|weedkiller',
    trigger(straw, green, grass(green)),
    -8,
  ],
  [
    'slug-pellets',
    'schneckenkorn|slug pellets|schneckenmittel|schneckenschutz|snail pellets',
    flask(leaf, teal, snail),
    -12,
  ],
  [
    'garden-gloves',
    'gartenhandschuhe|garden gloves|gartenhandschuh|gärtnerhandschuhe|gardening gloves|gardening glove',
    at(24, 24, .91, glove(mint, teal) + at(26, 24, .35, flower(pink)), 13),
  ],
  [
    'watering-can',
    'gießkanne|watering can|gießkannen|gießkanne klein|watering cans',
    line('M16 21Q16 4 30 7q13 2 9 17', green, 4.1) +
    path('M16 24 8 14l-3 4 11 19 1 4h23V18H16Z', leaf) + box(4, 11, 8, 10, 2, steel) +
    at(28, 30, .4, drop(sky)),
    -6,
  ],
  [
    'garden-hose',
    'gartenschlauch|garden hose|wasserschlauch|schlauch garten|gartenschläuche|garden hoses|hose pipe|hosepipe|water hose',
    pipe + box(32, 32, 10, 10, 2, orange),
    -5,
  ],
  ['hose-reel', 'schlauchtrommel|hose reel|schlauchhalter|garden hose reel', coil, 9],
  [
    'sprinkler',
    'rasensprenger|sprinkler|rasen sprinkler|sprinkleranlage|gartenregner|lawn sprinkler',
    box(20, 21, 8, 19, 2, slate) + box(9, 36, 30, 7, 2, teal) + box(12, 18, 24, 8, 3, leaf) +
    line('M17 15Q9 5 6 15m25 0q8-11 11 0M24 14V6', blue, 3.4),
    -9,
  ],
  [
    'mower',
    'rasenmäher|lawn mower|rasen mäher|akkurasenmäher|lawnmower|mower',
    line('M19 27 9 9H5', slate, 3.8) + box(20, 16, 16, 11, 3, slate) +
    box(9, 23, 33, 12, 4, red) + dots([[15, 36], [36, 36]], 6, steel, 2.6),
    -4,
  ],
  [
    'strimmer',
    'rasentrimmer|string trimmer|kantenschneider|motorsense|strimmer|grass trimmer|grass trimmers|lawn trimmer|weed whacker|weed trimmer',
    line('M35 8 14 38m8-12-5-10h11', slate, 3.8) + box(28, 6, 12, 9, 2, orange) +
    path('M6 36h12l8 6H5Z', red) + line('M24 40h8', slate, 2.5),
    -5,
  ],
  [
    'rake',
    'rechen|rake|harke|gartenharke|gartenrechen|gartenharken|garden rake|garden rakes|bow rake|rakes',
    box(21, 5, 6, 25, 2, wood) + box(7, 25, 34, 8, 2, teal) +
    line('M10 33v7m7-7v7m7-7v7m7-7v7m7-7v7', slate, 3.3),
    12,
  ],
  [
    'spade',
    'spaten|spade|gartenspaten|garden spade',
    box(21, 8, 6, 23, 1, wood) + box(16, 4, 16, 9, 2, teal) +
    path('M13 25h22v17H13Z', steel) + line('M18 29v9m12-9v9', grey, 2.7),
    19,
  ],
  ['shovel', 'schaufel|shovel|gartenschaufel|schaufeln|garden shovel|shovels', shovel(slate, wood), 29],
  [
    'secateurs',
    'gartenschere|secateurs|rosenschere|gartenscheren|rebschere|bypass gartenschere|bypassgartenschere|pruning shears|garden shears|pruners|hand pruners|bypass pruners',
    snips(red, path('M17 6q15 1 9 15 12-3 9-14c10 23-16 27-18-1Z', steel)),
    17,
  ],
  [
    'hedge-trimmer',
    'heckenschere|hedge trimmer|heckenscheren|heckenschere garten|hedge shears|hedge clippers|hedge cutters',
    at(25, 25, .95, snips(leaf, path('M22 24 9 5q11 0 16 15 4-15 15-15L28 24Z', steel)), -13),
  ],
  [
    'leaf-bag',
    'laubsack|leaf bag|laubsäcke|gartensack|gartensäcke|garden waste bag|leaf bags',
    path('M10 14h28l4 25q-18 7-36 0Z', leaf) + oval(24, 13, 14, 6, olive) +
    at(24, 28, .44, fern(mint)) + at(21, 12, .4, grain(gold)),
    6,
  ],
  [
    'wheelbarrow',
    'schubkarre|wheelbarrow|schubkarren|schiebkarre|wheelbarrows',
    line('M21 25 32 40l7-29h4', slate, 3.4) + path('M6 13h32l-9 17H15Z', teal) +
    dot(13, 34, 7, steel, 2.6) + dot(13, 34, 2, cocoa),
    -5,
  ],
];
