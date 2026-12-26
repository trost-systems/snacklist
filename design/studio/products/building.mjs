import {
  at,
  blue,
  box,
  brown,
  cream,
  dot,
  dots,
  gold,
  grey,
  ink,
  line,
  navy,
  orange,
  oval,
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
  wood,
} from './ink.mjs';

import { drop, grain, sack, tub } from './vessels.mjs';
import { aerosol, bubbles } from './cleaning.mjs';
const brick = (side, top) =>
  path('M5 16 15 9h28v23l-11 7H5Z', side) + path('M5 16 15 9h28l-11 8Z', top) +
  line('M32 17v22') + dots([[16, 13], [25, 13], [34, 13]], 1.8, brown);
const brickWall = box(4, 8, 40, 32, 1, rust, 3.8) +
  line('M4 23h40m-20 1v15m-10-29v13m19-13v13', cream, 3.4);
const beam = (body, side) =>
  path('M6 17 31 9l11 6v16L17 39 6 33Z', body) +
  path('M6 17l11 6 25-8-11-6ZM17 23v16L6 33V17Z', side) +
  line('M23 27l14-5M9 24l5 3', brown, 2.1);
const strip = (main, shade) =>
  path('M4 20 38 11l6 9v8l-33 9-7-8Z', main) + path('M4 20 38 11l6 9-33 9Zm0 0v9l7 8v-8Z', shade);
const panel = (hue, detail = '') =>
  path('M6 21 24 6l18 13v10L23 43 6 31Z', hue) + path('M6 21 24 6l18 13-19 14Z', hue) +
  line('M23 33v10') + detail;
const flecks = line('M13 21l6-3m4-7 6 5m-6 7 8-3m-12 5 6 3', wood, 2.9);
const fibres = (shade) =>
  path('M7 25 25 7l16 10v12L24 42 7 33Z', shade) +
  path('M7 25 25 7l16 10-17 16Z', cream) + line('M11 28l16-15M19 30l15-14', wood, 2.6);
const slats = (shade) => box(6, 7, 36, 34, 2, shade) + line('M18 7v34m12-34v34M6 14h12m0 15h12m0-10h12');
const tile = (colour) => box(6, 6, 36, 36, 3, colour, 3.8) + line('M24 7v34M7 24h34', ink, 3.9);
const tileSlant = line('M11 17l5-5m13 24 7-7', paper, 2.5);
const roller = (hue, face) =>
  path('M6 12 28 5q16 4 14 30l-21 7Z', hue) + oval(15, 27, 10, 16, face) +
  oval(15, 27, 5, 10, cream) + line('M29 12q5 6 5 18', face, 3);
const foam = (shade) => aerosol(shade, slate, bubbles(cream)) + line('M16 8H6v8', slate, 3.1);
const gravel = (body) =>
  path('M4 34 8 21l14-6 9 10 5-9 7 8-1 13H7Z', body) +
  path('M14 19 18 9l13-3 6 14-9 8ZM9 36l10-15 10 6-1 12Z', grey) +
  line('M23 15l4-3', snow, 2.9);
const grains = (shade) =>
  path('M5 37 10 28l3-8 9-5 5-7 8 11 8 18Z', shade) +
  dots([[14, 32], [19, 24], [29, 17], [25, 30], [34, 28]], 1.9, brown);
const wheelbarrow = path('M4 11h34L26 30H11Z', orange, 3.6) +
  dot(16, 37, 6, slate, 3) + line('M17 33 37 13h8', ink, 3.6);
const block = box(5, 11, 38, 28, 2, grey, 3.7) +
  dots([[15, 20], [23, 28], [33, 18], [13, 32], [33, 33]], 2.6, slate);
const joining = (shade, lid, mark) =>
  path('M9 23 15 16h18l6 7v19H9Z', shade) +
  path('M18 16 22 4h4l4 12Z', lid) + at(24, 30, .5, mark);
