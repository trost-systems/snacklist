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
  line,
  mint,
  navy,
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
  snow,
  steel,
  straw,
  tan,
  teal,
  turn,
  wood,
} from './ink.mjs';

import { caseBox, crate, grain, heart, packet, pot, tin, tray } from './vessels.mjs';
import { loaf } from './bread.mjs';
import { cake } from './pastries.mjs';
import { cold, fries, pizza } from './frozen.mjs';
import { corn, potato } from './vegetables.mjs';
import { broccoli, lettuce } from './greens.mjs';
import { fillet, prawn } from './seafood.mjs';
import { herb } from './herbs.mjs';
import { meat } from './cuts.mjs';
import { burger, sausage } from './sausages.mjs';
import { nuggets } from './poultry.mjs';
import { peanut } from './breakfast.mjs';
import { bow } from './staples.mjs';
const grainSlash = grain(gold) + line('M9 39 39 7', coral, 6);
const pie = (filling) =>
  path('M7 23h34l-4 14q-15 6-26 0Z', steel) + line('M15 28l2 9m7-10v9m9-7-2 8') +
  path('M5 24Q4 10 24 8q18 1 19 16-21 7-38 0Z', tan) + line('M13 18l5-4m6 5v-6m7 1 4 4', filling, 3.8);
const breaded = (outer, centre) =>
  path('M39 13Q46 20 39 32 30 43 12 38L7 24Q26 2 39 13Z', outer) + oval(17, 30, 12, 10, cream) +
  oval(17, 30, 7, 5, centre, 2) + dots([[25, 18], [36, 20], [30, 25]], 1.8, brown);
const meatStack = (shade) =>
  oval(24, 30, 18, 8, brown, 3.2) + oval(24, 23, 18, 8, shade, 3.2) + oval(24, 16, 18, 8, coral, 3.2) +
  line('M15 16h6m4 0h8M23 13h5', cream, 2.4);
const frank = (shade) => box(6, 19, 36, 11, 5.5, shade, 2.3) + line('M14 23h12', cream, 2);
const three = (shade) =>
  at(23, 12, .91, frank(shade)) + at(25, 23, .91, frank(shade)) + at(23, 34, .91, frank(shade));
const canOfMeat = box(8, 9, 32, 31, 7, steel) + box(8, 15, 32, 19, 2, coral) +
  line('M13 12h11m-10 25h10', snow, 2.6);
const snackStick = (shade) =>
  path('M19 11 17 6h14l-2 5v29l-5 3-5-3Z', shade, 2.5) + line('M20 13h8m-8 22h8', straw, 2.6);
const potatoMix = at(16, 28, .62, potato, -10) + at(29, 17, .66, potato, 8) + at(32, 33, .52, potato, 4);
const leafMark = at(34, 14, .47, herb(leaf));
const bakes = at(16, 25, .66, cake(wood, tan, cream), -21) +
  at(29, 28, .65, cake(brown, tan, cocoa), 13);
const pulses = dots([[16, 14], [32, 33]], 10, brown, 3) + dots([[32, 14], [12, 33]], 8, straw, 3.2);
const herbPot = box(12, 9, 24, 33, 5, mint) + box(10, 6, 28, 8, 2, green) +
  dots([[18, 25], [27, 19], [32, 27], [21, 35], [29, 36], [16, 31]], 2.2, green);
const leaves = at(17, 22, .64, lettuce()) + at(28, 28, .72, lettuce(plum, pink)) +
  at(25, 14, .62, lettuce(green, leaf));
const instant = (symbol) => pot(cream, coral, symbol) + line('M31 14l7-8', ink, 3.5);
const meal = (base) =>
  box(5, 9, 38, 30, 5, slate) + box(9, 13, 16, 22, 4, cream, 2) +
  box(28, 13, 11, 10, 2, leaf, 2) + box(28, 25, 11, 10, 2, gold, 2) + at(17, 24, .4, base);
const chip = (shade) =>
  path('M13 8Q31 3 39 11 35 36 15 42 2 26 13 8Z', shade, 3.4) + line('M16 12q-4 12 2 23', cream, 3.1);
