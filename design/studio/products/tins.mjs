import {
  at,
  berry,
  blue,
  blush,
  brown,
  cream,
  dot,
  dots,
  gold,
  green,
  grey,
  ink,
  leaf,
  lime,
  line,
  navy,
  olive,
  orange,
  oval,
  paper,
  path,
  red,
  rust,
  sky,
  slate,
  steel,
  straw,
  tan,
  teal,
  turn,
  wood,
} from './ink.mjs';

import {
  bowl,
  carton,
  caseBox,
  grain,
  jar,
  packet,
  pot,
  sack,
  sun,
  tin,
  tray,
  tube,
} from './vessels.mjs';
import { cabbage } from './greens.mjs';
import { herb } from './herbs.mjs';
import { corn, onion, pepper, potato } from './vegetables.mjs';
import { coconut, pineapple } from './fruit.mjs';
import { dip, drumstick, fish, salad } from './deli.mjs';
import { meat } from './cuts.mjs';
import { chunk } from './cheeses.mjs';

export const tomato = dot(24, 27, 17, red, 3.8) +
  path('M7 6 21 9l4-7 4 7 11-2-10 9 2 6-10-6-10 5 4-9Z', leaf, 3.1) + line('M14 28l2-4', blush, 3.5);
export const bean = (colour = berry) =>
  path('M7 29C-3 6 36-9 43 23q2 18-12 20-7 1-8-12-10 9-16-2Z', colour, 3.6) +
  line('M12 19q1-5 9-7', cream, 3.7);
export const peas = (body = leaf) => dots([[12, 21], [25, 11], [36, 25], [20, 35]], 9, body, 3.2);
export const pickle = path('M14 4C-8 9 14 43 30 43c11 0 16-11 7-17Q26 19 23 9q-3-7-9-5Z', leaf, 3.3) +
  line('M12 12q-1 6 6 13', lime, 4) + dots([[19, 15], [24, 24], [31, 34]], 2.2, green);
export const soup = (colour, mark) =>
  bowl(teal, colour) + at(24, 22, .55, mark) +
  line('M16 12q-4-4 0-7m8 7q-4-3 0-7m8 7q-4-3 0-7', brown, 2.4);
const ladle = line('M28 22 41 6', ink, 6.1) + line('M28 22 41 6', grey, 2.6);
const coarse = (colour) => dots([[13, 17], [24, 17], [36, 17], [18, 30], [31, 30]], 6, colour, 2.6);
const lentil = (colour) =>
  [0, 1, 2].map((n) => turn(-24 + n * 14, oval(24 + (n - 1) * 3, 14 + n * 10, 13, 7, colour, 3))).join(
    '',
  );
