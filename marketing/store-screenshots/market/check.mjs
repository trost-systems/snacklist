// Recheck a review package after composition, copy or unpacking. The default
// is the whole store matrix. Only --selected accepts a subset for proofing.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { isMain } from '../../../design/studio/products/main.mjs';
import { captionProblems, marketCaptionsFor } from '../captions.mjs';
import { marketPlan } from '../market.mjs';
import { LOCALES, MARKET_SETS, SETS, STORES } from '../sets.mjs';
import { checkRegion, sha256 } from './frame.mjs';
import { checkedSource } from './source.mjs';

const root = join(import.meta.dirname, '../../..');
const fields = { play: ['title', 'short_description', 'full_description'],
  appstore: ['name', 'subtitle', 'keywords', 'promotional_text', 'description'] };

export function checkSequence(manifest, selected) {
  const { scope, approval, files } = manifest;
  assert.equal(manifest.market, true);
  assert.equal(manifest.premiumLabel, false);
  assert.deepEqual(approval, { status: 'on-hold', owner: 'pending', legal: 'pending', release: 'pending',
    accountInventory: 'unverified', uploadAuthorized: false });
  const matrix = { locales: Object.keys(LOCALES), stores: STORES, sets: Object.keys(MARKET_SETS) };
  for (const [key, choices] of Object.entries(matrix)) {
    const actual = scope[key];
    assert(actual.length && new Set(actual).size === actual.length && actual.every(c => choices.includes(c)), key);
    if (!selected) assert.deepEqual([...actual].sort(), [...choices].sort(), key);
  }
  if (!selected) assert.deepEqual(scope.shots, []);
  const plan = marketPlan({ ...scope, only: scope.shots });
  assert(plan.length > 0, 'No matching shots');
  const expected = scope.locales.flatMap(locale => plan.map(f => ({ ...f, locale })));
  assert.equal(files.length, expected.length, 'Incomplete store matrix');
  assert.equal(new Set(files.map(f => f.file)).size, files.length, 'Repeated path');
  for (const [i, f] of files.entries()) {
    const { locale, store, set, order, shot, slot, width, height } = f;
    assert.deepEqual({ locale, store, set, order, shot, slot, size: [width, height] }, expected[i]);
    const file = ({ feature: 'play/feature-graphic', icon: 'play/icon-512' })[shot] ?? `${set}/${order}-${shot}`;
    assert.equal(f.file, `${locale}/${file}.ON-HOLD.png`);
    const words = marketCaptionsFor(locale)[shot];
    assert.equal(f.status, 'on-hold');
    assert.equal(f.alt, words.alt);
    assert.equal(f.caption, SETS[set]?.text === false ? '' : [...words.h, ...words.s].join(' / '));
    assert(f.text >= 0 && f.text <= 20, file);
    if (SETS[set]?.text === false) assert.equal(f.text, 0);
  }
}

export function check(out, selected = false) {
  const read = file => readFileSync(join(out, file));
  const manifest = JSON.parse(read('manifest.json'));
  checkSequence(manifest, selected);
  assert.deepEqual(captionProblems(), []);
  assert.deepEqual(checkedSource(out), manifest.source);
  const { scope, files } = manifest;
  for (const f of files) {
    const png = read(f.file);
    assert.equal(sha256(png), f.sha256, f.file);
    assert.equal(png.length, f.bytes, f.file);
    assert(png.length <= (f.shot === 'icon' ? 1024 ** 2 : 8_000_000));
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20), png[24], png[25]],
      [f.width, f.height, 8, f.shot === 'icon' ? 6 : 2], f.file);
    assert.equal(f.thumbnail.file, `proofs/${f.locale}/${f.set}-${f.order}.png`);
    const thumb = read(f.thumbnail.file);
    assert.equal(sha256(thumb), f.thumbnail.sha256);
    assert.deepEqual([thumb.readUInt32BE(16), thumb.readUInt32BE(20)], [f.thumbnail.width, f.thumbnail.height]);
    if (f.shot === 'icon') assert(png.equals(readFileSync(join(root, 'design/brand/market/lettering/symbol/avatar-512.png'))));
    if (MARKET_SETS[f.set]) checkRegion(out, f, LOCALES[f.locale].lang);
    else assert.equal(f.capture, undefined, f.file);
  }
  for (const locale of scope.locales) {
    const actual = readdirSync(join(out, locale), { recursive: true }).filter(f => f.endsWith('.png'));
    const expected = files.filter(f => f.locale === locale).map(f => f.file.slice(locale.length + 1));
    assert.deepEqual(actual.sort(), [...expected, 'contact-sheet.png'].sort(), 'Unexpected artwork in ' + locale);
    for (const set of new Set(files.filter(f => f.locale === locale && f.capture).map(f => f.set))) {
      for (const size of ['', '-112']) read(`proofs/${locale}/${set}${size}.png`);
    }
  }
  if (scope.stores.includes('appstore')) {
    const ref = manifest.appleIcon;
    assert.equal(sha256(read(ref.file)), ref.sha256);
    assert.equal(sha256(readFileSync(join(root, 'app/ios/Runner/Assets.xcassets/AppIcon.appiconset/AppIcon-1024.png'))), ref.sha256);
  }
  const texts = JSON.parse(read('text-manifest.json')).fields;
  const expected = scope.locales.flatMap(locale => scope.stores.flatMap(store =>
    fields[store].map(field => ({ locale, store, field }))));
  assert.deepEqual(texts.map(({ locale, store, field }) => ({ locale, store, field })), expected);
  for (const f of texts) {
    const source = `app/fastlane/metadata/${f.store === 'play' ? 'android/' : ''}${f.locale}/${f.field}.txt`;
    assert.equal(f.source, source);
    assert.equal(f.file, `copy/${f.locale}/${f.store}/${f.field}.txt`);
    assert.equal(f.status, 'on-hold');
    assert.equal(sha256(read(f.file)), f.sha256);
    assert.equal(sha256(readFileSync(join(root, source))), f.sha256);
    const value = read(f.file).toString('utf8').replace(/\n$/, '');
    assert.equal([...value].length, f.characters);
    assert.equal(sha256(value), f.valueSha256);
  }
  return `${files.length} artwork placements and ${texts.length} text fields verified · on hold`;
}

if (isMain(import.meta.url)) {
  const [out, option] = process.argv.slice(2);
  assert(out && (!option || option === '--selected'), 'node market/check.mjs <market-dir> [--selected]');
  console.log(check(out, option === '--selected'));
}
