import {
  at,
  blue,
  box,
  cream,
  dot,
  gold,
  grey,
  ink,
  leaf,
  line,
  orange,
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
import { flex } from './electrical.mjs';

// Keep the grips similar. The silhouette of each head carries the difference.
const woodenShaft = box(20, 9, 8, 34, 3, wood) + line('M23 27v10', tan, 2.4);
const peen = woodenShaft + path('M7 7h21l13 6v3l-13 4H7Z', steel) +
  line('M14 8v11') + line('M18 11h8', snow, 2.6);
const roofer = box(21, 12, 6, 25, 2, steel) + box(18, 23, 12, 20, 4, orange) +
  path('M7 8h7l3 2 4-4h7q11 0 14 17l-10-9 1 5-7-3-7 2-4-3-2 2H7Z', grey) +
  line('M13 8v8M21 27h6');
const rubber = box(20, 9, 8, 34, 3, gold) + box(7, 7, 34, 16, 3, slate) +
  box(6, 6, 8, 18, 2, steel) + box(34, 6, 8, 18, 2, steel) +
  line('M19 11h10', grey, 2.7);
const joiner = woodenShaft + path('M6 9Q24 4 42 9l-4 15H10Z', tan) +
  box(19, 4, 10, 4, 1, wood) + line('M14 13l1 6m5-7 1 4M34 12l-2 7', wood, 2.7);

// A rack of short driver inserts stays distinct from a pair of fluted drill bits.
const inserts = path('M8 8h7l-1 6v14H9V14ZM21 11V8h2V5h3v3h2v20h-7ZM34 9h6v19h-6Z', steel) +
  line('M9 17h5m7-3h7m6 3h6') + box(5, 23, 38, 17, 3, slate) +
  box(5, 26, 38, 10, 2, gold) + line('M12 30v5m12-5v5m12-5v5');
const driver = (shade) =>
  path('M21 5h6l-1 7v15h-4V12Z', grey) + box(18, 23, 12, 19, 4, shade) +
  line('M24 28v8', cream, 2.4);
const drivers = at(12, 24, .82, driver(red), -19) + at(36, 24, .82, driver(blue), 19) +
  at(24, 23, 1, driver(gold));
const file = (tip, shade) =>
  path(tip, steel) + line('M21 17l6-3m-6 10 6-3') +
  box(20, 27, 8, 15, 3, shade);
const files = at(12, 24, .9, file('M21 5h6v26h-6Z', teal), -15) +
  at(36, 24, .9, file('M21 10l3-6 3 6v20h-6Z', blue), 15) +
  file('M20 30l2-26h4l2 26Z', orange);

const ring = dot(24, 24, 9, steel, 2.6) +
  path('M19 24l2-4h6l2 4-2 4h-6Z', paper, 2.1);
const spanner = box(20, 10, 8, 27, 2, grey) + at(24, 11, .88, ring) + at(24, 38, .78, ring) +
  line('M24 22v6', steel, 2.4);
const tester = flex('M12 31v3q0 8 10 8h4q9 0 9-9v-3', grey, 5.8) +
  path('M10 19V5h4v14Zm22 0V6h4v13Z', snow) + box(8, 16, 8, 18, 3, steel) +
  box(25, 15, 17, 20, 4, red) + path('M33 17h5l-4 6h5l-9 10 2-8h-4Z', straw, 0);
const channelPliers = path('M6 6h21l5 8-7 10-10 15-6-4 15-20-3-3H9Z', steel) +
  path('M8 16h13l6 3 14 19-6 4-13-19H11Z', grey) +
  path('M15 25l6 4-10 14-6-4Zm13 6 6-4 9 11-7 5Z', teal) +
  line('M21 25l9-12', slate, 4.7) + dot(25, 19, 3.3, straw, 2.2);
const cutters = path('M20 20h8l10 20-7 3-7-14-7 14-7-3Z', red) +
  path('M24 25C8 21 9 7 19 5l-2 9 7 4 7-5-3-9c13 3 13 18-4 21Z', steel) +
  dot(24, 11, 4.8, orange, 2) + dot(24, 21, 3.6, grey, 2.1);

const hacksaw = path('M5 26V15q0-6 7-6h23q5 0 5 7v10h-7V16H12v10Z', orange) +
  path('M6 24h29v5l-5 2-2-2-4 2-2-2-4 2-2-2-4 2-2-2H6Z', grey) +
  path('M31 19h8l4 14-6 5-8-4 4-7Z', teal);
const circular = path('M12 19 17 5h18l5 15h-7l-3-9h-9l-3 9Z', teal) +
  path('M9 24h30l-1 9-4-1 1 7-7-1-2 5-6-4-6 2 1-6-5-1Z', steel) +
  path('M6 28q2-15 18-15 16 0 18 15Z', orange) +
  line('M12 23q3-5 9-5', cream, 2.6) + box(5, 26, 38, 5, 1, slate) +
  dot(24, 28, 5, grey, 2.3);
const jigsaw = path('M8 20V11q0-6 7-6h16q7 0 7 6v8h-7v-8H15v9Z', red) +
  path('M11 21h6v22h-6Z', grey) + path('M7 16h30q5 0 4 11H21l-2 3H7Z', orange) +
  line('M29 20v3m5-3v3') +
  path('M26 27h7v8h-7Z', steel) + box(5, 34, 38, 4, 1, steel);
const reciprocating = path('M4 13h20v9l-5 4-3-3-4 3-2-3-4 3Z', grey) +
  path('M23 11h16l4 5-2 20h-8l1-12H22Z', red) +
  box(18, 10, 9, 16, 2, steel) + line('M15 10v19M31 17h6', ink, 2.8);
const belt = path('M13 21V7h16l9 9-4 6-7-9h-8v8Z', teal) +
  path('M8 31V17h7q17-3 23 7v8Z', leaf) + line('M19 21h7') +
  path('M11 27h24c12 0 12 14 0 14H11c-8 0-8-14 0-14Z', slate) +
  dot(12, 34, 4, grey, 1.9) + dot(35, 34, 5, steel, 1.9);

const handDrill = box(19, 4, 10, 14, 4, wood) + path('M20 15h8v18l-4 11-4-11Z', grey) +
  flex('M23 15H9', grey, 6) + box(5, 11, 11, 8, 3, tan) +
  dot(24, 23, 10, red, 2.4) + line('M24 16v14M17 23h14', cream, 2.4) +
  flex('M24 23l12 5', steel, 6) + dot(38, 28, 4, wood, 2.3);
const stapler = path('M8 24 6 13l31-8 2 6-24 7 2 6Z', steel) +
  path('M6 17h12v7h20l4 7v5H16v5H6Z', red) +
  box(12, 32, 29, 6, 1, grey) + line('M11 22v5', cream, 2.9);
const pry = path('M14 42V14Q14 5 24 5q10 0 10 9v5h-7v-5q0-3-3-3t-3 4v22l2 6H12Z', red) +
  path('M14 34h7l2 9h-4l-2-4-1 4h-4Zm13-20h7v8l-4-3-3 3Z', grey);
const torch = box(8, 19, 21, 24, 5, blue) + box(12, 13, 12, 9, 2, steel) +
  flex('M22 16 33 11', gold, 8.5) + dot(11, 17, 4, red, 2) +
  path('M30 10Q32 4 43 4l-3 5q6 4-7 6Z', orange, 2) + dot(35, 10, 2, straw) +
  line('M14 26v10', snow, 2.8);
const gutter = path('M5 19 24 5q0 15 19 11v9q0 4-20 17Q5 43 5 19Z', steel) +
  path('M5 19 24 5q0 14 19 11L24 30Q8 38 5 19Z', sky) +
  path('M5 19q8 20 19 11v7Q13 49 5 27Z', grey) +
  line('M29 32l10-8', snow, 2.6);
const gutterHook = box(7, 5, 10, 34, 2, steel) +
  dot(12, 11, 2) + dot(12, 19, 2) +
  path('M11 25h6q1 11 11 10 8-1 8-15h7q0 22-16 22-15 0-16-17Z', grey) +
  box(33, 15, 10, 7, 2, gold);

export const workshop = [
  [
    'screwdriver-set',
    'Schraubendreherset|Screwdriver set|schraubenzieher set|schraubenzieherset|schraubendreher set|schraubendrehersatz|schraubendreher satz|schraubenziehersatz|screwdriver sets|set of screwdrivers|screwdriver kit',
    drivers,
  ],
  [
    'driver-bits',
    'Bit-Set|Driver bit set|bitset|bitsatz|bit satz|schrauberbits|schrauber bits|schrauberbitset|schrauberbit set|schraubbit set|schraubendreherbits|schraubendreher bits|bits für akkuschrauber|bit sets|driver bits|screwdriver bits|screwdriver bit set|screwdriver bit kit',
    inserts,
    -8,
  ],
  [
    'needle-files',
    'Schlüsselfeilen|Needle files|schlüsselfeile|nadelfeile|nadelfeilen|nadelfeilensatz|schlüsselfeilensatz|needle file|needle file set|key files|key file|key file set',
    files,
  ],
  [
    'engineer-hammer',
    "Schlosserhammer|Engineer's hammer|schlosserhämmer|schlosser hammer|engineer’s hammer|engineers hammer|locksmith's hammer|locksmith’s hammer|locksmiths hammer|cross peen hammer|cross pein hammer",
    at(23, 25, .95, peen, 22),
  ],
  [
    'roofing-hammer',
    'Latthammer|Roofing hammer|latthämmer|zimmermannshammer|zimmermannshämmer|zimmererhammer|zimmermanns hammer|dachdeckerhammer|roofing hammers',
    at(24, 24, .94, roofer, -14),
  ],
  [
    'wooden-mallet',
    'Holzhammer|Wooden mallet|holzhämmer|holzklüpfel|klopfholz|holzschlägel|wooden mallets|wood mallet|joiners mallet|woodworking mallet',
    at(22, 25, .95, joiner, 12),
  ],
  [
    'rubber-mallet',
    'Gummihammer|Rubber mallet|gummihämmer|gummi hammer|gummischlägel|rubber mallets|rubber hammer|rubber hammers',
    at(25, 25, .96, rubber, -15),
  ],
  [
    'ring-spanner',
    'Ringschlüssel|Ring spanner|doppelringschlüssel|ringschlüsselsatz|ringschlüssel set|ring spanners|ring wrench|ring wrenches|box end wrench|box end spanner|double ring spanner',
    spanner,
    39,
  ],
  [
    'voltage-tester',
    'Spannungsprüfer|Voltage tester|spannungsprüfgerät|zweipoliger spannungsprüfer|spannungsprüfer zweipolig|zweipoliger spannungstester|spannungstester|voltage testers|two pole voltage tester|two pole tester',
    at(23, 24, .97, tester, 7),
  ],
  [
    'water-pump-pliers',
    'Wasserpumpenzange|Water pump pliers|wasserpumpenzangen|wasserpumpen zange|pumpenzange|waterpump pliers|tongue and groove pliers|groove joint pliers',
    channelPliers,
  ],
  [
    'cable-cutters',
    'Kabelschere|Cable cutters|kabelscheren|kabelschneider|kabelschneidezange|cable cutter|cable shears|cable cutting pliers',
    cutters,
    11,
  ],
  [
    'hacksaw',
    'Metallsäge|Hacksaw|metallsägen|metallbügelsäge|metallbügelsägen|eisensäge|metall säge|hack saw|hack saws|hacksaws|metal hacksaw',
    at(24, 26, .96, hacksaw, -14),
  ],
  [
    'circular-saw',
    'Kreissäge|Circular saw|kreissägen|handkreissäge|handkreissägen|akku handkreissäge|akkuhandkreissäge|akkukreissäge|circular saws|handheld circular saw|cordless circular saw',
    circular,
    -7,
  ],
  [
    'jigsaw',
    'Stichsäge|Jigsaw|stichsägen|akku stichsäge|akkustichsäge|pendelhubstichsäge|jig saw|jigsaws|electric jigsaw|cordless jigsaw|power jigsaw',
    jigsaw,
    7,
  ],
  [
    'reciprocating-saw',
    'Säbelsäge|Reciprocating saw|säbelsägen|akku säbelsäge|akkusäbelsäge|reciprocating saws|recip saw|cordless reciprocating saw',
    at(25, 27, .95, reciprocating, -22),
  ],
  [
    'belt-sander',
    'Bandschleifer|Belt sander|bandschleifmaschine|handbandschleifer|elektrischer bandschleifer|belt sanders|electric belt sander|portable belt sander',
    at(23, 23, .96, belt, -9),
  ],
  [
    'hand-drill',
    'Handbohrmaschine|Hand drill|kurbelbohrmaschine|handbohrer mit kurbel|kurbelbohrer|hand drill with crank|manual hand drill|hand crank drill|eggbeater drill|hand drills',
    handDrill,
    17,
  ],
  [
    'staple-gun',
    'Handtacker|Staple gun|polstertacker|handhefter für holz|hand tacker|mechanischer tacker|klammertacker|staple guns|manual staple gun|heavy duty staple gun',
    at(24, 25, 1, stapler, -9),
  ],
  [
    'crowbar',
    'Brecheisen|Crowbar|brechstange|nageleisen|kuhfuß|kuhfuß brecheisen|crowbars|pry bar|wrecking bar|nail puller bar',
    at(26, 25, 1, pry, 34),
  ],
  [
    'blowtorch',
    'Lötlampe|Blowtorch|lötlampen|gaslötlampe|lötbrenner|handlötbrenner|blow torch|blowtorches|soldering torch|soldering lamp|gas blowtorch',
    torch,
  ],
  [
    'gutter',
    'Dachrinne|Guttering|dachrinnen|regenrinne|regenrinnen|dachrinne halbrund|rinnenelement|rain gutter|rain gutters|roof gutter|guttering section',
    gutter,
    5,
  ],
  [
    'gutter-bracket',
    'Rinnenhalter|Gutter bracket|dachrinnenhalter|dachrinnenhalterung|rinneneisen|rinnenhaken|regenrinnenhalter|gutter brackets|gutter hanger|gutter hangers',
    at(25, 24, .96, gutterHook, -15),
  ],
];
