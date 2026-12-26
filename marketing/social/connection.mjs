import { writePlayer } from './connection-player.mjs';
// Alternate starts for the existing sign-off. All times are 30 fps frames.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { makePlayer } from './motion-player.mjs';
import { animation, fixed, palette, rgb, scale, tween, xyz } from './motion.mjs';

const meet = 18;
const land = 27;
const end = 72;
const concepts = { A: 'Meet halfway', B: 'One list', C: 'Full circle' };
const paper = (role) => palette('light', role);
const color = (role) => rgb(paper(role));
const iconScale = (side) => scale((side / 1024) * 100);
const relative = (p, anchor) => p.map((n, i) => n - anchor[i]);
const curves = (keys, outgoing, incoming) => {
  const prop = tween(...keys);
  for (const key of prop.k.slice(0, -1)) {
    key.o = { x: outgoing[0], y: outgoing[1] };
    key.i = { x: incoming[0], y: incoming[1] };
  }
  return prop;
};
const flow = (...keys) => curves(keys, [0.35, 0], [0.65, 1]);

// Each pen travels along a cubic. Its tail catches up just as the real
// check starts. The moving tip never has to jump between coordinate systems.
function pen(ind, hue, delay, width, fraction, finish, start, ...segments) {
  const path = { v: [start], i: [[0, 0]], o: [], c: false };
  for (const [a, b, p] of segments) {
    path.o.push(relative(a, path.v.at(-1)));
    path.i.push(relative(b, p));
    path.v.push(p);
  }
  path.o.push([0, 0]);
  return {
    ind,
    ty: 4,
    nm: hue + ' stroke',
    ip: 0,
    op: meet + 1,
    st: 0,
    sr: 1,
    ddd: 0,
    ao: 0,
    bm: 0,
    ks: { a: fixed(xyz(0, 0)), p: fixed(xyz(0, 0)), s: fixed(scale(100)), r: fixed(0), o: fixed(100) },
    shapes: [
      { ty: 'sh', ks: fixed(path) },
      {
        ty: 'st',
        c: hue === 'brand' ? fixed(color(hue)) : flow([meet - 4, color(hue)], [meet, color('brand')]),
        o: fixed(100),
        w: flow([meet - 5, width], [meet, finish]),
        lc: 2,
        lj: 2,
        ml: 4,
      },
      {
        ty: 'tm',
        s: curves(
          [
            [delay + 2, 0],
            [meet, 99.95],
          ],
          [0.48, 0],
          [0.78, 0.44],
        ),
        e: curves(
          [
            [delay, fraction],
            [meet, 100],
          ],
          [0.32, 0.08],
          [0.64, 0.86],
        ),
        o: fixed(0),
        m: 1,
      },
    ],
  };
}

function arrivals(id, size) {
  const [x, y] = [128 - (105 * size) / 1024, 128 + (8 * size) / 1024];
  const tip = [x, y];
  const finish = (70 * size) / 1024;
  if (id === 'A')
    return [
      pen(20, 'brand', 0, 17, 36, finish, [24, 166], [[52, 168], [61, 124], tip]),
      pen(21, 'tomato', 1, 17, 21, finish, [222, 106], [[170, 36], [42, 50], tip]),
    ];
  if (id === 'B')
    return [
      pen(
        30,
        'brand',
        0,
        14,
        44,
        finish,
        [29, 78],
        [
          [71, 78],
          [68, 80],
          [77, 97],
        ],
        [[86, 114], [90, 123], tip],
      ),
      pen(31, 'tomato', 2, 14, 35, finish, [226, 112], [[163, 108], [159, 161], tip]),
      pen(
        32,
        'mint-edge',
        4,
        14,
        44,
        finish,
        [29, 182],
        [
          [54, 182],
          [66, 178],
          [69, 157],
        ],
        [[71, 137], [89, 125], tip],
      ),
    ];
  return [
    pen(20, 'brand', 0, 14, 39, finish, [135, 85], [[108, 77], [83, 101], tip]),
    pen(21, 'mint-edge', 1, 14, 34, finish, [166, 146], [[152, 174], [109, 162], tip]),
  ];
}

function study(id) {
  const art = animation('outro');
  art.nm = 'Snacklist · ' + concepts[id];
  art.op = end;
  const closeUp = id === 'C';
  const size = closeUp ? 260 : id === 'B' ? 312 : 348;
  const lift = land + 2;
  for (const layer of art.layers) {
    layer.op = end;
    if (layer.ind > 4) {
      for (const prop of [layer.ks.p, layer.ks.o]) for (const key of prop.k) key.t += lift - 6;
      continue;
    }
    const tick = layer.nm === 'Check';
    const isTile = layer.nm === 'App tile';
    const isHoney = layer.nm === 'Honey ring';
    const arrival = [
      [0, iconScale(size)],
      [land, iconScale(size)],
    ];
    let opacity = fixed(100);
    if (tick) {
      layer.ip = meet - 1;
      // The short leg accounts for 32% of the arclength. No easing at the elbow.
      layer.shapes.find((s) => s.ty === 'tm').e = curves(
        [
          [meet - 1, 0.1],
          [land, 100],
        ],
        [0.31, 0.22],
        [0.66, 0.97],
      );
    } else if (isTile) {
      // Let the cobalt emerge from behind the yellow, never through the check.
      arrival.splice(0, 2, [land, iconScale(0)], [lift + 5, iconScale(78)], [lift + 9, iconScale(94)]);
    } else if (isHoney && !closeUp) {
      arrival.splice(
        0,
        2,
        [land - 2, iconScale(size * 0.59)],
        [land, iconScale(size * 0.63)],
        [lift + 5, iconScale(114)],
      );
      layer.ip = land - 2;
    } else if (isHoney) {
      arrival.splice(
        0,
        2,
        [meet - 5, iconScale(size * 0.59)],
        [meet + 4, iconScale(size)],
        [land, iconScale(size)],
      );
      layer.ip = meet - 5;
    } else {
      opacity = closeUp ? flow([0, 0], [meet - 6, 100]) : flow([meet - 2, 0], [land - 2, 100]);
    }

    // Contract the large check into the inset, as the tile grows to meet it.
    const scales = arrival.at(-1)[0] === land ? [...arrival, [lift + 5, iconScale(114)]] : arrival;
    layer.ks = {
      ...layer.ks,
      r: fixed(0),
      o: opacity,
      p: flow([lift, xyz(128, 128)], [lift + 10, xyz(128, 102)], [lift + 14, xyz(128, 104)]),
      s: flow(...scales, [lift + (isTile ? 14 : 12), iconScale(88)]),
    };
  }
  const i = art.layers.findIndex((l) => l.nm === 'Check');
  art.layers.splice(i + 1, 0, ...arrivals(id, size));
  return art;
}

