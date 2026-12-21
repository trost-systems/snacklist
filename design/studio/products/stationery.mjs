import {
  at,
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
  grey,
  ink,
  lavender,
  leaf,
  line,
  mirror,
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

import { flower, heart } from './vessels.mjs';
const nib = path('M17 32h14l-7 11Z', cream) + dot(24, 41, 2.4);
const pencil = (colour) => box(17, 5, 14, 28, 2, colour) + nib + line('M17 13h14M24 13v19');
const notepad = (outside, inside) =>
  box(8, 6, 32, 36, 3, outside) + box(14, 10, 26, 28, 2, inside) + line('M8 12h6m-6 8h6m-6 8h6m-6 8h6');
const mail = (shade) => box(5, 11, 38, 27, 3, shade) + line('M6 13l18 13 18-13M7 36l12-14m9 0 13 14');
const paperSheet = (hue) => path('M9 5h20l10 10v28H9Z', hue) + path('M29 5v10h10Z', grey);
const wax =
  path('M11 23q-6-10 5-11 0-9 10-5 9-5 12 6 11 1 4 13 5 9-5 10 2 9-9 6-10 6-14-3-13 0-7-10Z', red) +
  dot(24, 25, 11, coral, 2.1) + at(24, 25, .4, heart(rust));
const tape = (shade, inside) =>
  path('M17 33q-4 8 21 3l5 4-6 3H14q-10-2-9-11Z', shade) +
  path('M5 23q0-15 17-17h9q14 2 12 16Q40 35 19 36Z', shade) +
  oval(19, 22, 14, 15, shade) + oval(19, 22, 7, 8, inside);
const snip = (shade) =>
  path('M21 27 9 7q9-2 17 18Z', steel) + oval(31, 35, 6.8, 8, shade) + oval(31, 35, 2.6, 4, paper, 1.8);
const sticky = box(7, 8, 34, 32, 2, straw) + path('M7 8h34v17L24 36H7Z', cream) +
  path('M24 36V23l17 2Z', gold);
const shapeColors = [red, orange, leaf, blue, violet, teal];
const lid = box(15, 4, 18, 14, 2, coral);
export const stationery = [
  [
    'scissors',
    'schere|scissors|scheren|haushaltsschere|bastelschere|küchenschere|kitchen scissors|craft scissors|pair of scissors',
    line('M24 24l9 12m-9-12-9 12', steel, 4) + snip(red) + mirror(snip(coral)) +
    dot(24, 24, 3, grey, 1.8),
    -17,
  ],
  [
    'paper',
    'papier|paper|druckerpapier|din a4 papier|papier a4|blatt papier|kopierpapier|a4 papier|copy paper|printer paper|drucker papier|sheet of paper',
    at(20, 23, .9, paperSheet(sky), -9) + at(27, 25, .89, paperSheet(paper), 7) +
    line('M20 24h14m-14 7h8', steel, 2.7),
    -6,
  ],
  [
    'envelope',
    'briefumschlag|envelope|briefumschläge|kuvert|umschlag|umschläge|briefkuvert|envelopes',
    mail(cream),
    -15,
  ],
  [
    'letter',
    'brief|letter|briefpapier|post|postkarte|postkarten|postcard|postcards|schreibpapier',
    path('M6 18 24 6l18 12v18H6Z', tan) + box(12, 7, 22, 23, 1, paper) +
    line('M16 12h13m-13 5h8', blue, 2.4) +
    path('M6 19l17 10 19-10v21H6Z', straw),
    8,
  ],
  [
    'wax-seal',
    'siegel|wax seal|siegellack|wachssiegel|siegelwachs|seal stamp|sealing wax',
    at(22, 22, .95, wax),
    -8,
  ],
  [
    'stamps',
    'briefmarken|postage stamps|briefmarke|postwertzeichen|stamps|postage stamp',
    box(9, 5, 30, 38, 3, cream) + box(14, 10, 20, 28, 2, sky) + at(24, 25, .45, flower(coral)) +
    dots([[10, 10], [10, 19], [10, 28], [10, 36], [38, 10], [38, 19], [38, 28], [38, 36]], 1.3),
    16,
  ],
  [
    'tape',
    'klebeband|sticky tape|tesa|tesafilm|klebefilm|tesarolle|tape|scotch tape|sellotape|adhesive tape',
    tape(sky, cream),
    15,
  ],
  [
    'packing-tape',
    'paketband|packing tape|paketklebeband|packband|braunes klebeband|packaging tape|parcel tape',
    tape(tan, brown) + line('M28 11q8 6 5 15', wood, 3),
    -10,
  ],
  [
    'glue',
    'kleber|glue|klebstoff|bastelkleber|flüssigkleber|schulkleber|uhu|alleskleber|craft glue|white glue',
    path('M7 23q0-7 10-7h14q10 0 10 7v17H7Z', cream) +
    path('M17 16v-6h5V4h5v6h4v6Z', orange) + box(11, 23, 26, 11, 2, gold) + dot(24, 29, 4, red, 2),
    -12,
  ],
  [
    'glue-stick',
    'klebestift|glue stick|pritt|pritt stift|klebestifte|glue sticks',
    box(14, 7, 20, 35, 3, paper) + box(14, 5, 20, 14, 2, red) + box(14, 36, 20, 7, 2, blue) +
    line('M19 26h10m-10 5h6', steel, 2.8),
    21,
  ],
  [
    'ballpoint',
    'kugelschreiber|ballpoint pen|kulis|kuli|stift|stifte|schreibstift|pen|pens|ballpoint pens|ballpen|biro|ballpoint',
    box(18, 9, 12, 25, 1, blue) + box(16, 6, 16, 14, 2, navy) + box(21, 3.8, 6, 5, 1, steel) + nib +
    line('M32 10h4v12', ink, 2.8),
    34,
  ],
  ['pencil', 'bleistift|pencil|bleistifte|pencils|bleistift hb', pencil(straw), 36],
  [
    'pencils',
    'buntstifte|coloured pencils|buntstift|farbstifte|holzstifte|malstifte|colored pencils|colouring pencils|colored pencil',
    at(13, 25, .75, pencil(pink), -10) + at(24, 21, .78, pencil(leaf)) +
    at(35, 25, .75, pencil(blue), 10),
    180,
  ],
  [
    'marker',
    'filzstift|marker|filzstifte|marker pen|felt tip pens|permanent marker|edding|markers|permanentmarker|textmarker|highlighter',
    box(15, 5, 18, 37, 2, straw) + box(15, 5, 18, 16, 2, slate) + line('M20 29h8m-8 6h8', orange, 3),
    -26,
  ],
  [
    'eraser',
    'radiergummi|eraser|radiergummis|erasers|pencil eraser',
    path('M5 17 12 9h30v20l-7 8H5Z', pink) + box(5, 17, 30, 20, 2, blush) +
    path('M19 17l7-8h16l-7 8v20H19Z', blue) + line('M19 17h16'),
    -22,
  ],
  [
    'sharpener',
    'anspitzer|pencil sharpener|spitzer|pencil sharpeners',
    path('M8 19 32 7l9 7v17L17 43l-9-7Z', gold) + path('M8 19l9 7v17l-9-7Zm9 7 24-12', wood) +
    oval(13, 31, 2, 4, cocoa, 2) + path('M14 18 30 10l5 4-16 8Z', steel, 2),
    -9,
  ],
  [
    'notebook',
    'schulheft|exercise book|heft|hefte|schulhefte|schreibheft|notizbuch|notizblock|notizbücher|collegeblock|notebook|notebooks|notepad|school notebook|writing pad',
    notepad(blue, paper) + line('M20 17h14m-14 6h14m-14 6h8', steel, 2.4),
    -12,
  ],
  [
    'sticky-notes',
    'haftnotizen|sticky notes|klebezettel|post it|post its|notizzettel|sticky note|memo pad',
    sticky + line('M13 16h20m-20 6h9', wood, 2.7),
    12,
  ],
  [
    'news',
    'tageszeitung|newspaper|zeitung|zeitungen|zeitschrift|zeitungen heute|newspapers|daily newspaper',
    path('M6 15h36v22q0 4-4 4H12q-6 0-6-5Z', grey) + box(5, 7, 32, 34, 3, paper) +
    box(10, 20, 11, 14, 1, blue) + line('M10 14h21m-5 9h6m-6 5h6m-6 5h6', slate, 3.2),
    -11,
  ],
  [
    'watercolour',
    'wasserfarben|watercolours|wasserfarbe|malkasten|wasserfarbkasten|tuschkasten|aquarellfarben|watercolors|watercolour paints|watercolor paints|paint palette',
    box(5, 9, 38, 30, 5, paper) +
    shapeColors.map((c, i) => dot(13 + 11 * (i % 3), 17 + 14 * (i > 2), 4.4, c, 2)).join(''),
    -11,
  ],
  [
    'fabric-dye',
    'textilfarbe|fabric dye|stofffarbe|textilfarben|stofffarben|textilfärbemittel|fabric paint|textile paint',
    box(12, 15, 24, 28, 4, lavender) + lid + path('M18 22h12l4 4-4 2v8H18v-8l-4-2Z', plum, 2),
    10,
  ],
  [
    'mirror',
    'spiegel|mirror|handspiegel|schminkspiegel|wandspiegel|looking glass',
    box(9, 5, 30, 38, 12, tan) + box(13, 9, 22, 30, 10, sky, 2) +
    line('M18 23l8-8m-6 15 10-10', snow, 3.6),
    13,
  ],
  [
    'photo-frame',
    'bilderrahmen|picture frame|wechselrahmen|fotorahmen|bilderrahmen holz|rahmen für bilder|photo frame|photo frames|picture frames',
    box(6, 7, 36, 34, 3, wood) + box(11, 12, 26, 24, 1, sky) +
    path('M11 31l9-10 6 8 4-3 7 6v4H11Z', leaf, 2) + dot(30, 18, 3.3, straw, 1.9),
    -8,
  ],
];
