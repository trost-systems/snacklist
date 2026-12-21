import {
  at,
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
  leaf,
  lime,
  line,
  mint,
  mirror,
  olive,
  orange,
  paper,
  path,
  red,
  rust,
  tan,
  violet,
  wood,
} from './ink.mjs';

import { grain, packet, sack, twist } from './vessels.mjs';
import { hazel, peanut } from './breakfast.mjs';
import { chili } from './vegetables.mjs';
import { swiss } from './cheeses.mjs';
import { cookie, cracker } from './snacks.mjs';
import { prawn } from './seafood.mjs';
import { herb, mintLeaf, parsley } from './herbs.mjs';
import { almond, trio } from './nuts.mjs';
import { greenChili } from './seasoning.mjs';
const nut = (colour) => dot(24, 24, 17, colour, 3.8) + line('M13 21q4-8 12-8', paper, 3.8);
const shell = path('M20 6Q33 5 41 22q4 21-19 20T5 18Z', brown, 3.2) +
  path('M6 22q17 13 34 8-12 21-31 6Z', tan, 2.6) + line('M13 17l7-4', wood, 3.3);
const morel = path('M17 25h13l4 14q1 6-17 4Z', cream) +
  path('M10 26Q8 3 23 5q15 0 15 21c-6 9-28 9-28 0Z', wood) +
  dots([[23, 12], [17, 18], [29, 18], [22, 23], [32, 26], [15, 26]], 3, brown);
const fig = path('M17 5 29 7q0 11 8 14 17 20-12 22Q-3 41 9 23q12-10 8-18Z', tan, 3.3) +
  line('M24 18v19m6-13 3 10m-16-9-3 8', brown, 2.8);
const chervil = line('M25 42 17 10m7 23 10-17m-11 13L9 18', green, 3.5) +
  at(11, 18, .46, parsley, -46) + at(19, 12, .46, parsley) + at(34, 17, .59, parsley, 32);
const slices = dots([[16, 24], [31, 14], [32, 33]], 10, green, 3.3) +
  dots([[16, 24], [31, 14], [32, 33]], 5, lime, 2.3);
const leafSnack = at(16, 16, .69, parsley, -35) + at(32, 16, .63, parsley, 30) +
  at(24, 31, .74, mintLeaf(green), 65);
const chocolate = box(6, 6, 36, 36, 3, brown) + line('M18 7v34m12-34v34M7 18h34M7 30h34') +
  dots([[12, 12], [24, 12], [12, 24], [24, 24], [36, 12]], 2.5, tan) + path('M6 33 42 15v27H6Z', green) +
  path('M6 29 42 12v5L6 35Z', paper, 2.1) + at(31, 32, .42, hazel);
