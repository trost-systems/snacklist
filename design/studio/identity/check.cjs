// Run after build.mjs. Tests use the e2e browser offline. Optional stills stay in out/.
const assert = require('node:assert/strict');
const path = require('node:path');
const process = require('node:process');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../../../e2e/node_modules/playwright');

const out = path.resolve(__dirname, '../out');
const proof = path.join(out, 'identity-frames');
const record = process.argv.includes('--frames');
const study = pathToFileURL(path.join(out, 'identity.html')).href;
const marks = ['tile', 'apple', 'bag'];
const letters = ['current', 'market'];
const screens = [288, 304, 320, 358, 390, 577, 578, 645, 712, 846, 1024];

async function layouts(page) {
  let total = 0;
  for (const width of screens) {
    await page.setViewportSize({ width, height: 980 });
    const results = await page.evaluate(({ symbols, names }) => {
      const errors = [];
      let count = 0;
      const one = (selector) => document.querySelector(selector);
      const choose = (key, value) => {
        const all = [...document.querySelectorAll(`[data-${key}="${value}"]`)];
        all.find((button) => button.getBoundingClientRect().width > 0).click();
      };
      const bounds = (selector) => one(selector).getBoundingClientRect();
      function controls() {
        if (document.documentElement.scrollWidth > innerWidth) errors.push('horizontal overflow');
        for (const b of document.querySelectorAll('button,input')) {
          const box = b.getBoundingClientRect();
          if (!box.width) continue;
          if (box.width < 47.99 || box.height < 47.99 || b.scrollWidth > b.clientWidth + 1) {
            errors.push([b.outerHTML.slice(0, 40), box.width, box.height, b.scrollWidth]);
          }
        }
        for (const group of document.querySelectorAll('[role=group]')) {
          if (group.querySelectorAll('[aria-pressed=true]').length !== 1) errors.push('ambiguous selection');
        }
      }
      function lines(selector) {
        const text = document.createRange();
        text.selectNodeContents(one(selector));
        return [...text.getClientRects()].filter((r) => r.width > 0);
      }
      for (const symbol of symbols) {
        choose('mark', symbol);
        choose('view', 'sizes');
        for (const value of ['color', 'mono', 'reverse']) {
          choose('ink', value);
          controls();
          for (const row of document.querySelectorAll('.scaleRow')) {
            const size = Number.parseInt(row.style.getPropertyValue('--size'), 10);
            for (const icon of row.querySelectorAll(':scope>span>*')) {
              if (Math.abs(icon.getBoundingClientRect().width - size) > .01) errors.push('size changed');
            }
          }
        }
        for (const style of names) {
          choose('view', 'type');
          choose('type', style);
          controls();
          choose('view', 'list');
          for (const mode of ['light', 'split', 'dark']) {
            choose('mode', mode);
            for (const lang of ['en', 'de']) {
              choose('lang', lang);
              controls();
              for (const list of document.querySelectorAll('.shopping')) {
                const title = list.querySelector('.sign strong');
                const arrow = title.querySelector('svg').getBoundingClientRect();
                if (arrow.right >= list.querySelector('.shopper').getBoundingClientRect().left) {
                  errors.push('list title hits runner');
                }
                if (list.scrollWidth > list.clientWidth + 1) errors.push('list cropped');
              }
            }
          }
          choose('view', 'close');
          controls();
          choose('view', 'use');
          for (const theme of ['Pickle', 'Berry', 'Lemon', 'Tomato']) {
            choose('theme', theme);
            for (const lang of ['en', 'de']) {
              choose('lang', lang);
              controls();
              const fail = (why) => errors.push([symbol, style, theme, lang, why]);
              for (const selector of ['.posterHeadline', '.promise']) {
                if (lines(selector).length !== 2) fail(selector + ' wrapped');
              }
              if (lines('.cta').length !== 1 || lines('.added').length !== 1) {
                fail('button or receipt wrapped');
              }
              if (bounds('.posterHeadline').bottom >= bounds('.receipt').top - 6) {
                fail('headline hits receipt');
              }
              if (bounds('.cta').right >= bounds('.runner').left) fail('button hits character');
              if (bounds('.cta').bottom >= bounds('.site').bottom - 4) fail('button cropped');
              if (bounds('.runner').right > bounds('.site').right + 1) fail('character cropped');
              for (const selector of ['.poster', '.site', '.dock']) {
                const b = one(selector);
                if (b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1) {
                  fail(selector + ' overflow');
                }
              }
              if (Math.abs(bounds('.poster').height / bounds('.poster').width - 1.25) > .002) {
                fail('wrong crop');
              }
              count++;
            }
          }
        }
      }
      return { errors: errors.slice(0, 3), count };
    }, { symbols: marks, names: letters });
    assert.deepEqual(results.errors, [], width + ' px ' + JSON.stringify(results.errors));
    total += results.count;
  }
  return total;
}

