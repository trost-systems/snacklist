// Check the offline files, including the measured Flutter hit areas.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const process = require('node:process');
const { chromium, firefox, webkit } = require('../../../e2e/node_modules/playwright');

const file = name => resolve(__dirname, '../out', name);
const palettes = ['pickle', 'berry', 'lemon', 'tomato'];
const widths = [240, 280, 320, 358, 390, 654, 655, 728, 1152];
const path = [
  ['[data-step=ticked]', 'ticked'], ['undo', 'restored'], ['oil', 'ticked'],
  ['#second', 'recent'], ['recent', 'closed'], ['recent', 'recent'], ['used', 'restored'],
  ['#second', 'offline'], ['offlineOil', 'queued'], ['offline', 'folded'],
  ['folded', 'queued'], ['undo', 'offlineUndo'], ['#next', 'restored'],
  ['[data-step=failing]', 'failing'], ['retry', 'recovered'],
  ['#next', 'refused'], ['#second', 'list'], ['oil', 'ticked'],
];

const { inspectFrame } = require('./guided-check.cjs');

async function verify(engine) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({ hasTouch: true, reducedMotion: 'reduce', offline: true });
    const errors = [];
    page.setDefaultTimeout(7500);
    page.on('pageerror', err => errors.push(err.message));
    page.on('request', req => { if (/^https?:/.test(req.url())) errors.push(req.url()); });
    const check = async step => {
      // Wait until the click from a synthesized tap has reached the page.
      await page.locator('main[data-scene="' + step + '"]').waitFor();
      const failures = await page.evaluate(inspectFrame);
      assert.deepEqual(failures, [], [engine.name(), page.viewportSize().width, step, ...failures].join(' · '));
    };
    for (const compact of [true, false]) {
      const edition = compact ? 'inline' : 'full';
      const source = file('market-recovery' + (compact ? '-inline' : '') + '.html');
      if (compact) assert.ok(readFileSync(source).length < 512000);
      await page.goto(pathToFileURL(source).href);
      for (const width of widths) {
        await page.setViewportSize({ width, height: 812 });
        await check('ticked');
        await page.locator('#next').press('Enter');
        await check('restored');
        await page.locator('#next').press('Space');
        await check('ticked');
      }
      const scenes = new Set();
      for (const theme of palettes) {
        await page.locator('[data-theme=' + theme + ']').tap();
        for (const mode of ['light', 'dark']) {
          await page.setViewportSize({ width: mode === 'light' ? 358 : 728, height: 812 });
          await page.locator('[data-mode=' + mode + ']').tap();
          for (const [action, step] of path) {
            const target = /^[a-z]/.test(action) ? '[data-action=' + action + ']:visible' : action;
            await page.locator(target).tap();
            await check(step);
            const label = await page.locator('#capture').getAttribute('aria-label');
            assert.ok(label.toLowerCase().startsWith(theme + ' in ' + mode + ' mode.'), label);
            scenes.add([theme, mode, step].join('-'));
          }
        }
      }
      assert.equal(scenes.size, 96);
      if (!compact) {
        for (const summary of await page.locator('summary').all()) await summary.click();
        const phones = await page.locator('[data-phones]').count();
        assert.equal(await page.locator('[data-phones] figure img').count(), 6 * phones);
        assert.equal(await page.locator('figure img').count(), 10 + 6 * phones);
        await page.locator('figure img').evaluateAll(imgs => Promise.all(imgs.map(async img => {
          img.loading = 'eager';
          await img.decode();
        })));
        const name = 'market-recovery.mp4';
        const download = await page.locator('a[download="' + name + '"]').getAttribute('href');
        assert.equal(download, 'data:video/mp4;base64,' + readFileSync(file(name)).toString('base64'));
        const seconds = await page.locator('video').evaluate(async video => {
          if (!video.canPlayType('video/mp4; codecs="avc1.42E01E"')) return null;
          await video.play();
          video.pause();
          return video.duration;
        });
        if (seconds !== null) assert.ok(seconds > 14 && seconds < 15);
      }
      console.log(engine.name(), edition, scenes.size, 'states across', widths.length, 'widths, touch and keyboard passed.');
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}

(async () => {
  for (const engine of [chromium, webkit, firefox]) await verify(engine);
})().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