const cubes = path('M6 4h16v16H6Zm20 2h16v16H26ZM12 25h19v16H12Z', red, 3.2);
const powder = (cap, band) => caseBox(straw, cap, band) + at(34, 30, .49, chunk(wood, tan, cream));
export const tins = [
  [
    'canned-food',
    'konserve|canned food|konserven|dose|tin of food|canned goods',
    tin(grey, straw, grain(green)),
    -8,
  ],
  [
    'canned-corn',
    'mais|canned corn|dosenmais|mais dose|mais aus der dose|sweetcorn|sweet corn|corn',
    tin(gold, leaf, corn),
    -10,
  ],
  [
    'sweetcorn',
    'zuckermais|sweetcorn kernels|maiskörner|corn kernels',
    tin(green, cream, coarse(gold)),
    6,
  ],
  [
    'canned-fruit',
    'dosenobst|canned fruit|tinned fruit|obstkonserve|fruchtcocktail|obstsalat aus der dose',
    tin(gold, sky, pineapple),
    -8,
  ],
  [
    'coconut-milk',
    'kokosmilch|coconut milk|kokos milch|kokoscreme|coconut cream',
    tin(paper, teal, coconut),
    6,
  ],
  ['baked-beans', 'baked beans|baked beans|bohnen in tomatensauce', tin(red, teal, bean(tan)), -9],
  [
    'kidney-beans',
    'kidneybohnen|kidney beans|kidney bohnen|kidneybohne|rote bohnen|red kidney beans',
    tin(berry, paper, bean(berry)),
    8,
  ],
  ['black-beans', 'schwarze bohnen|black beans|schwarzbohnen', tin(slate, straw, bean(slate)), -7],
  [
    'white-beans',
    'weiße bohnen|white beans|cannellini beans|butter beans|haricot beans',
    tin(cream, navy, bean(paper)),
    7,
  ],
  [
    'chickpeas',
    'kichererbsen|chickpeas|kichererbse|kicher erbsen|chick peas|garbanzo beans',
    tin(cream, orange, peas(tan)),
    -5,
  ],
  [
    'lentils',
    'linsen|lentils|grüne linsen|brown lentils|green lentils|berglinsen|belugalinsen|pardinalinsen',
    sack(cream, green, lentil(olive)),
    -10,
  ],
  [
    'plate-lentils',
    'tellerlinsen|large brown lentils|tellerlinse|braune linsen',
    packet(straw, wood, lentil(brown)),
    7,
  ],
  [
    'red-lentils',
    'rote linsen|red lentils|linsen rot|red split lentils',
    sack(blush, red, lentil(orange)),
    6,
  ],
  [
    'split-peas',
    'schälerbsen|split peas|löffelerbsen|getrocknete erbsen|dried peas',
    packet(lime, olive, peas(green)),
    -7,
  ],
  ['mushy-peas', 'erbsenpüree|mushy peas|erbsenmus', tin(leaf, green, peas(lime)), 6],
  [
    'whole-tomatoes',
    'dosentomaten|canned tomatoes|tinned tomatoes|tomaten in der dose|geschälte tomaten|tomaten aus der dose|tomaten dose|dosen tomaten|tinned plum tomatoes',
    tin(red, cream, tomato),
    -8,
  ],
  [
    'chopped-tomatoes',
    'stückige tomaten|chopped tomatoes|gehackte tomaten|tomatenstücke|tomaten gehackt|tomaten stückig|diced tomatoes',
    tin(orange, paper, cubes),
    9,
  ],
  [
    'passata',
    'passierte tomaten|passata|tomaten passiert|passata di pomodoro|crushed tomatoes|strained tomatoes',
    carton(red, cream, tomato),
    -9,
  ],
  [
    'pizza-tomatoes',
    'pizzatomaten|pizza tomatoes|pizzasoße|pizzasauce|pizza sauce',
    tin(
      red,
      green,
      path('M6 7h36L24 42Z', straw, 3.7) + dots([[18, 16], [29, 14], [24, 25]], 4, red, 2.2),
    ),
    6,
  ],
  [
    'sun-dried-tomatoes',
    'getrocknete tomaten|sun dried tomatoes|sonnengetrocknete tomaten|tomaten getrocknet|tomaten in öl|sundried tomatoes',
    jar(rust, gold, tomato) + at(34, 13, .4, sun()),
    -9,
  ],
  [
    'tomato-paste',
    'tomatenmark|tomato paste|tomatenkonzentrat|tomaten mark|tomato purée|tomato puree',
    at(25, 25, .92, tube(red, green, tomato), -10),
  ],
  [
    'roasted-peppers',
    'geröstete paprika|roasted red peppers|paprika im glas|grillpaprika',
    jar(red, gold, pepper()),
    8,
  ],
  [
    'pickles',
    'gewürzgurken|pickles|gewürzgurke|saure gurken|essiggurken|saure gurke|essiggurke|eingelegte gurken|gurken im glas|gherkins|gherkin|pickle|dill pickles',
    jar(leaf, green, pickle),
    -7,
  ],
  [
    'cornichons',
    'cornichons|cornichons|cocktailgurken|cornichon',
    jar(olive, orange, at(15, 21, .78, pickle) + at(33, 22, .78, pickle)),
    7,
  ],
  ['capers', 'kapern|capers|kaper|kapernäpfel', jar(olive, green, peas(olive)), 7],
  [
    'silver-onions',
    'silberzwiebeln|pickled onions|silberzwiebel|pearl onions',
    jar(cream, red, onion(paper)),
    -8,
  ],
  ['sauerkraut', 'sauerkraut|sauerkraut|weinsauerkraut', jar(straw, green, cabbage()), 8],
  [
    'fried-onions',
    'röstzwiebeln|crispy onions|fried onions|crispy fried onions',
    pot(wood, straw, onion()),
    6,
  ],
  [
    'tuna',
    'thunfisch|tuna|tunfisch|thunfischdose|dosen thunfisch|thunfisch in öl|thunfisch im eigenen saft|canned tuna|tinned tuna|tuna fish',
    tin(blue, sky, fish(navy)),
    -10,
  ],
  [
    'sardines',
    'sardinen|sardines|sardine|ölsardinen|tinned sardines',
    tray(navy, at(24, 12, .87, fish(sky)) + at(24, 34, .87, fish(steel))),
    -9,
  ],
  [
    'anchovies',
    'sardellen|anchovies|sardelle|anchovy fillets|sardellenfilets',
    jar(brown, red, fish(grey)),
    10,
  ],
  ['soup', 'suppe|soup|suppen|tomatensuppe|tomato soup', soup(orange, grain(green)), 3],
  [
    'chicken-soup',
    'hühnersuppe|chicken soup|hühnernudelsuppe|chicken noodle soup',
    salad(straw, red, dots([[15, 18], [26, 15], [19, 12]], 2.1, green)) + at(30, 18, .66, drumstick, 85),
    -7,
  ],
  [
    'stew',
    'eintopf|stew|gemüseeintopf|vegetable stew',
    salad(
      rust,
      straw,
      at(15, 16, .47, potato) + at(28, 16, .48, bean()) +
        dots([[14, 22], [23, 11], [36, 20]], 2.4, leaf),
    ) + ladle,
    6,
  ],
  [
    'stock',
    'brühe|broth|bouillon|bruehe|stock|klare brühe|instantbrühe',
    jar(tan, red, soup(gold, grain(leaf))),
    -6,
  ],
  [
    'stock-cube',
    'brühwürfel|stock cubes|brühewürfel|bouillonwürfel|bouillon cubes|stock cube|suppenwürfel',
    powder(red, grain(green)),
    -9,
  ],
  ['stock-jar', 'fond|cooking stock|bratenfond|fonds', jar(wood, brown, grain(straw)), 7],
  [
    'vegetable-stock',
    'gemüsebrühe|vegetable stock|gemüsefond|gemüsebouillon|vegetable broth|veggie stock|gemüse brühe',
    powder(leaf, herb()),
    6,
  ],
  [
    'chicken-stock',
    'hühnerbrühe|chicken stock|geflügelbrühe|hühnerfond|chicken broth',
    powder(straw, drumstick),
    -6,
  ],
  ['beef-stock', 'rinderbrühe|beef stock|rinderfond|fleischbrühe|beef broth', powder(brown, meat()), 7],
  [
    'mashed-potatoes',
    'püree|mashed potatoes|kartoffelpüree|kartoffelbrei|kartoffelstampf|mash|mashed potato',
    dip(cream, leaf) + at(30, 16, .42, potato),
    -7,
  ],
];