async function motion(page) {
  const result = await page.evaluate(({ symbols, names }) => {
    const screen = document.querySelector('#screen');
    const errors = [];
    let frames = 0;
    for (const key of symbols) {
      document.querySelector(`[data-mark="${key}"]`).click();
      for (const style of names) {
        document.querySelector('[data-view=type]').click();
        document.querySelector(`[data-type="${style}"]`).click();
        document.querySelector('[data-view=close]').click();
        const poster = screen.innerHTML;
        if (document.querySelector('#seek').value !== '72') errors.push('unsettled poster');
        if (!document.querySelector('#chime').paused) errors.push('autoplay');
        for (let f = 0; f <= 72; f++) {
          globalThis.scene.seek(f * 1000 / 30);
          const b = screen.getBBox();
          if (
            f >= 4 && (b.width === 0 || b.x < 0 || b.y < 0 || b.x + b.width > 256 || b.y + b.height > 256)
          ) {
            errors.push([key, f, b.x, b.y, b.width, b.height]);
          }
          if (f >= 50 && screen.innerHTML !== poster) errors.push([key, f, 'poster changed']);
          if (/(NaN|undefined|Infinity)/.test(screen.innerHTML)) errors.push([key, f, 'missing coordinate']);
          const trails = key === 'apple' ? '[data-trail]' : '[pathLength]';
          if ([4, 8, 12].includes(f) && screen.querySelectorAll(trails).length !== f / 4) {
            errors.push([key, f, 'stroke count']);
          }
          frames++;
        }
      }
    }
    return { errors: errors.slice(0, 5), frames };
  }, { symbols: marks, names: letters });
  assert.deepEqual(result.errors, []);
  const play = page.locator('#play');
  await play.click();
  await page.waitForFunction(() => Number(document.querySelector('#seek').value) > 3);
  await play.click();
  assert.equal(await play.textContent(), 'Play');
  assert.equal(await page.locator('#chime').evaluate((a) => a.paused), true);
  await page.locator('#seek').press('End');
  await page.locator('#sound').click();
  await play.click();
  await page.waitForFunction(() => !document.querySelector('#chime').paused);
  await page.waitForFunction(() => document.querySelector('#play').textContent === 'Play');
  assert.equal(await page.locator('#seek').inputValue(), '72');
  assert.equal(await page.locator('#sound').getAttribute('aria-pressed'), 'true');
  await play.click();
  await page.locator('[data-view=use]').click();
  assert.equal(await page.locator('#chime').evaluate((a) => a.paused), true);
  await page.locator('[data-view=close]').click();
  await page.locator('#sound').click();
  await page.locator('#seek').press('Home');
  await page.locator('#seek').press('ArrowRight');
  assert.equal(await page.locator('#seek').inputValue(), '1');
  return result.frames;
}

