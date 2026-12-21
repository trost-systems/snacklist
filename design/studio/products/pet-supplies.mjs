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
  lavender,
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
import { paw } from './pets.mjs';
import { flex } from './electrical.mjs';
import { bubbles, trigger } from './cleaning.mjs';
import { drop, packet, pump, tube } from './vessels.mjs';

// Keep wire, leads and handles visible on plum as well as paper.
const strap = (d, hue) => flex(d, hue, 6);
const ball = (x, y, hue) => dot(x, y, 4.5, hue, 2.2);
const pawPrint = (x, y, hue, scale = .38) => at(x, y, scale, paw(hue));
const ropePost = (x, y, h) =>
  box(x, y, 10, h, 2, tan) +
  Array.from({ length: Math.floor((h - 3) / 5) }, (_, i) =>
    line('M' + (x + 1) + ' ' + (y + 5 + i * 5) + 'l8-3', brown, 2.2)).join('');
const leafPair = path('M23 33Q4 38 4 11Q26 10 23 33Z', leaf, 3.8) +
  path('M23 26Q19 8 41 5Q48 26 23 26Z', mint, 3.8) +
  line('M24 43V26l9-10m-9 17-11-12', green, 3.4);
const fringe = 'M11 37v4m7-4v4m7-4v4m7-4v4m6-4v4';
const trayLitter = dots([[12, 21], [18, 17], [24, 22], [30, 18], [36, 21]], 1.65, brown);
const woven = line('M12 30h24M16 26l2 9m6-9v9m8-9-2 9', brown, 2);
const gateBars = line('M12 14v20m8-20v20m8-20v20m8-20v20', steel, 3.4);
const wheel = (x, y) => dot(x, y, 6, slate, 2.4) + dot(x, y, 2.7, paper);
const vents = line('M11 20v8m5-8v8m5-8v8', ink, 2.5);
const buckle = (x, y) =>
  box(x, y, 10, 9, 2, steel, 2) + line('M' + (x + 3) + ' ' + (y + 4.5) + 'h7', ink, 2);
const teeth = (x, y, n, gap, length) =>
  Array.from({ length: n }, (_, i) => line('M' + (x + i * gap) + ' ' + y + 'v' + length, ink, 2.4)).join(
    '',
  );

