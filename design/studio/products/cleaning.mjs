import {
  at,
  berry,
  blue,
  blush,
  box,
  cocoa,
  coral,
  cream,
  dot,
  dots,
  gold,
  green,
  grey,
  ink,
  lavender,
  leaf,
  line,
  mint,
  mirror,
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
  violet,
  wood,
} from './ink.mjs';

import { bottle, can, crate, drop, flask, flower, sack, shine, tub, wave } from './vessels.mjs';

// The different shoulders, dispensers and label illustrations matter more
// than the colour when these bottles sit side by side in a list.
export const trigger = (shade, head, stamp) =>
  path('M17 13h12v5q9 7 9 19 0 6-5 6H14q-7 0-5-7l7-15Z', shade) +
  path('M11 5h19l9 3v6H28v3H16v-6h-5Z', head) + line('M28 14q1 6 6 7', ink, 2.8) +
  box(11, 26, 25, 13, 3, paper) + at(24, 32.5, .34, stamp);
export const jug = (shade, lid, label) =>
  path('M14 9h12v5h7q8 0 8 11v12q0 6-6 6H12q-5 0-5-6V23q0-5 7-8Z', shade) +
  path('M30 20h3q3 0 3 6v8h-6Z', paper, 2.1) +
  box(11, 4, 17, 8, 2, lid) + box(7, 22, 18, 16, 2, paper) + at(16, 30, .38, label);
const angled = (shade, lid, mark) =>
  path('M11 28q0-8 9-12l8-6 8 5-6 8q5 3 5 7v9q0 4-6 4H16q-5 0-5-4Z', shade) +
  path('M26 10l5-6 10 5-5 8Z', lid) + box(11, 25, 24, 14, 2, paper) + at(23, 32, .34, mark);
export const aerosol = (shade, lid, mark) =>
  box(13, 11, 22, 32, 5, shade) + box(15, 4, 18, 11, 3, lid) + line('M14 36h20') + at(24, 25, .48, mark);
export const bubbles = (colour = sky) =>
  dot(16, 29, 12, colour, 3.8) + dot(33, 13, 9, colour, 3.8) + dot(34, 35, 6, colour, 3.6);
export const burst = path('M24 3l6 13 14 2-11 9 4 15-13-7-13 7 4-15-11-9 14-2Z', gold, 3.4);
const plate = dot(24, 24, 19, paper, 4) + dot(24, 24, 11, sky, 3.2);
export const cross = (colour = teal) => path('M17 4h14v13h13v14H31v13H17V31H4V17h13Z', colour, 3.5);
const pipe = path('M5 5h13v16q0 13 14 5V15h11v15q-6 17-28 12Q5 40 5 27Z', steel, 3.5);
const scrub = path('M5 15h38v20H5Z', straw, 4) + line('M5 28h38', green, 5);
const oven = box(5, 5, 38, 38, 4, grey, 4) + box(12, 21, 24, 15, 2, cocoa, 3) +
  dots([[14, 13], [25, 13]], 3);
const limeScale = path('M6 38 12 13l9-7 9 14 6-5 6 23Z', steel, 3.2) + line('M15 30h18', paper, 3);
const tabs = box(5, 8, 38, 32, 5, snow, 4) + box(6, 9, 17, 30, 4, blue, 3) + dot(24, 24, 8, red, 3);
const crystals = path('M4 23 10 7h20l13 11-2 17-24 8Z', sky, 4) +
  line('M5 23l24-4 12 16M30 19V7', ink, 3.4);
