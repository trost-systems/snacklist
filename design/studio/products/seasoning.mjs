import {
  at,
  berry,
  box,
  brown,
  cocoa,
  cream,
  dot,
  dots,
  gold,
  green,
  leaf,
  lime,
  line,
  mint,
  olive,
  orange,
  oval,
  paper,
  path,
  pink,
  plum,
  red,
  rust,
  sky,
  slate,
  steel,
  straw,
  tan,
  teal,
  violet,
  wood,
} from './ink.mjs';

import { bottle, drop, grain, jar, packet, seedPod, tub } from './vessels.mjs';
import { peach } from './fruit.mjs';
import { chili, corn, garlic, pepper, pumpkin } from './vegetables.mjs';
import { fire, pour, squeeze } from './sauces.mjs';
import { herb, mintLeaf, parsley, rosemary } from './herbs.mjs';
import { honeycomb, peanut } from './breakfast.mjs';
import { kernel, seed, trio, walnut } from './nuts.mjs';
import { spice } from './baking.mjs';
import { fries, pizza } from './frozen.mjs';
import { aerosol } from './cleaning.mjs';
import { dip } from './deli.mjs';
const seedHead = (color) => dots([[15, 16], [32, 14], [23, 28], [38, 31], [10, 36]], 7, color, 3.8);
const plumSkin = oval(24, 25, 16, 19, plum, 3.6) + line('M20 13q-4 3-5 10', pink, 3.3) +
  at(29, 9, .48, mintLeaf());
const celery = path('M10 14h27l-5 26H16Z', lime, 3.4) + line('M18 10l5 22m7-21-3 22', green, 4) +
  at(22, 9, .6, parsley);
export const greenChili = path('M14 9q20-6 22 5 0 17-28 26 9-9 6-31Z', green, 3.7) +
  path('M11 12q-1-8 12-6l4-4 5 3-4 5q11 0 10 10l-9-5-7 3-2-6Z', leaf, 3.4) + line('M20 18v6', lime, 3.3);
