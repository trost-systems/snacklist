#!/usr/bin/env node
// Run from the repository root: node /path/to/verify.cjs [kit-root] [--all]
const process = require('node:process');
const { createRequire } = require('node:module');
const { pathToFileURL, fileURLToPath } = require('node:url');
const { resolve } = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const playwright = createRequire(resolve(process.cwd(), 'e2e/package.json'))('playwright');
const args = process.argv.slice(2);
const root = resolve(args.find(arg => !arg.startsWith('--')) || __dirname);
const engines = args.includes('--all') ? ['chromium', 'firefox', 'webkit'] : ['chromium'];
const themes = ['pickle', 'berry', 'lemon', 'tomato'];

async function checkPage(page, file) {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    if (!/^(file|blob|data):/.test(request.url())) errors.push('Network request: ' + request.url());
  });
  await page.goto(pathToFileURL(resolve(root, file)).href);
  await page.evaluate(() => document.fonts.ready);
  const assets = await page.locator('a[href], img[src], link[href], script[src], source[src]')
    .evaluateAll(nodes => nodes.map(n => n.href || n.src));
  for (const asset of assets) {
    const url = new URL(asset);
    assert.equal(url.protocol, 'file:', `Non-file link: ${asset}`);
    url.hash = '';
    url.search = '';
    assert.ok(fs.existsSync(fileURLToPath(url)), `Missing asset: ${asset}`);
  }
  for (const img of await page.locator('img').all()) {
    assert.ok(await img.evaluate(el => el.complete && el.naturalWidth > 0), 'Broken image');
  }
  assert.deepEqual(errors, [], `Page errors on ${file}`);
  return errors;
}

async function noOverflow(page, label) {
  assert.ok(await page.evaluate(() =>
    document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1),
  `Horizontal overflow: ${label}`);
}

async function guide(page) {
  const errors = await checkPage(page, 'index.html');
  const media = page.locator('.motion video');
  assert.equal(await media.locator('source').getAttribute('src'), 'dewdrop/dewdrop-4x5.mp4');
  assert.equal(await media.evaluate(v => v.controls && v.paused && !v.autoplay && !v.muted), true);
  const links = await page.locator('.motion a[download]').evaluateAll(nodes =>
    nodes.map(a => a.getAttribute('href')).sort()
  );
  assert.deepEqual(links, ['dewdrop-4x5.mp4', 'dewdrop-9x16.mp4', 'dewdrop.mid', 'dewdrop.mov', 'dewdrop.wav']
    .map(name => 'dewdrop/' + name));
  for (const theme of themes) {
    await page.locator(`[data-choice="${theme}"]`).click();
    assert.equal(await page.locator('html').getAttribute('data-theme'), theme);
    assert.equal(await page.locator(`[data-choice="${theme}"]`).getAttribute('aria-pressed'), 'true');
    assert.match(await page.locator('#character').getAttribute('src'), new RegExp(theme + '\\.svg$'));
    for (const mode of ['light', 'dark']) {
      await page.locator(`[data-mode-choice="${mode}"]`).click();
      assert.equal(await page.locator('html').getAttribute('data-mode'), mode);
      for (const value of await page.locator('code[data-role]').allTextContents()) {
        assert.match(value, /^#[0-9A-F]{6}$/);
      }
      await noOverflow(page, `${theme}/${mode}`);
    }
  }
  // Intercept the clipboard API; the example never writes to the system clipboard.
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      writeText: value => { globalThis.__copied = value; return Promise.resolve(); },
    } });
  });
  await page.locator('#copy-action').click();
  assert.equal(await page.evaluate(() => globalThis.__copied),
    await page.locator('code[data-role="action"]').textContent());
  await page.locator('[data-choice="pickle"]').focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'pickle');
  assert.deepEqual(errors, []);
}

async function controls(page) {
  const errors = await checkPage(page, 'components/example.html');
  for (const theme of themes) {
    for (const mode of ['light', 'dark']) {
      await page.locator('#theme').selectOption(theme);
      await page.locator('#mode').selectOption(mode);
      assert.equal(await page.locator('body').getAttribute('data-theme'), theme);
      assert.equal(await page.locator('body').getAttribute('data-mode'), mode);
      for (const id of ['#logo', '#runner', '#oat']) {
        assert.ok(await page.locator(id).evaluate(el => el.complete && el.naturalWidth > 0), id);
      }
      const ratios = await page.evaluate(() => {
        const button = document.createElement('button');
        button.className = 'market-btn';
        button.dataset.kind = 'primary';
        document.body.append(button);
        const style = getComputedStyle(button);
        const pixel = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
        function luminance(value) {
          pixel.fillStyle = value;
          pixel.fillRect(0, 0, 1, 1);
          const [r, g, b] = Array.from(pixel.getImageData(0, 0, 1, 1).data, v => {
            const x = v / 255;
            return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4;
          });
          return .2126 * r + .7152 * g + .0722 * b;
        }
        const edge = luminance(style.borderTopColor);
        const checks = [style.backgroundColor, style.getPropertyValue('--market-paper'),
          style.getPropertyValue('--market-field')].map(colour => {
          const l = luminance(colour);
          return (Math.max(edge, l) + .05) / (Math.min(edge, l) + .05);
        });
        button.remove();
        return checks;
      });
      assert.ok(ratios.every(ratio => ratio >= 3), `Button edge ${theme}/${mode}: ${ratios}`);
      await noOverflow(page, `controls ${theme}/${mode}`);
    }
  }
  await page.locator('#language').click();
  assert.equal(await page.locator('html').getAttribute('lang'), 'de');
  assert.match(await page.locator('#list').textContent(), /Einkauf/);
  await page.locator('#language').click();
  assert.equal(await page.locator('html').getAttribute('lang'), 'en');
  await page.locator('#language').focus();
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'theme');
  await page.locator('#today').check();
  await page.locator('#hour').fill('7');
  await page.locator('#minute').selectOption('35');
  await page.locator('#simulation').selectOption('once');
  await page.locator('#save').click();
  await page.locator('#problem').getByText(/couldn.t save/i).waitFor();
  await page.locator('#save').click();
  await page.locator('#notice').getByText(/saved/i).waitFor();
  assert.match(await page.locator('#summary').textContent(), /07:35/);
  assert.deepEqual(errors, []);
}

(async () => {
  for (const name of engines) {
    const browser = await playwright[name].launch({ headless: true });
    try {
      for (const width of [320, 1440]) {
        const page = await browser.newPage({ viewport: { width, height: 900 } });
        await guide(page);
        await controls(page);
        await page.close();
      }
      console.log(`${name}: passed at 320px and 1440px`);
    } finally {
      await browser.close();
    }
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