const pud = path('M6 17h36l-5 18q-15 11-26 0Z', wood) +
  path('M6 13Q11 4 22 9 40 4 43 19 41 29 24 27 3 27 6 13Z', straw) +
  oval(24, 18, 11, 6, brown, 2.3) + line('M15 30l2 6m14-6-2 6');
export const grocer = [
  [
    'gf-loaf',
    'Glutenfreies Brot|Gluten-free bread|glutenfreibrot|brot glutenfrei|glutenfreies toastbrot|glutenfreier toast|glutenfreies vollkornbrot|glutenfrei brot|gf bread|wheat free bread|gf loaf|gluten free loaf|gluten free toast',
    loaf(tan, paper) + at(18, 25, .61, grainSlash),
    -7,
  ],
  [
    'gf-cereal',
    'Glutenfreie Cerealien|Gluten-free cereal|glutenfreie cornflakes|glutenfreie zerealien|glutenfreies müsli|müsli glutenfrei|glutenfreie frühstücksflocken|gf cereal|gluten free breakfast cereal|gluten free breakfast cereals|gluten free cornflakes|gluten free cereals|gf cornflakes',
    crate(sky, navy, grainSlash) + dots([[13, 15], [24, 18], [11, 35]], 1.8, cream),
    7,
  ],
  [
    'gf-pizza',
    'Glutenfreie Pizza|Gluten-free pizza|glutenfrei pizza|pizza glutenfrei|tk pizza glutenfrei|gf pizza|gluten free frozen pizza',
    caseBox(blue, navy, pizza) + at(31, 15, .47, grainSlash),
    -9,
  ],
  [
    'overnight',
    'Overnight Oats|Overnight oats|overnight oats fertig|fertige overnight oats|overnight müsli|overnight oat pot|overnight oat cups',
    box(9, 14, 30, 28, 5, tan) + box(10, 18, 28, 9, 2, berry, 1.9) + box(7, 8, 34, 8, 3, steel) +
    dots([[14, 32], [19, 36], [25, 32], [33, 36]], 2.5, cream),
    4,
  ],
  [
    'instant-pasta',
    'Instant-Pasta|Instant pasta|instantpasta|nudeln im becher|tassenpasta|tassen nudeln|nudel snack|nudelsnack|fünf minuten terrine|5 minuten terrine|5 minuten terrine nudeln|instant macaroni|pasta pot|instant pasta pot|pasta cups|cup pasta|quick pasta',
    instant(bow(straw)),
    -6,
  ],
  [
    'snack-cakes',
    'Küchlein|Snack cakes|minikuchen|mini kuchen|küchlein einzeln|kuchenriegel|kuchensnack|kuchen snack|snack cake|individual cakes|wrapped cakes|mini cakes|pack of individual cakes',
    path('M6 7H42L40 15 42 39H6l2-24Z', sky) + path('M6 7H42l-2 7H8ZM7 33h34l1 6H6Z', paper) +
    at(24, 22, .86, bakes),
    -7,
  ],
  [
    'yorkshire',
    'Yorkshire-Pudding|Yorkshire puddings|yorkshire puddings|yorkshire pudding|yorkies|frozen yorkshire puddings|yorkshire puds',
    pud,
    -7,
  ],
  [
    'microwave-meal',
    'Fertiggericht|Ready meal|fertiggerichte|fertig essen|fertigessen|fertigmenü|fertigmenüs|mikrowellengericht|mikrowellengerichte|fertig gericht|fertigmahlzeit|ready meals|ready cooked meals|ready made meals|microwave meals|microwave meal|tv dinner|frozen dinner|meal tray|prepared meals',
    meal(meat()),
    -10,
  ],
  [
    'veggie-patties',
    'Gemüseburger|Veggie burger|gemüse burger|veggieburger|veggie burger patties|vegetarischer burger|veganer burger|vegane burger|vegane burger patties|fleischlose burger|linsenburger|bohnenburger|vegetarische patties|veggie patty|plant burger|vegetarian burger|vegan burgers|veggie burgers|vegetarian burgers|vegan burger|bean burger|plant based burgers|plant based burger|veggie patties',
    burger + leafMark,
    6,
  ],
  [
    'plant-grill',
    'Vegetarisches Grillgut|Vegetarian grills|veganes grillgut|veganes grillfleisch|vegetarisches grillfleisch|sojasteak|vegane steaks|veganes steak|veganes grillsteak|vegetarische steaks|fleischersatz zum grillen|vegetarian grill|vegan steak|plant based steak|meat free grills|vegan grills|vegetarian steaks',
    tray(mint, meat(wood, tan) + line('M11 20l5-6m4 14 8-11m0 14 5-7', brown, 3.4)) + leafMark,
    -7,
  ],
  [
    'plant-sausages',
    'Vegane Würstchen|Meat-free sausages|vegetarische würstchen|vegane wurst|vegetarische wurst|vegane bratwurst|vegetarische bratwurst|veggiewurst|sojawürstchen|veggie würstchen|vegane würstel|vegane wiener|vegane bratwürste|vegan sausages|veggie sausages|vegan sausage|vegetarian sausages|plant based sausages|meatless sausages|vegan hot dogs',
    at(23, 26, .89, three(tan), -17) + leafMark,
  ],
  [
    'plant-cutlet',
    'Veganes Schnitzel|Veggie schnitzel|vegane schnitzel|schnitzel vegan|schnitzel vegetarisch|fleischfreies schnitzel|vegetarisches schnitzel|vegetarische schnitzel|vegan schnitzel|plant based schnitzel|vegetarian schnitzel|meat free schnitzel',
    fillet(gold, wood) + dots([[16, 17], [26, 22], [14, 26], [28, 14], [33, 25]], 1.8, brown) + leafMark,
    5,
  ],
  [
    'plant-nuggets',
    'Vegane Nuggets|Vegan nuggets|veggie nuggets|vegetarische nuggets|vegane chicken nuggets|vegane hähnchennuggets|vegan chicken nuggets|meat free nuggets|plant based nuggets|veggie chicken nuggets',
    dots([[14, 20], [32, 30], [17, 34]], 9, gold, 2.5) +
    dots([[10, 19], [17, 23], [29, 31], [19, 36]], 1.7, brown) + leafMark,
    5,
  ],
  [
    'frozen-patties',
    'TK-Burger|Frozen burgers|tiefkühlburger|tk patties|tk burger patties|burger patties tk|burger tiefgefroren|burger gefroren|tk hamburger|frozen burger patties|frozen hamburgers|frozen beef burgers|frozen patties',
    cold(sky, meatStack(brown)),
    -6,
  ],
  [
    'loin-steak',
    'Lendensteak|Loin steak|lendensteaks|schweinelendensteak|schweinelendensteaks|rückensteak|rückensteaks|schweinerückensteak|schweinerücken|schweinelachssteak|pork loin|pork loin steak|pork loin steaks|loin steaks|boneless pork steaks',
    oval(24, 26, 19, 13, cream) + path('M10 28q4-18 25-11t-3 15q-24 9-22-4Z', coral) +
    line('M17 25q3-5 12-5', blush, 3),
    -30,
  ],
  [
    'pulled-pork',
    'Pulled Pork|Pulled pork|pulledpork|gezupftes schweinefleisch|pulled pork fertig|pulled pork bbq|pulled pork fleisch|shredded pork|bbq pulled pork|pork shoulder pulled',
    path('M6 18Q9 9 21 9q20-5 20 13l1 7q-8 14-30 7Q5 33 6 18Z', brown) +
    line('M11 24q9-2 17-11M18 29l13-10M25 35l12-12M10 31l4-3M35 36l7-7', coral, 4.2) +
    line('M8 16q12-1 16-5m3 19 5-5m-8 12 6-4', tan, 2.4),
    8,
  ],
  [
    'pork-sausages',
    'Schweinswürstchen|Pork sausages|schweinsbratwurst|schweinebratwurst|schweinsbratwürste|grobe bratwürste|schweinewürstchen|grillwürstchen vom schwein|pork sausage|pork bangers|sausages pork|pork links|breakfast sausages',
    tray(blush, three(coral)),
    8,
  ],
  [
    'meat-snacks',
    'Minisalami|Meat snacks|mini salami|minisalamis|snacksalami|snack salami|snack würstchen|salami sticks|salamisticks|wurstsnack|mini wurst|mini würstchen|snackwurst|mini salamis|salami snack|pepperoni sticks|meat based snacks|meat snack|meat sticks|sausage sticks|mini salami sticks',
    turn(12, snackStick(brown), 24, 43) + turn(-13, snackStick(red), 24, 43) +
    at(27, 25, .8, snackStick(rust), 9),
    -8,
  ],
  [
    'meat-tin',
    'Frühstücksfleisch|Canned meat|dosenfleisch|dosenwurst|fleischkonserve|fleisch in der dose|frühstücksfleisch dose|canned meats|tinned meat|tinned meats|canned ham|tinned ham|luncheon meat|potted meat|spam',
    canOfMeat + at(23, 25, .43, sausage()),
    -9,
  ],
  [
    'meat-pie',
    'Fleischpastete|Meat pie|fleischpasteten|fleischpirogge|fleischpie|fleisch pie|fleischkuchen|meat pies|beef pie|steak pies|steak pie|pork pie|steak and kidney pie|savoury pie',
    pie(brown) + dots([[14, 22], [27, 23], [30, 18]], 1.8, rust),
    8,
  ],
  [
    'chicken-pie',
    'Hähnchenpastete|Chicken pie|hähnchenpasteten|hühnerpastete|hühnchenpastete|chicken pies|chicken pot pie|chicken and mushroom pie',
    pie(gold) + at(23, 19, .49, heart(paper)),
    -10,
  ],
  [
    'chicken-kiev',
    'Kiewer Kotelett|Chicken Kyiv|kiewer koteletts|hähnchen kiew|hähnchen mit kräuterbutter|hähnchen kiev|chicken kiev|chicken kievs|chicken kyivs|garlic chicken kiev|chicken with garlic butter',
    breaded(gold, straw) + dots([[17, 29], [20, 32], [14, 31]], 1.5, green) +
    path('M15 31q2 13 10 10l-6-10Z', straw, 0),
    5,
  ],
  [
    'cordon-bleu',
    'Cordon bleu|Cordon bleu|cordonbleu|cordon blues|cordon bleus|cordon blue|kordon bleu|schweinecordonbleu|hähnchen cordon bleu|hähnchen cordonbleu|chicken cordon bleu|pork cordon bleu',
    breaded(tan, coral) + line('M12 30h10q5 1 4 11', gold, 3.6),
    -10,
  ],
  [
    'frozen-shrimp',
    'TK-Garnelen|Frozen prawns|tk shrimps|tk crevetten|tiefkühlgarnelen|tiefkühl garnelen|tk riesengarnelen|garnelen tiefgefroren|garnelen gefroren|garnelen tk|shrimp frozen|frozen shrimp|frozen king prawns|frozen prawns peeled',
    cold(mint, prawn()),
    8,
  ],
  [
    'white-fish',
    'Weißfischfilet|White fish fillets|weißfisch|weissfischfilets|weißfisch filets|helle fischfilets|heller fisch|white fish|white fish fillet|fresh white fish fillets|whitefish|whitefish fillets',
    fillet(paper, steel) + line('M13 22l6-6m1 11 8-10m1 10 6-6', tan, 2.5),
    12,
  ],
  [
    'baby-potatoes',
    'Frühkartoffeln|New potatoes|junge kartoffeln|neue kartoffeln|kleine kartoffeln|kartoffeln jung|kartoffeldrillinge|drillinge|minikartoffeln|mini kartoffeln|baby potatoes|small potatoes|mini potatoes|new potato|salad potatoes',
    potatoMix + dots([[17, 30], [25, 18], [35, 31]], 1.7, brown),
    -5,
  ],
  [
    'jacket-potatoes',
    'Ofenkartoffeln|Baking potatoes|ofenkartoffel|folienkartoffeln|grillkartoffeln|kartoffeln zum backen|kartoffeln für ofenkartoffeln|riesenkartoffeln|große kartoffeln|baking potato|baked potato|baked potatoes|jacket potatoes|jacket potato|bakers potatoes',
    potato + path('M8 31q16-10 33-15-9 13-33 15Z', cream) + box(19, 17, 11, 9, 2, straw),
    -7,
  ],
  [
    'frozen-chips',
    'TK-Pommes|Frozen chips|gefrorene pommes|pommes tk|pommes frites tk|tk pommes frites|tiefkühlpommes|tiefkühl pommes|tk fritten|pommes tiefgekühlt|frozen fries|frozen french fries|chips frozen|frozen potato chips|oven chips|fries frozen',
    cold(sky, fries(berry)),
    -7,
  ],
  [
    'veggie-crisps',
    'Gemüsechips|Vegetable crisps|gemüse chips|gemüse knabberchips|wurzelgemüse chips|rote bete chips|veggie crisps|vegetable chips|root vegetable crisps|veggie chips',
    packet(cream, green, at(15, 24, .85, chip(orange), -14) + at(30, 26, .9, chip(berry), 15)),
    8,
  ],
  [
    'corn-snacks',
    'Maissnacks|Corn snacks|mais snacks|mais flips|corn based snacks|corn puffs|corn snack|maize snacks|maispuffs',
    packet(gold, orange, corn),
    -8,
  ],
  [
    'canned-pulses',
    'Hülsenfrüchte in Dosen|Canned pulses|dosenbohnen|bohnen dose|dose bohnen|bohnen in der dose|bohnen aus der dose|bohnenkonserve|dosen hülsenfrüchte|hülsenfrüchte dose|canned beans|tinned beans|canned mixed beans|bean mix|tinned pulses|tin of beans|mixed beans',
    tin(grey, teal, pulses),
    7,
  ],
  [
    'salad-bag',
    'Salatmischung|Bagged salad|salat mix|salatmix|blattsalat mix|blattsalat|salatmischungen|salatbeutel|tütensalat|gemischter blattsalat|salat im beutel|abgepackter salat|baby leaf salat|salat tüte|schnittsalat|salat gemischt|pre packed salad|salad mix|mixed salad leaves|salad leaves|leaf salad|pre washed salad|bag of salad|mixed leaf salad|mixed salad bag',
    packet(mint, teal, leaves),
    -7,
  ],
  [
    'frozen-broccoli',
    'TK-Brokkoli|Frozen broccoli|tk brokkoli röschen|tk broccoli|brokkoli tk|tiefkühlbrokkoli|gefrorener brokkoli|frozen broccoli florets|broccoli frozen',
    cold(cream, broccoli),
    6,
  ],
  [
    'herb-mix',
    'Getrocknete Kräuter|Dried herbs|kräuter getrocknet|getrocknete küchenkräuter|kräutermischung|italienische kräuter|kräuter der provence|kräuter mix|kräutermix|salatkräuter|getrocknete kräutermischung|herbes de provence|italian herbs|dried mixed herbs|dried italian herbs|herb mix|herb blend',
    herbPot + at(24, 26, .45, herb(leaf)),
    -9,
  ],
  [
    'fresh-bird',
    'Ganzes Hähnchen|Whole chicken|ganzes huhn|hühnchen ganz|hähnchen ganz|huhn ganz|frisches hähnchen|ganzes hendl|grillhähnchen roh|ganzes hühnchen|rohes hähnchen|huhn am stück|roasting chicken|whole chickens|fresh whole chicken|uncooked chicken|raw chicken|raw whole chicken',
    tray(
      straw,
      oval(24, 23, 17, 18, blush, 3) + oval(10, 26, 6, 12, blush, 3) + oval(38, 26, 6, 12, blush, 3) +
        line('M16 19q2-9 10-7', paper, 3),
    ),
    7,
  ],
  [
    'chicken-frozen',
    'TK-Nuggets|Frozen chicken nuggets|tk chicken nuggets|chicken nuggets tk|tiefkühl nuggets|nuggets tiefgekühlt|tk hähnchennuggets|tiefkühl chicken nuggets|gefrorene chicken nuggets|frozen nuggets|frozen chicken bites',
    cold(straw, nuggets(gold)),
    -5,
  ],
  [
    'crumbed-fish',
    'Panierter Fisch|Breaded fish|panierte fischfilets|paniertes fischfilet|fisch paniert|fischfilet paniert|panierte scholle|panierte seelachsfilets|seelachsfilet paniert|seelachs paniert|panierter seelachs|breaded white fish|breaded fish fillets|breaded fish fillet|breaded cod|crumbed fish|fish in breadcrumbs',
    fillet(straw, wood) +
    dots([[14, 14], [25, 19], [15, 26], [33, 24], [25, 28], [19, 20]], 1.8, brown) +
    at(34, 12, .46, herb()),
    10,
  ],
  [
    'breaded-frozen',
    'TK-Fisch paniert|Frozen breaded fish|panierter fisch tk|tk fischfilet paniert|tiefkühlfisch paniert|frozen fish fillets breaded|frozen breaded fish fillets|frozen breaded cod|frozen crumbed fish',
    cold(sky, fillet(gold, brown) + dots([[15, 19], [19, 28], [24, 14], [30, 25]], 2.3, brown)),
    6,
  ],
  [
    'rump',
    'Hüftsteak|Rump steak|rumpsteak|rumpsteaks|rump steaks|rinderhüftsteak|hüftsteaks|rinderhüftsteaks|steak aus der hüfte|rinderhüfte|rinder rumpsteak|hüft steak|beef rump|beef rump steak',
    path('M7 25Q2 7 28 9q16 0 15 16l-3 9Q32 42 8 34Z', cream) +
    path('M7 25Q2 7 28 9q16 0 14 14-7 11-35 2Z', red) + line('M12 18q3-5 12-5m6 11 5-3', blush, 3.3),
    -13,
  ],
  [
    'rib-eye',
    'Ribeye|Rib eye steak|rib eye|ribeye steak|ribeye steaks|ribeyesteak|rib eye steaks|entrecote|entrecôte|entrecôtes|rinderentrecôte|rib steak|beef ribeye',
    oval(24, 24, 19, 15, cream) + path('M9 22q6-15 24-7 12 7 1 17-11 7-22-1Z', red) +
    line('M12 20q11-4 18 2t7 1', blush, 3.3) + dot(20, 27, 4.5, cream, 2),
    -21,
  ],
  [
    'sirloin',
    'Rückensteak vom Rind|Sirloin steak|rinder rückensteak|rinderrückensteak|roastbeefsteak|sirloin|sirloin steaks|beef sirloin|beef sirloin steak|sirloin cut|top sirloin',
    path('M5 18Q25 2 43 14l-2 22-34 2Z', coral) +
    path('M5 18Q25 2 43 14l-1 6Q26 10 5 25Z', cream) + line('M13 30l6-6m4 8 6-7m1 8 5-4', red, 3.5),
    12,
  ],
  [
    'loin-chops',
    'Stielkotelett|Loin chops|stielkoteletts|lendenkotelett|lendenkoteletts|kotelett am stiel|schweine stielkotelett|schweinestielkotelett|loin chop|pork loin chop|pork loin chops|pork center cut chop',
    path('M7 17Q21 2 36 13q10 6 4 21l-5 9-5-3 2-9Q6 38 7 17Z', cream) +
    oval(23, 21, 12, 9, blush) + line('M16 20q5-6 10-3', coral, 3.1),
    -13,
  ],
  [
    'salted-peanuts',
    'Gesalzene Erdnüsse|Salted peanuts|erdnüsse gesalzen|erdnüsse mit salz|gesalzene erdnüsse dose|salzerdnüsse|erdnüsse geröstet und gesalzen|erdnüsse geröstet gesalzen|salted roasted peanuts|roasted salted peanuts|lightly salted peanuts|salt peanuts',
    tin(gold, sky, peanut) + dots([[34, 32], [37, 25], [31, 27]], 2.2, paper, 1.3),
    -6,
  ],
  [
    'roasted-peanuts',
    'Geröstete Erdnüsse|Roasted peanuts|erdnüsse geröstet|trocken geröstete erdnüsse|ofen geröstete erdnüsse|erdnüsse trocken geröstet|erdnusskerne geröstet|dry roasted peanuts|dry-roasted peanuts|unsalted roasted peanuts|peanuts roasted|roast peanuts',
    packet(orange, red, peanut) + line('M15 20q-3-3 1-7m6 6q-3-3 1-6', brown, 2.4),
    7,
  ],
];
