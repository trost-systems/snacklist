// Runs offline in the studio's Chromium. The proof and all safety measurements
// use the *serialized* drawable paths, including their viewport and transforms.
export async function render({ layers, vectors, densities, rasters, maskable, paper, ink }) {
  function check(condition, message) {
    if (!condition) throw Error(message);
  }
  const parse = (s) => new DOMParser().parseFromString(s, 'image/svg+xml').documentElement;
  const attr = (node, key) => node.getAttribute('android:' + key);
  const colours = { '#00000000': 'none', '#ff000000': '#000000' };
  function drawable(xml, reference) {
    const root = parse(xml);
    for (const axis of ['Width', 'Height']) {
      check(attr(root, axis.toLowerCase()) === '108dp' && attr(root, 'viewport' + axis) === '108', axis);
    }
    const group = root.querySelector('group');
    const pair = (key, fallback) =>
      ['X', 'Y'].map((axis) => attr(group, key + axis) ?? fallback).join(' ');
    const paths = [...group.querySelectorAll('path')];
    const original = [...parse(reference).querySelectorAll('path')];
    check(paths.length === original.length, 'Changed path count');
    const body = paths.map((path, i) => {
      const property = (key) => attr(path, key);
      const d = property('pathData');
      const fill = property('fillColor');
      const hole = property('fillType') === 'evenOdd';
      const stroke = property('strokeColor');
      const width = property('strokeWidth');
      const cap = property('strokeLineCap');
      const join = property('strokeLineJoin');
      const expected = (key) => original[i].getAttribute(key);
      check(d === expected('d') && hole === (expected('fill-rule') === 'evenodd'), 'Changed silhouette');
      check(
        stroke === expected('stroke') && width === expected('stroke-width') &&
          cap === expected('stroke-linecap') && join === expected('stroke-linejoin'),
        'Changed pen',
      );
      const paint = colours[fill] ?? fill;
      check(paint === (hole ? '#000000' : expected('fill')), 'Changed fill');
      const edge = stroke
        ? ` stroke="${stroke}" stroke-width="${width}" stroke-linecap="${cap}" stroke-linejoin="${join}"`
        : '';
      return `<path d="${d}" fill="${paint}" fill-rule="${hole ? 'evenodd' : 'nonzero'}"${edge}/>`;
    }).join('');
    return `<g transform="translate(${pair('translate', 0)}) scale(${pair('scale', 1)})">${body}</g>`;
  }

  async function draw(source, n, radius = 0) {
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(source);
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = n;
    const ctx = canvas.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' });
    if (radius) {
      ctx.roundRect(0, 0, n, n, radius * n);
      ctx.clip();
    }
    ctx.drawImage(img, 0, 0, n, n);
    return ctx;
  }

  const bytes = (ctx) => ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height).data;
  const png = (ctx) => ctx.canvas.toDataURL('image/png').split(',')[1];
  const raw = (ctx) => new Uint8Array(bytes(ctx).buffer).toBase64();
  const colour = (data, pos) =>
    '#' + [0, 1, 2].map((k) => data[pos + k].toString(16).padStart(2, '0')).join('');
  const sample = (ctx, x, y) => ctx.getImageData(Math.floor(x), Math.floor(y), 1, 1).data;
  const solid = (ctx, hex) =>
    bytes(ctx).every((v, i, a) =>
      i % 4 !== 3 ||
      (v === 255 && (!hex || colour(a, i - 3) === hex))
    );
  const image = (body, frame = '0 0 108 108') =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${frame}">${body}</svg>`;
  const background = drawable(vectors.background, image(`<path fill="${paper}" d="M0 0H108V108H0Z"/>`));
  const foreground = drawable(vectors.foreground, layers.apple);
  const monochrome = drawable(vectors.monochrome, layers.reverse);
  check(solid(await draw(image(background), 432), paper), 'Background must bleed to all four edges');

  // Measure every nonzero sample, including the outermost antialiased edge.
  async function measure(source, units, limit) {
    const n = units * 16;
    const data = bytes(await draw(source, n));
    let l = n;
    let r = 0;
    let t = n;
    let b = 0;
    let radius = 0;
    for (let i = 3; i < data.length; i += 4) {
      if (!data[i]) continue;
      const x = Math.floor(i / 4) % n;
      const y = Math.floor(i / 4 / n);
      l = Math.min(l, x);
      r = Math.max(r, x);
      t = Math.min(t, y);
      b = Math.max(b, y);
      radius = Math.max(radius, Math.hypot(x + .5 - n / 2, y + .5 - n / 2) / 16);
    }
    const width = (r - l + 1) / 16;
    const height = (b - t + 1) / 16;
    check(Math.min(width, height) >= 48 && radius <= limit, 'Logo outside size range ' + radius);
    return { width, height, radius: Math.ceil(radius * 100) / 100 };
  }
  const geometry = {
    foreground: await measure(image(foreground), 108, 33),
    monochrome: await measure(image(monochrome), 108, 33),
    maskable: await measure(maskable.replace(/<path [^>]+\/>/, ''), 120, 48),
  };
  const visible = (body) => image(body, '18 18 72 72');
  for (const n of [24, 32, 48, 96]) {
    const colourIcon = await draw(visible(background + foreground), n);
    const mono = await draw(visible(monochrome), n);
    // At the elbow of the check and in the surrounding flesh.
    const pixel = (ctx, x, y) => sample(ctx, x * n, y * n);
    check(pixel(mono, .46, .645)[3] < 32 && pixel(mono, .46, .46)[3] > 230, 'Filled check at ' + n);
    check(colour(pixel(colourIcon, .46, .645), 0) === ink, 'Missing ink at ' + n);
  }

  const normal = await draw(layers.default, 1024);
  // Verify every archived size against its own source. A valid ZIP digest
  // alone cannot tell a maskable export from an avatar of the same size.
  for (const { file, image, size, svg } of rasters) {
    const img = new Image();
    img.src = 'data:image/png;base64,' + image;
    await img.decode();
    check(img.width === size && img.height === size, 'Sprig dimensions changed ' + file);
    const expected = bytes(size === 1024 ? normal : await draw(svg, size));
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    check(
      bytes(ctx).every((v, i) => v === expected[i] && (i % 4 !== 3 || v === 255)),
      'Sprig pixels changed ' + file,
    );
  }
  const apple = await draw(layers.apple, 1024);
  const reverse = await draw(layers.reverse, 1024);
  const tinted = await draw(layers.tinted, 1024);
  check(solid(normal) && solid(tinted), 'Opaque iOS masters');
  for (const [ctx, bg] of [[normal, paper], [tinted, '#000000']]) {
    for (const x of [0, 1023]) {
      for (const y of [0, 1023]) check(colour(sample(ctx, x, y), 0) === bg, 'Baked corner');
    }
  }
  const mask = bytes(reverse);
  const gray = bytes(tinted);
  for (let i = 0; i < gray.length; i += 4) {
    check(
      gray[i] === gray[i + 1] && gray[i] === gray[i + 2] && gray[i] === mask[i + 3],
      'Tint must be the grayscale silhouette',
    );
  }
  check(sample(apple, 0, 0)[3] === 0 && sample(reverse, 474, 660)[3] === 0, 'Transparent layers');

  const legacy = {};
  for (const [density, size] of Object.entries(densities)) {
    legacy[density] = [];
    for (const radius of [.18, .5]) {
      const ctx = await draw(layers.default, size, radius);
      check(sample(ctx, 0, 0)[3] === 0 && sample(ctx, size / 2, size / 2)[3] === 255, 'Legacy mask');
      legacy[density].push(png(ctx));
    }
  }
  return {
    geometry,
    foreground,
    monochrome,
    background,
    legacy,
    apple: png(apple),
    reverse: png(reverse),
    normal: raw(normal),
    tinted: raw(tinted),
    small: png(await draw(layers.default, 60)),
    web: png(await draw(layers.default, 192)),
  };
}
