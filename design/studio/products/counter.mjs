import {
  at,
  berry,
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
  plum,
  red,
  rust,
  sky,
  straw,
  tan,
  wood,
} from './ink.mjs';

import { bottle, bowl, can, carton, flask, flower, glass, grain, jar } from './vessels.mjs';
import { berries, cherries, citrus, lemon, pineapple, strawberry } from './fruit.mjs';
import { apple } from './staples.mjs';
import { onion } from './vegetables.mjs';
import { pour } from './sauces.mjs';
import { herb, mintLeaf } from './herbs.mjs';
import { cup } from './tea.mjs';
import { coffeeBean } from './breakfast.mjs';
import { halfEgg } from './deli.mjs';
import { bubbles, goblet, malt } from './drinks.mjs';
import { bar, egg } from './chocolate.mjs';
const latte = (middle, base) =>
  path('M7 10h34l-5 32H12Z', base) + path('M7 10h34l-3 17q-13 5-28 0Z', middle) +
  oval(24, 11, 17, 6, paper) + line('M16 21l2 15', paper, 3);
const shake = (milk, stamp) =>
  path('M9 15h30l-5 27H14Z', milk) + line('M29 17 35 5h6', ink, 3.8) +
  path('M7 18q-1-8 7-7 6-14 14-1 13-1 13 8Z', paper) + at(24, 30, .43, stamp);
const banana = path('M4 28Q33 40 33 8l7-1Q41 58 4 35Z', gold, 4);
const root = path('M6 17 21 5q7 3 19 34L34 42Z', orange, 3.9) + at(12, 9, .55, herb(), -24);
const caseBeer = (shade) =>
  [7, 20, 33].map((x) =>
    box(x, 6, 8, 19, 2, brown) + box(x - 1, 4, 10, 5, 1, straw) + box(x - 2, 14, 12, 16, 3, wood)
  ).join('') +
  box(5, 19, 38, 23, 2, shade) + box(14, 24, 20, 6, 3, cream) + line('M12 35h24', rust, 3);
const zero = (x, y) => dot(x, y, 8, sky, 2.4) + oval(x, y, 3, 5, paper, 2.1);
const wheat = (colour) =>
  path('M9 9h30q1 7-4 17t0 17H13q5-7 0-17T9 9Z', colour) +
  path('M8 16q-3-7 5-9 5-5 14-1 16-1 12 10Z', paper) + at(23, 28, .46, grain(cream));
const carbonated = (body, stamp) =>
  bottle(body, green, stamp) + dots([[9, 11], [37, 16], [39, 7]], 2.5, straw, 1.8);
const pickle = path('M10 12C16-5 35 6 36 21Q37 43 23 43T13 29Z', leaf, 3.8) +
  dots([[18, 16], [27, 22], [22, 32]], 2.6, green);
