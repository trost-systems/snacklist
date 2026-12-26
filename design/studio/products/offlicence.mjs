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
  green,
  ink,
  leaf,
  line,
  navy,
  olive,
  orange,
  paper,
  path,
  pink,
  plum,
  red,
  rust,
  sky,
  slate,
  snow,
  straw,
  tan,
  teal,
  turn,
  wood,
} from './ink.mjs';

import { bottle, can, carton, drop, flask, flower, grain, shine } from './vessels.mjs';
import { citrus, grapes, lemon, raspberry, strawberry } from './fruit.mjs';
import { apple } from './staples.mjs';
import { pour } from './sauces.mjs';
import { herb, mintLeaf } from './herbs.mjs';
import { cup } from './tea.mjs';
import { coffeeBean } from './breakfast.mjs';
import { bubbles, goblet, malt, martini, spirit, tall, water } from './drinks.mjs';
const fruit = citrus(orange, straw);
const limeSlice = citrus(green, leaf);
const tag = (shade) =>
  line('M24 18q-6-10 5-11t10 11') + box(31, 13, 12, 16, 2, shade) + dot(37, 18, 1.8);
const stick = (body, top) =>
  box(17, 5, 14, 38, 1, body, 2.4) +
  path('M17 11h14V5H17ZM17 36h14v7H17Z', top, 1.8) + at(24, 24, .34, coffeeBean(brown));
const cooler = (shade, stamp) =>
  path('M10 15h28l-4 27H14Z', shade) + line('M28 20V10l9-4', ink, 3.8) +
  box(8, 11, 32, 8, 2, paper) + at(24, 30, .5, stamp);
const drinkCarton = (base, front, stamp) =>
  carton(base, front, stamp) + line('M21 12v-6h15', ink, 3.6) + line('M21 12v-6h15', cream, 1.6);
const cap = (shade, body) =>
  path('M16 8h16l-2 14q12 4 11 15-2 6-17 6T7 37q-1-11 11-15Z', body) +
  box(15, 4, 18, 7, 2, shade) + box(16, 16, 16, 6, 1, straw);
const hop = path('M24 4 40 14l-2 14-14 16L10 28 8 14Z', leaf, 3.9) +
  line('M12 14l12 9 12-9M12 25l12 10 12-10', green, 4);
const tumblers = (shade) =>
  box(6, 13, 30, 27, 6, snow) + box(9, 22, 24, 15, 4, shade) +
  at(20, 25, .75, box(18, 18, 12, 12, 2, paper), 13);
const umbrella = at(
  29,
  17,
  .73,
  line('M23 18v22', ink, 3.5) + path('M4 23Q13 7 24 6 36 7 45 23Z', coral, 3.4),
  25,
);
const pair = (shade, second) =>
  at(14, 26, .7, bottle(shade, navy, bubbles(blue)), -17) +
  at(31, 25, .81, bottle(second, olive, limeSlice), 14);
