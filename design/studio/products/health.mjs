import {
  at,
  berry,
  blue,
  blush,
  box,
  brown,
  coral,
  cream,
  dot,
  dots,
  gold,
  grey,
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
  wood,
} from './ink.mjs';

import { cross } from './cleaning.mjs';
import {
  bottle,
  can,
  capsule,
  caseBox,
  crate,
  drop,
  flake,
  flask,
  grain,
  heart,
  packet,
  sun,
  wave,
} from './vessels.mjs';
import { careTube, vial } from './skincare.mjs';

// Symbolic pack illustrations. Do not copy a manufacturer's trade dress,
// display a dose or use an illustration to identify an actual medicine.
const roundPill = (hue) => dot(24, 24, 17, hue, 3.8) + line('M16 33l16-18', slate, 3.8);
const strip = (body, tablet) =>
  box(10, 6, 28, 36, 4, body) +
  Array.from({ length: 6 }, (_, i) =>
    dot(18 + 12 * (i % 2), 13 + Math.floor(i / 2) * 11, 4.35, tablet, 1.9)).join('');
const thermometer = box(18, 5, 12, 30, 6, paper) + dot(24, 35, 8, coral, 2.4) +
  line('M24 33V17', red, 4) + line('M29 12h5m-5 5h4m-4 5h6');
const bolt = path('M25 4 7 28h13l-2 16 24-27H28l5-13Z', gold, 3.7);
const patch = (hue) =>
  box(14, 3, 20, 42, 10, hue) + box(15, 17, 18, 14, 2, cream, 2.1) +
  dots([[21, 11], [27, 11], [21, 37], [27, 37]], 1.65, brown);
const wedge = (hue) => path('M6 38 22 5h7l13 33Z', hue, 3.7) + line('M16 32h17', paper, 3.5);
const hot = path('M24 5q12 11 8 19l9-7Q52 44 24 44-1 44 8 19l9 5Z', orange, 3.8) +
  line('M24 24q-8 12 0 11t0-11Z', cream, 3.2);
const fish = path('M4 13 14 19Q28 1 44 24q-13 22-30 6L4 36Z', orange, 3.9) + dot(33, 22, 3);
const icePack = box(6, 9, 36, 30, 7, sky) + line('M11 16v16m26-16v16', blue, 3.1) +
  at(24, 24, .52, flake(navy));
const dropper = path('M19 11 22 4h4l3 7 4 7H15Z', paper) +
  box(11, 17, 26, 26, 5, snow) + box(13, 13, 22, 7, 2, teal);
