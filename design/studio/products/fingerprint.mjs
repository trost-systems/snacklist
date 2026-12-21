// Bind the asset to the order and geometry of the drawings it contains.
// Each recording checks only the sheets actually visible in that frame.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { catalogue } from './catalogue.mjs';
import { cell, sheets, side } from './raster.mjs';

export const runtime = new URL('../../../app/assets/market/', import.meta.url);
export const receipt = new URL('sheets.json', import.meta.url);
export const digest = (value) => createHash('sha256').update(value).digest('hex');
const rows = new Map(catalogue.map((p) => [p.id, p]));
export function drawingHash(sheet) {
  return digest(JSON.stringify([cell, side, sheet.ids.map((id) => [id, rows.get(id).svg])]));
}

const locations = new Map(sheets().flatMap((sheet) => sheet.ids.map((id) => [id, sheet])));
let committed;
const ready = new Map();
export function checkedSheet(id) {
  const page = locations.get(id);
  if (!page) throw Error('Unknown product art ' + id);
  const file = page.file;
  if (!ready.has(file)) {
    committed ??= new Map(JSON.parse(readFileSync(receipt, 'utf8')).map((row) => [row.file, row]));
    const row = committed.get(file);
    if (
      !row || row.source !== drawingHash(page) || row.count !== page.ids.length ||
      row.pixels !== digest(readFileSync(new URL(file, runtime)))
    ) {
      throw Error('Rebuild stale or missing ' + file + ' before using ' + id);
    }
    ready.set(file, row.pixels);
  }
  return ready.get(file);
}
