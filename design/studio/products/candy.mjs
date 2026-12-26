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
  ink,
  leaf,
  line,
  mint,
  navy,
  orange,
  paper,
  path,
  pink,
  red,
  sky,
  slate,
  straw,
  tan,
  teal,
  turn,
  wood,
} from './ink.mjs';

import { caseBox, flake, heart, packet, shine, tin, twist } from './vessels.mjs';
import { mintLeaf } from './herbs.mjs';
import { strawberry } from './fruit.mjs';

export const gummy = (colour = red) =>
  dots([[14, 9], [33, 9]], 5.8, colour, 2.4) +
  path('M17 25Q3 21 5 31q2 5 7 2l-1 6q1 10 13 1c4 4 15 7 13-7 12 4 6-14-6-8Z', colour) +
  dot(24, 16, 11, colour, 2.6) + dots([[20, 14], [28, 14]], 1.6) + dot(24, 20, 2.2, brown);
export const lollipop = (top, inside) =>
  line('M24 24v19', ink, 6.6) + line('M24 24v19', cream, 2.4) +
  dot(24, 19, 15, top, 2.5) + line('M34 14c-7-13-26 0-19 10s18 2 14-6q-4-5-7 1', inside, 3.8);
export const coil = (colour, swirl) =>
  dot(24, 24, 18, colour, 2.7) +
  line('M20 24q5 7 9 0c3-13-19-9-15 4 3 11 22 9 21-4q0-13-14-13', swirl, 3.3);
const chew = (body, cap) =>
  box(7, 11, 34, 26, 4, body) + box(7, 11, 34, 9, 3, cap) +
  box(12, 24, 12, 8, 4, paper, 2) + box(25, 24, 11, 8, 4, paper, 2);
const sleeve = (body) =>
  box(5, 14, 38, 19, 7, body) + line('M12 15v17m24-17v17') +
  line('M17 19h11', paper, 3.2);
const softChew = (body, band) => turn(9, twist(body, band)) + at(25, 34, .56, twist(band, paper), -8);
const gummyWorm = (a, b) =>
  line('M9 33Q4 5 25 24T39 13', ink, 12) +
  line('M9 33Q4 5 25 24T39 13', a, 7.4) + line('M9 33Q4 5 25 24', b, 7.4);
const mintSweet = dot(24, 24, 18, paper, 3.2) + dot(24, 24, 8, sky, 3.2);
const fruitGum = heart(pink) + dots([[17, 17], [29, 17]], 4, blush);
const liquorice = (colour) =>
  box(8, 7, 32, 34, 4, slate) + path('M8 16h32v8H8Zm0 13h32v6H8Z', colour, 2.3);
const stick = path('M20 42V19C19-3 42 1 43 14q0 11-9 5-2-10-5 0v23Z', paper) +
  path('M20 25l9-5v7l-9 4Zm0 10 9-5v7l-9 4ZM22 8l8-4 3 9-5 5ZM35 5q6 2 7 8h-8Z', red, 1.9);
const drop = (colour) => box(6, 7, 36, 35, 11, colour, 3.5) + line('M14 20q0-6 7-6', cream, 3.8);
const drops = (a, b, c) =>
  at(14, 29, .54, drop(a), 9) + at(32, 28, .56, drop(b), -9) + at(22, 14, .53, drop(c), 12);
