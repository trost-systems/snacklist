import { Buffer } from 'node:buffer';
import process from 'node:process';
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { publishRevision } from '../delivery.mjs';
import { aliases, catalogue, lists, lookup, probes, requireArtwork, samples } from './catalogue.mjs';
import { coverage } from './audit.mjs';
import { baskets, meetsTarget } from './coverage.mjs';
import { departments, shelf } from './shelf.mjs';
import { fixtureNames, preflight } from './check.mjs';
import { checkedSheet, digest, drawingHash } from './fingerprint.mjs';
import { sheets } from './raster.mjs';
import { checkedFrame, checkTake } from './recording.mjs';
import { sceneProducts, scenes } from './scenes.mjs';

function scratch(t) {
  const temp = mkdtempSync(join(tmpdir(), 'snacklist-product-'));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  return temp;
}

test('Rebuilding a product revision never replaces an existing delivery', (t) => {
  const temp = scratch(t);
  const input = join(temp, 'archive.zip');
  const output = pathToFileURL(join(temp, 'kit.zip'));
  writeFileSync(input, 'First export');
  publishRevision(input, output);
  publishRevision(input, output);
  writeFileSync(input, 'Later export');
  assert.throws(() => publishRevision(input, output), /Refusing to overwrite/);
  assert.equal(readFileSync(output, 'utf8'), 'First export');
  assert.throws(() => publishRevision(input, temp), /Refusing to overwrite|EISDIR/);
});

