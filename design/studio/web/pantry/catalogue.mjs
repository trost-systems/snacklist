import { libraryArt } from '../../review/product-art.mjs';
import { pantry } from './drawings.mjs';

const names = {
  shampoo: ['Shampoo','Shampoo'],
  soap: ['Bar soap','Seife'],
  paper: ['Toilet paper','Toilettenpapier'],
  detergent: ['Laundry detergent','Waschmittel'],
  vitamins: ['Vitamins','Vitamine'],
  coffee: ['Coffee','Kaffee'],
  rice: ['Rice','Reis'],
  butter: ['Butter','Butter'],
  oats: ['Oats','Haferflocken'],
  pepper: ['Pepper','Pfeffer'],
  apple: ['Apple','Apfel'],
  carrots: ['Carrots','Karotten'],
  banana: ['Bananas','Bananen'],
  milk: ['Oat milk','Hafermilch'],
  eggs: ['Eggs','Eier'],
  paste: ['Toothpaste','Zahnpasta'],
  oil: ['Olive oil','Olivenöl'],
  salt: ['Salt','Salz'],
  tomato: ['Tomatoes','Tomaten'],
  yogurt: ['Yogurt','Joghurt'],
  bag: ['Other items','Sonstiges'],
  bread: ['Bread','Brot'],
  olives: ['Olives','Oliven'],
  cheese: ['Mozzarella','Mozzarella'],
  flour: ['Flour','Mehl'],
  basil: ['Basil','Basilikum'],
  dough: ['Pizza dough','Pizzateig'],
  pasta: ['Spaghetti','Spaghetti'],
};

export function catalogue() {
  const sources = libraryArt();
  const entries = Object.entries(names).map(([id, label]) => {
    const candidate = Object.hasOwn(pantry, id);
    const svg = candidate ? pantry[id] : sources['groceries/' + id + '.svg'];
    if (!svg || !svg.includes('<svg')) throw Error('Missing art for ' + id);
    return { id, label, candidate, svg };
  });
  const expected = Object.keys(pantry).length +
    Object.keys(sources).filter(x => x.startsWith('groceries/')).length;
  if (entries.length !== expected) throw Error('Check for overlapping or missing product names');
  return entries;
}
