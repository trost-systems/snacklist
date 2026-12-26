// The browser draws only the caption and illustration. The build inserts
// the complete, verified Flutter crop into the untouched lower portion.
export async function cover({ record, art, palette, font, mark }) {
  const { id, words, size: [width, height], crop } = record;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  const scale = width / 360;
  const tall = height / width > 2;
  const view = Math.round(width * crop[3] / crop[2]);
  const start = height - view;
  const top = start / scale;
  const h = height / scale;
  ctx.scale(scale, scale);
  ctx.fillStyle = palette.cover;
  ctx.fillRect(0, 0, 360, h);
  const failures = [];
  const areas = [];
  let area = 0;

  async function image(uri, x, y, w, height, turn = 0) {
    const img = new Image();
    img.src = uri;
    await img.decode();
    ctx.save();
    ctx.translate(x + w / 2, y + height / 2);
    ctx.rotate(turn * Math.PI / 180);
    ctx.drawImage(img, -w / 2, -height / 2, w, height);
    ctx.restore();
  }

  function lines(texts, left, y, maxWidth, maxHeight, min, max, heading) {
    const style = heading ? font.story : font.row;
    const face = heading ? 'Bricolage Grotesque' : 'Inter';
    const spacing = style.spacing / style.px;
    for (let size = max; size >= min; size -= .5) {
      ctx.font = style.weight + ' ' + size + 'px "' + face + '"';
      ctx.letterSpacing = size * spacing + 'px';
      const glyphs = texts.map(text => ctx.measureText(text));
      const widths = glyphs.map(m => m.actualBoundingBoxLeft + m.actualBoundingBoxRight);
      const pitch = Math.max(style.height * size, ...glyphs.slice(1).map((m, i) =>
        glyphs[i].actualBoundingBoxDescent + m.actualBoundingBoxAscent + 4));
      const ascent = glyphs[0].actualBoundingBoxAscent;
      const total = ascent + (texts.length - 1) * pitch + glyphs.at(-1).actualBoundingBoxDescent;
      if (Math.max(...widths) > maxWidth || total > maxHeight) continue;
      const baseline = y + (maxHeight - total) / 2 + ascent;
      for (const [i, line] of texts.entries()) {
        const m = glyphs[i];
        const anchor = baseline + pitch * i;
        const x = left;
        const box = [x, anchor - m.actualBoundingBoxAscent, widths[i], m.actualBoundingBoxAscent + m.actualBoundingBoxDescent];
        const pixels = ctx.getImageData(...box.map((n, k) => Math.round(scale * (n + (k < 2 ? -3 : 6))))).data;
        if (pixels.some((v, k) => v !== pixels[k % 4])) failures.push('art ' + line);
        if (box[1] + box[3] > top - 4) failures.push('screen ' + line);
        ctx.fillStyle = palette['on-cover'];
        ctx.fillText(line, x + m.actualBoundingBoxLeft, anchor);
        areas.push({ line, size, box: box.map(n => Math.round(scale * n)) });
      }
      area += Math.max(...widths) * total;
      return true;
    }
    return false;
  }

  await Promise.all([
    document.fonts.load('800 64px "Bricolage Grotesque"'),
    document.fonts.load('600 18px Inter'),
  ]);
  const logo = tall ? 141 : 124;
  const startY = top * .075;
  await image(mark, 17, startY, logo, logo * .225);
  area += logo * logo * .225;
  if (id === 'squeeze') {
    const tip = tall ? 275 : 270;
    const rim = top - (tall ? 121 : 89);
    const factor = tall ? 1.18 : .86;
    const y = rim - (tall ? 37 : 26) - 187 * factor;
    await image(art.squeeze, tip - 325 * factor, y - 180 * factor, 600 * factor, 600 * factor);
    ctx.save();
    ctx.translate(tip, rim);
    ctx.rotate((tall ? 7 : 14) * Math.PI / 180);
    const brush = tall ? 1.085 : 1.025;
    await image(art.brush, -313 * brush, -400 * brush, 600 * brush, 600 * brush);
    ctx.restore();
  } else if (id === 'suggestion') {
    const side = tall ? 150 : 136;
    await image(art.tooth, 360 - side - 4, (top - side) * .46, side, side * 164 / 172, 12);
  } else if (id === 'stops') {
    const side = tall ? 124 : 110;
    await image(art.paste, 360 - side - 8, .055 * top, side, side);
    await image(art.bread, 360 - side - 10, top - side - 9, side, side, 4);
  } else {
    const side = tall ? 110 : 92;
    await image(art.banana, 360 - side - 12, .04 * top, side, side, -16);
    await image(art.banana, 360 - side - 8, top - side - 11, side, side, 5);
  }
  const areaHeight = top - (id === 'squeeze' ? (tall ? 116 : 95) : 0);
  const ceiling = startY + logo * .225 + Math.max(12, (areaHeight - 165) * .27);
  const wide = { squeeze: 189, suggestion: 196, stops: 223, share: 214 }[id];
  const band = Math.min(115, (areaHeight - ceiling) * .54);
  if (!lines(words.title, 20, ceiling, wide, band, 27, tall ? 58 : 51, true)) {
    failures.push('title too long');
  }
  const baseline = ceiling + band + 6;
  const room = Math.min(55, areaHeight - baseline - 5);
  if (!lines(words.line, 20, baseline, wide + 5, room, 15, 21, false)) failures.push('line too long');
  return {
    failures, areas, ratio: area / (360 * h), place: [0, start, width, view],
    png: canvas.toDataURL('image/png').split(',')[1],
  };
}
