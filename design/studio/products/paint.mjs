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
  rust,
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

import { aerosol, bubbles, jug } from './cleaning.mjs';
import { bottle, caseBox, drop, flask, flower, grain, shine, tub } from './vessels.mjs';
import { careTube } from './skincare.mjs';
const brush = (tip, grip) =>
  box(20, 18, 8, 25, 4, grip) + box(12, 5, 24, 21, 2, cream) +
  path('M12 5h24v7l-6-2-6 6-7-4-5 4Z', tip) + box(12, 19, 24, 8, 2, steel) + dot(24, 38, 1.8);
const pail = (shade, stamp, lid = steel) =>
  path('M8 13h32l-4 29H12Z', shade) + box(6, 7, 36, 9, 2, lid) +
  at(24, 29, .54, stamp) + line('M9 17Q2 36 13 38m26-21q7 19-4 21', slate, 2.1);
const wall = path('M4 10h40v29H4Z', paper, 3.8) + line('M5 24h38M24 10v14m-10 0v15m20-15v15', rust, 3.4);
const run = (hue) =>
  path('M9 11h30v13q-4 5-7 0l-4 6q-4 4-6-2l-1-8q-8 9-12 3Z', hue) +
  box(7, 8, 34, 8, 2, steel);
const tree = path('M24 3 6 22h7L4 36h17v7h6v-7h17L34 22h7Z', leaf, 3.7);
const timber = box(5, 9, 38, 30, 2, tan, 3.6) +
  line('M9 18q10 6 17 0t12 0M9 28q8 6 16 1t13 0', brown, 3.5);
const varnish = (shade, lid, stamp) =>
  box(10, 9, 28, 30, 3, shade) + box(9, 6, 30, 8, 2, lid) + box(9, 36, 30, 6, 1, steel) +
  at(24, 25, .5, stamp);
const rollerMark = box(6, 5, 36, 16, 5, coral, 3.8) + line('M41 14v13H24v16', slate, 4.4);
const spray = (shade, top, pattern) =>
  aerosol(shade, top, pattern) + dots([[39, 8], [42, 13], [37, 18]], 1.8, top);
const coating = (cloth, pattern) =>
  box(6, 10, 35, 29, 2, cloth) + box(8, 8, 34, 27, 2, pattern) +
  path('M28 34 41 22v12Z', paper);
const paperRoll = (paper, side) =>
  box(14, 7, 28, 34, 2, side) +
  box(7, 6, 15, 35, 6, paper) + oval(14.5, 9, 7.5, 4, paper) + oval(14.5, 9, 3, 1.6, tan, 1.6);
export const tapeRing = (shade, outer) =>
  path('M7 15q5-7 17-7 18 2 18 13v8c0 16-36 16-36 0V19Z', outer) +
  oval(24, 20, 18, 12, shade) + oval(24, 20, 10, 6, cream, 2.2);
const primer = (shade, stamp) => jug(shade, orange, stamp);
const plainBlade = (shade, fill) =>
  box(19, 21, 10, 22, 4, shade) + path('M10 5h28l-6 22H16Z', fill) + line('M16 20h16', grey, 2.8);
