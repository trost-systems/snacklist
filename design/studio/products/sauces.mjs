import {
  at,
  berry,
  blue,
  box,
  brown,
  cocoa,
  cream,
  dots,
  gold,
  green,
  leaf,
  navy,
  olive,
  orange,
  oval,
  paper,
  path,
  plum,
  red,
  rust,
  slate,
  straw,
  tan,
  teal,
  wood,
} from './ink.mjs';

import {
  bottle,
  drop,
  flask,
  flower,
  grain,
  heart,
  jar,
  packet,
  stars,
  sun,
  tub,
  tube,
} from './vessels.mjs';
import { citrus, coconut, grapes } from './fruit.mjs';
import { chili, ginger, pepper } from './vegetables.mjs';
import { herb, mintLeaf } from './herbs.mjs';
import { salad } from './greens.mjs';
import { dip, fish } from './deli.mjs';
import { bean, tomato } from './tins.mjs';
import { kernel } from './nuts.mjs';
import { meat } from './cuts.mjs';

// Tall oil tins, a narrow pourer and cap-down squeeze bottles.
export const pour = (fill, cap, inside, band = cream) =>
  path('M17 7h14v11q4 2 4 7v15q0 4-5 4H18q-5 0-5-4V25q0-5 4-7Z', fill) +
  box(15, 4, 18, 6, 2, cap) + box(13, 22, 22, 16, 2, band) + at(24, 30, .38, inside);
export const squeeze = (body, cap, stamp) =>
  path('M11 6q14-3 26 0l-2 18q-5 6-2 13H15q3-7-2-13Z', body) +
  box(13, 35, 22, 8, 2, cap) + oval(24, 19, 10, 10, paper, 2) + at(24, 19, .41, stamp);
const oil = (cap, stamp) => pour(gold, cap, stamp, paper);
const dipJar = (body, cap, stamp) =>
  path('M8 16h32v22q0 5-6 5H14q-6 0-6-5Z', body) +
  box(6, 8, 36, 9, 3, cap) + box(8, 21, 32, 17, 0, paper, 1.9) + at(24, 29, .41, stamp);
export const fire = (colour = red) =>
  path('M23 3C25 14-7 32 19 43c22 8 31-20 15-29l-2 8Q28 9 23 3Z', colour, 3.8) +
  path('M23 24q-15 17 2 19 13-6-2-19Z', straw, 2.4);
const citrusJuice = (colour, cap) =>
  path('M14 13Q-7 42 23 43q31 0 11-27l-5-3Z', colour) +
  box(15, 5, 18, 10, 3, cap) + at(24, 29, .63, citrus(colour, colour === leaf ? leaf : gold));

