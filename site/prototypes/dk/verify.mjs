// Screenshots and measurements for the DK round.
//   node site/prototypes/dk/verify.mjs
//   WRITE=1 node site/prototypes/dk/verify.mjs   # fill the measurement cells
// Exits non-zero on overflow, a badge under 40px, clear space under a quarter of the
// badge, a distorted badge, a tap target under 48px, or a QR code that is not
// snacklist.app/app. Serves public/ through the site preview (the round is not in dist).
// Playwright is a local install, not a site dependency:
//   npm install --prefix /tmp/pw-dk playwright-core
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pw from '/tmp/pw-dk/node_modules/playwright-core/index.js';
import { startPreview } from '../../scripts/preview.mjs';

const { chromium } = pw;
const require = createRequire(new URL('../../package.json', import.meta.url));
const jsQR = require('jsqr');

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, '../..');
const PAGE = join(SITE, 'public/prototypes/dk/index.html');
const SHOTS = join(HERE, 'shots');
const ARTIFACTS = '/opt/cursor/artifacts';
const WRITE = process.env.WRITE === '1';
const APP = 'https://snacklist.app/app';
const IOS = 'https://apps.apple.com/app/id6832756448';
const PLAY = 'https://play.google.com/store/apps/details?id=com.snacklist.app';
const WEB = 'https://app.snacklist.app';
const IDS = ['today', 'dk1', 'dk2', 'dk3', 'dk4', 'dk5'];
const ALIGN = ['al1', 'al2'];
const CHECK = [...IDS, ...ALIGN];
const ALIGN_FIELDS = [
  'frame1280', 'frame820',
  'line1280de', 'line1280en', 'line820de', 'line820en',
  'top1280', 'bot1280', 'top820', 'bot820',
  'bgap1280', 'bgap820',
];
const WIDTHS = [
  { name: '1280', width: 1280, height: 900, qr: 1 },
  { name: '820', width: 820, height: 900, qr: 1 },
  { name: '390', width: 390, height: 844, qr: 0 },
];
const MIN_BADGE = 40;
const MIN_TAP = 48;
const FIELDS = ['h1280', 'h820', 'h390', 'gap1280', 'gap820', 'badge1280', 'badge390', 'tap', 'clear'];

const failures = [];
const fail = (message) => {
  failures.push(message);
  console.error(`FAIL ${message}`);
};

function cell(html, option, field) {
  const row = html.match(new RegExp(`<tr data-option="${option}">[\\s\\S]*?</tr>`));
  if (!row) return null;
  const found = row[0].match(new RegExp(`data-field="${field}"([^>]*)>([^<]*)`));
  if (!found) return null;
  const code = /data-code="([^"]*)"/.exec(found[1]);
  return { code: code?.[1] ?? null, text: found[2].trim() };
}

function writeCells(measured) {
  let html = readFileSync(PAGE, 'utf8');
  for (const id of IDS) {
    for (const field of FIELDS) {
      const value = String(measured[id][field]);
      const pattern = new RegExp(`(<tr data-option="${id}">[\\s\\S]*?<td data-field="${field}">)[^<]*(</td>)`);
      if (!pattern.test(html)) fail(`no cell ${id} ${field}`);
      html = html.replace(pattern, `$1${value}$2`);
    }
  }
  writeFileSync(PAGE, html);
}

