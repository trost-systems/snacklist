import {
  at,
  berry,
  blue,
  blush,
  box,
  brown,
  cream,
  dot,
  dots,
  gold,
  green,
  grey,
  group,
  ink,
  leaf,
  lime,
  line,
  navy,
  olive,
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
  turn,
  wood,
} from './ink.mjs';

import { bowl, caseBox, curls, flake, packet, plate, sack, stars, tray, tub } from './vessels.mjs';
import { peas } from './tins.mjs';
import { fish, noodles, salad } from './deli.mjs';
import { herb, mintLeaf } from './herbs.mjs';
import { corn, garlic, pepper, snap } from './vegetables.mjs';
import { broccoli } from './greens.mjs';
import { berries, citrus, lemon, strawberry } from './fruit.mjs';
import { pepperoni } from './sausages.mjs';
import { baguette } from './bread.mjs';
import { cake } from './pastries.mjs';
import { fillet } from './seafood.mjs';
import { chips } from './baking.mjs';
import { chunk } from './cheeses.mjs';

export const pizza = path('M7 10q17-9 34 0L24 43Z', straw, 2.7) +
  path('M8 16q17-8 32-1l2-7Q25-1 6 8Z', wood) + dots([[17, 20], [30, 17], [24, 29]], 3.6, red, 1.9);
export const fries = (holder = red, chipsColour = straw) =>
  [-14, 3, 14, 31].map((deg, i) => turn(deg, box(12 + 6 * i, 6, 6, 28, 2, chipsColour), 24, 24)).join(
    '',
  ) +
  path('M6 17q15 9 36 0l-4 25H10Z', holder) + at(24, 31, .45, stars(straw));
export const snowSeal = dot(33, 14, 9, snow, 1.9) + at(33, 14, .36, flake(navy));
export const cold = (colour, mark) => packet(colour, blue, mark) + snowSeal;
export const pizzaPie = (filling) => dot(24, 24, 19, wood, 2.5) + dot(24, 24, 15, straw, 2) + filling;
const pan = (veg) =>
  line('M30 30 41 13', ink, 6) + line('M30 30 41 13', grey, 2.3) +
  path('M5 22q3 19 18 18t15-18Z', slate) + oval(21, 22, 17, 8, steel) + veg;
const greens = at(16, 16, .55, broccoli) + at(28, 18, .5, pepper()) + at(22, 23, .42, corn);
const wedges = (colour) =>
  [0, 1, 2].map((n) =>
    turn(
      -24 + n * 28,
      group(
        'translate(' + (n - 1) * 11 + ' 0)',
        path('M21 7 28 33Q26 46 17 36Z', colour) + line('M21 19l-1 16', wood, 2.7),
      ),
    )
  ).join('');
const rolls = (colour) =>
  [-1, 0, 1].map((n) =>
    turn(
      -14 + n * 6,
      group(
        'translate(' + n * 11 + ' 0)',
        box(18, 9, 12, 29, 6, colour) + dots([[23, 18], [26, 29]], 1.5, wood),
      ),
    )
  ).join('');
const pancakes = (colour) =>
  [32, 24, 16].map((y) => oval(24, y, 17, 8, colour)).join('') +
  line('M15 14l5 4m3-6 2 6m4 0 4-5', wood, 3);
const frozenRoll = (stamp) => at(21, 23, .94, baguette, 37) + at(30, 27, .64, stamp);
const puff = (fill) => path('M6 23C0 1 43-3 42 23q-15 12-36 0Z', fill);
const fritter = (fill) =>
  oval(24, 24, 18, 14, fill) + line('M11 22l7-6m-2 12 12-12m-5 15 13-12m-2 8-4 4', wood, 3.8);
export const ice = (scoop) =>
  path('M12 21h24L25 44Z', tan) + line('M17 29l12-5m-8 11 8-4', wood, 2.2) +
  path('M8 21Q7 6 22 5q16-2 18 16 0 9-9 4-6 7-13 0-10 5-10-4Z', scoop) +
  line('M15 17q1-5 7-6', cream, 3.2);
