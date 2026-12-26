import {
  at,
  blue,
  blush,
  box,
  brown,
  coral,
  cream,
  dot,
  dots,
  gold,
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
  red,
  slate,
  straw,
  teal,
  wood,
} from './ink.mjs';

import { dotRing, flower, heart, stars } from './vessels.mjs';
const bow = (shade) =>
  path('M24 24Q4 1 4 24q0 23 20 0 20 23 20 0T24 24Z', shade, 3.8) + dot(24, 24, 7, straw, 3.2);
const card = (colour, stamp) =>
  path('M9 10 34 5l7 35-30-2Z', colour) + box(8, 10, 27, 32, 1, paper) + at(21.5, 26, .55, stamp);
const slice = box(6, 23, 36, 19, 4, pink, 3.9) + line('M9 32h30', cream, 4) +
  box(20, 12, 8, 11, 1, blue, 3.4) + dot(24, 7, 4.2, gold, 2.4);
const balloon = (hue) =>
  path('M21 27 17 33h14l-4-6', hue) +
  path('M24 30C2 24 11 4 24 4s22 20 0 26Z', hue) + line('M17 15q0-4 5-6', paper, 3) +
  line('M24 33q-4 5 1 10');
const present = (shade, band) =>
  box(8, 18, 32, 25, 2, shade) + box(5, 13, 38, 10, 2, shade) + box(20, 13, 8, 30, 1, band) +
  at(24, 11, .57, bow(band));
const stripe = line('M29 19l11 6m-11 0 11 6m-11 0 11 6', red, 2.7);
const ticket = (shade, symbol) =>
  path('M5 10h38v10q-8 4 0 9v9H5v-9q8-5 0-9Z', shade) +
  line('M33 14v4m0 4v4m0 4v4') + at(21, 24, .46, symbol);
const chip = box(11, 20, 11, 9, 2, straw, 2);
const die = box(5, 5, 38, 38, 5, paper, 3.6) +
  dots([[15, 15], [33, 15], [24, 24], [15, 33], [33, 33]], 3.5);
