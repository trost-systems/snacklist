import {
  at,
  berry,
  box,
  brown,
  cocoa,
  cream,
  dot,
  dots,
  gold,
  green,
  grey,
  leaf,
  line,
  orange,
  oval,
  paper,
  path,
  plum,
  red,
  slate,
  snow,
  steel,
  straw,
  tan,
  turn,
  wood,
} from './ink.mjs';

import { cherries, lemon } from './fruit.mjs';
import { apple } from './staples.mjs';
import { cake, croissant } from './pastries.mjs';
import { cookie } from './snacks.mjs';
const tart = (crust, filling) =>
  path('M5 22h38l-5 13q-13 9-28 0Z', crust) + oval(24, 22, 19, 10, crust, 2.4) +
  oval(24, 22, 14.6, 6.2, filling, 2) + line('M16 32l1 5m7-3v4m8-6-1 5', brown);
const lattice = line('M14 18l11 9m-3-11 12 10m-3-9 5 5m-8-6-12 10m19-8-10 10', tan, 3);
const icing = path('M6 22Q7 7 19 9 23 0 34 10q8 6 8 12H30l-1 8q-5 4-6-6l-7-2Z', paper, 2.3);
const side = (shade) =>
  box(6, 16, 36, 23, 4, shade) + path('M6 21 16 9h26L32 21Z', tan) + line('M6 28h26l10-9M32 21v17');
const dish = (colour) =>
  path('M6 18h36l-4 18q-12 11-27 0Z', colour) + line('M16 24l2 13m6-12v13m8-14-2 13');
const loafTop = path('M6 22Q8 5 24 6 41 6 42 22Z', tan);
const flaky = (shade) =>
  oval(24, 16, 16, 9, shade) + dots([[13, 17], [17, 11], [23, 17], [30, 11], [34, 17]], 2, cream);
const creamLayer = path('M6 26q0-7 9-7h19q8 0 9 7l-4 8H10Z', paper) +
  line('M13 25q3-4 6 0t6 0t6 0t6 0', tan, 2.3);
const crescent =
  path('M24 7C-4 7 3 39 15 39c5 0 4-4 2-8-6-13 18-13 14 0-5 12 4 11 8 4 8-11 0-28-15-28Z', tan) +
  line('M10 26q0-16 17-15 12 2 11 15', cream, 4.2);
const tree = path('M24 4 13 19h6L9 29h7L5 39h38L32 29h6L28 19h6Z', leaf, 3);
const star = path('M24 5 31 16 43 20 33 31 34 43 24 37 10 43 13 29 4 20 17 16Z', wood);
const coconut = path('M6 35q2-9 8-13l9-15q9 8 13 15l6 12q-19 9-36 1Z', cream, 3) +
  path('M6 33Q26 38 42 33v5q-20 10-36 0Z', cocoa) +
  dots([[19, 22], [27, 16], [33, 27], [21, 29]], 1.8, brown);
