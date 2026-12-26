import {
  at,
  berry,
  blue,
  blush,
  box,
  brown,
  cocoa,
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
  red,
  rust,
  sky,
  slate,
  straw,
  tan,
  teal,
  turn,
  wood,
} from './ink.mjs';

import { caseBox, crate, flower, grain, packet, sack, tin } from './vessels.mjs';
import { halfEgg } from './deli.mjs';
import { rice } from './grains.mjs';
import { cake } from './pastries.mjs';
import { herb } from './herbs.mjs';
import { corn } from './vegetables.mjs';
import { coconut, strawberry } from './fruit.mjs';
import { kernel, trio } from './nuts.mjs';
import { chunk } from './cheeses.mjs';
import { spice } from './baking.mjs';

const ear = (shade = gold) =>
  line('M24 7v36', ink, 3.8) +
  [0, 14].map((y) => at(24, 18 + y, .82, grain(shade))).join('');
const pile = (shade) =>
  path('M4 37Q8 23 14 23 24-2 34 22l9 15Z', shade, 3.8) + line('M16 28l5-6', tan, 3);
const flour = (band, face, bag = cream) => sack(bag, band, face) + line('M12 38h24', band, 2.1);
const cracked = dots([[11, 20], [23, 11], [37, 18], [31, 34], [15, 34]], 7.5, straw, 3.3);
const bean = (body) => path('M9 10Q25-4 39 15q8 17-11 24C10 50-2 28 9 10Z', body, 4);
const pretzel = path('M10 19 25 6l12 23-22 8Z', tan, 3.6) + line('M11 20l22 10', brown, 3.3);
const frosted = path('M6 17h36v21H6Z', tan, 3.5) +
  path('M6 12h36v16q-4 4-10-4-4 14-10 0-5-7-10 3L6 24Z', paper, 3.5);
