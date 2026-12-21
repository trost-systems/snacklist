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
  green,
  grey,
  ink,
  leaf,
  line,
  mint,
  oval,
  paper,
  path,
  pink,
  red,
  sky,
  slate,
  steel,
  straw,
  tan,
  teal,
  turn,
} from './ink.mjs';

import { heart, shine, stars } from './vessels.mjs';
const evergreen = (shade) =>
  box(20, 33, 8, 11, 1, brown) + path('M24 4 11 19h6L8 29h7L5 38h38L33 29h7L31 19h6Z', shade, 2.7);
const spool = (shade) =>
  box(8, 5, 32, 7, 3, tan) + box(8, 36, 32, 7, 3, tan) + box(11, 12, 26, 24, 3, shade) +
  line('M15 19l17-4M15 24l17-4m-17 9 10-2m-5 5 13-3', ink, 2.2);
const needle = turn(39, path('M24 47 19 10C18-1 31-1 29 11Z', grey, 2.8) + line('M24 7v5'));
const button = (shade) =>
  dot(24, 24, 19, shade, 2.9) + dot(24, 24, 14, 'none', 1.8) +
  dots([[19, 19], [29, 19], [19, 29], [29, 29]], 2.6);
const bauble = (shade) =>
  oval(24, 9, 6, 6, paper) + box(17, 9, 14, 9, 2, straw) + dot(24, 29, 15, shade, 2.7);
const bows = path('M24 24C-6-4-7 49 24 24C56-5 54 51 24 24Z', red, 3) + dot(24, 24, 6, coral, 3.8);
const flares = dots([[18, 16], [31, 22], [16, 31], [28, 34]], 2.8, red, 1.9);
const skein = dot(24, 23, 17, pink, 2.8) +
  line(
    'M8 16q17 0 24 20M14 11Q29 15 36 31M7 23q11-3 19 15M20 13l6-6m1 10 8-7m-3 12 6-7m-13 25q1-8 9-5t8-2',
  );
const stitches = line('M13 18h4m4 0h4m-11 5v4m0 4v4', paper, 2.5);
const bulb = (x, y, colour) => box(x - 3, y - 9, 6, 9, 2, slate, 2.2) + oval(x, y, 5, 6, colour, 2.2);
const pine = line('M5 38Q24 17 42 13', brown, 4) +
  line(
    'M11 33 12 15M15 30l8-21m-5 18L8 24m12 0 10-14M26 21l8-14M11 33l20 3m-12-9 20 2M29 20l13 1',
    green,
    4,
  );
const wreath = dot(24, 24, 18, green, 2.6) + dot(24, 24, 9, paper, 2.5) +
  dots([[11, 26], [28, 10], [35, 31], [17, 13]], 2.9, coral, 1.8);