const seeds = kernel(tan) + line('M17 16q-3 7-1 14', straw, 2);
const saffron = line('M9 29q21 3 26-21M10 16q7 13 27 17M21 7q-6 21 5 32', red, 5.6);
const chilliFlame = at(16, 28, .76, chili) + at(32, 20, .78, fire(gold));
const oyster = oval(24, 25, 18, 19, steel, 4) + oval(24, 25, 11, 13, cream, 3) + dot(22, 25, 5, wood, 3);
const honey = honeycomb + at(35, 33, .52, drop(gold));
const salt = (lid, mark) => spice(paper, lid, mark) + dots([[14, 39], [23, 40], [29, 39]], 1.35, slate);
const jarRoots = (colour, mark) => jar(colour, green, mark) + at(30, 14, .32, grain(leaf));
export const seasoning = [
  [
    'herb-salt',
    'Kräutersalz|Herb salt|kräuter salz|salz mit kräutern|kräutermeersalz|herbed salt|herbal salt|herb sea salt',
    salt(green, herb()),
    -9,
  ],
  ['garlic-salt', 'Knoblauchsalz|Garlic salt|knoblauch salz|salz knoblauch', salt(violet, garlic), 8],
  ['celery-salt', 'Selleriesalz|Celery salt|sellerie salz', salt(olive, celery), 7],
  [
    'fries-spice',
    'Pommesgewürz|Fries seasoning|pommes gewürz|pommes salz|pommesgewürzsalz|pommessalz|pommes frites salz|french fry seasoning|chip seasoning|chip salt',
    spice(orange, rust, fries()),
    8,
  ],
  [
    'pizza-spice',
    'Pizzagewürz|Pizza seasoning|pizza gewürz|pizzakräuter|pizza kräuter|pizza spice|pizza herbs',
    spice(olive, green, pizza),
    -7,
  ],
  [
    'barbecue-spice',
    'Grillgewürz|BBQ seasoning|grillgewürze|grillwürze|grill würze|grill gewürz|bbq rub|bbq gewürz|barbecue rub|barbecue seasoning|grill seasoning|steakgewürz',
    spice(rust, cocoa, fire()),
    8,
  ],
  [
    'pumpkin-spice',
    'Kürbisgewürz|Pumpkin spice|kürbis gewürz|pumpkin spice gewürz|pumpkin pie spice|pumpkin spice mix',
    spice(wood, orange, pumpkin()),
    -7,
  ],
  [
    'nutmeg-ground',
    'Muskat gemahlen|Ground nutmeg|muskatnuss gemahlen|gemahlene muskatnuss|gemahlener muskat|muskatpulver|nutmeg ground',
    spice(tan, brown, seed(brown) + line('M11 37h26', wood, 4)),
    8,
  ],
  [
    'fennel-seeds',
    'Fenchelsamen|Fennel seeds|fenchel samen|fenchelsaat|fenchelkörner|fennel seed',
    packet(cream, green, trio(seeds)),
    -7,
  ],
  [
    'mustard-seeds',
    'Senfkörner|Mustard seeds|senfkorn|senfkörner gelb|gelbe senfkörner|senfsamen|mustard seed|yellow mustard seeds',
    packet(cream, gold, seedHead(gold)),
    8,
  ],
  [
    'coriander-seeds',
    'Koriandersamen|Coriander seeds|koriandersaat|korianderkörner|koriander ganz|coriander seed',
    spice(tan, teal, seedHead(wood)),
    8,
  ],
  [
    'green-peppercorns',
    'Grüner Pfeffer|Green peppercorns|grüne pfefferkörner|grüner pfeffer eingelegt|eingelegter grüner pfeffer|green peppercorns in brine',
    jar(olive, teal, seedHead(leaf)),
    -7,
  ],
  [
    'saffron',
    'Safran|Saffron|safranfäden|safran fäden|safranpulver|saffron threads',
    packet(straw, red, saffron),
    -8,
  ],
  [
    'espelette',
    "Piment d’Espelette|Espelette pepper|piment d espelette|piment d'espelette|espelette chili|piment espelette",
    spice(rust, red, chili),
    7,
  ],
  [
    'pepper-paste',
    'Paprikamark|Red pepper paste|paprikapaste|paprika paste|paprikamark scharf|biber salçası|biber salcasi|pepper paste',
    jar(red, rust, pepper()),
    -8,
  ],
  [
    'harissa',
    'Harissa|Harissa paste|harissa paste|harissapaste|harissa gewürzpaste',
    jar(red, gold, chilliFlame),
    7,
  ],
  [
    'harissa-tube',
    'Harissa-Tube|Harissa tube|harissa in der tube|harissa tube|tube harissa',
    path('M9 6h30l-7 30H16Z', rust) + box(15, 35, 18, 8, 2, gold) + at(24, 19, .5, chilliFlame),
    16,
  ],
  [
    'aioli',
    'Aioli|Garlic aioli|aioli|aioli dip|aioli creme|allioli|aïoli|knoblauchmayonnaise|knoblauch mayo|garlic mayo|garlic mayonnaise',
    dip(cream, sky) + at(30, 15, .53, garlic),
    -6,
  ],
  [
    'honey-mustard',
    'Honigsenf|Honey mustard|honig senf|honig senf sauce|honigsenfsoße|honig senf soße|honey mustard sauce|honey and mustard',
    squeeze(gold, brown, honey),
    8,
  ],
  [
    'salsa-verde',
    'Salsa verde|Salsa verde|grüne salsa|green salsa|tomatillo salsa',
    dip(leaf, mint) + at(24, 16, .53, greenChili) + dots([[12, 21], [25, 23], [33, 20]], 1.7, green),
    -8,
  ],
  [
    'oyster-sauce',
    'Austernsoße|Oyster sauce|austernsauce|austern sauce|austern soße|oyster flavoured sauce',
    pour(cocoa, red, oyster),
    9,
  ],
  [
    'miso',
    'Misopaste|Miso paste|miso paste|miso|helle misopaste|misopaste hell|weißes miso|shiro miso|white miso|white miso paste|red miso',
    tub(tan, brown, seedPod(cream) + dots([[12, 26], [28, 22]], 4, wood, 2.2)),
    -7,
  ],
  [
    'peanut-sauce',
    'Erdnusssoße|Peanut sauce|erdnusssauce|erdnusssoße|erdnuss sauce|erdnuss soße|satay sauce|satésauce|saté soße|sataysoße|satesauce|peanut satay sauce',
    bottle(wood, rust, peanut),
    8,
  ],
  [
    'plum-sauce',
    'Pflaumensauce|Plum sauce|pflaumensoße|pflaumen soße|pflaumen sauce|chinese plum sauce',
    bottle(berry, plum, plumSkin),
    -9,
  ],
  [
    'corn-relish',
    'Maisrelish|Sweetcorn relish|mais relish|sweet corn relish|corn relish',
    jar(straw, gold, corn),
    7,
  ],
  [
    'chutney',
    'Chutney|Chutney|chutneyglas|chutneys|glas chutney|mangochutney|mango chutney|fruit chutney',
    jarRoots(orange, at(24, 24, .8, peach) + at(12, 21, .58, chili)),
    -9,
  ],
  [
    'yeast-extract',
    'Hefeextrakt|Yeast extract|hefe extrakt|marmite|vegemite|würzpaste hefe|yeast spread',
    jar(cocoa, straw, grain(wood)),
    7,
  ],
  [
    'oil-spray',
    'Ölspray|Oil spray|sprühöl|öl spray|backtrennspray|olivenölspray|trennspray|bratspray|speiseölspray|cooking spray|olive oil spray|spray oil|cooking oil spray',
    aerosol(gold, green, drop(cream)),
    11,
  ],
  [
    'pumpkin-oil',
    'Kürbiskernöl|Pumpkin seed oil|kürbis kernöl|kürbiskern öl|steirisches kürbiskernöl|kürbisöl|pumpkin oil',
    pour(olive, orange, pumpkin()),
    -8,
  ],
  [
    'macadamia-oil',
    'Macadamiaöl|Macadamia oil|macadamia öl|macadamianussöl|macadamia nut oil',
    pour(straw, brown, trio(dot(24, 24, 16, cream, 4))),
    8,
  ],
  [
    'peanut-oil',
    'Erdnussöl|Peanut oil|erdnuss öl|erdnuss oel|groundnut oil',
    pour(gold, red, peanut),
    -9,
  ],
  [
    'walnut-oil',
    'Walnussöl|Walnut oil|walnuss öl|walnusskernöl|walnut cooking oil',
    pour(wood, brown, walnut),
    9,
  ],
  [
    'thyme-honey',
    'Thymianhonig|Thyme honey|thymian honig',
    jar(gold, leaf, rosemary + at(15, 15, .44, drop(gold))),
    -8,
  ],
];
