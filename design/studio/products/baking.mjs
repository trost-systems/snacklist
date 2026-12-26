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
  dots,
  gold,
  green,
  grey,
  ink,
  lavender,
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
  rust,
  sky,
  slate,
  straw,
  tan,
  turn,
  violet,
  wood,
} from './ink.mjs';

import {
  bottle,
  carton,
  caseBox,
  crate,
  curls,
  drop,
  flower,
  grain,
  jar,
  packet,
  sack,
  shine,
  wafer,
} from './vessels.mjs';
import { herb, mintLeaf, rosemary } from './herbs.mjs';
import { chili, corn, garlic, ginger, pepper } from './vegetables.mjs';
import { almond, seed, trio, walnut } from './nuts.mjs';
import { cake, muffin, pancakes } from './pastries.mjs';
import { halfEgg } from './deli.mjs';
import { fire } from './sauces.mjs';
import { chunk } from './cheeses.mjs';

export const spice = (powder, lid, mark) =>
  box(11, 10, 26, 33, 5, powder) +
  box(10, 5, 28, 10, 3, lid) + line('M16 9h4m6 0h3', cream, 2.4) + box(11, 19, 26, 18, 1, paper) +
  at(24, 28, .41, mark);
export const sprinkles = line('M9 10l5 8m16 18 7-5m0-16 4 5', red, 5.7) +
  line('M9 32l7-1m5-9 6 2m4-15-6 2', navy, 5.3) +
  line('M16 42l6-5m13-10-2-4m-19 2 4-5', green, 5.5);
export const chips = [[12, 27], [24, 12], [36, 29], [22, 37]].map(([x, y]) => at(x, y, .4, drop(cocoa)))
  .join('');
const vanilla = (colour) =>
  line('M7 39q19 1 32-32M10 28q14-5 18-21', ink, 5.7) +
  line('M7 39q19 1 32-32M10 28q14-5 18-21', colour, 2);
const pod = (colour) =>
  oval(24, 24, 12, 20, colour, 3.8) + line('M24 7q-8 12 0 34m2-27q5 14 2 19', green, 3.6);
const cinnamon = path('M7 6h25q12 1 10 13l-1 16-10 5-7-8H7Z', wood) +
  path('M8 6q14 0 11 15v17H6V14q0-5 2-8Z', brown) + line('M9 28V13q4-3 5 1v18', tan, 2.5);
const sugar = (colour) =>
  chunk(colour, tan, paper) + dots([[11, 26], [18, 33], [24, 22], [22, 14], [36, 24]], 1.8, grey);
const glaze = (colour, base) =>
  path('M6 38 7 11 39 5l3 33Z', base, 3.5) +
  path('M7 13 39 5l1 14q-4 15-10 1-4-3-7 6-7 8-7-5l-8 3Z', colour, 3);
const seeds = (colour) =>
  [0, 1, 2].map((n) => turn(-23 + n * 9, oval(13 + n * 11, 24, 4, 14, colour, 3), 13 + n * 11, 24)).join(
    '',
  );
