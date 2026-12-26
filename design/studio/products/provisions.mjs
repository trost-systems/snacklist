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
  ink,
  lavender,
  leaf,
  line,
  navy,
  olive,
  orange,
  oval,
  paper,
  path,
  pink,
  plum,
  red,
  sky,
  slate,
  snow,
  straw,
  tan,
  wood,
} from './ink.mjs';

import { bottle, can, crate, drop, flask, grain, jar, packet, sack, stars, tray } from './vessels.mjs';
import { pizzaPie, snowSeal } from './frozen.mjs';
import { coffeeBean } from './breakfast.mjs';
import { grapes } from './fruit.mjs';
import { herb } from './herbs.mjs';
import { chunk } from './cheeses.mjs';
import { pour } from './sauces.mjs';
import { leafPair } from './bath.mjs';
const crystals = dots([[16, 15], [31, 12], [23, 28], [11, 35], [35, 33]], 5, paper, 3);
const grains = dots(
  [[18, 18], [29, 14], [22, 27], [10, 33], [36, 30], [29, 39], [39, 10]],
  2.8,
  paper,
  2,
);
const pack = (fill, cap, symbol) =>
  path('M7 39V13l7-7h25v28l-6 7H8Z', fill) +
  path('M7 13h25l7-7H14ZM32 13v28l7-7V6Z', cap) + at(20, 27, .56, symbol);
const crescent = path('M33 5Q15 25 42 32 22 54 7 28-2 5 33 5Z', straw, 3.8);
const pair = (shade) => at(17, 24, .87, coffeeBean(shade), -14) + at(32, 26, .76, coffeeBean(shade), 9);
const butter = (shade) => chunk(shade, gold, cream) + line('M16 14l4-3m3 2 3-3', straw, 2.4);
const crust = pizzaPie(
  dots([[16, 17], [29, 19], [23, 32]], 4.5, paper, 1.9) + at(27, 25, .49, leafPair),
);
const vinegarLeaves = at(18, 19, .89, leafPair, 17) + at(30, 34, .68, drop(straw));
const label = (hue, colour) =>
  line('M6 17q8-11 18 0t18 0', hue, 6) + line('M6 30q8-11 18 0t18 0', colour, 5);
const wine = (hue, top, mark) =>
  path('M19 11h10v9q7 2 7 9v12q-10 5-24 0V29q0-6 7-9Z', hue) +
  box(17, 4, 14, 9, 1, top) + box(12, 24, 24, 14, 1, cream) + at(24, 31, .39, mark);
const pet = (hue, banner, mark) =>
  path('M17 8h14v5q9 7 6 16l-2 6q6 10-10 8-17 2-12-8L11 29q-3-10 6-16Z', hue) +
  box(16, 4, 16, 7, 2, banner) + path('M11 20h26l-1 13H12Z', banner) + at(24, 26, .46, mark);
const sugarCube = (hue) =>
  path('M6 16 24 6l18 10v17L24 42 6 33Z', hue, 3) +
  path('M6 16 24 6l18 10-18 9Z', paper, 3) + line('M24 25v17', ink, 3.2);
const ripple = (hue) => line('M5 18q11 6 16-2t21 3M5 31q9 7 17-2t20 4', hue, 4);

