// Run from the working tree against both standalone file:// editions.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const process = require('node:process');
const { chromium, firefox, webkit } = require('../../../e2e/node_modules/playwright');

const file = (name) => resolve(__dirname, '../out', name);
const palettes = ['pickle', 'berry', 'lemon', 'tomato'];
const steps = ['type', 'add', 'adjust', 'match'];
const states = ['list', ...steps, 'shop', 'tick', 'back'];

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
      const current = page.locator('[data-step][aria-pressed=true]');
      assert.equal(await current.getAttribute('data-step'), step);
      const width = await page.locator('#image').evaluate(async (img) => {
        await img.decode();
        return img.naturalWidth;
      });
      assert.ok(width >= 358, 'missing or scaled capture');
      const failures = await page.evaluate(() => {
        const failed = [];
        if (document.documentElement.scrollWidth > innerWidth) failed.push('horizontal overflow');
        for (const b of document.querySelectorAll('button:not([hidden])')) {
          const box = b.getBoundingClientRect();
          if (b.id !== 'hit' && (box.height < 43.9 || b.scrollWidth > b.clientWidth + 1)) {
            failed.push(b.textContent + ' ' + b.scrollWidth + ' / ' + b.clientWidth);
          }
          if (b.id === 'hit') {
            const img = document.querySelector('#image').getBoundingClientRect();
            if (box.left < img.left - 1 || box.right > img.right + 1 ||
                box.top < img.top - 1 || box.bottom > img.bottom + 1) failed.push('hit outside image');
          }
        }
        return failed;
      });
      assert.deepEqual(failures, [], [engine.name(), page.viewportSize().width, step, ...failures].join(' · '));
    };
    for (const compact of [true, false]) {
      const path = file('market-flutter' + (compact ? '-inline' : '') + '.html');
      if (compact) assert.ok(readFileSync(path).length < 512000);
      const journey = compact ? steps : states;
      await page.goto(pathToFileURL(path).href);
      assert.equal(await page.locator('[data-step]').count(), journey.length);
      for (const width of [320, 358, 655, 728, 1152, 280]) {
        await page.setViewportSize({ width, height: 812 });
        await check(journey[0]);
        await page.locator('#hit').tap();
        await check(journey[1]);
        await page.locator('[data-step]').first().click();
      }
      await page.setViewportSize({ width: 358, height: 812 });
      const seen = new Set();
      for (const theme of palettes) {
        await page.locator('[data-theme=' + theme + ']').tap();
        assert.equal(await page.locator('[data-theme][aria-pressed=true]').getAttribute('data-theme'), theme);
        for (const mode of ['light', 'dark']) {
          await page.locator('[data-mode=' + mode + ']').press('Enter');
          assert.equal(await page.locator('[data-mode][aria-pressed=true]').getAttribute('data-mode'), mode);
          let beforeTick;
          for (const [i, step] of journey.entries()) {
            await check(step);
            const src = await page.locator('#image').getAttribute('src');
            if (step === 'shop') beforeTick = src;
            if (step === 'back') assert.ok(src === beforeTick, 'Undo must restore the exact list');
            seen.add(src);
            if (i === journey.length - 1) {
              assert.ok(await page.locator('#hit').isHidden());
              assert.equal(await page.evaluate(() => document.activeElement.id), 'next');
              await page.keyboard.press('Space');
            } else {
              const hit = page.locator('#hit');
              await hit.focus();
              await page.keyboard.press('Enter');
            }
          }
        }
      }
      assert.equal(seen.size, 8 * (compact ? journey.length : journey.length - 1));
      if (!compact) {
        for (const summary of await page.locator('summary').all()) await summary.click();
        assert.equal(await page.locator('figure img').count(), 10);
        await page.locator('figure img').evaluateAll((imgs) => Promise.all(imgs.map(async (img) => {
          img.loading = 'eager';
          await img.decode();
        })));
        assert.equal(await page.locator('video').count(), 2);
        for (const id of ['add', 'undo']) {
          const name = 'market-flutter-' + id + '.mp4';
          const href = await page.locator('a[download="' + name + '"]').getAttribute('href');
          assert.equal(href, 'data:video/mp4;base64,' + readFileSync(file(name)).toString('base64'));
        }
        for (const v of await page.locator('video').all()) {
          const seconds = await v.evaluate(async (video) => {
            if (!video.canPlayType('video/mp4; codecs="avc1.42E01E"')) return null;
            await video.play();
            video.pause();
            return video.duration;
          });
          if (seconds !== null) assert.ok(seconds > 3 && seconds < 6);
        }
        await check('list');
      }
      console.log(engine.name(), journey.length * 8, 'states,', seen.size, 'unique images, 6 widths, touch and keyboard passed.');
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
