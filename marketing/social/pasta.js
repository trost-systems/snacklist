// Side-on tracking shot. The shelf position, gait and cart wheels share the same travel.
const sky = color('accent-soft');
const butter = color('honey-soft');
const glass = color('mint-soft');
const coral = color('tomato');
const pale = color('on-inverse');
const edge = color('on-accent-soft');
const tau = Math.PI * 2;
function inside(x, y, paint, rotation = 0, sx = 1, sy = sx) {
  c.save();
  c.translate(x, y);
  c.rotate(rotation);
  c.scale(sx, sy);
  paint();
  c.restore();
}
function oval(x, y, rx, ry, fill, outline = null, lw = 3) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, tau);
  c.fillStyle = fill;
  c.fill();
  if (outline) {
    c.strokeStyle = outline;
    c.lineWidth = lw;
    c.stroke();
  }
}
function line(d, col = ink, w = 3) {
  path(d, null, col, w);
}
function lineArm(d, fill, w) {
  line(d, ink, w + 6);
  line(d, fill, w);
}
function noodlePacket(x, y, tilt, style) {
  inside(
    x,
    y,
    () => {
      box(-18, -72, 36, 82, 5, style, ink);
      box(-13, -64, 26, 38, 5, yellow, ink);
      for (let i = -1; i <= 1; i++) line('M' + i * 6 + ' -60v29', color('honey-edge'), 2);
      box(-21, -74, 42, 7, 2, style, ink);
      circle(0, -17, 5, white);
    },
    tilt,
  );
}
function cart(t, travel, turning = false, side = 1) {
  // Wheels and basket stay level while the shopper moves.
  for (const x of [115, 228]) {
    line('M' + x + ' -32v17', ink, 8);
    circle(x, -13, 14, ink);
    circle(x, -13, 8, white);
    inside(
      x,
      -13,
      () => {
        line('M-5 0H5', blue, 3);
      },
      travel / 13,
    );
  }
  if (turning) line('M101 -106L111 -42Q112 -34 124 -34H235', ink, 9);
  else {
    path('M60 -144H81Q88 -144 90 -133L111 -42Q112 -34 124 -34H235', null, ink, 9);
    line('M60 -144H82', mint, 4);
  }
  // Project each grocery toward the center as the cart turns.
  const projected = (x) => 177 + (x - 177) * side;
  const offset = (x) => projected(x) - x;
  inside(
    projected(193),
    -95,
    () => {
      box(-14, -83, 29, 100, 14, yellow, ink);
      for (const dy of [-64, -46, -28]) line('M-11 ' + dy + 'l13 -6', ink, 3);
    },
    0.36 * side,
  );
  inside(offset(150), 0, () => {
    box(127, -161, 46, 74, 3, sky, ink);
    path('M127 -161L139 -177H162L173 -161Z', white);
    box(136, -180, 28, 5, 1, blue);
    circle(148, -141, 10, blue);
  });
  inside(offset(216), 0, () => {
    oval(216, -122, 21, 24, coral, ink);
    path('M215 -143Q212 -163 229 -165Q230 -149 215 -143', mint);
  });
  if (t > 9) arrive(t - 9, 28, () => noodlePacket(projected(107), -106, -0.16 * side, blue));
  if (t > 17.15) arrive(t - 17.15, 32, () => noodlePacket(projected(176), -97, 0.06 * side, coral));
  if (t > 22.35) arrive(t - 22.35, 22, () => noodlePacket(projected(244), -99, 0.25 * side, blue));
  path('M91 -127L262 -127Q264 -127 262 -120L244 -64Q242 -58 236 -58H108Z', yellow, ink, 4);
  for (let i = 0; i < 8; i++) line('M' + (116 + i * 17) + ' -112l' + (6 - i * 1.65) + ' 39', ink, 4);
  line('M91 -128H263', ink, 7);
}
// Joint positions for a relaxed swinging stride. The planted foot stays flat.
function leg(x, phase, amount, far, endCard = false) {
  // Each foot rolls forward over half a stride, then tracks the floor exactly.
  const part = (phase % tau) / tau;
  const landing = Math.min(1, part * 2);
  const step = (part < 0.5 ? -Math.cos(landing * Math.PI) : 3 - 4 * part) * 36 * amount;
  const lift = Math.sin(landing * Math.PI) * 14 * amount;
  const kneeX = x + step * 0.5 + lift * 0.75 + 5;
  const ankle = x + step;
  const pathD = 'M' + x + ' -111L' + kneeX + ' -65L' + ankle + ' ' + (-16 - lift);
  lineArm(pathD, endCard ? sky : far ? edge : blue, 26);
  inside(
    ankle,
    -lift,
    () => {
      path('M-15 -21L7 -21Q11 -15 23 -14Q32 -12 32 -4Q32 0 24 0H-15Z', white);
      line('M-14 -5H31', ink, 2);
      line('M5 -14l6 -5', ink, 2);
    },
    lift * 0.011,
  );
}
function shopper(t, walk, moving, endCard = false, expression = {}) {
  const happy = expression.happy ?? false;
  const phase = (walk * tau) / 144;
  const bounce = Math.abs(Math.sin(phase)) * 3.8 * moving;
  const speaking = expression.speaking ?? ((t > 3.5 && t < 4.96) || (t > 10.23 && t < 11.63));
  // The phone stays at his ear while the smile, eyelid and head tilt change.
  const reaction = expression.reaction;
  const tired = happy ? 0 : (reaction ?? Number(expression.weary ?? t > 14));
  leg(8, phase + Math.PI, moving, true, endCard);
  leg(-13, phase, moving, false, endCard);
  inside(0, -bounce, () => {
    // Keep the receiver in his right hand as he turns away from us.
    if (expression.farPhone) {
      lineArm('M19 -181L57 -155L46 -213', butter, 17);
      inside(45, -221, () => phone(0, 0), -0.35, -1, 1);
    } else {
      lineArm('M16 -182L44 -149L68 ' + (-144 + bounce), butter, 17);
      oval(68, -144 + bounce, 11, 10, butter, ink);
    }
    path(
      'M-38 -111L-32 -182Q-30 -201 -10 -204L11 -202Q29 -199 32 -179L41 -162L23 -152L26 -110Q-7 -101 -38 -111Z',
      mint,
      ink,
      4,
    );
    path('M-16 -224L-15 -201Q2 -184 14 -202L11 -227Z', butter);
    line('M-34 -119Q-7 -113 25 -119', ink, 2);
    inside(
      -2,
      -235,
      () => {
        path(
          'M-23 -34Q6 -65 31 -41Q41 -33 42 -13L51 -1Q53 3 42 5L39 18Q38 32 19 32L-1 29Q-28 25 -28 -8Z',
          butter,
          ink,
          3.8,
        );
        path(
          'M-22 8Q-45 -9 -41 -36Q-33 -68 -5 -64Q28 -74 40 -52Q49 -38 33 -34L6 -34Q7 -18 -6 -15L-7 11Z',
          ink,
        );
        for (const [x, y, r] of [
          [-33, -35, 17],
          [-31, -50, 13],
          [-12, -59, 13],
          [15, -58, 11],
          [37, -47, 13],
        ])
          circle(x, y, r, ink);
        oval(-9, -5, 9, 12, butter, ink);
        // Spectacles and a blink as he realizes he has to go back.
        circle(30, -12, 16, white);
        oval(30, -12, 16, 16, 'transparent', ink, 3.3);
        line('M15 -15L-3 -18', ink, 3);
        const blink = [2.5, 6.35, 9.17, 13.7, 16.9, 19.5, 22.58, 24.07].some((p) => t > p && t < p + 0.14);
        if (happy && (endCard || blink)) line('M22 -9Q29 -21 38 -9', ink, 3.7);
        else if (blink) line('M25 -9H36', ink, 3);
        else oval(t > 22 && !happy ? 27 : 34, -11, 3.2, 6 - 2 * tired, ink);
        line(
          `M${23 - 2 * tired} ${-24 + 2 * tired}Q29 ${-29 + 6 * tired} ${34 + tired} ${-26 + 2 * tired}`,
          ink,
          3,
        );
        if (happy) {
          const jaw = speaking ? Math.sin(t * 21) * 2.1 : 0;
          path('M14 9 Q25 13 40 8 Q36 ' + (35 + jaw) + ' 20 21 Q15 18 14 9Z', ink, ink, 2.1);
          path('M17 11Q28 14 38 10Q32 17 20 15Z', white, null);
          oval(26, 20 + jaw * 0.2, 5.1, 2.2, coral);
        } else if (speaking) oval(34, 14, 5, 3 + Math.sin(t * 23) * 2, ink);
        else if (reaction !== undefined) {
          line(
            `M${19 + 5 * tired} ${10 + 8 * tired}Q${28 + 2 * tired} ${24 - 13 * tired} 39 ${11 + 5 * tired}`,
            ink,
            3.3,
          );
        } else line(tired ? 'M24 18Q30 12 39 15' : 'M27 12Q33 18 39 13', ink, 3);
        oval(11, 7, 6, 3, coral);
      },
      happy ? -0.07 : 0.065 * tired,
    );
    // Sleeve, elbow, phone and fingers in the foreground.
    if (happy || expression.farPhone) {
      // He can put the phone away and push the cart with both hands.
      lineArm('M-22 -180L-10 -141L59 ' + (-143 + bounce), butter, 17);
      path('M-10 -179 Q-22 -207 -37 -182L-31 -151L-3 -159Z', mint);
      oval(62, -143 + bounce, 11, 10, butter, ink);
      line('M61 ' + (-145 + bounce) + 'l7 1', ink, 2);
      return;
    }
    lineArm('M-21 -178L-48 -147', butter, 17);
    path('M-11 -180Q-22 -209 -40 -184L-52 -167L-27 -151Z', mint);
    lineArm('M-48 -147L-25 -211', butter, 17);
    phone(-18, -225);
  });
}
// The cart passes in front of the shopper during a turn. In the center pose
// the shopper faces the viewer, with the basket hiding his legs for a beat.
function pivot(t, heading, travel, continuous = false, reaction = undefined) {
  const pose = { farPhone: continuous && heading < 0, reaction };
  const facing = heading < 0 ? -1 : 1;
  const front = 1 - Math.abs(heading);
  const x = 270 - 108 * heading;
  const y = -8 * front;
  const basketX = 270 + 69 * heading;
  if (front < 0.02) {
    inside(
      x,
      0,
      () => {
        cart(t, travel);
        shopper(t, travel, 0, false, pose);
      },
      0,
      facing,
      1,
    );
    return;
  }
  inside(x, y, () => {
    if (front < 0.38) {
      inside(0, 0, () => shopper(t, travel, front * 1.35, false, pose), 0, facing, 1);
      return;
    }
    const look = heading * 9;
    for (const dir of [-1, 1]) {
      inside(dir * 18, 0, () => leg(0, (travel * tau) / 144, 0.2, dir < 0), 0, dir, 1);
    }
    path('M-42 -110L-42 -178Q-41 -207 -6 -202H8Q41 -207 42 -178L42 -110Q0 -102 -42 -110Z', mint, ink, 4);
    box(-14, -222, 28, 30, 11, butter);
    inside(look, -234, () => {
      oval(0, -11, 44, 43, butter, ink, 4);
      for (const [a, b, r] of [
        [-39, -29, 12],
        [-34, -45, 15],
        [-13, -52, 18],
        [8, -57, 13],
        [25, -51, 14],
        [38, -37, 15],
        [41, -24, 9],
      ])
        circle(a, b, r, ink);
      oval(0, -43, 37, 12, ink);
      line('M-5 -9H6', ink, 4);
      for (const dir of [-1, 1]) {
        oval(dir * 20 + look, -10, 16, 16, white, ink, 3.3);
        oval(dir * 20 + look * 1.3, -10, 3.3, 5, ink);
        oval(dir * 25 + look, 9, 5, 3, coral);
      }
      line('M' + look + ' -1l4 4h-5', ink, 2);
      if (reaction === undefined) line('M' + (look - 6) + ' 15h13', ink, 3);
      else line(`M${look - 9} 14q9 ${9 - 18 * reaction} 18 0`, ink, 3);
    });
    inside(
      0,
      0,
      () => {
        lineArm('M-34 -177L-64 -147L-59 -218', butter, 17);
        path('M-20 -173Q-32 -208 -49 -184L-58 -166L-35 -153Z', mint);
        phone(-52, -226);
        lineArm('M35 -175L57 -143L35 -134', butter, 18);
        path('M20 -173Q32 -208 49 -184L58 -166L35 -153Z', mint);
      },
      0,
      continuous ? 1 : facing,
      1,
    );
  });
  const w = 1 - 0.27 * front;
  const grip =
    x + (continuous ? (front < 0.38 ? (facing === 1 ? 68 : -62) : 35) : (68 - 33 * front) * facing);
  const handleY = -144 + 4 * front;
  line(
    'M' +
      grip +
      ' ' +
      handleY +
      'L' +
      (basketX - facing * 74 * w) +
      ' -133L' +
      (basketX - facing * 62 * w) +
      ' -85',
    ink,
    8,
  );
  line('M' + (grip - 10) + ' ' + handleY + 'h20', mint, 4);
  if (!continuous || front >= 0.38) oval(grip, handleY, 11, 10, butter, ink);
  inside(
    basketX,
    7 * front,
    () => {
      // The foreshortened side shares the profile cart's stock and moving wheels.
      inside(-177, 0, () => cart(t, travel, true, continuous ? Math.abs(heading) : 1));
    },
    0,
    w * facing,
    1,
  );
}
function phone(x, y) {
  inside(
    x,
    y,
    () => {
      box(-12, -27, 24, 55, 6, blue, ink);
      circle(0, -19, 3, white);
      box(-19, -8, 21, 27, 9, butter, ink);
      line('M-8 -1H-2M-8 5H-2', ink, 2);
    },
    0.15,
  );
}
function storeShelf(offset, extra, checkout = false) {
  box(0, 218 - extra, 540, 470 + extra, 0, pale, null);
  // Muted stock sits behind the dark-contoured shopper.
  for (let row = 0; row < 3; row++) {
    const y = 390 + row * 83;
    for (let i = -1; i < (checkout ? 37 : 25); i++) {
      const x = 45 * i - offset;
      if (x < -46 || x > 542) continue;
      const h = 55 + ((i + row * 2 + 10) % 3) * 8;
      const cereal = i >= 12;
      box(x, y - h, 39, h, cereal ? 4 : 7, [sky, glass, white][(i + row + 4) % 3], null);
      box(x + 2, y - h + 5, 35, cereal ? 9 : 5, 3, white, null);
      if (cereal) oval(x + 20, y - h + 30, 11, 11, white);
      else for (let j = 0; j < 4; j++) box(x + 9 + 6 * j, y - h + 14, 3, h - 22, 1, white, null);
    }
    box(-8, y, 556, 10, 0, sky, null);
    for (let x = 28 - (offset % 135); x < 565; x += 135) box(x, y + 1, 36, 8, 2, white, null);
  }
  box(0, 566, 540, 120, 0, paper, null);
  line('M0 566H540', sky, 4);
  for (let i = -2; i < 8; i++) {
    const x = i * 124 - (offset % 124);
    line('M' + x + ' 566l' + (x - 270) * 0.4 + ' 255', sky, 2);
  }
  if (extra) line('M0 730H540', sky, 2);
  line('M0 633H540', sky, 2);
  for (const [x, label] of [
    [270 - offset, '04   Pasta'],
    [810 - offset, '05   Cereal'],
    ...(checkout ? [[1350 - offset, 'Checkout']] : []),
  ]) {
    if (x < -150 || x > 690) continue;
    inside(x, 269, () => {
      line('M-60 -' + (55 + extra) + 'V-28M60 -' + (55 + extra) + 'V-28', ink, 3);
      box(-119, -27, 238, 53, 13, label === 'Checkout' ? mint : blue, ink, 4);
      type(label, 0, 10, 31, label === 'Checkout' ? ink : white, false, 'center');
    });
  }
}
function caption(t, lines) {
  const i = lines.findLastIndex(([start]) => start <= t);
  const e = t - lines[i][0];
  const narr = lines[i][1] === 'narrator';
  const home = lines[i][1] === 'caller';
  const base = narr ? yellow : home ? blue : mint;
  const fg = home ? white : ink;
  box(0, -125, 540, 343, 0, base, null);
  box(0, 216, 540, 4, 0, ink, null);
  if (narr) {
    type('FIELD NOTES     /     THE SUPERMARKET', 31, 37, 15, ink, true);
  } else {
    type(home ? 'ON THE PHONE     /     AT HOME' : 'ON THE PHONE     /     IN STORE', 31, 37, 15, fg, true);
    for (let j = 0; j < 9; j++) {
      const h = 6 + 14 * Math.abs(Math.sin(j * 8 + t * 9));
      box(400 + j * 10, 31 - h / 2, 5, h, 2, fg, null);
    }
  }
  const cue = [
    ['Here we see the Saturday|shopper leaving the|pasta aisle.', 39],
    ['That’s everything,|right?', 46],
    ['Yeah. Oh, wait!|Can you grab some|spaghetti?', 43],
    ['And back he goes.', 48],
    ['Got it.|Anything else?', 50],
    ['No, that’s it.', 43],
    ['For the third time in|a minute, he enters|the pasta aisle.', 42],
    ['Um, while you’re there…|do we have penne?', 39],
    ['He lives here now.', 49],
  ][i];
  const [msg, sz] = cue;
  const yy = i === 5 ? 91 : 134 - (msg.split('|').length - 1) * sz * 0.515;
  type(msg, 30, yy, sz, fg);
  if (i === 5) arrive(e - 1.73, 12, () => type('Oh! Lasagna sheets|for Sunday.', 30, 138, 41, yellow));
}
function easeTravel(t, start, stop) {
  const u = Math.max(0, Math.min(1, (t - start) / (stop - start)));
  return u * u * (3 - 2 * u);
}
globalThis.pasta = (t, lines, vertical) => {
  const final = t >= lines[9][0];
  if (final) {
    box(0, -116, 540, 966, 0, blue, null);
    credit();
    type('One shared list.', 31, 174, 60, white);
    type('Fewer U-turns.', 31, 250, 62, yellow);
    inside(
      133,
      620,
      () => {
        cart(t, 0);
        shopper(t, 0, 0, true);
      },
      0,
      1.05,
    );
    return;
  }
  const outward = easeTravel(t, 0.95, 3.7);
  const first = easeTravel(t, 7.56, 9.8);
  const away = easeTravel(t, 10.22, 12.76);
  const second = easeTravel(t, 15.14, 17.89);
  const offset = 540 * (outward - first + away - second);
  const distance = 540 * (outward + first + away + second);
  const left = (t >= 7.56 && t < 10.22) || t >= 15.14;
  const moving = Math.min(
    1,
    5 * [outward, first, away, second].reduce((s, x) => s + Math.sin(Math.PI * x), 0),
  );
  const extra = vertical ? 10 : 0;
  const turn = [7.56, 10.22, 15.14].find((u) => Math.abs(t - u) < 0.31);
  box(0, 0, 540, 870, 0, paper, null);
  inside(0, extra, () => {
    storeShelf(offset, extra);
    inside(
      270,
      612,
      () => {
        c.translate(-270, -627);
        oval(271, 630, 185, 11, sky);
        if (turn !== undefined) {
          const theta = easeTravel(t, turn - 0.31, turn + 0.31) * Math.PI;
          inside(0, 627, () => pivot(t, (turn === 10.22 ? -1 : 1) * Math.cos(theta), distance));
        } else
          inside(
            left ? 378 : 162,
            627,
            () => {
              cart(t, distance);
              shopper(t, distance, moving);
            },
            0,
            left ? -1 : 1,
            1,
          );
      },
      0,
      0.96,
      0.96,
    );
    // A little welcome mat finishes the narrator’s joke.
    arrive(t - 23.9, 18, () => {
      path('M86 623H429L461 651H60Z', mint);
      type('WELCOME', 259, 644, 18, ink, true, 'center');
    });
  });
  caption(t, lines);
};
