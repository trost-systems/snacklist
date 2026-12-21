// Run after `node site/build.mjs`. No server or network is needed.
// Example with a local browser: KITCHEN_CHROMIUM=/path/to/chrome node site/checks/kitchen.mjs
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import process from 'node:process';
import { chromium } from 'playwright';

const site = fileURLToPath(new URL('..', import.meta.url));
const dist = resolve(site, 'dist');
const origin = 'https://kitchen.invalid';
const headers = JSON.parse(readFileSync(resolve(site, 'vercel.json'), 'utf8')).headers.find(
  (entry) => entry.source === '/(.*)',
).headers;
const csp = headers.find((entry) => entry.key.toLowerCase() === 'content-security-policy').value;
const layoutProblems = [];
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.vtt': 'text/vtt; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

// Model the deployed clean URLs and serve only the built files. Reject all
// off-origin requests and writes, including anything derived from typed text.
async function intercept(page, problems, requests) {
  await page.route('**/*', (route) => {
    const request = route.request();
    const url = new URL(request.url());
    requests.push({ url: request.url(), method: request.method(), body: request.postData() });
    if (url.origin !== origin || !['GET', 'HEAD'].includes(request.method())) {
      problems.push(`Unexpected request ${request.method()} ${request.url()}`);
      return route.abort();
    }
    let name;
    try {
      name = decodeURIComponent(url.pathname);
    } catch {
      problems.push('Invalid URL encoding');
      return route.abort();
    }
    let file = resolve(dist, `.${name}`);
    const rel = relative(dist, file);
    if (rel === '..' || rel.startsWith(`..${sep}`)) {
      problems.push('Request outside dist');
      return route.abort();
    }
    if (existsSync(`${file}.html`) && !extname(file)) file += '.html';
    else if (existsSync(file) && statSync(file).isDirectory()) file = resolve(file, 'index.html');
    if (!existsSync(file) || !statSync(file).isFile()) {
      problems.push(`Missing built asset ${url.pathname}`);
      return route.fulfill({ status: 404, body: '' });
    }
    const contentType = types[extname(file).toLowerCase()];
    if (!contentType) {
      problems.push(`Unknown MIME type ${url.pathname}`);
      return route.abort();
    }
    // Chromium treats a 200 response to a video range request as a stream
    // with no seekable timeline. Serve the requested bytes as the CDN does.
    const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers().range ?? '');
    if (range && contentType.startsWith('video/')) {
      const bytes = readFileSync(file);
      const start = Number(range[1]);
      const end = Math.min(Number(range[2] || bytes.length - 1), bytes.length - 1);
      return route.fulfill({
        status: 206,
        contentType,
        headers: { 'accept-ranges': 'bytes', 'content-range': `bytes ${start}-${end}/${bytes.length}` },
        body: bytes.subarray(start, end + 1),
      });
    }
    return route.fulfill({
      status: 200,
      contentType,
      headers: { 'content-security-policy': csp },
      body: request.method() === 'HEAD' ? '' : readFileSync(file),
    });
  });
}

