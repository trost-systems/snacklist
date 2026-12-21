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
  green,
  grey,
  ink,
  leaf,
  line,
  mint,
  navy,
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
import { grain } from './vessels.mjs';

// Leave handles clear at 32 px. Working ends sit up, the grip below.
export const handle = (colour, y = 22) => box(20, y, 8, 43 - y, 3, colour) + dot(24, 38, 1.55);
export const spoon = (colour = steel) =>
  handle(colour, 19) + oval(24, 15, 10, 11, colour) +
  line('M19 16q0-5 5-6', cream, 2.4);
export const fork = (colour = steel) =>
  handle(colour, 19) + path('M15 5v10q0 8 9 8t9-8V5', colour) +
  line('M15 13h18M21 5v7m6-7v7', ink, 2.6);
export const knife = (colour = brown) =>
  handle(colour, 25) + path('M20 5V27H33Q35 8 20 5Z', grey) +
  line('M23 23h6', paper, 3);
export const stockpot = (body, top) =>
  path('M10 19q-7-2-6 7h7m27-7q8-2 6 7h-7', steel) +
  path('M9 15h30v18q0 7-7 7H16q-7 0-7-7Z', body) +
  box(19, 6, 10, 8, 3, slate) + box(7, 12, 34, 7, 3, top) + line('M15 25v6', paper, 3.8);
export const fryingPan = (body = slate, grip = wood) =>
  path('M20 20 37 6q6-3 6 4L29 27Z', grip) +
  dot(19, 28, 15, body, 2.5) + dot(19, 28, 10, steel, 2.1) + line('M13 29q0-5 6-6', sky, 2.3);
const board = (body) => box(7, 6, 34, 36, 6, body) + box(15, 10, 18, 6, 3, paper, 2.2);
const woodgrain = line('M14 23l7 4m-9 2 7 4m14-12-7 9m7-2-6 8', wood, 2.5);
const tray = (colour, inner) =>
  box(6, 9, 36, 31, 5, colour) + box(10, 13, 28, 23, 3, inner) + line('M14 29V17h9', paper, 2.6);
const potBowl = (colour, inside) =>
  path('M5 18q3 21 19 21t19-21Z', colour) + oval(24, 17, 19, 7, inside) +
  line('M13 27l5 5', cream, 3.4);
const saucer = (colour, inside) =>
  dot(24, 24, 19, colour, 2.6) + dot(24, 24, 13, inside, 2.2) + line('M16 23q1-5 5-6', paper, 3);
const strainer = (holes) => dots(holes, 2.1, slate);
const scraper = (blade, grip) => handle(grip) + path('M9 5h30L32 24H16Z', blade);
const server = (colour) =>
  handle(colour) + path('M24 4 38 25H10Z', steel) + line('M24 13l-6 8', sky, 2.8);
const flat = (blade, grip) => handle(grip) + box(12, 5, 24, 20, 3, blade);
const slots = line('M18 10v10m6-10v10m6-10v10', slate, 2.6);
const tongs = (colour, tip, tilt = -14) =>
  at(
    24,
    25,
    .925,
    path('M14 8l6 29q3 12 9 0l6-29h-6l-5 21-4-21Z', steel) +
      path('M16 21 9 9l2-4 9 1 1 13ZM29 20 28 7l9-2 2 5-6 11Z', colour) + tip,
    tilt,
  );
const brush = (hue, colour) =>
  handle(colour) + box(12, 5, 24, 20, 3, hue) +
  path('M12 17h24v7H12Z', grey) + line('M19 5v8m5-8v8m6-8v8');
const press = (blade, grip) =>
  handle(grip) + path('M12 8h24l-4 18H16Z', blade) + line('M15 17l18-4', ink, 3.5);
const patty = (outer, inner) =>
  path('M6 22q0 16 6 16h24q6 0 6-16Z', outer) + oval(24, 20, 18, 10, inner) +
  oval(24, 21, 12, 5, outer, 1.9);
const mat = (colour) =>
  path('M4 13h34l5 24H10Z', colour) + box(6, 11, 11, 27, 5, colour) +
  oval(11, 13, 5, 4, paper, 2.2);
const ridges = line('M13 31v4m5-3v4m11-4v4m6-5v4', slate, 2.8);

