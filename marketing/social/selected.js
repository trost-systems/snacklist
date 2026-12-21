// Feed and portrait share the same 540-unit stage and the same audio clock.
globalThis.selectedCall = function selectedCall(t, lines, vertical) {
  const { titles } = globalThis.selected;
  const panel = titles.findIndex(([a, b]) => a <= t && t < b);
  if (panel < 0) {
    const shift = lines[0][0];
    const local = lines.map(([s, ...rest]) => [s - shift, ...rest]);
    globalThis.aisle(t - shift, local, vertical, 'call');
    return;
  }
  const elapsed = t - titles[panel][0];
  const before = panel === 0;
  box(0, -120, 540, 1000, 0, before ? yellow : blue, null);
  const fg = before ? ink : white;
  const accent = before ? blue : yellow;
  const p = Math.min(1, elapsed / 0.5);
  c.save();
  c.translate(0, vertical ? 23 : 0);
  // A turn going back to the aisle, then a straight run to checkout.
  c.save();
  c.lineWidth = 15;
  c.strokeStyle = accent;
  const route = before ? 'M205 140 H301 A32 32 0 0 1 301 204 H211' : 'M205 177 H337';
  c.setLineDash([300, 300]);
  c.lineDashOffset = 300 * (1 - p);
  c.stroke(new Path2D(route));
  c.setLineDash([]);
  c.globalAlpha = Math.min(1, Math.max(0, (p - 0.66) * 3));
  c.stroke(new Path2D(before ? 'M231 178 L202 204 L231 230' : 'M311 151 L340 177 L311 203'));
  c.restore();
  type('Grocery|shopping', 270, 322, 87, fg, false, 'center');
  const label = titles[panel][2].slice('Grocery shopping '.length);
  type(label, 270, 500, before ? 53 : 61, accent, false, 'center');
  c.restore();
};
const smooth = (p) => (p <= 0 ? 0 : p >= 1 ? 1 : p * p * (3 - 2 * p));
function clipRound(x, y, w, h, r) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.clip();
}
// Draw a portion of the real Flutter list at its logical coordinates.
// The original 358-wide captures have three physical pixels per unit.
function shot(img, sx, sy, sw, sh, dx = sx, dy = sy, dw = sw, dh = sh) {
  c.drawImage(img, sx * 3, sy * 3, sw * 3, sh * 3, dx, dy, dw, dh);
}
function gearList(t, h) {
  const { shots, claims } = globalThis.selected;
  // The crop starts below the list switcher. Flutter's larger text setting
  // keeps every name legible, with enough room for the four expanded rows.
  const crop = 75;
  c.translate(0, -crop);
  const index = claims.findLastIndex((at) => t >= at);
  if (index < 0) {
    shot(shots[0], 0, crop, 358, h);
    return;
  }
  const elapsed = t - claims[index];
  const p = smooth(elapsed / 0.23);
  const top = 124 + index * 63;
  // A claim adds 15 logical pixels, 14 on the last row without a divider.
  const height = index === claims.length - 1 ? 62 : 63;
  // Move the untouched rows together while the name fades into the new space.
  const current = shots[index + 1];
  const previous = shots[index];
  if (p === 1) {
    shot(current, 0, crop, 358, h);
  } else {
    shot(current, 0, crop, 358, top - crop);
    const boundary = top + 48 + (height - 48) * p;
    shot(current, 0, top + height, 358, h + crop - boundary, 0, boundary);
    // Keep the divider below both lines for the entire expansion.
    shot(current, 0, top + 1, 6, 8, 0, top, 358, boundary - top);
    // The checkbox and illustration stay centred as the name lifts.
    shot(previous, 0, top + 3, 88, 41, 0, top + 3 + 7 * p);
    shot(previous, 88, top + 6, 270, 32, 88, top + 6 - 6 * p);
    shot(current, 0, top + height - 2, 358, 2, 0, boundary - 2);
    c.save();
    c.globalAlpha = smooth((p - 0.47) / 0.53);
    shot(current, 88, top + 34, 270, 25, 88, top + 34 - 6 * (1 - p));
    c.restore();
  }
  const next = claims[index + 1];
  const release = next === undefined ? 1.65 : next - claims[index];
  c.save();
  c.globalCompositeOperation = 'multiply';
  c.globalAlpha = 0.72 * smooth((elapsed - 0.12) / 0.1) * (1 - smooth((elapsed - release) / 0.12));
  box(90, top + 34, 148, 24, 6, yellow, null);
  c.restore();
}
function dairyList(t, h) {
  const [img] = globalThis.selected.shots;
  shot(img, 0, 0, 358, h);
  const p = smooth((t - 0.48) / 0.34);
  if (p === 0) return;
  // Pull the actual row forward, keeping its source pixels and both lines.
  c.save();
  c.globalAlpha = p * 0.23;
  box(0, 0, 358, h, 0, ink, null);
  c.restore();
  c.save();
  const x = 12;
  const y = 198;
  const scale = 1 + 0.36 * p;
  c.translate(x, y);
  c.scale(scale, scale);
  const w = (358 - x * 2) / scale;
  c.save();
  clipRound(0, -26, w, 52, 9);
  shot(img, 0, 172, w, 52, 0, -26);
  c.restore();
  c.beginPath();
  c.roundRect(0, -26, w, 52, 9);
  c.strokeStyle = yellow;
  c.lineWidth = 3.6 * p;
  c.stroke();
  c.restore();
}
globalThis.productCard = function productCard(id, t, vertical) {
  const gear = id === 'camping';
  box(0, -120, 540, 1000, 0, blue, null);
  c.save();
  if (vertical) c.translate(0, 12);
  if (!gear) credit();
  if (gear) {
    type('Share a list with the boys.', 32, 84, 40, white);
    type('Pack it all.', 32, 153, 66, yellow);
  } else {
    type('Put the details', 32, 143, 57, white);
    type('right on the list.', 32, 204, 57, yellow);
  }
  const w = gear ? 472 : 460;
  const scale = w / 358;
  const height = gear ? 332 : 330;
  c.translate((540 - w) * 0.5, (gear ? 192 : 229) + (vertical ? 14 : 0) + 30 * (1 - smooth(t / 0.27)));
  c.scale(scale, scale);
  box(-1, -1, 360, height + 2, 20, white, ink, 4);
  clipRound(0, 0, 358, height, 19);
  c.imageSmoothingQuality = 'high';
  if (gear) gearList(t, height);
  else dairyList(t, height);
  c.restore();
};
