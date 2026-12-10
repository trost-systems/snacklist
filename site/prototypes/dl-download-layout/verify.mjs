// Screenshots and measurements for the DL round.
//   node site/prototypes/dl-download-layout/verify.mjs
//   WRITE=1 node site/prototypes/dl-download-layout/verify.mjs   # fill the height cells
// Exits non-zero when a check fails. Serves public/ through the site preview (the round is
// not part of dist). Playwright comes from a local install, not a site dependency.
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pw from '/tmp/pw-dl/node_modules/playwright-core/index.js';
import { startPreview } from '../../scripts/preview.mjs';

const { chromium } = pw;
const require = createRequire(import.meta.url);
const jsQR = require('jsqr');

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, '../..');
const PAGE = join(SITE, 'public/prototypes/dl-download-layout/index.html');
const SHOTS = join(HERE, 'shots');
const ARTIFACTS = '/opt/cursor/artifacts';
const WRITE = process.env.WRITE === '1';
const IOS = 'https://apps.apple.com/app/id6832756448';
const PLAY = 'https://play.google.com/store/apps/details?id=com.snacklist.app';
const IDS = ['today', 'dl1', 'dl2', 'dl3', 'dl4', 'dl5'];
const EXPECT = {
  today: { taps390: '1', taps1440: '1', qr: 'yes', phoneQr: 2, deskQr: 2 },
  dl1: { taps390: '2', taps1440: '2', qr: 'yes', phoneQr: 0, deskQr: 1 },
  dl2: { taps390: '1', taps1440: '1', qr: 'hover', phoneQr: 0, deskQr: 0 },
  dl3: { taps390: '1', taps1440: '2', qr: 'yes', phoneQr: 0, deskQr: 1 },
  dl4: { taps390: '1', taps1440: '1', qr: 'yes', phoneQr: 0, deskQr: 2 },
  dl5: { taps390: '1', taps1440: '1', qr: 'yes', phoneQr: 0, deskQr: 2 },
};
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.6099.230 Mobile Safari/537.36';

const failures = [];
const fail = (message) => {
  failures.push(message);
  console.error(`FAIL ${message}`);
};

async function readCards(page) {
  return page.evaluate(() => {
    const shown = (el) => {
      for (let node = el; node; node = node.parentElement) {
        if (getComputedStyle(node).display === 'none') return false;
      }
      const rect = el.getBoundingClientRect();
      return rect.width > 1 && rect.height > 1;
    };
    const out = {};
    for (const option of document.querySelectorAll('.dl-option')) {
      const card = option.querySelector('.dl-card');
      const box = card.getBoundingClientRect();
      out[option.dataset.id] = {
        height: Math.round(box.height),
        qr: [...option.querySelectorAll('.dl-qr')].filter(shown).length,
        apple: [...option.querySelectorAll('a.store-badge[data-store="ios"]')].filter(shown).length,
        hrefs: [...option.querySelectorAll('a.store-badge, a.dl-other-link')].filter(shown).map((a) => a.href),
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
    for (const node of document.querySelectorAll('.dl-card, .dl-card *')) {
      if (!shown(node)) continue;
      const rect = node.getBoundingClientRect();
      const card = node.classList.contains('dl-card') ? node : node.closest('.dl-card');
      const box = card.getBoundingClientRect();
      const id = card.closest('.dl-option').dataset.id;
      if (rect.left < box.left - 1 || rect.right > box.right + 1) {
        const name = typeof node.className === 'string' && node.className ? node.className : node.tagName;
        problems.push(`${id} ${name} ${Math.round(rect.left)}..${Math.round(rect.right)} card ${Math.round(box.left)}..${Math.round(box.right)}`);
      }
      if (rect.left < -1 || rect.right > width + 1) problems.push(`${id} outside viewport`);
      if (problems.length > 8) break;
    }
    return problems;
  });
}

async function settle(page) {
  await page.waitForFunction(() => document.documentElement.dataset.ready === 'true');
  await page.evaluate(() => document.fonts.ready);
}

async function shoot(page, label) {
  mkdirSync(SHOTS, { recursive: true });
  mkdirSync(ARTIFACTS, { recursive: true });
  for (const id of IDS) {
    const file = `dl-${id}-${label}.png`;
    const card = page.locator(`.dl-option[data-id="${id}"]`);
    await card.screenshot({ path: join(SHOTS, file) });
    await card.screenshot({ path: join(ARTIFACTS, file) });
  }
}

function cell(html, option, field) {
  const row = html.match(new RegExp(`<tr data-option="${option}">[\\s\\S]*?</tr>`));
  if (!row) return null;
  const found = row[0].match(new RegExp(`data-field="${field}"(?: data-code="([^"]*)")?[^>]*>([^<]*)`));
  if (!found) return null;
  return { code: found[1] ?? null, text: found[2].trim() };
}

function writeHeights(heights) {
  let html = readFileSync(PAGE, 'utf8');
  for (const id of IDS) {
    for (const field of ['h390', 'h1440']) {
      const value = String(heights[id][field]);
      const pattern = new RegExp(`(<tr data-option="${id}">[\\s\\S]*?<td data-field="${field}">)[^<]*(</td>)`);
      if (!pattern.test(html)) fail(`no cell ${id} ${field}`);
      html = html.replace(pattern, `$1${value}$2`);
    }
  }
  writeFileSync(PAGE, html);
}

async function decodeQr(page, src) {
  const image = await page.evaluate(async (url) => {
    const img = new Image();
    img.src = url;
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
  }, src);
  const code = jsQR(Uint8ClampedArray.from(image.data), image.width, image.height);
  return code?.data ?? null;
}

async function openPage(browser, { ua, width, height }) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    colorScheme: 'light',
    ...(ua ? { userAgent: ua } : {}),
  });
  const page = await context.newPage();
  await page.goto(base, { waitUntil: 'networkidle' });
  await settle(page);
  return { context, page };
}

