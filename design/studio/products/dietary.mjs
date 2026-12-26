import {
  at,
  berry,
  blue,
  blush,
  brown,
  cocoa,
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
  oval,
  paper,
  plum,
  red,
  rust,
  sky,
  snow,
  straw,
  tan,
  teal,
  violet,
  wood,
} from './ink.mjs';

import { carton, curls, drop, grain, pot, sack, seedPod, tray, tub } from './vessels.mjs';
import { cherries, coconut, mango } from './fruit.mjs';
import { chunk, wedge } from './cheeses.mjs';
import { almond, cashew } from './nuts.mjs';
import { hazel } from './breakfast.mjs';
import { leafPair } from './bath.mjs';
import { bar } from './chocolate.mjs';
import { squeeze } from './sauces.mjs';
import { bun } from './bread.mjs';

// A mark hints at the distinguishing word in the item's name. A drawing
// never confirms ingredients, allergens or the contents of a real product.
const diagonal = line('M8 40 40 8', red, 5);
const noMilk = drop(sky) + diagonal;
const noGluten = grain(gold) + diagonal;
const soy = seedPod(lime) + dots([[19, 17], [28, 22], [22, 31]], 3.6, green);
const pea = dots([[16, 16], [32, 19], [22, 33]], 10, leaf, 3.8);
const rice = at(16, 19, .78, oval(24, 24, 9, 19, cream, 3.8), 31) +
  at(32, 27, .73, oval(24, 24, 9, 19, cream, 4), -29);
const leafBadge = at(32, 15, .47, leafPair);
const dairyBadge = dot(34, 31, 9, snow, 2) + at(34, 31, .36, noMilk);
const crisps = (hue, crumbs) =>
  oval(24, 30, 17, 10, hue) +
  oval(24, 23, 17, 10, cream) + oval(24, 16, 17, 10, hue) +
  dots([[15, 16], [20, 12], [23, 21], [32, 17], [29, 11], [24, 15]], 1.8, crumbs);
const slices = [34, 24, 14].map((y) => oval(24, y, 16, 8, blush, 3)).join('');
const mince = line(
  'M8 12q9-8 17-2t14 0M8 21q9-8 17-2t14 0M8 30q9-8 17-2t14 0M8 39q9-8 17-2t14 0',
  brown,
  6,
);
const falafel = dot(24, 24, 18, brown, 3.2) +
  dots([[15, 18], [21, 12], [30, 20], [24, 33], [34, 29]], 2.5, gold);
const cookie = (hue, bit) =>
  dot(24, 24, 19, hue, 3) + dots([[17, 15], [29, 15], [24, 24], [14, 29], [30, 33]], 2.5, bit);

