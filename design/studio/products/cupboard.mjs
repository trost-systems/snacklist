import {
  at,
  blue,
  blush,
  box,
  brown,
  coral,
  cream,
  dot,
  dots,
  gold,
  green,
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
  red,
  sky,
  slate,
  snow,
  steel,
  straw,
  tan,
  teal,
  wood,
} from './ink.mjs';

import { bottle, bowl, crate, flask, grain, shine } from './vessels.mjs';
import { aerosol, cross, jug, trigger } from './cleaning.mjs';
import { cloth, glove } from './laundry.mjs';
import { wipes } from './baby.mjs';
import { paw } from './pets.mjs';
const bag = (shade, stamp) =>
  path('M7 18 13 6l12 6 10-6 6 10-2 26H9Z', shade) + line('M10 19h28') +
  at(24, 30, .49, stamp);
const hob = box(5, 5, 38, 38, 5, slate, 3.8) + dot(19, 22, 10, red, 3) + dot(34, 30, 4, steel);
const machine = box(6, 5, 36, 38, 4, sky, 4) + dot(24, 27, 11, paper, 3.4) +
  dot(24, 27, 6, blue) + line('M12 12h9m11 0h3', ink, 3.9);
const floor = path('M4 37 15 11h20l9 26Z', mint, 4) + line('M9 24h30M25 14v23', teal, 4);
const apple = path('M24 13C-5 1 4 43 23 40 43 46 53 5 24 13Z', red, 3.6) +
  line('M24 17q-1-10 10-10', green, 4.4);
const moth = (shade) =>
  path('M24 23C0-16 0 34 14 26q-6 17 10 5 15 12 11-4 18 3 6-20Q26 13 24 23Z', shade, 3.8) +
  line('M24 32V14m0 7 6-12m-6 12L17 9', ink, 3.9);
const scissors = (hue, edges) =>
  oval(15, 35, 7, 8, hue) + oval(33, 35, 7, 8, hue) + edges + mirror(edges) + dot(24, 22, 3, steel, 2.1);
const pencilPot = (shade) =>
  line('M14 30 9 8m16 18 1-20m7 20 7-14', ink, 6.6) + line('M14 30 9 8', orange, 2.6) +
  line('M25 26l1-20', blue, 2.6) + line('M33 26l7-14', red, 2.6) +
  path('M9 20h30l-5 22H14Z', shade);