test('Both languages match the same product and unrelated words stay unmatched', () => {
  for (
    const [name, id] of [
      ['2xMilch', 'milk'],
      ['2×Bio-Milch', 'milk'],
      ['2 Xylit', 'birch'],
      ['Mu\u0308lltu\u0308ten 60 l', 'trash-bags'],
      ['2x MILK', 'milk'],
      ['2 × Hafermilch', 'oat-milk'],
      ['2 kg Äpfel', 'apple'],
      ['1,5 l Milch, bitte frisch', 'milk'],
      ['Zahnbuerste', 'toothbrush'],
      ['Zahncreme', 'paste'],
      ['sparkling water', 'sparkling-water'],
      ['APPLE JUICE', 'apple-juice'],
      ['Apple', 'apple'],
      ['Olivenbrot', 'olive-bread'],
      ['olive oil', 'oil'],
      ['oil', 'cooking-oil'],
      ['Olive oil, small bottle', 'oil'],
      ['Mischbatterie', 'mixer'],
      ['Batterie', 'battery'],
      ['Mutter', 'hex-nut'],
      ['Nuts', 'nut'],
      ['Tulpenzwiebel', 'tulip-bulb'],
      ['Glühbirne', 'light-bulb'],
      ['LED Birne', 'led-bulb'],
      ['Rinderhack 500g', 'beef-mince'],
      ['2 x Olive oil 0,75 l', 'oil'],
      ['3 Mülltüten 60 l', 'trash-bags'],
      ['2 × Gelbe Rüben', 'carrots'],
      ['Wheat flour', 'flour'],
      ['Wholegrain spelt flour', 'whole-spelt'],
      ['Dinkelmehl Typ 630', 'spelt-flour'],
      ['Milk chocolate', 'chocolate'],
      ['Schokomilch', 'choc-milk'],
      ['Kakaopulver', 'cocoa-powder'],
      ['Putenbrust', 'turkey-breast'],
      ['Putenbrust Aufschnitt', 'turkey-slices'],
      ['Olivenöl', 'oil'],
      ['Motoröl', 'engine-oil'],
      ['Kettenöl', 'oil-chain'],
      ['Muffin', 'muffin'],
      ['Cupcakes', 'cupcake'],
      ['Tea', 'tea'],
      ['Mini cheese', 'waxed-cheese'],
      ['Flavoured milk', 'milk-drink'],
      ['Müllermilch', 'milk-drink'],
      ['Babybel', 'waxed-cheese'],
      ['Fruchtzwerge', 'kids-yogurt'],
      ['Coca-Cola', 'cola'],
      ['Sprite', 'lime-soda'],
      ['Fanta', 'orange-soda'],
      ['Mezzo Mix', 'cola-orange'],
      ['Water jug', 'pitcher'],
      ['Water canister', 'water-can'],
      ['Travel mug', 'travel-mug'],
      ['Wärmekissen', 'heat-pack'],
      ['Wärmepflaster', 'heat-patch'],
      ['Bügeleisen', 'iron'],
      ['Hair straightener', 'hair-straightener'],
      ['Glasses cloth', 'lens-cloth'],
      ['Brillenputztücher', 'lens-wipes'],
      ['Milch, frisch und regional', 'milk'],
      ['Kohl', 'cabbage'],
      ['kohl pencil', 'kohl'],
      ['Kajal', 'kohl'],
      ['Katzenmilch', 'cat-milk'],
      ['Streusalz', 'road-salt'],
      ['Stahlwolle', 'wire-wool'],
      ['Cardboard roll', 'paper-core'],
      ['Roll', 'roll'],
      ['Waschpulver', 'washing-powder'],
      ['Sourdough', 'sourdough'],
      ['Strawberry yogurt', 'strawberry-yogurt'],
      ['Schlosserhammer', 'engineer-hammer'],
      ['Garden fork', 'garden-fork'],
      ['Dog chew', 'dog-chew'],
      ['Trockene Linsen', 'lentils'],
      ['Meatless burgers', 'veggie-patties'],
      ['Kalamata olives', 'black-olives'],
      ['Microfibre towel', 'microfibre'],
      ['Tomatensaft', 'tomato-juice'],
      ['Bag of organic bananas', 'banana'],
      ['2 × Hass avocados', 'avocado'],
      ['Organic baby spinach', 'baby-spinach'],
      ['Chicken thigh', 'chicken-thighs'],
      ['Chicken drumsticks', 'drumsticks'],
      ['Schweinerippchen', 'ribs'],
      ['Beef rib cuts', 'beef-ribs'],
      ['Lachs', 'salmon'],
      ['Canned salmon', 'canned-salmon'],
      ['Dosensuppe', 'canned-soup'],
      ['Suppe', 'soup'],
      ['Käse am Stück', 'block-cheese'],
      ['TK-Erdbeeren', 'frozen-strawberries'],
      ['Erdbeeren', 'strawberry'],
      ['Frozen green beans', 'frozen-green-beans'],
      ['Frozen corn', 'frozen-corn'],
      ['3x Dosenbirnen', 'canned-pears'],
      ['Canned peaches', 'canned-peaches'],
    ]
  ) assert.equal(lookup(name)?.id, id, name);
  for (
    const name of [
      '',
      ' ',
      'Olive oil, 3 apples',
      'Coca-Cola, Fanta/Sprite/Mezzo Mix',
      'Milch, Reis oder Nudeln',
      'Salt, 2 apples & 1 orange',
      'apple juicer part 842',
      'cherry tomatoes and oranges',
      'tom',
      'shampoo caddy',
      'not-an-apple',
      'Salz, 2x Milch 1l',
      'Brotmischung zu 200g',
      'Preis',
      'Zahnpflege für Hunde',
      'Pet dental care',
      'Frozen corn or peas',
    ]
  ) {
    assert.equal(lookup(name), undefined, name);
  }
  for (const p of catalogue) {
    assert.equal(lookup(p.de)?.id, p.id, p.de);
    if (p.en) assert.equal(lookup(p.en)?.id, p.id, p.en);
  }
});

