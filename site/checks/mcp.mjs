// Exercise the separate MCP browser page from its static assets only. Never
// hit the protocol URL, a real assistant or the operating system clipboard.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, relative, sep } from 'node:path';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('../../mcp-proxy/public/', import.meta.url));
const address = 'https://mcp.snacklist.app';
const axe = await readFile(new URL('./node_modules/axe-core/axe.min.js', import.meta.url), 'utf8');

async function check(browser, lang, colorScheme, width, scale, clipboard = true) {
  const page = await browser.newPage({
    viewport: { width, height: 812 }, colorScheme, locale: lang, reducedMotion: 'reduce',
  });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  await page.route('**/*', (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const file = resolve(root, '.' + (/^\/(en|de)$/.test(url.pathname) ? url.pathname + '.html' : url.pathname));
    const rel = relative(root, file);
    if (url.origin !== address || req.method() !== 'GET' || rel === '..' || rel.startsWith('..' + sep)) {
      errors.push(req.url());
      return route.abort();
    }
    return route.fulfill({ path: file });
  });
  await page.addInitScript((available) => {
    Object.defineProperty(navigator, 'clipboard', {
      value: available ? {
        writeText(value) {
          if (globalThis.deny) return Promise.reject(new DOMException('Denied', 'NotAllowedError'));
          globalThis.copied = value;
          return Promise.resolve();
        },
      } : undefined,
    });
  }, clipboard);
  try {
    await page.goto(address + '/' + lang);
    await page.evaluate((s) => { document.documentElement.style.fontSize = s * 100 + '%'; }, scale);
    await page.evaluate(() => document.fonts.ready);
    assert.deepEqual(errors, []);
    assert.equal(await page.locator('html').getAttribute('lang'), lang);
    assert.equal(await page.getByRole('heading', { level: 1 }).count(), 1);
    assert.equal(await page.locator('.field').innerText(), address);
    assert.match(await page.locator('.brand img').evaluate((img) => img.currentSrc),
      colorScheme === 'dark' ? /sprig-small-reverse\.svg$/ : /sprig-small\.svg$/);
    const button = page.getByRole('button', { name: lang === 'de' ? 'Adresse kopieren' : 'Copy address' });
    const checkLayout = async () => {
      const bad = await page.evaluate(() => Array.from(
        document.querySelectorAll('html, body, .copy, main, h1, .field, .card, .row, .name, a, button:not([hidden]), img'),
      ).filter((el) => el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0 ||
        el.matches('img') && !el.naturalWidth ||
        el.matches('a, button') && !el.closest('p') && el.getBoundingClientRect().height < 48)
        .map((el) => el.className || el.nodeName));
      assert.deepEqual(bad, []);
    };
    await checkLayout();
    if (scale === 1 && width === 320) {
      // DevTools evaluation avoids relaxing the actual page CSP for axe.
      await page.evaluate(axe);
      const issues = await page.evaluate(async () => (await globalThis.axe.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
      })).violations.map((v) => [v.id, v.nodes.map((n) => n.target)]));
      assert.deepEqual(issues, []);
    }
    if (!clipboard) {
      assert.equal(await page.locator('.copy-button').isHidden(), true);
      await page.locator('.field').selectText();
      assert.equal(await page.evaluate(() => getSelection().toString()), address);
      return;
    }
    for (const selector of ['.brand', '.lang', 'button']) {
      await page.keyboard.press('Tab');
      assert.equal(await page.locator(selector).evaluate((el) =>
        el === document.activeElement && getComputedStyle(el).outlineStyle !== 'none'), true);
    }
    await page.evaluate(() => { globalThis.deny = true; });
    await page.keyboard.press('Enter');
    await page.locator('.status.is-error').waitFor({ timeout: 2500 });
    assert.equal(await page.evaluate(() => getSelection().toString()), address);
    assert.equal(await page.evaluate(() => globalThis.copied), undefined);
    await checkLayout();
    await page.evaluate(() => { globalThis.deny = false; });
    await button.press('Enter');
    await page.locator('.copy-button.is-copied').waitFor({ timeout: 2500 });
    assert.equal(await page.evaluate(() => globalThis.copied), address);
    assert.equal(await page.getByRole('status').textContent(), lang === 'de' ? 'Kopiert' : 'Copied');
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

const browser = await chromium.launch();
try {
  for (const lang of ['de', 'en']) {
    await check(browser, lang, 'light', 320, 2, false);
    console.log('MCP help', lang, 'manual copy without clipboard API');
    for (const theme of ['light', 'dark']) {
      for (const [width, scale] of [[320, 1], [320, 2], [390, 1], [1200, 1], [1200, 2]]) {
        await check(browser, lang, theme, width, scale);
        console.log('MCP help', lang, theme, width, scale);
      }
    }
  }
} finally {
  await browser.close();
}
