// Dewdrop, in 30 fps frames. The check stays fixed from first contact to rest.
// Editorial comparisons may change the lettering. The master always uses Sprig.
globalThis.makeDewdrop = function makeDewdrop(kit) {
  const { ink, clock } = kit;
  const { line, fruit, leaves, leaf, yellow, width } = kit.marks.apple.motion;
  const smooth = (p) => p <= 0 ? 0 : p >= 1 ? 1 : p * p * (3 - 2 * p);
  const mix = (a, b, t) => a + t * (b - a);
  const [x0, y0, dx, dy, x2, y2] = line.match(/[\d.]+/g).map(Number);
  const s = .79;
  const left = 128 - 60 * s;
  const top = 104 - 60 * s;
  const anchor = [left + x0 * s, top + y0 * s];
  const center = [(x0 + x2) / 2, (dy + y2) / 2];
  const cap = width * s;
  const hues = kit.palettes.dewdrop.colors;
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const progress = (f, a, b) => clamp((f - a) / (b - a));
  const curve = (f, a, b) => smooth(progress(f, a, b));
  const ease = (t, n = 3) => 1 - (1 - clamp(t)) ** n;
  const about = (x, y, sx, sy = sx, rot = 0) =>
    'translate(' + x + ' ' + y + ') rotate(' + rot + ') scale(' + sx + ' ' + sy + ') translate(' + (-x) +
    ' ' + (-y) + ')';
  const trim = (start, finish) =>
    'pathLength="100" stroke-dasharray="' + Math.max(.0001, finish - start) +
    ' 110" stroke-dashoffset="' + (-start) + '"';
  const stroke = (path, color, weight, a, b, more = '') =>
    '<path ' + more + ' d="' + path + '" stroke="' + color +
    '" stroke-width="' + weight + '" ' + (a <= 0 && b >= 100 ? '' : trim(a, b)) + '/>';
  function tint(from, t) {
    if (t >= 1 || from === ink) return ink;
    if (t <= 0) return from;
    const hex = (c, i) => parseInt(c.slice(i, i + 2), 16);
    return '#' +
      [1, 3, 5].map((i) => Math.round(mix(hex(from, i), hex(ink, i), t)).toString(16).padStart(2, '0')).join(
        '',
      );
  }
  const v = { // Rounded seeds stretch in flight. Two leaves open in succession on the answer.
    routes: [[44, 55, 80, 42, 74, 98], [205, 73, 170, 54, 170, 114], [46, 162, 94, 169, 68, 124]],
    length: .052,
    weight: 16.5,
    fly: .43,
    turn: 21.45,
    fill: 26.15,
    grown: 34.2,
    rim: 29.7,
    closed: 36.6,
    text: 35,
    stagger: .61,
    raise: 8.2,
    leaf: 36.6,
    finish: 42,
  };
  function trails(f) {
    if (f >= 18) return '';
    return v.routes.map(([x, y, a, b, c, d], i) => {
      const start = clock.starts[i];
      if (f < start) return '';
      const q = progress(f, start, 18);
      const finish = 1 - (1 - v.length) * (1 - q) * (1 - v.fly * q);
      const tail = Math.min(finish, .26 * q + .74 * smooth((q - .065) / .935));
      const weight = mix(v.weight, cap, curve(f, 13.2, 18));
      const path = 'M' + x + ' ' + y + 'C' + [a, b, c, d, ...anchor].join(' ');
      return '<g data-trail="' + i + '">' +
        stroke(path, tint(hues[i], curve(f, 13.5, 17.25)), weight, 100 * tail, 100 * finish) + '</g>';
    }).join('');
  }
  function check(f) {
    if (f < 17.35) return '';
    const corner = Math.hypot(dx - x0, dy - y0) /
      (Math.hypot(dx - x0, dy - y0) + Math.hypot(x2 - dx, y2 - dy));
    const a = progress(f, 17.35, v.turn);
    const b = progress(f, v.turn, 27);
    // Keep velocity at the join and ease through the corner without lifting the pen.
    const tip = corner * (.72 * a + .28 * smooth(a)) +
      (1 - corner) * (.52 * b + .48 * smooth(b) + .21 * b * (1 - b));
    return stroke(line, ink, width, 0, 100 * tip, 'data-tick=""');
  }
  function crown(f) {
    if (f <= v.leaf) return '';
    if (f < v.finish + 2.55) {
      const pair = ['M58 37Q30 38 24 11Q54 7 58 37Z', 'M58 37Q57 9 94 6Q91 37 58 37Z'];
      return pair.map((d, i) => {
        const t = progress(f, v.leaf + 2.55 * i, v.finish + 2.55 * i);
        const size = ease(t, 2.4);
        return !t
          ? ''
          : '<path d="' + d + '" stroke="' + ink + '" stroke-width="8" fill="' + leaf + '" transform="' +
            about(58, 37, size, size, (i ? -18 : 18) * (1 - size)) + '"/>';
      }).join('');
    }
    return '<path data-leaves="" d="' + leaves + '" fill="' + leaf + '" stroke="' + ink +
      '" stroke-width="8"/>';
  }
  function apple(f) {
    if (f <= v.fill) return '';
    const p = progress(f, v.fill, v.grown);
    const scale = 1 - (1 - smooth(p)) ** 2;
    const stretch = .045 * Math.sin(Math.PI * progress(f, v.fill, 35)) ** 2;
    const spread = curve(f, v.rim, v.closed);
    let rim = '';
    if (spread > 0) {
      const joint = 50;
      const lo = joint * (1 - spread);
      const hi = joint + (100 - joint) * spread;
      rim = stroke(fruit, ink, 8 * curve(f, v.rim, v.rim + 1.65), lo, hi);
    }
    return crown(f) + '<g transform="' + about(...center, scale * (1 + stretch), scale * (1 - stretch)) +
      '"><path d="' + fruit + '" fill="' + yellow + '"/>' + rim + '</g>';
  }
  function word(f, face) {
    const data = kit.names[face];
    const [x, y, w, h] = data.viewBox.split(' ').map(Number);
    const factor = 181.524 / w;
    const text = data.paths.map((path, i) => {
      const at = v.text + v.stagger * i;
      const t = progress(f, at, at + 7.6);
      if (t <= 0) return '';
      const fade = t * 1.41;
      const offset = v.raise * (1 - smooth(t)) - 1.4 * Math.sin(Math.PI * t) ** 2;
      return '<g transform="translate(0 ' + offset / factor + ')" opacity="' + ease(fade, 2.5) + '">' + path +
        '</g>';
    }).join('');
    return '<g fill="' + ink + '" transform="translate(128 174.168) scale(' + factor + ') translate(' +
      (-x - w / 2) + ' ' + (-y - h / 2) + ')">' + text + '</g>';
  }
  return (frame, face = 'sprig') => {
    const f = Math.min(clock.end - 1, Math.max(0, frame));
    return '<g fill="none" stroke-linecap="round" stroke-linejoin="round">' + trails(f) +
      '<g transform="translate(' + left + ' ' + top + ') scale(' + s + ')">' + apple(f) + check(f) +
      '</g></g>' + word(f, face);
  };
};