export const paint = [
  [
    'paint',
    'farbe|paint|farben|farbe weiß|farbe weiss|weiße farbe|paints|white paint',
    pail(paper, drop(sky)) + run(blue),
    -8,
  ],
  [
    'wall-paint',
    'wandfarbe|wall paint|wandfarbe weiß|weiße wandfarbe|wandfarben|innenfarbe|wandfarbe weiss|white wall paint|interior paint',
    pail(sky, wall, navy),
    6,
  ],
  [
    'emulsion',
    'dispersionsfarbe|emulsion paint|dispersion|dispersionsfarbe weiß|emulsion',
    pail(cream, rollerMark, coral),
    -9,
  ],
  [
    'tint',
    'abtönfarbe|paint tint|abtönfarben|tönfarbe|tinting paint|colourant for paint',
    bottle(coral, red, drop(red)),
    12,
  ],
  [
    'acrylic',
    'acryl|acrylic paint|acrylfarbe|acrylfarben|acrylics|acrylic paints',
    careTube(lavender, plum, drop(violet), -14),
  ],
  [
    'lacquer',
    'lack|lacquer|lacke|lackfarbe|lack weiß|lack weiss|lack matt',
    varnish(blush, red, drop(coral)),
    -13,
  ],
  [
    'enamel',
    'buntlack|enamel paint|buntlacke|farblack|coloured lacquer|colored lacquer',
    varnish(straw, blue, bubbles(coral)),
    8,
  ],
  [
    'radiator-paint',
    'heizkörperlack|radiator paint|heizkörperfarbe|heizkörperlack weiß',
    varnish(cream, red, line('M10 7v34m14-34v34M38 7v34', rust, 7)),
    10,
  ],
  [
    'clear-varnish',
    'klarlack|varnish|klarlack seidenmatt|klarlack matt|klarlack glänzend|clear coat|clear varnish|clear lacquer',
    varnish(mint, grey, shine(snow)),
    -10,
  ],
  [
    'wood-paint',
    'holzlack|wood varnish|holzlack weiß|wood lacquer|wood paint',
    varnish(wood, slate, timber),
    10,
  ],
  [
    'wood-stain',
    'beize|wood stain|holzbeize|holzbeize dunkel|wood dye|timber stain',
    bottle(brown, brown, timber),
    -12,
  ],
  [
    'wood-glaze',
    'holzlasur|wood glaze|lasur|holzlasuren|lasuren|dünnschichtlasur|woodstain glaze|wood stain glaze',
    varnish(tan, wood, grain(leaf)),
    -7,
  ],
  [
    'wood-treatment',
    'holzschutz|wood preserver|holzschutzmittel|holzschutzlasur|wood preservative|wood protection',
    jug(mint, teal, tree),
    -8,
  ],
  [
    'wood-oil',
    'holzöl|wood oil|möbelöl|hartwachsöl|wood finishing oil|furniture oil',
    varnish(tan, brown, drop(wood)),
    8,
  ],
  [
    'deck-oil',
    'terrassenöl|decking oil|terrassen öl|terrassenholzöl|deck oil',
    jug(wood, brown, timber),
    -6,
  ],
  [
    'primer',
    'grundierung|primer|voranstrich|grundfarbe|paint primer',
    pail(grey, drop(paper), blue),
    -6,
  ],
  [
    'bonding-primer',
    'haftgrund|bonding primer|haftgrundierung|adhesion primer',
    varnish(sky, navy, wall),
    11,
  ],
  [
    'deep-primer',
    'tiefengrund|deep primer|tiefgrund|tiefengrundierung|penetrating primer',
    primer(straw, wall),
    7,
  ],
  [
    'paint-thinner',
    'verdünner|paint thinner|verdünnung|nitroverdünnung|universalverdünnung|white spirit|thinner|paint solvent',
    jug(steel, red, drop(snow)),
    7,
  ],
  [
    'turpentine',
    'terpentin|turpentine|terpentinersatz|terpentinöl|mineral spirits',
    bottle(tan, teal, drop(cream)),
    12,
  ],
  [
    'brush-cleaner',
    'pinselreiniger|brush cleaner|pinselreinigung|paintbrush cleaner',
    flask(sky, navy, at(24, 24, 1, brush(red, wood), 25)),
    -10,
  ],
  [
    'spray-paint',
    'farbspray|spray paint|sprühfarbe|spraydose|spray cans|spraypaint',
    spray(steel, pink, drop(berry)),
    10,
  ],
  [
    'spray-lacquer',
    'lackspray|spray lacquer|sprühlack|sprühlack schwarz|sprüh lack|spray varnish|spray enamel',
    spray(grey, slate, shine(cream)),
    -9,
  ],
  [
    'paintbrush',
    'pinsel|paintbrush|malerpinsel|flachpinsel|lackpinsel|farbe pinsel|paint brush|paintbrushes|paint brushes',
    at(23, 25, .95, brush(red, wood), 24),
  ],
  [
    'paint-roller',
    'farbrolle|paint roller|malerrolle|farbroller|malerroller|streichrolle|farbrollen|paint rollers',
    line('M40 11v12H23v9', slate, 3.5) + box(18, 27, 10, 16, 3, blue) + box(5, 5, 33, 14, 4, straw) +
    line('M13 8l-1 7m9-7-1 7m9-7-1 7', gold, 2.9),
    8,
  ],
  [
    'paint-tray',
    'farbwanne|paint tray|farbschale|lackwanne|roller tray',
    path('M10 7h28l5 34H5Z', blue) + path('M10 26h28l1 10H9Z', cream) +
    line('M15 14h18m-20 6h22', sky, 3.1),
    -10,
  ],
  [
    'masking',
    'abdeckband|masking tape|kreppband|papierklebeband|kreppklebeband|paper tape',
    tapeRing(cream, tan),
    -17,
  ],
  [
    'painters-tape',
    "malerkrepp|painters tape|malerband|malerabdeckband|maler klebeband|painter’s tape|painter's tape|painting tape",
    tapeRing(sky, blue) + path('M9 28 5 38l16-3Z', blue, 2.1),
    13,
  ],
  [
    'dust-sheet',
    'abdeckfolie|dust sheet|malerfolie|schutzfolie maler|plastic drop sheet|painting film',
    coating(sky, snow) + line('M13 26l12-12m-5 14 10-10', sky, 3.3),
    -10,
  ],
  [
    'drop-cloth',
    'abdeckvlies|drop cloth|malervlies|malerabdeckvlies|schutzvlies|painters fleece|paint drop cloth',
    coating(steel, grey) + line('M13 15h24m-24 6h18m-18 6h12', slate, 2.5),
    12,
  ],
  [
    'wallpaper',
    'tapete|wallpaper|tapeten|tapetenrolle|wall paper|wallpaper roll',
    paperRoll(mint, cream) + at(32, 16, .33, flower(pink)) + at(32, 32, .33, flower(leaf)),
    6,
  ],
  [
    'woodchip',
    'raufaser|woodchip wallpaper|rauhfaser|raufasertapete|rauhfasertapete|wood chip wallpaper',
    paperRoll(paper, cream) + dots([[28, 13], [35, 18], [29, 23], [36, 29], [30, 35]], 1.7, tan),
    -5,
  ],
  [
    'wallpaper-paste',
    'tapetenkleister|wallpaper paste|kleister|tapetenkleber|wallpaper glue',
    caseBox(straw, orange, at(24, 24, .98, paperRoll(mint, cream))),
    -10,
  ],
  [
    'putty',
    'spachtelmasse|filler|spachtelcreme|wandspachtel|fertigspachtel|spachtelmasse weiß|spackle|wall filler|filling compound',
    tub(grey, blue, at(24, 24, .99, plainBlade(red, steel), 23)),
    -10,
  ],
  [
    'putty-knife',
    'spachtel|putty knife|malerspachtel|flächenspachtel|spachtel werkzeug|paint scraper|filler knife',
    at(23, 25, .89, plainBlade(wood, steel), 17),
  ],
];
