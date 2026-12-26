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
  ink,
  lavender,
  line,
  mint,
  navy,
  orange,
  paper,
  path,
  pink,
  plum,
  rust,
  sky,
  slate,
  snow,
  straw,
  tan,
  teal,
  turn,
  violet,
  wood,
} from './ink.mjs';

import { cross } from './cleaning.mjs';
import {
  capsule,
  caseBox,
  crate,
  flake,
  flask,
  flower,
  grain,
  heart,
  packet,
  stars,
  sun,
  tub,
  wave,
} from './vessels.mjs';
import { careTube, creamPot } from './skincare.mjs';
import { leafPair, lotion } from './bath.mjs';

// Tiny, generic pictograms. Packaging is symbolic, with no brand or dose.
const hotMug = path('M7 17h27v15q0 11-13 11T7 32Z', paper, 3.8) +
  line('M35 21Q54 20 34 36M14 11Q10 7 14 3M25 11Q21 7 25 3', ink, 4);
const tablet = dot(24, 24, 17, paper, 3.8) + line('M16 33l16-18', slate, 3.7);
const stomach = path(
  'M19 4h9q-1 6 6 6 13-1 9 15Q37 41 22 35q-7-3-7 9H6q-2-16 9-17 11-1 6-10Q18 13 19 4Z',
  blush,
  3.7,
);
const eye = path('M3 24Q22-6 45 24 24 54 3 24Z', paper, 3.8) + dot(24, 24, 9, blue, 3.5) +
  dot(24, 24, 4);
const lash = line('M6 22q19 15 36 0M11 25 5 31M17 29l-4 8M25 30v9M33 28l4 8M39 24l5 5', ink, 3.5);
const tipComb = (hue) =>
  box(21, 8, 7, 35, 3, hue) +
  box(19, 5, 11, 17, 3, cream) + line('M14 7h20M14 12h20M14 17h20');
const pencil = (shade, barrel) =>
  path('M19 16 24 5l5 11Z', tan) +
  path('M21 12 24 5l3 7Z', shade, 1.5) + box(19, 16, 10, 26, 1, barrel) + box(19, 32, 10, 10, 1, shade);
const steam = line('M18 29q-5-5 0-10t0-9M30 29q-5-5 0-10t0-9', rust, 3.7);