async function stills(page) {
  fs.mkdirSync(proof, { recursive: true });
  const click = (key, value) => page.locator(`[data-${key}="${value}"]:visible`).click();
  for (const [width, colorScheme] of [[712, 'light'], [712, 'dark'], [358, 'light'], [358, 'dark']]) {
    const compact = width < 400;
    const dark = colorScheme === 'dark';
    await page.setViewportSize({ width, height: 950 });
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.goto(study);
    await page.evaluate(() => document.fonts.ready);
    await click('mark', 'bag');
    await click('theme', dark ? 'Berry' : 'Pickle');
    await click('lang', dark ? 'de' : 'en');
    const shot = (tag) =>
      page.locator('main').screenshot({ path: path.join(proof, `${tag}-${width}-${colorScheme}.png`) });
    await shot('bag');
    await page.locator('#mask').click();
    assert.equal(await page.locator('.poster .name').isVisible(), false);
    await shot('symbols');
    await page.locator('#mask').click();
    assert.equal(await page.locator('.poster .name').isVisible(), true);
    if (!compact || dark) {
      await click('mark', 'apple');
      await click('theme', dark ? 'Tomato' : 'Lemon');
      await shot('apple');
      await click('mark', 'tile');
      await click('view', 'type');
      await click('type', 'current');
      await click('view', 'use');
      await shot('tile');
    }
    await click('mark', 'bag');
    await click('view', 'type');
    await click('type', 'market');
    await shot('lettering');
    await click('view', 'list');
    await shot('pair-bag');
    await click('mark', 'apple');
    await shot('pair-apple');
    await click('mark', 'bag');
    await click('view', 'sizes');
    await click('ink', dark ? 'reverse' : 'color');
    await shot('sizes');
    await click('view', 'close');
    await shot('poster');
  }
}

// Compare in SVG coordinates, independent of the screen and contact sheet scale.
// A static bounding box alone misses a misplaced input path or a moving join.
function appleGeometry() {
  const box = document.querySelector('#screen');
  const buttons = Array.from(document.querySelectorAll('[data-palette]'));
  const poses = [];
  const starts = [];
  const frames = [];
  const first = new Set();
  const errors = [];
  let count = 0;
  function point(path, atEnd) {
    const matrix = box.getScreenCTM().inverse().multiply(path.getScreenCTM());
    const p = path.getPointAtLength(atEnd ? path.getTotalLength() : 0).matrixTransform(matrix);
    return [p.x, p.y];
  }
  for (const [k, button] of buttons.entries()) {
    button.click();
    for (let q = 0; q <= 72 * 4; q++) {
      const f = q / 4;
      globalThis.scene.seek(f * 1000 / 30);
      const trails = Array.from(box.querySelectorAll('[data-trail]'));
      if (f === 12) {
        first.add(box.innerHTML);
        for (const trail of trails) starts.push(point(trail.firstElementChild, true));
      }
      const tick = box.querySelector('[data-tick]');
      if (f >= 17.5 && !tick) errors.push([k, f, 'missing check']);
      if (tick) poses.push([...point(tick, false), ...point(tick, true)]);
      if (Boolean(box.querySelector('[data-leaves]')) !== (f > 37)) {
        errors.push([k, f, 'leaves must appear once after the rim closes']);
      }
      if (f >= 17) {
        if (f >= 18 && trails.length) errors.push([k, f, 'late stroke']);
        if (k === 0) frames[q] = box.innerHTML;
        else if (frames[q] !== box.innerHTML) errors.push([k, f, 'different reveal']);
      }
      count++;
    }
  }
  const last = poses.at(-1);
  const delta = (pose) => Math.max(...pose.map((v, i) => Math.abs(v - last[i])));
  return {
    count,
    variants: first.size,
    joins: starts.length,
    last,
    errors: errors.slice(0, 4),
    joinError: Math.max(...starts.map(delta)),
    movement: Math.max(...poses.map(delta)),
  };
}

