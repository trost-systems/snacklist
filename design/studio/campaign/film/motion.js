// Seekable in either direction. All props move from an explicit joint or fall
// from it. Durations use 30 fps. No per-frame timers or unseeded randomness.
const phase = (f, start, finish) => Math.max(0, Math.min(1, (f - start) / (finish - start)));
function ease(f, start, finish) {
  const u = phase(f, start, finish);
  return u * u * (3 - 2 * u);
}
const part = (key) => movie.querySelector('[data-part="' + key + '"]');
const attr = (node, key, value) => node.setAttribute(key, String(value));
const opacity = (node, value) => attr(node, 'opacity', value);
const move = (node, value) => attr(node, 'transform', value);
const delta = (x, y) => `translate(${x} ${y})`;
const disclose = (id, yes) => element(id).style.display = yes ? '' : 'none';
function pour(f) {
  // The bottle rocks on its lip, so the drop hangs from the same point until release.
  const effort = ease(f, 2, 12) - ease(f, 12, 17);
  const tilt = ease(f, 16, 27) - ease(f, 32, 49);
  const release = ease(f, 28, 47);
  const x = 4 * effort + 8 * release;
  const y = 4 * effort - 4 * tilt - 16 * release;
  const wrist = delta(247 + x, 162 + y) + ` rotate(${4 * effort - 6 * tilt + 3 * release})`;
  move(part('bottle'), wrist + ' translate(14 5) rotate(25)');
  move(part('bead'), wrist + ' translate(-247 -162)');
  opacity(part('bead'), 1 - ease(f, 31, 34));
  move(part('effort'), delta(-13 * tilt - 3, 0));
  opacity(part('effort'), .65 * effort + tilt);
  const fall = phase(f, 28, 39);
  const stretch = ease(f, 7, 28);
  const scaleY = .83 + .27 * stretch - .12 * fall;
  const tx = 247 + 4 * effort - 4 * fall;
  const ty = 166 + 4 * effort - 4 * tilt + 68 * fall * fall;
  move(part('drop'), delta(tx, ty) + ` scale(${1.04 - .08 * stretch} ${scaleY}) translate(-248 -182)`);
  opacity(part('drop'), 1 - ease(f, 37, 39));
  move(part('rays'), delta(tx - 248, ty - 173));
  opacity(part('rays'), (1 - ease(f, 26, 34)) * (1 - .65 * effort));
  const fizz = ease(f, 36, 39) - ease(f, 44, 52);
  opacity(part('sizzle'), 1 - ease(f, 4, 27) + fizz);
  // New steam grows from the hot pan instead of translating an entire drawing.
  const t = f / 8;
  const w = Math.sin(t) * 5;
  attr(
    part('steam'),
    'd',
    `M86 236Q${72 + w} 227 81 218T${76 - w} 201M108 225C${101 - w} 217 111 214 110 208M305 247Q${
      297 + w
    } 241 307 234`,
  );
  opacity(element('splash'), 1);
  // Three larger beads and two smaller ones have independent ballistic arcs.
  const drops = [[-36, 25, 11], [-18, 43, 13], [25, 32, 12], [44, 17, 10], [4, 25, 9]];
  for (const [i, node] of [...element('splash').children].entries()) {
    const [range, h, duration] = drops[i];
    const p = phase(f, 36 + i * .45, 36 + i * .45 + duration);
    const size = (.82 - .065 * i) * (ease(p, 0, .13) - ease(p, .54, 1));
    const a = 180 / Math.PI * Math.atan2(range, 4 * h * (1 - 2 * p));
    move(node, delta(242 + range * p, 247 - 4 * h * p * (1 - p)) + ` rotate(${a}) scale(${size})`);
  }
}

