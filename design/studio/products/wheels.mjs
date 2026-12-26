import {
  at,
  blue,
  box,
  brown,
  coral,
  cream,
  dot,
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
  red,
  sky,
  slate,
  steel,
  straw,
  tan,
  teal,
  turn,
  wood,
} from './ink.mjs';

import { caseBox, drop, flake, flask, shine } from './vessels.mjs';
import { cross, jug, trigger } from './cleaning.mjs';
const tire = (rubber, rim) =>
  dot(24, 24, 19, rubber, 2.5) + dot(24, 24, 12, rim, 2.3) + dot(24, 24, 3, steel, 2) +
  line('M24 13v8m0 6v8M13 24h8m6 0h8', ink, 2.3);
const wheel = dot(24, 24, 18, sky, 4) + line('M7 22h34M24 24v17', ink, 4) + dot(24, 22, 6, teal, 3);
const vane = path('M7 32Q8 5 35 10l7 27Z', sky, 3.8) + line('M10 32l18-6M24 16l7 19', ink, 4.2);
const bolt = (shade = gold) => path('M26 3 8 28h13l-2 17 21-28H27l6-14Z', shade, 3.5);
const chain = turn(
  35,
  box(15, 4, 18, 25, 9, gold, 4) + box(15, 20, 18, 25, 9, gold, 4) + line('M24 16v16', ink, 4),
);
const carry = (shade, band) =>
  box(17, 6, 14, 9, 3, tan) + box(6, 13, 36, 26, 6, shade) + line('M14 14v24m20-24v24', band, 4);