async function appleReview(page) {
  await page.goto(pathToFileURL(path.join(out, 'apple-motion.html')).href);
  await page.evaluate(() => document.fonts.ready);
  const play = page.locator('#play');
  const seek = page.locator('#seek');
  const audio = page.locator('#chime');
  const compare = page.locator('#compare');
  const orchard = page.locator('[data-palette=orchard]');
  const fields = await page.evaluate(appleGeometry);
  assert.deepEqual(fields.errors, []);
  assert.equal(fields.variants, 4);
  assert.equal(fields.joins, 12);
  assert(fields.joinError < .001 && fields.movement < .001, JSON.stringify(fields));
  // After drawing, the check must remain centred within the original lockup.
  assert.deepEqual(fields.last.map((v) => Math.round(v * 100)), [11062, 11111, 14617, 9768]);
  for (const width of [...screens, 570, 571]) {
    await page.setViewportSize({ width, height: 980 });
    await orchard.tap();
    assert.equal(await seek.inputValue(), '72');
    assert.equal(await play.textContent(), 'Play');
    if (record && [358, 712].includes(width)) {
      await page.locator('main').screenshot({ path: path.join(proof, 'motion-' + width + '.png') });
    }
    await compare.press('Space');
    assert.equal(await page.locator('[data-cell] svg:visible').count(), 4);
    assert.equal(await page.locator('#screen').isVisible(), false);
    const bad = await page.evaluate(() => {
      const errors = [];
      if (document.documentElement.scrollWidth > innerWidth) errors.push('horizontal overflow');
      for (const button of document.querySelectorAll('button,input')) {
        const { width: w, height: h } = button.getBoundingClientRect();
        if (w < 47.99 || h < 47.99 || button.scrollWidth > button.clientWidth + 1) {
          errors.push([button.textContent, w, h]);
        }
      }
      return errors;
    });
    assert.deepEqual(bad, [], 'controls at ' + width + ' px ' + JSON.stringify(bad));
    await page.evaluate(() => globalThis.scene.seek(400));
    const grid = await page.locator('[data-cell=orchard] svg').innerHTML();
    if (record && [358, 712].includes(width)) {
      await page.locator('main').screenshot({ path: path.join(proof, 'compare-' + width + '.png') });
    }
    await orchard.tap();
    assert.equal(await seek.inputValue(), '12');
    assert.equal(await page.locator('#screen').innerHTML(), grid);
    await seek.press('End');
  }
  await page.locator('#speed').tap();
  await page.locator('#sound').tap();
  await compare.tap();
  assert.equal(await audio.evaluate((a) => a.paused), true);
  await play.tap();
  await page.waitForFunction(() => document.querySelector('#chime').currentTime > .1);
  assert.equal(await audio.evaluate((a) => a.playbackRate), .5);
  await page.locator('#speed').click();
  assert.equal(await audio.evaluate((a) => a.playbackRate), 1);
  await page.waitForFunction(() => document.querySelector('#play').textContent === 'Play');
  assert.equal(await seek.inputValue(), '72');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await orchard.tap();
  assert.equal(await play.textContent(), 'Pause');
  await seek.press('Home');
  assert.equal(await audio.evaluate((a) => a.paused), true);
  console.log(
    fields.count + ' apple positions, 12 joins, max check drift ' +
      (fields.movement * 1080 / 256).toFixed(3) + ' px at 1080.',
  );
}

async function run() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ offline: true, hasTouch: true, reducedMotion: 'reduce' });
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('request', (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 160));
    });
    await page.goto(study);
    await page.evaluate(() => document.fonts.ready);
    await page.locator('[data-mark=bag]').tap();
    assert.equal(await page.locator('[data-mark=bag]').getAttribute('aria-pressed'), 'true');
    await page.locator('[data-mark=tile]').press('Space');
    assert.equal(await page.locator('[data-mark=tile]').getAttribute('aria-pressed'), 'true');
    const total = await layouts(page);
    const frames = await motion(page);
    if (record) await stills(page);
    await appleReview(page);
    assert.deepEqual(errors, []);
    console.log(
      `${total} placements, ${frames} frame positions. Offline, touch, keyboard, playback and reduced-motion posters passed.`,
    );
  } finally {
    await browser.close();
  }
}
run().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
