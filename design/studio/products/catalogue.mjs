// Source of product *drawings*. The server still owns classification.
// Never infer product art from a classifier category, emoji or substring.
import { readFileSync } from 'node:fs';
import { draw } from './ink.mjs';
import { essentials } from './essentials.mjs';
import { fruit } from './fruit.mjs';
import { vegetables } from './vegetables.mjs';
import { herbs } from './herbs.mjs';
import { greens } from './greens.mjs';
import { bread } from './bread.mjs';
import { pastries } from './pastries.mjs';
import { dairy } from './dairy.mjs';
import { tea } from './tea.mjs';
import { cheeses } from './cheeses.mjs';
import { deli } from './deli.mjs';
import { seafood } from './seafood.mjs';
import { poultry } from './poultry.mjs';
import { staples } from './staples.mjs';
import { cuts } from './cuts.mjs';
import { sausages } from './sausages.mjs';
import { grains } from './grains.mjs';
import { breakfast } from './breakfast.mjs';
import { nuts } from './nuts.mjs';
import { tins } from './tins.mjs';
import { sauces } from './sauces.mjs';
import { baking } from './baking.mjs';
import { snacks } from './snacks.mjs';
import { candy } from './candy.mjs';
import { chocolate } from './chocolate.mjs';
import { drinks } from './drinks.mjs';
import { frozen } from './frozen.mjs';
import { kitchen } from './kitchen.mjs';
import { storage } from './storage.mjs';
import { cleaning } from './cleaning.mjs';
import { laundry } from './laundry.mjs';
import { household } from './household.mjs';
import { fireside } from './fireside.mjs';
import { pets } from './pets.mjs';
import { petSupplies } from './pet-supplies.mjs';
import { workshop } from './workshop.mjs';
import { planting } from './planting.mjs';
import { retail } from './retail.mjs';
import { stationery } from './stationery.mjs';
import { celebrate } from './celebrate.mjs';
import { bath } from './bath.mjs';
import { hair } from './hair.mjs';
import { dental } from './dental.mjs';
import { skincare } from './skincare.mjs';
import { makeup } from './makeup.mjs';
import { manicure } from './manicure.mjs';
import { baby } from './baby.mjs';
import { hygiene } from './hygiene.mjs';
import { health } from './health.mjs';
import { paint } from './paint.mjs';
import { plumbing } from './plumbing.mjs';
import { electrical } from './electrical.mjs';
import { tools } from './tools.mjs';
import { fasteners } from './fasteners.mjs';
import { building } from './building.mjs';
import { garden } from './garden.mjs';
import { tableware } from './tableware.mjs';
import { cupboard } from './cupboard.mjs';
import { care } from './care.mjs';
import { closet } from './closet.mjs';
import { wheels } from './wheels.mjs';
import { electronics } from './electronics.mjs';
import { mill } from './mill.mjs';
import { pasta } from './pasta.mjs';
import { butcher } from './butcher.mjs';
import { counter } from './counter.mjs';
import { seasoning } from './seasoning.mjs';
import { larder } from './larder.mjs';
import { lunch } from './lunch.mjs';
import { pastrycase } from './pastrycase.mjs';
import { snacking } from './snacking.mjs';
import { outdoors } from './outdoors.mjs';
import { festive } from './festive.mjs';
import { patisserie } from './patisserie.mjs';
import { coldcase } from './coldcase.mjs';
import { grocer } from './grocer.mjs';
import { offlicence } from './offlicence.mjs';
import { homewares } from './homewares.mjs';
import { personal } from './personal.mjs';
import { refills } from './refills.mjs';
import { productNames } from './names.mjs';
import { provisions } from './provisions.mjs';
import { dietary } from './dietary.mjs';
import { nutrition } from './nutrition.mjs';

export const sets = {
  fruit,
  vegetables,
  herbs,
  greens,
  bread,
  pastries,
  dairy,
  tea,
  cheeses,
  deli,
  seafood,
  poultry,
  staples,
  cuts,
  sausages,
  grains,
  breakfast,
  nuts,
  tins,
  sauces,
  baking,
  snacks,
  candy,
  chocolate,
  drinks,
  frozen,
  kitchen,
  storage,
  cleaning,
  laundry,
  household,
  fireside,
  pets,
  stationery,
  celebrate,
  bath,
  hair,
  dental,
  skincare,
  makeup,
  manicure,
  baby,
  hygiene,
  health,
  paint,
  plumbing,
  electrical,
  tools,
  fasteners,
  building,
  garden,
  tableware,
  cupboard,
  care,
  closet,
  wheels,
  electronics,
  mill,
  pasta,
  butcher,
  counter,
  seasoning,
  larder,
  lunch,
  pastrycase,
  snacking,
  outdoors,
  festive,
  patisserie,
  coldcase,
  grocer,
  offlicence,
  homewares,
  personal,
  refills,
  provisions,
  dietary,
  nutrition,
  essentials,
  petgear: petSupplies,
  workshop,
  planting,
  retail,
};

function rows(file) {
  return readFileSync(new URL('../../../' + file, import.meta.url), 'utf8')
    .split(/\r?\n/).filter((s) => s.trim() && !s.startsWith('#')).map((s) => s.split('\t'));
}

