// Keep the familiar product keys for the first 15 masters. Reserve the
// white drop for dairy. Give oat milk a grain ear of its own.
import { libraryArt } from '../review/product-art.mjs';
import { pantry } from '../web/pantry/drawings.mjs';
import {
  at,
  blue,
  blush,
  box,
  brown,
  cream,
  dot,
  dots,
  gold,
  leaf,
  line,
  mint,
  olive,
  orange,
  oval,
  paper,
  path,
  pink,
  red,
  sky,
  slate,
  straw,
  tan,
  teal,
  turn,
  wood,
} from './ink.mjs';

const masters = libraryArt();
function original(id, names) {
  const file = (id === 'tomatoes' ? 'tomato' : id) + '.svg';
  const svg = masters['groceries/' + file];
  return [id, names, svg];
}

export const essentials = [
  original('banana', 'banane|bananas|banana|bananen'),
  original('milk', 'milch|milk|fresh milk|kuhmilch|frischmilch|dairy milk|cows milk'),
  original('bread', 'brot|bread|brote|loaf of bread|loaves of bread|white bread|weißbrot|weissbrote'),
  original('cheese', 'mozzarella|mozzarella cheese'),
  original('basil', 'basilikum|basil|fresh basil'),
  original('pasta', 'spaghetti|spaghetti|spagetti'),
  original('dough', 'pizzateig|pizza dough'),
  original('eggs', 'ei|eggs|egg|eier'),
  original('flour', 'mehl|flour|weizenmehl|plain flour|all purpose flour'),
  original('salt', 'salz|salt|tafelsalz|table salt|speisesalz'),
  original(
    'oil',
    'olivenöl|olive oil|extra virgin olive oil|olivenöl extra vergine|olivenöl aus kalamata|kalamata olive oil',
  ),
  original('olives', 'oliven|olives|olive|pitted olives|grüne oliven|green olives'),
  original(
    'paste',
    'zahnpasta|toothpaste|zahnpaste|zahncreme|tooth paste|aronal|blend a med|blendamed|colgate|elmex|elmex zahnpasta|signal|sensodyne|zahnpasta sensitiv|zahncreme sensitiv|zahnpasta elmex',
  ),
  original('tomatoes', 'tomate|tomatoes|tomaten|tomato'),
  original('yogurt', 'joghurt|yogurt|yoghurt|jogurt|naturjoghurt|plain yogurt'),
  ['apple', 'apfel|apple|äpfel|apples', pantry.apple],
  ['carrots', 'karotte|carrots|karotten|möhre|möhren|mohrrübe|rüebli', pantry.carrots],
  ['rice', 'reis|rice|white rice', pantry.rice],
  ['butter', 'butter', pantry.butter],
  ['coffee', 'kaffee|coffee|ground coffee|kaffeepulver', pantry.coffee],
  ['oats', 'haferflocken|oats|hafer|oat|rolled oats|oat flakes', pantry.oats],
  ['pepper', 'pfeffer|pepper|schwarzer pfeffer|black pepper', pantry.pepper],
  [
    'shampoo',
    'shampoo|hair shampoo|haarshampoo|shampoo sensitiv|shampoo ohne silikone|haarwäsche',
    pantry.shampoo,
  ],
  ['soap', 'seife|soap|bar soap|stückseife|bar of soap', pantry.soap],
  [
    'loo-roll',
    'toilettenpapier|toilet paper|klopapier|toilet roll|toilet rolls|wc papier|toilettenpapier 3 lagig|toilettenpapier 4 lagig|klopapier 3 lagig|klopapier 4 lagig|toilettenrolle|klorolle|toilettenrollen',
    pantry.paper,
  ],
  ['detergent', 'waschmittel|laundry detergent|vollwaschmittel|ariel|persil', pantry.detergent],
  ['vitamins', 'vitamin|vitamins|vitamine|vitamintabletten|multivitamin|multivitamins', pantry.vitamins],

  // A soft mint grip, four bristle sections and a sweeping neck.
  [
    'toothbrush',
    'zahnbürste|toothbrush|zahnbürsten|tooth brushes|tooth brush|toothbrushes',
    at(
      23,
      26.75,
      1,
      path('M17 7h15v9H17Z', sky) + line('M22 7v5m5-5v5') +
        path('M19 11V7q0-4-3-4t-3 4v11c0 6 6 7 6 13l-1 9q0 4 5 4t5-4v-8c0-9-9-12-9-17Z', mint) +
        line('M19 27l5-2m-5 7 7-2') + dot(23, 39),
      35,
    ),
  ],
  [
    'olive-bread',
    'olivenbrot|olive bread|olive loaf|olivenbaguette',
    path('M4 28C3 20 9 10 24 10c13 0 20 7 20 19 0 6-7 9-20 9S4 34 4 28Z', wood) +
    oval(24, 28, 19, 10, cream) + line('M15 12l-2 4m12-6-2 4m11-2-2 4', paper, 3) +
    dots([[14, 27], [24, 31], [34, 25]], 3.2, olive, 2),
    -15,
  ],
  [
    'sourdough',
    'sauerteigbrot|sourdough|sourdough bread',
    path('M4 28C4 16 15 8 25 8s19 8 19 21q0 11-20 11T4 28Z', brown) +
    path('M5 26C6 13 18 7 26 8c9 1 17 10 17 19Q28 40 5 26Z', wood) +
    path('M12 27Q16 10 34 14 22 17 12 27Z', cream, 2) +
    line('M22 27l4-1m1-5 4 1m0-5 4 1'),
    -7,
  ],
  [
    'oatmeal',
    'haferbrei|oatmeal|porridge|oat porridge|haferschleim',
    turn(28, path('M30 27V5q3-4 6 0v22Z', tan), 34, 16) +
    path('M5 23q0-7 8-7 5-9 13-4 10-1 11 7l5 4Z', cream) +
    oval(24, 23, 20, 6, tan) + path('M4 23q3 19 20 19t20-19q-17 8-40 0Z', mint) +
    line('M11 33q12 6 26 0', paper, 3) + line('M14 20l2-1m6-4 2 2m4 5h3m-12 1h2'),
  ],
  [
    'strawberry-yogurt',
    'erdbeerjoghurt|strawberry yogurt|strawberry yoghurt|erdbeer joghurt|joghurt erdbeere',
    path('M7 12h34l-5 30H12Z', blush) + box(5, 6, 38, 8, 2, pink) +
    path('M14 14h21q-2 9-5 5t-5 1q-3 6-6 0l-2-2Z', paper, 0) +
    path('M24 24c6-4 11 0 8 5-2 4-6 8-8 8s-7-5-8-8q-2-9 8-5Z', red, 2) +
    path('M18 20l5 1 2-3 2 3 4-1-2 4-10 1Z', leaf, 2) + dots([[21, 28], [27, 28], [24, 32]], 1, cream),
    5,
  ],
  [
    'toast',
    'toast|toast|toastbrot|toasted bread|sliced bread|toasts',
    path('M12 21C0 16 7 6 25 6q19 0 19 9 0 5-5 6v18H12Z', wood) +
    path('M8 24C-2 18 6 10 20 10c15 0 24 9 14 14v18H8Z', tan) +
    path('M13 21q-6-5 7-6t9 6v16H13Z', cream, 0) + line('M15 32l10-10m-3 10 4-4', wood, 3),
    -5,
  ],
  [
    'sea-salt',
    'meersalz|sea salt|flaky salt|fleur de sel',
    path('M8 13h32l-3 28H11Z', sky) + box(6, 7, 36, 7, 2, teal) +
    path('M10 28q5-7 12-1t16-2l-1 16H11Z', paper) + line('M13 34q5-4 10-1t11-1', blue, 3) +
    dots([[16, 21], [24, 19], [32, 22]], 1.45),
    -7,
  ],
  [
    'cooking-oil',
    'öl|oil|cooking oil|speiseöl|pflanzenöl|vegetable oil',
    path('M19 10h10v5q9 3 9 10v15q0 4-4 4H14q-4 0-4-4V25q0-8 9-10Z', straw) +
    box(16, 4, 16, 7, 1, gold) + box(10, 23, 28, 15, 1, paper) +
    path('M24 26q-10 10 0 10t0-10Z', orange, 2) + line('M14 18h6', paper),
    7,
  ],
  [
    'oat-cookies',
    'haferkekse|oat cookies|haferkeks|oatmeal cookies|oat biscuit|oat biscuits',
    dot(18, 19, 14, wood, 2.5) + line('M9 16l3-3m5-3 2 2m4 5 2-1M11 23h2', cream, 3) +
    dot(29, 29, 15, tan, 2.5) + line('M19 26l4-3m7-5 2 3m6 7-3 1M22 35h3m8 2-2-2', brown, 2.7) +
    line('M27 29l2-3m-3 13 1-1', cream, 3),
  ],
  [
    'spelt-sourdough',
    'vollkorn dinkelsauerteigbrot|wholegrain spelt sourdough|dinkelsauerteigbrot|spelt sourdough',
    path('M5 31q0-20 18-21 19 0 20 21-4 9-18 9T5 31Z', brown) +
    path('M11 29Q19 11 34 15Q22 19 11 29Z', cream, 1.8) +
    line('M21 27l-1 4m6-9 2 6m5-8 2 4M15 34h3m12-2 2-2', tan, 2.6),
    -10,
  ],
  [
    'oat-milk',
    'hafermilch|oat milk|haferdrink|hafer drink|oatmilk|oat drink',
    path('M15 5h19v7l6 8v22H8V20l7-8Z', cream) +
    path('M15 5h19v7H15ZM8 20h22v22H8Z', mint) + path('M30 20l4-8 6 8v22H30Z', teal) +
    line('M19 27v12', undefined, 1.8) +
    path('M19 31q-6-4 0-9 6 5 0 9Z', gold, 1.8) +
    path('M19 36q-8 0-8-8 8 0 8 8Zm0 1q8 0 8-8-8 0-8 8Z', straw, 1.8),
    -4,
  ],
  [
    'black-olives',
    'schwarze oliven|black olives|oliven schwarz|schwarze olive|black olive|black pitted olives|pitted black olives|oliven schwarz entsteint|kalamata oliven|kalamata olives',
    path('M14 11h20v4q6 2 6 8v14q0 6-6 6H14q-6 0-6-6V23q0-6 6-8Z', cream) +
    box(11, 5, 26, 8, 2, olive) + line('M17 6v3m6-3v3m6-3v3') +
    at(17, 26, 1, oval(24, 24, 5.7, 7.3, slate) + dot(23, 21, 1.6, paper), 25) +
    at(30, 31, 1, oval(24, 24, 6, 7.5, slate) + line('M22 21l2-1', paper, 2), -29),
    -7,
  ],
];
