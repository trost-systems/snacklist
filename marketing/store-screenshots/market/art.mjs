// The art ends where the Flutter crop starts. Everything in the crop, including
// the Market runner, action buttons and the list switcher, comes from the app.
import { readFileSync } from 'node:fs';
import { Buffer } from 'node:buffer';
import { dinner } from '../../../design/studio/entry/journey/art.mjs';
import { printArt } from '../../../design/studio/lettering/assets.mjs';
import { signature } from '../../../design/studio/lettering/signatures.mjs';
import { catalogue } from '../../../design/studio/products/catalogue.mjs';

function svg(source) {
  const [, , w, h] = source.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
  const data = source.replace('<svg ', `<svg width="2000" height="${2000 * h / w}" `);
  return { src: 'data:image/svg+xml;base64,' + Buffer.from(data).toString('base64'), height: h / w };
}

const campaign = new URL('../../../design/studio/campaign/last-drop.svg', import.meta.url);
export const art = {
  sprig: svg(signature('sprig', 'horizontal-small')),
  drop: svg(readFileSync(campaign, 'utf8').replace('0 0 360 360', '-90 -100 540 540')),
  dinner: svg(dinner(printArt())),
  ...Object.fromEntries(['bread', 'oil', 'olives', 'croissant', 'tomatoes', 'present'].map(
    id => [id, svg(catalogue.find(p => p.id === id).svg)])),
};