async function readCards(page) {
  return page.evaluate(async () => {
    const shown = (el) => {
      for (let node = el; node; node = node.parentElement) {
        const style = getComputedStyle(node);
        if (style.display === 'none' || style.visibility === 'hidden') return false;
      }
      const rect = el.getBoundingClientRect();
      return rect.width > 1 && rect.height > 1;
    };
    const boxOf = async (img) => {
      if (!img.complete) {
        try { await img.decode(); } catch { /* a broken image fails the ratio check below */ }
      }
      const w = img.naturalWidth || Number(img.getAttribute('width')) || 0;
      const h = img.naturalHeight || Number(img.getAttribute('height')) || 0;
      const br = img.getBoundingClientRect();
      let minX = 0;
      let minY = 0;
      let maxX = w - 1;
      let maxY = h - 1;
      if (w > 0 && h > 0) {
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h).data;
        minX = w;
        minY = h;
        maxX = -1;
        maxY = -1;
        for (let y = 0; y < h; y += 1) {
          for (let x = 0; x < w; x += 1) {
            if (data[(y * w + x) * 4 + 3] > 16) {
              if (x < minX) minX = x;
              if (y < minY) minY = y;
              if (x > maxX) maxX = x;
              if (y > maxY) maxY = y;
            }
          }
        }
      }
      const sx = w > 0 ? br.width / w : 1;
      const sy = h > 0 ? br.height / h : 1;
      return {
        left: br.left + minX * sx,
        top: br.top + minY * sy,
        right: br.left + (maxX + 1) * sx,
        bottom: br.top + (maxY + 1) * sy,
        height: (maxY - minY + 1) * sy,
        ratio: br.height > 0 ? br.width / br.height : 0,
        natural: h > 0 ? w / h : 0,
        filter: getComputedStyle(img).filter,
        fit: getComputedStyle(img).objectFit,
      };
    };
    const gapBetween = (a, b) => {
      const overlapX = a.left < b.right - 1 && b.left < a.right - 1;
      const overlapY = a.top < b.bottom - 1 && b.top < a.bottom - 1;
      if (overlapY && !overlapX) return Math.round(Math.max(b.left - a.right, a.left - b.right));
      if (overlapX && !overlapY) return Math.round(Math.max(b.top - a.bottom, a.top - b.bottom));
      const dx = Math.max(0, Math.max(b.left - a.right, a.left - b.right));
      const dy = Math.max(0, Math.max(b.top - a.bottom, a.top - b.bottom));
      return Math.round(Math.hypot(dx, dy));
    };
    const out = {};
    for (const option of document.querySelectorAll('.dk-option')) {
      const card = option.querySelector('.dk-card');
      const id = option.dataset.id;
      const cardBox = card.getBoundingClientRect();
      const badges = [...card.querySelectorAll('a.store-badge')].filter(shown);
      const qr = [...card.querySelectorAll('.store-qr img')].filter(shown);
      let apple = 0;
      let play = 0;
      let clear = 1;
      const taps = [];
      for (const link of badges) {
        const img = link.querySelector('img');
        const art = await boxOf(img);
        const linkBox = link.getBoundingClientRect();
        const space = Math.min(
          art.top - linkBox.top,
          linkBox.bottom - art.bottom,
          art.left - linkBox.left,
          linkBox.right - art.left,
        );
        clear = Math.min(clear, art.height > 0 ? space / art.height : 0);
        const height = Math.round(art.height);
        if (link.dataset.store === 'ios') apple = height;
        else play = height;
        if (Math.abs(art.ratio - art.natural) / art.natural > 0.02) {
          taps.push(`distort-${link.dataset.store}`);
        }
        if (art.filter !== 'none' || (art.fit && art.fit !== 'fill')) taps.push(`paint-${link.dataset.store}`);
      }
      for (const control of card.querySelectorAll('a, button')) {
        if (!shown(control)) continue;
        const rect = control.getBoundingClientRect();
        taps.push(Math.round(Math.min(rect.width, rect.height)));
      }
      let gap = null;
      if (qr.length === 1 && badges.length > 0) {
        const group = badges.map((link) => link.getBoundingClientRect()).reduce((acc, rect) => ({
          left: Math.min(acc.left, rect.left),
          top: Math.min(acc.top, rect.top),
          right: Math.max(acc.right, rect.right),
          bottom: Math.max(acc.bottom, rect.bottom),
        }));
        gap = gapBetween(group, qr[0].getBoundingClientRect());
      }
      const numbers = taps.filter((value) => typeof value === 'number');
      out[id] = {
        height: Math.round(cardBox.height),
        qr: qr.length,
        apple,
        play,
        clear: Number(clear.toFixed(2)),
        tap: numbers.length ? Math.min(...numbers) : 0,
        gap,
        hrefs: badges.map((link) => link.href),
        web: [...card.querySelectorAll('a[href]')].filter(shown).map((link) => link.href),
        notes: taps.filter((value) => typeof value === 'string'),
      };
    }
    return out;
  });
}

