// Briefs include passive list items and suggestions, not just the hero.
// Add the exact EN and DE words that will appear. Capture checks also
// verify the live scene so a stale brief can't silently hide an omission.
import process from 'node:process';
import { isMain } from './main.mjs';
import { lookup, requireArtwork } from './catalogue.mjs';

// The three incoming items come first, followed by the rows already on the phone.
const phone = [
  'Spaghetti|Spaghetti',
  'Lasagna sheets|Lasagneplatten',
  'Penne|Penne',
  'Milk|Milch',
  'Eggs|Eier',
  'Bread|Brot',
  'Apples|Äpfel',
  'Cereal|Cerealien',
  'Butter|Butter',
];
export const callRows = phone.map((pair) => pair.split('|')[0]);

export const scenes = {
  squeeze: ['Toothpaste|Zahnpasta', 'Toothbrush|Zahnbürste', 'Bread|Brot'],
  add: [
    'Olive oil|Olivenöl',
    'Olives|Oliven',
    'Olive bread|Olivenbrot',
    'Oat milk|Hafermilch',
    'Bananas|Bananen',
    'Eggs|Eier',
    'Bread|Brot',
    'Toothpaste|Zahnpasta',
    'Salt|Salz',
    'Tomatoes|Tomaten',
    'Yogurt|Joghurt',
  ],
  focus: [
    'Olive oil|Olivenöl',
    'Oat milk|Hafermilch',
    'Eggs|Eier',
    'Oat flakes|Haferflocken',
    'Milk|Milch',
    'Salt|Salz',
    'Shampoo|Shampoo',
    'Toothpaste|Zahnpasta',
    'Tomatoes|Tomaten',
    'Bread|Brot',
    'Bananas|Bananen',
    'Yogurt|Joghurt',
    'Strawberry yogurt|Erdbeerjoghurt',
    'Sea salt|Meersalz',
    'Sourdough|Sauerteigbrot',
    'Oatmeal|Haferbrei',
    'Oats|Haferflocken',
    'Oat drink|Haferdrink',
    'Oat cookies|Haferkekse',
    'Wholegrain spelt sourdough|Vollkorn-Dinkelsauerteigbrot',
    'Oat|Hafer',
  ],
  'last-drop': [
    'Olive oil|Olivenöl',
    'Olives|Oliven',
    'Spaghetti|Spaghetti',
    'Tomatoes|Tomaten',
    'Garlic|Knoblauch',
  ],
  kitchen: [
    'Olive oil|Olivenöl',
    'Tomatoes|Tomaten',
    'Garlic|Knoblauch',
    'Salt|Salz',
    'Milk|Milch',
    'Toothpaste|Zahnpasta',
  ],
  dinner: [
    'Eggs|Eier',
    'Bread|Brot',
    'Tomatoes|Tomaten',
    'Pizza dough|Pizzateig',
    'Mozzarella|Mozzarella',
    'Basil|Basilikum',
    'Spaghetti|Spaghetti',
    'Olive oil|Olivenöl',
    'Salt|Salz',
    'Bananas|Bananen',
    'Milk|Milch',
    'Flour|Mehl',
  ],
  camping: ['Speaker|Lautsprecher', 'Firewood|Brennholz', 'Flashlight|Taschenlampe', 'Tent|Zelt'],
  yogurt: ['Milk|Milch', 'Yogurt|Joghurt', 'Butter|Butter', 'Cheese|Käse'],
  call: [...phone, 'Pasta|Pasta'],
  // Starting inventory for the Royal Errand phone inserts, including the pilot.
  royal: [
    'Apples|Äpfel',
    'Aubergine|Aubergine',
    'Bread|Brot',
    'Cheese|Käse',
    'Cherry pie|Kirschkuchen',
    'Eggs|Eier',
    'Fish|Fisch',
    'Flour|Mehl',
    'Hay|Heu',
    'Lemon|Zitrone',
    'Maple syrup|Ahornsirup',
    'Paper plates|Pappteller',
    'Pears|Birnen',
    'Popping corn|Popcornmais',
    'Walnuts|Walnüsse',
    'Crisps|Chips',
    'Drinks|Getränke',
    'Mushrooms|Pilze',
    'Butter|Butter',
    'Thyme|Thymian',
    'Popcorn|Popcorn',
    'Pancakes|Pfannkuchen',
    'Milk|Milch',
    'Cheese board|Käsebrett',
    'Sandwich|Sandwich',
    'Plates|Teller',
    'Sewing needle|Nähnadel',
    'Thread|Nähgarn',
    'Popcorn garland|Popcorngirlande',
    'Christmas tree|Weihnachtsbaum',
    'Garland|Girlande',
  ],
  photo: ['Shampoo|Shampoo', 'Toothpaste|Zahnpasta', 'Tomatoes|Tomaten', 'Olive oil|Olivenöl'],
};

export function sceneProducts(scene) {
  if (!Object.hasOwn(scenes, scene)) throw Error('Unknown product scene ' + scene);
  const items = scenes[scene].map((s) => s.split('|'));
  const all = items.flat();
  requireArtwork(all, scene);
  for (const [en, de] of items) {
    if (!de || lookup(en).id !== lookup(de).id) throw Error('Check art pair ' + en + ' / ' + de);
  }
  return new Map(all.map((word) => [word.toLowerCase(), lookup(word)]));
}

if (isMain(import.meta.url)) {
  const name = process.argv[2];
  if (name) {
    const kit = {};
    for (const [word, item] of sceneProducts(name)) {
      kit[word] = item.svg.replace(' class="print"', '').replace(
        '<svg ',
        `<svg class="print" aria-hidden="true" data-product-art="${item.id}" `,
      );
    }
    console.log(JSON.stringify(kit));
  } else {
    for (const scene of Object.keys(scenes)) {
      const products = new Set(sceneProducts(scene).values());
      console.log(scene, products.size, 'drawings');
    }
  }
}