let base = '';

const server = await startPreview({ dir: join(SITE, 'public'), port: 0 });
const browser = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
try {
  base = `http://127.0.0.1:${server.address().port}/prototypes/dl-download-layout`;
  const heights = {};

  const phone = await openPage(browser, { ua: IPHONE, width: 390, height: 844 });
  await shoot(phone.page, 'phone');
  const phoneCards = await readCards(phone.page);
  for (const id of IDS) {
    const got = phoneCards[id];
    const want = EXPECT[id];
    heights[id] = { h390: got.height };
    if (got.qr !== want.phoneQr) fail(`${id} phone QR count ${got.qr}, expected ${want.phoneQr}`);
    if (got.apple !== 1) fail(`${id} phone App Store badges ${got.apple}`);
    if (id === 'dl3') {
      if (!got.hrefs.includes(IOS) || !got.hrefs.includes(PLAY)) fail(`dl3 phone does not reach both stores: ${got.hrefs.join(' ')}`);
    } else if (id === 'dl1') {
      if (!got.hrefs.includes(IOS) || got.hrefs.includes(PLAY)) fail(`dl1 phone should show only the iPhone badge at rest: ${got.hrefs.join(' ')}`);
    } else if (!got.hrefs.includes(IOS) || !got.hrefs.includes(PLAY)) {
      fail(`${id} phone badges ${got.hrefs.join(' ')}`);
    }
  }
  await phone.page.locator('[data-set-text="200"]').click();
  const phoneOverflow = await overflow(phone.page);
  if (phoneOverflow.length) fail(`phone 200% overflow: ${phoneOverflow.join(' | ')}`);
  await phone.context.close();

  const android = await openPage(browser, { ua: ANDROID, width: 390, height: 844 });
  const androidState = await android.page.evaluate(() => ({
    dl1: document.querySelector('#dl1 .dl-card').dataset.platform,
    dl3: document.querySelector('#dl3 .dl-card').dataset.platform,
    link: document.querySelector('#dl3 [data-role="phone-link"]').href,
  }));
  if (androidState.dl1 !== 'android' || androidState.dl3 !== 'android') fail(`Android UA preselect ${JSON.stringify(androidState)}`);
  if (androidState.link !== IOS) fail(`Android phone link should be the App Store, got ${androidState.link}`);
  await android.context.close();

  const desk = await openPage(browser, { ua: undefined, width: 1440, height: 900 });
  await shoot(desk.page, 'desktop');
  const deskCards = await readCards(desk.page);
  for (const id of IDS) {
    const got = deskCards[id];
    const want = EXPECT[id];
    heights[id].h1440 = got.height;
    if (got.qr !== want.deskQr) fail(`${id} desktop QR count ${got.qr}, expected ${want.deskQr}`);
    if (got.apple !== 1) fail(`${id} desktop App Store badges ${got.apple}`);
  }
  const dl1 = desk.page.locator('#dl1 .dl-card');
  if ((await dl1.getAttribute('data-platform')) !== 'ios') fail('desktop DL1 should preselect iPhone');
  await desk.page.locator('#dl1-tab-android').click();
  if ((await dl1.getAttribute('data-platform')) !== 'android') fail('DL1 toggle did not switch to Android');
  const afterToggle = (await readCards(desk.page)).dl1;
  if (afterToggle.apple !== 0 || afterToggle.qr !== 1 || !afterToggle.hrefs.includes(PLAY)) fail(`DL1 Android panel ${JSON.stringify(afterToggle)}`);
  await desk.page.locator('#dl1-tab-ios').click();

  await desk.page.locator('#dl2 .dl-qr-btn').first().click();
  const opened = (await readCards(desk.page)).dl2;
  if (opened.qr !== 1) fail(`DL2 QR button revealed ${opened.qr}`);
  await desk.page.locator('#dl2 .dl-qr-btn').first().click();

  const swap = desk.page.locator('#dl3 [data-role="desktop-swap"]');
  await swap.click();
  const swapped = (await readCards(desk.page)).dl3;
  if (swapped.apple !== 0 || !swapped.hrefs.includes(PLAY) || swapped.qr !== 1) fail(`DL3 swap ${JSON.stringify(swapped)}`);
  await swap.click();

  await desk.page.locator('[data-set-lang="en"]').click();
  const h1 = await desk.page.locator('h1').innerText();
  if (!h1.startsWith('Get Snacklist')) fail(`EN heading: ${h1}`);
  if ((await desk.page.locator('html').getAttribute('lang')) !== 'en') fail('lang did not switch');
  await desk.page.locator('[data-set-lang="de"]').click();

  await desk.page.locator('[data-set-scheme="dark"]').click();
  const surface = await desk.page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  if (surface !== 'rgb(11, 16, 36)') fail(`dark surface ${surface}`);
  await desk.page.locator('[data-set-scheme="light"]').click();

  await desk.page.locator('[data-set-text="200"]').click();
  const deskOverflow = await overflow(desk.page);
  if (deskOverflow.length) fail(`desktop 200% overflow: ${deskOverflow.join(' | ')}`);
  await desk.context.close();

  const codes = await openPage(browser, { width: 800, height: 600 });
  const iosQr = await decodeQr(codes.page, '/prototypes/dl-download-layout/qr-ios.svg');
  if (iosQr !== IOS) fail(`iPhone QR decodes to ${iosQr}`);
  const playQr = await decodeQr(codes.page, '/prototypes/dl-download-layout/qr-android.svg');
  if (playQr !== PLAY) fail(`Android QR decodes to ${playQr}`);
  await codes.context.close();

  const html = readFileSync(PAGE, 'utf8');
  if (/ab 16 Jahren|aged 16/.test(html)) fail('age sentence is in the page');
  for (const id of IDS) {
    const want = EXPECT[id];
    for (const [field, value] of [['taps390', want.taps390], ['taps1440', want.taps1440], ['qr', want.qr], ['overflow', 'no']]) {
      const got = cell(html, id, field);
      const actual = field === 'qr' || field === 'overflow' ? got?.code : got?.text;
      if (actual !== value) fail(`${id} ${field} is ${actual}, expected ${value}`);
    }
  }

  if (WRITE) writeHeights(heights);
  else {
    for (const id of IDS) {
      for (const field of ['h390', 'h1440']) {
        const got = Number(cell(html, id, field)?.text);
        const want = heights[id][field];
        if (Math.abs(got - want) > 4) fail(`${id} ${field} table ${got}, measured ${want}`);
      }
    }
  }

  console.log(JSON.stringify(heights, null, 2));
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}

if (failures.length) {
  console.error(`${failures.length} failed`);
  process.exit(1);
}
console.log('dl verify passed');