const sugar = path('M8 9q6-7 11 0 7-8 12 0 8-7 11 4t-9 17q-2 16-18 7c-12 0-12-19-7-28Z', blush);
export const candy = [
  [
    'sweets',
    'süßigkeiten|sweets|candy|naschzeug|süßes|süßigkeit|candies',
    at(18, 16, .72, twist(pink, paper), 18) + at(30, 31, .7, twist(blue, paper), -17),
  ],
  [
    'boiled-sweets',
    'bonbon|boiled sweets|bonbons|zuckerl|hard candy',
    at(24, 24, .94, twist(red, cream), -17),
  ],
  ['lollipop', 'lolli|lollipops|lollipop|lutscher|lollis|sucker', lollipop(coral, paper), 16],
  ['candy-cane', 'zuckerstange|candy canes|zuckerstangen|candy cane', at(16, 25, .94, stick, 26)],
  [
    'candy-floss',
    'zuckerwatte|cotton candy|candy floss',
    path('M14 21h20L25 44Z', paper) + at(23, 19, .78, sugar) + line('M13 21q-3-7 4-9', paper, 3.5),
    12,
  ],
  [
    'foam-sweets',
    'schaumzucker|foam sweets|schaummäuse|schaumzuckerware|schaumgummi',
    at(16, 18, .61, sugar, -6) + at(31, 30, .67, sugar, 13),
  ],
  [
    'gummy-bears',
    'gummibärchen|gummy bears|gummibären|gummibär|gummibaeren|gummy bear|gummi bears|gummibärli',
    at(24, 23, .94, gummy(), -8),
  ],
  [
    'gold-bears',
    'goldbären|gold bears|goldbär|goldbärchen|haribo|haribo goldbären|goldbaeren',
    packet(straw, gold, gummy(red)),
    -9,
  ],
  [
    'fruit-gums',
    'fruchtgummi|fruit gums|fruchtgummis|gummi|wine gums|gummis|weingummi|weingummis|kaubonbons',
    drops(red, orange, leaf),
    5,
  ],
  [
    'fruit-roll',
    'fruchtschnecke|fruit roll|fruchtschnecken|fruit roll ups|fruchtrolle',
    coil(berry, blush),
    -7,
  ],
  [
    'sour-tongue',
    'saure zunge|sour belts|saure zungen|saure streifen|hitschler|hitschies',
    box(9, 7, 16, 34, 5, pink) + box(23, 7, 16, 34, 5, blue) +
    dots([[14, 15], [19, 27], [30, 22], [34, 33]], 2, paper),
    13,
  ],
  [
    'sour-worms',
    'saure würmer|gummy worms|trolli|gummiwürmer|saure glühwürmchen|sour worms',
    gummyWorm(leaf, red),
    -11,
  ],
  [
    'soft-gummies',
    'vegetarische fruchtgummis|veggie gummies|katjes|vegetarisches fruchtgummi|vegane gummibärchen',
    packet(pink, leaf, fruitGum),
    9,
  ],
  ['fruit-chew', 'kaubonbon|fruit chew|maoam|maoam bloxx|kaumasse', softChew(gold, green), -10],
  [
    'berry-chew',
    'fruchtkaubonbon|berry chews|mamba|fruchtkaubonbons',
    caseBox(leaf, straw, strawberry),
    -14,
  ],
  [
    'liquorice',
    'lakritz|liquorice|lakritze|licorice|lakritzmischung',
    at(22, 21, .78, liquorice(cream), -17) + at(27, 30, .68, liquorice(pink), 7),
  ],
  [
    'liquorice-roll',
    'lakritzschnecke|licorice wheel|lakritzschnecken|lakritze schnecken|liquorice wheel',
    coil(ink, slate),
    11,
  ],
  [
    'liquorice-root',
    'süßholz|liquorice root|süßholzwurzel|licorice root',
    box(12, 5, 10, 37, 5, brown) + box(25, 9, 10, 33, 5, wood) + line('M17 10v19m13-9v13', tan, 2.7),
    25,
  ],
  [
    'salmiak',
    'salmiak|salty liquorice|salzlakritz|salmiakpastillen|salmiaklakritz',
    box(9, 8, 30, 33, 5, slate) + at(24, 24, .56, shine(paper)),
    20,
  ],
  [
    'smart-candies',
    'schokolinsen|candy coated chocolate|smarties|schokoladenlinsen|m&ms|m&m’s',
    dots([[12, 24], [30, 34]], 7.8, red, 2.2) + dot(34, 17, 8, sky, 2.4) + dot(19, 12, 7, leaf, 2.4) +
    dot(17, 35, 7, straw, 2.4),
    -6,
  ],
  ['gum', 'kaugummi|chewing gum|kaugummis|gum|chewing gums', chew(mint, teal), -11],
  [
    'icy-gum',
    'mentholkaugummi|menthol gum|airwaves|menthol kaugummi',
    caseBox(blue, navy, flake(paper)),
    11,
  ],
  [
    'bubble-gum',
    'kaugummiband|bubble gum|hubba bubba|kaugummi band|bubblegum',
    tin(pink, red, coil(pink, paper)),
    8,
  ],
  [
    'mint-gum',
    'minzkaugummi|mint gum|mint chewing gum|peppermint gum|pfefferminzkaugummi|minz kaugummi|spearmint gum|wrigleys|wrigley’s|spearmint|extra professional',
    caseBox(paper, sky, mintLeaf()),
    -14,
  ],
  [
    'breath-mints',
    'minzpastillen|breath mints|pfefferminzbonbons|minzbonbons|mints|pfefferminzpastillen',
    at(17, 22, .75, mintSweet) + at(31, 27, .7, mintSweet) + at(30, 13, .44, mintLeaf()),
  ],
  [
    'pocket-mints',
    'minzdragées|mini mints|tic tac|tictac|tic tacs',
    box(11, 7, 26, 36, 4, sky) + box(11, 5, 26, 12, 4, green) +
    [16, 24, 32].map((x) => box(x - 3, 21, 6, 14, 3, paper, 1.9)).join(''),
    -11,
  ],
  [
    'mint-roll',
    'pastillenrolle|mint roll|mentos|mint candies',
    sleeve(sky) + at(15, 26, .42, mintSweet) + at(29, 31, .45, mintSweet),
    -18,
  ],
  [
    'herbal-drops',
    'kräuterbonbons|herbal drops|ricola|hustenbonbons|cough drops|throat lozenges',
    caseBox(straw, gold, mintLeaf(green)) + at(34, 14, .43, drop(gold), 13),
    -8,
  ],
];
