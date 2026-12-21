// Shared lettering, palette and motion for the social shorts.
function tub(x, y, scale, pattern = 0) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  const outline = 'M-54 -34 L54 -34 L43 42 Q42 49 34 49 H-34 Q-42 49 -43 42Z';
  path(outline, white, ink, 3);
  c.save();
  c.clip(new Path2D(outline));
  if (pattern === -1) {
    type('?', 0, 28, 68, blue, false, 'center');
  } else if (pattern === 0) {
    box(-60, -26, 120, 56, 0, blue, null);
    type('PLAIN', 0, 1, 20, white, true, 'center');
    type('10%', 0, 21, 15, yellow, true, 'center');
  } else if (pattern === 1) {
    circle(0, 0, 35, blue);
    type('0%', 0, 9, 24, white, true, 'center');
  } else if (pattern === 2) {
    for (let i = -80; i < 80; i += 30) box(i, -24, 14, 72, 0, mint, null);
    box(-55, -15, 110, 39, 0, white, null);
    type('GREEK', 0, 11, 20, blue, true, 'center');
  } else {
    path('M-70 15 Q-35 40 0 15 T70 15 L70 60 H-70Z', blue, null);
    type('BIO', 0, 7, 23, blue, true, 'center');
  }
  c.restore();
  path(outline, null, ink, 3);
  box(-59, -43, 118, 16, 6, blue);
  c.restore();
}
function speaker(x, y, tint, angle) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  box(-51, -74, 102, 148, 19, tint, ink, 5);
  for (const [dy, r] of [
    [-41, 19],
    [22, 36],
  ]) {
    circle(0, dy, r, ink);
    circle(0, dy, r * 0.8, blue);
    circle(0, dy, r * 0.5, ink);
    circle(0, dy, r * 0.24, white);
  }
  c.restore();
}
function message(x, y, w, txt, reply = false) {
  box(x, y, w, 76, reply ? [24, 24, 5, 24] : [24, 24, 24, 5], reply ? blue : white, ink, 4);
  type(txt, x + 20, y + 49, 32, reply ? white : ink);
}
function locationStamp(title) {
  c.drawImage(logo, 32, 25, 42, 42);
  type(title, 86, 52, 16, ink, true);
}
function credit() {
  c.drawImage(logo, 34, 32, 48, 48);
  type('Snacklist', 95, 69, 34, white);
}
globalThis.sketch = (id, t, lines, vertical, quick) => {
  const H = vertical ? 960 : 675;
  if (canvas.height !== H * 2) canvas.height = H * 2;
  c.setTransform(2, 0, 0, 2, 0, 0);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  const at = (i) => t - lines[i][0];
  const final = at(lines.length - 1) >= 0;
  box(0, 0, 540, H, 0, final ? blue : yellow, null);
  c.translate(0, (H - 675) * 0.38);
  c.save();
  c.beginPath();
  c.rect(0, -(H - 675) * 0.38, 540, H);
  c.clip();
  if (globalThis.selected && (id === 'pasta' || final)) {
    if (id === 'pasta') selectedCall(t, lines, vertical);
    else productCard(id, at(lines.length - 1), vertical);
  } else if (id === 'pasta') {
    if (quick) globalThis.aisle(t, lines, vertical, quick);
    else globalThis.pasta(t, lines, vertical);
  } else if (id === 'yogurt') {
    if (at(2) < 0) {
      locationStamp('THE DAIRY AISLE');
      message(33, 115, 268, 'Which yogurt?');
      arrive(at(1), 26, () => message(76, 226, 427, 'The one with the blue lid.', true));
      arrive(at(1) - 0.25, 44, () => {
        c.save();
        c.translate(324, 486);
        c.rotate(0.06);
        box(-152, -142, 304, 285, 15, white, ink, 6);
        box(-139, -129, 278, 235, 8, mint);
        circle(0, -11, 106, ink);
        circle(0, -11, 102, blue);
        c.beginPath();
        c.arc(0, -11, 87, 0, Math.PI * 2);
        c.strokeStyle = white;
        c.lineWidth = 2;
        c.stroke();
        type('YOGURT', 0, 0, 31, white, true, 'center');
        c.restore();
      });
      if (at(1) < 0.24) {
        tub(214 - Math.max(0, at(1)) * 1900, vertical ? 540 : 546, vertical ? 3 : 3.2, -1);
      }
      if (at(1) < 0) {
        for (let i = 0; i < 3; i++) circle(428 + i * 22, 260 - 5 * Math.sin(7 * t - i), 6, ink);
      }
    } else if (at(3) < 0) {
      locationStamp('THE DAIRY AISLE');
      type('That narrows|it down to the', 33, 155, 62);
      type('entire shelf.', 33, 293, 72, blue);
      for (let j = 0; j < 2; j++) {
        for (let i = 0; i < 4; i++)
          arrive(at(2) - 0.08 * (i + 4 * j), 36, () =>
            tub(68 + i * 135, 401 + 163 * j, 1.06, (i + 2 * j + 1) % 4),
          );
        box(-5, 454 + 163 * j, 550, 19, 0, white);
      }
    } else if (!final) {
      locationStamp('THE FOLLOW-UP TEXT');
      arrive(at(3) - (quick ? 0.58 : 0.47), 15, () => type('Plain.', 32, 166, 78));
      arrive(at(3) - (quick ? 1.36 : 1.43), 15, () => type('10% fat.', 32, 261, 78));
      arrive(at(3) - (quick ? 2.44 : 2.66), 15, () => type('500 g.', 32, 356, 78));
      tub(336, 533, 2.52);
    } else {
      credit();
      type('Put the details|right on the list.', 32, 196, 59, white);
      type('Yogurt · Plain · 10% · 500 g', 35, 367, 35, yellow);
      for (let i = 0; i < 3; i++) tub(88 + i * 182, 591, 1.4, [1, 0, 3][i]);
    }
  } else {
    if (at(4) < 0) {
      locationStamp('BOYS’ TRIP    /    GROUP CHAT');
      for (let i = 0; i < 4; i++)
        arrive(i ? at(i) : 1, 22, () => {
          const x = i % 2 ? 282 : 33;
          const y = 113 + 99 * i;
          const w = i ? 222 : 399;
          box(x, y, w, 76, [22, 22, 22, 5], i % 2 ? blue : white, ink, 4);
          type(lines[i][1], x + 16, y + 46, 19, i % 2 ? yellow : blue, true);
          type(lines[i][2], x + 77, y + 48, 30, i % 2 ? white : ink);
          speaker(81 + i * 125, 582, [white, mint, yellow, red][i], (i % 2 ? 1 : -1) * 0.09);
        });
    } else if (!final) {
      locationStamp('BOYS’ TRIP    /    THE CAMPSITE');
      type('Four speakers.', 32, 157, 63);
      arrive(at(4) - (quick ? 1.53 : 1.87), 15, () => type('No tent.', 32, 248, 81, blue));
      arrive(at(5), 25, () => {
        box(56, 311, 447, 126, [26, 26, 5, 26], blue, ink, 5);
        type('Surround sound,|though.', 80, 364, 42, white);
      });
      for (let i = 0; i < 4; i++)
        speaker(81 + i * 125, 582, [white, mint, yellow, red][i], (i % 2 ? 1 : -1) * 0.09);
    } else {
      credit();
      type('Before you|pack, pick', 32, 173, 62, white);
      type('“I’ll bring it”', 32, 331, 74, yellow);
      type('on the shared list.', 34, 403, 47, white);
      c.save();
      if (vertical) c.translate(0, 26);
      path('M100 694 L265 462 L466 694Z', mint, ink, 5);
      path('M265 462 L303 694 H423Z', yellow, ink, 5);
      path('M265 462 L215 694 H303Z', ink);
      path('M35 686 L284 438 M473 685 L247 438', null, white, 4);
      c.restore();
    }
  }
  c.restore();
  return canvas.toDataURL('image/jpeg', 0.962).split(',')[1];
};