async function overflow(page) {
  return page.evaluate(() => {
    const shown = (el) => {
      for (let node = el; node; node = node.parentElement) {
        if (getComputedStyle(node).display === 'none') return false;
      }
      const rect = el.getBoundingClientRect();
      return rect.width > 1 && rect.height > 1;
    };
    const problems = [];
    const width = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth > width + 1) problems.push(`page scroll ${document.documentElement.scrollWidth}`);
    for (const card of document.querySelectorAll('.dk-card')) {
      if (card.scrollWidth > card.clientWidth + 1) {
        problems.push(`${card.closest('.dk-option').dataset.id} card scroll ${card.scrollWidth - card.clientWidth}`);
      }
      const box = card.getBoundingClientRect();
      for (const node of card.querySelectorAll('*')) {
        if (!shown(node)) continue;
        const rect = node.getBoundingClientRect();
        if (rect.left < box.left - 1 || rect.right > box.right + 1 || rect.right > width + 1 || rect.left < -1) {
          const name = typeof node.className === 'string' && node.className ? node.className : node.tagName;
          problems.push(`${card.closest('.dk-option').dataset.id} ${name} ${Math.round(rect.left)}..${Math.round(rect.right)} card ${Math.round(box.left)}..${Math.round(box.right)}`);
        }
        if (problems.length > 8) return problems;
      }
    }
    return problems;
  });
}

async function settle(page) {
  await page.waitForFunction(() => document.documentElement.dataset.ready === 'true');
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((img) => (img.complete ? Promise.resolve() : img.decode().catch(() => {}))));
  });
}

const measured = Object.fromEntries(CHECK.map((id) => [id, { tap: Infinity, clear: Infinity }]));
const aligned = Object.fromEntries(ALIGN.map((id) => [id, {}]));

