import {
  at,
  berry,
  blue,
  blush,
  brown,
  cocoa,
  coral,
  cream,
  dot,
  dots,
  gold,
  green,
  lavender,
  leaf,
  lime,
  line,
  mint,
  orange,
  oval,
  paper,
  path,
  pink,
  red,
  rust,
  sky,
  snow,
  steel,
  straw,
  tan,
  teal,
  violet,
  wood,
} from './ink.mjs';

import { bowl, carton, drop, flower, grain, plate, pot, tub } from './vessels.mjs';
import { egg } from './chocolate.mjs';
import { onion } from './vegetables.mjs';
import { berries, citrus, peach, raspberry, strawberry } from './fruit.mjs';
import { chunk } from './cheeses.mjs';
import { tomato } from './tins.mjs';
import { herb } from './herbs.mjs';
import { drumstick, fish, salad } from './deli.mjs';
const main = (shade) =>
  path('M7 17h34v15Q24 47 7 32Z', wood) +
  oval(24, 18, 17, 11, tan) + oval(24, 18, 13, 8, shade, 1.9);
const round = (color, hue) => dot(24, 24, 17, color, 3) + dot(24, 24, 12, hue, 2.1);
const cucumberSlice = round(green, lime) + dots([[19, 18], [30, 22], [22, 30]], 3, cream);
const hamStack = (shade, top, face = '') =>
  path('M6 22 17 10l25 13v13H7Z', tan) +
  path('M5 24h37l-6 7H14l-2 2-6-4Z', top) +
  path('M7 19q8-2 13 3 6 3 11-2 7-5 11 0v7H7Z', shade) +
  path('M5 21 21 8l22 17H5Z', cream) + line('M10 19l11-8 17 12', wood, 2.8) + face;
const roll = (face) =>
  path('M7 14Q4 7 13 7h24l4 14-9 20H15Z', tan) +
  line('M9 15q8-8 16 0 6 5 14-2', leaf, 4) + at(24, 15, .52, face) +
  path('M9 20 24 31l15-11-8 21H16Z', cream);
const quiche = (face) => main(cream) + face;
const cucumberRounds = at(16, 16, .47, cucumberSlice) + at(31, 17, .47, cucumberSlice) +
  at(24, 22, .48, cucumberSlice);
const serving = (color, stamp) => pot(paper, color, stamp);
const chive = line('M8 37 32 6M16 40 38 12M26 42 39 25', green, 5.3);
const toasted = (shade, inside) =>
  path('M5 23 25 6l18 13v11L23 43 6 34Z', tan) + path('M6 23l18 9 18-12v7L24 40 6 31Z', shade) +
  line('M15 20l10-8m-3 13 11-8', brown, 2.9) + inside;