const vocabulary = (file) => rows('supabase/classifier/' + file + '.tsv');
const german = vocabulary('dictionary');
const english = vocabulary('dictionary.en');
const synonyms = vocabulary('synonyms');
const exam = vocabulary('wordlist');
const knownBrands = vocabulary('brands').filter(([, product]) => product);
export const samples = {
  'Catalog DE': german,
  'Catalog EN': english,
  'DE names': exam.filter(([, , kind]) => kind === 'word'),
  'Regional & variant spellings': exam.filter(([, , kind]) => kind === 'variant'),
  'EN names': vocabulary('expected.en'),
  'Typos': exam.filter(([, , kind]) => kind === 'misspelling'),
  'Home & personal care sweep': vocabulary('sweep'),
  'Brands with a default product': knownBrands,
};
export const probes = rows('supabase/classifier/probe_compounds.txt');
export const lists = ['fresh', 'pantry', 'drugstore', 'home'].flatMap((file) =>
  rows('tool/item_icons/samples/' + file + '.tsv').map(([word]) => [word, file])
);

const products = new Map();
const index = new Map();
export const { quantity, packSize, separator, alternatives, fold, lookup } = productNames(index);
const categories = new Map([...german, ...english].map(([name, group]) => [fold(name), group]));

function register(name, product, explicit = false) {
  const key = fold(name);
  if (!key || /[\t\n|]/.test(key)) throw Error(product.id + ' invalid name ' + name);
  const old = index.get(key);
  if (old && old !== product) {
    // A word that is more visually specific than the classifier concept
    // (e.g. oatmeal vs oats) wins when it has its own illustration.
    if (!explicit) return;
    throw Error('Two drawings for ' + key + ' (' + old.id + ' and ' + product.id + ')');
  }
  index.set(key, product);
  product.names.add(name);
}

for (const [set, entries] of Object.entries(sets)) {
  for (const [id, words, body, angle] of entries) {
    if (!/^[a-z][a-z0-9-]*$/.test(id) || id === 'bag' || products.has(id) || !body) {
      throw Error('Missing, duplicate or invalid art ' + id);
    }
    const svg = body.startsWith('<svg') ? body : draw(body, angle);
    if (/undefined|NaN|Infinity|<script|<image|<use|<text|href=|url\(/i.test(svg)) {
      throw Error('Invalid SVG ' + id);
    }
    const names = words.split('|');
    const group = names.map((name) => categories.get(fold(name))).find(Boolean) ?? set;
    const product = { id, set, group, de: names[0], en: names[1], svg, names: new Set() };
    products.set(id, product);
    for (const name of names) register(name, product, true);
  }
}

// Only exact, manually reviewed aliases. Respect explicit DE/EN overrides.
for (const [synonym, main] of synonyms) {
  const product = index.get(fold(main));
  if (product) register(synonym, product);
}

for (const [word, , concept = ''] of english) {
  const product = index.get(fold(word)) ?? index.get(fold(concept));
  if (!product) continue;
  register(word, product);
  if (product.names.has(word) && !product.en) product.en = word;
}

// Lower priority than primary names. Handle regular English plurals.
// Irregular plurals and singulars ending in s are specified in the data.
function singular(word) {
  if (
    !/[a-z]{3}s$/.test(word) ||
    /(?:ss|us|is|asparagus|couscous|molasses|clothes|jeans|oats|olives|chives|greens|scissors|pliers|tongs|hummus|cress|maltese|series|species)$/
      .test(word)
  ) return;
  if (word.endsWith('ies')) return word.slice(0, -3) + 'y';
  if (/(oes|ches|shes|xes|zes)$/.test(word)) return word.slice(0, -2);
  return word.slice(0, -1);
}
for (const [word, , , forms] of english) {
  const product = index.get(fold(word));
  if (!product) continue;
  if (forms) { for (const name of forms.split(',')) register(name.trim(), product); }
  const one = singular(word);
  if (one) register(one, product);
}

// Keep spelling recovery finite. Fuzzy matches can confidently draw
// something else (Duschhaube, Duschbrause). Prefer a missing picture.
for (const [main, forms] of rows('design/studio/products/spellings.tsv')) {
  const product = index.get(fold(main));
  if (!product) throw Error('Missing product for variants of ' + main);
  for (const word of forms.split('|')) register(word, product, true);
}

// Honour the product parser's branded shorthand for a single product.
// A multi-product brand without an explicit default stays unassigned.
// Specific art like the small round cheese always takes precedence.
for (const [brand, main] of knownBrands) {
  const product = index.get(fold(main));
  if (product) register(brand, product);
}

export const catalogue = [...products.values()];
export const aliases = [...index.entries()].map(([key, p]) => [key, p.id]).sort(([a], [b]) =>
  a < b ? -1 : a > b ? 1 : 0
);

export function requireArtwork(names, scene) {
  const ids = new Set();
  const missing = new Set();
  for (const name of names) {
    // A shoot requires an exact name. A free-form note may hide a
    // second product, so supply just the item name for the shot list.
    const product = lookup(name, { allowDetails: false });
    if (product) ids.add(product.id);
    else missing.add(name);
  }
  if (missing.size) {
    throw Error(scene + ' needs a dedicated illustration for “' + [...missing].join('”, “') + '”');
  }
  if (!ids.size) throw Error('No products listed for ' + scene);
  return ids;
}
