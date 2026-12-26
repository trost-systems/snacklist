// Drive the measured Flutter targets in the guided offline files.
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
  ['[data-step=picker]', 'picker'], ['#second', 'list'], ['list', 'picker'],
  ['picker', 'details'], ['details', 'invite'], ['invite', 'confirm'],
  ['cancel', 'invite'], ['create', 'ticket'], ['ticket', 'copied'], ['#next', 'ticket'],
  ['revoke', 'invite'], ['invite', 'confirm'], ['confirm', 'sent'], ['sent', 'invite'],
  ['invite', 'confirm'], ['confirm', 'sent'], ['#next', 'receive'],
  ['receive', 'offer'], ['decline', 'declined'], ['#next', 'receive'],
  ['receive', 'offer'], ['offer', 'arrived'], ['arrived', 'shared'],
  ['shared', 'arrived'], ['arrived', 'shared'], ['#second', 'list'],
];

async function media(page) {
  for (const summary of await page.locator('summary').all()) await summary.click();
  const figures = page.locator('figure img');
  const phoneSets = await page.locator('details > summary').allTextContents();
  const phones = phoneSets.includes('Compare two signed-in phones') ? 8 : 0;
  const retries = phoneSets.includes('When the connection drops') ? 2 : 0;
  assert.equal(await figures.count(), 6 + phones + retries);
  await figures.evaluateAll(images => Promise.all(images.map(async img => {
    img.loading = 'eager';
    await img.decode();
  })));
  const name = 'market-sharing.mp4';
  const download = await page.locator('a[download]').getAttribute('href');
  assert.equal(download, 'data:video/mp4;base64,' + readFileSync(file(name)).toString('base64'));
  const seconds = await page.locator('video').evaluate(async video => {
    if (!video.canPlayType('video/mp4; codecs="avc1.42E01E"')) return null;
    await video.play();
    video.pause();
    return video.duration;
  });
  if (seconds !== null) assert.ok(seconds > 25 && seconds < 26);
}

async function verify(engine) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({ hasTouch: true, reducedMotion: 'reduce', offline: true });
    const errors = [];
    page.setDefaultTimeout(7500);
    page.on('pageerror', err => errors.push(err.message));
    page.on('request', req => { if (/^https?:/.test(req.url())) errors.push(req.url()); });
    const check = async step => {
      // A synthesized touch can return before the browser dispatches click.
      await page.locator('main[data-scene="' + step + '"]').waitFor();
      const failures = await page.evaluate(inspectFrame);
      assert.deepEqual(failures, [], [engine.name(), page.viewportSize().width, step, ...failures].join(' · '));
    };
    for (const compact of [true, false]) {
      const edition = compact ? 'inline' : 'full';
      const source = file('market-sharing' + (compact ? '-inline' : '') + '.html');
      if (compact) assert.ok(readFileSync(source).length < 512000);
      await page.goto(pathToFileURL(source).href);
      for (const width of widths) {
        await page.setViewportSize({ width, height: 812 });
        await check('picker');
        await page.locator('#next').press('Enter');
        await check('details');
        await page.locator('#second').press('Space');
        await check('picker');
      }
      await page.locator('[data-step=receive]').tap();
      assert.equal(await page.locator('main').getAttribute('data-viewer'), 'Lea');
      assert.equal(await page.locator('[data-theme][aria-pressed=true]').getAttribute('data-theme'), 'berry');
      await page.locator('[data-step=picker]').tap();
      assert.equal(await page.locator('main').getAttribute('data-viewer'), 'Peter');
      assert.equal(await page.locator('[data-theme][aria-pressed=true]').getAttribute('data-theme'), 'pickle');
      const themes = compact ? ['pickle', 'berry'] : ['pickle', 'berry', 'lemon', 'tomato'];
      const seen = new Set();
      for (const theme of themes) {
        const modes = compact ? [theme === 'pickle' ? 'light' : 'dark'] : ['light', 'dark'];
        for (const mode of modes) {
          await page.setViewportSize({ width: mode === 'light' ? 358 : 728, height: 812 });
          for (const step of ['receive', 'picker']) {
            await page.locator('[data-step=' + step + ']').tap();
            await page.locator('[data-theme=' + theme + ']').tap();
            if (!compact) await page.locator('[data-mode=' + mode + ']').tap();
          }
          for (const [action, step] of path) {
            const target = /^[a-z]/.test(action) ? '[data-action=' + action + ']:visible' : action;
            await page.locator(target).tap();
            await check(step);
            const label = await page.locator('#capture').getAttribute('aria-label');
            assert.ok(label.toLowerCase().startsWith(theme + ' in ' + mode + ' mode.'), label);
            seen.add([theme, mode, step].join('-'));
          }
        }
      }
      assert.equal(seen.size, compact ? 26 : 104);
      if (!compact) await media(page);
      console.log(engine.name(), edition, seen.size, 'states across', widths.length, 'widths, touch and keyboard passed.');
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