const taper = (x, y) => box(x - 3, y, 6, 16, 2, coral, 2.1) + oval(x, y - 4, 2.4, 4, gold, 1.8);
export const festive = [
  [
    'needle',
    'Nähnadel|Sewing needle|nähnadeln|näh nadel|naehnadel|sticknadel|sticknadeln|nadel|nadeln|nadelset|nadel set|needle|needles|hand sewing needle|sewing needles|embroidery needle',
    line('M35 10q5 11-2 12c-8 2-17-24-25-10s11 12 13 24q1 7 11 6', berry, 3.4) +
    at(24, 23, 1.02, needle) + line('M34 10l9-3', berry, 2.5),
  ],
  [
    'spool-thread',
    'Nähgarn|Sewing thread|faden|garn|garne|garnrolle|näh garn|nähseide|nähfaden|zwirn|schwarzes garn|weißes garn|fäden|roter faden|thread|sewing cotton|spool of thread|threads|red thread|cotton thread|black thread|white thread',
    spool(coral) + line('M27 27Q44 21 41 35', berry, 3),
    -10,
  ],
  [
    'sewing-case',
    'Nähset|Sewing kit|nähzeug|nähkästchen|nähkasten|nadel und faden|nadel & faden|näh set|nähsets|nähkit|nähutensilien|nähzubehör|needle and thread|needle & thread|sewing supplies|travel sewing kit|sewing set',
    at(15, 17, .53, spool(leaf), -28) + at(31, 18, .77, needle) + box(5, 20, 38, 21, 5, blush) +
    at(24, 30, .4, button(red)),
    5,
  ],
  [
    'yarn',
    'Wolle|Knitting wool|wollknäuel|strickwolle|häkelgarn|häkelwolle|baumwolle zum stricken|wollknäul|wool|yarn|ball of wool|knitting yarn|crochet yarn',
    skein,
    -7,
  ],
  [
    'knitting-pins',
    'Stricknadeln|Knitting needles|stricknadeln set|stricknadel|strick nadeln|rundstricknadel|knitting needle',
    line('M10 9l27 30M39 10 10 42', ink, 6) + line('M10 9l27 30M39 10 10 42', tan, 2.2) +
    dots([[10, 9], [39, 9]], 5, coral, 2.5),
  ],
  [
    'embroidery',
    'Stickgarn|Embroidery thread|sticktwist|stick garn|perlgarn|embroidery floss|stranded cotton|embroidery yarn',
    box(9, 6, 30, 36, 4, cream) + box(6, 15, 36, 20, 6, mint) +
    line('M11 23h21m-16 5h20m-10 4 7 10', teal, 3) + dot(24, 10, 2),
    18,
  ],
  [
    'buttons',
    'Knöpfe|Buttons|knopf|knöpfe zum annähen|ersatzknöpfe|druckknöpfe|druckknopf|hosenknopf|button|sewing buttons|sew on buttons|shirt buttons',
    at(29, 18, .72, button(gold), -19) + at(18, 30, .78, button(sky), 20),
  ],
  [
    'zipper',
    'Reißverschluss|Zipper|reißverschlüsse|reissverschluss|reissverschlüsse|jackenreißverschluss|zip fastener|zip|zippers',
    path('M8 5h10l6 14 6-14h10L32 27v16H16V27Z', blue) + line('M13 7l7 16h8l7-16M21 32h6m-6 5h6') +
    box(18, 15, 12, 14, 3, straw) + dot(24, 20, 2.4),
    7,
  ],
  [
    'felt',
    'Bastelfilz|Craft felt|filz|filzplatten|filzbogen|filzbögen|bastelfilz set|felt|felt sheets|felt fabric|felt squares',
    turn(16, box(10, 9, 31, 31, 2, teal)) +
    turn(-8, box(6, 12, 30, 28, 2, berry) + stitches + at(25, 29, .43, heart(blush))),
  ],
  [
    'gift-bag',
    'Geschenktüte|Gift bag|geschenk tüte|geschenktüten|geschenktasche|geschenkbeutel|weihnachtstüte|weihnachtstüten|geschenktaschen|gift bags|present bag|gift sack|giftbag',
    line('M14 21V12C15 2 32 2 33 12V21', ink, 3.4) + path('M8 16h31l3 26H5Z', pink) +
    at(23, 29, .61, heart(red)),
    6,
  ],
  [
    'christmas-card',
    'Weihnachtskarte|Christmas card|weihnachtskarten|weihnachtsgrüße|christmas cards|christmas greeting card|season’s greetings card',
    path('M5 11l22-6 16 7v29l-17-6-21 7Z', cream) + line('M27 5v30M31 17l8 3m-8 4 7 3') +
    at(16, 23, .52, evergreen(leaf)),
    -6,
  ],
  [
    'ornament',
    'Christbaumkugeln|Baubles|baumkugeln|baumkugel|weihnachtskugeln|weihnachtskugel|christbaumkugel|weihnachtsbaumschmuck|christbaumschmuck|baumbehang|baumdeko|baumschmuck|christmas bauble|bauble|christmas baubles|christmas ornaments|tree ornaments|ornament|ornaments|tree decorations',
    bauble(coral) + at(24, 28, .53, shine(straw)),
    -14,
  ],
  [
    'christmas-tree',
    'Weihnachtsbaum|Christmas tree|tannenbaum|christbaum|weihnachtsbäume|nordmanntanne|weihnachtstanne|christmas trees|xmas tree|christmas fir',
    evergreen(leaf) + flares + at(24, 10, .31, shine(gold)),
    -4,
  ],
  [
    'pine-branch',
    'Tannenzweige|Fir branches|tannengrün|tannenzweig|tannenreisig|kiefernzweige|nordmanntannenzweige|tannenäste|fir branch|pine branches|pine boughs|spruce branches|pine branch',
    pine + dots([[17, 24], [25, 28], [20, 33]], 4, red, 2),
  ],
  [
    'wreath',
    'Kranz|Wreath|weihnachtskranz|türkranz|tannenkranz|tannenkränze|kränze|wreaths|christmas wreath|door wreath',
    wreath + at(23, 36, .59, bows),
  ],
  [
    'advent-wreath',
    'Adventskranz|Advent wreath|advents kranz|adventskränze|adventsgesteck|advent crown',
    taper(17, 13) + taper(31, 13) + oval(24, 33, 20, 9, green, 2.5) + taper(10, 21) + taper(38, 21) +
    at(23, 36, .49, bows),
    -4,
  ],
  [
    'garland',
    'Girlande|Garland|girlanden|weihnachtsgirlande|partygirlande|fähnchenkette|wimpelkette|party banner|bunting|party garland|garlands|christmas garland|paper garland',
    line('M4 13Q23 27 44 10', ink, 3.4) + path('M6 15 17 19 8 33Z', sky) +
    path('M18 20h12l-6 16Z', gold) + path('M31 18l11-6-1 18Z', red),
    -6,
  ],
  [
    'popcorn-string',
    'Popcorngirlande|Popcorn garland|popcorn girlande|popcorn garlands|popcorn string',
    at(
      25,
      24,
      .92,
      line('M5 8C32 0 42 13 14 23S13 47 41 36', ink, 2.4) +
        dots([[14, 7], [29, 11], [24, 20], [10, 25], [8, 37], [21, 40], [35, 38]], 4, cream, 2.1) +
        dots([[22, 8], [14, 40], [28, 38], [17, 23]], 2.5, coral, 1.8),
    ),
    6,
  ],
  [
    'tinsel',
    'Lametta|Tinsel|silberlametta|weihnachtslametta|engelshaar|christmas tinsel',
    at(
      25,
      24,
      .92,
      line('M6 10q16 13 36-2M9 35l3-20m5 17 1-13m6 22 1-21m7 13-1-16m8 20-2-22', steel, 4) +
        at(13, 21, .58, shine(straw)) + at(35, 32, .48, shine(sky)),
    ),
    6,
  ],
  [
    'light-string',
    'Lichtervorhang|Curtain lights|lichternetz|eiszapfen lichterkette|eiszapfenlichterkette|eiszapfenbeleuchtung|icicle lights|window lights|christmas curtain lights',
    line('M6 7h36M10 8v17m14-18v25M38 7v12') + bulb(10, 28, straw) + bulb(24, 36, pink) +
    bulb(38, 21, mint),
    6,
  ],
  [
    'gift-tags',
    'Geschenkanhänger|Gift tags|geschenketiketten|namensschilder geschenke|geschenkschilder|geschenk anhänger|gift tag|present tags|gift labels|christmas gift tags',
    line('M23 15Q37-3 40 11q2 11-17 6', ink, 2.6) + path('M13 12h16l8 9v20H7V21Z', tan) +
    dot(21, 17, 3, paper, 1.7) + at(22, 30, .51, stars(red)),
    19,
  ],
];