export const snacking = [
  [
    'mixed-candy',
    'Bunte Tüte|Mixed sweets|gemischte süßigkeiten|süßigkeiten mix|naschtüte|bonbonmischung|bonbon mix|süßigkeiten mischung|pick and mix|candy mix|assorted candy|mixed candy',
    at(19, 14, .67, twist(violet, blush), -7) + at(29, 23, .66, twist(gold, red), 22) +
    at(21, 33, .7, twist(mint, paper), -12),
  ],
  [
    'nut-chocolate',
    'Nussschokolade|Hazelnut chocolate|nuss schokolade|schokolade mit nüssen|schokolade nuss|schokolade mit ganzen nüssen|haselnussschokolade|schokolade haselnuss|vollnuss|ritter sport nuss|ritter sport voll nuss|ritter sport ganze nuss|ritter sport vollnuss|milka ganze haselnüsse|whole nut chocolate|chocolate with nuts|nut chocolate|hazelnut chocolate bar',
    chocolate,
    -8,
  ],
  [
    'prawn-crackers',
    'Krabbenchips|Prawn crackers|krupuk|krupuk chips|kroepoek|krabben chips|garnelenchips|shrimps chips|shrimp chips|prawn chips|shrimp crackers',
    packet(cream, coral, prawn()),
    7,
  ],
  [
    'kale-crisps',
    'Grünkohlchips|Kale chips|grünkohl chips|kale crisps|kale snacks',
    packet(lime, olive, leafSnack),
    -8,
  ],
  [
    'cheese-crackers',
    'Käsecracker|Cheese crackers|käse cracker|käsekräcker|käsegebäck|cheddar crackers|cheese biscuits|cheesy crackers',
    at(18, 19, .76, cracker, -15) + at(29, 28, .8, swiss, 10),
  ],
  [
    'wasabi-nuts',
    'Wasabinüsse|Wasabi nuts|wasabi nüsse|wasabinuss|wasabi erdnüsse|wasabierdnüsse|wasabi peanuts|wasabi coated nuts',
    sack(lime, green, trio(nut(leaf))),
    -7,
  ],
  [
    'macadamia',
    'Macadamianüsse|Macadamias|macadamia|macadamias|macadamia nüsse|macadamianuss|macadamia nuts|macadamia nut|macadamianüsse gesalzen',
    at(17, 17, .67, shell, -6) + at(32, 18, .63, nut(cream)) + at(24, 31, .71, nut(cream), 11),
  ],
  [
    'chestnut',
    'Maronen|Chestnuts|marone|maroni|marroni|esskastanien|esskastanie|edelkastanien|kastanien|maronen gegart|chestnut|sweet chestnuts|roasted chestnuts',
    at(17, 18, .74, shell, -18) + at(30, 30, .76, shell, 12),
  ],
  [
    'chilli-nuts',
    'Chilinüsse|Chilli nuts|chili nüsse|chili erdnüsse|chili peanuts|chili nuts|chilli peanuts',
    packet(orange, rust, peanut + at(32, 30, .69, chili)),
    -9,
  ],
  [
    'spiced-nuts',
    'Gewürznüsse|Spiced nuts|gewürz nüsse|würzige nüsse|gewürzte nüsse|salzige nüsse|roasted spiced nuts|seasoned nuts',
    packet(tan, brown, almond + at(31, 19, .75, herb())),
    8,
  ],
  [
    'figs-dried',
    'Trockenfeigen|Dried figs|getrocknete feigen|feigen getrocknet|getrocknete feige|softfeigen|soft feigen|dried fig',
    at(16, 19, .73, fig, -15) + at(31, 28, .73, fig, 21),
  ],
  [
    'morel',
    'Morcheln|Morels|morchel|speisemorcheln|frische morcheln|morel|morel mushrooms|morel mushroom',
    morel,
    13,
  ],
  [
    'dried-morels',
    'Getrocknete Morcheln|Dried morels|morcheln getrocknet|trockenmorcheln|dried morel mushrooms',
    packet(tan, cocoa, morel),
    -9,
  ],
  [
    'chervil',
    'Kerbel|Chervil|kerbelkraut|frischer kerbel|kerbel frisch|kerbelblätter|fresh chervil',
    at(23, 25, .89, chervil, 8),
  ],
  [
    'jalapeno',
    'Jalapeños|Jalapeños|jalapeno|jalapenos|jalapeño|jalapeno peppers|jalapeño peppers|jalapeno pepper|jalapeño pepper|frische jalapenos|fresh jalapenos',
    at(20, 23, .85, greenChili, 6) + at(31, 31, .53, slices, 24),
  ],
  [
    'padron',
    'Bratpaprika|Padrón peppers|pimientos de padron|pimientos de padrón|pimientos|pimientos padron|padron paprika|padron peppers',
    at(17, 19, .72, greenChili, -36) + at(32, 29, .7, mirror(greenChili), 17),
  ],
  [
    'granola-clusters',
    'Knuspercluster|Granola clusters|müsli clusters|knuspermüsli häppchen|müslitaler|oat clusters|cereal clusters',
    at(18, 18, .68, cookie(wood, cream)) + at(28, 29, .73, cookie(tan, wood), -15) +
    at(22, 21, .44, grain(gold)),
  ],
];
