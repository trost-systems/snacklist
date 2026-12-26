// One private link image per landing page. Proofs use the delivered PNG,
// never a second layout. No site build, public files or remote requests.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from '../../../../e2e/node_modules/playwright/index.mjs';
import { contrast, resolve } from '../../colour/palette.mjs';
import { deliver } from '../../delivery.mjs';
import { notices, out, page as embed } from '../../lettering/assets.mjs';
import { signature } from '../../lettering/signatures.mjs';
import { scale } from '../../type/scale.mjs';
import { copy } from '../landing/messages.mjs';

const { values: { check } } = parseArgs({ options: { check: { type: 'boolean' } } });
const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');
const sha = data => createHash('sha256').update(data).digest('hex');
const kit = 'Snacklist-Link-Preview.zip';
const target = new URL('preview/', out);
const files = new Map();
const colour = resolve('whole', 'Berry', 'light');
assert(contrast(colour.cover, colour['on-cover']) >= 4.5);
const original = read('../../campaign/last-drop.svg');
const mark = signature('sprig', 'horizontal-small');
const frame = { width: 1200, height: 630 };
const fonts = `
@font-face{font-family:Bricolage;src:url(data:font/woff2;base64,/*BRICO*/) format('woff2');font-weight:200 800}
@font-face{font-family:Inter;src:url(data:font/woff2;base64,/*INTER*/) format('woff2');font-weight:100 900}
body{margin:0;color:${colour['on-cover']}}
`;

// Reframe the original layers for a wide card. The effort ticks above
// the neck would graze the name. Keep the hanging bead with the neck.
const artwork = original
  .replace('viewBox="0 0 360 360"', 'width="1200" height="630" viewBox="0 0 1200 630"')
  .replace('<g data-part="bottle"', '<g transform="translate(225 -89) scale(2.26)"><g data-part="bottle"')
  .replace('<path data-part="rays"', '<path transform="translate(248 201) scale(.84) translate(-248 -201)" data-part="rays"')
  .replace('<g data-part="pan"', '</g><g transform="translate(170 -142) scale(2.4) rotate(8 192 286)"><g data-part="pan"')
  .replace('<path data-part="steam"', '<path transform="translate(192 228) rotate(-7) scale(.92) translate(-192 -224)" data-part="steam"')
  .replace('<path data-part="sizzle"', '<path transform="translate(190 246) scale(1.19) translate(-190 -246)" data-part="sizzle"')
  .replace('</svg>', '</g></svg>');
const layout = `
body{background:${colour.cover}}
svg{display:block}
[data-part="effort"]{display:none}
header,h1,p{margin:0;position:absolute;white-space:nowrap;line-height:1;font-family:Bricolage;font-weight:800}
header{left:321px;top:48px;width:405px}
h1{left:323px;top:160px;font-size:91px;letter-spacing:${scale.display.spacing / scale.display.px}em}
p{left:326px;top:260px;font-size:73px;letter-spacing:${scale.story.spacing / scale.story.px}em}
:lang(de) h1{left:320px;top:161px;font-size:101px}
:lang(de) p{left:324px;top:271px;font-size:64px}
`;

// Compare the actual artwork pixels underneath and around each text box.
// The centred square loses 285 px per side. The 2:1 card loses 15 px at
// top and bottom. Their intersection is also safe in 16:9 and 4:3 crops.
async function measure(background) {
  const image = new Image();
  image.src = background;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0);
  const paper = ctx.getImageData(0, 0, 1, 1).data;
  const failures = [];
  for (const selector of ['header', 'h1', 'p', '[data-part="drop"]', '[data-part="bead"]', '[data-part="rays"]']) {
    const node = document.querySelector(selector);
    const box = node.getBoundingClientRect();
    if (!box.width || box.x < 300 || box.right > 900 || box.y < 30 || box.bottom > 600) {
      failures.push('Unsafe centre crop for ' + selector + ' ' + JSON.stringify(box));
    }
    if (node.dataset.part) continue;
    const pad = selector === 'header' ? 18 : 8;
    const area = ctx.getImageData(box.x - pad, box.y - pad, box.width + 2 * pad, box.height + 2 * pad);
    const first = area.data.findIndex((v, i) => v !== paper[i % 4]);
    if (first >= 0) {
      const x = box.x - pad + Math.floor(first / 4) % area.width;
      const y = box.y - pad + Math.floor(first / 4 / area.width);
      failures.push('Art touching ' + selector + ' at ' + x + ', ' + y);
    }
  }
  const [logo, hook, action] = [...document.querySelectorAll('header,h1,p')].map(n => n.getBoundingClientRect());
  if (hook.y - logo.bottom < 17 || action.y - hook.bottom < 8) failures.push('Check the spacing between lines.');
  if (!document.fonts.check('800 102px Bricolage')) failures.push('Missing display type.');
  return failures;
}