export const sauces = [
  ['ketchup', 'ketchup|ketchup|tomatenketchup|tomaten ketchup|catsup', squeeze(red, paper, tomato), -10],
  [
    'mayo',
    'mayonnaise|mayonnaise|mayo|majo|majonaise|salatmayonnaise|salatcreme',
    squeeze(cream, navy, drop(gold)),
    9,
  ],
  [
    'mustard',
    'senf|mustard|mittelscharfer senf|süßer senf|yellow mustard|mostrich',
    squeeze(gold, red, grain(straw)),
    -6,
  ],
  [
    'dijon',
    'dijonsenf|dijon mustard|dijon senf|dijon|grober senf',
    jar(straw, slate, dots([[15, 17], [29, 14], [22, 31], [37, 29], [9, 27]], 5, brown, 2.6)),
    7,
  ],
  [
    'tartar',
    'remoulade|tartar sauce|remouladensoße|tartare sauce',
    at(25, 25, .92, tube(cream, blue, herb()), 13),
  ],
  [
    'soy-sauce',
    'sojasauce|soy sauce|sojasoße|soja sauce|soja soße|shoyu|tamari',
    path('M19 11h10q0 10 8 20 7 11 0 12H11q-5-2 1-13 8-13 7-19Z', cocoa) +
    path('M14 12V6h20v6Z', red) + box(13, 25, 22, 14, 2, red) + at(24, 32, .34, bean(cream)),
    7,
  ],
  [
    'maggi',
    'maggi|liquid seasoning|würze|flüssigwürze|speisewürze',
    pour(cocoa, red, grain(red), gold),
    -8,
  ],
  [
    'worcestershire',
    'worcestersauce|worcestershire sauce|worcestershiresauce|worcester sauce|worcestershire',
    pour(cocoa, orange, stars(wood), orange),
    8,
  ],
  ['fish-sauce', 'fischsauce|fish sauce|fischsoße|nam pla', pour(brown, blue, fish(blue)), -10],
  [
    'hot-sauce',
    'scharfe soße|hot sauce|scharfe sauce|chilisauce|chilisoße|tabasco|sriracha',
    pour(red, green, chili),
    12,
  ],
  [
    'sweet-chilli',
    'süße chilisoße|sweet chili sauce|sweet chilli sauce|sweet chili|sweet chilli|süß saure soße',
    bottle(orange, red, heart(red)),
    -10,
  ],
  [
    'bbq',
    'grillsauce|bbq sauce|grillsoße|barbecuesauce|barbecue sauce|bbq soße|barbeque sauce',
    squeeze(brown, slate, fire()),
    10,
  ],
  ['sauce', 'soße|sauce|soßen|saucen|sosse|soßenpulver|sauce mix', packet(cream, brown, drop(brown)), 8],
  ['gravy', 'bratensoße|gravy|bratensauce|dunkle soße|saucenbinder', packet(tan, cocoa, meat()), -7],
  [
    'salsa',
    'salsa|salsa|salsa dip|tomatensalsa|salsa sauce',
    dip(red, orange) + dots([[19, 15], [24, 22], [33, 18]], 2, leaf) + at(32, 13, .44, chili),
    -7,
  ],
  ['sambal', 'sambal|sambal|sambal oelek|sambal olek', dipJar(red, red, chili), 8],
  ['ajvar', 'ajvar|pepper relish|ajwar|ayvar', jar(orange, red, pepper()), -8],
  [
    'tomato-sauce',
    'tomatensoße|tomato sauce|tomatensauce|tomaten soße|tomaten sauce|marinara',
    jar(red, leaf, tomato),
    7,
  ],
  [
    'pasta-sauce',
    'nudelsauce|pasta sauce|pastasoße|pastasauce|nudelsoße|bolognese|spaghetti sauce|tomatensauce mit basilikum',
    dipJar(rust, green, tomato) + at(32, 14, .46, herb()),
    -6,
  ],
  [
    'pesto',
    'pesto|pesto|basilikumpesto|grünes pesto|pesto verde|pesto genovese|basil pesto|basilikum pesto|green pesto|pesto alla genovese',
    dipJar(olive, green, herb()),
    8,
  ],
  ['red-pesto', 'rotes pesto|red pesto|pesto rosso', dipJar(rust, berry, herb()), -7],
  ['mint-sauce', 'minzsoße|mint sauce|minzsauce', jar(leaf, teal, mintLeaf(green)), -6],
  [
    'horseradish',
    'meerrettich|horseradish|sahnemeerrettich|kren|horseradish sauce',
    jar(cream, green, ginger),
    -8,
  ],
  [
    'curry-paste',
    'currypaste|curry paste|rote currypaste|thai curry paste|rote curry paste',
    dipJar(orange, rust, fire(orange)),
    6,
  ],
  [
    'tahini',
    'tahini|tahini|tahin|sesampaste|sesammus|sesame paste',
    jar(tan, teal, at(15, 22, .86, kernel(cream), -18) + at(31, 23, .88, kernel(cream), 22)),
    -9,
  ],
  [
    'dressing',
    'dressing|salad dressing|salatdressing|salatsoße|vinaigrette',
    flask(straw, green, salad),
    8,
  ],
  ['vinegar', 'essig|vinegar|weinessig|wine vinegar', pour(straw, red, grapes(leaf)), -7],
  [
    'apple-vinegar',
    'apfelessig|apple cider vinegar|apfel essig|cider vinegar',
    bottle(wood, leaf, drop(leaf)),
    9,
  ],
  [
    'balsamic',
    'balsamico|balsamic vinegar|balsamicoessig|balsamico essig|balsamico creme|balsamic',
    pour(cocoa, slate, grapes(plum)),
    9,
  ],
  [
    'lemon-juice',
    'zitronensaft|lemon juice|zitronenkonzentrat|zitronen saft',
    citrusJuice(straw, green),
    -10,
  ],
  ['lime-juice', 'limettensaft|lime juice|limetten saft', citrusJuice(leaf, teal), 8],
  [
    'sunflower-oil',
    'sonnenblumenöl|sunflower oil|sonnenblumen öl',
    oil(green, flower(straw, brown)),
    10,
  ],
  ['rapeseed-oil', 'rapsöl|rapeseed oil|canola oil|raps öl|rüböl', oil(gold, grain(leaf)), -7],
  [
    'flax-oil',
    'leinöl|flaxseed oil|linseed oil|leinsamenöl|flax oil',
    pour(brown, navy, flower(blue)),
    7,
  ],
  [
    'sesame-oil',
    'sesamöl|sesame oil|sesam öl|toasted sesame oil',
    pour(wood, red, dots([[16, 18], [31, 13], [25, 32]], 7, cream, 3)),
    6,
  ],
  ['coconut-oil', 'kokosöl|coconut oil|kokosfett|kokos öl', dipJar(paper, teal, coconut), -9],
  ['ghee', 'ghee|ghee|butterreinfett', dipJar(straw, red, sun()), -6],
  ['clarified-butter', 'butterschmalz|clarified butter|butaris', tub(gold, red, drop(cream)), 7],
  [
    'shortening',
    'fett|shortening|bratfett|pflanzenfett|frittierfett|backfett|speisefett|cooking fat',
    tub(straw, green, drop(gold)),
    -8,
  ],
];
