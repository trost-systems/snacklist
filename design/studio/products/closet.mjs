import {
  at,
  berry,
  blue,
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
  straw,
  teal,
  violet,
  wood,
} from './ink.mjs';

import { heart, wave } from './vessels.mjs';
const sock = (colour, trim) =>
  path('M17 4h19v23q0 9-9 12l-9 3Q6 46 5 35q-1-5 5-8l7-3Z', colour) +
  box(15, 4, 23, 8, 2, trim) + path('M28 37q-6-10 8-12-1 9-8 12Z', trim, 2) + line('M9 29q9 0 9 13');
const boot = (colour, trim, sole = paper) =>
  path('M8 9h17l2 13q3 3 10 5 6 1 5 9H8Z', colour) +
  box(7, 6, 20, 7, 2, trim) + box(6, 34, 37, 5, 2, sole);
const top = (colour) =>
  path('M15 7h18l10 10-7 8-4-3v20H15V22l-5 3-6-9Z', colour) +
  path('M17 7q8 17 14 0Z', paper);
const shorts = (colour, band) =>
  path('M9 9h30l4 28-14 3-5-13-5 13-14-3Z', colour) + box(8, 7, 32, 8, 2, band);
const shoe = (colour, trim) =>
  path('M6 17q5-2 9 3l8-8 9 9q11 0 11 11H5Z', colour) +
  box(5, 30, 38, 7, 3, paper) + line('M27 17l-5 5m10-1-4 5') +
  path('M6 19q8 3 9 11H5Z', trim);
const hat = (colour) =>
  path('M7 30Q5 9 24 9t17 21Z', colour) +
  path('M6 28h36v10H6Z', paper) + line('M13 30v5m8-5v5m8-5v5m6-5v5', ink, 1.8);
