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
  rust,
  sky,
  steel,
  straw,
  tan,
  teal,
  wood,
} from './ink.mjs';

import { can, carton, caseBox, crate, flask, packet, sack, tub } from './vessels.mjs';
export const paw = (colour) =>
  path('M7 36Q5 24 24 18q20 6 16 17-3 9-16 5-12 5-17-4Z', colour, 3.8) +
  dots([[8, 18], [18, 10], [30, 10], [40, 18]], 4.6, colour, 3);
export const kitten = (hue) =>
  path('M6 22 5 5l13 8h12L43 5l-1 18Q48 42 24 42 0 42 6 22Z', hue, 4) +
  dots([[16, 24], [32, 24]], 2.6) + line('M21 31h6l-3 4Z', ink, 3.3);
export const puppy = path('M12 12Q24 1 36 12l6 17q-2 14-18 14T6 29Z', cream, 3.7) +
  path('M7 10q8-11 11 2L8 27q-11-3-1-17Zm26 0q1-9 10 0 4 9-1 16-10-6-9-16Z', brown, 3.1) +
  dots([[18, 21], [30, 21]], 2.5) + oval(24, 30, 5, 4, cocoa, 2);
const bone = (hue) =>
  path(
    'M8 24q-9-4-4-12 7-5 12 5h16q4-10 11-5 6 8-4 12 10 7 3 12-6 4-10-5H16Q10 41 4 36q-5-7 4-12Z',
    hue,
    3.5,
  );
const biscuit = box(8, 7, 32, 34, 8, tan, 3.4) +
  dots([[16, 15], [16, 34], [32, 15], [32, 34]], 2.7, brown) +
  at(24, 24, .44, paw(brown));
const fish = path('M4 13 14 19Q28 1 44 24q-13 22-30 6L4 36Z', orange, 3.9) + dot(33, 22, 3);
const bird = path('M6 11l14 7Q36 1 41 16l5 4-5 5q-5 18-21 12L4 29l8-2Z', gold, 3.7) +
  dot(34, 17, 2.4) + line('M16 23q6 10 12 2', brown, 3.3);