export const offlicence = [
  [
    'coffee-sticks',
    'Kaffeesticks|Coffee sachets|kaffee sticks|kaffeestick|kaffee portionen|löslicher kaffee sticks|instant kaffee sticks|instant kaffee portionen|coffee sachet|coffee bags|instant coffee sticks|coffee sticks|instant coffee sachets|cappuccino sachets',
    turn(-15, at(15, 24, .91, stick(cream, rust))) + turn(16, at(30, 24, .95, stick(tan, red))),
  ],
  [
    'aroma-tea',
    'Aromatisierter Tee|Flavoured tea|aromatee|tee mit geschmack|aromatisierter schwarztee|aromatisierter grüntee|tea with flavour|flavored tea|flavoured teas|flavored teas',
    at(23, 26, .9, cup(blush, orange, flower(coral))) + tag(straw),
    -5,
  ],
  [
    'fruit-mix',
    'Fruchtsaftgetränk|Fruit drink|fruchtsaftgetränke|fruchtgetränk|fruchtgetränke|fruchtdrink|fruchtdrinks|fruchtsaft getränk|fruit drinks|fruit juice drink|juice drink|juice box|saftpäckchen|trinkpäckchen',
    drinkCarton(orange, straw, strawberry),
    -7,
  ],
  [
    'fruit-squash',
    'Saftkonzentrat|Fruit squash|fruchtsaftkonzentrat|orangensaftkonzentrat|orangensirup|getränkekonzentrat|saft zum verdünnen|fruit cordial|orange squash|blackcurrant squash|squash drink|squash concentrate|fruit juice concentrate|juice concentrate',
    flask(orange, gold, fruit) + line('M17 14h13', straw, 3.1),
    8,
  ],
  [
    'vegetable-juice',
    'Gemüsesaft|Vegetable juice|gemüsesäfte|gemüsesaft mild|gemüsesaft würzig|gemüse saft|veggie juice|vegetable juices|mixed vegetable juice',
    carton(rust, paper, herb()),
    5,
  ],
  [
    'green-smoothie',
    'Grüner Smoothie|Vegetable smoothie|gemüsesmoothie|grüne smoothies|smoothie grün|grüner smoothie mit spinat|gemüse smoothie|grüner saft|green smoothie|veggie smoothie|green smoothies|green juice|spinach smoothie',
    cooler(leaf, mintLeaf(green)),
    -7,
  ],
  [
    'infused-water',
    'Wasser mit Geschmack|Flavoured water|infused water|aromawasser|wasser mit aroma|wasser mit zitrone|zitronenwasser|aromatisiertes wasser|aromatisiertes mineralwasser|flavored water|fruit infused water|lemon water|flavoured waters',
    water(cream, lemon) + at(35, 34, .45, fruit),
    6,
  ],
  [
    'vitamin-water',
    'Vitaminwasser|Vitamin water|vitamin wasser|vitamindrink|vitamin drink|vitamin drinks|vitamin waters|vitaminwater',
    water(orange, shine(straw)) + dots([[11, 11], [37, 17]], 2.6, straw, 1.9),
    -8,
  ],
  [
    'soft-mixers',
    'Mixgetränke ohne Alkohol|Mixer drinks|softdrinks zum mixen|alkoholfreie mixer|mixer getränke|mixergetränke|mixgetränke alkoholfrei|soft drink mixers|mixers|drink mixers|cocktail mixers|mixer drink',
    pair(sky, straw),
  ],
  [
    'brandy',
    'Weinbrand|Brandy|weinbrand zum backen|branntwein aus wein|brandy flasche|bottle of brandy',
    cap(cocoa, wood) + at(24, 32, .43, grapes(plum)),
    7,
  ],
  [
    'cognac',
    'Cognac|Cognac|kognak|konjak weinbrand|cognac bottle',
    at(24, 25, .93, goblet(wood)) + line('M12 16q14 6 24 0', cream, 2.5) +
    at(35, 32, .48, grapes(leaf)),
    -10,
  ],
  [
    'cream-spirit',
    'Sahnelikör|Cream liqueur|sahne likör|sahneliköre|whiskylikör|whiskey sahne likör|irish cream|irish cream liqueur|irish cream liquor|cream liquor|baileys|baileys irish cream',
    pour(cocoa, berry, drop(tan), cream),
    -9,
  ],
  [
    'coffee-liqueur',
    'Kaffeelikör|Coffee liqueur|kaffee likör|kahlua|kahlúa|coffee liquor|espresso liqueur',
    spirit(brown, straw, coffeeBean(brown)),
    8,
  ],
  [
    'cocktail',
    'Cocktail|Cocktail|cocktails|fertiger cocktail|mixed drink|mixed cocktail|party cocktails|tropical cocktail',
    tumblers(orange) + umbrella,
    8,
  ],
  [
    'cocktail-can',
    'Cocktaildose|Canned cocktail|alkopop|alkopops|cocktail in der dose|cocktail dose|dosen cocktail|dosencocktail|longdrink dose|fertigcocktail|fertigcocktails|fertig gemischter cocktail|longdrink in der dose|pre mixed spirit drink|pre mixed drink|canned cocktails|cocktail cans|cocktail in a can|premixed cocktails|ready to drink cocktail',
    can(pink, martini(orange)) + at(35, 14, .46, limeSlice),
    -7,
  ],
  [
    'port-wine',
    'Portwein|Port wine|portwein rot|roter portwein|likörwein|südwein|fortified wine|ruby port|tawny port|port wine bottle',
    pour(berry, brown, grapes(berry), tan),
    -8,
  ],
  [
    'sherry',
    'Sherry|Sherry|sherry trocken|sherry zum kochen|dry sherry|cream sherry|cooking sherry',
    at(24, 23, .9, goblet(rust)) + at(33, 14, .49, grapes(cream)),
    8,
  ],
  [
    'vermouth',
    'Wermut|Vermouth|wermutwein|roter wermut|weißer wermut|trockener wermut|martini bianco|dry vermouth|red vermouth|white vermouth|sweet vermouth',
    pour(teal, navy, herb(olive), paper),
    6,
  ],
  [
    'berry-cider',
    'Fruchtcider|Flavoured cider|beerencider|cider beeren|birnencider|frucht cider|birnen cider|berry cider|pear cider|fruit cider|flavored cider|bottled flavoured cider|flavoured ciders',
    at(21, 24, 1, bottle(blush, plum, raspberry())) + at(33, 31, .46, apple(leaf)),
    -7,
  ],
  [
    'apple-cider-can',
    'Apfelcider in der Dose|Canned apple cider|cider dose|cider in dosen|apfelwein dose|apfelwein in der dose|apfelmost dose|canned cider|cider cans|cans of cider|cider in a can',
    can(leaf, apple(red)),
    7,
  ],
  [
    'lager-can',
    'Dosenbier|Canned lager|dosenbier hell|büchsenbier|dose bier|dosen bier|bier in dosen|bier dose|bier in der dose|dose helles|lager cans|lager can|cans of lager|canned beer|beer can|beer cans|can of beer|cans of beer',
    can(gold, grain(cream)),
    -8,
  ],
  [
    'lager-bottle',
    'Flaschenbier|Bottled beer|flasche bier|bierflasche|bierflaschen|bier in flaschen|flaschen bier|bottle of beer|beer bottle|beer bottles|bottles of beer|bottled beers',
    pour(brown, gold, hop, cream),
    9,
  ],
  [
    'kolsch',
    'Kölsch|Kölsch|kölsch bier|flasche kölsch|kölsch stange|kölsches bier|kolsch|kolsch beer',
    box(15, 5, 18, 38, 3, gold) + path('M15 5h18v10H15Z', cream) + line('M20 21v16', paper, 3),
    -10,
  ],
  [
    'ale',
    'Ale|Ale|ales|amber ale|brown ale|english ale|real ale|bottled ale|flasche ale',
    tall(wood, hop),
    5,
  ],
  [
    'ipa',
    'India Pale Ale|India pale ale|ipa|pale ale|craft beer|craft bier|craftbeer|west coast ipa|new england ipa|pale ales|india pale ales|session ipa|ipa bier',
    can(teal, hop) + dots([[11, 9], [39, 31]], 2.9, leaf, 2),
    -9,
  ],
  [
    'bitter-beer',
    'Bitter-Ale|Bitter beer|bitter bier|englisches bitter|bitter ale|bitter|canned bitter|bitter cans|best bitter|extra special bitter|english bitter',
    malt(wood) + at(20, 30, .43, grain(gold)),
    8,
  ],
  [
    'stout',
    'Stout|Stout|stout bier|porter bier|irish stout|canned stout|stout cans|dry stout|guinness|stouts',
    can(slate, grain(gold)) + box(12, 10, 24, 8, 3, cream, 2),
    -10,
  ],
  [
    'malt-drink',
    'Malzbier|Malt drink|malztrunk|malz bier|malzgetränk|kinderbier|malzbier alkoholfrei|malt beer|malt beverage|non alcoholic malt drink',
    malt(cocoa) + at(36, 29, .46, grain(tan)),
    7,
  ],
  [
    'lager-pair',
    'Lagerbier in Flaschen|Bottled lager|lager in flaschen|flasche lagerbier|flasche lager|lagerbier flaschen|lager bottles|bottles of lager|bottle of lager|lager bottle',
    at(15, 26, .8, pour(green, straw, grain(gold), cream), -9) +
    at(31, 21, .82, pour(green, straw, grain(gold), cream), 7),
  ],
];
