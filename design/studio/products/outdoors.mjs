import {
  at,
  blue,
  box,
  brown,
  coral,
  cream,
  dot,
  gold,
  grey,
  ink,
  lavender,
  line,
  mint,
  navy,
  orange,
  oval,
  paper,
  path,
  red,
  sky,
  slate,
  snow,
  steel,
  straw,
  tan,
  teal,
  turn,
  violet,
  wood,
} from './ink.mjs';

import { drop, flake, heart, shine, wave } from './vessels.mjs';
import { fire } from './sauces.mjs';
import { jug } from './cleaning.mjs';
const lens = dot(24, 22, 12, slate, 2.6) + dot(24, 22, 8, straw, 2.2) + line('M20 21q0-3 4-4', paper, 3);
const mat = (shade) =>
  path('M7 15h34v22H7Z', shade) + oval(39, 26, 6, 11, shade) + oval(10, 26, 6, 11, mint) +
  line('M12 30q-5 2-4-5t5-1');
const cooler = (shade, stamp) =>
  path('M7 18h34l-3 22H10Z', shade) + box(5, 12, 38, 10, 3, paper) + box(14, 7, 20, 8, 3, steel) +
  at(24, 31, .38, stamp);
const flame = at(24, 20, .51, fire(orange));
const grill = (shade) =>
  path('M5 22h38Q40 36 24 36T5 22Z', shade) +
  oval(24, 22, 19, 7, slate) + line('M12 19v5m8-7v9m8-9v9m8-7v5', grey, 2.6);
const crossings = line('M10 19l28 22M38 19 10 41', ink, 3.8) + dot(24, 30, 3, grey, 1.9);
const carpet = (shade) =>
  box(6, 10, 36, 28, 2, shade) + line('M14 11v26m17-26v26M7 18h34M7 30h34', paper, 3.7);
const campMug = (shade) =>
  path('M31 18q16-4 12 7-2 8-12 8Z', paper) +
  box(6, 12, 28, 27, 6, shade) + oval(20, 12, 14, 5, grey) + oval(20, 12, 10, 2.2, brown, 1.5);
