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
  leaf,
  line,
  mint,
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
  wood,
} from './ink.mjs';

import { bowl, drop, grain, heart, stars, tray } from './vessels.mjs';
import { fork, handle, knife, spoon } from './kitchen.mjs';
const chopping = box(6, 10, 36, 28, 5, tan) + line('M10 15h13m0 17h13', wood, 3.4);
const paperRoll = (hue, detail) =>
  box(11, 10, 30, 30, 2, hue) + box(7, 7, 14, 34, 4, hue) + oval(14, 9, 7, 4, tan) +
  oval(14, 9, 3, 1.8, brown, 1.7) + detail;
const drinkingGlass = (shade) =>
  path('M7 6h34l-5 35q-12 5-24 0Z', shade) +
  oval(24, 9, 17, 5, snow) + line('M14 18l3 15', paper, 3.1);
const cup = (shade, inside) =>
  oval(36, 23, 7, 9, shade, 2.6) + oval(36, 23, 3.5, 5, paper, 1.8) +
  path('M6 12h28v18q0 11-14 11T6 30Z', shade) + oval(20, 12, 14, 5, inside) +
  line('M12 20v10', paper, 3.1);
const wine = (hue) =>
  box(21, 22, 6, 20, 2, grey) + oval(24, 41, 12, 3, steel, 2.2) +
  path('M13 5h22q11 24-11 24T13 5Z', hue) + line('M18 11l-2 8', paper, 3.1);
const egg = oval(24, 20, 12, 16, cream, 2.7);
const timer = dot(24, 25, 17, red, 2.4) + box(20, 5, 8, 8, 1, slate) + dot(24, 25, 12, paper, 2.5) +
  line('M24 17v9l6 4', berry, 2.9);
const sticks = dots([[14, 14], [26, 10], [34, 21], [14, 26], [28, 34]], 6, coral, 2.6);
const pie = path('M8 16h31l-3 20H13Z', wood) + oval(24, 15, 16, 6, tan) +
  line('M16 14l3 3m6-4 3 3', brown, 2.1);