test('Products that sit next to one another keep their own illustrations', () => {
  for (
    const names of [
      ['Rotisserie chicken', 'Whole chicken', 'Chicken nuggets', 'Frozen chicken nuggets'],
      ['Sirloin', 'Rib eye', 'Rump steak', 'Loin chop', 'Loin steak'],
      ['Panierter Fisch', 'Backfisch', 'Fish fingers', 'Frozen breaded fish'],
      ['Erdnüsse', 'Salted peanuts', 'Roasted peanuts', 'Wasabi nuts'],
      ['Streichkäse', 'Schmelzkäsescheiben', 'Frischkäse', 'Hüttenkäse'],
      ['Dairy spread', 'Vegan butter', 'Margarine', 'Butter'],
      ['Flaschenbier', 'Bottled lager', 'Canned lager', 'Kölsch'],
      ['Puderzucker', 'Würfelzucker', 'Feinkristallzucker', 'Zucker'],
      ['Tafelessig', 'Weißweinessig', 'Apfelessig', 'Essigessenz'],
      ['Washing powder', 'Washing liquid', 'Flüssiges Vollwaschmittel', 'Colorwaschmittel flüssig'],
      ['Vollmilch', 'Babymilch', 'Babymilchbrei', 'Babybrei'],
      ['Cola zero', 'Bottle of cola', 'Cola koffeinfrei', 'Cola'],
      ['Decaf coffee', 'Coffee beans', 'Decaf beans', 'Ground coffee'],
      ['Bio Milch', 'Lactose-free milk', 'Unsweetened oat milk', 'Kokosdrink'],
      ['Gluten-free oats', 'Oats', 'Oat milk', 'Oat cream'],
      ['Proteinriegel', 'Granola bar', 'Energieriegel', 'Dattelriegel'],
      ['Hafermilch', 'Erbsenmilch', 'Reismilch', 'Mandelmilch'],
      ['Protein powder', 'Whey', 'Vegan protein powder', 'Pea protein powder'],
    ]
  ) {
    assert.equal(requireArtwork(names, 'Near neighbours').size, names.length);
  }
});

test('All known scenes require both languages and the actual committed sheets', () => {
  assert.throws(() => sceneProducts('missing'), /Unknown product scene/);
  for (const scene of Object.keys(scenes)) {
    const products = sceneProducts(scene);
    assert.ok(preflight(products.keys()).length > 0);
  }
  assert.equal(preflight(['Toothbrush', 'Zahnbürste', '2 x Toothpaste']).length, 2);
  assert.throws(() => requireArtwork([], 'a'), /No products/);
  assert.throws(() => preflight(['Salt', 'Mystery 19', 'Mystery 20']), /Mystery 19.+Mystery 20/);
  assert.throws(() => preflight(['Olive oil, side item']), /dedicated/);
  assert.throws(() => checkedSheet('bag'), /Unknown/);
  const page = sheets().find((s) => s.ids.includes('paste'));
  assert.ok(page);
  assert.notEqual(drawingHash(page), drawingHash({ ...page, ids: page.ids.toReversed() }));
});

test('The three social shorts cover the whole phone and the checked Flutter frames', () => {
  for (
    const [scene, names] of [
      ['yogurt', ['yogurt']],
      ['camping', Array.from({ length: 5 }, (_, i) => 'camping-' + i)],
    ]
  ) {
    const ids = preflight(sceneProducts(scene).keys()).map((product) => product.id);
    for (const name of names) {
      const file = new URL('../../../marketing/social/assets/' + name + '.png', import.meta.url);
      checkedFrame(file, ids);
    }
  }
  assert.equal(new Set(preflight(['Penne', 'Lasagna sheets', 'Spaghetti']).map((p) => p.id)).size, 3);
  assert.notEqual(lookup('Popping corn').id, lookup('Popcorn').id);
  assert.notEqual(lookup('Cherry pie').id, lookup('Cherry pie filling').id);
});

test('Fixture checks include incidental and historical rows and reject incomplete plans', () => {
  const hidden = { name: 'Firewood' };
  const list = { items: [{ name: 'Speaker' }], trips: [{ items: [hidden] }] };
  const plan = {
    ok: true,
    plan: { households: [list, { items: [{ name: 'Flashlight' }], trips: [] }] },
  };
  assert.deepEqual(fixtureNames(plan), ['Speaker', 'Firewood', 'Flashlight']);
  assert.equal(preflight(fixtureNames(plan)).length, 3);
  hidden.name = 'Secret kit 17';
  assert.throws(() => preflight(fixtureNames(plan)), /Secret kit 17/);
  hidden.name = ' ';
  assert.throws(() => fixtureNames(plan), /fixture product/);
  assert.throws(() => fixtureNames({ ok: false }), /Cannot read/);
  assert.throws(() => fixtureNames({ ok: true, plan: { households: [{ items: [] }] } }), /complete fg/);
});

test('An old demo recording or a stale illustrated take cannot reach the edit', () => {
  const take = { video: 'test', lang: 'en' };
  assert.throws(() => checkTake(take), /Record test/);
  assert.throws(() => checkTake({ ...take, art: {} }), /Record test/);
  assert.throws(() => checkTake({ ...take, art: { paste: 'outdated' } }), /current product/);
  const items = Object.fromEntries(preflight(['Salt', 'Firewood']).map((p) => [p.id, p.pixels]));
  checkTake({ ...take, art: items });
});