// Runs in the offline, font-embedded studio page. Design units are 360 across
// for portrait, 1024 across for the feature graphic. Measure actual glyphs.
export async function draw({ art, palette, id, words, width, height, split }) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = split;
  const ctx = canvas.getContext('2d', { alpha: false });
  const feature = id === 'feature';
  const scale = width / (feature ? 1024 : 360);
  const top = split / scale;
  const tall = height / width > 2;
  const pad = height / width < 1.5;
  const areas = [];
  const lettering = [];
  let area = 0;
  ctx.fillStyle = palette.cover;
  ctx.fillRect(0, 0, width, split);
  ctx.scale(scale, scale);

  async function image(key, x, y, w, rotation = 0) {
    const img = new Image();
    img.src = art[key].src;
    await img.decode();
    const h = w * art[key].height;
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate(rotation * Math.PI / 180);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
  }

  function rays(x, y, s, angle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(s, s);
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = palette['on-cover'];
    ctx.lineCap = 'round';
    ctx.stroke(new Path2D('M0 0l-12-9 M10 -9l-3-15 M-7 11l-15-1'));
    ctx.restore();
  }

  await Promise.all([document.fonts.load('800 64px "Bricolage Grotesque"'), document.fonts.load('600 18px Inter')]);
  const x = feature ? 68 : 20;
  const logo = tall ? 143 : pad ? 106 : 122;
  const start = tall ? 26 : pad ? 14 : 18;
  const ceiling = start + logo * art.sprig.height;
  if (!feature) {
    await image('sprig', x - 3, start, logo);
    area += logo * logo * art.sprig.height;
  }

  function text(lines, y, span, max, heading, centre = false) {
    let ms;
    let size;
    for (size = max; size > 10; size -= .5) {
      ctx.font = heading ? '800 ' + size + 'px "Bricolage Grotesque"' : '600 ' + size + 'px Inter';
      ctx.letterSpacing = (heading ? -.035 * size : -.018 * size) + 'px';
      ms = lines.map(l => ctx.measureText(l));
      if (Math.max(...ms.map(m => m.width)) <= span) break;
    }
    const spacing = size * (heading ? .94 : 1.24);
    const first = y + ms[0].actualBoundingBoxAscent;
    ctx.fillStyle = palette['on-cover'];
    for (const [i, line] of lines.entries()) {
      const m = ms[i];
      const base = first + i * spacing;
      const left = centre ? (360 - m.width) / 2 : x;
      const box = [left, base - m.actualBoundingBoxAscent, m.actualBoundingBoxLeft + m.actualBoundingBoxRight,
        m.actualBoundingBoxAscent + m.actualBoundingBoxDescent];
      areas.push({ line, size, box: box.map(n => Math.round(n * scale)) });
      lettering.push({ line, left: left + m.actualBoundingBoxLeft, base, font: ctx.font, spacing: ctx.letterSpacing });
    }
    const bottom = first + (lines.length - 1) * spacing + ms.at(-1).actualBoundingBoxDescent;
    area += Math.max(...ms.map(m => m.width)) * (bottom - y);
    return bottom;
  }

  if (feature) {
    text(words.h, 181, 354, 78, true);
    await image('dinner', 581, 97, 427);
  } else if (id === 'drop') {
    // Bleed the bottle and pan handle off opposite edges, leaving room for
    // the type in the steam. The iPad is wider, with less headroom.
    const s = tall ? 1.15 : pad ? .67 : .93;
    await image('drop', (tall ? -24 : pad ? 118 : 24) - 90 * s,
      (tall ? 24 : pad ? 0 : 6) - 100 * s, 540 * s);
    const compact = pad && words.h.length > 2;
    text(words.h, ceiling + (tall ? 25 : 13), tall ? 180 : 184, compact ? 30 : pad ? 37 : 44, true);
  } else if (tall && ['lists', 'undo'].includes(id)) {
    const end = text([words.h.join(' ')], ceiling + 24, 324, 45, true, true);
    const sub = text([words.s.join(' ')], end + 14, 316, 18, false, true);
    const key = id === 'lists' ? 'present' : 'dinner';
    const w = Math.min(308, (top - sub - 33) / art[key].height);
    await image(key, (360 - w) / 2, sub + 18, w, id === 'lists' ? 12 : 0);
    if (id === 'lists') rays(180 - w * .28, sub + w * .24, 1, -.4);
  } else {
    const band = { together: 196, lists: 185, usual: 194, stores: 196, undo: 174, details: 201, bring: 180 }[id];
    const y = ceiling + (top - ceiling) * (tall ? .21 : id === 'details' ? .07 : .16);
    const end = text(words.h, y, band, tall ? 56 : pad ? 37 : 47, true);
    text(words.s, end + (tall ? 22 : pad ? 10 : 14), band + 6, tall ? 19 : pad ? 15 : 17, false);
    switch (id) {
      case 'together':
        await image('bread', 218, top * .23, 148, -12);
        rays(263, top * .23 + 21, .9, .13);
        break;
      case 'lists':
        await image('present', 208, top * .21, 152, 16);
        rays(247, top * .21 + 19, .87, -.06);
        break;
      case 'usual':
        await image('oil', 216, top * (tall ? .13 : .055), 154, 7);
        await image('olives', tall ? 188 : 215, tall ? top - 186 : 168, tall ? 151 : 121, -9);
        break;
      case 'details':
        await image('oil', 215, 8, 148, 8);
        break;
      case 'stores':
        await image('tomatoes', 226, top * (tall ? .12 : .067), 126, 8);
        await image('croissant', tall ? 166 : 206, tall ? top - 210 : top * .067 + 120, tall ? 187 : 148, -18);
        break;
      case 'undo':
      case 'bring':
        await image('dinner', 194, top * .31, 170);
        break;
    }
  }
  // Check the final illustration underneath every line before adding the
  // words. An accidental overlap can otherwise disappear into the dark type.
  const background = ctx.getImageData(0, 0, 1, 1).data;
  for (const { line, box: [left, y, w, h] } of areas) {
    const gap = Math.ceil(2 * scale);
    const pixels = ctx.getImageData(left - gap, y - gap, w + 2 * gap, h + 2 * gap).data;
    if (pixels.some((v, i) => v !== background[i % 4])) throw Error('Art touches “' + line + '” at ' + width);
  }
  ctx.fillStyle = palette['on-cover'];
  for (const { line, left, base, font, spacing } of lettering) {
    ctx.font = font;
    ctx.letterSpacing = spacing;
    ctx.fillText(line, left, base);
  }
  return { png: canvas.toDataURL('image/png').split(',')[1], areas, ratio: area * scale * scale / (width * height) };
}
