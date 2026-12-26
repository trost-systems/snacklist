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
  lime,
  line,
  mint,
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
import { flex } from './electrical.mjs';
import { drop, grain } from './vessels.mjs';

const twine = flex('M7 39q6-9 13-1t13-2l9-10', leaf, 6.6) +
  oval(22, 20, 17, 15, leaf) +
  line('M8 13q10 10 29 13M6 20q10 9 23 13M12 9q13 10 27 10') +
  path('M10 31Q25 16 26 6q4 0 7 3-4 14-17 24Z', lime, 2);
const stake = (shade) => path('M12 6h24v18h-9v13l-3 6-3-6V24h-9Z', shade);
const labels = at(18.5, 23, .83, stake(straw), -22) +
  at(30, 26, .88, stake(paper) + at(24, 15, .39, grain(leaf)), 13);
const tray = path('M5 25h38l-4 15H9Z', teal) + line('M17 29v10m13-10v10') +
  path('M10 13h28l6 15H4Z', mint) +
  [14, 24, 34].map((x) => oval(x, 23, 4, 2.8, brown, 1.9)).join('') +
  at(15, 13, .43, grain(leaf), -8) + at(33, 13, .4, grain(lime), 8);
const cane = box(20, 5, 8, 38, 2, tan) + line('M20 13h8m-8 22h8', brown, 2.5);
const canes = at(13, 25, .91, cane, -13) + at(35, 25, .91, cane, 13) + cane +
  box(9, 22, 30, 7, 2, leaf) + line('M19 22l3 7m3-7 3 7');

// Four tines and a D grip distinguish the digging fork from the short hand fork.
const handGrip = (hue) => box(18, 4, 12, 17, 5, hue) + dot(24, 10, 1.9) + box(21, 19, 6, 9, 1, steel);
const trowel = handGrip(teal) +
  path('M24 22q6-3 12 1-1 13-12 21-11-8-12-21 6-4 12-1Z', steel) +
  line('M24 26v10', snow, 2.8);
const fork = path('M8 24h32v14l-2 4-3-4V29h-4v9l-3 4-2-4V29h-4v9l-2 4-3-4V29h-4v9l-3 4-2-4Z', grey, 2.1);
const longFork = box(21, 10, 6, 15, 1, wood) +
  path('M15 5h18l-3 10H18Z', teal) + line('M21 10h6', cream, 2.8) + fork;
const shortFork = handGrip(orange) +
  path('M10 24h28v12l-3 5-3-5v-6h-5v10l-3 4-3-4V30h-5v6l-3 5-3-5Z', grey, 2.3);
const cultivator = handGrip(leaf) +
  flex('M9 35Q5 21 24 24q19-3 15 11', steel, 7) +
  path('M6 33h6l6 6-9-1Zm30 0h6l-3 6-9 1Z', grey) +
  path('M21 24h6v11l5 8-11-3Z', grey);
const hoe = flex('M10 22 39 7', wood, 8.5) + flex('M11 22 19 34', steel, 7.5) +
  path('M18 27l9-5 10 10-23 11Z', steel) + line('M19 38l13-6', snow, 2.6);
const fan = box(21, 4, 6, 16, 2, wood) +
  flex('M23 18 7 36m16-18-8 22m9-22v24m1-24 8 22m-8-22 16 18', gold, 6.1) +
  box(18, 14, 12, 7, 2, teal) +
  path('M10 26q14 5 28 0l3 5q-17 6-34 0Z', leaf, 2.1);

const saw = path('M5 32q5-17 30-20l-1 10-6 4-2-3-6 6-2-3-6 6-1-3Z', grey) +
  path('M30 11h8l5 19-4 11-8-4 3-7-5-12Z', red) + dot(37, 35, 2, cream);
const loppers = flex('M8 41 24 15 40 41', steel, 7.1) +
  flex('M8 41l5-8m27 8-5-8', gold, 8.5) +
  path('M24 17Q12 16 15 4q10 2 9 10 5 0 8-9 5 11-8 12Z', grey) +
  dot(24, 16, 3.8, orange, 2.1);
const snips = path('M21 23 14 5q8 3 10 12Q26 7 34 5l-7 18Z', grey) +
  path('M22 18Q6 24 12 41h7q-2-14 5-17 7 3 5 17h7q6-17-10-23Z', coral) +
  line('M18 32l4-3 4 4 4-3') + dot(24, 21, 3.8, steel, 2.3);
const edgers = flex('M11 7 16 32m13-25L19 32', steel, 7) +
  flex('M11 7l1 9m17-9-3 9', leaf, 8.4) +
  path('M13 31 42 21q-4 10-17 13l17 6Q26 44 13 37Z', grey) +
  dot(17, 34, 4, teal, 2.3);