function tap(f) {
  // One short in-progress query. The history target never changes position.
  const query = f < 64 ? 'o' : f < 70 ? 'ol' : 'oli';
  for (const node of movie.querySelectorAll('[data-query]')) node.textContent = query;
  move(element('caret'), delta((query.length - 3) * 5, 0));
  opacity(element('caret'), 1 - ease(f, 81, 83) + ease(f, 93, 95));
  const touch = ease(f, 94, 98) - ease(f, 103, 110);
  const press = ease(f, 98, 100) - ease(f, 105, 110);
  opacity(element('pressed'), press);
  opacity(element('finger'), touch * .8);
  const wave = ease(f, 98, 110);
  const dot = element('finger').firstElementChild;
  const ring = element('finger').lastElementChild;
  attr(dot, 'r', 13 - 4 * press);
  attr(ring, 'r', 12 + 17 * wave);
  opacity(ring, ease(f, 98, 100) * (1 - wave));
  // The sheet collapses around one unbroken product label. The scallops
  // become the top of the editorial receipt. Only the neighbours fade.
  const leave = 1 - ease(f, 107, 114);
  for (const id of ['options', 'cover', 'headline', 'history']) opacity(element(id), leave);
  const land = ease(f, 112, 131);
  // Give the bottle time to clear the title's baseline before the heading enters.
  const arrival = ease(f, 130, 137);
  move(element('receipt'), delta(0, 152 + 199 * land));
  opacity(element('return'), ease(f, 114, 120));
  opacity(element('saved'), arrival);
  move(element('saved'), delta(0, 3 * (1 - arrival)));
  move(element('icon'), delta(44 + 21 * land, 257 + 155 * land) + ` scale(${1 - .14 * land})`);
  attr(element('olive'), 'x', 75 + 14 * land);
  attr(element('olive'), 'y', 255 + 163 * land);
}
function fork(f) {
  // The wrist lifts the fork and glove together. Each noodle starts at its
  // rotated attachment to the fork and ends at the original point in the pot.
  const load = 1 - ease(f, 139, 160);
  const lift = ease(f, 151, 161) - ease(f, 161, 178);
  const dx = -4 * load - 1.6 * lift;
  const dy = 14 * load - 4 * lift;
  const angle = 4 * load - 1.8 * lift;
  const a = angle * Math.PI / 180;
  const rotate = (x, y) => [
    56 + dx + (x - 56) * Math.cos(a) - (y - 124) * Math.sin(a),
    124 + dy + (x - 56) * Math.sin(a) + (y - 124) * Math.cos(a),
  ];
  const wrist = delta(dx, dy) + ` rotate(${angle} 56 124)`;
  move(part('fork'), wrist + ' translate(56 124) rotate(-35)');
  move(part('glove'), wrist + ' rotate(-32 55 121)');
  const [ax, ay] = rotate(62, 126);
  attr(part('arm'), 'd', `M175 114C148 173 101 ${163 + dy * .72} ${ax} ${ay}M233 93C294 78 310 121 304 167`);
  const [sx, sy] = rotate(133, 89);
  const [cx, cy] = rotate(104, 101);
  const strand = `M${sx} ${sy}Q${sx - 2 + load * 8} ${sy + 22} 141 ${128 + dy * .6}T147 154`;
  const curl = `M${cx} ${cy}C${cx - 4} ${cy + 10} 111 ${122 + dy} 122 ${119 + dy}C132 ${116 + dy} 125 ${
    105 + dy
  } 119 ${110 + dy}C105 ${125 + dy} 110 147 133 157`;
  for (const path of movie.querySelectorAll('[data-part=strand]')) attr(path, 'd', strand);
  for (const path of movie.querySelectorAll('[data-part=curl]')) attr(path, 'd', curl);
  const blink = ease(f, 163, 165.5) - ease(f, 166, 169.5);
  for (const eye of movie.querySelectorAll('#cook .fruit ellipse[cy="54"]')) {
    attr(eye, 'ry', 7.5 - 6.1 * blink);
  }
  const nod = ease(f, 162, 165) - ease(f, 165, 174);
  move(part('hat'), delta(11, 2 * nod) + ` rotate(${15 - 2 * nod} 222 51)`);
  const heat = Math.sin(Math.PI * phase(f, 130, 188) * 2) * 5;
  attr(part('heat'), 'd', `M154 71C${140 + heat} 53 ${168 - heat} 48 154 33`);
  opacity(part('cheers'), ease(f, 151, 158));
}
globalThis.drawKitchen = function drawKitchen(f) {
  disclose('kitchen', f < 60);
  // Overlap the four transparent lead frames with the held dinner. The
  // Orchard clock still runs for exactly 72 frames, including its lead.
  disclose('second', f >= 60 && f < 232);
  disclose('end', f >= 232);
  if (f < 60) pour(f);
  else if (f < 232) {
    tap(f);
    fork(f);
  }
  if (f >= 228) {
    const close = element('close');
    const pose = Math.min(f - 228, 50);
    if (close.dataset.pose !== String(pose)) {
      close.innerHTML = logo(pose);
      close.dataset.pose = String(pose);
    }
  }
};