export const outdoors = [
  [
    'flashlight',
    'Taschenlampe|Flashlight|taschenlampen|led taschenlampe|led taschenlampen|torch|torch light|flashlights|flash light|pocket torch|led torch|hand torch|led flashlight',
    at(
      22,
      26,
      .89,
      box(17, 17, 14, 28, 3, teal) + box(16, 38, 16, 6, 2, slate) +
        path('M10 10h28l-6 13H16Z', navy) + box(9, 8, 30, 7, 2, straw) + dot(24, 29, 3, gold, 2.1) +
        line('M23 4V1m10 3 2-3M13 4l-2-3', gold, 2.9),
      36,
    ),
  ],
  [
    'headlamp',
    'Stirnlampe|Headlamp|kopflampe|stirnlampen|kopfleuchte|stirnleuchte|head lamp|head torch|running light|headlight',
    box(4, 17, 40, 13, 4, teal) + box(10, 11, 28, 24, 7, steel) + lens,
    -12,
  ],
  [
    'camping-lantern',
    'Campinglaterne|Camping lantern|laterne|camping lampe|campinglampe|zeltlampe|campinglicht|lantern|camp lamp|tent light|camping lamp',
    path('M15 15q1-11 9-11t9 11Z', cream) + box(12, 13, 24, 25, 6, straw) +
    path('M8 16q0-7 16-7t16 7Z', teal) + box(8, 35, 32, 8, 3, teal) + at(24, 25, .38, shine(paper)),
    8,
  ],
  [
    'lighter-torch',
    'Fackel|Garden torch|gartenfackel|fackeln|wachsfackel|fire torch|flaming torch|bamboo torch',
    box(21, 22, 6, 21, 3, wood) + path('M14 19h20l-5 12H19Z', brown) + at(24, 13, .59, fire(orange)) +
    line('M18 24h11', tan, 2.6),
    22,
  ],
  [
    'camping-gas',
    'Gaskartusche|Gas cartridge|gaskartuschen|campinggas|gas kartusche|kartusche gaskocher|camping gas|gas canister|camping gas cartridge|camp stove fuel|butan kartusche|butane canister',
    box(19, 5, 10, 15, 2, steel) + box(16, 6, 16, 7, 2, grey) + box(7, 15, 34, 27, 10, blue) +
    box(8, 36, 32, 6, 2, grey) + at(24, 25, .46, fire(gold)),
    -8,
  ],
  [
    'camping-stove',
    'Campingkocher|Camping stove|gaskocher|gasbrenner camping|campinggaskocher|kocher|spirituskocher|gas stove|camp stove|backpacking stove',
    box(8, 30, 32, 12, 4, orange) + line('M23 31V21m-15-2h32m-31-5v7m30-7v7', ink, 3.2) +
    box(17, 23, 14, 7, 2, steel) + dot(24, 36, 3, slate, 2) + at(24, 11, .42, fire(sky)),
    6,
  ],
  [
    'camping-chair',
    'Campingstuhl|Folding chair|klappstuhl|campingstühle|klappstühle|camping chair|camp chairs|camp chair|garden chair|gartenstuhl',
    crossings + line('M9 10 39 42M37 9l2 15', ink, 3) + box(7, 6, 30, 14, 4, teal) +
    path('M9 24h32l-7 6H5Z', mint),
    7,
  ],
  [
    'charcoal-grill',
    'Grill|Barbecue grill|holzkohlegrill|kugelgrill|griller|grillgerät|bbq|grill|bbq grill|charcoal grill|camping grill',
    line('M11 41l10-17m15 17-9-17', ink, 3.4) + grill(coral) +
    line('M17 11q-5-3 0-7m8 7q-4-3 0-7m8 7q-4-3 0-7', steel, 2.7),
    -5,
  ],
  [
    'foil-grill',
    'Einweggrill|Disposable barbecue|einmalgrill|einweg grill|wegwerfgrill|disposable grill|single use grill|disposable bbq',
    box(5, 15, 38, 22, 6, grey) + box(8, 15, 32, 15, 4, slate) +
    line('M13 17v11m8-11v11m8-11v11m7-11v11', steel, 2.3) + flame,
    -8,
  ],
  [
    'picnic-blanket',
    'Picknickdecke|Picnic blanket|picknick decke|picknickdecken|stranddecke|picnic rug|beach blanket',
    carpet(coral) + line('M10 39v3m8-3v3m8-3v3m8-3v3', ink, 2.4),
    -10,
  ],
  [
    'sleeping-mat',
    'Isomatte|Sleeping mat|schlafmatte|luftmatte|isoliermatte|isomatten|campingmatte|sleeping pad|camping mattress|camping mat',
    at(23, 23, .96, mat(teal), -24) + turn(-24, line('M23 14v20m4-20v20', ink, 2.8)),
  ],
  [
    'air-mattress',
    'Luftmatratze|Air mattress|luftmatratzen|luftbett|air bed|airbed|inflatable mattress|pool float',
    box(10, 5, 28, 38, 5, blue) + box(10, 5, 28, 12, 5, sky) +
    line('M17 23v14m7-14v14m7-14v14', navy, 3.5),
    -22,
  ],
  [
    'camp-pillow',
    'Reisekissen|Travel pillow|nackenkissen|nackenhörnchen|nackenhörnchen reise|neck pillow|neck cushion|camping pillow',
    path('M8 34Q-3 7 24 7t16 27Q31 48 26 35q-2-5 3-10 4-10-5-9t-6 10q8 11-2 13-5 1-8-5Z', violet) +
    line('M11 22q0-7 7-9', lavender, 3.2),
    9,
  ],
  [
    'cooler',
    'Kühlbox|Cooler|kühlboxen|cool box|ice chest|cooler box|portable cooler|camping cooler',
    cooler(blue, flake(snow)),
    7,
  ],
  [
    'cooler-bag',
    'Kühltasche|Cooler bag|kühltaschen|thermotasche|kühl tasche|insulated bag|cool bag|insulated lunch bag',
    path('M15 22q-5-16 9-16t9 16Z', paper) + box(6, 16, 36, 25, 5, teal) + line('M8 22h32m-8 0v5') +
    at(22, 31, .4, flake(paper)),
    -8,
  ],
  [
    'water-can',
    'Wasserkanister|Water canister|wasserkanister 5l|wasserkanister 10l|trinkwasserkanister|wasserbehälter|water container|water carrier|camping water jug|large water jug',
    jug(sky, navy, wave(blue)),
    7,
  ],
  [
    'drinking-bottle',
    'Trinkflasche|Water bottle|trinkflaschen|fahrradflasche|sportflasche|sport trinkflasche|drinking bottle|reusable water bottle|sports bottle|drinks bottle',
    box(19, 4, 10, 10, 2, grey) + box(12, 9, 24, 9, 2, teal) +
    path('M15 18h18l3 5v15q0 5-6 5H18q-6 0-6-5V23Z', mint) + at(24, 30, .43, drop(sky)),
    9,
  ],
  [
    'thermos',
    'Thermoskanne|Vacuum flask|thermosflasche|isolierflasche|isolierkanne|thermos|thermos flask|flask|thermal flask|insulated bottle|insulated water bottle',
    box(12, 12, 24, 31, 5, steel) + box(12, 5, 24, 14, 4, coral) + line('M14 23h20m-20 14h20') +
    line('M18 27v6', paper, 3.3),
    -10,
  ],
  [
    'camp-mug',
    'Emaillebecher|Enamel mug|emailletasse|campingbecher|campingtasse|camping cup|camping mug|camp mug|enamel cup',
    campMug(cream) + at(20, 26, .36, heart(red)),
    8,
  ],
  [
    'pocket-knife',
    'Taschenmesser|Pocket knife|taschenmesser klein|klappmesser|schweizer taschenmesser|pocketknife|swiss army knife|folding knife',
    path('M12 31 8 7q15 9 14 24Zm10 0 16-19 1 13-11 10Z', grey) + box(5, 28, 38, 13, 6, red) +
    dot(13, 34, 2, steel, 1.9) + line('M31 31v6m-3-3h6', paper, 2.4),
    -7,
  ],
  [
    'binoculars',
    'Fernglas|Binoculars|feldstecher|ferngläser|field glasses|pair of binoculars',
    box(14, 16, 20, 8, 2, grey) +
    [14, 34].map((x) =>
      path('M' + (x - 5) + ' 11h10l4 19h-18Z', teal) + box(x - 6, 8, 12, 7, 2, slate) +
      dot(x, 31, 9, sky, 2.3) + line('M' + (x - 4) + ' 31l4-4', paper, 2.7)
    ).join(''),
    8,
  ],
  [
    'compass',
    'Kompass|Compass|kompasse|wanderkompass|outdoor kompass|hiking compass',
    dot(24, 9, 4, grey, 2.2) + dot(24, 26, 17, straw, 2.4) + dot(24, 26, 13, paper, 2.1) +
    turn(35, path('M24 13 29 26l-5 12-5-12Z', coral) + path('M29 26l-5 12-5-12Z', steel, 1.7), 24, 26),
    10,
  ],
  [
    'boots',
    'Wanderschuhe|Hiking boots|wanderschuh|wanderstiefel|bergschuhe|trekkingschuhe|walking boots|hiking shoes|trekking boots',
    path('M7 8h19v10l6 7q9 0 11 8v5H5Z', wood) + box(6, 6, 20, 8, 2, teal) +
    path('M5 34h38v7H5Z', slate) + line('M20 18h7m-6 5h9m-6 5h12'),
    -9,
  ],
  [
    'walking-poles',
    'Wanderstöcke|Walking poles|wanderstock|trekkingstöcke|walking sticks|trekking poles|hiking poles',
    line('M10 6l24 36M39 6 13 42M10 34l9 6m8 0 10-6', ink, 3.4) +
    turn(-34, box(11, 5, 7, 14, 3, orange), 13, 10) + turn(34, box(31, 5, 7, 14, 3, orange), 34, 11),
    -5,
  ],
];