const scarifier = flex('M17 31 11 8H6', steel, 6) +
  box(21, 14, 16, 12, 3, teal) + box(10, 22, 32, 11, 3, gold) +
  path('M15 33h20l-3 10-4-7-3 7-4-7-3 7Z', grey) +
  dot(12, 35, 6.6, slate, 2.5) + dot(12, 35, 2.7, grey) + line('M27 18h5') +
  dot(38, 35, 5, slate, 2.3) + dot(38, 35, 2.2, grey);
const scraper = path('M4 35h13v8H4Zm23 0h16v8H27Z', steel) +
  at(20, 29, .46, grain(leaf)) +
  path('M34 14 21 32v10h5v-8l13-16Z', grey) +
  path('M28 17 36 5q7-2 7 6L34 23Z', orange);

// Keep both wheels and the handle visible when the cart sits beside a standalone reel.
const cart = flex('M12 37 8 7h15', steel, 6) + flex('M9 7h14', teal, 7.5) +
  dot(28, 23, 14, orange, 2.5) + dot(28, 23, 9.5, green, 2.3) +
  line('M22 23q4-8 11-2 4 6-4 7', lime, 2.7) +
  box(9, 31, 31, 7, 2, steel) +
  dot(13, 38, 5.5, slate, 2.3) + dot(37, 38, 5.5, slate, 2.3) +
  dot(13, 38, 2, grey) + dot(37, 38, 2, grey);
const compostBin = path('M12 10h24l6 32H6Z', green) + box(8, 6, 32, 8, 2, leaf) +
  box(15, 32, 18, 10, 1, brown) + line('M21 36h6', tan, 2.2) +
  at(24, 22, .45, grain(lime)) + line('M12 20h3m-4 5h4m18-5h3m-3 5h4');
const barrel = path('M7 10h27l-2 32H9Z', teal) + box(5, 6, 31, 8, 3, leaf) +
  line('M8 21h25M9 35h22') +
  flex('M29 27h11v5', grey, 7) + line('M34 26v-5m-4 0h8', ink, 2.6) +
  at(40, 40, .23, drop(sky));
const tank = box(16, 4, 15, 7, 2, red) + box(5, 10, 38, 30, 6, snow) +
  path('M7 20q7-5 17 0t17 0v15H7Z', sky, 0) +
  line('M17 11v26m14-26v26M6 22h36M6 30h36', slate, 2.5) +
  box(5, 36, 38, 6, 1, steel) + dot(24, 35, 4, red, 2);
const cistern = box(18, 8, 12, 15, 2, teal) + box(15, 6, 18, 6, 2, leaf) +
  box(5, 17, 38, 23, 9, sky) +
  line('M13 18v21m22-21v21', teal, 3.7) +
  at(24, 28, .42, drop(blue));

