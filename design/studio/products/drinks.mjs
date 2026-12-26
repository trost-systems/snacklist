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
  grey,
  ink,
  leaf,
  lime,
  line,
  mint,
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

import {
  bottle,
  can,
  carton,
  drop,
  flake,
  flask,
  flower,
  glass,
  grain,
  heart,
  stars,
  wave,
} from './vessels.mjs';
import { citrus, coconut, grapes, lemon, peach, pineapple, sprig, strawberry } from './fruit.mjs';
import { apple } from './staples.mjs';
import { ginger } from './vegetables.mjs';
import { tomato } from './tins.mjs';
import { pour } from './sauces.mjs';
import { herb, mintLeaf } from './herbs.mjs';
import { cup } from './tea.mjs';
import { coffeeBean } from './breakfast.mjs';

export const bolt = (colour = straw) => path('M25 2h13L27 19h12L12 46l7-21H7Z', colour, 3.8);
export const bubbles = (colour = paper) =>
  dots([[14, 14], [34, 10], [32, 33]], 6.5, colour, 3.2) + dot(13, 33, 4.5, colour, 3);
export const water = (colour, mark) =>
  path('M18 10h12v5q9 3 6 13-2 2 0 7t-3 8H15q-6-2-3-9t0-9q-1-6 6-10Z', sky) +
  box(16, 5, 16, 8, 2, colour) + box(12, 21, 24, 14, 2, colour) + at(24, 28, .39, mark);
const cool = (colour, mark) =>
  path('M8 13h32l-4 30H12Z', colour) + box(7, 10, 34, 6, 2, paper) +
  line('M24 10l3-6h10', ink, 3.1) + at(24, 29, .49, mark);
const cubes = turn(16, box(6, 7, 18, 17, 3, snow, 3.1) + box(22, 25, 17, 18, 3, sky, 3.1));
export const tall = (colour, mark) => glass(colour, cream) + at(24, 29, .48, mark);
const crate = (label) =>
  [7, 20, 33].map((x) =>
    box(x, 6, 8, 22, 2, teal) + box(x - 1, 4, 10, 6, 2, navy) +
    box(x - 2, 14, 12, 16, 3, sky)
  ).join('') + box(5, 20, 38, 22, 3, blue) +
  line('M6 24h36m-31 6v6m26-6v6', navy, 3) + at(24, 32, .39, label);
export const goblet = (colour) =>
  line('M24 26v15m-8 1h16', ink, 4) + line('M24 26v15m-8 1h16', sky, 1.9) +
  path('M12 5h24q9 23-11 24Q4 29 12 5Z', snow) +
  path('M11 14q4 21 24 8l2-10q-13 6-26 2Z', colour, 2) + line('M16 17l1 4', paper, 2.4);
const fizzy = (colour, stamp) =>
  pour(colour, gold, stamp) + dots([[9, 15], [38, 7], [39, 18]], 2.3, straw, 1.8);
export const malt = (colour) =>
  path('M34 14q8-2 9 8t-9 12', grey) + box(6, 11, 29, 30, 4, colour) +
  path('M6 22Q1 8 12 9 16 0 25 7q12-1 10 12l-6 1-3 6-6-6Z', paper) +
  line('M14 25v10m8-6v6m7-11v11', cream, 2.7);
const shot = (colour, stamp) =>
  path('M7 14h34l-4 26q-11 5-26 0Z', snow) +
  path('M9 22h30l-3 15H12Z', colour) + at(24, 28, .4, stamp) + line('M12 14h26');
export const spirit = (colour, cap, inside) =>
  path('M18 9h12v10l10 4v17q0 3-5 3H13q-5 0-5-3V23l10-4Z', colour) +
  box(17, 4, 14, 8, 1, cap) + box(12, 25, 24, 14, 2, cream) + at(24, 32, .37, inside);
const orangeWheel = citrus(orange, gold);
const limeWheel = citrus(green, leaf);
const soft = (outer, mark) => can(outer, mark) + dots([[9, 15], [7, 7], [37, 13]], 2.4, cream, 1.8);
const splash = (mark) => at(34, 14, .46, mark);
const gingerBottle = (colour) => bottle(colour, green, ginger);
export const martini = (colour) =>
  path('M5 11h38L24 31Z', colour) + line('M24 31v10m-9 1h18M10 15h28', ink, 4) +
  line('M24 31v10m-9 1h18', sky, 1.8);

