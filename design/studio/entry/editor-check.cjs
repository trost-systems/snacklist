// Run from the working tree against both standalone file:// editions.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const process = require('node:process');
const { chromium, firefox, webkit } = require('../../../e2e/node_modules/playwright');

const file = (name) => resolve(__dirname, '../out', name);
const palettes = ['pickle', 'berry', 'lemon', 'tomato'];
const steps = ['list', 'open', 'five', 'six', 'note', 'saved'];
const values = ['four bananas', 'Quantity 4', 'Quantity 5', 'Quantity 6', 'Details set to Two ripe', 'six bananas'];
const selected = (key) => '[data-' + key + '][aria-pressed=true]';

async function verify(engine) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({ hasTouch: true, reducedMotion: 'reduce' });
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('request', (req) => {
      if (/^https?:/.test(req.url())) errors.push(req.url());
    });
    const check = async (step) => {
      const expected = ['five', 'six'].includes(step) ? 'open' : step;
      assert.equal(await page.locator(selected('step')).getAttribute('data-step'), expected);
      const label = await page.locator('#capture').getAttribute('aria-label');
      assert.ok(label.includes(values[steps.indexOf(step)]), label);
      const failures = await page.evaluate(async () => {
        const failed = [];
        if (document.documentElement.scrollWidth > innerWidth) failed.push('horizontal overflow');
        const capture = document.querySelector('#capture');
        const box = capture.getBoundingClientRect();
        let bottom = box.top;
        for (const img of capture.querySelectorAll('img')) {
          await img.decode();
          const rect = img.getBoundingClientRect();
          if (img.naturalWidth < 358 || Math.abs(rect.top - bottom) > 1 || Math.abs(rect.width - box.width) > 1) {
            failed.push('missing or misplaced strip');
          }
          bottom = rect.bottom;
        }
        if (Math.abs(box.bottom - bottom) > 1) failed.push('short image');
        const hits = [];
        for (const button of document.querySelectorAll('button:not([hidden])')) {
          const b = button.getBoundingClientRect();
          if (!button.matches('.hit')) {
            if (b.height < 43.9 || button.scrollWidth > button.clientWidth + 1) failed.push(button.textContent);
            continue;
          }
          if (b.left < box.left - 1 || b.right > box.right + 1 || b.top < box.top - 1 || b.bottom > box.bottom + 1) {
            failed.push('target outside capture');
          }
          for (const a of hits) {
            if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
              Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) failed.push('overlap');
          }
          hits.push(b);
        }
        return failed;
      });
      assert.deepEqual(failures, [], [engine.name(), page.viewportSize().width, step, ...failures].join(' · '));
    };
    const tap = (id) => page.locator('[data-action=' + id + ']:visible').tap();
    for (const compact of [true, false]) {
      const path = file('market-editor' + (compact ? '-inline' : '') + '.html');
      if (compact) assert.ok(readFileSync(path).length < 512000);
      await page.goto(pathToFileURL(path).href);
      for (const width of [240, 280, 320, 358, 390, 654, 655, 728, 1152]) {
        await page.setViewportSize({ width, height: 812 });
        await check('open');
        await tap('quantity-plus');
        await check('five');
        await tap('quantity-minus');
      }
      await page.setViewportSize({ width: 358, height: 812 });
      await tap('cancel');
      const seen = new Set();
      for (const theme of palettes) {
        await page.locator('[data-theme=' + theme + ']').tap();
        assert.equal(await page.locator(selected('theme')).getAttribute('data-theme'), theme);
        for (const mode of ['light', 'dark']) {
          await page.locator('[data-mode=' + mode + ']').press('Enter');
          assert.equal(await page.locator(selected('mode')).getAttribute('data-mode'), mode);
          for (const [i, step] of steps.entries()) {
            await check(step);
            seen.add(await page.locator('#capture img').evaluateAll((imgs) => imgs.map(img => img.src).join('|')));
            if (i < steps.length - 1) {
              await page.locator('#hit').press('Enter');
            } else {
              assert.equal(await page.locator('.hit:visible').count(), 0);
              assert.equal(await page.evaluate(() => document.activeElement.id), 'next');
              await page.keyboard.press('Space');
            }
          }
        }
      }
      assert.equal(seen.size, 48);
      for (const key of ['row', 'quantity-plus', 'quantity-plus', 'quantity-minus', 'quantity-plus', 'properties']) {
        await tap(key);
      }
      await page.locator('[data-theme=berry]').tap();
      await check('note');
      await tap('cancel');
      await check('list');
      for (const step of steps.slice(1)) {
        await page.locator('#next').tap();
        await check(step);
      }
      if (!compact) {
        for (const summary of await page.locator('summary').all()) await summary.click();
        assert.equal(await page.locator('figure img').count(), 8);
        await page.locator('figure img').evaluateAll((imgs) => Promise.all(imgs.map(async (img) => {
          img.loading = 'eager';
          await img.decode();
        })));
        const name = 'market-editor.mp4';
        const href = await page.locator('a[download="' + name + '"]').getAttribute('href');
        assert.equal(href, 'data:video/mp4;base64,' + readFileSync(file(name)).toString('base64'));
        const seconds = await page.locator('video').evaluate(async (video) => {
          if (!video.canPlayType('video/mp4; codecs="avc1.42E01E"')) return null;
          await video.play();
          video.pause();
          return video.duration;
        });
        if (seconds !== null) assert.ok(seconds > 8 && seconds < 9);
        await check('saved');
      }
      console.log(engine.name(), compact ? 'inline' : 'full', seen.size, 'unique frames, 9 widths, touch and keyboard passed.');
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}

(async () => {
  for (const engine of [chromium, webkit, firefox]) await verify(engine);
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
