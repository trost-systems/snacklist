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
  ['[data-step=welcome]', 'welcome'], ['login', 'login'], ['#next', 'welcome'],
  ['begin', 'privacy'], ['decline', 'first'], ['startEmpty', 'emptyAccount'],
  ['accountBack', 'first'], ['joinEmpty', 'direct'], ['writeCode', 'directCode'],
  ['useCode', 'invite'], ['#second', 'welcome'], ['begin', 'privacy'], ['accept', 'first'],
  ...['milk', 'salt', 'paste'].flatMap(item => [
    [item, item], ['continue' + item, item + 'Account'], ['accountBack', item], ['remove' + item, 'first'],
  ]),
  ['type', 'staples'], ['close', 'first'], ['type', 'staples'], ['write', 'suggest'],
  ['choose', 'typed'], ['continuetyped', 'typedAccount'], ['accountBack', 'typed'],
  ['removetyped', 'first'], ['oil', 'draft'], ['options', 'options'], ['store', 'picked'],
  ['cancel', 'draft'], ['options', 'options'], ['store', 'picked'], ['apply', 'named'],
  ['saveNamed', 'namedAccount'], ['accountBack', 'named'], ['edit', 'edit'],
  ['unpick', 'cleared'], ['plain', 'draft'], ['save', 'account'], ['accountBack', 'draft'],
  ['join', 'join'], ['writeCode', 'code'], ['useCode', 'confirm'], ['keep', 'code'],
  ['leave', 'draft'], ['join', 'join'], ['writeCode', 'code'], ['useCode', 'confirm'],
  ['discard', 'invite'], ['#next', 'empty'], ['add', 'saved'], ['collapse', 'list'],
  ['tick', 'done'], ['undo', 'restored'], ['retick', 'done'], ['undo', 'restored'],
  ['#next', 'welcome'], ['[data-step=first]', 'first'], ['oil', 'draft'],
  ['save', 'account'], ['#next', 'list'], ['[data-step=welcome]', 'welcome'],
];

async function media(page) {
  for (const summary of await page.locator('summary').all()) await summary.click();
  const figures = page.locator('figure img');
  const headers = await page.locator('details > summary').allTextContents();
  assert.equal(await figures.count(), headers.includes('From the device to a saved list') ? 18 : 12);
  await figures.evaluateAll(images => Promise.all(images.map(async img => {
    img.loading = 'eager';
    await img.decode();
  })));
  for (const [name, frames] of [['market-first.mp4', 440], ['market-first-shop.mp4', 377]]) {
    const link = page.locator('a[download="' + name + '"]');
    assert.equal(await link.getAttribute('href'), 'data:video/mp4;base64,' + readFileSync(file(name)).toString('base64'));
    const seconds = await page.locator('figure').filter({ has: link }).locator('video').evaluate(async video => {
      if (!video.canPlayType('video/mp4; codecs="avc1.42E01E"')) return null;
      await video.play();
      video.pause();
      return video.duration;
    });
    if (seconds !== null) assert.ok(Math.abs(seconds - frames / 30) < .04, String(seconds));
  }
}

async function verify(engine) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({ hasTouch: true, reducedMotion: 'reduce', offline: true });
    const errors = [];
    page.setDefaultTimeout(10500);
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
      const source = file('market-first' + (compact ? '-inline' : '') + '.html');
      if (compact) assert.ok(readFileSync(source).length < 512000);
      await page.goto(pathToFileURL(source).href);
      for (const width of widths) {
        await page.setViewportSize({ width, height: 812 });
        await check('welcome');
        await page.locator('#next').press('Enter');
        await check('privacy');
        await page.locator('#second').press('Space');
        await check('first');
        await page.locator('[data-action=milk]').press('Enter');
        await check('milk');
        await page.locator('[data-action=removemilk]').press('Space');
        await check('first');
        await page.locator('[data-step=welcome]').press('Enter');
      }
      const themes = compact ? ['pickle', 'berry'] : ['pickle', 'berry', 'lemon', 'tomato'];
      const seen = new Set();
      for (const theme of themes) {
        const modes = compact ? [theme === 'pickle' ? 'light' : 'dark'] : ['light', 'dark'];
        for (const mode of modes) {
          await page.setViewportSize({ width: mode === 'light' ? 358 : 728, height: 812 });
          await page.locator('[data-theme=' + theme + ']').tap();
          if (!compact) await page.locator('[data-mode=' + mode + ']').tap();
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
      assert.equal(seen.size, new Set(path.map(([, step]) => step)).size * (compact ? 2 : 8));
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