export const building = [
  [
    'brick',
    'ziegel|bricks|ziegelsteine|ziegelstein|ziegeln|backstein|backsteine|mauerziegel|brick|clay bricks',
    brick(rust, orange),
    -12,
  ],
  [
    'paver',
    'pflasterstein|paving stones|pflastersteine|gehwegplatten|randstein|gehwegplatte|paving stone|pavers|paving slabs',
    at(25, 17, .83, brick(steel, grey), 15) + at(21, 28, .82, brick(grey, paper), -17),
  ],
  [
    'cement',
    'zement|cement|zementsack|zementmörtel|sack zement|cement mix|cement bags',
    sack(cream, slate, brickWall),
    6,
  ],
  [
    'concrete',
    'beton|concrete|fertigbeton|schnellbeton|sack beton|concrete mix',
    sack(grey, blue, block),
    -6,
  ],
  [
    'mortar',
    'mörtel|mortar|mauermörtel|mörtelsack|mörtel sack|mortar mix',
    sack(tan, rust, wheelbarrow),
    6,
  ],
  [
    'screed',
    'estrich|screed|estrichbeton|bodenausgleichsmasse|floor screed',
    sack(steel, teal, line('M5 36h38m-29-9L34 9', paper, 6)),
    9,
  ],
  [
    'gypsum',
    'gips|gypsum|gipspulver|baugips|modellgips|plaster of paris|gypsum plaster',
    tub(snow, steel, at(24, 24, .98, grains(paper))),
    -10,
  ],
  [
    'tile',
    'fliese|tiles|fliesen|wandfliesen|bodenfliesen|tile|floor tiles|wall tiles',
    at(24, 24, 1, tile(sky) + tileSlant, 7),
  ],
  [
    'tile-glue',
    'fliesenkleber|tile adhesive|flexkleber|fliesenklebstoff|tile glue',
    sack(steel, blue, tile(sky)),
    -7,
  ],
  [
    'grout',
    'fugenmasse|grout|fugenmörtel|fugen weiß|fugenfüller|tile grout',
    tub(grey, navy, tile(cream)),
    12,
  ],
  [
    'gravel',
    'kies|gravel|zierkies|flussschotter|ziersteine|kieselsteine|kiesel|pebbles|pea gravel',
    gravel(tan),
    8,
  ],
  [
    'aggregate',
    'schotter|crushed stone|splitt|rollschotter|split|aggregate|crushed rock',
    gravel(slate) + path('M6 32 12 26l5 9Z', steel),
    -10,
  ],
  ['silica-sand', 'quarzsand|silica sand|sand|feinsand|quartz sand|fine sand', grains(tan), 8],
  [
    'play-sand',
    'spielsand|play sand|sandkastensand|sandkastensand fein|sandpit sand|sandbox sand',
    path('M16 14Q23-2 36 14', blue, 3.6) + path('M11 12h30l-5 26H16Z', gold) +
    box(9, 12, 34, 7, 2, red) + at(17, 34, .68, grains(straw)),
    -6,
  ],
  ['roofing', 'dachpappe|roofing felt|bitumenbahn|dachbahn|roofing membrane', roller(slate, steel), -12],
  [
    'insulation',
    'dämmung|insulation|dämmmaterial|dämmstoff|dämmstoffe|dämmplatte|insulation boards',
    fibres(grey),
    -9,
  ],
  [
    'insulation-wool',
    'dämmwolle|mineral wool|steinwolle|mineralwolle|rockwool|rock wool|insulation wool',
    roller(wood, straw) + dots([[23, 13], [35, 14], [30, 30]], 1.75, cream),
    11,
  ],
  [
    'glass-wool',
    'glaswolle|glass wool|glasfaserdämmung|fiberglass insulation|fibreglass insulation',
    fibres(straw) + dots([[13, 22], [22, 15], [31, 24], [25, 29]], 1.75, orange),
    13,
  ],
  [
    'polystyrene',
    'styropor|polystyrene|styroporplatte|styroporplatten|styrofoam|polystyrene board',
    panel(paper, dots([[15, 22], [21, 16], [29, 22], [35, 18], [21, 26]], 2.3, steel)),
    8,
  ],
  [
    'expanding-foam',
    'bauschaum|expanding foam|montageschaum|pu schaum|pu schaumdose|spray foam|construction foam',
    foam(gold),
    -8,
  ],
  [
    'timber',
    'holz|timber|holzplatten|holzstücke|wood|lumber|wood boards',
    at(25, 16, .82, beam(wood, tan), 10) + at(22, 28, .91, beam(tan, cream), -7),
    -4,
  ],
  [
    'beam',
    'balken|beam|holzbalken|holzbalken 2m|wooden beam|wooden beams|timber beam',
    beam(brown, wood),
    9,
  ],
  [
    'square-timber',
    'kantholz|square timber|kanthölzer|kantholz 2m|holzpfosten|square wood|square post',
    beam(tan, cream) + line('M21 33l16-5', wood, 2.4),
    -16,
  ],
  [
    'slats',
    'holzlatte|wooden slat|holzlatten|holzlatten 2m|holzleisten|latten|wood strips|wooden slats',
    at(23, 18, .84, strip(wood, tan)) + at(25, 30, .88, strip(tan, cream)),
    9,
  ],
  [
    'roof-battens',
    'dachlatte|roof batten|dachlatten|dachlattung|roofing battens|roof battens',
    at(22, 18, .82, strip(brown, wood), -10) + at(25, 29, .82, strip(brown, tan), -10),
  ],
  [
    'skirting',
    'leiste|skirting board|leisten|sockelleiste|sockelleisten|fußbodenleiste|fußleiste|fußleisten|bodenleisten|skirting boards|baseboards|baseboard',
    strip(cream, wood) + line('M15 31l22-6', tan, 2.6),
    -10,
  ],
  [
    'shelf',
    'regalbrett|shelf board|regalbretter|regalboden|regalböden|shelf|shelves|shelf boards',
    strip(wood, tan) + dots([[14, 22], [35, 17]], 1.7, brown),
    10,
  ],
  [
    'form-board',
    'schalbrett|shuttering board|schalbretter|schalholz|formwork board|shuttering timber',
    panel(wood, line('M11 25l19-14M17 29l19-14', brown, 2.4)),
    10,
  ],
  [
    'drywall',
    'gipskarton|drywall|rigips|rigipsplatte|rigipsplatten|gipskartonplatte|gipskartonplatten|trockenbauplatte|plasterboard|drywall sheets|plaster board',
    panel(grey, line('M8 26l15 11 17-13', paper, 2.7)),
    -7,
  ],
  [
    'mdf',
    'mdf platte|mdf board|mdf platten|mdf|mdfplatte|mdf boards|medium density fibreboard',
    panel(wood, line('M9 28l12 9m5 0 14-10', tan, 2.5)),
    11,
  ],
  ['osb', 'osb platte|osb board|osb platten|osbplatte|osb|osb sheet', panel(tan, flecks), -6],
  [
    'chipboard',
    'spanplatte|chipboard|spanplatten|pressspanplatte|chip board|particle board',
    panel(tan, dots([[13, 22], [18, 26], [23, 17], [27, 23], [30, 15], [34, 21], [21, 20]], 1.6, brown)),
    10,
  ],
  [
    'plywood',
    'sperrholz|plywood|sperrholzplatte|sperrholzplatten|plywood sheet|plywood sheets',
    panel(cream, line('M6 26l17 12 19-14M18 18l10-5m-6 12 10-7', wood, 2.5)),
    -8,
  ],
  [
    'laminate',
    'laminat|laminate flooring|laminatboden|klicklaminat|laminate floor|laminate',
    slats(tan),
    8,
  ],
  [
    'parquet',
    'parkett|parquet|parkettboden|echtholzparkett|parquet flooring',
    box(7, 7, 34, 34, 2, wood) +
    line('M7 7l17 10L41 7M7 18l17 10 17-10M7 29l17 10 17-10M24 17v22', brown, 2.7),
    -10,
  ],
  [
    'vinyl-floor',
    'vinylboden|vinyl flooring|vinyl boden|klickvinyl|vinyl planks',
    roller(tan, brown) + line('M21 12l18 8m-14-2 15 10', brown, 2.2),
    -9,
  ],
  ['glue-paste', 'leim|paste glue|bastelleim|leim topf|glue paste', tub(cream, red, drop(cream)), 15],
  [
    'wood-glue',
    'holzleim|wood glue|holzkleber|ponal|wood adhesive|carpenter’s glue',
    joining(cream, orange, grain(brown)),
    -10,
  ],
];
