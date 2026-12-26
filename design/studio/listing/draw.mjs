// The cover of one record (scenes.mjs) without its app pixels: shared by build.mjs
// and the store pipeline (marketing/store-screenshots/market.mjs), which each put
// the Flutter crop into `place`.
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { contrast, resolve } from '../colour/palette.mjs';
import { page } from '../lettering/assets.mjs';
import { signature } from '../lettering/signatures.mjs';
import { libraryArt } from '../review/product-art.mjs';
import { scale as font } from '../type/scale.mjs';
import { uri } from '../web/assets.mjs';
import { cover } from './cover.mjs';
import { fonts } from './review.mjs';

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');
function svg(source, width, height = width) {
  return uri(source.replace(/ width="\d+" height="\d+"/, '')
    .replace('<svg ', '<svg width="' + width + '" height="' + height + '" '));
}
export const mark = svg(signature('sprig', 'horizontal-small'), 1280, 288);
const groceries = libraryArt();
const squeeze = read('../campaign/squeeze/parts.svg')
  .replace('viewBox="0 0 360 360"', 'viewBox="-80 -180 600 600"');
assert(squeeze.includes('data-art="brush"') && squeeze.includes('<g data-art="tube"'));
const art = {
  squeeze: svg(squeeze.replace('data-art="brush"', 'data-art="brush" display="none"'), 2400),
  brush: svg(squeeze.slice(0, squeeze.indexOf('<g data-art="tube"')) + '</svg>', 2400),
  tooth: svg(read('../campaign/squeeze/tooth.svg'), 688, 656),
  ...Object.fromEntries(['bread', 'paste', 'banana'].map(id => [id, svg(groceries['groceries/' + id + '.svg'], 640)])),
};

export async function coverTab(browser) {
  const tab = await browser.newPage({ offline: true });
  await tab.setContent(page('<style>/*STYLE*/</style>', fonts, ''));
  return tab;
}

export async function drawCover(tab, record) {
  const { file, size, crop, theme } = record;
  const palette = resolve('whole', theme, 'light');
  assert(contrast(palette['on-cover'], palette.cover) >= 4.5);
  const { png, place, areas, ratio, failures } = await tab.evaluate(cover, { record, art, palette, font, mark });
  assert.deepEqual(failures, [], [file, ...failures].join(' · '));
  assert(ratio < .20, 'Too much lettering in ' + file);
  const [, , width, height] = place;
  const [, , w, h] = crop;
  assert.equal(height, Math.round(width * h / w));
  assert.equal(place[1] + height, size[1]);
  return { png: Buffer.from(png, 'base64'), place, areas, ratio };
}