export const cupboard = [
  [
    'compost-bags',
    'biomüllbeutel|compost bags|biomülltüten|biotüten|kompostbeutel|bio müllbeutel|bio abfallbeutel|bioabfallbeutel|bio beutel|biobeutel|compostable bags|compost bin bags|food waste bags',
    bag(tan, grain(leaf)),
    -7,
  ],
  [
    'dog-bags',
    'hundekotbeutel|dog waste bags|gassibeutel|kotbeutel|hundebeutel|hundetüten|dog poop bags|poop bags|dog poo bags|poo bags',
    bag(blue, paw(cream)) + at(35, 31, .54, box(12, 5, 24, 38, 5, sky) + oval(24, 9, 12, 5, slate), 15),
    9,
  ],
  [
    'gloves-disposable',
    'einweghandschuhe|disposable gloves|latexhandschuhe|einmalhandschuhe|nitrilhandschuhe|latex gloves|nitrile gloves',
    at(23, 23, .82, glove(sky, blue), -11) + box(8, 30, 32, 12, 2, paper) + line('M15 36h18', blue, 2.6),
  ],
  [
    'cleaning-wipes',
    'desinfektionstücher|disinfecting wipes|desinfektionstuch|hygienetücher|disinfectant wipes|sanitizing wipes|antibacterial wipes',
    wipes(lavender, cross(teal)) + at(25, 11, .4, shine()),
    11,
  ],
  [
    'vinegar-cleaner',
    'essigreiniger|vinegar cleaner|reinigungsessig|essig reiniger|cleaning vinegar',
    bottle(mint, red, apple),
    -12,
  ],
  [
    'floor-cleaner',
    'bodenreiniger|floor cleaner|fußbodenreiniger|bodenputzmittel|bodenpflege|parkettreiniger|floor wash|floor cleaner liquid',
    jug(leaf, teal, floor),
    9,
  ],
  [
    'hob-cleaner',
    'herdreiniger|stove cleaner|kochfeldreiniger|herdputzmittel|hob cleaner|stovetop cleaner',
    trigger(straw, coral, hob),
    -8,
  ],
  [
    'ceramic-cleaner',
    'cerankochfeldreiniger|ceramic hob cleaner|ceranreiniger|ceranfeldreiniger|glaskeramikreiniger|cooktop cleaner|glass cooktop cleaner',
    flask(blue, navy, hob),
    11,
  ],
  [
    'steel-cleaner',
    'edelstahlreiniger|stainless steel cleaner|edelstahlpflege|edelstahlpolitur|metal polish|steel cleaner',
    aerosol(steel, navy, shine(snow)),
    13,
  ],
  [
    'washer-cleaner',
    'waschmaschinenreiniger|washing machine cleaner|waschmaschinenpflege|maschinenreiniger waschmaschine|washer cleaner',
    crate(mint, teal, machine),
    -8,
  ],
  [
    'sanitary-rinse',
    'hygienespüler|laundry sanitizer|hygienespülung|wäsche desinfektion|hygienespueler|laundry sanitiser|laundry disinfectant',
    jug(sky, teal, cross(navy)),
    8,
  ],
  [
    'dust-cloths',
    'staubtücher|dust cloths|swiffer tücher|swiffertücher|staubfangtücher|staubwischtücher|duster refills|dusting cloths',
    cloth(cream, straw) + at(16, 23, .36, shine(gold)) +
    dots([[25, 15], [29, 19], [15, 32]], 1.8, brown),
    -12,
  ],
  [
    'sponge-cloth',
    'schwammtücher|sponge cloths|schwammtuch|schwammlappen|sponge cloth|kitchen wipes',
    cloth(straw, gold) + dots([[13, 17], [22, 23], [27, 16], [13, 28]], 2.2, wood),
    11,
  ],
  [
    'moth-paper',
    'mottenpapier|moth paper|mottenfalle|mottenfallen|mottenstreifen|moth strips|moth traps',
    box(10, 6, 28, 37, 2, cream) + dot(24, 11, 2.2) + at(24, 26, .64, moth(wood)),
    -11,
  ],
  [
    'fly-bait',
    'fruchtfliegenfalle|fruit fly trap|obstfliegenfalle|fruchtfliegenfallen|fruit fly traps',
    path('M9 19h30l-4 22H13Z', straw) + path('M6 20q17-17 36 0Z', red) +
    at(25, 13, .44, moth(steel), -13) + at(23, 31, .36, apple),
    9,
  ],
  [
    'superglue',
    'sekundenkleber|superglue|sekundenklebstoff|superkleber|super glue|instant glue|cyanoacrylate',
    path('M17 11h14l6 29H11Z', blue) + box(18, 4, 12, 12, 1, red) +
    at(24, 28, .44, shine(gold)) + box(10, 36, 28, 6, 2, steel),
    14,
  ],
  [
    'child-scissors',
    "kinderschere|children’s scissors|kinderscheren|kinderschere rund|kids scissors|kid scissors|children's scissors",
    scissors(gold, path('M17 28 27 9q8-5 8 3L21 29Z', steel)),
    -14,
  ],
  [
    'paper-scissors',
    'papierschere|paper scissors|papierscheren|schere papier|paper shears',
    scissors(blue, path('M19 30 36 6q-3 15-14 24Z', steel)),
    10,
  ],
  [
    'pencil-cup',
    'stiftehalter|pen holder|stiftebecher|stifthalter|pencil holder|pencil cup',
    pencilPot(blue) + line('M17 26h14', sky, 3),
    -10,
  ],
  [
    'clothes-peg-bag',
    'klammerbeutel|peg bag|kluppenbeutel|wäscheklammerbeutel|klammerkorb|clothespin bag',
    line('M19 9q5-10 10-1l-5 8M9 20l15-4 15 4') + path('M8 20h32l-4 22H12Z', pink) +
    path('M10 25h28l-8 9H16Z', blush) + line('M17 22l1 7m9-8v10', wood, 3),
    9,
  ],
  [
    'battery-charger',
    'akkuladegerät|battery charger|akkulader|batterieladegerät|charger for batteries',
    box(9, 5, 30, 38, 5, slate) + box(13, 10, 9, 24, 2, gold) + box(26, 10, 9, 24, 2, blue) +
    line('M14 15h7m6 0h7') + dots([[17, 39], [30, 39]], 1.8, leaf),
    -9,
  ],
  [
    'spice-grinder',
    'muskatmühle|nutmeg grinder|muskatreibe|muskatnussreibe|nutmeg grater',
    box(12, 6, 24, 36, 6, steel) + box(12, 6, 24, 11, 4, wood) +
    dots([[18, 24], [24, 28], [30, 24], [18, 33], [30, 33]], 2.2, slate),
    17,
  ],
  [
    'herb-pots',
    'kräutertöpfe|herb pots|topf für kräuter|töpfe für kräuter',
    at(16, 29, .61, bowl(wood, brown)) + at(30, 26, .71, bowl(cream, wood)) +
    at(29, 15, .57, grain(leaf)),
    -10,
  ],
];