test('A complete shot list exports exactly its SVGs and the review manifest', (t) => {
  const directory = scratch(t);
  const list = join(directory, 'items.txt');
  const output = join(directory, 'deliver');
  const check = () =>
    spawnSync(process.execPath, [
      fileURLToPath(new URL('check.mjs', import.meta.url)),
      '--file',
      list,
      '--out',
      output,
    ], { encoding: 'utf8', cwd: directory });
  writeFileSync(list, 'Bread\n1 x Milk\nUnknown gadget 21');
  const failed = check();
  assert.equal(failed.status, 1);
  assert.match(failed.stderr, /Unknown gadget 21/);
  assert.deepEqual(readdirSync(directory), ['items.txt']);
  writeFileSync(list, 'Bread\n1 x Milk\r\nBrot\n\n');
  const result = check();
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(readdirSync(output).sort(), ['bread.svg', 'items.json', 'milk.svg']);
  assert.equal(readFileSync(join(output, 'milk.svg'), 'utf8').trim(), lookup('Milk').svg.trim());
  assert.equal(check().status, 1, 'never overwrite a previous handoff');
});

test('Footage requires the receipt for these exact pixels and current drawings', (t) => {
  const directory = scratch(t);
  const file = join(directory, 'take.png');
  const noteDir = join(directory, '.products');
  const note = join(noteDir, 'take.png.json');
  const bytes = Buffer.from('local test pixels');
  const frame = digest(bytes);
  const products = { oil: checkedSheet('oil') };
  const save = (data) => writeFileSync(note, JSON.stringify(data));
  writeFileSync(file, bytes);
  mkdirSync(noteDir);
  assert.throws(() => checkedFrame(file), /Capture/);
  writeFileSync(note, 'unreadable');
  assert.throws(() => checkedFrame(file), /Capture/);
  for (const data of [{}, null, { frame }, { frame, products: null }, { frame, products: [] }]) {
    save(data);
    assert.throws(() => checkedFrame(file), /matching product/);
  }
  save({ frame, products: { oil: 'older pixels' } });
  assert.throws(() => checkedFrame(file), /Record take.png again/);
  save({ frame, products: { bag: products.oil } });
  assert.throws(() => checkedFrame(file), /Unknown product/);
  save({ frame, products: {} });
  assert.deepEqual(checkedFrame(file), bytes, 'a checked transition can have no products');
  assert.throws(() => checkedFrame(file, ['oil']), /with oil/);
  save({ frame, products });
  assert.deepEqual(checkedFrame(pathToFileURL(file)), bytes);
  writeFileSync(file, 'older take');
  assert.throws(() => checkedFrame(file), /matching product/);
});

test('Catalogue coverage is counted by name, never padded with aliases', () => {
  const sample = coverage([['milk'], ['Milch'], ['Something new 2']]);
  assert.deepEqual(sample, { found: 2, total: 3, unknown: [['Something new 2']], distinct: 1 });
  for (const [name, rows] of Object.entries(samples)) {
    assert.deepEqual(coverage(rows).unknown, [], name);
    requireArtwork(rows.map(([item]) => item), name);
  }
  // These are deliberate negative controls. Count the raw rows in the
  // report and keep them unmatched, even if a shorter food name fits.
  assert.deepEqual(coverage(lists).unknown.map(([s]) => s), ['Preis']);
  assert.deepEqual(coverage(probes).unknown.map(([s]) => s), [
    'Ruß',
    'Gruß',
    'Eichhörnchen',
    'Sakepuder',
  ]);
  for (const [key, id] of aliases) {
    assert.equal(lookup(key, { allowDetails: false })?.id, id, key);
    assert.ok(!/[\p{C}\u00ad]/u.test(key), 'Hidden character in ' + id);
  }
});