const spritz = dots([[35, 6], [41, 11], [37, 16]], 1.8, teal);
export const cleaning = [
  [
    'cleaner',
    'reiniger|cleaner|mittel|putzmittel|putzzeug|reinigungsmittel|cleaning supplies|putzsachen|cleaning products|cleaning solution|haushaltsreiniger',
    flask(straw, teal, shine(leaf)),
    -10,
  ],
  [
    'all-purpose',
    'allzweckreiniger|all purpose cleaner|ajax|meister proper|universalreiniger|frosch|cillit bang|multisurface cleaner|multi purpose cleaner|multireiniger|allesreiniger',
    jug(mint, berry, burst),
    7,
  ],
  [
    'bathroom-cleaner',
    'badreiniger|bathroom cleaner|badreiniger spray|badputzmittel|badspray|duschenreiniger|shower cleaner|bath cleaner',
    trigger(sky, violet, bubbles(violet)),
    -9,
  ],
  [
    'window-cleaner',
    'glasreiniger|glass cleaner|fensterreiniger|fensterputzmittel|glas spray|fensterspray|glass spray|windex',
    mirror(trigger(blue, red, shine(sky))) + dots([[6, 7], [7, 15]], 1.8, teal),
    9,
  ],
  [
    'oven-cleaner',
    'backofenreiniger|oven cleaner|grillreiniger|backofenspray|ofenreiniger|grill cleaner',
    aerosol(coral, slate, oven),
    10,
  ],
  [
    'toilet-cleaner',
    'wc reiniger|toilet cleaner|wcreiniger|kloreiniger|toilettenreiniger|toiletten reiniger|wc ente|domestos|toilet bowl cleaner',
    angled(blue, coral, wave(navy)),
    -6,
  ],
  [
    'toilet-block',
    'klostein|toilet block|wc stein|wc steine|klosteine|toilettenstein|wc duft|rim block|toilet freshener',
    line('M24 28V12q0-8 9-8 7 0 7 8v3', navy, 4) +
    box(6, 20, 36, 19, 6, sky) + dots([[13, 29], [24, 29], [35, 29]], 5.2, blue, 2.3) +
    dot(24, 29, 4.2, mint),
    14,
  ],
  [
    'drain-cleaner',
    'abflussreiniger|drain cleaner|rohrfrei|rohrreiniger|abflussfrei|drain unblocker|drain opener',
    bottle(rust, red, pipe),
    9,
  ],
  [
    'descaler',
    'entkalker|descaler|entkalkungsmittel|entkalkertabs|kaffeemaschinenentkalker|descaling tablets|descaling solution|entkalkungstabletten',
    flask(lavender, navy, limeScale),
    -11,
  ],
  [
    'limescale-remover',
    'kalkentferner|limescale remover|kalkreiniger|antikalk|kalklöser|anti kalk',
    trigger(mint, teal, limeScale),
    7,
  ],
  [
    'bleach',
    'bleiche|bleach|chlorreiniger|chlorbleiche|bleichmittel|chlorix|glorix|dan klorix|chlor',
    jug(snow, red, cross(navy)),
    -8,
  ],
  [
    'disinfectant',
    'desinfektionsmittel|disinfectant|sagrotan|desinfektionsspray|desinfektion|disinfectant spray|desinfektionsreiniger|desinfizieren',
    trigger(blush, red, cross()),
    10,
  ],
  [
    'cream-cleaner',
    'scheuermilch|cream cleaner|viss|cif|scheuermittel|scouring cream',
    path('M16 9h16v6q5 5 4 13l-1 14H13l-1-14q-1-8 4-13Z', cream) +
    box(14, 4, 20, 7, 3, red) + at(24, 28, .52, scrub),
    12,
  ],
  [
    'scouring-powder',
    'scheuerpulver|scouring powder|cleaning powder|schrubberpulver',
    can(mint, scrub) + dots([[18, 7], [24, 7], [30, 7]], 1.2),
    -12,
  ],
  [
    'furniture-polish',
    'möbelpolitur|furniture polish|holzpolitur|möbelpflege|holzpflege|wood polish',
    aerosol(wood, coral, shine()),
    -13,
  ],
  [
    'carpet-shampoo',
    'teppichshampoo|carpet shampoo|teppichreiniger|polsterreiniger|carpet cleaner',
    jug(pink, plum, wave(plum)),
    11,
  ],
  [
    'air-freshener',
    'lufterfrischer|air freshener|raumduft|duftspender|lufterfrischer gel|air fresheners|raumduftspender',
    path('M16 6Q6 21 9 41h30q3-20-7-35Z', mint) + box(8, 35, 32, 8, 3, teal) +
    line('M19 13h10m-13 6h16M15 25h18', teal, 3.2) + at(32, 27, .42, flower()),
    -8,
  ],
  [
    'room-spray',
    'raumspray|room spray|duftspray|air spray|freshener spray',
    box(10, 15, 24, 28, 5, lavender) + box(15, 6, 14, 9, 2, plum) +
    line('M13 21h18', plum, 3) + at(22, 31, .46, flower(pink)) + spritz,
    9,
  ],
  [
    'dish-soap',
    'spülmittel|dish soap|spüli|pril|fairy|geschirrspülmittel|handspülmittel|geschirrspüler flüssig|washing up liquid|dish liquid|dishwashing liquid|dishwashing soap|dishwashing soap refill',
    path('M17 12h14v5q7 6 3 13 5 13-1 13H15q-6 0-1-13-4-7 3-13Z', leaf) +
    box(16, 8, 16, 6, 2, gold) + box(20, 4, 8, 4, 1, coral) + at(24, 28, .46, plate) +
    at(33, 16, .47, bubbles()),
    -14,
  ],
  [
    'dishwasher-tabs',
    'spülmaschinentabs|dishwasher tablets|geschirrspültabletten|geschirrspültabs|geschirrtabs|tabs|spülmaschinentabletten|spültabs|spülmaschinen tabs|geschirrspüler tabs|spülmaschinen tabletten|somat|finish|dishwasher tabs|dishwasher pods|dishwashing tablets|dish tabs',
    at(25, 18, .78, tabs, 11) + at(20, 30, .77, tabs, -14),
  ],
  [
    'dishwasher-detergent',
    'spülmaschinenreiniger|dishwasher detergent|maschinengeschirrspülmittel|spülmaschinenpulver|geschirrspülpulver|spülpulver|geschirrreiniger|spüler|dishwasher powder|dish powder',
    crate(blue, navy, plate),
    -6,
  ],
  [
    'dishwasher-gel',
    'spülmaschinengel|dishwasher gel|geschirrspülgel|spülgel|dishwashing gel',
    mirror(angled(mint, red, plate)),
    10,
  ],
  [
    'dishwasher-salt',
    'spülmaschinensalz|dishwasher salt|regeneriersalz|spülsalz|spülmaschinensalz grob|dishwashing salt',
    crate(snow, sky, crystals),
    7,
  ],
  [
    'rinse-aid',
    'klarspüler|rinse aid|klarspülmittel|dishwasher rinse aid|rinse agent',
    bottle(navy, mint, shine()),
    -10,
  ],
  [
    'distilled-water',
    'destilliertes wasser|distilled water|dest wasser|bügelwasser|demin water|demineralised water|demineralized water',
    jug(sky, navy, drop(blue)),
    -7,
  ],
  [
    'citric-acid',
    'zitronensäure|citric acid|zitronensäure pulver|citric acid powder',
    tub(paper, leaf, dot(24, 24, 20, gold, 3.8) + line('M24 6v35M6 24h35', cream, 4)),
    -11,
  ],
  [
    'soda-crystals',
    'waschsoda|soda crystals|reine soda|washing soda|pure soda|kristallsoda',
    sack(cream, teal, crystals),
    5,
  ],
  [
    'caustic-soda',
    'natronlauge|caustic soda|natriumhydroxid|ätznatron|lye|sodium hydroxide',
    flask(steel, red, box(6, 5, 36, 38, 3, coral, 4) + line('M24 14v12', ink, 6) + dot(24, 35, 3)),
    6,
  ],
  [
    'shoe-polish',
    'schuhcreme|shoe polish|schuhpflege|schuhwachs|lederpflege|boot polish',
    path('M7 23h34v10q-17 16-34 0Z', steel) + oval(24, 22, 17, 9, cocoa) +
    at(26, 18, .87, oval(24, 19, 18, 9, wood) + oval(24, 19, 11, 4, tan, 2), -20),
    -8,
  ],
  [
    'spirit',
    'spiritus|methylated spirits|brennspiritus|denatured alcohol|brennalkohol',
    bottle(sky, orange, drop(red)),
    15,
  ],
];
