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
  grey,
  ink,
  leaf,
  line,
  mint,
  navy,
  orange,
  oval,
  paper,
  path,
  red,
  sky,
  snow,
  straw,
  tan,
  wood,
} from './ink.mjs';

import { carton, drop, flower, grain, pot, shine, tub } from './vessels.mjs';
import { leafPair } from './bath.mjs';
import { citrus, grapes, strawberry } from './fruit.mjs';
import { wedge } from './cheeses.mjs';
const cornerPot = (fruit, mark) =>
  path('M7 16h34l-4 23H11Z', snow) + path('M13 18h28l-4 21H27Z', paper) +
  box(5, 9, 38, 16, 5, cream) + path('M27 9H9q-4 0-4 5v6q0 5 5 5h4Z', fruit) + mark;
const dotsOnTop = dots([[15, 14], [10, 19], [20, 12]], 2, tan, 1.4);
const dairy = (shade) =>
  path('M16 9h16v6q6 4 6 10l-2 17H12l-2-17q0-7 6-10Z', shade) +
  box(14, 5, 20, 7, 2, coral) + path('M10 19q8-2 17 2l11-1-2 13q-9-3-24 0Z', paper);
const potDuo = (shade, top, mark) =>
  at(31, 19, .65, pot(paper, shade, mark), 9) + at(16, 28, .69, pot(paper, top, mark), -8);
const lid = (shade, icon) =>
  box(6, 11, 36, 26, 6, shade) + box(6, 5, 36, 25, 6, paper) +
  at(24, 18, .54, icon) + line('M16 34h17', paper, 2.4);
const bar = (base, coat) =>
  path('M5 21 17 9h26v19L30 39H5Z', coat) +
  box(5, 21, 26, 18, 3, base) + path('M5 22 17 9h26L31 22Z', coat);
const bowl = (shade) =>
  path('M5 18q3 26 19 24 16 0 19-24Z', paper) + oval(24, 18, 19, 10, shade) +
  line('M11 28q14 6 26 0', blush, 4);
const fruitMix = at(16, 17, .47, strawberry, -25) + at(28, 16, .48, grapes(), 13) +
  at(33, 23, .4, citrus(orange, straw), 19);