async function openPage(browser, { lang, width, scale, theme, javaScriptEnabled = true }) {
  const page = await browser.newPage({
    viewport: { width, height: 800 },
    deviceScaleFactor: 1,
    colorScheme: theme,
    reducedMotion: 'reduce',
    javaScriptEnabled,
  });
  const problems = [];
  const requests = [];
  page.on('pageerror', (error) => problems.push(`Page error ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`Console ${message.text()}`);
  });
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      globalThis.__kitchenCspViolations ??= [];
      globalThis.__kitchenCspViolations.push(event.violatedDirective);
    });
  });
  await intercept(page, problems, requests);
  await page.goto(`${origin}/${lang}`, { waitUntil: 'load' });
  if (scale === 2)
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
    });
  assert.equal(await page.locator('html').getAttribute('lang'), lang);
  assert.equal(await page.locator('#example').count(), 1);
  return { page, problems, requests };
}

async function checkNavigation(page, compact) {
  const menu = page.locator('.site-header .nav-toggle');
  const guides = page.locator('#site-nav a').first();
  const language = page.locator('#site-lang a').first();
  assert.equal(await menu.isVisible(), compact);
  assert.equal(await guides.isVisible(), !compact);
  assert.equal(await language.isVisible(), !compact);
  if (!compact) return;
  await menu.press('Enter');
  assert.equal(await menu.getAttribute('aria-expanded'), 'true');
  await page.keyboard.press('Tab');
  assert.equal(await guides.evaluate((el) => el === document.activeElement), true);
  assert.ok(await language.isVisible());
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await page.keyboard.press('Escape');
  assert.equal(await menu.evaluate((el) => el === document.activeElement), true);
  assert.equal(await menu.getAttribute('aria-expanded'), 'false');
  assert.equal(await guides.isVisible(), false);
  await menu.click();
  await page.locator('.pitch h1').click();
  assert.equal(await language.isVisible(), false);
}

async function checkPage(browser, lang, width, scale, theme) {
  const { page, problems, requests } = await openPage(browser, { lang, width, scale, theme });
  try {
    await checkNavigation(page, width <= 719);
    await page.locator('.try-list').click();
    assert.equal(new URL(page.url()).hash, '#example');
    const starter = page.locator('#k-home .pick.first');
    await starter.waitFor();
    const storage = () =>
      page.evaluate(async () => ({
        local: { ...localStorage },
        session: { ...sessionStorage },
        cookies: document.cookie,
        databases: (await indexedDB.databases()).map((database) => database.name).sort(),
        caches: (await caches.keys()).sort(),
      }));
    const before = await storage();
    const paper = await page.locator('#k-shop').evaluate((el) => getComputedStyle(el).backgroundColor);
    assert.equal(paper, theme === 'dark' ? 'rgb(17, 41, 34)' : 'rgb(248, 251, 233)');
    const overflow = await page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      viewport: document.documentElement.clientWidth,
      elements: [...document.querySelectorAll('body *')]
        .filter((el) => {
          const box = el.getBoundingClientRect();
          return el instanceof HTMLElement && box.width > 0 && (box.right > innerWidth + 1 || box.left < -1);
        })
        .slice(0, 8)
        .map(
          (el) => `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}.${String(el.className).split(' ')[0]}`,
        ),
    }));
    if (overflow.width > overflow.viewport + 1) {
      layoutProblems.push(
        `Horizontal overflow ${lang} ${width}px ${scale}x ${theme} ${overflow.width}/${overflow.viewport}: ${overflow.elements.join(', ')}`,
      );
    }

    await starter.click();
    await page.locator('#k-shop .fresh').waitFor();
    assert.match(await page.locator('#k-shop .fresh').innerText(), /Olive|Oliven/);
    await page.locator('[data-do="more"]').click();
    assert.match(await page.locator('#k-shop .fresh').innerText(), /2×/);
    await page.locator('#k-shop .fresh .name').click();
    await page.locator('#k-name').fill(lang === 'de' ? 'Brot' : 'Bread');
    await page.locator('#example dialog button[type=submit]').click();
    assert.notEqual(await page.locator('#k-error').textContent(), '');
    await page.locator('#k-name').fill(lang === 'de' ? 'Olivenöl' : 'Olive oil');
    await page.locator('#k-note').fill('glass');
    await page.locator('#example dialog button[type=submit]').click();
    assert.match(await page.locator('#k-shop .fresh').innerText(), /glass/);
    await page.locator('#k-shop .fresh .market-check').click();
    await page.locator('[data-do="undo"]').click();
    assert.match(await page.locator('#k-shop .fresh').innerText(), /glass/);
    await page.locator('#k-reset').click();
    assert.equal(await page.locator('#k-shop .grocery').count(), 2);

    await page.locator('#k-need').focus();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await page.locator('#k-shop .fresh .name').focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('#example dialog').evaluate((el) => el.open), true);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#example dialog').evaluate((el) => el.open), false);
    await page.locator('#k-reset').click();

    // This text must remain local, display as text, and disappear on reload.
    const typed = '<img src=x onerror=alert(1)> local-unique-472';
    await page.locator('#k-need').fill(typed);
    await page.locator('#k-need').press('Enter');
    assert.equal(await page.locator('#k-shop .fresh img').count(), 1);
    assert.match(await page.locator('#k-shop .fresh').innerText(), /local-unique-472/);
    assert.equal(
      await page.evaluate(() =>
        JSON.stringify({
          local: { ...localStorage },
          session: { ...sessionStorage },
          cookies: document.cookie,
        }).includes('local-unique-472'),
      ),
      false,
    );
    assert.deepEqual(await storage(), before, 'Demo must not persist state');
    assert.deepEqual(await page.evaluate(() => globalThis.__kitchenCspViolations ?? []), []);
    await page.reload({ waitUntil: 'load' });
    await starter.waitFor();
    assert.equal(await page.locator('#k-shop .grocery').count(), 2);
    assert.deepEqual(await storage(), before, 'Reload must not retain demo state');
    assert.equal(
      await page
        .locator('#k-shop')
        .innerText()
        .then((text) => text.includes('local-unique-472')),
      false,
    );
    assert.equal(
      requests.some((request) => `${request.url} ${request.body ?? ''}`.includes('local-unique-472')),
      false,
    );
    assert.deepEqual(await page.evaluate(() => globalThis.__kitchenCspViolations ?? []), []);
    assert.deepEqual(problems, [], `${lang} ${width}px ${scale}x ${theme}`);
  } finally {
    await page.close();
  }
}

async function checkRecording(browser, lang) {
  // Cross the cut boundary while keeping the player visible. Scrolling it
  // offscreen would deliberately pause it with reduced motion enabled.
  const { page, problems, requests } = await openPage(browser, { lang, width: 600, scale: 1, theme: 'light' });
  try {
    const watch = page.locator('.watch').first();
    const button = watch.locator('.demo-toggle');
    const video = watch.locator('video');
    const files = () => requests.map((r) => r.url).filter((url) => /\.(webm|mp4)$/.test(url));
    await watch.locator('summary').click();
    await video.evaluate((v) => v.scrollIntoView({ block: 'center', behavior: 'instant' }));
    assert.deepEqual(files(), [], 'Reduced motion shows only the poster');
    await button.click();
    const clip = await video.elementHandle();
    await page.waitForFunction((v) => v.videoWidth === 1080 && v.currentTime > 0, clip);
    await video.evaluate((v) => {
      v.currentTime = 3;
    });
    await page.waitForFunction((v) => !v.seeking && v.currentTime >= 3, clip);
    await page.setViewportSize({ width: 601, height: 800 });
    await page.waitForFunction((v) => v.videoWidth === 1920 && v.readyState >= 2 && !v.seeking, clip);
    assert.ok(await video.evaluate((v) => !v.paused && v.currentTime >= 3), 'Rotation keeps the current beat');
    await button.click();
    assert.ok(await video.evaluate((v) => v.paused && getComputedStyle(v).opacity === '1'), 'Pause holds the frame');
    await page.setViewportSize({ width: 600, height: 800 });
    await button.click();
    await page.waitForFunction((v) => v.videoWidth === 1080 && v.readyState >= 2 && !v.seeking, clip);
    assert.ok(await video.evaluate((v) => v.currentTime >= 3), 'Resume uses the matching phone cut');
    assert.ok(files().every((url) => url.includes(`/add-tick-${lang}-`)), 'Closed recordings stay unloaded');
    assert.deepEqual(problems, []);
  } finally {
    await page.close();
  }
}

async function checkStatic(browser, lang, theme) {
  const { page, problems } = await openPage(browser, {
    lang,
    width: 320,
    scale: 2,
    theme,
    javaScriptEnabled: false,
  });
  try {
    assert.equal(await page.locator('.kitchen-result').isVisible(), true);
    assert.ok(await page.locator('#site-nav a').first().isVisible());
    assert.ok(await page.locator('#site-lang a').first().isVisible());
    assert.equal(await page.locator('.nav-toggle').isVisible(), false);
    assert.equal(await page.locator('#example .pair').isVisible(), false);
    assert.equal(await page.locator('#example form').getAttribute('method'), 'dialog');
    const paper = await page.locator('.kitchen-result').evaluate((el) => getComputedStyle(el).backgroundColor);
    assert.equal(paper, theme === 'dark' ? 'rgb(17, 41, 34)' : 'rgb(248, 251, 233)');
    const overflows = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
    );
    if (overflows) layoutProblems.push(`Horizontal overflow without JavaScript ${lang} 320px 2x ${theme}`);
    assert.deepEqual(problems, []);
  } finally {
    await page.close();
  }
}

const browser = await chromium.launch({
  headless: true,
  ...(process.env.KITCHEN_CHROMIUM ? { executablePath: process.env.KITCHEN_CHROMIUM } : {}),
});
try {
  for (const lang of ['en', 'de']) {
    await checkRecording(browser, lang);
    for (const [width, scale] of [
      [320, 1],
      [320, 2],
      [358, 1],
      [640, 1],
      [1200, 1],
    ]) {
      for (const theme of ['light', 'dark']) await checkPage(browser, lang, width, scale, theme);
    }
    for (const theme of ['light', 'dark']) await checkStatic(browser, lang, theme);
  }
  assert.deepEqual(layoutProblems, [], 'Generated page overflows');
  console.log('Kitchen passed on built DE and EN pages, with strict CSP and intercepted local assets');
} finally {
  await browser.close();
}
