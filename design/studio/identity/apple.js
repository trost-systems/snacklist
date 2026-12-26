// The check has one transform for the entire film. Grow the fruit behind the
// finished stroke. Nothing ever relocates or scales the pen after it lands.
globalThis.makeApple = function makeApple({ marks, clock, ink, palettes }) {
  const { line, width, fruit, leaves, yellow, leaf } = marks.apple.motion;
  const scale = .79;
  const tx = 128 - 60 * scale;
  const ty = 104 - 60 * scale;
  const [x0, y0, , y1, x2, y2] = line.match(/[\d.]+/g).map(Number);
  const target = [tx + x0 * scale, ty + y0 * scale];
  const center = [(x0 + x2) / 2, (y1 + y2) / 2];
  const stem = leaves.match(/[\d.]+/g).slice(0, 2).map(Number);
  const routes = [
    'M29 64 C70 64 77 80 ',
    'M226 97 C176 97 155 79 ',
    'M32 169 C85 169 62 108 ',
  ].map((d) => d + target.join(' '));
  const cap = width * scale;
  const clamp = (n) => Math.max(0, Math.min(1, n));
  const ease = (n) => {
    const p = clamp(n);
    return p * p * (3 - 2 * p);
  };
  const arc = (cx, cy, amount) => `translate(${cx} ${cy}) scale(${amount}) translate(${-cx} ${-cy})`;
  // The lettering proofs keep all positions and beats. A solid change of hue
  // avoids a one-frame dark outline around the two coloured ends at frame 16.
  function toInk(from, frame) {
    if (frame <= 14 || from === ink) return from;
    if (frame >= 17) return ink;
    const t = ease((frame - 14) / 3);
    const channel = (hex, at) => Number.parseInt(hex.slice(at, at + 2), 16);
    return '#' + [1, 3, 5].map((at) =>
      Math.round(channel(from, at) * (1 - t) + channel(ink, at) * t)
        .toString(16).padStart(2, '0')
    ).join('');
  }
  const trim = (from, to) =>
    `pathLength="100" stroke-dasharray="${Math.max(to - from, .0001)} 101" stroke-dashoffset="${-from}"`;

  // The paths move into the actual first point of the check. Their tails
  // catch up with the tips just as the fourth note sounds.
  function arrivals(f, palette) {
    return routes.map((path, i) => {
      const start = clock.strokes[i].start;
      if (f < start || f >= 18) return '';
      const p = (f - start) / (18 - start);
      const finish = 100 - 78 * (1 - p) * (1 - .72 * p);
      const begin = 75 * ease((p - .07) / .93) + 25 * p;
      const weight = 14 + (cap - 14) * ease((f - 14) / 4);
      const color = palette.colors[i];
      const core = (palette.outline ? weight - 4.3 : weight) * (1 - ease((f - 15.25) / 1.75));
      const paint = (hue, thickness) =>
        `<path d="${path}" stroke="${hue}" stroke-width="${thickness}" ${trim(begin, finish)}/>`;
      if (palette.blendToInk) {
        return `<g data-trail="${i}">${paint(toInk(color, f), weight)}</g>`;
      }
      // Use the pen outline to absorb the colour instead of mixing the
      // incoming hues together for a frame at their intersection.
      const backing = color === ink || core < weight ? paint(ink, weight) : '';
      const fill = color === ink || core <= .01 ? '' : paint(color, core);
      return `<g data-trail="${i}">${backing}${fill}</g>`;
    }).join('');
  }

  function orchard(f) {
    if (f <= 24.8) return '';
    const grow = 1 - (1 - ease((f - 24.8) / 11.5)) ** 2;
    const spread = ease((f - 30) / 7);
    // Keep the leaves under the closed rim so they can't flash through
    // the unpainted gap at the top just before the pen arrives.
    const crown = 1 - (1 - clamp((f - 37) / 5.7)) ** 2.5;
    // Reveal the border from the bottom in both directions. By the time the
    // pen reaches the shoulders, the fruit is already at its resting size.
    const border = spread <= 0
      ? ''
      : `<path d="${fruit}" stroke="${ink}" stroke-width="${8 * ease((f - 30) / 1.8)}" ${
        spread < 1 ? trim(50 - 50 * spread, 50 + 50 * spread) : ''
      }/>`;
    const foliage = crown <= 0
      ? ''
      : `<path data-leaves="" d="${leaves}" stroke="${ink}" stroke-width="8" fill="${leaf}" transform="${
        arc(...stem, crown)
      }"/>`;
    return foliage +
      `<g transform="${arc(...center, grow)}"><path d="${fruit}" fill="${yellow}"/>${border}</g>`;
  }

  function tick(f) {
    if (f < 17.35) return '';
    const p = clamp((f - 17.35) / (27 - 17.35));
    const distance = p + .38 * p * (1 - p) - .045 * Math.sin(2 * Math.PI * p);
    const brush = p < 1 ? trim(0, 100 * distance) : '';
    return `<path data-tick="" d="${line}" stroke-width="${width}" stroke="${ink}" ${brush}/>`;
  }
  return (f, colors = 'orchard') => {
    const layers = arrivals(f, palettes[colors]);
    return `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${layers}` +
      `<g transform="translate(${tx} ${ty}) scale(${scale})">${orchard(f)}${tick(f)}</g></g>`;
  };
};
