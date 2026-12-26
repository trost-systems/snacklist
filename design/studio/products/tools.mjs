import {
  at,
  blue,
  box,
  brown,
  coral,
  cream,
  dot,
  dots,
  gold,
  grey,
  group,
  ink,
  leaf,
  line,
  orange,
  paper,
  path,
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

import { glove } from './laundry.mjs';
import { aerosol } from './cleaning.mjs';
import { flex } from './electrical.mjs';
import { sealant } from './plumbing.mjs';
import { drop, shine } from './vessels.mjs';
const hammer = (grip, head) =>
  box(20, 8, 9, 35, 3, grip) +
  path('M7 6h24q9 0 11 14l-11-5-3 3H17l-2-2-2 2H7Z', head) + line('M16 8v7') + dot(24, 12, 2.1, slate);
const driver = (shade) =>
  path('M21 13 19 5h10l-2 8v14h-6Z', steel) + box(16, 23, 16, 20, 6, shade) +
  line('M24 28v10', cream, 2.9);
const drill = (shade) =>
  path('M14 18h10l4 20H15Z', slate) + box(7, 8, 23, 16, 4, shade) + box(28, 10, 9, 12, 1, steel) +
  line('M37 16h6', ink, 3.8) + line('M13 13v5m5-5v5', slate, 2.7) + box(22, 23, 7, 5, 1, red);
const drillBit = (shade) =>
  path('M19 11 24 4l5 8v30H19Z', shade) + line('M19 13l10 5m-10 2 10 5m-10 2 10 5', slate, 2.7);
const spanner = (shade) =>
  path('M17 5v11h14V5q13 6 6 15l-8 7v12q-5 8-10 0V27l-8-7q-6-10 6-15Z', shade) +
  dot(24, 37, 2.25, slate);
const disc = dot(24, 24, 17, steel, 2.5) + dot(24, 24, 5, paper, 2.4);
const clamp = (shade) =>
  path('M37 7H10v34h27v-8H20V15h17Z', shade) +
  line('M31 22v20m-6-20h12m-12 20h12', slate, 3.4);
const caseTool = (body, top) =>
  box(15, 6, 18, 14, 3, steel) + box(6, 13, 36, 28, 4, body) +
  box(6, 13, 36, 12, 3, top) + box(19, 21, 10, 9, 2, grey);
const saw = path('M5 11h29v11l-5 5-5-5-5 6-5-4-4 6-5-2Z', steel) +
  path('M32 10h10v22l-5 4-9-5Z', wood) + line('M37 17l-2 11', cream, 2.8);
const rod = (grip, tip) => box(19, 21, 10, 22, 4, grip) + path('M18 5h12l-2 20h-8Z', tip);
const pliers = (shade) =>
  path('M11 40 22 17l-3-7 2-6 7 11 9 25-6 2-7-16-7 16Z', shade) +
  path('M17 20 12 11l1-7 10 10 11-9q3 10-4 16Z', steel) + dot(24, 20, 4, grey, 2.4);
const wireBristles = Array.from({ length: 6 }, (_, i) => 'M' + (7 + i * 3) + ' 22v12').join('');
const rule = (shade) => box(5, 19, 38, 10, 1, shade) + line('M10 19v4m6-4v7m6-7v4m6-4v7m6-7v4');
const oilSpray = (hue, mark) => aerosol(hue, red, mark) + line('M16 9H5', red, 2.8);
const circle = (shade) =>
  box(13, 5, 22, 19, 4, steel) + dot(24, 15, 5, slate, 2.1) + box(19, 22, 10, 21, 3, shade);
export const tools = [
  [
    'hammer',
    'hammer|hammer|hämmer|hammers|claw hammer',
    at(23, 25, .92, hammer(wood, steel), 23),
  ],
  [
    'screwdriver',
    'schraubendreher|screwdriver|schraubenzieher|kreuzschlitzschraubendreher|kreuzschlitzschraubenzieher|screwdrivers|phillips screwdriver',
    driver(red),
    39,
  ],
  [
    'cordless-drill',
    'akkuschrauber|cordless drill|akku schrauber|akkubohrer|akkubohrschrauber|akku bohrschrauber|electric screwdriver|cordless screwdriver',
    drill(leaf) + box(10, 33, 23, 9, 2, steel),
    -7,
  ],
  [
    'drill',
    'bohrmaschine|drill|schlagbohrmaschine|bohrhammer|power drill|electric drill|hammer drill',
    line('M21 36q2 8 19 4', slate, 3.2) + drill(orange),
    -8,
  ],
  [
    'bits',
    'bohrer|drill bits|holzbohrer|steinbohrer|bohrer set|bohrerset|metallbohrer|drill bit|drill bit set',
    at(16, 21, .85, drillBit(steel), -10) + at(31, 26, .85, drillBit(wood), 17),
  ],
  [
    'work-gloves',
    'arbeitshandschuhe|work gloves|arbeitshandschuh|schutzhandschuhe|montagehandschuhe|protective gloves|work glove',
    at(23, 24, .92, glove(tan, slate) + line('M17 25h18', brown, 3.2), -12),
  ],
  [
    'safety-glasses',
    'schutzbrille|safety glasses|schutzbrillen|arbeitsbrille|schutzbrille klar|safety goggles|protective glasses',
    path('M6 22 15 9h20l7 10-12-6H16Z', gold) +
    path('M5 18h38v9q-8 15-19 2Q10 43 5 27Z', sky) + path('M6 17h36v5H6Z', gold) +
    line('M12 30l5-5m13 5 5-5', snow, 2.9),
    -8,
  ],
  [
    'dust-mask',
    'staubmaske|dust mask|feinstaubmaske|staubschutzmaske|mundschutz baustelle|dust masks|particulate respirator',
    line('M12 17q-13-3-5 13l6 3m22-16q13-3 6 13l-6 3') +
    path('M9 17 24 7l15 10v17l-15 6-15-6Z', grey) + dot(24, 26, 8, gold, 2.6) +
    line('M20 24h8m-8 5h8', brown, 2),
    11,
  ],
  [
    'hearing-protection',
    'gehörschutz|ear defenders|kapselgehörschutz|gehörschützer|hearing protection|ear muffs|ear protectors',
    flex('M9 31V18Q9 7 24 7t15 12v13', steel, 7) +
    box(6, 22, 13, 19, 5, gold) + box(29, 22, 13, 19, 5, gold) + line('M16 26v11m16-11v11', slate, 3),
    -10,
  ],
  [
    'knife-tools',
    'cuttermesser|utility knife|teppichmesser|cutter|cuttermesser klingen|kistenschneider|box cutter|craft knife|stanley knife',
    path('M17 29V11l13-7v25Z', steel) + line('M18 17l10-6') +
    box(15, 20, 18, 23, 4, gold) + box(21, 19, 6, 14, 2, slate),
    37,
  ],
  ['pliers', 'zange|pliers|zangen|kombizange|kneifzange|combination pliers', pliers(red), -12],
  [
    'wrench',
    'schraubenschlüssel|wrench|schraubenschlüssel set|maulschlüssel|spanner|wrenches|spanners|wrench set',
    spanner(steel),
    25,
  ],
  [
    'open-end',
    'gabelschlüssel|open end wrench|doppelmaulschlüssel|open ended spanner|open end spanner',
    box(21, 14, 6, 23, 1, grey) + at(24, 15, .57, spanner(steel)) + at(24, 33, .57, spanner(steel), 180),
    30,
  ],
  [
    'hex-key',
    'inbusschlüssel|allen key|imbusschlüssel|innensechskantschlüssel|inbus|inbus schlüssel|inbusschlüsselsatz|allen keys|hex key|hex keys|allen wrench',
    path('M12 6h9v26h16v9H12Z', steel) + line('M17 10v26h16', grey, 2.6),
    -16,
  ],
  [
    'ratchet',
    'ratsche|ratchet|knarre|steckschlüsselratsche|socket wrench|ratchet wrench',
    box(20, 16, 8, 27, 3, steel) + box(18, 27, 12, 16, 4, coral) + dot(24, 15, 11, grey, 2.5) +
    box(20, 11, 8, 8, 2, slate),
    24,
  ],
  [
    'socket-tool',
    'steckschlüssel|socket driver|steckschlüsselset|steckschlüsselsatz|stecknuss|socket set|socket spanner|nut driver',
    circle(blue) + line('M16 8h16', snow, 2.7),
    19,
  ],
  [
    'saw',
    'säge|saw|sägen|handsäge|handsägen|fuchsschwanz|fuchsschwanzsäge|holz säge|handsaw|hand saw|hand saws|foxtail saw|panel saw|saws',
    at(24, 24, .97, saw, 18),
  ],
  [
    'saw-blade',
    'sägeblatt|saw blade|sägeblätter|kreissägeblatt|saw blades|circular saw blade',
    disc +
    Array.from({ length: 10 }, (_, i) => turn(i * 36, path('M19 9 26 4l3 5Z', steel, 2.2))).join(''),
    7,
  ],
  ['clamp', 'zwinge|clamp|zwingen|schraubzwinge|schraubzwingen|clamps|c clamp|g clamp', clamp(red), 13],
  [
    'vice',
    'schraubstock|vice|tischschraubstock|vise|bench vise|bench vice',
    path('M7 10h11v9h12v-9h10v18l-11 5v7H18v-7L7 28Z', blue) +
    line('M14 25h26m0-7v14', slate, 3.6) + box(13, 36, 22, 6, 2, steel),
    -8,
  ],
  [
    'tape-measure',
    'maßband|tape measure|bandmaß|rollmaßband|messband|maßbänder|measuring tape',
    box(6, 8, 30, 30, 10, gold) + dot(21, 23, 9, slate, 2.6) + dot(21, 23, 4, grey, 2) +
    path('M22 33h20v7H22Z', straw) + line('M27 33v4m6-4v4m6-4v4'),
    -12,
  ],
  [
    'folding-rule',
    'zollstock|folding rule|meterstab|gliedermaßstab|gliedermaßstäbe|folding ruler|ruler|lineal',
    group('translate(0 11)', rule(cream)) + at(23, 20, .98, rule(gold), -35) + dot(9, 30, 2, slate),
    -4,
  ],
  [
    'level',
    'wasserwaage|spirit level|wasserwaagen|level tool|bubble level',
    box(4, 15, 40, 18, 2, gold) + box(11, 19, 26, 10, 5, leaf) + dot(24, 24, 3.5, cream, 1.8) +
    line('M16 20v8m16-8v8'),
    -17,
  ],
  [
    'ladder',
    'leiter|ladder|stehleiter|tritt|trittleiter|haushaltsleiter|step ladder|ladders|stepladder',
    line('M13 7h22m-22 10h22M13 27h22m-22 10h22', slate, 3.8) +
    box(10, 4, 6, 39, 2, wood) + box(32, 4, 6, 39, 2, wood),
    9,
  ],
  [
    'chisel',
    'meißel|chisel|meissel|stechbeitel|stemmeisen|chisels',
    rod(wood, steel) + line('M19 10h10', snow, 2.8),
    32,
  ],
  [
    'plane',
    'hobel|plane tool|holzhobel|handhobel|hand plane|wood plane',
    box(6, 25, 36, 11, 2, wood) + path('M11 25q-8-15 5-15l6 15Zm14 0 6-17 8 5-4 12Z', tan) +
    line('M6 34h36', slate, 3.6),
    -13,
  ],
  [
    'trowel',
    'maurerkelle|brick trowel|kelle mauer|kelle putz|maurer kelle|maurerkellen|masonry trowel|bricklaying trowel|trowel',
    path('M6 23 38 14l5 22Z', steel) + line('M17 12h10v14', ink, 3.1) + box(6, 7, 17, 10, 4, wood),
    -13,
  ],
  [
    'file',
    'feile|metal file|metallfeile|holzfeile|werkstattfeile|werkstattfeilen|metallfeilen|holzfeilen|file tool|hand file|metal files|hand files|workshop file|workshop files',
    rod(blue, steel) + line('M19 11l9-4m-9 10 9-4m-9 10 9-4'),
    30,
  ],
  [
    'sandpaper',
    'schleifpapier|sandpaper|sandpapier|schmirgelpapier|schleifblätter|schleifpapier 120|sanding paper|sanding sheets',
    box(7, 9, 31, 31, 1, cream) + path('M11 6h30v30H11Z', rust) +
    dots([[17, 13], [25, 19], [32, 11], [35, 26], [18, 29], [27, 30], [17, 22]], 1.8, tan),
    9,
  ],
  [
    'wire-brush',
    'drahtbürste|wire brush|drahtbürsten|stahlbürste|wire brushes',
    line('M7 23h14v11H7Z', steel, 2) + line(wireBristles, slate, 2.1) +
    path('M5 13h20q6 4 17 0v8H5Z', wood) + dot(36, 18, 1.8),
    -17,
  ],
  [
    'sander',
    'schleifmaschine|sander|schwingschleifer|exzenterschleifer|orbital sander|electric sander',
    path('M8 32v-8l7-5-3-6q14-13 25 0l-4 6 7 5v8Z', gold) +
    box(5, 29, 38, 10, 2, slate) + line('M17 19h14m-12-7h10'),
    -10,
  ],
  [
    'angle-grinder',
    'winkelschleifer|angle grinder|trennschleifer|flex winkelschleifer|disc grinder',
    box(8, 16, 29, 13, 4, teal) + box(6, 15, 12, 15, 3, slate) + line('M26 16V6', slate, 5) +
    at(32, 30, .66, disc),
    -15,
  ],
  [
    'glue-gun',
    'heißklebepistole|glue gun|heisskleber pistole|klebepistole|hot glue gun',
    path('M8 13h27v14H23l4 15H15Z', coral) + path('M35 16l8 5-8 3Z', steel) +
    line('M9 18H5m13 9h7m0 4h4M16 18h11'),
    -10,
  ],
  [
    'caulking-gun',
    'kartuschenpistole|caulking gun|silikonpistole|kartuschenpresse|caulk gun|silicone gun',
    path('M9 17h15l-5 24H9Z', blue) + line('M19 20l5 13M6 14h18', slate, 3.5) +
    at(27, 16, .79, sealant(cream, red, drop(blue)), 90),
    -8,
  ],
  [
    'soldering-iron',
    'lötkolben|soldering iron|lötstation|soldering tool',
    path('M21 9 24 4l3 5v20h-6Z', steel) + box(17, 21, 14, 22, 5, blue) + box(15, 19, 18, 8, 1, slate),
    40,
  ],
  [
    'solder',
    'lötzinn|solder|lötdraht|lötzinn rolle|solder wire',
    box(10, 12, 28, 23, 2, steel) + box(6, 7, 36, 8, 3, red) + box(6, 33, 36, 8, 3, red) +
    line('M11 21h26m-26 6h30v12', slate, 2.6),
    -12,
  ],
  [
    'penetrating-oil',
    'kriechöl|penetrating oil|wd 40|wd40|multifunktionsöl|lubricant spray',
    oilSpray(blue, drop(straw)),
    10,
  ],
  [
    'rust-remover',
    'rostlöser|rust remover|rostentferner|rostlöserspray|rust spray',
    oilSpray(orange, shine(straw)),
    -10,
  ],
  [
    'toolbox',
    'werkzeugkasten|toolbox|werkzeugkästen|werkzeugkiste|werkzeugbox|tool box|toolboxes',
    caseTool(red, rust),
    -9,
  ],
  [
    'tool-case',
    'werkzeugkoffer|tool case|werkzeugtasche|werkzeugkoffer klein|tool bag|tools case',
    caseTool(slate, steel) + line('M13 21v10m22-10v10', gold, 3.4),
    9,
  ],
  [
    'tools',
    'werkzeug|tools|werkzeuge|werkzeugset|tool|tool kit|tool set',
    at(25, 24, .88, hammer(wood, grey), -39) + at(22, 23, .94, spanner(steel), 38),
  ],
];
