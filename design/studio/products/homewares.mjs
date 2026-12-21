import {
  at,
  blue,
  blush,
  box,
  coral,
  cream,
  dot,
  dots,
  gold,
  green,
  grey,
  ink,
  lavender,
  line,
  mint,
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

import { flower, heart, shine, sun } from './vessels.mjs';
const lens = dot(24, 22, 10, slate, 2.4) + dot(24, 22, 6, blue, 1.8) + dot(22, 20, 2.8, paper);
const base = line('M24 25v15', ink, 5) + box(11, 37, 26, 6, 3, steel);
const signal = line('M30 7q9 0 12 10m-13-4q6 0 7 6', teal, 3.8) + dot(30, 20, 2.5, teal);
const travelMug = (shade) =>
  path('M7 16h34l-5 25q-12 5-24 0Z', shade) + box(6, 10, 36, 9, 3, slate) + box(12, 5, 21, 6, 2, paper);
const lid = (shade) => box(7, 11, 34, 8, 2, shade) + line('M16 12V6h16v6', ink, 3.2);
const container = (shade) =>
  path('M6 17h36l-3 23H9Z', shade) + box(4, 11, 40, 9, 3, paper) + box(17, 17, 14, 7, 2, blue);
const tag = box(17, 26, 14, 8, 1, paper) + line('M21 30h6', steel);
const set = (shade) => box(7, 11, 34, 23, 4, shade) + line('M13 18v12', paper, 3);
const rose = line('M21 29 13 12m13 14 8-14', green, 4) + at(15, 13, .49, flower(coral, straw)) +
  at(33, 14, .44, flower(straw, red));
const plate = (shade) => oval(24, 26, 20, 13, shade) + oval(24, 24, 15, 8, cream, 2.2);
const grip = box(19, 5, 12, 38, 5, steel) + dots([[25, 11], [25, 37]], 1.8);
export const homewares = [
  [
    'travel-mug',
    'Thermobecher|Travel mug|isolierbecher|becher to go|mehrwegbecher|kaffeebecher to go|kaffee to go becher|thermo becher|thermosbecher|thermoskaffeebecher|kaffeebecher für unterwegs|reusable mug|travel cup|keepcup|keep cup|reusable coffee cup|reusable cup|coffee travel mug|insulated cup|insulated mug|coffee tumbler|thermo cup|thermo mug|thermos mug|thermal mug',
    travelMug(mint) + at(24, 30, .46, heart(coral)),
    -9,
  ],
  [
    'lunch-bag',
    'Lunchbag|Lunch bag|brotzeittasche|brotbeutel schule|lunchtasche|isoliertasche|kühltasche klein|lunch tasche|lunchbag kinder|lunchbag|lunch bags|packed lunch bag',
    path('M10 15h28l4 24H6Z', violet) + lid(lavender) + box(13, 23, 22, 16, 3, blush) +
    line('M15 27h18m-5 0v5'),
    7,
  ],
  [
    'glass-container',
    'Glasdose|Glass food container|glasbehälter|frischhaltedose glas|glas frischhaltedose|vorratsdose glas|glasdosen|tupperdose glas|glasdose mit deckel|glass storage box|glass container|glass containers|glass food storage|glass storage container',
    container(sky) + line('M15 29v6m4-6v6', paper, 3.5),
    -9,
  ],
  [
    'storage-bin',
    'Aufbewahrungsbox|Storage box|aufbewahrungsboxen|lagerbox|stapelbox|stapelboxen|ordnungsbox|box mit deckel|sortierbox|kunststoffbox|plastikbox|plastikboxen|storage boxes|storage bin|storage bins|lidded box|storage crate|plastic storage box|plastic bins|plastic box',
    container(teal) + tag,
    4,
  ],
  [
    'coasters',
    'Untersetzer|Coasters|glasuntersetzer|getränkeuntersetzer|untersetzer für gläser|bierdeckel|korkuntersetzer|coaster|drink coasters|cork coasters|cup coasters',
    oval(24, 32, 18, 8, tan) + oval(24, 26, 18, 8, wood) + oval(24, 20, 18, 8, tan) +
    at(23, 16, .68, box(6, 8, 36, 29, 6, wood) + line('M13 15h23m-23 8h23m-23 8h23', tan, 3.5), -12),
    7,
  ],
  [
    'saucer',
    'Untertasse|Saucer|untertassen|kaffeeuntertasse|kaffeeuntertassen|saucers|cup saucer|tea saucers|coffee saucer',
    plate(blue) + oval(24, 23, 7, 3, blush, 1.7),
    -15,
  ],
  [
    'carafe',
    'Karaffe|Carafe|wasserkaraffe|glaskaraffe|saftkaraffe|wasser karaffe|karaffen|water carafe|glass carafe|decanter',
    path('M16 5h16q-10 15 3 19Q50 43 24 43T13 24q10-4 3-19Z', snow) +
    path('M12 30q12 4 25-2 5 12-13 12T12 30Z', sky, 1.9) + line('M19 11h10'),
    -5,
  ],
  [
    'pitcher',
    'Wasserkrug|Water jug|krug|saftkrug|glaskrug|wasserkanne|wasser krug|pitcher|water pitcher|jug|pitcher of water|glass jug|drinks pitcher',
    path('M32 13Q44 8 43 23q0 12-11 12', sky) + path('M4 8h29l3 31Q25 45 12 40V18Z', snow) +
    path('M15 22h15l2 15H15Z', sky, 1.7) + line('M18 33v-7', paper, 2.5),
    5,
  ],
  [
    'vase',
    'Blumenvase|Flower vase|vase|vasen|blumenvasen|glasvase|tischvase|keramikvase|flower vases|vases|glass vase',
    rose + path('M16 21h16q-5 6 1 11 8 13-9 11T15 32q6-5 1-11Z', sky) + line('M19 35v3', paper, 3.5),
    4,
  ],
  [
    'smart-light',
    'Smarte Glühbirne|Smart bulb|smartes leuchtmittel|smarte lampe|smarte lampen|smarte glühbirnen|smart led|wlan lampe|wlan glühbirne|wlan birne|smart lampe|wifi birne|smart bulbs|smart light|smart lights|smart light bulb|smart bulbs wifi|smart wifi light bulb|wifi light bulb|wi fi bulb|smartlamp',
    box(12, 30, 13, 12, 3, steel) + path('M12 32Q12 28 7 23C-1 5 30 3 31 16q3 10-6 16Z', straw) +
    line('M14 37h10M17 31v-9m4 8v-9') + signal,
    -3,
  ],
  [
    'light-panel',
    'Tageslichtlampe|Daylight lamp|tageslichtleuchte|schreibtischleuchte tageslicht|lichtpanel|lichttherapielampe|daylight panel|daylight light|desk light panel|light therapy lamp',
    base + box(8, 5, 32, 29, 5, grey) + box(12, 9, 24, 21, 3, cream, 1.9) + at(24, 19, .49, sun(gold)),
    8,
  ],
  [
    'home-camera',
    'Überwachungskamera|Security camera|überwachungs kamera|überwachungskameras|sicherheitskamera|außenkamera|kamera außen|wlan kamera|ip kamera|wildkamera|videokamera außen|security cameras|surveillance camera|outdoor camera|security surveillance camera|cctv camera|ip camera|door camera|home camera|outdoor security camera',
    line('M10 22v13h19', ink, 6) + line('M10 22v13h19', grey, 2.5) + box(5, 31, 9, 11, 2, slate) +
    turn(
      12,
      box(9, 9, 33, 20, 6, snow) + box(29, 10, 13, 19, 4, slate) + oval(36, 20, 4, 7, blue, 1.8) +
        box(7, 6, 34, 7, 2, steel),
      23,
      18,
    ),
    4,
  ],
  [
    'web-camera',
    'Webcam|Webcam|web kamera|webcam usb|webcam mit mikrofon|usb webcam|webcams|usb camera|web camera|laptop camera',
    base + set(slate) + lens + dot(11, 16, 2.5, red, 1.3),
    -5,
  ],
  [
    'mic',
    'Mikrofon|Microphone|mikro|mikrofon usb|usb mikrofon|mikrofone|microphones|usb microphone|mic|usb mic|studio microphone',
    base + line('M8 19q0 15 16 15t16-15', ink, 3.8) + box(15, 4, 18, 25, 9, teal) +
    line('M16 14h6m-6 6h6m5-6h5m-5 6h5', cream),
    7,
  ],
  [
    'tag-finder',
    'Schlüsselfinder|Key tracker|bluetooth tracker|bluetooth tag|tracker|koffertracker|ortungstag|schlüssel tracker|airtag|airtags|air tag|smarttag|item tracker|key finder|bluetooth tracker tag|luggage tracker|tracking tag',
    oval(14, 11, 8, 7, steel) + path('M5 26 15 9l21 8q18 17-5 25Q9 45 5 26Z', teal) +
    dot(25, 27, 11, paper, 2.3) + at(25, 27, .39, shine(straw)),
    -6,
  ],
  [
    'lever',
    'Türklinke|Door handle|türklinken|türdrücker|türgriff|türgriffe|türbeschlag|klinke|zimmertürgriff|door handles|lever handle|lever door handle|door lever|door furniture handle',
    at(13, 24, .98, grip) + box(10, 15, 32, 9, 4, grey) + line('M18 18h18', paper, 2.5) +
    dot(14, 31, 2.4),
    -6,
  ],
  [
    'door-knob',
    'Türknauf|Door knob|türknopf|knauf|knauf tür|türknäufe|doorknob|doorknobs|door knobs|knob for door',
    at(16, 24, .96, grip) + box(13, 19, 20, 12, 3, wood) + dot(29, 24, 13, gold, 2.7) +
    line('M24 21q0-5 6-5', paper, 3.4),
    9,
  ],
  [
    'doorstop',
    'Türstopper|Doorstop|türstop|türkeil|türfeststeller|tür stopper|door stop|doorstopper|door stopper|door wedge',
    path('M5 33 32 12l11 6v16L14 38Z', grey) + path('M6 34 31 12 43 18 15 38Z', straw) +
    line('M17 25l9 5m-4-10 10 5m-4-10 10 5'),
    6,
  ],
  [
    'postbox',
    'Briefkasten|Letterbox|briefkästen|postkasten|brief kasten|hausbriefkasten|letter box|mailbox|postbox|mail box|post box',
    box(6, 9, 36, 33, 3, teal) + box(5, 6, 38, 9, 2, slate) + box(12, 20, 24, 14, 2, paper) +
    line('M13 21l11 8 11-8', ink, 2.1),
    -8,
  ],
];