export const dietary = [
  [
    'lf-milk',
    'Laktosefreie Milch|Lactose-free milk|milch laktosefrei|laktosefrei milch|milch ohne laktose|laktosefreie vollmilch|vollmilch laktosefrei|h milch laktosefrei|laktosefreie h milch|laktosefreie frischmilch|milch lakto frei|laktofreie milch|lactosefreie milch|milch lactosefrei|laktose freie milch|lactofree milk|milk lactose free|lactose free whole milk|milk without lactose',
    carton(violet, paper, noMilk),
    7,
  ],
  [
    'lf-yogurt',
    'Laktosefreier Joghurt|Lactose-free yogurt|laktosefreier jogurt|joghurt laktosefrei|jogurt laktosefrei|joghurt ohne laktose|naturjoghurt laktosefrei|laktosefreier naturjoghurt|lactosefreier joghurt|joghurt lactosefrei|lactose free yoghurt|lactofree yogurt|yogurt lactose free',
    pot(paper, lavender, noMilk),
    -8,
  ],
  [
    'lf-quark',
    'Laktosefreier Quark|Lactose-free quark|quark laktosefrei|laktosefreier magerquark|magerquark laktosefrei|laktosefreier topfen|topfen laktosefrei|lactose free curd|lactose free fromage frais',
    tub(lavender, plum, noMilk),
    6,
  ],
  [
    'lf-cream',
    'Laktosefreie Sahne|Lactose-free cream|sahne laktosefrei|sahne ohne laktose|laktosefreie schlagsahne|schlagsahne laktosefrei|schlagobers laktosefrei|obers laktosefrei|rahm laktosefrei|lactose free whipping cream|lactose free heavy cream|lactofree cream',
    pot(lavender, plum, curls(paper)) + dairyBadge,
    7,
  ],
  [
    'lf-butter',
    'Laktosefreie Butter|Lactose-free butter|butter laktosefrei|butter ohne laktose|butter lactosefrei|lactose free block butter|lactofree butter',
    at(21, 24, .92, chunk(straw, gold, cream)) + dairyBadge,
    -9,
  ],
  [
    'lf-cheese',
    'Laktosefreier Käse|Lactose-free cheese|käse laktosefrei|käse ohne laktose|laktosefreier scheibenkäse|lactose free sliced cheese|lactofree cheese',
    at(22, 24, .93, wedge()) + dairyBadge,
    7,
  ],
  [
    'lf-spread',
    'Laktosefreier Frischkäse|Lactose-free cream cheese|frischkäse laktosefrei|lactosefreier frischkäse|frischkäse ohne laktose|lactose free soft cheese',
    tub(snow, blue, curls(paper)) + dairyBadge,
    -6,
  ],
  [
    'pea-milk',
    'Erbsendrink|Pea milk|erbsenmilch|erbsen milch|erbsendrink barista|erbsendrink ungesüßt|erbsen drink|erbsenprotein drink|pea drink|pea protein milk|pea based milk',
    carton(leaf, cream, pea),
    7,
  ],
  [
    'rice-milk',
    'Reisdrink|Rice milk|reismilch|reis milch|reis drink|reisdrink natur|reisdrink ungesüßt|rice drink|unsweetened rice milk',
    carton(tan, paper, rice),
    -8,
  ],
  [
    'coconut-drink',
    'Kokosdrink|Coconut drink|kokos drink|kokosnussdrink|kokosdrink ungesüßt|kokosdrink natur|coconut milk drink|coconut beverage|unsweetened coconut drink',
    carton(sky, cream, coconut),
    8,
  ],
  [
    'nut-drink',
    'Haselnussdrink|Hazelnut milk|haselnussmilch|haselnuss drink|haselnuss milch|nussmilch|haselnussdrink ungesüßt|hazelnut drink|nut milk',
    carton(wood, cream, hazel),
    -6,
  ],
  [
    'cashew-drink',
    'Cashewdrink|Cashew milk|cashewmilch|cashew drink|cashew milch|cashew drink ungesüßt|cashew milk drink|unsweetened cashew milk',
    carton(lavender, tan, cashew),
    6,
  ],
  [
    'choc-oat',
    'Schoko-Hafermilch|Chocolate oat milk|hafermilch schoko|haferdrink schoko|schokohafermilch|schoko haferdrink|kakao hafermilch|haferdrink kakao|hafer kakao|schokoladenhafermilch|choc oat milk|chocolate oat drink|oat milk chocolate',
    carton(cocoa, tan, grain(cream)) + at(34, 32, .4, bar(brown, straw), 11),
    7,
  ],
  [
    'soy-cream',
    'Sojasahne|Soy cream|soja sahne|sojacreme|soja cuisine|sojacuisine|soja creme|soja zum kochen|soja kochcreme|soja kochsahne|sojasahne zum kochen|soya cream|soya single cream|soy cooking cream|soya cooking cream',
    at(23, 25, .89, carton(leaf, paper, soy), -7) + at(35, 12, .4, curls(cream)),
  ],
  [
    'oat-cream',
    'Hafersahne|Oat cream|hafer sahne|hafercreme|hafer creme|hafer cuisine|hafercuisine|hafer kochsahne|hafersahne zum kochen|hafer zum kochen|hafer kochcreme|oat cuisine|oat cooking cream|oat creamer|oat single cream',
    at(25, 24, .89, carton(tan, paper, grain(straw)), 7) + at(12, 13, .43, curls(cream)),
  ],
  [
    'plant-cream',
    'Vegane Sahne|Plant cream|pflanzliche sahne|vegane kochsahne|vegane schlagsahne|sahne vegan|sahneersatz|schlagcreme vegan|vegan cream|plant based cream|vegan whipping cream|dairy free cream',
    pot(mint, teal, curls(paper)) + leafBadge,
    -5,
  ],
  [
    'plant-yogurt',
    'Veganer Joghurt|Plant yogurt|veganer jogurt|veganes joghurt|joghurt vegan|pflanzenjoghurt|pflanzlicher joghurt|joghurtalternative|joghurt ohne milch|vegan yogurt|vegan yoghurt|plant based yogurt|plant based yoghurt|dairy free yogurt|dairy free yoghurt',
    pot(cream, leaf, leafPair),
    8,
  ],
  [
    'almond-yogurt',
    'Mandeljoghurt|Almond yogurt|mandel joghurt|mandeljogurt|mandeljoghurt natur|joghurt mandel|almond yoghurt|almond milk yogurt|almond milk yoghurt',
    pot(cream, tan, almond),
    -8,
  ],
  [
    'plant-cheese',
    'Veganer Käse|Vegan cheese|käse vegan|veganer scheibenkäse|vegane käsescheiben|veganer reibekäse|veganer pizzakäse|käsealternative|käseersatz|pflanzlicher käse|vegan cheese slices|cheese alternative|dairy free cheese|plant based cheese',
    at(21, 26, .88, wedge(straw, gold, cream)) + leafBadge,
    7,
  ],
  [
    'plant-spread',
    'Veganer Frischkäse|Vegan cream cheese|frischkäse vegan|pflanzlicher frischkäse|frischkäsealternative|frischkäse ersatz|plant based cream cheese|dairy free cream cheese',
    tub(cream, teal, leafPair),
    -6,
  ],
  [
    'plant-deli',
    'Veganer Aufschnitt|Vegan deli slices|veganer wurstaufschnitt|veggie aufschnitt|vegetarischer aufschnitt|vegane wurstscheiben|aufschnitt vegan|vegane mortadella|vegane salami|vegan ham|vegan cold cuts|plant based slices|meat free slices|veggie slices',
    tray(mint, slices) + leafBadge,
    -7,
  ],
  [
    'plant-mince',
    'Veganes Hack|Vegan mince|veganes hackfleisch|hackfleisch vegan|hack vegan|veggie hack|veggiehack|vegetarisches hack|vegetarisches hackfleisch|sojahack|soja hack|pflanzliches hack|veganes faschiertes|vegetarian mince|plant based mince|veggie mince|meat free mince|plant based ground meat',
    tray(leaf, mince) + leafBadge,
    7,
  ],
  [
    'meat-alternative',
    'Fleischersatz|Plant-based meat|fleischalternative|fleischersatzprodukte|pflanzlicher fleischersatz|veganes fleisch|veggiefleisch|meat substitute|meat alternative|vegan meat|meat substitutes',
    tray(mint, dots([[15, 19], [32, 15], [27, 33]], 10, tan, 3)) + at(16, 32, .57, leafPair),
    -6,
  ],
  [
    'falafel',
    'Falafel|Falafel|falafeln|falafelbällchen|falafel bällchen|falafelbälle|kichererbsenbällchen|falafel balls|falafels|chickpea balls',
    at(16, 29, .6, falafel) + at(22, 14, .58, falafel) + at(33, 29, .56, falafel) +
    at(35, 13, .45, leafPair),
    4,
  ],
  [
    'vegan-mayo',
    'Vegane Mayo|Vegan mayo|vegane mayonnaise|mayo vegan|mayonnaise vegan|vegane majonaise|vegan mayonnaise|egg free mayonnaise|eggless mayo',
    squeeze(cream, leaf, leafPair),
    -7,
  ],
  [
    'vegan-choc',
    'Vegane Schokolade|Vegan chocolate|vegane schoki|schokolade vegan|schokolade ohne milch|pflanzliche schokolade|plant based chocolate|dairy free chocolate|vegan chocolate bar',
    bar(cocoa, leaf) + at(33, 31, .43, leafPair),
    9,
  ],
  [
    'gf-oats',
    'Glutenfreie Haferflocken|Gluten-free oats|haferflocken glutenfrei|glutenfreie haferflocken zart|glutenfreier hafer|hafer glutenfrei|gluten free porridge oats|gluten free rolled oats|gf oats',
    sack(cream, teal, noGluten),
    6,
  ],
  [
    'gf-rolls',
    'Glutenfreie Brötchen|Gluten-free rolls|brötchen glutenfrei|glutenfreies brötchen|glutenfreie semmeln|glutenfreies weckerl|glutenfreie brötchen zum aufbacken|gf rolls|gluten free bread rolls|gluten free roll|gluten free buns',
    at(23, 27, .93, bun(tan)) + at(33, 14, .51, noGluten),
    -8,
  ],
  [
    'gf-biscuits',
    'Glutenfreie Kekse|Gluten-free biscuits|kekse glutenfrei|glutenfreier keks|glutenfreie cookies|glutenfreies gebäck|gf cookies|gf biscuits|gluten free cookies|gluten free cookie',
    at(19, 24, .81, cookie(tan, cocoa)) + at(32, 28, .58, noGluten),
    9,
  ],
  [
    'corn-cakes',
    'Maiswaffeln|Corn cakes|maiswaffel|mais waffeln|mais waffel|maiswaffeln gesalzen|maiswaffeln natur|corn thins|corn crackers|puffed corn cakes',
    crisps(straw, wood) + at(33, 33, .43, grain(gold)),
    -8,
  ],
  [
    'lentil-cakes',
    'Linsenwaffeln|Lentil cakes|linsenwaffel|linsen waffeln|linsenwaffeln gesalzen|linsen waffel|puffed lentil cakes|lentil thins',
    crisps(blush, rust) + at(34, 32, .46, pea),
    6,
  ],
  [
    'cherry-yogurt',
    'Kirschjoghurt|Cherry yogurt|kirsch joghurt|kirschjogurt|joghurt kirsche|kirschjoghurt mit kirschen|kirschjoghurt mit stücken|cherry yoghurt|black cherry yogurt',
    pot(cream, berry, cherries),
    6,
  ],
  [
    'mango-yogurt',
    'Mangojoghurt|Mango yogurt|mango joghurt|mangojogurt|joghurt mango|joghurt mit mango|mango yoghurt|mango fruit yogurt',
    pot(cream, gold, mango),
    -7,
  ],
];