export const drinks = [
  [
    'water',
    'wasser|water|trinkwasser|stilles wasser|wasser still|wasserflasche|still water|bottled water|spring water',
    water(blue, drop(snow)),
    -10,
  ],
  [
    'mineral-water',
    'mineralwasser|mineral water|mineralwasser medium|mineralwasser still|wasser medium',
    water(teal, wave(paper)),
    9,
  ],
  [
    'sparkling-water',
    'sprudel|sparkling water|sprudelwasser|soda water|club soda|seltzer|wasser mit kohlensäure|wasser sprudel|wasser prickelnd|mineralwasser spritzig|fizzy water',
    water(navy, bubbles()) + dots([[12, 14], [9, 6], [37, 9]], 2.1, sky, 1.8),
    -6,
  ],
  [
    'crate',
    'kasten|case of drinks|kiste wasser|wasserkasten|kiste|kasten wasser|sixpack|case of water',
    crate(drop(paper)),
    5,
  ],
  [
    'drink',
    'getränk|drinks|getränke|drink|beverages|beverage|erfrischungsgetränke',
    cool(coral, stars(straw)),
    -6,
  ],
  [
    'juice',
    'saft|juice|fruchtsaft|multivitaminsaft|säfte|fruit juice|multi vitamin juice|multi fruit juice',
    carton(orange, leaf, pineapple),
    -7,
  ],
  [
    'orange-juice',
    'orangensaft|orange juice|o saft|osaft|orangen saft|oj|orangejuice|frisch gepresster orangensaft',
    carton(gold, orange, orangeWheel),
    9,
  ],
  [
    'nectar',
    'nektar|fruit nectar|fruchtnektar|pfirsichnektar|mangonektar',
    carton(coral, straw, peach),
    -8,
  ],
  ['grape-juice', 'traubensaft|grape juice|roter traubensaft', carton(plum, pink, grapes()), 8],
  ['coconut-water', 'kokoswasser|coconut water|kokos wasser', carton(mint, sky, coconut), -8],
  [
    'spritzer',
    'schorle|juice spritzer|saftschorle|fruchtschorle|schorlen',
    tall(straw, bubbles()) + splash(citrus(berry, pink)),
    8,
  ],
  [
    'smoothie',
    'smoothie|smoothies|beerensmoothie|berry smoothie|fruit smoothie',
    cool(pink, strawberry) + at(15, 10, .37, sprig),
    8,
  ],
  ['ginger-shot', 'ingwershot|ginger shot|ingwer shot|ingwer shots', flask(gold, orange, ginger), -12],
  [
    'iced-tea',
    'eistee|iced tea|ice tea|eis tee|pfirsich eistee',
    tall(wood, cubes) + splash(citrus(straw, gold)),
    -8,
  ],
  [
    'iced-coffee',
    'eiskaffee|iced coffee|iced latte|cold brew|frappé',
    cool(tan, coffeeBean()) + at(13, 15, .4, cubes),
    -6,
  ],
  ['kombucha', 'kombucha|kombucha tea|kombucha drink', pour(orange, teal, herb()), -6],
  ['mate', 'mate|yerba mate drink|club mate|mate tee|matetee', bottle(wood, blue, mintLeaf(leaf)), 7],
  ['tonic', 'tonic|tonic water|tonicwater|indian tonic', pour(snow, gold, bubbles(sky), straw), -10],
  [
    'soda',
    'limo|soft drinks|soda|soft drink|softdrinks|brause|fizzy drinks|fizzy drink',
    soft(orange, bubbles()),
    -7,
  ],
  [
    'lemonade',
    'limonade|lemonade|zitronenlimonade|zitronenlimo',
    tall(straw, lemon) + splash(citrus(gold, straw)),
    8,
  ],
  [
    'cola',
    'cola|cola|coke|coca cola|coca-cola|pepsi|coca cola dose|soft cola',
    can(red, wave(paper)),
    -10,
  ],
  [
    'cola-orange',
    'spezi|orange cola|mezzo mix|cola mix|paulaner spezi|mezzo-mix',
    can(cocoa, orangeWheel),
    9,
  ],
  ['orange-soda', 'orangenlimonade|orange soda|fanta|orangenlimo', can(orange, orangeWheel), -7],
  ['lime-soda', 'zitronen limetten limo|lemon lime soda|sprite|7up', can(green, limeWheel), 12],
  [
    'fruit-soda',
    'fruchtlimonade|fruit soda|bionade|holunderlimonade',
    bottle(blush, green, flower(paper)),
    9,
  ],
  ['ginger-ale', 'ginger ale|ginger ale|gingerale', can(leaf, ginger), -8],
  ['ginger-beer', 'ingwerbier|ginger beer|gingerbeer', gingerBottle(wood), 8],
  ['root-beer', 'wurzelbier|root beer|rootbeer', can(brown, herb(lime)), -8],
  [
    'energy',
    'energydrink|energy drinks|energydrinks|energy drink|energy|monster energy',
    can(slate, bolt(leaf)),
    10,
  ],
  ['energy-can', 'koffeindrink|caffeinated energy drink|red bull|redbull', can(navy, bolt(orange)), -9],
  ['beer', 'bier|beer|biere|lager|helles|bier hell|beers|lager beer', malt(gold), -8],
  ['pils', 'pils|pilsner|pilsener|pilsbier', pour(green, gold, grain(straw)), 7],
  [
    'wheat-beer',
    'weißbier|wheat beer|hefeweizen|weizenbier|hefeweißbier|weissbier',
    tall(gold, grain(cream)) + path('M7 12Q4 3 15 7 22 0 26 7q16-4 15 6Z', paper),
    -6,
  ],
  [
    'radler',
    'radler|shandy|alster|alsterwasser|beer shandy|lemon beer',
    at(23, 25, .89, malt(straw)) + splash(citrus(gold, straw)),
    6,
  ],
  [
    'cider',
    'cider|apple cider|apfelwein|most|apfelmost|cidre|hard cider',
    bottle(straw, red, apple(leaf)),
    -10,
  ],
  ['wine', 'wein|wine|weinflasche|flasche wein|weine', pour(olive, berry, grapes()), 8],
  ['red-wine', 'rotwein|red wine|roter wein', goblet(berry), -9],
  ['white-wine', 'weißwein|white wine|weißer wein', goblet(straw) + at(35, 13, .4, grapes(leaf)), 8],
  [
    'rose',
    'rosé|rosé wine|rose wine|rosewein|roséwein',
    goblet(pink) + at(12, 12, .4, flower(pink)),
    -7,
  ],
  ['champagne', 'champagner|champagne', fizzy(olive, stars(straw)), -10],
  [
    'sparkling-wine',
    'sekt|sparkling wine|schaumwein|winzersekt',
    goblet(cream) + dots([[19, 17], [27, 23], [31, 14], [24, 8]], 2, gold, 1.1),
    11,
  ],
  ['prosecco', 'prosecco|prosecco|spumante', fizzy(leaf, grapes(leaf)), 8],
  [
    'spritz',
    'orangenaperitif|orange spritz|aperol|aperol spritz|spritz',
    goblet(orange) + splash(orangeWheel),
    -10,
  ],
  ['hugo', 'hugo|elderflower spritz|holunder spritz', martini(straw) + at(33, 14, .5, mintLeaf()), 7],
  [
    'punch',
    'punsch|punch|glühwein|mulled wine|winterpunsch|fruchtpunsch',
    cup(berry, plum, stars(straw)) + splash(orangeWheel),
    -6,
  ],
  ['kids-punch', 'kinderpunsch|fruit punch|alkoholfreier punsch', cup(blush, berry, heart(red)), 6],
  ['vodka', 'wodka|vodka|vodka flasche', pour(snow, navy, flake(navy), paper), -8],
  ['gin', 'gin|gin|dry gin|london dry gin', spirit(sky, navy, herb(green)), 8],
  ['liqueur', 'likör|liqueur', flask(straw, brown, flower(pink)), -9],
  [
    'herbal-spirit',
    'kräuterlikör|herbal liqueur|jägermeister|kräuterschnaps',
    spirit(green, rust, herb(olive)),
    6,
  ],
  ['schnapps', 'schnaps|schnapps|obstler|obstbrand|branntwein|kurze', shot(sky, apple()), -11],
  ['rum', 'rum|rum|brauner rum|weißer rum|dark rum|white rum', spirit(wood, brown, stars(red)), -9],
  ['whisky', 'whisky|whiskey|whiskey|bourbon|scotch', glass(wood, tan) + at(24, 26, .54, cubes), -8],
  [
    'tomato-juice',
    'tomatensaft|tomato juice|tomaten saft|tomatensaft bio|bio tomatensaft|organic tomato juice',
    line('M14 23 19 5h10', ink, 5) + line('M14 23 19 5h10', straw, 2) +
    path('M6 13h28l-4 28H10Z', red) + path('M6 13h28l-1 6H7Z', cream) +
    line('M12 24l1 9', paper, 2.5) + at(33, 33, .54, tomato, -12),
    -4,
  ],
];