async function cover(view, lang, i) {
  const first = copy.intro[i];
  // Use the short line from the Last drop film. The landing version in
  // German starts with “Gleich”, which makes a square thumbnail too dense.
  const action = lang === 'de' ? 'Auf die Liste.' : copy.refrain[i];
  const markup = `<!doctype html><html lang="${lang}"><style>/*STYLE*/</style>
    ${artwork}<main style="visibility:hidden"><header>${mark}</header><h1></h1><p></p></main></html>`;
  await view.setContent(embed(markup, fonts + layout, ''));
  await view.evaluate(async ([intro, next]) => {
    document.querySelector('h1').textContent = intro;
    document.querySelector('p').textContent = next;
    await document.fonts.ready;
  }, [first, action]);
  const art = await view.screenshot();
  assert.deepEqual(await view.evaluate(measure, 'data:image/png;base64,' + art.toString('base64')), []);
  await view.locator('main').evaluate(el => el.style.removeProperty('visibility'));
  const file = 'last-drop-' + lang + '.png';
  const png = await view.screenshot();
  assert.equal(png.toString('ascii', 1, 4), 'PNG');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [frame.width, frame.height]);
  assert.equal(png[25], 2, 'Expected opaque RGB');
  files.set(file, png);
  const alt = `Snacklist. ${first} ${action} ${copy.artwork[i]}`;
  return { route: '/' + lang, file, ...frame, type: 'image/png', alt, sha256: sha(png) };
}

async function proof(view, images) {
  const style = `
    body{background:${colour.paper};display:flex;gap:32px;padding:24px 28px}
    h2{margin:0;font:800 24px/1.1 Bricolage}
    div{display:flex;justify-content:space-between;margin-top:18px}
    figure{margin:0}img{display:block;object-fit:cover}
    figcaption{font:550 13px/1.3 Inter;margin-top:6px;color:${colour.detail}}
  `;
  const columns = images.map(({ file }, i) => {
    const src = 'data:image/png;base64,' + files.get(file).toString('base64');
    const tile = (w, h, crop) => `<figure><img width="${w}" height="${h}" src="${src}">
      <figcaption>${crop} · ${w} × ${h}</figcaption></figure>`;
    return `<section><h2>${i ? 'Deutsch' : 'English'}</h2>
      <div>${tile(358, 188, 'Original')}</div>
      <div>${tile(232, 116, '2∶1')}${tile(112, 112, '1∶1')}</div>
      <div>${tile(192, 108, '16∶9')}${tile(144, 108, '4∶3')}</div></section>`;
  }).join('');
  await view.setContent(embed('<!doctype html><style>/*STYLE*/</style>' + columns, fonts + style, ''));
  await view.setViewportSize({ width: 804, height: 660 });
  const dimensions = await view.evaluate(async () => {
    await document.fonts.ready;
    return Promise.all([...document.images].map(async image => {
      await image.decode();
      return [image.naturalWidth, image.naturalHeight];
    }));
  });
  assert.deepEqual(dimensions, Array(10).fill([frame.width, frame.height]));
  return view.locator('body').screenshot();
}

const browser = await chromium.launch();
try {
  const view = await browser.newPage({ viewport: frame, deviceScaleFactor: 1, offline: true });
  const errors = [];
  view.on('request', request => { if (/^https?:/i.test(request.url())) errors.push(request.url()); });
  view.on('pageerror', error => errors.push(error.message));
  const images = [await cover(view, 'en', 0), await cover(view, 'de', 1)];
  assert.notEqual(images[0].sha256, images[1].sha256);
  files.set('Crops.png', await proof(view, images));
  const data = { private: true, approvedForRelease: false, images };
  files.set('preview.json', Buffer.from(JSON.stringify(data, null, 2) + '\n'));
  files.set('FONT-LICENCES.txt', Buffer.from(notices));
  files.set('README.md', Buffer.from(read('README.md')));
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}

if (!check) {
  mkdirSync(target, { recursive: true });
  for (const [file, bytes] of files) writeFileSync(new URL(file, target), bytes);
  deliver(kit, files, { reproducible: true });
}
const archive = fileURLToPath(new URL(kit, out));
assert.deepEqual(execFileSync('unzip', ['-Z1', archive], { encoding: 'utf8' }).trim().split('\n'), [...files.keys()].sort());
for (const [file, bytes] of files) {
  assert(readFileSync(new URL(file, target)).equals(bytes), 'Stale file ' + file);
  assert(execFileSync('unzip', ['-p', archive, file]).equals(bytes), 'Stale archive entry ' + file);
}
console.log('Verified both link images, ten crop proofs, metadata, notices and all ZIP entries.');
