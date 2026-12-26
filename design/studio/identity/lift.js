// The earlier motion comparison and the silent Orchard proofs share one clock.
// The drawing functions have no playback controls or audio dependencies.
globalThis.makeLift = function makeLift({ clock, names, ink }) {
  const { lift } = clock;
  const smooth = (p) => p <= 0 ? 0 : p >= 1 ? 1 : p * p * (3 - 2 * p);
  const mix = (a, b, p) => a + p * (b - a);
  const bezier = (a, b, t) => 3 * t * (1 - t) * (a * (1 - t) + b * t) + t ** 3;
  function sample(keys, f, axis = 0) {
    if (typeof keys === 'number') return keys;
    if (typeof keys[0] === 'number') return keys[axis];
    const right = keys.findIndex((k) => k.t > f);
    if (right < 0) return keys.at(-1).s[axis];
    if (right === 0) return keys[0].s[axis];
    const left = keys[right - 1];
    const p = (f - left.t) / (keys[right].t - left.t);
    let lo = 0;
    let hi = 1;
    for (let n = 0; n < 15; n++) {
      const t = (lo + hi) / 2;
      if (bezier(left.o.x, left.i.x, t) < p) lo = t;
      else hi = t;
    }
    return mix(left.s[axis], left.e[axis], bezier(left.o.y, left.i.y, (lo + hi) / 2));
  }
  function lettering(f, mark, type) {
    const data = names[type];
    const [x, y, width, height] = data.viewBox.split(' ').map(Number);
    const scale = 181.524 / width;
    const paths = data.paths.map((path, i) => {
      const frame = lift[i];
      const opacity = sample(frame.opacity, f) / 100;
      if (opacity === 0) return '';
      const offset = mark === 'apple'
        ? 7 * (1 - smooth((f - frame.position[0].t) / 8))
        : sample(frame.position, f, 1) - frame.position.at(-1).s[1];
      return `<g transform="translate(0 ${offset / scale})" opacity="${opacity}">${path}</g>`;
    }).join('');
    const fill = type === 'current' && mark === 'tile' ? '#0f1530' : ink;
    return `<g fill="${fill}" transform="translate(128 174.168) scale(${scale}) translate(${-x - width / 2} ${
      -y - height / 2
    })">${paths}</g>`;
  }
  return { smooth, mix, sample, lettering };
};