test('The review shelf contains every product exactly once with its own artwork', () => {
  const keys = new Map(catalogue.map((p) => [p.id, p]));
  const rows = shelf();
  assert.equal(rows.length, keys.size);
  assert.deepEqual(new Set(rows.map((r) => r.id)), new Set(keys.keys()));
  const seen = new Set();
  for (const { id, label, svg, section, related } of rows) {
    assert.ok(label.length === 2 && label.every((s) => s.trim()), id);
    for (const name of label) assert.equal(lookup(name, { allowDetails: false })?.id, id, name);
    assert.ok(Object.hasOwn(departments, section), section);
    assert.equal(keys.get(id).svg, svg, id);
    assert.ok(!seen.has(svg), id);
    seen.add(svg);
    for (const sibling of related) assert.ok(id !== sibling && keys.has(sibling), id);
  }
});

test('The independent basket keeps a long tail and separates stores from usage', () => {
  for (
    const text of [
      '',
      'bad',
      '\tsalt',
      'store\tsalt\t',
      'store\tsalt\t1\t2',
      'store\tsalt\t0',
      'store\tsalt\t0.5',
      'store\tsalt\t-1',
      'store\tsalt\t9007199254740992',
    ]
  ) {
    assert.throws(() => baskets(text));
  }
  const input = [
    '# fixture',
    'Market\tSalt\t998',
    'MARKET\tsalt',
    'Market\tMissing 123',
    'Hardware\tHammer',
    'Hardware\tUnknown 2\t17',
    'Hardware\tUnknown 3\t9',
    'Hardware\tMissing 123\t18',
    'Hardware\tOlive oil, grape',
  ].join('\r\n');
  const { all, stores } = baskets(input);
  assert.deepEqual(stores[0], {
    names: 2,
    hits: 1,
    uses: 1000,
    covered: 999,
    target: false,
    frequent: true,
    gaps: [4],
  });
  assert.equal(stores[1].frequent, false);
  assert.deepEqual(all, {
    names: 6,
    hits: 2,
    uses: 1046,
    covered: 1000,
    target: false,
    frequent: false,
    gaps: [4, 6, 7, 9],
  });
  const distinct = catalogue.slice(0, 999).map((p) => 'a\t' + p.de);
  const below = baskets([...distinct.slice(0, -1), 'a\tMissing 123'].join('\n'));
  assert.equal(below.all.target, false);
  assert.equal(below.all.frequent, false);
  const at = baskets([...distinct, 'a\tMissing 123'].join('\n'));
  assert.equal(at.all.target, true);
  assert.equal(at.all.frequent, true);
  assert.equal(meetsTarget(at), true);
  const localGap = baskets([...distinct, 'b\tMissing 123'].join('\n'));
  assert.equal(localGap.all.target, true);
  assert.equal(meetsTarget(localGap), false);
});

test('A wrong illustration counts as missing and is reported without the item or store', (t) => {
  const name = 'Bottle of lager';
  const lines = [
    '# Separate sample',
    'ShopOne\t' + name,
    'ShopOne\t' + name + '\t3',
    'ShopTwo\t' + name,
  ];
  const text = lines.join('\n');
  const report = baskets(text, { rejected: [3] });
  assert.equal(meetsTarget(report), false);
  assert.deepEqual(report.stores[0], {
    names: 1,
    hits: 0,
    uses: 4,
    covered: 0,
    target: false,
    frequent: false,
    gaps: [2],
  });
  assert.equal(report.stores[1].hits, 1);
  assert.equal(report.all.hits, 0);
  assert.throws(() => baskets(text, { rejected: [1] }));
  assert.throws(() => baskets(text, { rejected: [5] }));
  const file = join(scratch(t), 'sample.tsv');
  writeFileSync(file, text);
  const run = (...args) =>
    spawnSync(process.execPath, [
      fileURLToPath(new URL('./coverage.mjs', import.meta.url)),
      ...args,
      file,
    ], { encoding: 'utf8' });
  assert.equal(run('--require-target').status, 0);
  assert.equal(run('--reject=3').status, 0);
  assert.equal(run('--require-target', '--reject=1').status, 1);
  assert.equal(run('--require-target', '--reject=0').status, 1);
  const failure = run('--require-target', '--reject=2,3');
  assert.equal(failure.status, 2);
  assert.match(failure.stdout, /below 99\.9%/);
  assert.doesNotMatch(failure.stdout + failure.stderr, /ShopOne|ShopTwo|lager|sample\.tsv/i);
});