// The tray and its litter are separate purchases, as are the carrier, wire crate and car crate.
export const petSupplies = [
  [
    'cat-grass',
    'Katzengras|Cat grass|Katzen Gras|Katzengras im Topf|Gras für Katzen|kitty grass|potted cat grass',
    path('M11 29Q11 19 5 10q8 2 13 13Q18 14 14 6q9 3 10 16Q25 9 32 4l-2 16q5-9 13-9l-7 18Z', leaf) +
    path('M12 26h25l-4 16H16Z', coral) + box(9, 23, 30, 6, 2, tan) +
    line('M20 33v4m7-4v4', cream, 2.7),
    -6,
  ],
  [
    'pet-fountain',
    'Katzenbrunnen|Pet water fountain|Wasserbrunnen für Katzen|Katzentrinkbrunnen|Trinkbrunnen für Katzen|Hundetrinkbrunnen|Trinkbrunnen für Hunde|Trinkbrunnen für Haustiere|cat fountain|cat water fountain|dog water fountain|pet fountain|cat drinking fountain',
    path('M6 22h36l-3 15q-2 5-15 5T9 37Z', mint) + oval(24, 22, 18, 6, sky) +
    path('M12 22Q12 6 22 6h7v7h-5q-4 0-4 9Z', paper) +
    flex('M29 12q5 1 4 9', blue, 7.5) + at(24, 34, .31, drop()),
    4,
  ],
  [
    'litter-tray',
    'Katzenklo|Litter tray|Katzentoilette|Katzentoiletten|Katzentoilette(n)|Katzen Klo|Katzenklos|Katzen WC|Katzenkistchen|Katzenkisterl|Katzenklo offen|offenes Katzenklo|offene Katzentoilette|cat litter tray|open litter tray|litter trays|uncovered litter tray|an uncovered litter tray|litter box|litter boxes|cat litter box|kitty litter box|litterbox',
    path('M4 23 10 11h28l6 12-4 14H8Z', mint) +
    path('M6 25 12 16q6-4 12 0 7-5 12 0l6 9Z', cream, 1.9) + trayLitter +
    path('M4 23h10l4 5h12l4-5h10l-4 14H8Z', teal) + line('M15 33h18', mint, 2.4),
    -5,
  ],
  [
    'litter-scoop',
    'Katzenstreuschaufel|Litter scoop|Streuschaufel|Kloschaufel für Katzen|Katzenkloschaufel|Schaufel für Katzenstreu|Katzenstreu Schaufel|cat litter scoop|kitty litter scoop|cat litter shovel',
    at(
      27,
      22,
      1,
      box(20, 5, 8, 21, 4, orange) + dot(24, 10, 1.6) +
        path('M10 23q14-8 28 0l-2 17q-12 5-24 0Z', straw) +
        line('M18 27v8m6-10v10m6-8v8', ink, 3),
      36,
    ),
  ],
  [
    'litter-mat',
    'Katzenklo-Vorleger|Litter mat|Katzenstreu Matte|Katzenklovorleger|Katzenklomatte|Katzenklo Matte|Katzenstreumatte|Vorleger für Katzenklo|Vorleger Katzentoilette|cat litter mat|litter box mat|cat litter tray mat',
    box(5, 9, 38, 30, 5, lavender) + box(9, 13, 30, 22, 3, violet, 1.8) +
    pawPrint(20, 24, paper, .46) + dots([[32, 18], [35, 24], [31, 29]], 1.8, plum),
    8,
  ],
  [
    'litter-bin',
    'Katzenstreueimer|Litter disposal bin|Katzenstreu Eimer|Katzenstreuentsorgungseimer|Entsorgungseimer für Katzenstreu|Streueimer|cat litter bin|cat litter disposal bin|used litter bin',
    path('M10 13q1-8 14-8t14 8l-3 28q-11 4-22 0Z', sky) +
    box(8, 12, 32, 8, 3, navy) + box(14, 18, 20, 6, 2, grey) + pawPrint(24, 33, blue),
    5,
  ],
  [
    'poop-scoop',
    'Kotgreifer|Poop scoop|Hundekotgreifer|Hundekotschaufel|Kotzange|Kotschaufel für Hunde|pooper scooper|dog poop scoop|poo scoop|dog poo picker|dog waste scoop',
    at(
      25,
      25,
      1,
      strap('M24 10v19', steel) + box(15, 4, 18, 10, 3, sky) + line('M20 9h8') +
        path('M24 23 12 28l-2 11 10 3 3-10Zm0 0 12 5 2 11-10 3-3-10Z', teal) +
        dot(24, 25, 4, straw, 2),
      21,
    ),
  ],
  [
    'catnip',
    'Katzenminze|Catnip|Catnip für Katzen|getrocknete Katzenminze|dried catnip|catnip leaves',
    packet(lavender, leaf, at(21, 22, .86, leafPair)) + pawPrint(31, 30, straw, .31),
    7,
  ],
  [
    'cat-tree',
    'Kratzbaum|Cat tree|Katzenkratzbaum|Kletterbaum für Katzen|Kratzbäume|Katzenbaum|Katzenkletterbaum|cat climbing tree|cat tower|cat trees|cat condo',
    ropePost(12, 9, 26) + box(5, 5, 24, 7, 3, coral) + box(6, 35, 36, 7, 2, wood) +
    box(20, 17, 21, 19, 3, blush) + dot(30.5, 26.5, 6, cocoa, 2),
    -3,
  ],
  [
    'scratching-post',
    'Kratzsäule|Scratching post|Kratzstamm|Kratzpfosten|Katzenkratzsäule|Katzenkratzstamm|Kratzsäule für Katzen|Sisalstamm|cat scratching post|scratch post|a scratching post|sisal scratching post',
    at(
      25.5,
      24,
      1,
      strap('M22 9h11v10', cream) + ball(33, 22, pink) +
        ropePost(14, 7, 32) + box(12, 5, 14, 6, 2, teal) + path('M8 35h29l4 7H5Z', mint),
      4,
    ),
  ],
  [
    'cat-mouse',
    'Spielmaus|Toy mouse|Spielmäuse|Katzenspielmaus|Spielmaus für Katzen|Spielmäuse für Katzen|Spielzeugmaus für Katzen|toy mice|catnip mouse|cat toy mouse|cat toy mice|mouse toy for cats',
    at(
      24,
      26,
      1,
      strap('M29 27Q45 29 41 14q-1-6-6-4', coral) +
        path('M5 31q9-18 20-14 11 2 8 16-10 8-28-2Z', grey) +
        dot(18, 17, 6, pink, 2.4) + dot(7, 31, 2.7, coral, 2),
      -9,
    ),
  ],
  [
    'cat-ball',
    'Katzenball|Cat ball|Katzenbälle|Katzenspielball|Katzenspielbälle|Spielball für Katzen|Gitterball für Katzen|cat balls|cat toy ball|cat toy balls|jingle ball for cats',
    dot(24, 24, 17, sky, 2.6) + dot(26, 27, 8, gold, 2.3) +
    path('M20 7Q5 24 20 41h7Q12 24 27 7Z', mint) +
    path('M7 21q17 7 34 0v6q-17 7-34 0Z', coral),
    24,
  ],
  [
    'cat-puzzle',
    'Katzenfummelbrett|Cat puzzle toy|Fummelbrett|Fummelbrett für Katzen|Katzenpuzzle|Intelligenzspielzeug für Katzen|Katzenspielbrett|cat puzzle|cat enrichment toy|cat activity board|cat puzzle feeder',
    path('M5 19q19-10 38 0v13q-19 9-38 0Z', violet) + oval(24, 19, 19, 8, lavender) +
    oval(18, 18, 6, 4, plum, 2) + dot(32, 14, 6, coral, 2.4) +
    box(12, 27, 22, 10, 5, plum, 1.9) + ball(19, 32, straw),
    8,
  ],
  [
    'cat-net',
    'Katzennetz|Cat balcony net|Balkonnetz für Katzen|Katzenbalkonnetz|Balkonsicherung für Katzen|Katzenschutznetz|Katzennetz Balkon|cat safety net|balcony net for cats|cat proof balcony net',
    box(7, 6, 34, 32, 2, sky) +
    line(
      'M9 17 18 8M9 29 30 8M14 36 39 11M26 36 39 23M9 10 35 36M19 8 39 28M31 8 39 16M9 22 23 36',
      teal,
      2.1,
    ) +
    box(4, 26, 40, 5, 2, tan) + box(7, 38, 34, 5, 1, wood) +
    line('M12 31v6m8-6v6m8-6v6m8-6v6'),
    -3,
  ],
  [
    'window-guard',
    'Kippfensterschutz|Cat window guard|Kippfensterschutz für Katzen|Kippfenstergitter|Fenstersicherung für Katzen|Katzenfensterschutz|Katzenschutzgitter Fenster|tilt window guard for cats|cat window safety guard|window guard for cats',
    box(6, 5, 35, 38, 2, paper) + box(10, 9, 27, 30, 1, sky, 1.8) +
    path('M10 10h13l-6 28h-7Z', mint, 2.2) + line('M11 16h10m-10 7h8m-8 7h7', teal, 2.1) +
    path('M22 8h19l-5 30H16Z', snow) + line('M29 11l-5 24m-3-13h16', blue, 2.5),
    -4,
  ],
  [
    'cat-flap',
    'Katzenklappe|Cat flap|Katzentür|Katzentüre|Haustierklappe|Katzentürchen|cat door|kitty door|pet door|pet flap',
    box(7, 5, 34, 38, 5, tan) + box(12, 10, 24, 28, 3, cocoa) +
    path('M13 12h22l-5 19H6Z', mint) + pawPrint(21, 21, cream, .33) +
    line('M17 10h14', steel, 3.8),
    -5,
  ],
  [
    'cat-bed',
    'Katzenkörbchen|Cat bed|Katzenbetten|Katzenbett|Katzenkorb|Katzenbettchen|Katzenbett rund|Kuschelbett für Katzen|cat basket|cat beds|kitten bed',
    path('M7 25 8 8l10 7q6-3 12 0l10-7 1 17q5 14-17 15T7 25Z', lavender) +
    oval(24, 27, 13, 7, cream) + path('M6 24q18 17 36 0-1 17-18 17T6 24Z', violet) +
    line('M15 34q9 5 18 0', lavender, 2.4),
    -5,
  ],
  [
    'cat-cushion',
    'Katzenkissen|Cat cushion|Katzen Kissen|Katzenliegekissen|Kissen für Katzen|Kuschelkissen für Katzen|cat pillow|kitten cushion',
    path('M7 12q-1-8 9-3 11-2 17 0 11-5 8 6-4 9 0 18 4 9-8 5-9 2-17 0-12 5-9-5 4-9 0-21Z', blush) +
    path('M14 18 20 21q9-8 15 3-7 9-15 2l-6 3Z', coral, 2.2),
    9,
  ],
  [
    'dog-bed',
    'Hundebett|Dog bed|Hundebetten|Hundesofa|Hundebettchen|Welpenbett|Kuschelbett für Hunde|dog beds|puppy bed|dog sofa',
    box(5, 12, 38, 25, 8, teal) + box(10, 17, 28, 16, 6, mint) +
    path('M5 23q5-4 10 5h18q4-9 10-5v10q0 6-6 6H11q-6 0-6-6Z', sky) +
    line('M18 33h12', teal, 2.7),
    5,
  ],
  [
    'dog-cushion',
    'Hundekissen|Dog cushion|Hundeliegekissen|Liegekissen für Hunde|Hundematratze|Hundepolster|dog pillow|dog mattress|dog bed cushion',
    path('M6 26Q3 13 14 12q9-2 20 0 11 1 8 14l-2 8q-16 7-32 0Z', straw) +
    path('M6 28q18 5 36 0v7q-18 7-36 0Z', wood) +
    path('M17 21q-4-6 2-6l3 3h6q6-6 5 3 2 7-5 3h-6q-8 5-5-3Z', paper, 1.9),
    -8,
  ],
  [
    'dog-basket',
    'Hundekorb|Dog basket|Hundekörbchen|Hundekörbe|Hundekorb Weide|Weidenkorb für Hunde|wicker dog bed|wicker dog basket|puppy basket',
    path('M5 20q0-12 19-12t19 12l-6 17q-13 6-26 0Z', tan) +
    oval(24, 21, 15, 7, sky, 2.1) +
    path('M5 18q19 11 38 0l-6 19q-13 5-26 0Z', tan) + woven +
    path('M5 15q19 12 38 0v6q-19 10-38 0Z', wood),
    -3,
  ],
  [
    'dog-blanket',
    'Hundedecke|Dog blanket|Hundedecken|Welpendecke|Kuscheldecke für Hunde|Decke für Hunde|dog blankets|puppy blanket|pet blanket',
    path('M8 9h30l3 28H7Z', coral) + path('M7 8h26q-1 9 6 22H12Q5 18 7 8Z', pink) +
    pawPrint(21, 19, paper, .4) + line(fringe, ink, 3.8) +
    line(fringe, straw, 1.8),
    8,
  ],
  [
    'dog-bedding',
    'Hundebettwäsche|Dog bedding|Bettzeug Hund|Bettwäsche für Hunde|Bettzeug für Hunde|Hundebettbezug|puppy bedding|dog bed linen|dog bed covers',
    box(5, 24, 38, 16, 6, blue) + line('M12 32h24', snow, 2.6) +
    path('M8 21Q8 10 18 10h16q8 0 8 8v16H18q-10 0-10-13Z', straw) +
    pawPrint(31, 22, brown, .42) + oval(13, 22, 8, 12, cream) +
    line('M13 29q-9-6-1-12 6 0 2 7', wood, 2.6),
    -8,
  ],
  [
    'pet-gate',
    'Absperrgitter|Pet gate|Hundeabsperrgitter|Hunde Absperrgitter|Türgitter für Hunde|Hundeschutzgitter Tür|Tierschutzgitter|Treppenschutzgitter|Türschutzgitter|dog gate|puppy gate|pet safety gate|stair gate|baby gate',
    box(5, 10, 38, 28, 2, snow) + gateBars +
    box(5, 9, 38, 6, 2, tan) + box(5, 33, 38, 6, 2, tan) +
    box(29, 6, 10, 8, 2, coral),
    4,
  ],
  [
    'feeding-mat',
    'Napfunterlage|Pet feeding mat|Napfmatte|Napfunterlagen|Futternapfunterlage|Fressnapfunterlage|Fressnapf Matte|Napfunterlage Hund|Napfunterlage Katze|food bowl mat|pet bowl mat|dog feeding mat|cat feeding mat',
    path('M4 23q1-14 17-10h6q16-4 17 10v5q-1 12-17 8h-6Q5 40 4 28Z', mint) +
    oval(15, 24, 7, 8, sky, 2.2) + oval(33, 24, 7, 8, cream, 2.2),
    -12,
  ],
  [
    'travel-bowl',
    'Reisenapf|Travel bowl|Faltbarer Napf|Faltbarer Hundenapf|Faltnapf|Reisenapf Hund|Faltbarer Reisenapf|collapsible dog bowl|dog travel bowl|travel water bowl|folding pet bowl',
    oval(38, 13, 5, 7, grey, 2.3) + oval(38, 13, 2, 4, slate, 0) +
    path('M5 20h35l-5 16q-12 6-24 0Z', coral) +
    line('M10 30q12 6 25 0', berry, 2.5) + oval(23, 20, 18, 8, orange) + oval(23, 20, 12, 4, blush, 2),
    9,
  ],
  [
    'dog-bottle',
    'Hundetrinkflasche|Dog water bottle|Trinkflasche für Hunde|Hundeflasche|Wasserflasche für Hunde|Trinkflasche Hund|Hundewasserflasche|Hundereiseflasche|dog travel bottle|puppy water bottle|pet water bottle',
    at(
      23,
      25,
      1,
      box(15, 18, 18, 25, 5, sky) + at(24, 33, .32, drop(blue)) +
        path('M16 21Q4 2 24 4q20-2 8 17Z', mint) +
        path('M18 16q-5-9 6-8 10-1 6 8Z', teal, 1.8) + box(13, 19, 22, 6, 2, teal),
      13,
    ),
  ],
  [
    'dog-puzzle',
    'Hundefutterpuzzle|Dog food puzzle|Intelligenzspielzeug für Hunde|Hundepuzzle|Hunde Futterpuzzle|Futterpuzzle für Hunde|Denkspiel für Hunde|dog puzzle toy|dog puzzle feeder|dog treat puzzle|dog enrichment toy',
    box(6, 7, 36, 34, 6, straw) + box(11, 12, 26, 10, 5, wood, 2) + box(11, 26, 26, 10, 5, wood, 2) +
    ball(17, 17, coral) + ball(31, 31, blue) + dots([[30, 17], [17, 31]], 2.5, brown),
    -8,
  ],
  [
    'slow-feeder',
    'Anti-Schling-Napf|Slow feeder|Antischlingnapf|Anti Schlingnapf|Anti Schling Napf Hund|Anti Schling Napf Katze|Fressnapf gegen Schlingen|slow feeder bowl|slow feed bowl|slow feeder dog bowl|slow feeder cat bowl|dog slow feeder',
    oval(24, 26, 19, 16, teal) + oval(24, 22, 19, 15, mint) +
    line('M31 30Q12 36 11 22q0-9 12-9 12-1 13 8t-13 5q-8-4 1-6', teal, 4.2),
    8,
  ],
  [
    'puppy-pad',
    'Welpenunterlagen|Puppy pads|Welpenunterlage|Hundetoilette Unterlagen|Welpenpads|Pipiunterlagen für Hunde|Trainingsunterlagen für Welpen|Welpen Trainingspads|puppy pad|puppy training pads|pee pads|dog pee pads|puppy pee pads|puppy toilet pads',
    box(6, 7, 36, 34, 2, blue) + box(10, 11, 28, 26, 1, paper, 1.7) +
    pawPrint(22, 23, sky, .49) + path('M32 41V30h10Z', cream, 2.1),
    6,
  ],
  [
    'dog-nappy',
    'Hundewindeln|Dog nappies|Hunde Windeln|Hundewindel|Welpenwindeln|Welpenwindel|Inkontinenzwindeln für Hunde|dog diapers|dog diaper|dog nappy|puppy nappies|puppy diapers',
    path('M6 12q18 6 36 0v12Q32 26 31 39H17Q16 26 6 24Z', paper) +
    path('M6 9q18 4 36 0v8q-18 4-36 0Z', mint) +
    box(5, 13, 9, 9, 2, teal) + box(34, 13, 9, 9, 2, teal) + dot(24, 28, 5, tan, 2.4),
    -8,
  ],
  [
    'treat-pouch',
    'Leckerlibeutel|Treat pouch|Leckerli Tasche|Leckerlitasche|Leckerlisbeutel|Leckerli Beutel|Futterbeutel für Hunde|Snackbeutel für Hunde|Belohnungsbeutel|dog treat pouch|dog treat bag|training treat pouch',
    at(
      22,
      24,
      1,
      strap('M11 11Q12 4 19 6l12 6m5 4q11 13 3 16', straw) +
        path('M11 14h23l4 19q2 12-16 9Q5 45 7 33Z', teal) +
        box(9, 11, 27, 7, 3, mint) + box(12, 23, 21, 14, 4, sky, 2) + pawPrint(22, 30, teal, .29),
      -8,
    ),
  ],
  [
    'cat-carrier',
    'Katzentransportbox|Cat carrier|Katzenbox|Transportbox für Katzen|Katzen Transportbox|Katzentransportkorb|Katzentransporter|Transportkorb Katze|cat carriers|kitten carrier|cat travel carrier|cat travel crate',
    strap('M17 12V6h14v6', grey) + path('M7 25Q7 11 19 11h10q12 0 12 14v14H7Z', lavender) +
    box(5, 25, 38, 7, 2, violet) + box(14, 17, 20, 22, 6, paper) +
    line('M20 20v16m7-16v16', slate, 2.4) + box(8, 38, 32, 4, 2, plum),
    4,
  ],
  [
    'dog-carrier',
    'Hundetransportbox|Dog carrier|Transportbox für Hunde|Hunde Transportbox|Hundetransportkorb|Hundebox für den Transport|Welpen Transportbox|portable dog crate|dog travel carrier|puppy carrier|dog transport box|dog carrier crate',
    strap('M15 13V8h13v5', grey) +
    path('M8 13h30l5 13-4 12H9L5 26Z', straw) + vents +
    box(5, 29, 38, 5, 2, orange) + box(25, 17, 14, 21, 2, snow) + line('M30 20v15m4-15v15', slate, 2.2),
    -5,
  ],
  [
    'dog-crate',
    'Hundebox|Dog crate|Drahtbox für Hunde|Hundekäfig|Drahtkäfig Hund|Welpenbox|Gitterbox für Hunde|wire dog crate|puppy crate|dog cage|dog crates',
    box(5, 9, 38, 30, 2, sky) + box(10, 12, 23, 24, 1, snow, 2.1) +
    line('M17 13v22m8-22v22m13-23v24M11 20h21m-21 7h21', steel, 2.5) +
    box(29, 20, 9, 7, 1, gold, 2) + box(5, 36, 38, 5, 1, slate),
    3,
  ],
  [
    'car-crate',
    'Hundeautobox|Dog car crate|Auto Hundebox|Hundebox Auto|Hundebox fürs Auto|Hundetransportbox Auto|Kofferraumbox für Hunde|car crate for dogs|dog car cage|car dog crate|car boot dog crate',
    path('M5 38 14 10h22l7 28Z', slate) +
    path('M8 35 16 13h16l-4 22Z', snow) +
    line('M20 14l-5 20m11-20-4 20m13-16 3 14', steel, 2.8) +
    box(25, 21, 8, 7, 1, orange, 2) + box(5, 36, 38, 5, 2, tan),
    -5,
  ],
  [
    'dog-divider',
    'Hundetrenngitter|Dog car guard|Kofferraumgitter|Hundegitter Auto|Hundegitter|Hundeschutzgitter Auto|Auto Hundegitter|Trenngitter für Hunde|dog guard for car|car dog guard|dog car barrier|dog guard for boot',
    strap('M13 18v22m22-22v22', grey) + box(5, 9, 38, 22, 5, sky) +
    line('M8 15h32M8 23h32M17 11v17m14-17v17', slate, 2.4) +
    box(6, 29, 14, 9, 3, blue) + box(28, 29, 14, 9, 3, blue),
    5,
  ],
  [
    'dog-seat-belt',
    'Hundesicherheitsgurt|Dog seat belt|Hunde Sicherheitsgurt|Hundegurt Auto|Autogurt für Hunde|Anschnallgurt für Hunde|Hundesicherheitsgurt Auto|dog seatbelt|dog safety belt|dog car seat belt|dog seat belt tether',
    at(
      21.5,
      27,
      1,
      flex('M16 14Q13 35 22 35t11-12', coral, 10) +
        box(9, 5, 15, 12, 2, steel) + box(13, 8, 7, 5, 1, paper, 1.8) + box(9, 15, 15, 7, 2, red) +
        flex('M30 12q-5 11 3 11 7 0 7-11-3-7-10 0', grey, 5.9),
      9,
    ),
  ],
  [
    'car-seat-cover',
    'Autoschutzdecke|Dog car seat cover|Autoschondecke|Autoschutzdecke Hund|Autoschondecke für Hunde|Rücksitzschutz für Hunde|Hundedecke fürs Auto|dog seat cover|car hammock for dogs|dog car hammock|pet car seat cover',
    at(
      23,
      26,
      1,
      strap('M12 17V6h7v10m10 0V6h7v11', tan) +
        path('M8 13h32v15l3 10H5l3-10Z', blue) + path('M8 27h32l3 12H5Z', navy) +
        pawPrint(24, 20.5, cream, .32) + line('M13 33h22', sky, 2.5),
      -5,
    ),
  ],
  [
    'muzzle',
    'Maulkorb|Dog muzzle|Maulkörbe|Hundemaulkorb|Maulkorb für den Hund|Maulkorb Hund|Maulkorb für Hunde|Korbmaulkorb|muzzle|basket muzzle|dog muzzles',
    at(
      24,
      26,
      1,
      strap('M23 15Q30 2 38 9q8 6-5 21', tan) +
        path('M5 20 24 11l9 23Q8 47 5 20Z', cream) +
        line('M13 20l5 16m2-18 6 16M9 29l17-6', brown, 2.6) +
        path('M20 13 27 9l10 23-7 5Z', wood),
      6,
    ),
  ],
  [
    'bike-basket',
    'Hundefahrradkorb|Dog bike basket|Fahrradkorb für Hunde|Hundefahrradkörbchen|Fahrradkorb Hund|Hunde Fahrradkorb|Hundefahrradkörbe|dog bicycle basket|dog basket for bike|pet bike basket',
    path('M7 25Q8 5 24 5q16 0 17 20Z', snow) +
    line('M16 22q0-12 8-16 8 4 8 16M9 15h30', slate, 2.3) +
    path('M6 22h36l-5 17q-13 5-26 0Z', tan) + woven + box(4, 19, 40, 6, 2, wood),
    -6,
  ],
  [
    'dog-trailer',
    'Hundefahrradanhänger|Dog bike trailer|Fahrradanhänger für Hunde|Fahrradanhänger Hund|Hundeanhänger Fahrrad|Hunde Fahrradanhänger|dog bicycle trailer|pet bike trailer|cycle trailer for dogs',
    strap('M7 31h12', steel) +
    path('M12 33q-1-16 10-25h10l10 18-2 9Z', coral) +
    path('M17 25q2-9 7-13h6l7 13Z', sky) +
    line('M27 13v11', slate, 2.4) + wheel(32, 35),
    4,
  ],
  [
    'dog-collar',
    'Hundehalsband|Dog collar|Welpenhalsband|Halsband für Hunde|Halsband Hund|Halsband für Welpen|Hunde Halsband|Hundehalsbänder|puppy collar|dog collars|buckled dog collar',
    oval(24, 18, 19, 10, coral) + oval(24, 19, 14, 5, paper, 2.2) +
    path('M5 18q18 14 38 0v9q-20 13-38 0Z', red) + buckle(10, 21) +
    dot(30, 35, 6, gold, 2.3) + line('M30 28v5', steel, 3),
    9,
  ],
  [
    'dog-harness',
    'Hundegeschirr|Dog harness|Hundebrustgeschirr|Hunde Geschirr|Geschirr für Hunde|Welpen Geschirr|Hundegeschirre|Welpengeschirr|Brustgeschirr Hund|dog walking harness|puppy harness|dog harnesses|adjustable dog harness',
    at(
      24,
      26,
      1,
      flex('M21 21Q8-8 7 20q0 15 14 18m6-17Q40-8 41 20q0 15-14 18', teal, 8) +
        path('M13 12 24 20l11-8 4 8-8 8v12H17V28l-8-8Z', mint) +
        buckle(19, 24),
      -5,
    ),
  ],
  [
    'dog-tag',
    'Hundemarke|Dog tag|Adressanhänger|Adressanhänger für Hunde|Hundemarke mit Namen|Hundemarken|Namensanhänger Hund|Hundeadressanhänger|dog ID tag|dog tags|pet ID tag|dog name tag|dog address tag',
    at(
      21.5,
      23.5,
      1,
      oval(24, 12, 7, 8, steel) + oval(24, 12, 3, 4, paper, 1.9) +
        path('M10 24 19 15h10l9 9v17H10Z', straw) + dot(24, 21, 2.1, brown) +
        line('M24 13v8', slate, 3.8) + line('M16 28h16m-16 6h11', brown, 2.6),
      -18,
    ),
  ],
  [
    'clip-light',
    'Leuchtanhänger|Collar light|Hunde Leuchtanhänger|Leuchtanhänger Hund|LED Anhänger Hund|Leuchthänger für Hunde|Blinkanhänger Hund|Halsbandlicht|Hundelicht|dog safety light|dog collar light|clip on collar light|light up dog tag',
    strap('M19 18Q16 5 24 5t5 13', grey) + box(16, 14, 16, 7, 2, teal) +
    dot(24, 31, 11, mint, 2.6) + dot(24, 31, 6, cream, 1.8) +
    line('M6 23l3 2M5 34h3m31-9 3-2m-2 11h3', orange, 3.1),
    8,
  ],
  [
    'double-lead',
    'Hundeleine mit zwei Karabinern|Double-ended dog lead|Doppelseitige Hundeleine|Hundeleine mit 2 Karabinern|verstellbare Führleine|double ended dog leash|double ended training lead|double ended lead',
    flex('M13 22q-5 18 11 18t11-18', orange, 8) +
    strap('M11 8Q3 22 12 22q7 0 6-11-2-7-7-3m22 0q-8 14 1 14 7 0 6-11-2-7-7-3', grey) +
    dots([[12, 25], [35, 25]], 3.8, red, 2),
    -6,
  ],
  [
    'dog-coat',
    'Hundemantel|Dog coat|Hundejacke|Hundemäntel|Hundewintermantel|Hunde Wintermantel|Hunde Regenmantel|Regenmantel für Hunde|Mantel für Hunde|Wintermantel Hund|dog jacket|dog coats|winter dog coat|puppy coat',
    path('M7 16 15 8l8 6q17-2 20 12v8q-8 0-12-4l-1 8H18l-3-8L5 24Z', coral) +
    path('M6 14 14 7l7 5-10 10Z', straw) + path('M19 14h7v22h-7Z', berry) +
    buckle(17, 23) + line('M31 19l7 6', blush, 2.6),
    -7,
  ],
  [
    'cat-brush',
    'Katzenbürste|Cat brush|Katzen Bürste|Katzenfellbürste|Fellbürste für Katzen|Bürste für Katzen|cat grooming brush|kitten brush|cat brushes',
    at(
      26,
      27,
      0.95,
      box(20, 24, 8, 19, 4, coral) + path('M10 15 11 5l8 5h10l8-5 1 10q5 16-14 16T10 15Z', pink) +
        oval(24, 20, 11, 8, cream, 2) +
        dots([[18, 18], [24, 18], [30, 18], [21, 23], [27, 23]], 1.5, brown),
      -24,
    ),
  ],
  [
    'dog-brush',
    'Hundebürste|Dog brush|Hundefellbürste|Fellbürste Hund|Fellbürste für Hunde|Bürste für Hunde|Zupfbürste|Hundebürsten|dog grooming brush|dog brushes|slicker brush|pet slicker brush',
    at(
      22,
      25,
      0.97,
      box(19, 17, 10, 26, 4, teal) + box(6, 7, 36, 19, 5, mint) + box(10, 11, 28, 12, 2, snow, 1.8) +
        teeth(14, 14, 5, 5, 5) + dot(24, 37, 1.7, paper),
      21,
    ),
  ],
  [
    'pet-comb',
    'Fellkamm|Pet comb|Tierkamm|Fellpflegekamm|Katzenkamm|Hundekamm|Fellkamm für Katzen|Fellkamm für Hunde|Kamm für Hunde|Kamm für Katzen|dog comb|cat comb|pet grooming comb|dog grooming comb|cat grooming comb',
    at(
      25.5,
      25.5,
      0.97,
      box(8, 15, 32, 19, 2, grey) + teeth(13, 17, 5, 5, 17) +
        box(5, 11, 38, 8, 3, coral) + line('M11 15h13', blush, 2.4),
      -24,
    ),
  ],
  [
    'claw-clippers',
    'Krallenschere|Pet nail clippers|Krallenzange|Krallenknipser|Krallenschere Hund|Krallenschere Katze|Krallenschneider|dog nail clippers|cat nail clippers|claw clippers|dog nail trimmer|cat claw clippers',
    at(
      27,
      23,
      1,
      flex('M11 39q1-12 13-19 10 5 13 19', coral, 8.5) +
        path('M23 27Q10 19 17 7l8-2 2 6q-8 0-5 6 6 3 8-4l5 4-9 10Z', steel) +
        dot(24, 24, 4, paper, 2),
      16,
    ),
  ],
  [
    'dog-shampoo',
    'Hundeshampoo|Dog shampoo|Hundefellshampoo|Hunde Shampoo|Mildes Hunde Shampoo|mildes Hundeshampoo|Welpenshampoo|Shampoo für Hunde|puppy shampoo|mild dog shampoo|dog wash',
    at(26, 25, 0.98, pump(sky, teal, paw(wood)) + at(10, 12, .32, bubbles(snow)), -6),
  ],
  [
    'cleaning-spray',
    'Reinigungsspray|Cleaning spray|Putzspray|Reiniger Spray|Reinigerspray|Sprühreiniger|Allzweckreinigungsspray|multi surface spray|multi purpose cleaning spray|all purpose cleaning spray|cleaning sprays|spray cleaner',
    trigger(straw, coral, bubbles(sky)) + dots([[42, 16], [39, 21]], 1.8, teal),
    -11,
  ],
  [
    'odour-spray',
    'Geruchsspray|Odour remover spray|Geruchspray|Geruchsentferner Spray|Spray gegen Gerüche|Geruchsneutralisierer Spray|Anti-Geruchs-Spray|odour spray|odor spray|odour neutraliser spray|odor eliminator spray|odor remover spray|deodorising spray',
    box(9, 17, 24, 25, 5, lavender) + box(13, 11, 16, 8, 2, violet) + box(16, 6, 12, 7, 2, grey) +
    line('M34 10l6-3m-6 7 6 2', blue, 3) +
    line('M14 28q4-6 8 0t7 0m-15 6q4-6 8 0t7 0', plum, 2.8),
    -7,
  ],
  [
    'pet-cleaner',
    'Reinigungsspray für Tierhaushalte|Pet cleaning spray|Tierfreundliches Reinigungsspray|Tier-Reinigungsspray|Enzymreiniger für Hunde|Enzymreiniger für Katzen|pet friendly cleaning spray|pet safe cleaning spray|pet stain spray|pet safe cleaner|pet enzyme cleaner',
    path('M21 13h12v5q9 5 9 14 0 11-16 11T10 32q0-9 11-14Z', mint) +
    path('M10 8l12-3h14l2 6-7 1v4H20v-4H10Z', teal) +
    line('M17 12q-1 5-6 7', ink, 3.2) + box(8, 7, 6, 6, 1, straw, 2) +
    pawPrint(26, 31, paper, .52),
    8,
  ],
  [
    'pet-wipes',
    'Reinigungstücher für Tierhaushalte|Pet cleaning wipes|Tier-Reinigungstücher|Tierfreundliche Reinigungstücher|pet safe cleaning wipes|pet friendly cleaning wipes|pet safe surface wipes',
    path('M5 18h38v20l-7-2H12l-7 2Z', blue) + box(9, 20, 30, 15, 3, sky, 2) +
    path('M13 21q6-5 3-13 9 4 18 0-4 9 1 13Z', paper) + pawPrint(24, 28, teal, .29),
    -8,
  ],
  [
    'upholstery-brush',
    'Polsterbürste|Upholstery brush|Polster Bürste|Polsterbürsten|Sofabürste|Bürste für Polster|sofa brush|upholstery cleaning brush|couch brush',
    at(
      24,
      26,
      1,
      path('M7 23h34v12Q24 40 7 35Z', straw) + teeth(13, 26, 5, 5, 9) +
        path('M6 17q18-8 36 0v9q-18-3-36 0Z', teal) +
        flex('M13 15Q14 5 23 5t12 10', mint, 6.6),
      -15,
    ),
  ],
  [
    'clothes-brush',
    'Kleiderbürste|Clothes brush|Fusselbürste|Textilbürste|Kleiderbürsten|Kleider Bürste|lint brush|garment brush|velvet lint brush',
    at(
      22,
      25,
      1,
      box(20, 22, 8, 21, 3, wood) + box(13, 5, 22, 26, 7, tan) + box(17, 9, 14, 18, 4, berry, 2) +
        line('M21 18l6-5m-6 10 6-5', pink, 2.3) + dot(24, 38, 1.7),
      38,
    ),
  ],
  [
    'dog-clicker',
    'Hunde-Clicker|Dog clicker|Hunde-Klicker|Hundeclicker|Klicker für Hunde|Clicker für Hunde|Trainingsclicker|Trainingsklicker|dog training clicker|pet clicker|training clicker',
    at(
      23,
      24,
      1,
      strap('M23 30q20-6 18 5-2 12-18 2', blue) +
        box(8, 6, 23, 33, 10, coral) + dot(19, 18, 8, straw, 2.5) + dot(19, 32, 2),
      -16,
    ),
  ],
  [
    'dog-whistle',
    'Hundepfeife|Dog whistle|Hunde Pfeife|Pfeife für Hunde|Hundepfeifen|Rückrufpfeife|dog training whistle|recall whistle',
    oval(13, 31, 6, 8, grey) + oval(13, 31, 2, 4, paper, 1.5) +
    path('M14 13h28v10l-8 4H14q-8-6 0-14Z', gold) +
    box(12, 10, 12, 21, 3, orange) + box(27, 13, 7, 6, 1, slate, 2) +
    line('M16 14v12m4-12v12', cream, 1.8),
    -26,
  ],
  // Dog dental care can mean chews, a brush or paste. Keep the alternatives distinct.
  [
    'dental-chews',
    'Zahnpflegesticks für Hunde|Dog dental chews|Hundezahnsticks|Zahnpflegesnacks für Hunde|Zahnkausticks|Zahnpflege Sticks Hund|Zahnpflegesticks Hund|Hundezahnpflegesticks|Zahnpflegeknochen|dental sticks for dogs|dog dental sticks|dental dog treats|dog dental treats',
    at(
      24,
      26,
      1,
      path('M13 12 23 6l12 6v24l-7 6H14Z', wood) +
        line('M21 12v26m7-27v27', brown, 2.6) +
        path('M14 5h7l4 4 5-4 6 6-5 4 4 5h-8l-3-3-4 3h-7l4-6-4-4Z', tan),
      36,
    ),
  ],
  [
    'dog-toothbrush',
    'Hundezahnbürste|Dog toothbrush|Zahnbürste für Hunde|Hunde Zahnbürste|Tierzahnbürste|pet toothbrush|puppy toothbrush|dog toothbrushes',
    at(
      24,
      24,
      0.92,
      path('M14 5h14v28h5v10H20V15h-6Z', mint) +
        box(11, 5, 11, 12, 2, paper, 2) + box(27, 32, 10, 11, 2, paper, 2) +
        line('M11 10h6m-6 4h6m14 22h6m-6 4h6', blue, 2.2) + line('M24 21v6', teal, 2.5),
      28,
    ),
  ],
  [
    'dog-toothpaste',
    'Hundezahnpasta|Dog toothpaste|Zahnpasta für Hunde|Hundezahncreme|Tierzahnpasta|Hunde Zahnpasta|pet toothpaste|puppy toothpaste|toothpaste for dogs',
    at(21.5, 25, .92, tube(sky, teal, paw(wood)), 12),
  ],
];