async function readAlign(page) {
  return page.evaluate(async () => {
    const shown = (el) => {
      for (let node = el; node; node = node.parentElement) {
        const style = getComputedStyle(node);
        if (style.display === 'none' || style.visibility === 'hidden') return false;
      }
      return el.getBoundingClientRect().height > 1;
    };
    const artOf = async (img) => {
      if (!img.complete) {
        try { await img.decode(); } catch { /* the ratio check reports a broken image */ }
      }
      const w = img.naturalWidth || 0;
      const h = img.naturalHeight || 0;
      const br = img.getBoundingClientRect();
      let minY = 0;
      let maxY = h - 1;
      if (w > 0 && h > 0) {
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h).data;
        minY = h;
        maxY = -1;
        for (let y = 0; y < h; y += 1) {
          for (let x = 0; x < w; x += 1) {
            if (data[(y * w + x) * 4 + 3] > 16) {
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }
      }
      const sy = h > 0 ? br.height / h : 1;
      return { top: br.top + minY * sy, bottom: br.top + (maxY + 1) * sy };
    };
    const linesOf = (el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return [...range.getClientRects()].filter((rect) => rect.width > 1 && rect.height > 1).length;
    };
    const out = {};
    for (const id of ['al1', 'al2']) {
      const card = document.querySelector(`.dk-option[data-id="${id}"] .dk-card`);
      const img = [...card.querySelectorAll('.store-qr img')].find(shown);
      const links = [...card.querySelectorAll('a.store-badge')].filter(shown);
      const cap = card.querySelector('.al-cap');
      if (!img || links.length < 2 || !cap || !shown(cap)) {
        out[id] = null;
        continue;
      }
      const frame = img.getBoundingClientRect();
      const arts = [];
      for (const link of links) arts.push(await artOf(link.querySelector('img')));
      const boxes = links.map((link) => link.getBoundingClientRect()).sort((a, b) => a.top - b.top);
      out[id] = {
        frame: `${Math.round(frame.width)}×${Math.round(frame.height)}`,
        top: Math.round(frame.top - Math.min(...arts.map((art) => art.top))),
        bot: Math.round(frame.bottom - Math.max(...arts.map((art) => art.bottom))),
        gap: Math.round(boxes[1].top - boxes[0].bottom),
        lines: linesOf(cap),
        modules: img.clientWidth,
        square: img.clientWidth === img.clientHeight,
      };
    }
    return out;
  });
}

const server = await startPreview({ dir: join(SITE, 'public'), port: 0 });
const browser = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
try {
  const base = `http://127.0.0.1:${server.address().port}/prototypes/dk`;
  const html = readFileSync(PAGE, 'utf8');
  if (/ab 16 Jahren|aged 16/.test(html)) fail('age sentence is in the page');
  if (/posthog|google-analytics|gtag/i.test(html)) fail('analytics script in the page');

  for (const viewport of WIDTHS) {
    const context = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
      deviceScaleFactor: 1,
      colorScheme: 'light',
    });
    const seen = [];
    context.on('request', (request) => seen.push(request.url()));
    const page = await context.newPage();
    await page.goto(base, { waitUntil: 'networkidle' });
    await settle(page);
    const cards = await readCards(page);
    if (viewport.qr === 1) {
      const de = await readAlign(page);
      await page.locator('[data-set-lang="en"]').click();
      await settle(page);
      const en = await readAlign(page);
      await page.locator('[data-set-lang="de"]').click();
      await settle(page);
      for (const id of ALIGN) {
        const german = de[id];
        const english = en[id];
        if (!german || !english) {
          fail(`${id} at ${viewport.name}: alignment not measurable`);
          continue;
        }
        if (german.modules % 33 !== 0 || !german.square) {
          fail(`${id} at ${viewport.name}: QR content ${german.modules}px is not an integer module square`);
        }
        aligned[id][`frame${viewport.name}`] = german.frame;
        aligned[id][`top${viewport.name}`] = german.top;
        aligned[id][`bot${viewport.name}`] = german.bot;
        aligned[id][`bgap${viewport.name}`] = german.gap;
        aligned[id][`line${viewport.name}de`] = german.lines === 1 ? 'yes' : 'no';
        aligned[id][`line${viewport.name}en`] = english.lines === 1 ? 'yes' : 'no';
        if (german.lines !== 1) fail(`${id} at ${viewport.name}: DE caption is ${german.lines} lines`);
        if (english.lines !== 1) fail(`${id} at ${viewport.name}: EN caption is ${english.lines} lines`);
        if (id === 'al1' && (german.top !== 0 || german.bot !== 0)) {
          fail(`${id} at ${viewport.name}: edge delta ${german.top}/${german.bot}, want 0/0`);
        }
      }
    }
    await page.evaluate(() => document.documentElement.classList.add('dk-shot'));
    mkdirSync(SHOTS, { recursive: true });
    mkdirSync(ARTIFACTS, { recursive: true });
    for (const id of CHECK) {
      const file = `dk-${id}-${viewport.name}.png`;
      const option = page.locator(`.dk-option[data-id="${id}"]`);
      await option.screenshot({ path: join(SHOTS, file) });
      await option.screenshot({ path: join(ARTIFACTS, file) });
      const got = cards[id];
      if (!got) {
        fail(`${id} missing at ${viewport.name}`);
        continue;
      }
      measured[id][`h${viewport.name}`] = got.height;
      if (got.qr !== viewport.qr) fail(`${id} at ${viewport.name}: ${got.qr} QR codes, want ${viewport.qr}`);
      if (viewport.qr === 1) measured[id][`gap${viewport.name}`] = got.gap;
      if (viewport.name !== '820') measured[id][`badge${viewport.name}`] = `${got.apple}/${got.play}`;
      if (got.apple < MIN_BADGE || got.play < MIN_BADGE) fail(`${id} at ${viewport.name}: badge ${got.apple}/${got.play}, minimum ${MIN_BADGE}`);
      if (got.clear + 0.02 < 0.25) fail(`${id} at ${viewport.name}: clear space ${got.clear}, want at least 0.25`);
      measured[id].clear = Math.min(measured[id].clear, got.clear);
      if (got.tap < MIN_TAP) fail(`${id} at ${viewport.name}: tap target ${got.tap}, minimum ${MIN_TAP}`);
      measured[id].tap = Math.min(measured[id].tap, got.tap);
      if (got.notes.length) fail(`${id} at ${viewport.name}: ${got.notes.join(', ')}`);
      if (!got.hrefs.includes(IOS) || !got.hrefs.includes(PLAY)) fail(`${id} at ${viewport.name}: badges ${got.hrefs.join(' ')}`);
      if (!got.web.some((href) => href.replace(/\/$/, '') === WEB)) fail(`${id} at ${viewport.name}: no browser link`);
    }
    await page.locator('[data-set-text="200"]').click();
    await settle(page);
    const spilled = await overflow(page);
    if (spilled.length) fail(`${viewport.name} at 200%: ${spilled.join(' | ')}`);
    await context.close();
    for (const url of seen) {
      const host = new URL(url).hostname;
      if (host !== '127.0.0.1' && host !== 'localhost') fail(`request left the preview: ${url}`);
    }
  }

  const check = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1, colorScheme: 'light' });
  const page = await check.newPage();
  await page.goto(base, { waitUntil: 'networkidle' });
  await settle(page);
  const decoded = await page.evaluate(async (src) => {
    const img = new Image();
    img.src = src;
    await img.decode();
    const scale = 8;
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth * scale;
    canvas.height = img.naturalHeight * scale;
    const pen = canvas.getContext('2d', { willReadFrequently: true });
    pen.imageSmoothingEnabled = false;
    pen.drawImage(img, 0, 0, canvas.width, canvas.height);
    const pixels = pen.getImageData(0, 0, canvas.width, canvas.height);
    return { width: canvas.width, height: canvas.height, data: [...pixels.data] };
  }, '/prototypes/dk/qr.svg');
  const code = jsQR(Uint8ClampedArray.from(decoded.data), decoded.width, decoded.height);
  if (code?.data !== APP) fail(`QR decodes to ${code?.data ?? 'nothing'}`);
  const cookies = await check.cookies();
  if (cookies.length) fail(`cookies set: ${cookies.map((cookie) => cookie.name).join(', ')}`);
  await page.locator('[data-set-lang="en"]').click();
  const heading = await page.locator('h1').innerText();
  if (!heading.startsWith('Get Snacklist')) fail(`EN heading: ${heading}`);
  if ((await page.locator('html').getAttribute('lang')) !== 'en') fail('lang did not switch');
  const badge = await page.locator('#dk1 .store-badge[data-store="ios"] img').getAttribute('src');
  if (!badge?.endsWith('app-store-en.svg')) fail(`EN badge src ${badge}`);
  const help = await page.locator('#dk1 .dk-help').getAttribute('href');
  if (help !== '/en/support') fail(`EN help href ${help}`);
  await check.close();

  for (const id of IDS) {
    measured[id].tap = measured[id].tap === Infinity ? 0 : measured[id].tap;
    measured[id].clear = measured[id].clear === Infinity ? 0 : Number(measured[id].clear.toFixed(2));
    const row = measured[id];
    if (cell(readFileSync(PAGE, 'utf8'), id, 'overflow')?.code !== 'no') fail(`${id} overflow cell is not no`);
  }

  function writeAlign() {
    let html = readFileSync(PAGE, 'utf8');
    for (const id of ALIGN) {
      for (const field of ALIGN_FIELDS) {
        const value = String(aligned[id][field]);
        const pattern = new RegExp(`(<tr data-option="${id}">[\\s\\S]*?<td data-field="${field}">)[^<]*(</td>)`);
        if (!pattern.test(html)) fail(`no cell ${id} ${field}`);
        html = html.replace(pattern, `$1${value}$2`);
      }
    }
    writeFileSync(PAGE, html);
  }

  if (WRITE) {
    writeCells(measured);
    writeAlign();
  } else {
    const current = readFileSync(PAGE, 'utf8');
    for (const id of IDS) {
      for (const field of FIELDS) {
        const got = cell(current, id, field)?.text;
        const want = String(measured[id][field]);
        if (field.startsWith('badge')) {
          const parse = (value) => value.split('/').map(Number);
          const [a, b] = parse(got ?? '');
          const [c, d] = parse(want);
          if (Math.abs(a - c) > 1 || Math.abs(b - d) > 1) fail(`${id} ${field} table ${got}, measured ${want}`);
        } else if (field === 'clear') {
          if (Math.abs(Number(got) - Number(want)) > 0.02) fail(`${id} clear table ${got}, measured ${want}`);
        } else if (Math.abs(Number(got) - Number(want)) > 2) {
          fail(`${id} ${field} table ${got}, measured ${want}`);
        }
      }
    }
    const currentAlign = readFileSync(PAGE, 'utf8');
    for (const id of ALIGN) {
      for (const field of ALIGN_FIELDS) {
        const got = cell(currentAlign, id, field)?.text;
        const want = String(aligned[id][field]);
        if (field.startsWith('line') || field.startsWith('frame')) {
          if (got !== want) fail(`${id} ${field} table ${got}, measured ${want}`);
        } else if (Math.abs(Number(got) - Number(want)) > 0) {
          fail(`${id} ${field} table ${got}, measured ${want}`);
        }
      }
    }
  }

  console.log(JSON.stringify({ measured, aligned }, null, 2));
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}

if (failures.length) {
  console.error(`${failures.length} failed`);
  process.exit(1);
}
console.log('dk verify passed');