export const closet = [
  [
    'socks',
    'Socken|Socks|sockenpaar|socke|sock|strümpfe|strumpf|stockings|paar socken',
    at(23, 22, .86, sock(mint, teal), -11) + at(29, 27, .82, sock(paper, coral), 13),
  ],
  [
    'sports-socks',
    'Sportsocken|sports socks|socken weiß|weiße socken|tennissocken|white socks|trainer socks|ankle socks|sneakersocken',
    sock(paper, blue) + line('M18 17h17', navy, 3),
    13,
  ],
  [
    'tights',
    'Strumpfhose|Tights|strumpfhosen|nylonstrumpfhose|pantyhose|nylons',
    path('M16 5h25v28q0 9-7 9h-5q-7-1-3-7l5-3-1-12-6 15q-3 6-14 3-10-4-3-10h8Z', violet) +
    box(15, 5, 27, 6, 2, plum),
    6,
  ],
  [
    'trainers',
    'Turnschuhe|Trainers|laufschuhe|sportschuhe|turnschuh|trainer|sneaker|sneakers|running shoes|gym shoes|tennis shoes',
    shoe(blue, navy),
    -14,
  ],
  [
    'shoes',
    'Schuhe|Shoes|schuh|shoe|lederschuhe|halbschuhe|dress shoes|leather shoes',
    path('M5 15Q17 23 23 12l9 10q11 1 11 11H5Z', wood) +
    path('M5 31h38q1 6-9 6H21l-5-2v3H5Z', brown) + line('M28 18q-6 1-7 7M7 21q7 2 7 9'),
    9,
  ],
  [
    'slippers',
    'Hausschuhe|slippers|hausschuh|pantoffeln|pantoffel|puschen|patschen|house shoes|slipper',
    path('M5 27q1-7 14-4l14 3q11 0 11 6t-22 4Q4 35 5 27Z', cream) +
    path('M17 26Q14 14 26 12q14-3 18 18-11 8-27-4Z', coral) +
    path('M16 15q6-8 13-4-10 5-6 18l-7-1q-5-4 0-13Z', paper),
    -10,
  ],
  [
    'ice-skates',
    'Schlittschuhe|Ice skates|schlittschuh|eislaufschuhe|ice skate|skates',
    at(24, 21, .92, boot(paper, blue, grey)) +
    line('M13 35v6m21-6v6M6 41h30q7 0 7-6M15 15h9m-9 5h10', ink, 2.8),
    -9,
  ],
  [
    'rain-boots',
    'Gummistiefel|Rain boots|regenstiefel|wellies|wellington boots|gumboots',
    boot(gold, leaf, green) + dot(15, 20, 2, paper) + dot(21, 26, 2, paper) + dot(12, 30, 2, paper),
    8,
  ],
  [
    'flip-flops',
    'Badelatschen|Flip-flops|flipflops|flip flops|badeschuhe|badeschlappen|zehentrenner|thongs',
    at(14, 22, .93, box(15, 5, 18, 38, 8, mint) + line('M16 24l8-10 8 10m-8-10v-4'), -12) +
    at(34, 26, .93, box(15, 5, 18, 38, 8, teal) + line('M16 24l8-10 8 10m-8-10v-4'), 14),
  ],
  [
    'swim-trunks',
    'Badehose|Swim trunks|badehosen|badeshorts|schwimmhose|schwimmshorts|swimming trunks|board shorts|swim shorts|bathing trunks',
    shorts(blue, teal) + line('M24 15l-5 6m5-6 4 6') + at(35, 30, .25, wave(paper)),
    9,
  ],
  [
    'shorts',
    'Shorts|Shorts|kurze hose|kurze hosen|sporthose|sportshorts|running shorts|jeansshorts|jeans shorts',
    shorts(leaf, paper) + line('M15 16q-1 7-7 7m24-7q1 7 8 7'),
    -9,
  ],
  [
    'briefs',
    'Unterhose|Underwear|unterhosen|unterwäsche|slips|slip|schlüpfer|briefs|underpants|undies|knickers|unterhöschen',
    path('M4 13h40l-3 10Q30 24 28 37h-8Q18 24 7 23Z', pink) +
    path('M4 11h40l-1 7H5Z', berry) + at(24, 26, .24, heart(paper)),
    7,
  ],
  [
    'boxers',
    'Boxershorts|Boxers|boxershort|boxer|boxershorts herren|boxer shorts|boxer briefs',
    shorts(navy, sky) + path('M18 16h12v8q-5 9-12 0Z', blue) + dot(24, 20),
    -6,
  ],
  [
    'bathing-suit',
    'Badeanzug|Swimsuit|badeanzüge|schwimmanzug|schwimmanzüge|swimming costume|bathing suit',
    path('M7 7 14 5q2 13 10 13T34 5l7 2q-10 16-2 23L24 43 9 30q8-14-2-23Z', coral) +
    line('M15 24h18m-18 5h18', paper, 3),
    -10,
  ],
  [
    'goggles',
    'Taucherbrille|Diving mask|taucherbrillen|schnorchelbrille|diving goggles|snorkeling mask|snorkelling mask|scuba mask',
    box(4, 11, 40, 25, 9, gold) +
    path('M10 19q0-3 4-3h20q4 0 4 4v5q0 8-10 5l-4-5-4 5q-10 4-10-5Z', sky) +
    path('M17 38q7-24 14 0Z', orange) + line('M15 23l3-3m12 4 4-4', paper, 2.6),
    8,
  ],
  [
    'swim-goggles',
    'Schwimmbrille|Swim goggles|schwimmbrillen|swimming goggles|swim glasses',
    line('M5 22q16-10 38 0', teal, 3.8) + line('M16 24q8-10 16 0') +
    oval(13, 25, 9, 10, sky) + oval(35, 25, 9, 10, sky) + line('M10 24l4-4m18 4 4-4', paper, 3),
    -11,
  ],
  [
    'shirt',
    'T-Shirt|T-shirt|tshirt|t shirts|tshirts|t shirt|shirts|shirt|tee shirt|t shirt weiß|white t shirt',
    top(cream) + at(27, 22, .22, heart(red)),
    8,
  ],
  [
    'blouse',
    'Hemd|Button-up shirt|herrenhemd|hemden|bluse|blusen|blouse|button down shirt|dress shirt',
    path('M13 8h22l7 21-7 3-3-8v17H16V24l-3 8-7-3Z', sky) +
    path('M13 8 18 5l6 8 6-8 5 3-6 10-5-5-5 5Z', paper) + line('M24 13v28') + dots([[28, 23], [28, 31]]),
    -6,
  ],
  [
    'sweater',
    'Pullover|Sweater|pulli|pullis|sweaters|jumper|pullover kinder|sweatshirt',
    path('M14 9h20q5 4 8 23l-8 3-2-9v14H16V26l-2 9-8-3Q9 12 14 9Z', violet) +
    path('M16 9Q24 22 32 9Z', paper) + line('M18 25h12m-12 5h12', lavender, 3) + line('M17 36h14'),
    7,
  ],
  [
    'blazer',
    'Sakko|Blazer|sakkos|jackett|anzugjacke|suit jacket|sports jacket',
    path('M12 9 19 6h10l8 3 5 28-9 1v4H14v-4l-8-1Z', navy) +
    path('M17 6h14l-7 21Z', paper) + line('M24 27 14 14l4-1-4-5m10 19 10-13-4-1 4-5M24 27v14') +
    dot(20, 32, 1.5, paper),
    -6,
  ],
  [
    'coat',
    'Jacke|Jacket|jacken|winterjacke|kinderjacke|daunenjacke|mantel|wintermantel|coat|winter coat|puffer jacket',
    path('M16 15Q6 4 23 4t10 11q6 0 10 20l-8 3-2-8v12H15V30l-2 8-8-3q3-20 11-20Z', leaf) +
    line('M15 15q8 6 18 0M24 18v23M15 26h18m-18 7h18'),
    5,
  ],
  [
    'jeans',
    'Jeans|Jeans|hose|jeanshose|hosen|pants|trousers|blue jeans',
    path('M12 5h24l4 37H28l-4-20-4 20H8Z', blue) +
    box(12, 5, 24, 7, 1, navy) + line('M12 20q8 0 8-8m8 0q1 8 8 8') + dot(24, 8, 1.4, paper),
    8,
  ],
  [
    'belt',
    'Gürtel|Belt|gürtel herren|ledergürtel|leather belt|belts',
    oval(24, 18, 18, 10, brown) + oval(24, 18, 12, 5, cream) +
    path('M6 18q19 15 36 0v13q-16 16-36 0Z', wood) + dots([[11, 28], [16, 30]]) +
    box(23, 23, 13, 16, 2, gold) + box(26, 26, 7, 10, 1, wood, 1.8) + line('M26 31h4'),
    -12,
  ],
  [
    'beanie',
    'Mütze|Beanie|mützen|wollmütze|wintermütze|bommelmütze|knit hat|winter hat|woolly hat',
    at(24, 27, .95, hat(red)) + dot(24, 9, 5, cream, 2.5),
    12,
  ],
  [
    'cap',
    'Kappe|Baseball cap|basecap|baseballcap|schirmmütze|cap|baseball hat',
    path('M6 27Q4 10 20 9q15 0 15 19Z', teal) + path('M18 26h16q13 8 8 12Z', mint) +
    line('M11 25q0-12 9-16') + dot(19, 9, 2, straw, 2),
    -9,
  ],
  [
    'scarf',
    'Schal|Scarf|schals|halstuch|schlauchschal|schlafschal|scarves|winter scarf',
    path('M8 19Q4 5 24 6t16 13Z', berry) + box(12, 18, 10, 22, 2, pink) +
    path('M9 12q15 8 30 0l2 10q-8 6-16 3L7 22Z', coral) + box(25, 21, 10, 21, 2, coral) +
    line('M14 35h6m7 1h6M14 41v2m6-2v2m7-1v2m6-2v2', ink, 2),
    7,
  ],
  [
    'sunglasses',
    'Sonnenbrille|Sunglasses|sonnenbrillen|sun glasses|shades',
    line('M4 16h40M17 22q7-6 14 0', ink, 3.2) +
    path('M5 16h16q1 19-9 17-8 0-7-17Zm22 0h16q0 17-7 17-10 2-9-17Z', slate) +
    line('M10 23l3-3m18 4 4-4', paper, 2.2),
    11,
  ],
  [
    'umbrella',
    'Regenschirm|Umbrella|schirm|regenschirme|taschenschirm|umbrellas|rain umbrella',
    line('M24 5v32q0 6 5 6t5-6', ink, 3) +
    path('M5 25Q5 8 24 8t19 17q-7-5-13 0-6-5-12 0-6-5-13 0Z', blue) +
    path('M18 25Q18 13 24 8q6 5 6 17-6-5-12 0Z', sky),
    -16,
  ],
];