export const planting = [
  [
    'garden-twine',
    'Gartenschnur|Garden twine|gartenschnüre|gartengarn|gärtnergarn|gartenkordel|jutegarn|juteschnur|bindegarn garten|gartenbindegarn|garden string|gardening twine|gardening string|jute twine|jute string|plant twine',
    twine,
  ],
  [
    'plant-labels',
    'Pflanzenschilder|Plant labels|pflanzenschild|pflanzschilder|pflanzschild|stecketiketten|stecketikett|pflanzenetiketten|pflanzenetikett|pflanzetiketten|pflanzenstecker zum beschriften|plant label|plant markers|plant marker|plant tag|plant tags|garden labels|seedling labels',
    labels,
  ],
  [
    'seed-tray',
    'Anzuchtschale|Seed tray|anzuchtschalen|aussaatschale|aussaatschalen|anzuchtplatte|anzuchtplatten|multitopfplatte|saatschale|saatschalen|seed trays|seed starting tray|seed starting trays|seedling tray|seedling trays|seed cell tray|seed cell trays',
    tray,
    -7,
  ],
  [
    'bamboo-canes',
    'Bambusstäbe|Bamboo canes|bambusstab|bambusstangen|bambusstange|bambusstäbe für pflanzen|pflanzstäbe aus bambus|bamboo cane|bamboo stakes|bamboo stake|bamboo plant stakes|bamboo pole|bamboo poles|bamboo sticks for plants',
    canes,
    5,
  ],
  [
    'garden-trowel',
    'Pflanzschaufel|Garden trowel|pflanzschaufeln|pflanzkelle|pflanzkellen|blumenschaufel|blumenkelle|handschaufel für den garten|pflanzschippe|gartenkelle|garden trowels|gardening trowel|planting trowel|hand trowel|transplanting trowel',
    trowel,
    34,
  ],
  [
    'garden-fork',
    'Grabegabel|Garden fork|grabgabel|grabegabeln|garten gabel|gartengabel|gartengabeln|spatengabel|spatengabeln|garden forks|gardening fork|digging fork|digging forks|spading fork|garden digging fork',
    at(25, 23, .94, longFork, 15),
  ],
  [
    'hand-fork',
    'Handgabel|Hand fork|handgabeln|handgrabegabel|blumengabel|pflanzgabel|pflanzgabeln|handgabel garten|hand forks|garden hand fork|gardening hand fork|hand weeding fork',
    at(23, 24, .97, shortFork, -24),
  ],
  [
    'hand-cultivator',
    'Grubber|Hand cultivator|handgrubber|gartengrubber|kleingrubber|handkultivator|gartenkralle|handkralle|garden cultivator|hand cultivators|three prong cultivator',
    cultivator,
    11,
  ],
  [
    'garden-hoe',
    'Hacke|Garden hoe|gartenhacke|gartenhacken|beethacke|unkrauthacke|ziehhacke|hacke garten|hoe|hoes|garden hoes|draw hoe|weeding hoe',
    hoe,
  ],
  [
    'leaf-rake',
    'Laubbesen|Leaf rake|laubrechen|laubharke|laubfächer|fächerbesen|fächerrechen|laubkehrbesen|leaf rakes|fan rake|fan rakes|lawn rake|garden leaf rake',
    fan,
    8,
  ],
  [
    'pruning-saw',
    'Astsäge|Pruning saw|astsägen|baumsäge|baumsägen|garten säge|gartensäge|obstbaumsäge|pruning saws|tree pruning saw|branch saw|garden pruning saw',
    saw,
    -8,
  ],
  [
    'loppers',
    'Astschere|Loppers|astscheren|astschneider|zweihand astschere|zweihandgartenschere|teleskop astschere|teleskopastschere|bypass astschere|lopper|branch loppers|pruning loppers|bypass loppers|tree loppers',
    at(23, 24, .92, loppers, -7),
  ],
  [
    'perennial-snips',
    'Staudenschere|Perennial shears|staudenscheren|blütenschere|ernte schere|ernteschere|blumenschere mit spitzer klinge|flower snips|garden snips|pruning snips|flower scissors|harvest snips',
    at(24, 25, .97, snips, 15),
  ],
  [
    'edging-shears',
    'Rasenkantenschere|Edging shears|rasenkantenscheren|rasenkantenschere mit stiel|rasen kantenschere|rasenkanten schere|lawn edging shears|long handled edging shears|grass edging shears|border shears',
    edgers,
    -5,
  ],
  [
    'scarifier',
    'Vertikutierer|Lawn scarifier|rasenvertikutierer|elektrovertikutierer|akku vertikutierer|vertikutiergerät|elektro vertikutierer|scarifier|lawn scarifiers|electric scarifier|lawn dethatcher|dethatcher',
    scarifier,
  ],
  [
    'paving-scraper',
    'Fugenkratzer|Paving scraper|fugenkratzer garten|fugenmesser|unkrautfugenkratzer|pflasterfugenkratzer|unkrautkratzer|patio weeder|patio scraper|paving weeder|weed scraper|paving joint scraper',
    scraper,
  ],
  [
    'hose-cart',
    'Schlauchwagen|Hose cart|gartenschlauchwagen|gartenschlauch wagen|schlauchtrommel mit rädern|schlauchhalter mit rollen|schlauchwagen mit schlauch|hose carts|hose reel cart|hose trolley|garden hose trolley|garden hose cart|wheeled hose reel',
    cart,
  ],
  [
    'compost-bin',
    'Komposter|Compost bin|kompostbehälter|gartenkomposter|schnellkomposter|thermokomposter|kompostsilo|kompostbox|compost bins|composter|garden composter|garden compost bin|compost container',
    compostBin,
    -4,
  ],
  [
    'water-butt',
    'Regentonne|Water butt|regentonnen|regenwassertonne|regenwassertonnen|regenfass|regenfässer|regenwasserfass|regentonne mit hahn|water butts|rain barrel|rain barrels|rainwater barrel|water butt with tap',
    barrel,
  ],
  [
    'water-tank',
    'Wassertank|Water tank|wassertanks|regenwassertank|wassertank für garten|wassertank garten|ibc tank|ibc wassertank|ibc container|water tanks|water storage tank|water storage tanks|water tank for garden|ibc water tank|ibc tote',
    tank,
    4,
  ],
  [
    'rain-cistern',
    'Zisterne|Rainwater cistern|zisternen|regenwasserzisterne|regenwasserzisternen|regenwasser erdtank|regenwassererdtank|erdtank für regenwasser|rainwater cisterns|rainwater storage cistern|underground rainwater tank|underground water tank',
    cistern,
    -6,
  ],
];