const chocolateBand = line('M7 29h21', cocoa, 3.8);
export const coldcase = [
  [
    'corner-yogurt',
    'Joghurt mit Ecke|Split yogurt pot|joghurt mit der ecke|der joghurt mit der ecke|joghurt mit topping|müller joghurt mit der ecke|eckenjoghurt|müller ecke|joghurt mit fruchtecke|joghurt mit knusper ecke|fruchtjoghurt mit ecke|split yogurt|split yoghurt|corner yogurt|corner yoghurt|fruit corner|yogurt with toppings|split pot yoghurt|split pot yogurt|split yoghurt pot|yoghurt with toppings',
    cornerPot(coral, at(28, 17, .4, strawberry, -34) + line('M17 31h9', blue, 3.5)),
    -10,
  ],
  [
    'muesli-yogurt',
    'Joghurt mit Müsli|Yogurt with granola|joghurt mit müsli topping|joghurt mit haferflocken|joghurt mit granola|müsli joghurt|müslijoghurt|granola yogurt|yoghurt with granola|yogurt with muesli|yoghurt with muesli',
    cornerPot(wood, dotsOnTop + at(29, 18, .35, grain(gold))) + line('M33 16 40 5', ink, 3),
    8,
  ],
  [
    'milk-drink',
    'Milchmix|Flavoured milk|milchmischgetränk|milchmischgetränke|milchdrink|milchdrinks|milchmixgetränk|milch mit geschmack|getränk auf milchbasis|milchmixe|müllermilch|müller milch|flavored milk|flavoured milk drink|milk drink|milk drinks|milk mix drink',
    dairy(tan) + at(24, 26, .42, drop(brown)),
    -9,
  ],
  [
    'plant-milk',
    'Pflanzendrink|Plant milk|pflanzendrink ungesüßt|pflanzenmilch|milchalternative|pflanzen drink|pflanzen milch|milchersatz|ersatzmilch|vegane milch|pflanzenbasierte milch|plant based milk|non dairy milk|non dairy milk drink|nondairy milk|dairy free milk|vegan milk|plant based milk drink|plant drink|milk alternative',
    carton(leaf, paper, leafPair),
    -6,
  ],
  [
    'fruit-curd',
    'Fruchtquark|Fruit quark|quark mit obst|früchtequark|erdbeerquark|speisequark mit früchten|quarkdessert|frucht quark|strawberry quark|quark with fruit',
    tub(blush, coral, strawberry) + path('M9 10Q11 3 19 9', red),
    -7,
  ],
  [
    'fresh-cheese',
    'Fromage frais|Fromage frais|petits suisses|petit suisse|fromage blanc|fromage frais nature|fromage frais pots|frischkäsezubereitung',
    potDuo(mint, paper, flower(gold)),
    5,
  ],
  [
    'dessert-pot',
    'Dessertbecher|Dessert pots|milchdessert|sahnedessert|dessert|desserts|dessert im becher|dessertcreme|puddingbecher|dessert becher|dessert pot|dessert cup|pudding pots|chilled pot dessert|milk dessert|pudding cup',
    path('M7 19h34l-5 23H13Z', cocoa) + path('M9 25h30l-1 7H11Z', tan) +
    path('M5 19q3-8 9-7 1-6 10-6 9 2 9 7 6 0 10 6Z', paper) + dot(20, 8, 4, red, 2),
    -9,
  ],
  [
    'fruit-pot',
    'Obstbecher|Fruit pot|früchtebecher|fruchtbecher|geschnittenes obst|frisches obst im becher|früchtemix becher|obstsalat im becher|fresh fruit snacking pot|fruit snack pot|fresh fruit cup|fruit cups|fruit pots|fruit cup|cut fruit|fresh cut fruit|fruit cocktail cup',
    bowl(sky) + fruitMix,
    6,
  ],
  [
    'spread-butter',
    'Streichbutter|Spreadable butter|streichzart|butter streichzart|streichzarte butter|streichfähige butter|butter im becher|weiche butter|butter spread|soft butter',
    lid(straw, flower(cream, wood)) + path('M18 7q9 0 9 6', straw, 0),
    -12,
  ],
  [
    'half-butter',
    'Halbfettbutter|Light butter|leichte butter|butter leicht|streichbutter leicht|halbfett butter|reduced fat butter|low fat butter',
    box(6, 15, 36, 25, 4, straw) + path('M6 22 19 9h23L29 22Z', cream) + path('M26 16h15v24H26Z', sky) +
    at(33, 28, .31, drop(paper)),
    6,
  ],
  [
    'plant-butter',
    'Pflanzliche Butter|Vegan butter|pflanzenbutter|vegane butter|vegane margarine|veganes streichfett|pflanzliche margarine|pflanzlicher butterersatz|pflanzliche butteralternative|vegane butteralternative|veganer butterersatz|vegan spread|dairy free butter|dairy free spread|dairy free margarine|vegan margarine|plant butter|non dairy spread|plant based butter|plant based margarine',
    tub(cream, mint, leafPair),
    9,
  ],
  [
    'cheese-triangles',
    'Schmelzkäseecken|Cheese triangles|schmelzkäse ecken|käseecken|sahne schmelzkäse ecken|käseecke|schmelzkäseecke|cheese triangle|cheese wedges in foil|foil cheese triangles',
    at(23, 16, .72, wedge(cream, grey, sky), 12) + at(22, 31, .74, wedge(cream, snow, coral), -15),
  ],
  [
    'nut-wafer',
    'Milchwaffel mit Nüssen|Hazelnut milk wafer|milchwaffeln mit nüssen|karamell nuss riegel|maxi king|maxiking|kinder maxi king|kinder maxiking|haselnuss karamell waffel|gekühlte nusswaffel|milchwaffel mit karamell|hazelnut milk wafers|caramel milk wafer|chilled chocolate wafer|chocolate milk bar',
    bar(paper, brown) + line('M11 29h14', wood, 4.4) +
    dots([[13, 17], [20, 12], [25, 17], [32, 13], [37, 25]], 2.2, tan, 1.5),
    12,
  ],
  [
    'milk-sponge',
    'Schoko-Milchkuchen|Chocolate cream slice|schoko milchschnitte|schokoschnitte|milchkuchen|kinder pingui|pingui|sahneschnitte schoko|chilled chocolate cake|chocolate cream snack|chocolate cream slices',
    bar(paper, cocoa) + chocolateBand + line('M14 18l7-7m1 7 7-7m2 7 7-7', tan, 2.1),
    -10,
  ],
  [
    'waxed-cheese',
    'Mini-Käse|Mini cheese|mini käse im wachs|minikäse|mini-käse|kleiner käse in wachs|käsetaler|babybel|mini babybel|baby bel|babybels|käse in wachs|mini cheese wheels|waxed cheese|mini cheese wheel',
    oval(24, 28, 18, 14, red, 2.7) + oval(24, 23, 18, 14, cream, 2.5) +
    path('M7 25Q25 37 42 17q1 23-22 20-11-3-13-12Z', red) + path('M26 27Q35 8 43 7l-4 16Z', coral),
    -9,
  ],
  [
    'hazelnut-praline',
    'Haselnusspraline|Hazelnut praline|haselnusspralinen|nusspralinen|nougatpralinen|nougatpraline|nougat pralinen|nuss nougat pralinen|nusspraline|noisette|noisette pralinen|nougatkugeln|noisette schokolade|hazelnut pralines|hazelnut truffle|nougat pralines|chocolate hazelnut pralines',
    path('M7 25Q7 7 24 8 40 8 41 25Z', brown) + path('M5 24h38l-5 15H11Z', gold) +
    line('M12 26 16 36m4-10 1 11m6-11-1 11m9-11-3 10') + dot(26, 12, 8, tan, 2.1) +
    line('M27 7q-6 3-4 7', cream, 2.5),
    -9,
  ],
  [
    'fireworks',
    'Feuerwerk|Fireworks|silvesterfeuerwerk|raketen|silvesterraketen|feuerwerkskörper|feuerwerksraketen|silvester raketen|feuerwerk silvester|firework|firework rockets|fireworks pack|firecrackers',
    line('M18 25v18', ink, 3.5) + box(12, 12, 12, 22, 2, coral) + path('M7 15l11-11 11 11Z', berry) +
    line('M13 23l10-6m-10 13 10-6', cream, 3) + at(34, 30, .49, shine(gold)) +
    dots([[38, 16], [32, 35]], 2.2, blue, 1.3),
    17,
  ],
  [
    'dairy-spread',
    'Milchmischstreichfett|Dairy spread|buttermischung|milchstreichfett|mischstreichfett|butter mit rapsöl|butter rapsöl|butter mit öl|butter mischung|butter blend|dairy spreads|butter with rapeseed oil|butter and oil blend|buttery spread|spreadable butter with oil|butter with oil',
    tub(sky, navy, drop(paper)) + at(35, 32, .42, grain(straw)),
    -6,
  ],
  [
    'cheese-spread',
    'Streichkäse|Cheese spread|käseaufstrich|käse aufstrich|käsecreme|schmelzkäsecreme|streichschmelzkäse|käse zum streichen|käsecreme im becher|cremiger schmelzkäse|cheese spreads|cheese dip|spreadable cheese|cheese spread tub',
    path('M7 16h34l-4 18q-12 9-26 0Z', straw) + oval(24, 16, 17, 7, cream) +
    line('M12 16q17 7 19-1l8-10', orange, 3) + at(32, 32, .6, wedge(gold, orange), 7),
    -4,
  ],
];