export const personal = [
  [
    'antacid',
    'Sodbrenntabletten|Indigestion tablets|tabletten gegen sodbrennen|magen tabletten|magentabletten|antazida|antazidum|sodbrennen tabletten|sodbrennen mittel|säureblocker|antacid|antacids|antacid tablets|heartburn tablets|heartburn relief',
    caseBox(cream, mint, stomach) + at(36, 34, .43, tablet),
    -5,
  ],
  [
    'flu-powder',
    'Erkältungspulver|Cold and flu powder|erkältungs pulver|heißgetränk erkältung|erkältungsgetränk|erkältung heißgetränk|grippepulver|grippemittel pulver|cold powder|flu powder|hot cold remedy|cold and flu sachets|cough sachets|cold sachets|flu sachets',
    at(25, 23, .91, packet(gold, orange, hotMug), 9) + at(12, 34, .49, flake(navy)),
  ],
  [
    'antihistamine',
    'Allergietabletten|Allergy tablets|allergie tabletten|allergiemittel|heuschnupfentabletten|heuschnupfen tabletten|antihistaminika|antihistaminikum|pollenallergie tabletten|allergy relief|allergy medicine|allergy pills|hay fever tablets|hayfever tablets|antihistamines|antihistamine|antihistamine tablets',
    crate(snow, lavender, flower(pink)) + at(35, 32, .48, capsule(violet), -30),
    6,
  ],
  [
    'cold-remedy',
    'Erkältungsmittel|Cold medicine|erkältungsmedizin|erkältungstabletten|grippemittel|erkältungsmedikamente|husten und schnupfen|cold and flu|cold remedy|cold relief|cold tablets|cold and flu tablets|cold and flu medicine|flu medicine',
    flask(blue, teal, flake(navy)) + at(35, 33, .44, cross(mint)),
    -9,
  ],
  [
    'cold-tea',
    'Erkältungstee|Cold relief tea|erkältungs tee|hustentee|husten tee|husten und bronchialtee|bronchialtee|halswehtee|hals und rachentee|cough tea|tea for colds|cold remedy tea|cough relief tea',
    caseBox(mint, teal, leafPair) + at(32, 32, .55, hotMug),
    -4,
  ],
  [
    'nasal-allergy',
    'Allergiespray|Allergy nasal spray|antiallergisches nasenspray|allergie nasenspray|nasenspray allergie|heuschnupfenspray|heuschnupfen spray|hay fever spray|nasal allergy spray|allergy spray|hay fever nasal spray',
    box(12, 20, 24, 23, 4, lavender) + path('M14 21V15h6l1-11h6l1 11h6v6Z', paper) +
    at(24, 31, .46, flower(paper, coral)),
    10,
  ],
  [
    'motion-sickness',
    'Reisetabletten|Travel sickness tablets|reise tabletten|reisekaugummi|tabletten gegen reiseübelkeit|reiseübelkeit tabletten|motion sickness tablets|travel sickness pills|motion sickness pills|seasickness tablets',
    caseBox(sky, navy, wave(navy)) + at(36, 16, .47, tablet),
    7,
  ],
  [
    'eye-cream',
    'Augencreme|Eye cream|augen creme|augenpflege|augencremes|augenbalsam|augenserum creme|eye balm|eye contour cream|under eye cream|under-eye cream|eye creams',
    at(24, 24, .87, creamPot(snow, blue, eye), -7) + at(36, 11, .42, stars(straw)),
  ],
  [
    'body-butter',
    'Körperbutter|Body butter|bodybutter|körper butter|body butter creme|body butters|shea body butter',
    tub(blush, berry, grain(cream)),
    7,
  ],
  [
    'fake-tan',
    'Selbstbräuner|Self tanner|selbstbräunungscreme|selbstbräunungslotion|selbstbräuner mousse|selbstbräunungsmousse|bräunungscreme|self tanning products|tanning mousse|fake tan|self tan|self-tanner|self tanning lotion|self tanning cream|sunless tanner',
    careTube(tan, brown, sun(orange), 11) + at(13, 34, .42, stars(gold)),
  ],
  [
    'brow-pencil',
    'Augenbrauenstift|Eyebrow pencil|augenbrauen stift|brauenstift|augenbrauenstifte|stift für augenbrauen|eyebrow pencils|brow pencil|brow liner',
    at(19, 23, .92, pencil(cocoa, wood), 21) + at(31, 30, .63, tipComb(brown), 21),
  ],
  [
    'lip-liner',
    'Lippenkonturenstift|Lip liner|lipliner|lippenkontur|lippen liner|konturenstift lippen|lip pencil|lipliner pencil|lip liners',
    turn(28, pencil(berry, blush)) + line('M25 41q5-9 13-10', berry, 4),
  ],
  [
    'lash-pair',
    'Falsche Wimpern|False eyelashes|künstliche wimpern|falsche wimpern set|klebe wimpern|klebewimpern|fake lashes|false lashes|fake eyelashes|eyelashes|falsies|lash extensions',
    box(5, 8, 38, 32, 7, blush) + at(24, 14, .62, lash, -5) + at(24, 27, .62, lash, -5),
    -6,
  ],
  [
    'brow-gel',
    'Augenbrauengel|Brow gel|augenbrauen gel|augenbrauenfarbe gel|browgel|brauengel|eyebrow gel|eye brow gel|brow mascara|eyebrow mascara',
    box(8, 15, 16, 27, 6, lavender) + box(11, 10, 10, 7, 1, plum) +
    at(33, 22, .86, tipComb(plum), -163) + line('M13 23v10', paper, 3),
  ],
  [
    'hair-straightener',
    'Glätteisen|Hair straighteners|haarglätter|haarglätteisen|haar glätteisen|glätteisen haare|glätteeisen|haare glätten|straighteners|hair straightener|hair flat iron|straightening iron|hair iron|flat irons',
    path('M10 40Q5 40 6 34L14 8q2-6 8-3 3 1 1 7l-6 18 19-16q5-4 7 1 2 3-2 7L16 41Z', pink) +
    line('M18 11 13 27M23 32l14-12', plum, 3) + dot(13, 34, 3, cream, 2),
  ],
  [
    'round-brush',
    'Rundbürste|Round hairbrush|rundbürsten|rundbürste haare|rund haarbürste|föhnbürste|blow dry brush|round brush|round hair brush|barrel brush',
    box(20, 19, 8, 24, 3, tan) + box(15, 6, 18, 22, 6, wood) +
    dots([[20, 12], [28, 12], [20, 18], [28, 18], [20, 24], [28, 24]], 1.5) +
    line('M10 11h5m-5 6h5m-5 6h5M33 11h5m-5 6h5m-5 6h5'),
    29,
  ],
  [
    'dandruff',
    'Schuppenshampoo|Anti-dandruff shampoo|anti schuppen shampoo|anti-schuppen-shampoo|anti schuppenshampoo|antischuppenshampoo|shampoo gegen schuppen|schuppen shampoo|head and shoulders|head & shoulders|dandruff shampoo|antidandruff shampoo',
    lotion(snow, navy, wave(blue)) + at(35, 15, .42, flake(teal)),
    -7,
  ],
  [
    'sleep-mask',
    'Schlafmaske|Sleep mask|schlafmasken|augenmaske schlafen|schlafbrille|schlaf maske|augenmaske für die nacht|sleeping mask|sleep masks|sleeping eye mask|eye mask for sleeping',
    path('M4 23Q3 10 24 11t20 12q-1 15-11 13-5-1-9-7-4 7-10 7Q5 36 4 23Z', lavender) +
    at(15, 22, .36, lash) + at(33, 22, .36, lash),
    -8,
  ],
  [
    'tooth-tablets',
    'Zahnputztabletten|Toothpaste tablets|zahnputz tabs|zahnputztabs|zahnputztablette|zahnpasta tabletten|zahncreme tabs|zahnputz tabletten|zahnpastatabs|toothpaste tabs|toothpaste bits|tooth tabs|dental tabs',
    box(7, 12, 28, 29, 6, mint) + box(7, 7, 28, 9, 3, teal) +
    dots([[14, 33], [20, 27], [27, 33], [28, 22]], 4, paper, 1.9) + dot(37, 36, 6, paper, 2),
  ],
  [
    'brush-holder',
    'Zahnputzbecher|Toothbrush holder|zahnbürstenhalter|zahnbürsten halter|zahnbürstenbecher|zahnputz becher|zahnputzglas|zahnbecher|zahnbürstenhalterung|toothbrush cup|toothbrush stand|tooth brush holder|toothbrush holders',
    path('M18 32 10 7l6-2 8 26M26 29l3-23 6 1-3 22', pink) +
    line('M11 10 6 12M12 14l-5 2M35 11l5 1M35 15l4 1') +
    path('M9 22h30l-3 17q-1 4-12 4t-12-4Z', sky) + line('M16 27l1 9', paper, 3),
  ],
  [
    'lens-cloth',
    'Brillenputztuch|Glasses cloth|mikrofaser brillentuch|brillentuch|brillenputztuch mikrofaser|glasses cleaning cloth|lens cloth|eyeglass cloth|microfibre glasses cloth|microfiber glasses cloth',
    path('M6 9h35v30l-6-4-6 5-6-5-6 5-6-5-5 4Z', sky) + dot(16, 24, 6, paper, 2.4) +
    dot(32, 24, 6, paper, 2.4) + line('M22 24h4') + at(32, 12, .38, stars(straw)),
    -4,
  ],
  [
    'heat-pack',
    'Wärmekissen|Heat pack|wärmepackung|körnerkissen|kirschkernkissen|körner kissen|hot pack|heating pad|heat packs|heat pillow|cherry pit pillow',
    path('M5 10Q23 14 43 10q-4 15 0 28-21-4-38 0 4-14 0-28Z', blush) + at(24, 29, .86, steam),
    -7,
  ],
  [
    'hand-warmer',
    'Handwärmer|Hand warmers|hand wärmer|taschenwärmer|handwärmepads|hand warmer|pocket warmer|pocket warmers|handwarmers|handwarmer',
    at(18, 19, .6, heart(coral), -19) + at(28, 28, .74, heart(orange), 12) + dot(31, 29, 4, straw, 2.4),
  ],
];
