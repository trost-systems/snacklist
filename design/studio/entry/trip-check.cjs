// Check the local Flutter walkthrough with real touch and keyboard events.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const process = require('node:process');
const { pathToFileURL } = require('node:url');
const { chromium, firefox, webkit } = require('../../../e2e/node_modules/playwright');
const { inspectFrame } = require('./guided-check.cjs');

const file = name => resolve(__dirname, '../out', name);
const widths = [240, 280, 320, 358, 390, 654, 655, 728, 1152];
const path = [
  ['@list', 'list'], ['invite', 'invite'], ['inviteClose', 'oil'], ['#second', 'list'],
  ['dinner', 'menu'], ['pasta', 'pasta'], ['spaghetti', 'salt'], ['salt', 'tomatoes'],
  ['oneLeft', 'one'], ['edit', 'tomatoes'], ['oneLeft', 'one'], ['oneAdd', 'result'],
  ['help', 'check'], ['done', 'result'], ['plans', 'plans'], ['lifetime', 'life'],
  ['annual', 'plans'], ['offerBack', 'kept'], ['@plans', 'plans'], ['lifetime', 'life'],
  ['lifeBack', 'kept'], ['@toast', 'toast'], ['eggs', 'kitchen'],
  ['preview', 'preview'], ['edit', 'kitchen'], ['preview', 'preview'], ['add', 'toastDone'],
  ['toastBack', 'toastList'], ['@pasta', 'pasta'], ['spaghetti', 'salt'], ['salt', 'tomatoes'],
  ['tomatoes', 'covered'], ['finish', 'oil'],
  ['@paste', 'paste'], ['voice', 'speaker'], ['phone', 'phone'], ['voiceDone', 'pasteOnly'],
];

async function check(engine) {
  const { scenes } = await import('./trip-scenes.mjs');
  assert.deepEqual(new Set(path.map(([, step]) => step)), new Set(Object.keys(scenes)));
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({ offline: true, hasTouch: true, reducedMotion: 'reduce' });
    const errors = [];
    page.setDefaultTimeout(10500);
    page.on('pageerror', err => errors.push(err.message));
    page.on('request', req => { if (/^https?:/.test(req.url())) errors.push(req.url()); });
    const verify = async step => {
      await page.locator('main[data-scene="' + step + '"]').waitFor();
      const failures = await page.evaluate(inspectFrame);
      assert.deepEqual(failures, [], [engine.name(), page.viewportSize().width, step, ...failures].join(' · '));
    };
    for (const compact of [true, false]) {
      const source = file('market-trip' + (compact ? '-inline' : '') + '.html');
      if (compact) assert.ok(readFileSync(source).length < 512000);
      await page.goto(pathToFileURL(source).href);
      for (const width of widths) {
        await page.setViewportSize({ width, height: 812 });
        await verify('list');
        await page.locator('#next').press('Enter');
        await verify('menu');
        if (width >= 320 && width <= 654) {
          const second = await page.locator('#second').boundingBox();
          assert.ok(second.x >= 10 && second.y + second.height <= 812, JSON.stringify({ width, second }));
        }
        await page.locator('#next').press('Space');
        await verify('pasta');
        await page.locator('[data-action=pantryBack]').press('Enter');
        await page.locator('[data-action=menuBack]').press('Space');
        await verify('list');
      }
      const themes = compact ? ['pickle', 'berry'] : ['pickle', 'berry', 'lemon', 'tomato'];
      let count = 0;
      for (const theme of themes) {
        const modes = compact ? [theme === 'pickle' ? 'light' : 'dark'] : ['light', 'dark'];
        for (const mode of modes) {
          await page.setViewportSize({ width: mode === 'light' ? 358 : 728, height: 812 });
          await page.locator('[data-theme=' + theme + ']').tap();
          if (!compact) await page.locator('[data-mode=' + mode + ']').tap();
          for (const [tap, step] of path) {
            const target = tap.startsWith('@') ? '[data-step=' + tap.slice(1) + ']'
              : tap.startsWith('#') ? tap : '[data-action=' + tap + ']:visible';
            await page.locator(target).tap();
            await verify(step);
            const label = await page.locator('#capture').getAttribute('aria-label');
            assert.ok(label.toLowerCase().startsWith(theme + ' in ' + mode + ' mode.'), label);
          }
          count += Object.keys(scenes).length;
        }
      }
      if (!compact) {
        await page.locator('summary').tap();
        const movie = await page.locator('a[download="market-trip.mp4"]').getAttribute('href');
        assert.equal(movie, 'data:video/mp4;base64,' + readFileSync(file('market-trip.mp4')).toString('base64'));
        const seconds = await page.locator('video').evaluate(async video => {
          if (!video.canPlayType('video/mp4; codecs="avc1.42E01E"')) return null;
          await video.play();
          video.pause();
          return video.duration;
        });
        if (seconds !== null) assert.ok(Math.abs(seconds - 756 / 30) < .04, String(seconds));
      }
      console.log(engine.name(), compact ? 'inline' : 'full', count, 'states across', widths.length, 'widths.');
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}

(async () => {
  for (const engine of [chromium, webkit, firefox]) await check(engine);
})().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