export const lunch = [
  [
    'omelette',
    'Omelett|Omelette|omeletts|omelette|omelettes|omelet|omelets|eieromelett|eieromelette|cheese omelette',
    plate(
      teal,
      path('M4 23q16-20 40 0-8 22-40 0Z', straw, 3) + line('M7 23q20-10 33 0', orange, 3) +
        dots([[17, 17], [23, 21], [31, 22], [27, 16]], 2.1, green) + dot(19, 22, 3.8, red, 2.1),
    ),
    -8,
  ],
  [
    'cucumber-salad',
    'Gurkensalat|Cucumber salad|gurken salat|sahnegurkensalat|gurkensalat mit dill|dill cucumber salad',
    bowl(sky, cream) + cucumberRounds,
    -7,
  ],
  [
    'fruit-salad',
    'Obstsalat|Fruit salad|fruchtsalat|obst salat|frischer obstsalat|obstmischung|früchtesalat|fresh fruit salad',
    bowl(cream, straw) + at(15, 16, .53, strawberry, -12) + at(32, 16, .54, citrus(orange, straw)) +
    at(24, 23, .44, berries),
    7,
  ],
  [
    'tomato-salad',
    'Tomatensalat|Tomato salad|tomaten salat|salat mit tomaten',
    bowl(teal, leaf) + at(16, 16, .52, tomato) + at(31, 18, .53, tomato, -18) +
    at(23, 20, .48, onion(lavender)),
    6,
  ],
  [
    'caprese',
    'Caprese|Caprese|tomate mozzarella|tomaten mozzarella|mozzarella tomaten|tomaten mozzarella salat|caprese salad|tomato and mozzarella',
    plate(
      mint,
      at(10, 24, .56, tomato) + dot(19, 24, 11, paper, 2.7) + at(27, 25, .59, tomato) +
        dot(37, 25, 11, paper, 2.7) + at(23, 13, .44, herb()),
    ),
    -11,
  ],
  [
    'caesar',
    'Caesar Salad|Caesar salad|caesars salad|caesar salat|cesar salat|caesars salat|cäsar salat|caesarsalat',
    salad(
      lime,
      paper,
      at(15, 16, .33, chunk(tan, brown, straw), 17) + at(26, 21, .35, chunk(tan, brown, straw), -15) +
        at(33, 14, .32, chunk(tan, brown, straw), 15),
    ) + line('M11 18q3-6 6 2t6 0q1-9 6-4t8 0', cream, 2.6),
    7,
  ],
  [
    'quiche',
    'Quiche|Quiche|quiche lorraine|gemüsequiche|quiches|spinatquiche',
    quiche(dots([[16, 16], [22, 22], [28, 14], [32, 20]], 2.5, rust) + at(24, 18, .34, herb(green))),
    -8,
  ],
  [
    'onion-tart',
    'Zwiebelkuchen|Onion tart|zwiebel kuchen|zwiebelwahe|zwiebelwähe|zwiebeltarte|zwiebelkuchen frisch|onion pie',
    quiche(at(17, 17, .41, onion(lavender), -8) + at(30, 17, .42, onion(blush), 12)),
    9,
  ],
  [
    'sandwich',
    'Sandwich|Sandwich|sandwiches|belegtes brot|belegte brote|stulle|stullen|jausenbrot|butterbrot|lunch sandwich',
    hamStack(leaf, red),
    -7,
  ],
  [
    'ham-sandwich',
    'Schinkenbrot|Ham sandwich|schinkensandwich|schinken sandwich|schinkentoast|schinkenbrötchen|ham sandwiches',
    hamStack(pink, leaf, line('M14 22q4-6 8 0t12 0', coral, 3)),
    8,
  ],
  [
    'cheese-sandwich',
    'Käsebrot|Cheese sandwich|käse sandwich|käsesandwich|käsetoast|grilled cheese|grilled cheese sandwich|cheese toastie',
    toasted(gold, path('M16 33q-1 6 3 5 3 0 2-4Z', gold, 0)),
    7,
  ],
  [
    'tuna-sandwich',
    'Thunfischsandwich|Tuna sandwich|thunfisch sandwich|thunfischbrot|tuna sandwiches',
    hamStack(blush, pink) + at(23, 19, .47, fish(steel)),
    6,
  ],
  [
    'chicken-wrap',
    'Hähnchenwrap|Chicken wrap|hähnchen wrap|hähnchenwraps|chickenwrap|chicken wraps|wrap mit hähnchen',
    roll(drumstick),
    -13,
  ],
  [
    'burrito',
    'Burrito|Burrito|burritos|wrap mexikanisch|mexican burrito',
    roll(tomato) + dots([[16, 15], [24, 18], [33, 13]], 2.1, brown, 1.3),
    12,
  ],
  [
    'cream-chive',
    'Schnittlauchfrischkäse|Chive cream cheese|frischkäse schnittlauch|frischkäse mit schnittlauch|schnittlauch frischkäse|cream cheese with chives',
    tub(cream, green, chive),
    -8,
  ],
  [
    'egg-whites',
    'Eiklar|Egg whites|flüssiges eiweiß|eiweiß|eierklar|eischnee|eiklar flüssig|egg white|liquid egg whites',
    carton(paper, sky, egg(cream) + at(35, 32, .64, drop(snow))),
    6,
  ],
  [
    'fruit-yogurt',
    'Fruchtjoghurt|Fruit yoghurt|fruchtjogurt|frucht joghurt|joghurt mit früchten|früchtejoghurt|fruchtjoghurts|fruit yogurt|fruit yoghurts|fruit yogurts',
    serving(pink, at(15, 25, .72, strawberry) + at(32, 26, .76, berries)),
    8,
  ],
  [
    'blueberry-yogurt',
    'Heidelbeerjoghurt|Blueberry yoghurt|heidelbeer joghurt|blaubeer joghurt|blaubeerjoghurt|joghurt heidelbeere|joghurt blaubeere|blueberry yogurt',
    serving(violet, berries),
    -7,
  ],
  [
    'raspberry-yogurt',
    'Himbeerjoghurt|Raspberry yoghurt|himbeer joghurt|joghurt himbeere|joghurt himbeer|raspberry yogurt',
    serving(berry, raspberry()),
    7,
  ],
  [
    'peach-yogurt',
    'Pfirsichjoghurt|Peach yoghurt|pfirsich joghurt|joghurt pfirsich|peach yogurt',
    serving(orange, peach),
    -7,
  ],
  [
    'vanilla-yogurt',
    'Vanillejoghurt|Vanilla yoghurt|vanille joghurt|joghurt vanille|vanillejogurt|vanilla yogurt',
    serving(straw, flower(cream, orange)),
    8,
  ],
  [
    'coconut-yogurt',
    'Kokosjoghurt|Coconut yoghurt|kokos joghurt|joghurt kokos|kokosjoghurt natur|coconut yogurt',
    tub(
      paper,
      teal,
      dot(24, 24, 18, brown, 3.8) + dot(24, 24, 13, paper, 2.2) +
        dots([[17, 15], [28, 17], [24, 24]], 2.2, cocoa),
    ),
    -8,
  ],
  [
    'oat-yogurt',
    'Haferjoghurt|Oat yoghurt|hafer joghurt|haferjoghurt natur|oat yogurt|oat milk yogurt',
    tub(cream, blue, grain(wood)),
    8,
  ],
];
