// node design/studio/products/deliver.mjs
// Produce an offline review with transparent masters for editors.
import { Buffer } from 'node:buffer';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import process from 'node:process';
import { readFileSync } from 'node:fs';
import { out } from '../lettering/assets.mjs';
import { deliver } from '../delivery.mjs';
import { checkedSheet, digest } from './fingerprint.mjs';
import { departments, shelf } from './shelf.mjs';
import { productPng } from './png.mjs';
import './gallery.mjs';

const args = process.argv.slice(2);
assert(args.length === 0 || (args.length === 1 && args[0] === '--versioned'), 'Expected --versioned or no arguments');
const { chromium } = createRequire(import.meta.url)('../../../e2e/node_modules/playwright');
const products = shelf();
const entries = [
  ['Start-here.html', new URL('market-illustrations.html', out)],
  ['Use.md', readFileSync(new URL('Use.md', import.meta.url))],
];
const table = [['ID', 'English', 'Deutsch', 'Department', 'Bereich', 'SVG', 'PNG 384 px']];
const hashes = new Set();
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ offline: true });
  await page.addScriptTag({ content: productPng.toString() });
  for (let i = 0; i < products.length; i += 24) {
    const part = products.slice(i, i + 24);
    for (const { id } of part) checkedSheet(id);
    const files = await page.evaluate(async (rows) => {
      const files = [];
      for (const { id, svg } of rows) {
        try {
          files.push(await productPng(svg));
        } catch (error) {
          throw Error('Review ' + id + '. ' + error.message);
        }
      }
      return files;
    }, part.map(({ id, svg }) => ({ id, svg })));
    for (const [j, { id, section, label, svg }] of part.entries()) {
      const png = Buffer.from(files[j], 'base64');
      assert.equal(png.toString('ascii', 1, 4), 'PNG', id);
      assert.equal(png.readUInt32BE(16), 384, id);
      assert.equal(png.readUInt32BE(20), 384, id);
      assert.equal(png[25], 6, 'Expected transparency in ' + id);
      const hash = digest(png);
      assert(!hashes.has(hash), 'Duplicate PNG ' + id);
      hashes.add(hash);
      const base = section + '/' + id;
      const vector = 'SVG/' + base + '.svg';
      const image = 'PNG/' + base + '.png';
      entries.push([vector, svg], [image, png]);
      table.push([id, ...label, ...departments[section], vector, image]);
    }
    if (i % 480 === 0) console.log('Checked', i + part.length, 'of', products.length);
  }
} finally {
  await browser.close();
}
const csv = table.map((row) => row.map((field) => '"' + field.replaceAll('"', '""') + '"').join(','))
  .join('\r\n');
entries.push(['Index.csv', '\ufeff' + csv + '\r\n']);
const sums = entries.map(([path, value]) => {
  const bytes = value instanceof URL ? readFileSync(value) : value;
  return digest(bytes) + '  ' + path + '\n';
}).sort().join('');
entries.push(['SHA256SUMS', sums]);
const suffix = args.length === 1 ? '-' + digest(sums).slice(0, 16) : '';
deliver('Snacklist-Product-Illustrations' + suffix + '.zip', entries, {
  reproducible: true,
  immutable: suffix !== '',
});