export const tableware = [
  [
    'silicone-scraper',
    'silikonschaber|silicone scraper|silikonteigschaber|silikonschaber küche|silicone spatula',
    handle(teal, 18) + path('M12 20Q8 8 16 6h19v18q-6 7-23-4Z', mint) + line('M16 11h13', paper, 3),
    19,
  ],
  [
    'wood-turner',
    'holzpfannenwender|wooden spatula|pfannenwender holz|wooden turner',
    handle(wood) + path('M9 5h29l-4 20H15Z', tan) + line('M18 10l2 9m5-9v9m6-9-1 9', brown, 2.6),
    9,
  ],
  [
    'wood-utensils',
    'holzbesteck|wooden cutlery|holzgabeln|holzlöffel set|einwegbesteck holz|wooden utensils',
    at(15, 24, .87, fork(tan), -10) + at(32, 23, .86, spoon(wood), 18),
  ],
  [
    'plastic-utensils',
    'plastikbesteck|plastic cutlery|plastikgabeln|einwegbesteck|plastiklöffel|plastic utensils|disposable cutlery',
    at(13, 23, .73, knife(blue), -8) + at(25, 23, .78, fork(sky), 6) + at(35, 25, .63, spoon(mint), 15),
  ],
  [
    'cake-fork',
    'kuchengabeln|cake forks|kuchengabel|dessertgabel|dessertgabeln|cake fork|pastry fork',
    at(16, 23, .86, fork(grey), -17) + at(31, 26, .76, fork(steel), 19),
  ],
  [
    'paring-knife',
    'obstmesser|fruit knife|schälmesser|paring knife|small knife',
    at(22, 25, .91, knife(leaf), 39) + line('M9 40l8-8', green, 2.4),
  ],
  [
    'pizza-wheel',
    'pizzaschneider|pizza cutter|pizzaroller|pizzarad|pizza slicer|pizza wheel',
    handle(red) + dot(24, 17, 13, grey, 2.7) + dot(24, 17, 4, steel, 2.1) + line('M14 29h20'),
    34,
  ],
  [
    'cheese-board',
    'käsebrett|cheese board|käseplatte holz|käsebrettchen|cheeseboard|cheese platter board',
    chopping + path('M12 24 31 16l5 8v7H12Z', straw) +
    path('M12 24h24v7H12Z', gold) + dots([[22, 27], [29, 21], [31, 28]], 1.7, brown),
    -15,
  ],
  [
    'sandwich-paper',
    'butterbrotpapier|sandwich paper|brotpapier|brotdosenpapier|frühstückspapier|sandwich wraps|greaseproof paper',
    paperRoll(cream, at(31, 24, .4, grain(wood))),
    9,
  ],
  [
    'wax-paper',
    'wachspapier|wax paper|wachstuch papier|beeswax wraps|waxed paper',
    paperRoll(straw, line('M26 21l8-7m-8 17 10-10', cream, 3.4)),
    -9,
  ],
  [
    'foil-tray',
    'aluschalen|foil trays|aluschale|grillschalen|alugrillschalen|aluminium trays|foil tray',
    tray(grey, line('M10 14h28m-28 9h28m-28 9h28', steel, 4)),
    -9,
  ],
  [
    'napkin-rings',
    'serviettenringe|napkin rings|serviettenring|napkin ring',
    path('M7 20 12 7l12 9 10-8 9 12-10 11 4 9H12l3-14Z', mint) +
    box(10, 20, 28, 11, 4, wood) + line('M18 23v5m12-5v5', cream, 2.7),
    15,
  ],
  [
    'oilcloth',
    'wachstuch|oil cloth|wachstischdecke|wachstücher|oilcloth',
    box(7, 8, 34, 32, 1, teal) + box(7, 8, 34, 26, 1, mint) +
    dots([[14, 16], [22, 23], [30, 15], [33, 27], [14, 29]], 2.6, paper),
    8,
  ],
  [
    'egg-cup',
    'eierbecher|egg cup|eierhalter|egg cups',
    egg + path('M9 20h30q0 10-11 13v5h6v5H14v-5h6v-5Q9 30 9 20Z', sky),
    -10,
  ],
  ['egg-timer', 'eieruhr|egg timer|küchenwecker|küchenuhr|küchentimer|kitchen timer', timer, 12],
  [
    'fruit-bowl',
    'obstschale|fruit bowl|obstkorb|früchteschale|fruit basket|fruit bowls',
    sticks + dot(24, 21, 9, leaf, 2.3) + bowl(straw, orange),
    -8,
  ],
  [
    'soup-bowl',
    'suppenschüssel|soup bowl|suppenteller|suppenschalen|soup bowls',
    oval(24, 33, 19, 7, grey) + bowl(blue, paper) +
    line('M16 13q-4-3 0-7m9 7q-4-3 0-8m8 8q-4-3 0-7', steel, 2.6),
    9,
  ],
  [
    'mug',
    'tasse|mug|tassen|becher|kaffeetasse|kaffeebecher|teetasse|keramikbecher|coffee cup|coffee mug|mugs|cup|cups|tea cup',
    cup(coral, cream),
    -13,
  ],
  [
    'water-glass',
    'trinkglas|drinking glass|glas|gläser|trinkgläser|wasserglas|wassergläser|glass|water glass|drinking glasses',
    at(24, 24, .94, drinkingGlass(sky), 10),
  ],
  ['wine-glass', 'weinglas|wine glass|weingläser|rotweinglas|wine glasses', wine(blush), 12],
  [
    'beer-glass',
    'bierglas|beer glass|kölsch glas|kölschglas|biergläser|beer glasses|pint glass',
    box(13, 6, 22, 36, 3, cream) + line('M19 11v18', paper, 3.2) + box(13, 35, 22, 7, 2, grey),
    -14,
  ],
  [
    'shot-glass',
    'schnapsglas|shot glass|grappaglas|grappagläser|schnapsgläser|shot glasses',
    path('M9 11h30l-5 27H14Z', sky) + oval(24, 11, 15, 5, snow) + box(13, 33, 22, 7, 2, steel),
    17,
  ],
  [
    'dessert-glass',
    'sorbetschale|dessert dish|dessertschale|eisschale|eisbecher glas|ice cream sundae glass',
    box(21, 23, 6, 19, 1, sky) + oval(24, 40, 12, 3, blue) + path('M6 12h36q-5 18-18 18T6 12Z', sky) +
    oval(24, 12, 18, 6, snow),
    -12,
  ],
  [
    'cookie-cutters',
    'plätzchenausstecher|cookie cutters|ausstechformen|ausstecher|keksausstecher|cookie cutter',
    at(19, 20, .76, stars(steel)) + at(19, 20, .39, stars(cream)) + at(31, 31, .64, heart(steel)) +
    at(31, 31, .36, heart(cream)),
    6,
  ],
  [
    'cookie-tin',
    'plätzchendose|cookie tin|keksdose|keksdosen|biscuit tin|cookie tins',
    box(7, 16, 34, 22, 4, red) + box(5, 9, 38, 12, 3, teal) + at(24, 29, .37, stars(straw)),
    12,
  ],
  [
    'nutcracker',
    'nussknacker|nutcracker|nussknacker zange|nut cracker',
    path('M24 9Q7 17 11 40h8q-3-15 5-18 9 4 5 18h8Q41 17 24 9Z', steel) + dot(24, 9, 5, grey, 2.4) +
    dot(24, 23, 7, wood, 2.4) + line('M24 17v12', brown, 2.1),
    17,
  ],
  [
    'cake-candles',
    'geburtstagskerzen|birthday candles|tortenkerzen|kuchenkerzen|cake candles|candles for cake|birthday candle',
    at(24, 32, .72, pie) + box(13, 13, 7, 18, 2, sky) + box(27, 10, 7, 19, 2, pink) +
    dots([[16, 9], [30, 7]], 3.4, gold, 2),
    -9,
  ],
  [
    'candle-holder',
    'kerzenhalter|candle holder|kerzenständer|kerzenleuchter|candle holders',
    path('M13 7h22v9q0 6-7 6v11q13 1 13 8H7q0-7 13-8V22q-7 0-7-6Z', tan) +
    oval(24, 9, 11, 5, gold) + line('M20 24h8m-8 4h8'),
    -11,
  ],
  [
    'candle-wax',
    'kerzenwachs|candle wax|wachs|wachsplatten|wax for candles',
    box(6, 20, 33, 18, 2, tan) + box(10, 10, 33, 18, 2, cream) + at(24, 20, .4, drop(gold)),
    -13,
  ],
  [
    'long-lighter',
    'stabfeuerzeug|long lighter|gasanzünder|grillfeuerzeug|sturmfeuerzeug|kitchen lighter|barbecue lighter|gas lighter',
    box(21, 5, 6, 26, 1, steel) + box(15, 19, 18, 25, 4, coral) + box(19, 23, 10, 7, 2, steel) +
    dot(24, 38, 2.3),
    35,
  ],
];