const lolly = (colour, top) =>
  box(20, 25, 8, 19, 4, tan) + box(12, 5, 24, 29, 8, colour) +
  path('M12 16q0-12 12-12t12 12v5q-7 6-12-2-5 7-12 3Z', top) + line('M18 15q0-5 4-5', cream, 2.8);
const sundae = (flavour) =>
  bowl(blue, paper) + dots([[15, 22], [33, 22]], 9, flavour, 2.5) + dot(24, 15, 10, flavour, 2.5) +
  line('M19 15l4-4', paper, 3);
export const frozen = [
  ['pizza', 'pizza|pizza|pizzen|pizzas|pizzen frisch', pizza, 12],
  [
    'salami-pizza',
    'salamipizza|pepperoni pizza|salami pizza|pizza pepperoni|pizza salami',
    pizzaPie([[17, 17], [29, 19], [22, 31]].map(([x, y]) => at(x, y, .32, pepperoni)).join('')),
    -8,
  ],
  [
    'frozen-pizza',
    'tiefkühlpizza|frozen pizza|tk pizza|tk-pizzen|tkpizza|tiefkühlpizzen|frozen pizzas',
    tray(
      green,
      pizzaPie(at(25, 25, .78, herb()) + dots([[14, 14], [32, 19], [15, 33]], 3, paper, 1.9)),
    ) + snowSeal,
    7,
  ],
  [
    'frozen-pepperoni',
    'TK-Pizza Salami|Frozen pepperoni pizza|tk pizza salami|tk salamipizza|tiefkühlpizza salami|pizza salami tk|tk salami pizza|frozen salami pizza',
    tray(red, pizzaPie(dots([[16, 15], [31, 22], [20, 33]], 5, red, 2.2))) + snowSeal,
    -7,
  ],
  [
    'pizza-rolls',
    'pizzabrötchen|pizza rolls|pizza buns|pizzaschnecken',
    at(16, 20, .62, pizzaPie(dots([[19, 16], [29, 26]], 4.5, red, 2.5))) +
    at(31, 28, .62, pizzaPie(dots([[19, 16], [29, 26]], 4.5, red, 2.5))),
  ],
  [
    'pizza-baguette',
    'pizzabaguette|pizza baguette|pizza baguettes|bistro baguettes',
    frozenRoll(pepperoni),
    -5,
  ],
  [
    'garlic-bread',
    'knoblauchbaguette|garlic bread|knoblauchbrot|knoblauch baguette|garlic baguette',
    frozenRoll(garlic),
    6,
  ],
  [
    'herb-baguette',
    'kräuterbaguette|herb baguette|kräuterbrot|kräuter baguette|kräuterbutterbaguette',
    frozenRoll(herb()),
    9,
  ],
  [
    'lasagna',
    'lasagne|lasagna|lasagne bolognese|veggie lasagne|lasagne al forno',
    chunk(straw, wood, cream) + line('M7 23h21m-21 8h21m5-9 7-5m-6 12 6-5', red, 3) +
    at(33, 14, .46, herb()),
    -9,
  ],
  [
    'spring-rolls',
    'frühlingsrolle|spring rolls|frühlingsrollen|spring roll|egg rolls|mini frühlingsrollen',
    box(6, 11, 35, 13, 6, straw) + box(6, 24, 35, 13, 6, tan) +
    line('M11 15l11 8 11-11m-21 16 13 7 9-8', wood, 2.8) +
    oval(36, 30, 6, 6, cream, 2.2) + dots([[34, 32], [38, 28]], 1.9, green),
    -17,
  ],
  [
    'chips',
    'pommes|fries|pommes frites|french fries|ofenkartoffeln pommes|pommes frittes|pommes-frites',
    fries(),
    -8,
  ],
  [
    'wedges',
    'wedges|potato wedges|kartoffelspalten|kartoffelwedges|country potatoes|kartoffelecken',
    wedges(straw),
    7,
  ],
  ['croquettes', 'kroketten|croquettes|krokette|kartoffelkroketten', rolls(gold), -8],
  [
    'hash-browns',
    'rösti|hash browns|röstis|kartoffelrösti|hash brown',
    at(19, 18, .77, fritter(straw), -7) + at(29, 30, .82, fritter(gold), 6),
  ],
  [
    'potato-pancakes',
    'kartoffelpuffer|potato pancakes|reibekuchen|reiberdatschi|latkes',
    pancakes(gold),
    -13,
  ],
  [
    'breaded-fish',
    'backfisch|battered fish|fried fish|fish in batter|fish in beer batter|fisch im backteig|fisch im bierteig',
    fillet(gold, wood) + at(33, 15, .53, citrus(straw, gold)),
    -8,
  ],
  [
    'fish-fingers',
    'fischstäbchen|fish fingers|fish sticks|fischstaebchen|fish finger|fischstäbchen tiefgekühlt|fischstäbchen, tiefgekühlt|tk fischstäbchen|tiefkühl fischstäbchen|fischstäbchen tk|frozen fish sticks|frozen fish fingers',
    tray(blue, rolls(orange)),
    -9,
  ],
  [
    'baked-fish',
    'schlemmerfilet|crusted fish fillet|schlemmerfilets|fischfilet bordelaise',
    tray(sky, fillet(straw, cream) + dots([[16, 21], [23, 14], [33, 24]], 2.5, olive)),
    8,
  ],
  ['frozen-fish', 'tiefkühlfisch|frozen fish|tk fisch|tk fischfilet', cold(sky, fish(navy)), -6],
  [
    'frozen-herbs',
    'tiefkühlkräuter|frozen herbs|tk kräuter|gefrorene kräuter|tk-kräutermischung',
    tray(leaf, herb()) + snowSeal,
    8,
  ],
  [
    'frozen-veg',
    'tiefkühlgemüse|frozen vegetables|tk gemüse|mischgemüse|tiefkühl gemüse|gefrorenes gemüse|tk-gemüsemischung',
    cold(cream, greens),
    7,
  ],
  [
    'frozen-spinach',
    'tiefkühlspinat|frozen spinach|tk spinat|tk blattspinat|spinat tk',
    cold(lime, mintLeaf(green)),
    -8,
  ],
  [
    'creamed-spinach',
    'rahmspinat|creamed spinach|spinat mit sahne',
    caseBox(leaf, green, curls(cream)) + at(35, 27, .42, mintLeaf()),
    -12,
  ],
  [
    'sweet-fries',
    'Süßkartoffelpommes|Sweet potato fries|süßkartoffel pommes|süßkartoffelfritten|süßkartoffelsticks|sweet potato chips|sweet potato wedges|tk süßkartoffelpommes',
    cold(straw, fries(berry, orange)),
    7,
  ],
  [
    'dry-ice',
    'Trockeneis|Dry ice|trocken eis|dry ice pellets',
    at(23, 30, .97, chunk(snow, steel, paper)) +
    line('M12 17q8-2 2-10M22 16q-5-5 1-12m10 11q5-4 0-8', blue, 3.8),
    6,
  ],
  [
    'frozen-peas',
    'tiefkühlerbsen|frozen peas|tk erbsen|erbsen tk|gefrorene erbsen',
    cold(lime, peas(green)),
    8,
  ],
  [
    'peas',
    'erbse|peas|erbsen|pea|gartenerbsen|green peas|erbsen frisch',
    at(24, 24, .87, peas(leaf)),
    -13,
  ],
  [
    'edamame',
    'edamame|edamame beans|sojabohnen|soybeans',
    at(20, 20, .82, snap, -8) + at(28, 29, .73, snap, 11),
  ],
  ['vegetable-pan', 'gemüsepfanne|mixed vegetable skillet|pfannengemüse|gemüse mix', pan(greens), -6],
  [
    'stir-fry',
    'wokgemüse|stir fry vegetables|wok gemüse|asiagemüse|asia gemüse|stir fry mix',
    pan(at(22, 17, .75, noodles) + at(17, 21, .46, pepper())),
    6,
  ],
  [
    'butter-vegetables',
    'buttergemüse|buttered vegetables|gemüse mit butter',
    salad(leaf, straw, dots([[15, 17], [23, 20], [32, 14]], 4.1, orange, 1.7)) +
    at(28, 14, .5, chunk(straw, gold, cream)),
    7,
  ],
  [
    'mixed-veg',
    'kaisergemüse|broccoli vegetable mix|kaiser gemüse|kaiser mischung',
    sack(cream, leaf, broccoli) + at(35, 28, .48, pepper(orange)),
    6,
  ],
  [
    'frozen-berries',
    'tiefkühlbeeren|frozen berries|tk beeren|beeren tk|gefrorene beeren|tk beerenmix|tk beerenmischung|beerenmischung tk|tk waldbeeren|gefrorene beerenmischung|frozen mixed berries|mixed frozen berries',
    cold(blush, berries),
    -7,
  ],
  [
    'ice-cubes',
    'eiswürfel|ice cubes|ice|eiswürfelbeutel|bag of ice|crushed ice',
    at(18, 18, .72, chunk(sky, blue, snow), -12) + at(30, 30, .67, chunk(blue, teal, sky), 16),
  ],
  ['ice-cream', 'eis|ice cream|eiscreme|speiseeis|gelato|eiskrem|icecream|sahneeis', ice(pink), -14],
  ['strawberry-ice', 'erdbeereis|strawberry ice cream|erdbeer eis', tub(blush, pink, strawberry), -7],
  [
    'chocolate-ice',
    'schokoeis|chocolate ice cream|schokoladeneis|schoko eis',
    sundae(brown) + at(28, 23, .52, chips),
    6,
  ],
  [
    'vanilla-ice',
    'vanilleeis|vanilla ice cream|vanille eis',
    sundae(cream) + dots([[24, 18], [29, 12], [32, 26], [14, 20]], 1.45, brown),
    -6,
  ],
  ['sorbet', 'sorbet|sorbet|zitronensorbet|fruchteis', sundae(straw) + at(33, 12, .48, lemon), 9],
  ['ice-cake', 'eistorte|ice cream cake|eistorten', cake(blush, pink, paper) + snowSeal, -10],
  ['ice-lolly', 'stieleis|ice lollies|eis am stiel|ice lolly|popsicles|popsicle', lolly(pink, red), 15],
  [
    'freeze-pop',
    'wassereis|freeze pops|eis am stiel frucht|ice pops|ice pop',
    at(17, 24, .83, lolly(straw, orange), -15) + at(32, 24, .85, lolly(sky, leaf), 9),
  ],
  [
    'choc-ice',
    'schoko stieleis|chocolate ice cream bar|magnum|eis am stiel schoko',
    lolly(tan, brown) + dots([[17, 20], [28, 14], [22, 10], [30, 24], [19, 28]], 1.75, cream),
    -17,
  ],
  [
    'steamed-dumplings',
    'dampfnudeln|steamed dumplings|dampfnudel',
    bowl(straw, tan) + puff(cream) + line('M14 15q4-6 9-6', paper, 3),
    -5,
  ],
  [
    'yeast-dumpling',
    'germknödel|yeast dumpling|germknödel mit mohn',
    bowl(cream, straw) + puff(tan) +
    dots([[24, 10], [17, 14], [21, 18], [29, 15], [15, 19], [31, 19]], 1.75, slate),
    7,
  ],
  [
    'torn-pancake',
    'kaiserschmarrn|torn pancakes|kaiserschmarren',
    plate(
      straw,
      at(15, 17, .65, chunk(straw, wood, tan), 14) + at(32, 25, .64, chunk(straw, tan, cream), -9),
    ) +
    dots([[14, 17], [19, 25], [31, 28], [33, 22]], 2.3, brown),
    9,
  ],
];