export const kitchen = [
  [
    'knife',
    'küchenmesser|kitchen knife|messer|knife|knives|gemüsemesser|kochmesser|chef knife',
    knife(),
    29,
  ],
  [
    'cutlery',
    'besteck|cutlery|besteckset|flatware|silverware',
    at(14, 24, .92, fork(), -7) + at(32, 23, .9, spoon(), 7),
  ],
  ['spoon', 'löffel|spoon|esslöffel|teelöffel|spoons|tablespoon|teaspoon', spoon(), -18],
  ['fork', 'gabel|fork|gabeln|forks', fork(), 18],
  [
    'wooden-spoon',
    'kochlöffel|wooden spoon|holzlöffel|holzkochlöffel|rührlöffel|wood spoon',
    spoon(tan) + line('M22 20l5-8', wood, 3),
    28,
  ],
  [
    'chopsticks',
    'holzstäbchen|chopsticks|essstäbchen|holzstäbchen set',
    turn(16, path('M10 6h6l6 36h-4Zm17 0h6l-5 36h-3Z', tan) + line('M12 12h4m11 1h5', red, 3)),
  ],
  ['pan', 'pfanne|frying pan|pfannen|bratpfanne|skillet|fry pan|pan', fryingPan(), 3],
  [
    'pot',
    'topf|saucepan|töpfe|kochtopf|kochtöpfe|cooking pot|stockpot|saucepans',
    stockpot(coral, red),
    -6,
  ],
  [
    'lid',
    'deckel|pot lid|topfdeckel|pfannendeckel|lid',
    box(18, 9, 12, 9, 4, slate) + path('M7 32Q8 16 23 16q16 0 18 16Z', sky) +
    box(4, 29, 40, 7, 3, grey) + line('M15 25l5-4', paper, 3),
    -14,
  ],
  [
    'roaster',
    'bräter|roasting pan|gusseisenbräter|roaster',
    box(4, 20, 40, 9, 3, steel) + box(8, 10, 32, 28, 7, slate) + box(12, 14, 24, 20, 5, grey) +
    line('M18 18v12m6-12v12m6-12v12', steel, 3),
    -12,
  ],
  [
    'bowl',
    'schüssel|mixing bowl|schüsseln|schale|salatschüssel|rührschüssel|bowl|bowls',
    potBowl(blue, snow),
    -8,
  ],
  [
    'wood-bowl',
    'holzschüssel|wooden bowl|holzschale',
    potBowl(wood, tan) + line('M21 33l9-2m-5-4 10-2', brown, 2.4),
    9,
  ],
  ['dinner-plate', 'teller|plates|dinner plates|plate|essteller|speiseteller', saucer(sky, snow), -6],
  [
    'wood-plate',
    'holzteller|wooden plate|holzteller set',
    saucer(wood, tan) + line('M27 16l-6 13m11-9-5 11', wood, 2.8),
    8,
  ],
  [
    'chopping-board',
    'schneidebrett|cutting board|schneidbrett|brettchen|brett|chopping board|küchenbrett|schneidebretter',
    board(mint) + at(27, 25, .75, knife(slate), 42),
    -10,
  ],
  [
    'wood-board',
    'holzbrett|wooden board|holzschneidebrett|wooden cutting board',
    board(tan) + woodgrain,
    12,
  ],
  [
    'breakfast-board',
    'frühstücksbrett|breakfast board|frühstücksbrettchen',
    box(5, 12, 38, 24, 4, tan) + at(25, 24, .51, grain(cream)),
    -16,
  ],
  [
    'rolling-pin',
    'nudelholz|rolling pin|teigrolle|teigroller|wellholz',
    at(
      24,
      24,
      1,
      box(4, 20, 40, 8, 4, wood) + box(11, 13, 26, 22, 4, tan) +
        line('M15 18h16', cream, 3.1),
      -44,
    ),
  ],
  [
    'spatula',
    'spatel|spatula|silikonspatel|küchenspatel',
    handle(tan) + path('M13 4h15q9 0 9 11v9H13Z', coral) + line('M18 10v8', pink, 3),
    -17,
  ],
  [
    'turner',
    'pfannenwender|turner|pfannenspachtel|wender|slotted spatula',
    flat(grey, wood) + slots,
    21,
  ],
  [
    'scraper',
    'schaber|scraper|teigspachtel|teigschaber|teigkarte|dough scraper',
    scraper(sky, navy) + line('M13 9h20', paper, 3.2),
    -10,
  ],
  [
    'grill-scraper',
    'grillspachtel|grill spatula|burgerwender|barbecue spatula',
    at(
      22,
      25,
      .94,
      scraper(steel, brown) + strainer([[17, 13], [25, 13], [31, 13], [22, 19], [27, 19]]),
      15,
    ),
  ],
  [
    'cake-server',
    'kuchenschaufel|cake server|tortenschaufel|tortenheber|kuchenheber|cake slice server',
    server(berry),
    28,
  ],
  [
    'tenderiser',
    'fleischhammer|meat tenderizer|fleischklopfer|meat mallet',
    handle(wood, 15) + box(8, 8, 32, 16, 2, grey) + line('M14 8v16m19-16v16M38 12h4m-4 6h4'),
    -22,
  ],
  ['cheese-plane', 'käsehobel|cheese slicer|käseschneider|cheese plane', press(grey, brown), -16],
  [
    'truffle-slicer',
    'trüffelhobel|truffle slicer|trüffelschneider',
    press(slate, tan) + box(11, 17, 27, 5, 2, grey),
    15,
  ],
  [
    'mandoline',
    'gemüsehobel|mandoline|gurkenhobel|küchenhobel|gemüseschneider|vegetable slicer',
    box(11, 5, 26, 38, 4, teal) + box(15, 9, 18, 30, 3, sky) + path('M16 25l17-9v7l-17 9Z', grey) +
    line('M18 13h10'),
    16,
  ],
  ['pastry-brush', 'backpinsel|pastry brush|kuchenpinsel|kitchen brush', brush(straw, wood), 25],
  ['silicone-brush', 'silikonpinsel|silicone brush|silikonbackpinsel', brush(coral, sky), -18],
  [
    'grill-brush',
    'grillpinsel|basting brush|barbecue brush',
    brush(wood, slate) + line('M17 21h14', red, 2.3),
    -28,
  ],
  ['tongs', 'küchenzange|kitchen tongs|servierzange|serving tongs|tongs', tongs(slate, '')],
  [
    'pasta-tongs',
    'pastazange|pasta tongs|spaghettizange|spaghetti tongs',
    tongs(sky, line('M11 7l-3-3m8 3-2-3m19 4 1-4m3 4 3-3', ink, 2.6), 7),
  ],
  ['ice-tongs', 'eiswürfelzange|ice tongs|eiszange', tongs(grey, box(17, 7, 14, 13, 2, sky), 10)],
  [
    'asparagus-tongs',
    'spargelzange|asparagus tongs',
    tongs(leaf, path('M9 14l-2-5 5-4 4 4m19 0 3-4 3 6-6 4Z', green), -8),
  ],
  [
    'bread-tongs',
    'brotzange|bread tongs|brötchenzange',
    tongs(tan, line('M11 12l6 3m14-3 5-3', wood, 2.8), 17),
  ],
  [
    'pastry-tongs',
    'gebäckzange|pastry tongs|kuchenzange|cake tongs',
    tongs(pink, dots([[15, 11], [33, 11]], 3.8, paper, 1.9), -14),
  ],
  [
    'sugar-tongs',
    'zuckerzange|sugar tongs|zuckerwürfelzange',
    box(17, 24, 13, 13, 2, snow) + turn(180, tongs(tan, '', -9)),
    5,
  ],
  [
    'bbq-tongs',
    'grillzange|bbq tongs|grill tongs|barbecue tongs',
    tongs(red, dots([[16, 13], [33, 13]], 2.2, steel, 1.8), 17),
  ],
  [
    'salad-tongs',
    'salatzange|salad tongs|salatbesteck|salad servers',
    at(16, 23, .88, spoon(leaf), -14) + at(30, 24, .88, fork(green), 15),
  ],
  [
    'baking-tin',
    'backform|baking tin|backformen|königskuchenform|kastenform|loaf tin',
    tray(slate, steel),
    -13,
  ],
  [
    'cake-tin',
    'kuchenform|cake tin|gugelhupfform|ringform|bundt pan|cake pan',
    patty(slate, grey) + oval(24, 19, 6, 7, steel),
    -13,
  ],
  [
    'springform',
    'springform|springform pan|springform klein|springform tin',
    patty(grey, steel) + box(30, 23, 12, 10, 1, tan),
    11,
  ],
  [
    'baking-dish',
    'auflaufform|baking dish|lasagneform|casserole dish',
    box(4, 18, 40, 12, 4, teal) + tray(mint, paper),
    8,
  ],
  [
    'muffin-tray',
    'muffinform|muffin tin|muffinblech|muffin tray|muffin pan',
    box(5, 10, 38, 28, 4, steel) +
    dots([[12, 18], [24, 18], [36, 18], [12, 30], [24, 30], [36, 30]], 4.7, slate, 2.1),
    -13,
  ],
  [
    'ice-tray',
    'Eiswürfelform|Ice cube tray|eiswürfelbehälter|eiswürfelformen|eiswürfel form|eiswürfelschale|eiswürfelbereiter|eiswürfel silikonform|ice tray|ice trays|ice cube trays|ice mould|ice cube mold',
    box(5, 12, 38, 24, 4, blue) + box(9, 16, 30, 16, 2, sky) + line('M9 24h30M19 16v16m10-16v16'),
    -18,
  ],
  [
    'silicone-mould',
    'silikonform|silicone mould|silikonformen|silicone mold',
    box(6, 9, 36, 30, 6, pink) + dots([[16, 18], [32, 18], [16, 31], [32, 31]], 5, berry, 2.2),
    10,
  ],
  [
    'paper-case',
    'förmchen|cupcake cases|muffinförmchen|muffinpapier|cupcake liners|baking cups',
    patty(pink, blush) + ridges,
    -8,
  ],
  [
    'baking-mat',
    'backmatte|baking mat|silikonmatte|silicone mat',
    mat(coral) + line('M25 19v12m8-12v12m-13-6h17', paper, 2.5),
    12,
  ],
  [
    'silicone-cover',
    'silikonhülle|silicone cover|silikondeckel',
    saucer(mint, teal) + box(34, 20, 10, 8, 3, mint),
    13,
  ],
];