const root = 'out/connection';
const path = (file) => root + '/' + file;
const work = (file) => path('work/' + file);
const ffmpeg = (...args) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args]);
const { chromium } = createRequire(new URL('../../e2e/package.json', import.meta.url))('playwright');
const browser = await chromium.launch();
mkdirSync(work(''), { recursive: true });
try {
  for (const id of Object.keys(concepts)) {
    const page = await browser.newPage();
    const data = study(id);
    writeFileSync(path(id + '.json'), JSON.stringify(data));
    const { frame } = await makePlayer(page, 'outro', data);
    for (let i = 0; i < end; i++) {
      const buf = await frame(i, 1080, 1350, 1080, 'png');
      writeFileSync(work(id + i + '.png'), buf);
    }
    if (id === 'A') writeFileSync(path('still.svg'), await frame(end - 1, 0, 0, 256, 'svg'));
    await page.close();
    console.log(id, concepts[id]);
  }
} finally {
  await browser.close();
}

const video = [
  '-c:v',
  'libx264',
  '-threads',
  '4',
  '-preset',
  'fast',
  '-crf',
  '15',
  '-pix_fmt',
  'yuv420p',
  '-colorspace',
  'bt709',
  '-color_primaries',
  'bt709',
  '-color_trc',
  'bt709',
];
const encode = [...video, '-c:a', 'aac', '-b:a', '224k', '-movflags', '+faststart'];
const convert = 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p';
const names = { A: 'Marimba + piano', B: 'Guitar + marimba', C: 'Soft piano + marimba' };
const draw = (text, font, size, y, role) =>
  'drawtext=fontfile=../../app/assets/fonts/' +
  font +
  '.ttf:text=' +
  text +
  ':fontsize=' +
  size +
  ':x=(w-text_w)/2:y=' +
  y +
  ':fontcolor=' +
  paper(role);
const tracks = [];
const filters = [];
for (const [i, id] of Object.keys(concepts).entries()) {
  const input = ['-framerate', '30', '-i', work(id + '%d.png'), '-i', path(id + '.wav')];
  ffmpeg(...input, '-vf', convert, ...encode, path(id + '.mp4'));
  tracks.push(...input);
  const title = draw(id + '   ' + concepts[id], 'BricolageGrotesque-ExtraBold', 64, 99, 'text');
  const label = draw(names[id], 'Inter-SemiBold', 43, 1182, 'text-muted');
  filters.push('[' + 2 * i + ':v]' + [title, label, convert].join(',') + '[v' + i + ']');
}
filters.push('[v0][1:a][v1][3:a][v2][5:a]concat=n=3:v=1:a=1[v][a]');
ffmpeg(
  ...tracks,
  '-filter_complex',
  filters.join(';'),
  '-map',
  '[v]',
  '-map',
  '[a]',
  ...encode,
  path('compare.mp4'),
);

const inline = (file) => readFileSync(file, 'base64');
const preview = {};
for (const [id, title] of Object.entries(concepts)) {
  const thumb = work(id + '-thumb.png');
  const width = id === 'C' ? 600 : 920;
  ffmpeg(
    '-i',
    work(id + (id === 'C' ? 7 : 10) + '.png'),
    '-vf',
    'crop=' + width + ':' + width + ',scale=160:160',
    thumb,
  );
  ffmpeg('-i', path(id + '.wav'), '-c:a', 'libmp3lame', '-b:a', '192k', work(id + '.mp3'));
  preview[id] = {
    title,
    sound: names[id],
    data: JSON.parse(readFileSync(path(id + '.json'))),
    thumb: inline(thumb),
    music: inline(work(id + '.mp3')),
  };
}
ffmpeg('-i', work('A71.png'), '-vf', 'crop=1080:1080,scale=640:640', work('poster.png'));
writePlayer(path('listen.html'), work('poster.png'), preview);

// A portable review copy. Keep all intermediate frames out of the kit.
const archive = path('snacklist-connection.zip');
rmSync(archive, { force: true });
execFileSync('zip', [
  '-qj',
  archive,
  'CONNECTION.md',
  path('compare.mp4'),
  path('listen.html'),
  path('still.svg'),
  ...Object.keys(concepts).flatMap((id) => ['.mp4', '.json', '.wav', '.mid'].map((ext) => path(id + ext))),
]);