const riceFlower = flower(blush, berry);
export const counter = [
  [
    'latte',
    'Milchkaffee|Caffè latte|caffe latte|caffé latte|cafe latte|café latte|kaffee latte|latte|caffelatte|café au lait|cafe au lait|coffee with milk',
    cup(cream, tan, coffeeBean()) + oval(19, 20, 9, 2.6, paper, 0),
    -8,
  ],
  [
    'macchiato',
    'Latte macchiato|Latte macchiato|latte macciato|latte machiato|macchiato|latte macchiato pulver',
    latte(wood, cream) + line('M21 11h6', tan, 2.7),
    7,
  ],
  [
    'matcha-latte',
    'Matcha Latte|Matcha latte|matchalatte|matcha milch|iced matcha latte',
    latte(leaf, lime) + at(31, 29, .46, mintLeaf(green)),
    -8,
  ],
  [
    'oat-latte',
    'Haferlatte|Oat latte|hafer latte|kaffee mit hafermilch|oat milk latte|coffee with oat milk|latte hafer',
    glass(tan, cream) + at(25, 27, .56, grain(gold)),
    8,
  ],
  [
    'milkshake',
    'Milchshake|Milkshake|milchshakes|vanilleshake|vanille milchshake|milk shake|milkshakes|vanilla milkshake',
    shake(cream, flower(paper, gold)),
    7,
  ],
  [
    'choc-milk',
    'Schokomilch|Chocolate milk|kakaomilch|schokoladenmilch|schoko milch|kakao milch|kakao drink|choc milk|chocolate milk drink',
    carton(tan, brown, bar(cocoa, cream)),
    -7,
  ],
  [
    'berry-milk',
    'Erdbeermilch|Strawberry milk|erdbeer milch|erdbeerdrink',
    carton(blush, pink, strawberry),
    7,
  ],
  [
    'banana-milk',
    'Bananenmilch|Banana milk|bananen milch|bananenmilchgetränk|banana flavoured milk',
    carton(cream, gold, banana),
    -8,
  ],
  [
    'berry-shake',
    'Erdbeershake|Strawberry milkshake|erdbeermilchshake|erdbeer milchshake|erdbeer shake|strawberry shake',
    shake(pink, strawberry),
    -7,
  ],
  [
    'choc-shake',
    'Schokoshake|Chocolate milkshake|schokomilchshake|schoko milchshake|schoko shake|chocolate shake',
    shake(tan, bar(brown, straw)),
    8,
  ],
  [
    'banana-shake',
    'Bananenshake|Banana milkshake|bananenmilchshake|bananen shake|bananen milchshake|banana shake',
    shake(straw, banana),
    -5,
  ],
  [
    'cherry-juice',
    'Kirschsaft|Cherry juice|kirsch saft|kirschnektar|sauerkirschsaft|cherry nectar|tart cherry juice',
    carton(berry, pink, cherries),
    6,
  ],
  [
    'grapefruit-juice',
    'Grapefruitsaft|Grapefruit juice|grapefruit saft|pink grapefruit juice',
    carton(blush, coral, citrus(gold, pink)),
    -7,
  ],
  [
    'pineapple-juice',
    'Ananassaft|Pineapple juice|ananas saft|ananassaft pur',
    carton(straw, green, pineapple),
    7,
  ],
  [
    'cranberry',
    'Cranberrysaft|Cranberry juice|cranberry saft|cranberrynektar|cranberry juice cocktail',
    bottle(berry, green, berries),
    -9,
  ],
  [
    'passion-juice',
    'Maracujasaft|Passion fruit juice|maracuja saft|maracujanektar|passionsfruchtsaft|passionfruit juice',
    carton(
      gold,
      orange,
      dot(24, 24, 17, plum, 3.8) + dot(24, 24, 12, straw, 3) +
        dots([[20, 19], [27, 26], [18, 29], [30, 18]], 2),
    ),
    7,
  ],
  [
    'carrot-juice',
    'Karottensaft|Carrot juice|karotten saft|möhrensaft|möhren saft|rüeblisaft',
    bottle(orange, leaf, root),
    -8,
  ],
  [
    'beet-juice',
    'Rote-Bete-Saft|Beetroot juice|rote beete saft|rote rüben saft|rote betesaft|rote beetesaft|beet juice',
    bottle(berry, navy, onion(berry)),
    8,
  ],
  [
    'pickle-juice',
    'Gurkenwasser|Pickle juice|gurkensud|essiggurkensud|pickle brine',
    jar(lime, olive, pickle),
    -7,
  ],
  [
    'tea-powder',
    'Eisteepulver|Iced tea powder|eistee pulver|eistee granulat|instant eistee|instant iced tea|iced tea mix',
    flask(orange, green, at(24, 24, .82, glass(wood, straw)) + at(35, 12, .56, lemon)),
    8,
  ],
  [
    'bitter-lemon',
    'Bitter Lemon|Bitter lemon|bitterlemon|bitter zitrone|schweppes bitter lemon',
    carbonated(straw, lemon),
    -8,
  ],
  [
    'barrel-soda',
    'Fassbrause|Malt lemonade|fass brause|faßbrause|fassbrause zitrone|fassbrause apfel|malzlimonade|barrel soda',
    can(cream, apple(leaf) + at(11, 14, .62, bubbles(straw))),
    8,
  ],
  [
    'herb-soda',
    'Kräuterlimonade|Herbal soda|kräuterlimo|almdudler|kräuter limo|herbal lemonade',
    carbonated(wood, herb()),
    7,
  ],
  [
    'beer-crate',
    'Bierkasten|Case of beer|bierkiste|kasten bier|kiste bier|kasten pils|kiste pils|bier kasten|kiste helles|kiste radler|crate of beer|beer crate|beer case|12 pack of beer|six pack beer|bier sixpack',
    caseBeer(gold),
    6,
  ],
  [
    'wheat-zero',
    'Weißbier alkoholfrei|Alcohol-free wheat beer|hefeweizen alkoholfrei|alkoholfreies weißbier|alkoholfreies hefeweizen|weizen alkoholfrei|weizenbier alkoholfrei|alkoholfreies weizenbier|non alcoholic wheat beer',
    wheat(tan) + zero(35, 29),
    -6,
  ],
  [
    'beer-zero',
    'Alkoholfreies Bier|Alcohol-free beer|bier alkoholfrei|alkoholfreies pils|bier 0.0|bier 0,0|pils alkoholfrei|alkoholfrei bier|non alcoholic beer|alcohol free lager|non alcoholic lager|na beer',
    at(23, 23, .91, malt(straw)) + zero(35, 33),
    8,
  ],
  [
    'dark-lager',
    'Dunkelbier|Dark lager|dunkel|dunkles bier|dunkles|dunkel bier|dunkles lager|dunkles weißbier|dark beer|dunkel lager',
    malt(cocoa) + dots([[9, 12], [13, 7]], 2.1, cream),
    -7,
  ],
  [
    'wheat-shandy',
    'Russn|Wheat beer shandy|russ maß|russenmaß|biermischgetränk weißbier|wheat shandy',
    wheat(straw) + at(34, 20, .46, citrus(gold, cream)),
    8,
  ],
  [
    'sake',
    'Sake|Sake|reiswein|japanischer reiswein|rice wine|sake wine|japanese rice wine',
    path('M15 5h17l-3 9q0 7 9 14 6 15-15 15T9 28q9-9 9-14Z', paper) + at(23, 30, .47, riceFlower) +
    path('M31 33h12l-2 9h-8Z', sky),
    -6,
  ],
  [
    'kirsch',
    'Kirschwasser|Cherry brandy|kirschbrand|kirschschnaps|kirschgeist|kirschwasser brandy',
    pour(sky, red, cherries),
    9,
  ],
  [
    'eggnog',
    'Eierpunsch|Eggnog|eggnogg|egg nog|eggnog drink',
    cup(straw, cream, halfEgg) + line('M12 22 7 8', brown, 3.8),
    7,
  ],
  [
    'egg-liqueur',
    'Eierlikör|Egg liqueur|eierlikoer|advocaat|eierlikör zum backen',
    bottle(straw, red, egg(cream)),
    -8,
  ],
  [
    'sangria',
    'Sangria|Sangria|sangriabowle|sangria bowle|rote sangria|red sangria',
    bowl(coral, berry) + at(18, 18, .48, citrus(gold, orange)) + at(32, 18, .48, apple(leaf)) +
    line('M36 21l6-14', ink, 3),
    -6,
  ],
  [
    'wine-spritzer',
    'Weinschorle|Wine spritzer|weißweinschorle|weinschorle weiß|weisswein schorle|weiße weinschorle|white wine spritzer',
    goblet(straw) + dots([[8, 11], [13, 5], [6, 20]], 2.3, sky, 1.8),
    -8,
  ],
  [
    'red-spritzer',
    'Rotweinschorle|Red wine spritzer|rotwein schorle|weinschorle rot|rote weinschorle',
    goblet(berry) + at(35, 14, .45, bubbles(blush)),
    8,
  ],
  [
    'frizzante',
    'Frizzante|Semi-sparkling wine|frizzantino|prosecco frizzante|perlwein|vino frizzante|frizzante wine',
    pour(green, straw, bubbles(cream)) + dots([[11, 11], [36, 9], [39, 18]], 2, sky, 1.9),
    7,
  ],
];