export const patisserie = [
  [
    'cherry-pie',
    'Kirschkuchen|Cherry pie|cherry pies|kirsch kuchen|kirschstreuselkuchen|kirschstreusel|kirschkuchen mit streuseln|kirschkuchen vom blech|kirsch pie|kirschtarte|cherry tart|cherry tarts|cherry cake|cherry crumble',
    tart(wood, berry) + lattice + at(28, 13, .54, cherries, 8),
    -5,
  ],
  [
    'apple-pie',
    'Apfelkuchen|Apple pie|apfel kuchen|apple cake|apfelkuchen vom blech|apfeltarte|gedeckter apfelkuchen|apfelstreusel|apfelstreuselkuchen|apple crumble|apple pie slices|apple tart|apple pies|apple tarts',
    cake(wood, straw, tan) + dots([[11, 26], [22, 27], [18, 33], [27, 34]], 2.2, cream) +
    at(27, 16, .47, apple(leaf)),
    -8,
  ],
  [
    'plum-cake',
    'Pflaumenkuchen|Plum cake|pflaumen kuchen|pflaumendatschi|zwetschgendatschi|zwetschkenkuchen|zwetschgenkuchen|zwetschgenkuchen vom blech|plum tart|plum pie',
    side(wood) +
    [[12, 21], [22, 21], [32, 21], [20, 12], [30, 12], [39, 12]].map(([x, y]) =>
      oval(x, y, 4.3, 6, plum, 1.9)
    ).join(''),
    6,
  ],
  [
    'black-forest',
    'Schwarzwälder Kirschtorte|Black Forest cake|schwarzwälder|schwarzwälderkirschtorte|schwarzwälder torte|black forest gateau|black forest gâteau|black forest cherry cake',
    cake(cocoa, cocoa, paper) + line('M7 29h22', paper, 4) +
    dots([[13, 19], [38, 16], [23, 33]], 2.1, berry) + at(24, 15, .46, cherries, -18),
    -6,
  ],
  [
    'chocolate-cake',
    'Schokoladenkuchen|Chocolate cake|schokokuchen|schoko kuchen|schokoladentorte|schokotorte|schoko schnitten|schokoladen kuchen|schokoladen kuchen mit glasur|chocolate fudge cake|choc cake|chocolate layer cake',
    side(brown) + path('M6 22 17 9h25v10l-5 4Q29 19 29 28q-6 7-7-4l-10-2q-4 9-6 0Z', cocoa) +
    line('M15 17l5-5m5 5 6-5', tan, 2.8),
    6,
  ],
  [
    'sachertorte',
    'Sachertorte|Sacher torte|sacher torte|sacher|sachertorten|sachertorte wien|sacher cake',
    cake(cocoa, brown, cocoa) + line('M7 30h23', orange, 3) + dot(26, 16, 7, brown, 1.9) +
    line('M29 12q-8 0-3 4t-4 4', tan, 2),
    -7,
  ],
  [
    'lemon-loaf',
    'Zitronenkuchen|Lemon cake|zitronen kuchen|zitronenblechkuchen|zitronenkuchen mit glasur|zitronen kastenkuchen|lemon drizzle|lemon drizzle cake|lemon loaf|lemon pound cake',
    side(straw) + path('M6 20l10-8h26l-8 9h-5q0 12-6 5l-1-4H6Z', paper) + at(22, 12, .55, lemon, -11),
    -5,
  ],
  [
    'lemon-tart',
    'Zitronentarte|Lemon tart|zitronen tarte|zitronentörtchen|lemon pie|lemon curd tart|lemon tarts',
    tart(tan, straw) + at(27, 16, .47, lemon, -22) + line('M12 23q4-6 12-5', paper, 2.8),
    7,
  ],
  [
    'flan',
    'Karamellpudding|Crème caramel|creme caramel|créme caramel|crème caramel|flan|flan caramel|karamell pudding|caramel custard|caramel flan|caramel pudding',
    oval(24, 34, 20, 7, paper) + path('M12 12h24l5 22q-18 9-34 0Z', straw) +
    line('M14 32l2-11m7 13V22', cream, 4) +
    oval(24, 13, 12, 6, brown, 2.4) + path('M28 17v9q4 5 6-1v-9Z', brown, 0),
    -5,
  ],
  [
    'burnt-cream',
    'Crème brûlée|Crème brûlée|creme brulee|creme brûlée|crème brulee|creme brulée|gebrannte creme|burnt cream',
    dish(snow) + oval(24, 18, 18, 9, wood) +
    dots([[23, 14], [16, 19], [32, 21], [26, 22], [35, 15]], 2, brown) + line('M8 11 35 6', steel, 3.8) +
    oval(37, 6, 5, 3, steel, 2),
    5,
  ],
  [
    'nut-cake',
    'Nusskuchen|Nut cake|nuss kuchen|haselnusskuchen|walnusskuchen|nusszopf|haselnuss kuchen|hazelnut cake|walnut cake',
    side(tan) + dots([[13, 24], [19, 32], [28, 25], [37, 30]], 2.4, brown) + oval(20, 14, 9, 7, wood) +
    line('M20 20q4-7 0-12m-5 3-1 6m12-6-1 6'),
    -8,
  ],
  [
    'butter-cake',
    'Butterkuchen|Butter cake|zuckerkuchen|butter kuchen|mandelbutterkuchen|hamburger butterkuchen|butter sheet cake',
    box(6, 19, 36, 17, 3, tan) + path('M6 23 13 11h29l-7 12Z', gold) +
    line('M35 23v12M8 27h25', brown, 2.7) +
    dots([[14, 19], [20, 15], [27, 20], [35, 15]], 2.7, cream, 1.6),
    7,
  ],
  [
    'poppy-cake',
    'Mohnkuchen|Poppy seed cake|mohnstreusel|mohnstreuselkuchen|mohn kuchen|mohnschnitte|poppyseed cake|poppy seed slice',
    side(wood) + box(6, 21, 26, 13, 1, slate) +
    dots([[10, 26], [16, 29], [25, 25], [18, 24], [28, 31]], 1.7, grey) +
    dots([[16, 15], [25, 16], [36, 12]], 2.4, tan, 1.8),
    7,
  ],
  [
    'bee-sting',
    'Bienenstich|Bee sting cake|bienenstichkuchen|bienenstich kuchen|bienenstich torte|bienestich|bienenstich cake|bee sting slice',
    oval(24, 32, 18, 9, wood) + creamLayer + flaky(gold),
    -5,
  ],
  [
    'ring-cake',
    'Gugelhupf|Bundt cake|gugelhopf|guglhupf|napfkuchen|rodonkuchen|bundt|bundt cakes',
    path('M11 14Q23 3 37 14l6 20q-4 5-11 4t-14 3Q7 39 5 33Z', wood) +
    line('M13 35l4-16m6 19V20m12 15-5-16', brown, 4) + oval(24, 14, 13, 7, cream) +
    oval(24, 14, 6, 3, brown, 2),
    5,
  ],
  [
    'puff',
    'Windbeutel|Cream puff|windbeutelchen|mini windbeutel|profiteroles|profiterole|cream puffs|choux bun|choux buns',
    oval(24, 32, 16, 8, wood) + creamLayer +
    path('M5 22Q5 14 13 13C14 3 30 4 32 11Q43 10 43 22Z', tan) + line('M14 14 11 18m19-6 5 6'),
    -8,
  ],
  [
    'almond-crescent',
    'Mandelcroissant|Almond croissant|mandelcroissants|mandel croissant|mandel croissants|almond croissants',
    croissant + line('M14 22q7-11 19 0', paper, 5) +
    dots([[17, 15], [22, 22], [27, 13], [32, 18]], 2.5, tan, 1.9),
    8,
  ],
  [
    'french-toast',
    'Arme Ritter|French toast|armer ritter|french toast sticks|eggy bread|poor knights',
    turn(12, box(8, 15, 32, 25, 5, wood)) +
    turn(
      -12,
      box(7, 9, 33, 26, 6, gold) + box(11, 12, 25, 19, 5, tan, 1.8) +
        box(18, 16, 12, 10, 2, straw),
    ) + line('M11 18q12-9 21 2t-18 6', brown, 2.5),
  ],
  [
    'panettone',
    'Panettone|Panettone|panetone|pannetone|panettoni|weihnachts panettone|italienischer weihnachtskuchen|italian christmas bread',
    box(9, 18, 30, 24, 3, wood) + line('M14 27v11m7-9v9m7-11v11m6-12v12', tan, 3.6) + loafTop +
    dots([[14, 19], [22, 12], [29, 18], [36, 17]], 2.3, cocoa),
    -7,
  ],
  [
    'fruitcake',
    'Früchtekuchen|Fruitcake|früchtebrot|früchtekuchen englisch|kletzenbrot|fruit cake|christmas cake|christmas fruit cake|fruit bread',
    side(brown) + dots([[11, 26], [22, 34], [28, 23], [38, 31]], 2.8, red, 1.3) +
    dots([[15, 33], [21, 24], [29, 31]], 2.3, leaf) + line('M11 17h21l5-5', paper, 3),
    -5,
  ],
  [
    'christmas-pudding',
    'Weihnachtspudding|Christmas pudding|plumpudding|plum pudding|englischer weihnachtspudding|figgy pudding|christmas pud',
    oval(24, 36, 19, 6, cream) + path('M7 33q1-23 17-23t17 23q-15 10-34 0Z', brown) +
    at(24, 22, .84, icing) +
    path('M25 12 11 6l4 10Z', green) + dots([[26, 10], [31, 8], [33, 14]], 3.8, red, 1.8),
    5,
  ],
  [
    'gingerbread-house',
    'Lebkuchenhaus|Gingerbread house|lebkuchen haus|lebkuchenhäuser|knusperhäuschen|hexenhäuschen|lebkuchenhaus bausatz|gingerbread house kit|gingerbread houses',
    box(10, 18, 28, 23, 1, wood) + path('M5 23 24 4 43 23l-5 2-14-12-14 12Z', paper) +
    box(19, 28, 10, 13, 3, cocoa) + dots([[14, 27], [34, 27], [24, 21]], 2.8, red, 1.9),
    -6,
  ],
  [
    'vanilla-crescents',
    'Vanillekipferl|Vanilla crescents|vanille kipferl|vanille kippferl|vanillekipferln|vanillehörnchen|vanillekipferl kekse|kipferl|vanilla crescent cookies|vanilla crescent biscuits|vanillekipfel',
    crescent + dots([[17, 14], [12, 21], [24, 13], [33, 20], [36, 27]], 1.7, paper),
    -19,
  ],
  [
    'cinnamon-stars',
    'Zimtsterne|Cinnamon stars|zimtstern|zimt sterne|zimt stern|zimtsterne kekse|cinnamon star cookies|cinnamon star biscuits',
    at(29, 20, .78, star, 32) +
    at(
      18,
      28,
      .76,
      star +
        at(24, 24, .75, path('M24 5 31 16 43 20 33 31 34 43 24 37 10 43 13 29 4 20 17 16Z', paper, 1.6)),
      7,
    ),
  ],
  [
    'christmas-cookies',
    'Weihnachtsplätzchen|Christmas cookies|weihnachtsgebäck|weihnachtskekse|weihnachts plätzchen|weihnachtskeks|christmas biscuits|xmas cookies|holiday cookies',
    at(30, 18, .75, cookie(wood), 17) + at(16, 28, .67, star, -8) + at(30, 30, .61, tree, 15),
  ],
  [
    'coconut-macaroons',
    'Kokosmakronen|Coconut macaroons|kokosmakrone|kokos makronen|coconut macaroon|macaroons',
    at(26, 17, .63, coconut, -16) + at(32, 31, .61, coconut, 12) + at(15, 30, .68, coconut, 3),
  ],
];