const blackEye = bean(cream) + oval(18, 21, 6, 9, slate, 2.4);
export const mill = [
  [
    'spelt-grain',
    'Dinkel|Spelt|dinkelkörner|dinkelkorn|spelz|spelt grain|spelt berries',
    packet(tan, brown, ear(straw)),
    7,
  ],
  [
    'spelt-flour',
    'Dinkelmehl|Spelt flour|dinkel mehl|dinkelmehl 630|dinkelmehl typ 630|dinkelmehl 1050|dinkelmehl typ 1050|dinkelmehl hell|white spelt flour',
    flour(orange, ear(wood), paper),
    -8,
  ],
  [
    'whole-spelt',
    'Dinkelvollkornmehl|Wholegrain spelt flour|dinkel vollkornmehl|dinkelmehl vollkorn|vollkorndinkelmehl|vollkorn dinkelmehl|dinkel vollkorn mehl|wholemeal spelt flour|whole spelt flour|whole grain spelt flour',
    flour(brown, ear(brown) + dots([[9, 38], [38, 11], [38, 37]], 3.6, brown), tan),
    7,
  ],
  [
    'wholemeal-flour',
    'Vollkornmehl|Wholemeal flour|weizenvollkornmehl|weizen vollkornmehl|vollkornweizenmehl|vollkorn mehl|wholewheat flour|whole wheat flour|whole grain flour',
    flour(rust, trio(kernel(gold)), tan),
    -7,
  ],
  [
    'rye-grain',
    'Roggen|Rye|roggenkörner|roggenkorn|rye berries|rye grain',
    packet(cream, navy, trio(kernel(brown))),
    9,
  ],
  [
    'rye-flour',
    'Roggenmehl|Rye flour|roggen mehl|roggenmehl typ 1150|roggenmehl 1150|roggenvollkornmehl|vollkornroggenmehl|wholemeal rye flour',
    flour(navy, turn(27, ear(brown)), tan),
    7,
  ],
  [
    'buckwheat',
    'Buchweizen|Buckwheat|buchweizen geschält|buckwheat groats',
    packet(tan, teal, trio(pretzel)),
    -11,
  ],
  ['buckwheat-flour', 'Buchweizenmehl|Buckwheat flour|buchweizen mehl', flour(teal, pretzel), 9],
  [
    'green-spelt',
    'Grünkern|Green spelt|grünkernschrot|grünkern schrot|unripe spelt',
    sack(lime, olive, trio(kernel(olive))),
    7,
  ],
  [
    'chickpea-flour',
    'Kichererbsenmehl|Chickpea flour|kichererbsen mehl|gram flour|garbanzo flour|besan',
    flour(orange, trio(bean(gold)), straw),
    -8,
  ],
  ['oat-flour', 'Hafermehl|Oat flour|hafer mehl|oatmeal flour', flour(blue, cracked, paper), 8],
  [
    'rice-flour',
    'Reismehl|Rice flour|reis mehl|weißes reismehl|white rice flour',
    flour(red, rice(paper)),
    -9,
  ],
  ['coconut-flour', 'Kokosmehl|Coconut flour|kokos mehl', flour(teal, coconut, paper), 6],
  [
    'maize-flour',
    'Maismehl|Maize flour|mais mehl|corn flour|masa harina|yellow corn flour',
    flour(gold, corn, straw),
    -8,
  ],
  [
    'cake-flour',
    'Kuchenmehl|Cake flour|feinmehl|tortenmehl|pastry flour',
    flour(pink, cake(tan, cream, pink), paper),
    8,
  ],
  [
    'pizza-flour',
    'Pizzamehl|Pizza flour|pizza mehl|00 mehl|mehl typ 00|tipo 00|mehl 00|type 00 flour|00 flour',
    flour(
      green,
      path('M6 12q18-10 37 0L24 42Z', straw, 4) + dots([[16, 16], [29, 19], [24, 28]], 5, red, 2),
    ),
    7,
  ],
  [
    'bread-flour',
    'Brotmehl|Bread flour|brotbackmehl|strong white bread flour|strong flour|strong white flour',
    flour(berry, box(4, 11, 40, 26, 12, wood, 3.8) + line('M17 12l-3 9m15-9-3 9', ink, 3.4)),
    9,
  ],
  [
    'gf-flour',
    'Glutenfreies Mehl|Gluten-free flour|mehl glutenfrei|glutenfreies universalmehl|glutenfrei mehl|gf flour',
    flour(blue, ear(tan) + line('M6 40 42 7', red, 6)),
    9,
  ],
  ['oat-bran', 'Haferkleie|Oat bran|hafer kleie|oatbran', packet(sky, navy, cracked), -9],
  [
    'wheat-germ',
    'Weizenkeime|Wheat germ|weizenkeim|weizen keime|wheatgerm',
    packet(straw, gold, grain(leaf) + line('M14 39h20', brown, 3.9)),
    7,
  ],
  [
    'nutri-yeast',
    'Hefeflocken|Nutritional yeast|hefe flocken|hefeflocken vegan|edelhefe|edelhefeflocken|nährhefe|yeast flakes|nutritional yeast flakes|nooch',
    tin(gold, cream, cracked),
    -7,
  ],
  [
    'black-eyed-peas',
    'Augenbohnen|Black-eyed peas|augenbohne|schwarzaugenbohnen|kuhbohnen|blackeyed peas|black eyed beans|blackeye beans',
    trio(blackEye),
    9,
  ],
  [
    'sugar-glaze',
    'Zuckerglasur|Sugar glaze|puderzuckerglasur|zuckerguss|zitronenglasur|zitronenguss|royal icing|white icing|sugar icing',
    packet(pink, blush, frosted),
    -6,
  ],
  [
    'jam-sugar',
    'Gelierzucker|Jam sugar|gelierzucker 2:1|gelierzucker 3:1|gelierzucker 1:1|einmachzucker|gelling sugar|preserving sugar|jam setting sugar',
    sack(paper, berry, strawberry),
    9,
  ],
  [
    'pearl-sugar',
    'Hagelzucker|Pearl sugar|dekorzucker|grober zucker|nib sugar',
    packet(sky, navy, dots([[13, 16], [30, 12], [23, 28], [38, 31], [10, 36]], 6, paper, 3.5)),
    8,
  ],
  [
    'cinnamon-sugar',
    'Zimtzucker|Cinnamon sugar|zimt zucker|zucker und zimt|zimt und zucker|cinnamon and sugar',
    spice(wood, orange, pile(tan) + turn(22, line('M23 7v31', brown, 7))),
    -6,
  ],
  [
    'sugar-vanilla',
    'Vanillezucker|Vanilla sugar|vanillin zucker|vanillinzucker|vanille zucker|bourbon vanillezucker|vanilla flavoured sugar',
    packet(cream, wood, flower(paper, gold)),
    8,
  ],
  [
    'bakers-ammonia',
    'Hirschhornsalz|Baker’s ammonia|hirschhorn salz|backammonium|ammoniumbicarbonat|ammonium bicarbonate|baking ammonia',
    packet(cream, teal, line('M7 6q0 17 17 23Q41 23 41 6M24 29v12M14 8l5 8M34 8l-5 8', cocoa, 5.2)),
    -7,
  ],
  [
    'cocoa-powder',
    'Kakaopulver|Cocoa powder|backkakao|back kakao|kakao zum backen|kakao pulver|kakaopulver ungesüßt|kakaopulver zum backen|baking cocoa|unsweetened cocoa powder|cacao powder|cocoa',
    tin(brown, straw, pile(cocoa)),
    9,
  ],
  [
    'cocoa-butter',
    'Kakaobutter|Cocoa butter|kakao butter|cacao butter',
    at(23, 21, .89, chunk(cream, straw, paper), -10) + at(32, 32, .54, kernel(brown), 38),
  ],
  [
    'egg-replacer',
    'Ei-Ersatz|Egg replacer|eiersatz|eier ersatz|veganer ei ersatz|egg substitute|vegan egg replacer',
    caseBox(leaf, olive, halfEgg + at(35, 32, .74, herb(green))),
    -8,
  ],
  [
    'biscuit-mix',
    'Keksbackmischung|Biscuit mix|kekse backmischung|plätzchenbackmischung|cookie mix|cookie dough mix',
    crate(tan, brown, dot(24, 24, 17, wood, 3.8) + dots([[16, 20], [30, 20], [24, 31]], 3, cocoa)),
    5,
  ],
];