const sign = cross(teal);
export const health = [
  [
    'medicine',
    'medikament|medicine|medikamente|arznei|arzneimittel|medizin|medicines|medication|medications|meds',
    flask(paper, teal, sign) + at(35, 34, .5, capsule(mint)),
    8,
  ],
  [
    'tablet',
    'tablette|tablets|tabletten|pills|pill|medication tablets|medicine tablets',
    strip(steel, paper),
    11,
  ],
  [
    'aspirin',
    'aspirin|aspirin|ass tabletten|acetylsalicylsäure|aspirin tablets',
    caseBox(cream, mint, roundPill(paper)) + at(35, 14, .46, roundPill(snow)),
    -10,
  ],
  [
    'ibuprofen',
    'ibuprofen|ibuprofen|ibu|ibu 400|ibuprofen 400|ibuprofen 600|ibuprofen 200|ibuprofen 400 mg|ibuprofen 400mg|ibuprofen tablets|ibuprofen 200mg',
    crate(paper, teal, at(24, 24, .84, capsule(blue), 32)),
    6,
  ],
  [
    'paracetamol',
    'paracetamol|acetaminophen|paracetamol 500|paracetamol 500 mg|paracetamol 500mg|paracetamol tablets',
    caseBox(blush, coral, capsule(coral)) + at(35, 29, .59, strip(steel, paper), 12),
    -8,
  ],
  [
    'painkillers',
    'schmerzmittel|painkillers|kopfschmerztabletten|schmerztabletten|schmerztablette|kopfschmerztablette|pain relief|painkiller|headache tablets|pain medication',
    flask(cream, orange, bolt),
    -11,
  ],
  [
    'cough-syrup',
    'hustensaft|cough syrup|hustenlöser|hustenstiller|kinderhustensaft|cough medicine|cough mixture',
    bottle(brown, straw, wave(teal)) + at(36, 15, .45, drop(tan)),
    9,
  ],
  [
    'fever-syrup',
    'fiebersaft|fever syrup|fiebersaft kinder|kinderfiebersaft|fever medicine',
    bottle(tan, coral, heart(berry)) + at(35, 24, .74, thermometer, 16),
    -5,
  ],
  [
    'thermometer',
    'thermometer|thermometer|fieberthermometer|digitalthermometer|digital thermometer|fever thermometer',
    thermometer,
    31,
  ],
  [
    'drops',
    'tropfen|drops|arzneitropfen|medizinische tropfen|oral drops|liquid drops',
    vial(tan, wood) + at(24, 31, .42, drop(sky)),
    -11,
  ],
  [
    'eye-drops',
    'augentropfen|eye drops|augengel|augentropfen trocken|eyedrops',
    dropper + at(24, 31, .43, drop(blue)),
    17,
  ],
  [
    'nose-spray',
    'nasenspray|nasal spray|nasentropfen|meerwasser nasenspray|nose spray|nose drops',
    path('M17 18 22 4h4l5 14Z', mint) + box(13, 18, 22, 25, 4, paper) +
    box(10, 15, 28, 6, 2, blue) + at(24, 32, .43, wave(blue)),
    -17,
  ],
  [
    'suppository',
    'zäpfchen|suppositories|fieberzäpfchen|schmerzzäpfchen|suppository',
    box(8, 7, 32, 34, 4, sky) + path('M13 35V20q6-19 9 0v15Zm13 0V20q5-19 9 0v15Z', paper, 2),
    -12,
  ],
  [
    'plaster',
    'pflaster|plasters|wundpflaster|hansaplast|heftpflaster|kinderpflaster|verbandpflaster|wundverband|band aids|band aid|adhesive bandages|sticking plasters|bandaids',
    at(24, 24, .96, patch(tan), 40),
  ],
  [
    'blister-plaster',
    'blasenpflaster|blister plasters|compeed|blasen pflaster|blister pads|blister bandages',
    oval(24, 24, 13, 20, blush) + oval(24, 24, 8, 13, cream, 2) +
    dots([[22, 8], [26, 8], [22, 40], [26, 40]], 1.2, brown),
    32,
  ],
  [
    'first-aid',
    'verbandszeug|first aid kit|verbandskasten|verbandkasten|verbandsmaterial|verbandmaterial|erste hilfe set|erste hilfe kasten|erste hilfe|first aid supplies|first aid',
    box(15, 6, 18, 12, 4, steel) + box(6, 14, 36, 27, 5, teal) + at(24, 27, .56, cross(paper)),
    -10,
  ],
  [
    'bandage',
    'verband|bandage|mullbinde|mullbinden|verbände|elastische binde|kompressen|gaze|gauze|bandages|gauze bandage',
    path('M5 22q0-12 20-12v20l16 1v9H18Z', cream) + dot(18, 23, 13, cream, 2.6) +
    dot(18, 23, 6, wood, 2.3) + line('M29 34v4m6-4v4', tan, 2.9),
    -14,
  ],
  [
    'wound-cream',
    'wundsalbe|wound cream|bepanthen|wund und heilsalbe|wundcreme|heilsalbe|wundheilsalbe|wound ointment',
    careTube(cream, orange, sign, 14),
  ],
  [
    'antifungal',
    "fußpilzcreme|antifungal foot cream|fußpilzsalbe|fußcreme gegen fußpilz|athlete’s foot cream|athlete's foot cream",
    careTube(snow, teal, grain(mint), -13),
  ],
  [
    'cold-gel',
    'kältegel|cooling gel|kühlgel|kühlendes gel|cold gel',
    careTube(sky, navy, flake(navy), 13),
  ],
  ['warm-gel', 'wärmegel|heat gel|wärmesalbe|wärme gel|warming gel|heat rub', careTube(blush, red, hot)],
  [
    'cold-pad',
    'kühlpad|cold compress|kühlpads|kältekompresse|kühlkompresse|kühlauflage|cold packs|gel pack|ice pack for injuries',
    icePack,
    -15,
  ],
  [
    'hot-water-bottle',
    'wärmflasche|hot water bottle|wärmflaschen|wärmeflasche|hot water bottles',
    path('M19 13 15 5h18l-4 8q9 2 9 10v15q-14 10-28 0V23q0-8 9-10Z', coral) +
    line('M18 13h12') + at(24, 28, .5, heart(blush)),
    12,
  ],
  [
    'respirator',
    'ffp2 masken|respirator masks|ffp2|ffp 2 masken|ffp2 maske|atemschutzmaske|atemschutzmasken|schutzmaske|mundschutz|op masken|respirator mask|face masks|medical mask|n95 mask',
    line('M11 18Q0 14 7 29l8 5m22-16q11-4 4 11l-8 5') +
    path('M9 15 24 7l15 8v17l-15 9-15-9Z', paper) + line('M24 9v30m-10-19 6-4m8 0 6 4', steel, 2.8),
    -9,
  ],
  [
    'safety-pins',
    'sicherheitsnadeln|safety pins|sicherheitsnadel|safety pin',
    line('M18 35V11q0-5 7-5t7 5v25q0 7-7 7-10 0-7-8l6 1') + box(15, 5, 19, 10, 5, steel) +
    dot(23, 38, 3, grey, 1.8),
    32,
  ],
  [
    'magnesium',
    'magnesium|magnesium|magnesiumtabletten|magnesium tabletten|magnesiumcitrat|magnesium kapseln|magnesium supplements|magnesium tablets',
    can(mint, bolt),
    -12,
  ],
  [
    'omega-three',
    'omega 3|omega 3|fischölkapseln|fischöl|omega3|omega 3 kapseln|omega 3 öl|fish oil|fish oil capsules|omega 3 capsules|omega 3 supplements',
    flask(blue, navy, fish),
    9,
  ],
  [
    'vitamin-d',
    'vitamin d|vitamin d|vitamin d3|vitamin d tropfen|vitamin d tabletten|vitamin d3 tropfen|vitamin d kapseln|d3|vitamin d drops|vitamin d supplements',
    vial(tan, orange) + at(24, 31, .43, sun(straw)),
    10,
  ],
  [
    'vitamin-c',
    'vitamin c|vitamin c|vitamin c tabletten|vitamin c pulver|vitamin c tablets|vitamin c supplements',
    can(straw, dot(24, 24, 18, orange, 3.3) + line('M24 8v32M8 24h32', cream, 4)),
    -11,
  ],
  ['silica', 'kieselerde|silica|kieselerde kapseln|silica capsules', flask(cream, wood, wedge(tan)), 12],
  [
    'energy-gel',
    'energiegel|energy gel|energygel|kohlenhydratgel|energie gel|energy gels',
    packet(sky, navy, bolt),
    -8,
  ],
];