export const provisions = [
  [
    'caster-sugar',
    'Feinkristallzucker|Caster sugar|feinzucker|feiner zucker|feinster zucker|backzucker|back zucker|feiner kristallzucker|feinkörniger zucker|kristallzucker fein|zucker fein|zucker extra fein|feinster backzucker|castor sugar|fine sugar|superfine sugar|fine granulated sugar|white caster sugar|baking sugar',
    pack(pink, blush, grains) + at(35, 12, .46, stars(gold)),
    6,
  ],
  [
    'sugar-cubes',
    'Würfelzucker|Sugar cubes|zuckerwürfel|zucker würfel|zuckerwürfel weiß|teezucker würfel|zucker stücke|würfel zucker|sugar cube|lump sugar|sugar lumps|cube sugar',
    at(25, 15, .58, sugarCube(snow)) + at(15, 29, .61, sugarCube(sky)) +
    at(32, 31, .56, sugarCube(snow)),
    6,
  ],
  [
    'coarse-flour',
    'Griffiges Mehl|Coarse flour|weizenmehl griffig|mehl griffig|griffiges weizenmehl|doppelgriffiges mehl|mehl doppelgriffig|mehl (weizen, griffig)|weizenmehl doppelgriffig|griffig mehl|griffiges mehl 480|griffiges mehl w480|coarse wheat flour|coarse ground wheat flour',
    sack(cream, wood, grain(straw)) + at(35, 33, .52, crystals),
    7,
  ],
  [
    'salt-butter',
    'Gesalzene Butter|Salted butter|salzbutter|butter gesalzen|butter mit salz|gesalzene markenbutter|meersalzbutter|butter mit meersalz|butter mit salzkristallen|sea salt butter|butter with salt|salted block butter|salted butter block',
    at(22, 28, .91, butter(straw), -8) + dots([[19, 13], [25, 8], [31, 15], [37, 10]], 2.8, paper, 1.7),
  ],
  [
    'table-vinegar',
    'Tafelessig|Table vinegar|speiseessig|branntweinessig|haushaltsessig|essig hell|weißer essig|heller essig|farbloser essig|tafel essig|essig weiß|white vinegar|spirit vinegar|white spirit vinegar|distilled vinegar|distilled white vinegar',
    bottle(snow, blue, drop(sky)) + line('M17 18l3-3', paper, 2.9),
    8,
  ],
  [
    'vinegar-concentrate',
    'Essigessenz|Vinegar concentrate|essig essenz|essigkonzentrat|essig 25%|essigessenz 25%|essenz essig|concentrated vinegar|vinegar essence',
    flask(straw, red, at(24, 24, .95, drop(orange)) + at(34, 12, .52, stars())),
    6,
  ],
  [
    'red-vinegar',
    'Rotweinessig|Red wine vinegar|roter weinessig|rotwein essig|rotweinessig bio|balsamessig rot|essig rotwein|weinessig rot|red vinegar|red-wine vinegar',
    pour(berry, plum, grapes(plum)),
    9,
  ],
  [
    'white-vinegar',
    'Weißweinessig|White wine vinegar|weißer weinessig|weißwein essig|essig weißwein|weinessig weiß|weissweinessig hell|white-wine vinegar|white grape vinegar',
    pour(straw, olive, grapes(leaf)),
    -7,
  ],
  [
    'rice-vinegar',
    'Reisessig|Rice vinegar|sushi essig|sushiessig|reis essig|essig für sushi|japanischer reisessig|reisweinessig|reiswein essig|sushi vinegar|rice wine vinegar|seasoned rice vinegar|japanese rice vinegar',
    flask(tan, cocoa, at(23, 24, .88, grain(cream), 27)),
    9,
  ],
  [
    'malt-vinegar',
    'Malzessig|Malt vinegar|malz essig|brauner malzessig|brauner essig|chip shop vinegar|brown malt vinegar',
    bottle(brown, straw, grain(gold)),
    8,
  ],
  [
    'herb-vinegar',
    'Kräuteressig|Herb vinegar|kräuter essig|essig mit kräutern|gewürzessig|herbal vinegar|herb infused vinegar',
    bottle(cream, olive, vinegarLeaves) + at(36, 15, .45, herb()),
    -6,
  ],
  [
    'decaf',
    'Entkoffeinierter Kaffee|Decaf coffee|kaffee entkoffeiniert|kaffee koffeinfrei|kaffee ohne koffein|koffeinfreier kaffee|entkoffeinierter filterkaffee|decaf|decaf filter coffee|decaffeinated coffee|caffeine free coffee|decaf ground coffee|decaf blend',
    pack(sky, navy, coffeeBean()) + at(34, 14, .43, crescent),
    -6,
  ],
  [
    'decaf-beans',
    'Entkoffeinierte Kaffeebohnen|Decaf beans|kaffeebohnen entkoffeiniert|kaffeebohnen koffeinfrei|koffeinfreie kaffeebohnen|koffeinfreie bohnen|entkoffeinierte bohnen|decaf coffee beans|decaffeinated beans|decaffeinated coffee beans',
    at(22, 27, .87, pair(brown), 14) + at(35, 14, .46, crescent),
  ],
  [
    'decaf-instant',
    'Löslicher Kaffee entkoffeiniert|Instant decaf|instantkaffee entkoffeiniert|entkoffeinierter instantkaffee|löslicher kaffee koffeinfrei|löskaffee entkoffeiniert|instant coffee decaf|decaf instant|decaf instant coffee|decaffeinated instant coffee',
    jar(cocoa, navy, crescent),
    -8,
  ],
  [
    'bean-espresso',
    'Espressobohnen|Espresso beans|espresso bohnen|espressobohne|espresso ganze bohnen|kaffeebohnen espresso|espresso kaffee bohnen|espresso coffee beans|espresso roast beans|whole bean espresso',
    packet(cocoa, red, pair(tan)) + at(12, 31, .4, coffeeBean(brown), -9),
    7,
  ],
  [
    'decaf-tea',
    'Tee entkoffeiniert|Decaf tea|entkoffeinierter tee|tee koffeinfrei|koffeinfreier tee|entkoffeinierter schwarztee|schwarztee entkoffeiniert|decaf tea bags|decaffeinated tea|decaf black tea',
    crate(lavender, navy, leafPair) + at(34, 32, .5, crescent),
    4,
  ],
  [
    'pizza-margherita',
    'Pizza Margherita|Margherita pizza|margherita|pizza margarita|pizza margharita|pizza margerita|margerita|margherita pizza frisch|frische pizza margherita|margherita pizzas|margarita pizza|fresh margherita pizza',
    crust,
    -8,
  ],
  [
    'margherita-frozen',
    'TK-Pizza Margherita|Frozen Margherita pizza|tiefkühlpizza margherita|tk pizza margarita|pizza margherita tk|pizza margherita tiefgekühlt|margherita tk|tk margherita|pizza margherita, tiefgekühlt|tk pizza margerita|pizza margarita tk|frozen pizza margherita|frozen margarita pizza|frozen margherita',
    tray(coral, crust) + snowSeal,
    -6,
  ],
  [
    'cola-bottle',
    'Cola-Flasche|Bottle of cola|flasche cola|cola flasche pet|cola in der flasche|flasche coca cola|cola getränk, pet-flasche|cola pet|cola flaschen|cola flasche 1l|cola bottles|cola bottle|bottled cola|bottle of coke|coke bottle',
    pet(cocoa, red, label(paper, paper)),
    9,
  ],
  [
    'cola-zero',
    'Cola ohne Zucker|Sugar-free cola|cola zero|coca cola zero|pepsi max|coke zero|cola zuckerfrei|cola ohne|cola light|cola ohne zucker dose|cola zero zucker|cola zuckerfrei dose|diet coke|diet cola|zero sugar cola|zero cola|sugar free coke|cola zero sugar|cola light dose|coca cola light',
    can(slate, label(coral, paper)) + dot(34, 32, 8, paper, 2.1) + oval(34, 32, 3.2, 5, cream, 2.1),
    -8,
  ],
  [
    'cola-caffeine-free',
    'Cola koffeinfrei|Caffeine-free cola|cola ohne koffein|cola zero koffeinfrei|cola koffein frei|koffeinfreie cola|coca cola koffeinfrei|cola entkoffeiniert|cola caffeine free|caffeine free coke|decaf cola|caffeine free diet coke',
    can(straw, ripple(berry)) + at(35, 29, .47, crescent),
    8,
  ],
  [
    'white-wine-bottle',
    'Weißweinflasche|Bottle of white wine|flasche weißwein|weißwein flasche|weißwein, glasflasche|weißwein in der flasche|weißwein glasflasche|weißwein in flaschen|white wine bottle|white wine bottles|bottled white wine',
    wine(olive, straw, grapes(leaf)),
    -10,
  ],
  [
    'red-wine-bottle',
    'Rotweinflasche|Bottle of red wine|flasche rotwein|rotwein flasche|rotwein, glasflasche|rotwein in der flasche|rotwein glasflasche|rotwein in flaschen|red wine bottle|red wine bottles|bottled red wine',
    wine(plum, berry, grapes(plum)) + line('M16 20l2-2', blush, 2.4),
    8,
  ],
];