export const wheels = [
  [
    'engine-oil',
    'Motoröl|engine oil|motor oil|autoöl|öl fürs auto|5w30|5w 30|5w40|10w40|motoröl 5w30|motoröl 5w 30|car oil',
    jug(slate, red, drop(gold)),
    8,
  ],
  [
    'washer-fluid',
    'Scheibenwischwasser|Screen wash|scheibenwasser|scheibenwaschwasser|wischwasser|wischwasser auto|wischwasser winter|scheibenfrostschutz|windshield washer fluid|windscreen wash|screenwash|washer fluid',
    jug(blue, navy, vane),
    -7,
  ],
  [
    'coolant',
    'Kühlmittel|Coolant|frostschutz|kühlerfrostschutz|kühlflüssigkeit|kühlwasser|antifreeze|anti freeze|engine coolant',
    jug(pink, grey, flake(navy)),
    5,
  ],
  [
    'brake-fluid',
    'Bremsflüssigkeit|Brake fluid|bremsflüssigkeit dot 4|bremsflüssigkeit auto',
    flask(straw, slate, tire(slate, paper)),
    -8,
  ],
  [
    'car-wash',
    'Autoshampoo|Car shampoo|autoreiniger|autowaschmittel|auto shampoo|car wash soap|car cleaner|car wash',
    jug(gold, teal, wheel),
    -6,
  ],
  [
    'wheel-cleaner',
    'Felgenreiniger|Wheel cleaner|felgen reiniger|rim cleaner|wheel spray',
    trigger(coral, navy, tire(slate, steel)),
    6,
  ],
  [
    'windshield',
    'Scheibenenteiser|De-icer|enteiser|enteiserspray|auto enteiser|deicer|window deicer|ice remover|windshield de icer',
    trigger(sky, navy, flake(blue)),
    -9,
  ],
  [
    'ice-scraper',
    'Eiskratzer|Ice scraper|scheibenkratzer|autoschaber|eisschaber|windscreen scraper',
    at(
      21,
      26,
      .88,
      path('M18 18h12l-1 22q-5 7-10 0Z', red) + dot(24, 37, 2, paper, 1.8) +
        path('M5 6h38l-8 15H13Z', sky) + line('M7 11h34'),
      32,
    ),
  ],
  [
    'wiper',
    'Scheibenwischer|Wiper blades|scheibenwischerblätter|scheibenwischerblatt|wischerblätter|wischerblatt|wipers|windscreen wipers|wiper blade',
    at(
      26,
      24,
      .94,
      path('M5 12q18-10 38 0v5q-20-9-38 0Z', slate) + box(17, 6, 14, 10, 2, grey) +
        path('M21 16h6l6 23q0 7-6 3Z', blue),
      -22,
    ),
  ],
  [
    'car-tree',
    'Duftbaum|Car air freshener|duftbaum auto|autoduft|car freshener|air freshener tree',
    line('M24 12q-10-8 0-8t0 8') + box(20, 33, 8, 10, 1, wood) +
    path('M24 8 12 21h6L9 29h7L6 38h36L32 29h7l-9-8h6Z', leaf) +
    at(23, 28, .32, shine(cream)),
    12,
  ],
  [
    'oil-chain',
    'Kettenöl|Bike oil|fahrradöl|fahrradkettenöl|kettenöl fahrrad|fahrrad öl|chain oil|bicycle oil|bike chain oil|chain lube|chain lubricant',
    path('M15 16h18l3 23q0 4-6 4H18q-6 0-6-4Z', orange) +
    path('M18 16 22 4h4l4 12Z', grey) + box(15, 12, 18, 6, 1, slate) + at(24, 31, .46, chain),
    -12,
  ],
  [
    'bike-tube',
    'Fahrradschlauch|Inner tube|fahrradschläuche|fahrrad schlauch|fahrradschlauch 28 zoll|fahrradschlauch 28|radschlauch|bike tube|bike inner tube|bicycle inner tube',
    dot(24, 24, 19, slate, 2.5) + dot(24, 24, 11, cream, 2.5) + box(21, 12, 6, 9, 1, steel) +
    line('M11 18q3-6 9-7', grey, 2.4),
    29,
  ],
  [
    'bike-tire',
    'Fahrradreifen|Bike tyre|fahrradmantel|fahrradmäntel|bicycle tire|tyre|tire|reifen|bike tire|bicycle tyre',
    tire(slate, grey) + line('M12 12l3 3m18 18 3 3m-24 0 3-3m18-18 3-3', steel, 2),
    -19,
  ],
  ['bike-chain', 'Fahrradkette|Bike chain|fahrradketten|bicycle chain', chain, -4],
  [
    'puncture',
    'Flickzeug|Puncture repair kit|fahrradflickzeug|reifenflickset|flickset|reifenflickzeug|bike repair kit|patch kit|bike patches|puncture kit',
    caseBox(leaf, green, cross(paper)) +
    at(35, 30, .46, oval(24, 24, 18, 12, red, 4) + oval(24, 24, 11, 6, slate, 3), -30),
    -8,
  ],
  [
    'bike-pump',
    'Luftpumpe|Bike pump|fahrradpumpe|fahrradluftpumpe|standpumpe|handpumpe|ballpumpe|ball pump|bicycle pump|air pump',
    line('M18 37q-11 0-11-9V16q0-6 6-4M25 7v9', ink, 3.4) + box(14, 4, 21, 6, 2, slate) +
    box(19, 15, 12, 24, 1, red) + box(12, 38, 25, 5, 2, steel),
    9,
  ],
  [
    'bike-bell',
    'Fahrradklingel|Bike bell|fahrradglocke|radklingel|bicycle bell',
    line('M28 27l11-12', ink, 3.4) + dot(39, 14, 4, orange, 2.4) + box(12, 31, 16, 11, 4, steel) +
    path('M6 28Q5 9 20 9t15 19Z', gold) + box(4, 26, 33, 7, 3, orange) +
    line('M12 21q0-5 5-6', cream, 2.6),
    -10,
  ],
  [
    'bike-helmet',
    'Fahrradhelm|Bike helmet|helm|radhelm|kinderhelm|helmet|bicycle helmet|cycling helmet',
    path('M11 25q0 16 11 16t8-16Z', paper) +
    path('M5 24Q4 7 26 7q13 1 17 15l-7 1-3 9-22-2Z', red) +
    line('M12 24Q25 23 38 18M12 16l6-2m4 0 5-1', ink, 2.7),
    10,
  ],
  [
    'fuel',
    'Benzin|Petrol|kraftstoff|fuel|gasoline|benzin kanister|benzinkanister|reservekanister|jerrycan|gas can',
    path('M12 17 25 6h11v10H12Z', red) + path('M6 16h34v26H6Z', red) +
    box(6, 11, 11, 8, 1, slate) + at(24, 30, .46, drop(straw)),
    7,
  ],
  [
    'car-battery',
    'Autobatterie|Car battery|starterbatterie|kfz batterie|batterie auto|vehicle battery',
    box(5, 14, 38, 26, 4, slate) + box(9, 8, 9, 9, 1, grey) + box(30, 8, 9, 9, 1, red) +
    box(4, 13, 40, 7, 2, steel) +
    at(24, 30, .46, bolt()),
    -10,
  ],
  [
    'safety-vest',
    'Warnweste|Hi-vis vest|warnwesten|sicherheitsweste|safety vest|high visibility vest|reflective vest',
    path('M12 6h7l5 14 5-14h7q-2 16 5 14v21H7V20q7 2 5-14Z', gold) +
    line('M10 26h28m-28 9h28', paper, 3.7) + line('M24 20v21'),
    -6,
  ],
  [
    'triangle',
    'Warndreieck|Warning triangle|pannendreieck|emergency triangle|car warning triangle',
    path('M24 5 44 40H4Z', red) + path('M24 21 18 33h12Z', paper),
    7,
  ],
  [
    'suitcase',
    'Koffer|Suitcase|reisekoffer|handgepäck|rollkoffer|luggage|hand luggage|carry on',
    carry(wood, brown) + turn(-16, box(19, 18, 10, 8, 1, paper, 1.8)),
    7,
  ],
  [
    'backpack',
    'Rucksack|Backpack|rucksäcke|tasche schule|schulranzen|ranzen|daypack|school bag|schoolbag|rucksack kinder',
    box(17, 4, 14, 12, 4, cream) + box(6, 10, 36, 32, 12, teal) + box(10, 24, 28, 16, 5, mint) +
    line('M13 29h22m-4 0v5') + at(24, 17, .21, shine(gold)),
    -7,
  ],
  [
    'sleeping-bag',
    'Schlafsack|Sleeping bag|schlafsäcke|camping schlafsack|sleeping bags',
    box(11, 5, 26, 38, 11, blue) + oval(24, 15, 8, 6, cream) + box(11, 20, 26, 22, 9, teal) +
    line('M14 27h20m-20 7h20'),
    -24,
  ],
  [
    'tent',
    'Zelt|Tent|zelt camping|campingzelt|zeltplane|camping tent',
    path('M4 38 17 11l17-2 10 24-14 6Z', orange) + path('M4 38 17 11l13 28Z', straw) +
    path('M12 38 17 24l5 14Z', brown),
    -6,
  ],
  [
    'cigarettes',
    'Zigaretten|Cigarettes|zigarette|kippen|zigarettenpackung|schachtel zigaretten|cigarette|cigarette pack',
    box(10, 8, 25, 34, 2, grey) + path('M11 14h23l-11 6Z', paper) + box(14, 26, 17, 11, 1, paper, 1.9) +
    box(33, 5, 7, 31, 1, paper) + box(33, 5, 7, 10, 1, wood),
    10,
  ],
];