const crumbs = dots([[15, 16], [22, 25], [30, 16], [34, 33], [16, 35]], 4, wood, 2.8);
const wand = 'M8 40Q8 10 28 13';
const catToy = path('M22 10 35 6q14 6 2 17l-15-1Z', mint) + line('M26 20q11-10 13-9', teal, 2.6);
export const pets = [
  [
    'dog-liver',
    'Leber-Hundekuchen|Liver dog biscuits|hundekuchen leber|hundekekse leber|hundekuchen mit leber|hundekeks leber|liver dog treats|dog biscuits liver',
    at(24, 22, .86, bone(wood), -30) + at(32, 32, .54, paw(brown)),
  ],
  [
    'pig-ears',
    'Schweineohren|Pig ears|schweineohr|schweineohren hund|kausnack schweineohr|getrocknete schweineohren|pig ear|pig ears for dogs',
    path('M7 39Q-2 18 30 5q16 4 10 18l-6 15q-5 9-27 1Z', tan) +
    path('M14 30q2-9 12-15 9-3 6 6l-7 12Z', wood) + at(33, 34, .43, paw(rust)),
    8,
  ],
  [
    'pet-food',
    'tierfutter|pet food|futter|haustierfutter|tierbedarf futter|futtersack',
    sack(tan, coral, paw(cream)),
    -7,
  ],
  [
    'dog-food',
    'hundefutter|dog food|hunde futter|hundefutter trocken|hunde trockenfutter|trockenfutter hund|dry dog food|hundetrockenfutter|welpenfutter|puppy food|dog kibble|pedigree',
    sack(straw, blue, puppy),
    5,
  ],
  [
    'cat-food',
    'katzenfutter|cat food|katzen futter|katzenfutter nass|nassfutter katze|katzennassfutter|kittenfutter|whiskas|felix katzenfutter|sheba|kitten food|wet cat food',
    can(lavender, kitten(cream)),
    -11,
  ],
  [
    'dry-cat-food',
    'katzentrockenfutter|dry cat food|trockenfutter katze|katzenfutter trocken|katzen trockenfutter|cat kibble|kitten kibble',
    sack(lavender, plum, kitten(orange)),
    7,
  ],
  [
    'cat-treats',
    'katzensnack|cat treats|katzensnacks|katzenleckerlis|katzenleckerli|leckerlis katze|cat snacks|cat treat|dreamies',
    packet(cream, pink, fish),
    -9,
  ],
  [
    'treats',
    'leckerli|pet treats|leckerlis|leckerlie|leckerlies|leckerchen|trainingsleckerlis|tierleckerlis',
    tub(blush, orange, paw(brown)),
    -10,
  ],
  [
    'dog-treats',
    'hundesnack|dog treats|hundesnacks|hundeleckerli|hundeleckerlis|leckerlis hund|hundekekse|hundekeks|hundekuchen|trainingssnacks für hunde|welpenleckerlis|dog treat|dog snacks|puppy treats|dog biscuit|dog training treats|puppy training treats|training treats for dogs',
    caseBox(straw, wood, paw(brown)) + at(35, 32, .51, biscuit, 23),
    -9,
  ],
  [
    'dog-chew',
    'kauknochen|dog chew|knochen für hund|kauartikel|kaustange|kaustangen|hundeknochen|kausnack|kausnacks|kausnacks für hunde|hundekausnacks|dog bone|dog chews|chew bone|puppy chews|dog chew sticks',
    at(24, 24, .9, bone(tan), -35) + dots([[20, 27], [28, 21]], 1.6, brown),
  ],
  [
    'cat-milk',
    'katzenmilch|cat milk|kittenmilch|kätzchenmilch|kitten milk',
    carton(blush, paper, kitten(steel)),
    6,
  ],
  [
    'litter',
    'katzenstreu|cat litter|streu|klumpstreu|katzenklostreu|katzenstreu klumpend|kitty litter|cat sand|litter',
    crate(mint, teal, kitten(steel)) + at(33, 33, .52, crumbs),
    5,
  ],
  [
    'bird-feed',
    'vogelfutter|bird seed|wildvogelfutter|vogelfutter wildvögel|wellensittichfutter|bird food|birdseed|wild bird seed|vogelkörner',
    sack(cream, leaf, bird),
    -5,
  ],
  ['bird-sand', 'vogelsand|bird sand|vogelstreu|bird grit|bird cage sand', crate(tan, wood, bird), -6],
  [
    'suet',
    'meisenknödel|suet balls|meisenknödel ohne netz|futterknödel|fat balls|suet ball|bird fat balls',
    line('M24 13q-9-9 0-9 9 0 0 9') +
    dot(24, 27, 16, tan, 2.7) + dots([[15, 24], [24, 18], [30, 32], [17, 33], [34, 23]], 1.8, brown) +
    line('M11 19l21 21M19 13l20 20M12 35l21-20M20 42l18-19', green, 2.4),
    -12,
  ],
  [
    'cat-toy',
    'katzenspielzeug|cat toy|katzenangel|spielangel|spielangel für katzen|spielzeug katze|cat toys|kitten toy|cat wand|cat teaser|cat wand toy|feather wand',
    line(wand, ink, 5.6) + line(wand, straw, 2) + catToy +
    dot(28, 32, 10, pink, 2.4) + line('M20 30l15-3m-14 9 15-3', berry, 2.5),
    12,
  ],
  [
    'dog-toy',
    'hundespielzeug|dog toy|spielzeug hund|welpenspielzeug|welpen spielzeug|hundeball|hundebälle|dog toys|puppy toy|puppy toys|dog ball|dog balls',
    dot(24, 24, 18, leaf, 2.6) + line('M19 8q18 5 1 15-12 14 12 16', cream, 4.2),
    20,
  ],
  [
    'fish-food',
    'fischfutter|fish food|fischflocken|aquarienfutter|fish flakes|goldfish food',
    flask(sky, navy, fish),
    14,
  ],
  [
    'hay',
    'heu|hay|heu für kaninchen|kleintierheu|heu für meerschweinchen|wiesenheu|timothy hay|rabbit hay',
    box(6, 12, 36, 26, 4, straw) + line('M10 15l7 14m6-11 6 13m0-14 9 16m-26 0 5-8', wood, 3) +
    box(15, 9, 5, 31, 1, green) + box(28, 9, 5, 31, 1, green),
    -10,
  ],
  [
    'horse',
    'pferde|horses|spielzeugpferde|spielzeugpferd|pferd|toy horse|toy horses|horse',
    path('M17 33q-9 3-12-5l7-13 11-2 3-9 7 8q10 6 9 27H21l3-14Z', wood) +
    path('M31 10q12 4 12 25l-7-5q1-9-5-20Z', cocoa) + dot(17, 19, 2.1) + line('M10 23l7 6', coral, 3.5),
    -6,
  ],
  [
    'pet-bowl',
    'napf|pet bowl|näpfe|futternapf|futternäpfe|futterschale|futterschalen|hundenapf|hundenäpfe|katzennapf|katzennäpfe|wassernapf|wassernäpfe|wasserschale|wasserschalen|dog bowl|cat bowl|food bowl|water bowl|cat food bowl|dog food bowl|cat water bowl|dog water bowl|pet bowls|dog bowls|cat bowls|food bowls|water bowls',
    path('M10 14h28l6 20q-19 10-40 0Z', coral) + oval(24, 14, 14, 6, cream) +
    at(24, 29, .41, paw(paper)),
    6,
  ],
  [
    'lead',
    'hundeleine|dog leash|hundeleinen|leine|führleine|welpenleine|stoffleine|dog lead|fabric dog lead|fabric dog leash|puppy lead|puppy leash|leash',
    line('M32 29q3 10-7 12Q6 41 8 24 14 1 31 8q12 4 0 12l-9-3', ink, 7) +
    line('M32 29q3 10-7 12Q6 41 8 24 14 1 31 8q12 4 0 12l-9-3', teal, 3.4) +
    box(23, 24, 18, 8, 2, tan) + box(15, 13, 9, 8, 3, steel),
    10,
  ],
];
