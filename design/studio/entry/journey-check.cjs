// Check the local Flutter walkthrough with real touch and keyboard events.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium, firefox, webkit } = require('../../../e2e/node_modules/playwright');
const { inspectFrame } = require('./guided-check.cjs');

const file = name => resolve(__dirname, '../out', name);
const widths = [240, 280, 320, 358, 390, 654, 655, 728, 1152];
async function check(engine, spec) {
  const { id, guide, path, keyboard, movies, checkButton } = spec;
  const { scenes, viewers } = guide;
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
      const measured = await page.locator('#capture img').evaluateAll(imgs =>
        imgs.reduce((sum, img) => sum + img.naturalHeight * 358 / img.naturalWidth, 0));
      assert.equal(measured, 719, step + ' should preserve both tabs');
      // The task, result and primary action should never trail an entire
      // phone on a small screen. Check geometry after every transition.
      if (page.viewportSize().width <= 654) {
        const offsets = await page.evaluate(() => {
          const box = s => document.querySelector(s).getBoundingClientRect();
          return [box('#state').top + scrollY, box('#state').bottom, box('#next').top,
            box('#next').bottom, box('#capture').top];
        });
        const [start, brief, top, bottom, phone] = offsets;
        assert.ok(start >= 0 && brief <= top && bottom <= phone, step + ' missing task or action');
        assert.ok(bottom + await page.evaluate(() => scrollY) <= 460, step + ' activity below fold');
      }
      assert.deepEqual(failures, [], [engine.name(), page.viewportSize().width, step, ...failures].join(' · '));
    };
    for (const compact of [true, false]) {
      const source = file('market-' + id + (compact ? '-inline' : '') + '.html');
      if (compact) assert.ok(readFileSync(source).length < 512000);
      await page.goto(pathToFileURL(source).href);
      for (const width of widths) {
        await page.setViewportSize({ width, height: 812 });
        await verify(guide.start);
        for (const [selector, key, step] of keyboard) {
          await page.locator(selector).press(key);
          await verify(step);
        }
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
            if (checkButton) await checkButton({ page, step, theme, mode });
            if (step === 'confirm') {
              const style = await page.locator('#next').evaluate(b => {
                const s = getComputedStyle(b);
                return [s.backgroundColor, s.borderTopColor, s.color];
              });
              assert.equal(style[0], 'rgba(0, 0, 0, 0)');
              assert.equal(style[1], style[2]);
            }
            const label = await page.locator('#capture').getAttribute('aria-label');
            const prefix = viewers[0].heading ? 'started with ' : '';
            assert.ok(label.toLowerCase().startsWith(prefix + theme + ' in ' + mode + ' mode.'), label);
          }
          count += Object.keys(scenes).length;
        }
      }
      if (!compact) {
        const sets = page.locator('details');
        assert.equal(await sets.count(), movies.length + (spec.galleries ?? 4));
        for (let i = movies.length; i < await sets.count(); i++) {
          const panel = sets.nth(i);
          await panel.locator('summary').tap();
          const images = panel.locator('img');
          assert.equal(await images.count(), 3);
          await images.evaluateAll(nodes => Promise.all(nodes.map(async img => {
            img.loading = 'eager';
            await img.decode();
            if (img.naturalWidth < 716) throw Error(img.alt);
          })));
          await panel.locator('summary').tap();
        }
        for (const [index, [name, frames]] of movies.entries()) {
          const panel = sets.nth(index);
          await panel.locator('summary').tap();
          const movie = await panel.locator('a[download="' + name + '"]').getAttribute('href');
          assert.equal(movie, 'data:video/mp4;base64,' + readFileSync(file(name)).toString('base64'));
          const seconds = await panel.locator('video').evaluate(async video => {
            if (!video.canPlayType('video/mp4; codecs="avc1.42E01E"')) return null;
            await video.play();
            video.pause();
            return video.duration;
          });
          if (seconds !== null) assert.ok(Math.abs(seconds - frames / 30) < .04, String(seconds));
          await panel.locator('summary').tap();
        }
      }
      console.log(engine.name(), compact ? 'inline' : 'full', count, 'states across', widths.length, 'widths.');
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}

module.exports = async spec => {
  const guide = await spec.guide;
  for (const engine of [chromium, webkit, firefox]) await check(engine, { ...spec, guide });
};