const star = (colour) => dots([[14, 14], [34, 15], [24, 30]], 6, colour, 3);
const dye = (stamp) => packet(pink, navy, stamp) + dots([[14, 34], [24, 34], [34, 34]], 2.4, red, 1.4);
const bag = (colour, stamp) => packet(paper, colour, stamp);
const foam = (colour) => curls(colour) + dots([[23, 26], [14, 34], [35, 33]], 2.1, grey);
export const baking = [
  [
    'spice',
    'gewürz|spices|gewürze|gewürzmischung|seasoning|mixed spices|würzmischung|würzmischungen|gewürzmischungen|würzmittel|spice mix|seasoning mix',
    spice(wood, red, herb()),
    7,
  ],
  [
    'curry',
    'curry|curry powder|currypulver|curry pulver|curry gewürz',
    spice(gold, rust, flower(gold, red)),
    -7,
  ],
  [
    'cinnamon-sticks',
    'zimt|cinnamon|zimtstange|zimtstangen|cinnamon sticks|gemahlener zimt|ground cinnamon',
    at(25, 24, .87, cinnamon, 29),
  ],
  ['nutmeg', 'muskat|nutmeg|muskatnuss|muskatnüsse', spice(brown, straw, walnut), 9],
  ['caraway', 'kümmel|caraway seeds|kümmel ganz|caraway', spice(wood, green, seeds(brown)), -10],
  [
    'cumin',
    'kreuzkümmel|cumin|kumin|gemahlener kreuzkümmel|ground cumin',
    spice(tan, brown, seeds(wood)),
    8,
  ],
  [
    'turmeric',
    'kurkuma|turmeric|curcuma|kurkumapulver|turmeric powder',
    spice(orange, gold, ginger),
    -11,
  ],
  [
    'oregano',
    'oregano|dried oregano|oregano gerebelt|getrockneter oregano',
    spice(olive, green, mintLeaf(leaf)),
    7,
  ],
  ['marjoram', 'majoran|marjoram|getrockneter majoran|dried marjoram', spice(green, leaf, rosemary), -6],
  [
    'bay',
    'lorbeerblätter|bay leaves|lorbeer|lorbeerblatt|bay leaf',
    at(17, 23, .81, seed(green), -20) + at(31, 23, .73, seed(olive), 33) + line('M24 34v9'),
    -6,
  ],
  [
    'paprika-powder',
    'paprika edelsüß|sweet paprika|paprikapulver|paprika pulver|edelsüße paprika|paprika powder',
    spice(red, red, pepper()),
    -6,
  ],
  [
    'smoked-paprika',
    'geräucherte paprika|smoked paprika|geräuchertes paprikapulver|paprika geräuchert|pimentón',
    spice(rust, slate, fire()),
    10,
  ],
  [
    'chili-powder',
    'chilipulver|chili powder|chilli powder|chili pulver|cayennepfeffer|cayenne',
    spice(red, green, chili),
    7,
  ],
  [
    'chili-flakes',
    'chiliflocken|chili flakes|chilli flakes|chilischrot|chili flocken|red pepper flakes',
    spice(rust, red, star(red)) + dots([[17, 39], [25, 40], [30, 39]], 1.5, straw),
    -9,
  ],
  [
    'garlic-powder',
    'knoblauchpulver|garlic powder|knoblauchgranulat|granulated garlic',
    spice(cream, violet, garlic),
    -8,
  ],
  ['cardamom', 'kardamom|cardamom|kardamomkapseln|cardamom pods', trio(pod(leaf)), -7],
  [
    'vanilla',
    'vanille|vanilla|vanillepulver|ground vanilla',
    vanilla(wood) + at(17, 16, .63, flower(cream, orange)),
    7,
  ],
  [
    'vanilla-pod',
    'vanilleschote|vanilla pods|vanilleschoten|vanilla bean|vanilla pod|vanilla beans',
    vanilla(brown) + line('M14 24 31 34', ink, 7) + line('M14 24 31 34', tan, 3),
    -5,
  ],
  [
    'vanilla-extract',
    'vanilleextrakt|vanilla extract|vanillearoma|vanilla essence|vanille extrakt',
    bottle(brown, tan, flower(cream, orange)),
    6,
  ],
  [
    'flavouring',
    'aroma|flavouring|backaroma|flavoring|flavour extract|zitronenaroma',
    at(17, 21, .78, bottle(straw, gold, drop(gold)), -9) +
    at(31, 28, .72, bottle(tan, red, drop(red)), 7),
  ],
  [
    'sugar',
    'zucker|sugar|kristallzucker|raffinade|haushaltszucker|granulated sugar|white sugar',
    sack(paper, blue, sugar(paper)),
    -8,
  ],
  [
    'icing-sugar',
    'puderzucker|icing sugar|staubzucker|powdered sugar|confectioners sugar',
    carton(blush, paper, shine(blue)),
    7,
  ],
  [
    'brown-sugar',
    'brauner zucker|brown sugar|rohrzucker|zucker braun|rohrohrzucker|cane sugar',
    sack(tan, brown, sugar(tan)),
    9,
  ],
  [
    'sugar-cane',
    'zuckerrohr|sugar cane|sugarcane',
    turn(
      16,
      box(12, 5, 11, 38, 5, leaf) + box(24, 5, 11, 38, 5, lime) +
        line('M12 16h10m3 3h10M12 29h10m3 3h10'),
    ),
  ],
  [
    'rock-sugar',
    'kandis|rock sugar|kandiszucker|kluntje',
    at(17, 17, .61, sugar(cream), -9) + at(30, 26, .68, sugar(tan), 21) +
    at(15, 33, .52, sugar(cream), 13),
  ],
  [
    'sweetener',
    'süßstoff|sweetener|süßstofftabletten|süßungsmittel|stevia',
    box(9, 12, 30, 30, 6, paper) + box(10, 6, 28, 10, 4, blue) +
    dots([[17, 25], [31, 25], [24, 34]], 4.1, sky, 1.9),
    -8,
  ],
  ['powder', 'pulver|powder|backzutaten', sack(cream, sky, foam(paper)), 6],
  [
    'baking-powder',
    'backpulver|baking powder|weinsteinbackpulver|back pulver',
    bag(red, muffin(tan, straw)),
    -8,
  ],
  [
    'baking-soda',
    'natron|baking soda|speisenatron|soda bicarbonate|kaiser natron|bicarbonate of soda',
    bag(green, star(sky)),
    8,
  ],
  [
    'starch',
    'stärke|cornstarch|speisestärke|maisstärke|kartoffelstärke|corn starch|cornflour|starch',
    crate(cream, gold, corn),
    -8,
  ],
  [
    'yeast',
    'hefe|yeast|trockenhefe|germ|backhefe|dry yeast|instant yeast|active dry yeast',
    packet(straw, red, grain(wood)),
    6,
  ],
  [
    'starter',
    'sauerteigansatz|sourdough starter|anstellgut|sauerteigstarter',
    jar(cream, tan, grain(wood)) + dots([[13, 15], [22, 17], [29, 14]], 1.8, brown),
    -6,
  ],
  [
    'cream-fix',
    'sahnesteif|whipped cream stabilizer|sahnefest|cream stabiliser|sahnestand',
    bag(sky, curls(paper)),
    -6,
  ],
  [
    'gelatine',
    'gelatine|gelatin|blattgelatine|gelatinepulver|agar agar|agar-agar',
    bag(pink, glaze(coral, pink)),
    10,
  ],
  [
    'cake-glaze',
    'tortenguss|cake glaze|tortenguß|tortenguss rot|tortenguss klar',
    bag(berry, glaze(red, straw)),
    -6,
  ],
  [
    'icing',
    'glasur|icing|kuchenglasur|schokoglasur|frosting|glaze|chocolate icing',
    packet(straw, berry, glaze(pink, cocoa)),
    9,
  ],
  [
    'chocolate-chips',
    'schokotropfen|chocolate chips|schokodrops|schokoladentropfen|chocolate drops',
    packet(tan, brown, chips),
    8,
  ],
  [
    'cooking-chocolate',
    'kuvertüre|cooking chocolate|backschokolade|blockschokolade|baking chocolate|couverture',
    at(23, 23, .93, wafer(brown), -9) + path('M6 29 42 17l-2 23-32 3Z', cream) +
    line('M12 35l19-6', red, 3.8),
  ],
  [
    'sprinkles',
    'streusel|sprinkles|zuckerstreusel|bunte streusel|rainbow sprinkles',
    spice(blush, pink, sprinkles),
    -9,
  ],
  [
    'marzipan',
    'marzipan|marzipan|marzipanrohmasse|marzipan paste|mandelmasse',
    caseBox(cream, red, almond),
    -13,
  ],
  [
    'food-colour',
    'lebensmittelfarbe|food coloring|speisefarbe|backfarbe|lebensmittelfarben|food colouring|food dye|backfarben',
    dye(at(14, 18, .64, drop(sky)) + at(35, 21, .66, drop(red))),
    8,
  ],
  [
    'egg-colour',
    'eierfarbe|egg dye|ostereierfarbe|eierfarben|ostereierfarben|easter egg dye',
    packet(lavender, violet, at(13, 22, .86, halfEgg, -15) + at(35, 25, .75, seed(pink), 7)),
    -7,
  ],
  [
    'cake-mix',
    'backmischung|cake mix|kuchenbackmischung|kuchenmischung|kuchen backmischung|backmischungen|baking mix',
    crate(straw, red, cake(tan, straw, pink)),
    6,
  ],
  [
    'pancake-mix',
    'pfannkuchenmischung|pancake mix|pancake mischung|pfannkuchenteig|pfannkuchen mix|pfannkuchen teig|pancake batter|pancakemischung|pancaketeig|pancake teig',
    crate(cream, orange, pancakes),
    -8,
  ],
  [
    'brownie-mix',
    'brownie backmischung|brownie mix|backmischung brownies',
    crate(tan, brown, glaze(cocoa, brown)),
    7,
  ],
];