export const celebrate = [
  [
    'birthday-card',
    'geburtstagskarte|birthday card|geburtstagskarten|geburtstagskarte für oma|birthday cards',
    card(straw, slice),
    -8,
  ],
  [
    'mothers-card',
    "muttertagskarte|mother’s day card|muttertagskarten|karte zum muttertag|mothers day card|mother's day card",
    card(blush, heart(red)),
    8,
  ],
  [
    'greeting-card',
    'glückwunschkarte|greeting card|grußkarte|grusskarten|glückwunschkarten|klappkarte|greetings card|congratulations card|greeting cards',
    card(mint, flower(coral, straw)),
    12,
  ],
  [
    'wedding-card',
    'hochzeitskarte|wedding card|hochzeit|hochzeitskarten|karte hochzeit|wedding cards',
    card(cream, at(15, 24, .77, dotRing(gold)) + at(31, 24, .8, dotRing(gold))),
    -12,
  ],
  [
    'gift-card',
    'geschenkkarte|gift card|geschenkkarten|gift cards|gutscheinkarte|gift voucher card',
    box(5, 10, 38, 29, 4, blush) + box(6, 20, 36, 7, 1, red) + box(16, 10, 7, 29, 1, red) +
    at(19.5, 23, .51, bow(coral)),
    -13,
  ],
  [
    'topup-card',
    'guthabenkarte|top up card|aufladekarte|prepaidkarte|handyguthaben|prepaid card|phone credit',
    box(5, 11, 38, 26, 4, mint) + line('M10 18h16', teal, 3.8) + chip +
    line('M34 22v8m-4-4h8', ink, 3),
    13,
  ],
  [
    'credit-card',
    'kreditkarte|credit card|bankkarte|ec karte|debit card|credit cards|zahlkarte',
    box(5, 11, 38, 26, 4, blue) + path('M6 17h36v6H6Z', navy) + dot(31, 30, 4.4, coral, 1.8) +
    dot(36, 30, 4.1, straw, 1.8),
    -17,
  ],
  [
    'menu',
    'speisekarte|menu|menükarte|menükarten|restaurant menu',
    box(10, 6, 28, 36, 2, wood) + box(15, 10, 19, 27, 2, cream) +
    line('M19 18h11m-11 5h9m-9 5h11', brown, 2.2),
    11,
  ],
  [
    'voucher',
    'gutschein|voucher|gutscheine|gutscheine für oma|geschenkgutschein|gift voucher|gift certificate|vouchers',
    at(24, 24, .93, ticket(straw, bow(red)), -18),
  ],
  [
    'cinema-ticket',
    'kinogutschein|cinema voucher|kinokarte|kinokarten|kinotickets|cinema tickets|movie tickets|cinema ticket|movie ticket|movie voucher',
    at(24, 24, .93, ticket(coral, stars(cream)), 16),
  ],
  [
    'gift-wrap',
    'geschenkpapier|wrapping paper|geschenkpapier weihnachten|einpackpapier|weihnachtspapier|gift wrapping paper',
    box(7, 5, 15, 37, 2, pink) + oval(14.5, 7, 7.5, 3, blush, 2) +
    dots([[12, 15], [18, 22], [12, 29], [17, 36]], 2.2, paper) +
    box(25, 11, 16, 31, 3, cream) + oval(33, 13, 8, 3, straw, 2) + stripe,
    10,
  ],
  [
    'ribbon',
    'geschenkband|gift ribbon|geschenkbänder|kräuselband|schleifenband|ribbon|gift ribbons|geschenkschleife',
    path('M19 17 8 41l9-3 5 5 3-19 6 19 3-6 10 2-14-23Z', coral) +
    at(23, 16, .91, bow(pink)),
    9,
  ],
  [
    'present',
    'geschenk|present|weihnachtsgeschenk papa|weihnachtsgeschenk|weihnachtsgeschenke|geschenke|geburtstagsgeschenk|birthday present|birthday gift|christmas present|christmas gift|presents|gifts',
    present(leaf, red),
    -7,
  ],
  [
    'balloon',
    'luftballon|balloon|luftballons|ballons|ballon|balloons|luftballone|party balloons',
    at(16, 24, .88, balloon(straw), -16) + at(31, 22, .86, balloon(coral), 13),
  ],
  [
    'sparkler',
    'wunderkerze|sparkler|wunderkerzen|sparklers|party sparklers',
    line('M11 42l17-26', slate, 3.8) + at(28, 17, .51, stars(gold)) +
    line('M12 9l4 4M26 4v3m14 0-3 4m6 11-4-1m-2 12-3-5M9 23l6-2', orange, 3.4),
  ],
  [
    'party-hat',
    'partyhut|party hat|partyhüte|party hats|geburtstagshut',
    path('M7 39 24 6l17 33q-17 8-34 0Z', straw) +
    path('M14 25l12-15 4 8-21 17Z', pink) + path('M14 41l20-15 3 6-14 11Z', teal) +
    dot(24, 8, 4.2, coral, 2.2),
    -7,
  ],
  [
    'playing-cards',
    'spielkarten|playing cards|kartenspiel|kartenspiele|pokerkarten|deck of cards|card game|card games',
    at(19, 22, .82, box(8, 5, 32, 38, 3, lavender) + at(24, 24, .6, stars(gold)), -19) +
    at(29, 25, .82, box(8, 5, 32, 38, 3, paper) + at(24, 24, .55, heart(red)), 13),
  ],
  [
    'board-game',
    'brettspiel|board game|gesellschaftsspiel|brettspiele|brettspiel für kinder|board games',
    box(6, 8, 34, 32, 2, mint) + line('M6 18h34M6 29h34M17 8v32M29 8v32', teal, 2.5) +
    dot(12, 13, 4, red, 2) + at(30, 29, .62, die, 16),
    -9,
  ],
  [
    'dice',
    'würfel|dice|spielwürfel|knobelwürfel|pair of dice',
    at(17, 19, .58, die, -10) + at(30, 29, .6, die, 17),
  ],
];
