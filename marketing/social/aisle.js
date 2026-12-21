// Alternate edits of the Saturday shop. The caller taps her phone once per
// item. In the following shot the shopper crosses into cereal without turning.
const insertions = [0.28, 0.73, 1.18];
const trip = {
  call: {
    legs: [
      [0.14, 2.85],
      [3.65, 5.16],
      [5.58, 7.67],
      [9.07, 10.94],
    ],
    pickups: [5.05, 10.86, 13.62],
  },
  story: {
    legs: [
      [0.22, 2.59],
      [3.23, 4.52],
      [4.76, 5.91],
      [6.17, 7.53],
      [7.87, 9.52],
      [11.13, 12.41],
    ],
    pickups: [4.45, 7.49, 12.31],
  },
};
function actorAnna(t) {
  const tap = Math.max(...insertions.map((at) => Math.exp(-((t - at) ** 2) / 0.0038)));
  const nod = Math.sin(t * 4) * 0.04 + tap * 0.054;
  // Bun, hair and ear sit behind the jaw.
  circle(42, -132, 30, ink);
  circle(33, -119, 22, yellow);
  oval(7, -83, 59, 61, ink);
  path('M-30 -55Q-59 -32 -66 4H67Q57 -48 24 -57Z', yellow, ink, 4);
  path('M-17 -69L-18 -44Q1 -22 18 -44L14 -78Z', butter);
  path('M-27 -44Q-3 -18 25 -45L33 -40Q-2 -6 -37 -39Z', white);
  inside(
    0,
    -89,
    () => {
      path('M-44 -9Q-36 -53 3 -44Q47 -35 41 5Q28 47 -5 43Q-53 40 -44 -9Z', butter, ink, 3.8);
      path('M-52 -1Q-63 -56 -1 -56Q58 -54 48 10L32 20Q30 -5 10 -16Q-15 0 -43 -6Z', ink);
      oval(35, 12, 10, 12, butter, ink);
      oval(35, 26, 6, 8, yellow, ink, 2.5);
      line('M-39 -2Q-34 -8 -27 -4M-11 -7Q-2 -11 4 -5', ink, 3);
      for (const x of [-32, -5]) {
        if (t > 0.85 && t < 0.98) line('M' + (x - 4) + ' 8h9', ink, 3.3);
        else oval(x, 7, 3.5, 5.6, ink);
      }
      line('M-22 8l-5 7 6 1', ink, 2.5);
      line('M-23 24Q-10 34 -2 20', ink, 3.3);
      oval(10, 16, 6.6, 3.6, coral);
    },
    -0.15 - nod,
  );
  // The back of the phone faces the viewer. Her index finger reaches across.
  lineArm('M-48 -20L-73 -6L-83 -36', butter, 16);
  inside(
    -76,
    -39,
    () => {
      box(-22, -36, 44, 74, 7, mint, ink);
      circle(-11, -24, 5, ink);
      circle(0, 0, 6, white);
      box(-30, -4, 18, 30, 8, butter, ink);
      line('M-26 5h11M-25 12h10', ink, 2);
    },
    -0.23,
  );
  path('M39 -35Q65 -40 70 3H38Z', yellow);
  lineArm('M50 -15Q43 -5 28 -4L' + (-33 - 7 * tap) + ' -28', butter, 17);
  lineArm('M' + (-34 - 7 * tap) + ' -28l-15 -13', butter, 8);
  oval(-36 - 7 * tap, -27, 11, 10, butter);
}
function sharedList(t, vertical) {
  box(0, -130, 540, 1000, 0, paper, null);
  box(0, -130, 540, 348, 0, blue, null);
  type('NEXT SATURDAY    /    ANNA', 30, 43, 16, white, true);
  type('I put all three|on the list.', 29, 113, 45, white);
  inside(427, 218, () => actorAnna(t), 0, 1.2);
  box(0, 218, 540, 82, 0, white, null);
  line('M0 218H540', ink, 4);
  c.drawImage(logo, 30, 235, 48, 48);
  type('Snacklist', 89, 271, 34, ink);
  const count = insertions.filter((at) => t >= at).length;
  // The receiving household member stays visible during and after the add.
  box(462, 236, 47, 47, 14, mint, ink);
  type('B', 485, 269, 26, ink, true, 'center');
  const showCount = count > 0 && t < 1.78;
  if (showCount) box(247, 238, 199, 42, 18, sky, null);
  type(showCount ? count + ' new from Anna' : 'Ben’s phone', 346, 266, 20, blue, true, 'center');
  const enter = easeTravel(t, 1.4, 1.64);
  const added = insertions.map((at) => easeTravel(t, at, at + 0.24));
  let y = 300;
  inside(0, 0, () => {
    c.beginPath();
    c.rect(0, 300, 540, 580);
    c.clip();
    for (const [j, { label, image }] of globalThis.shopping.entries()) {
      const fresh = j < 3;
      const progress = fresh ? added[j] : 1;
      if (j === 3) y += enter * 99;
      const rowHeight = vertical && !fresh ? 62 : 68;
      const h = progress * rowHeight;
      if (h > 0) {
        inside(0, y, () => {
          c.beginPath();
          c.rect(0, 0, 540, h);
          c.clip();
          box(0, 0, 540, rowHeight, 0, fresh ? butter : white, null);
          line('M0 0H540', color('divider'), 2);
          c.globalAlpha = progress;
          c.translate(0, h - rowHeight + (rowHeight - 68) / 2);
          box(29, 15, 38, 38, 8, white, ink);
          c.drawImage(image, 87, 12, 44, 44);
          type(label, 149, 46, 31, ink, true);
        });
      }
      y += h;
    }
  });
  // An editorial snackbar over the animation. In the app itself the count
  // appears above the honey rows, as in the header just drawn.
  inside(0, (1 - enter) * 42, () => {
    c.globalAlpha = enter;
    box(29, 516, 482, 75, 21, ink, ink);
    type('3 items added by Anna', 270, 564, 30, white, true, 'center');
  });
}
const cards = {
  call: [
    ['That’s everything,|right?', 48],
    ['Yeah. Oh, wait,|can you grab|spaghetti?', 43],
    ['Got it.|Anything else?', 48],
    ['No, that’s it.', 43],
    ['Anna, I just left|that aisle.', 48],
    ['And, um…', 49],
    ['I live here now.', 54],
  ],
  story: [
    ['I sent him down the|pasta aisle three times.', 41],
    ['First it was|spaghetti.', 48],
    ['Well, then I remembered|the lasagna sheets.', 39],
    ['I finally get to cereal,|and she goes…', 43],
    ['Babe? Can you|grab penne?', 47],
    ['I live here now.', 54],
  ],
};
function subtitle(t, lines, i, id) {
  const elapsed = t - lines[i][0];
  const home = lines[i][1] === 'anna';
  const call = id === 'call';
  const after = lines[i][1] === 'cereal';
  const fg = home ? white : ink;
  box(0, -126, 540, 344, 0, home ? blue : after ? yellow : mint, null);
  box(0, 216, 540, 4, 0, ink, null);
  const label = after
    ? 'NEXT SATURDAY    /    IN STORE'
    : (call ? 'ON THE PHONE' : 'LAST SATURDAY') + '    /    ' + (home ? 'ANNA' : 'BEN');
  type(label, 31, 39, 16, fg, true);
  if (!after)
    for (let j = 0; j < 9; j++) {
      const h = 5 + 14 * Math.abs(Math.sin(j * 8 + t * 9));
      box(400 + j * 10, 33 - h / 2, 5, h, 2, fg, null);
    }
  if (after) {
    const split = lines[i][2].indexOf(globalThis.selected ? ' Got' : ' I ');
    type(lines[i][2].slice(0, split), 30, 105, 46);
    arrive(elapsed - (globalThis.selected ? 1.26 : 1.11), 9, () =>
      type(lines[i][2].slice(split + 1), 30, 166, globalThis.selected ? 47 : 49, blue),
    );
    return;
  }
  if (call && i === 3) {
    type('No, that’s it.', 30, 89, 43, fg);
    arrive(elapsed - (globalThis.selected?.ohDelay ?? 1.17), 9, () =>
      type('Oh! Lasagna sheets|for Sunday.', 30, 137, 42, yellow),
    );
  } else if (call && i === 5) {
    type('And, um…', 30, 108, 49, fg);
    arrive(elapsed - 1.13, 9, () => type('penne?', 30, 176, 62, yellow));
  } else {
    const [msg, sz] = i === 6 && globalThis.selected ? [lines[i][2], 51] : cards[id][i];
    const yy = 138 - (msg.split('|').length - 1) * sz * 0.515;
    type(msg, 30, yy, sz, fg);
  }
}
function walkBy(t, lines, i, id, vertical, after) {
  const extra = vertical ? 10 : 0;
  const { legs, pickups } = trip[id];
  const moves = after
    ? [
        [0, 1.14],
        [1.14, 2.38],
      ]
    : legs;
  const into = after ? t - lines[i][0] - 0.33 : t;
  const progress = moves.map(([start, end]) => easeTravel(into, start, end));
  const offset = progress.reduce((x, p, index) => x + (!after && index % 2 ? -1 : 1) * p, 0) * 540;
  const distance = progress.reduce((x, p) => x + p, 0) * 540;
  const speed = Math.min(
    1,
    progress.reduce((x, p) => x + 5 * Math.sin(Math.PI * p), 0),
  );
  const turn = after ? -1 : moves.findIndex(([start], index) => index > 0 && Math.abs(start - into) < 0.26);
  const left = !after && moves.filter(([start]) => into > start).length % 2 === 0 && into > moves[0][0];
  const inventory = pickups.filter((at) => t > at).length;
  const clock = after
    ? 26
    : inventory
      ? [0, 9, 17.15, 22.35][inventory] + Math.min(0.7, t - pickups[inventory - 1])
      : t * 0.76;
  const bob = t - lines[i][0];
  const oh = globalThis.selected?.ohDelay;
  // This is the scene clock. The title offset has already been removed.
  const reaction = oh && !after ? easeTravel(t - lines[3][0], oh, oh + 0.2) : undefined;
  box(0, -120, 540, 1000, 0, paper, null);
  inside(0, extra, () => {
    storeShelf(offset, extra, after);
    inside(
      270,
      612,
      () => {
        oval(1, 3, 185, 11, sky);
        if (turn > 0) {
          const at = moves[turn][0];
          const theta = easeTravel(into, at - 0.26, at + 0.26) * Math.PI;
          inside(-270, 0, () =>
            pivot(clock, (turn % 2 ? 1 : -1) * Math.cos(theta), distance, true, reaction),
          );
        } else {
          inside(
            left ? 108 : -108,
            0,
            () => {
              cart(clock, distance);
              shopper(t, distance, speed, false, {
                happy: after,
                farPhone: left,
                reaction,
                weary: !after && t > pickups[0] + 1.6,
                speaking: after
                  ? bob < 2.39
                  : id === 'call' && lines[i][1] === 'shopper' && bob < lines[i + 1][0] - lines[i][0] - 0.2,
              });
            },
            0,
            left ? -1 : 1,
            1,
          );
        }
      },
      0,
      0.96,
    );
    if (!after && !globalThis.selected)
      arrive(t - lines.at(-4)[0] - 0.37, 16, () => {
        path('M86 623H429L461 651H60Z', mint);
        type('WELCOME', 259, 644, 18, ink, true, 'center');
      });
  });
  subtitle(t, lines, i, id);
}
function audition(t, lines, index) {
  const n = Math.floor(index / 2);
  const local = t - n * 7;
  const bg = [mint, yellow, sky][n];
  const retelling = index % 2 === 0;
  box(0, -120, 540, 1000, 0, bg, null);
  locationStamp('THE VOICE OF ANNA');
  type('0' + (n + 1) + '   /   03', 33, 143, 21, ink, true);
  type(lines[index][1], 27, 209, 65, ink);
  inside(416, 318, () => actorAnna(local), 0, 1.52);
  box(0, 318, 540, 590, 0, blue, null);
  line('M0 318H540', ink, 4);
  type(retelling ? 'TELLING THE STORY' : 'ON THE PHONE', 31, 376, 17, yellow, true);
  type(
    retelling
      ? 'I sent him down the|pasta aisle three|times.'
      : 'No, that’s it.|Oh! Lasagna sheets|for Sunday.',
    30,
    446,
    46,
    white,
  );
  for (let i = 0; i < 3; i++) {
    box(31 + i * 160, 606, 150, 9, 4, edge, null);
    const p = i === n ? local / 7 : i < n ? 1 : 0;
    if (p > 0) box(31 + i * 160, 606, 150 * p, 9, 4, yellow, null);
  }
}
globalThis.aisle = (t, lines, vertical, id) => {
  const i = lines.findLastIndex(([start]) => t >= start);
  if (id === 'voices') return audition(t, lines, i);
  const phase = lines[i][1];
  if (phase === 'title') {
    box(0, -120, 540, 1000, 0, blue, null);
    if (!globalThis.selected) credit();
    type('One shared list.', 31, globalThis.selected ? 117 : 166, 60, white);
    type('Zero U-turns.', 31, globalThis.selected ? 199 : 243, 67, yellow);
    const step = easeTravel(t - lines[i][0], 0, 1.75);
    inside(
      (globalThis.selected ? 111 : 106) + 42 * step,
      630,
      () => {
        cart(26, step * 42);
        shopper(t, step * 42, Math.sin(Math.PI * step), true, { happy: true });
      },
      0,
      globalThis.selected ? 1.22 : 1.13,
    );
  } else if (phase === 'list' || (phase === 'cereal' && t - lines[i][0] < 0.33)) {
    sharedList(t - lines.at(-3)[0], vertical);
  } else walkBy(t, lines, i, id, vertical, phase === 'cereal');
};
