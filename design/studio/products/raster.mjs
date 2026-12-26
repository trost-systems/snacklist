// Authoring tool. Uses the same pinned Chromium as the other studio exports.
// CI verifies the source and artifact hashes without starting a browser.
import { Buffer } from 'node:buffer';
import process from 'node:process';
import { isMain } from './main.mjs';
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { sets } from './catalogue.mjs';

export const side = 8;
export const cell = 96;

// Each table uses a fixed slot per product, independent of all other
// departments. A one-drawing change repacks at most one small asset.
export function sheets() {
  const batches = [];
  for (const [family, entries] of Object.entries(sets)) {
    const ids = entries.map(([id]) => id);
    for (let i = 0; i < ids.length; i += side * side) {
      const part = ids.slice(i, i + side * side);
      batches.push({
        family,
        file: `goods-${family}-${i / side / side}.webp`,
        rows: Math.ceil(part.length / side),
        ids: part,
      });
    }
  }
  return batches;
}

export async function render(illustrations, consume, only = []) {
  const { chromium } = createRequire(import.meta.url)('../../../e2e/node_modules/playwright');
  const browser = await chromium.launch();
  const images = new Map(illustrations.map(({ id, svg }) => [id, svg]));
  try {
    const page = await browser.newPage();
    for (const sheet of sheets()) {
      if (only.length && !only.includes(sheet.family)) continue;
      const data = await page.evaluate(async ({ products, rows, side, cell }) => {
        function canvas(width, height) {
          const surface = document.createElement('canvas');
          surface.width = width;
          surface.height = height;
          return surface.getContext('2d', { willReadFrequently: true });
        }
        const atlas = canvas(side * cell, rows * cell);
        const proof = canvas(side * 113, rows * 109);
        const marks = [];
        const pixels = [];
        const png = (ctx) => ctx.canvas.toDataURL('image/png').split(',')[1];
        for (const [index, [id, svg]] of products.entries()) {
          const x = index % side;
          const y = Math.floor(index / side);
          const ctx = canvas(cell, cell);
          const image = new Image();
          image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
            svg.replace('<svg ', `<svg width="${cell}" height="${cell}" `),
          );
          try {
            await image.decode();
          } catch {
            throw Error('Cannot draw ' + id);
          }
          ctx.drawImage(image, 0, 0, cell, cell);
          const rgba = ctx.getImageData(0, 0, cell, cell).data;
          let l = cell, t = cell, r = -1, b = -1, n = 0;
          for (let i = 0; i < rgba.length; i += 4) {
            if (rgba[i + 3] < 32) continue;
            const px = i / 4 % cell, py = Math.floor(i / 4 / cell);
            l = Math.min(l, px);
            r = Math.max(r, px);
            t = Math.min(t, py);
            b = Math.max(b, py);
            n++;
          }
          marks.push({ id, margin: [l, t, cell - 1 - r, cell - 1 - b], fill: n / cell / cell });
          pixels.push(png(ctx));
          atlas.drawImage(ctx.canvas, x * cell, y * cell);

          // Product-size strip against the two papers, plus an enlargement.
          proof.save();
          proof.translate(x * 113, y * 109);
          proof.fillStyle = '#fffaed';
          proof.fillRect(0, 0, 113, 109);
          proof.fillStyle = '#34202b';
          proof.fillRect(68, 42, 45, 43);
          proof.drawImage(ctx.canvas, 0, 10, 69, 69);
          proof.drawImage(ctx.canvas, 74, 5, 32, 32);
          proof.drawImage(ctx.canvas, 74, 47, 32, 32);
          proof.fillStyle = '#29151c';
          proof.font = '12px sans-serif';
          proof.textAlign = 'center';
          proof.fillText(id, 56, 101, 108);
          proof.restore();
        }
        return { marks, pixels, atlas: png(atlas), proof: png(proof) };
      }, {
        products: sheet.ids.map((id) => [id, images.get(id)]),
        rows: sheet.rows,
        side,
        cell,
      });
      await consume(sheet, data);
    }
  } finally {
    await browser.close();
  }
}

export function concerns({ id, margin, fill }) {
  const [l, t, r, b] = margin;
  const issues = [];
  if (Math.min(...margin) < 2) issues.push('edge');
  if (Math.abs(l - r) > 16 || Math.abs(t - b) > 16) issues.push('centre');
  if (fill < .12 || fill > .79) issues.push('weight');
  return issues.length
    ? id + ' ' + issues.join('+') + ' ' + margin.join('/') + ' ' + fill.toFixed(2)
    : '';
}

if (isMain(import.meta.url)) {
  const { catalogue } = await import('./catalogue.mjs');
  const [dir, ...families] = process.argv.slice(2);
  if (!dir || families.some((f) => !Object.hasOwn(sets, f))) {
    throw Error('raster.mjs <proof-directory> [families…]');
  }
  mkdirSync(dir, { recursive: true });
  await render(catalogue, (sheet, { proof, marks }) => {
    const target = sheet.file.replace('.webp', '.png');
    writeFileSync(join(dir, target), Buffer.from(proof, 'base64'));
    console.log(target, marks.length, 'drawings', marks.map(concerns).filter(Boolean).join(' • '));
  }, families);
}
