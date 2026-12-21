const process = require('node:process');
// Offline touch and keyboard review. No list or account is connected.
const { chromium } = require('../../../e2e/node_modules/playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
async function run() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({
      isMobile: true,
      hasTouch: true,
      viewport: { width: 358, height: 860 },
    });
    page.setDefaultTimeout(3800);
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('request', (req) => {
      if (/^https?:/.test(req.url())) errors.push(req.url());
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../out/quick-add-focus.html')).href);
    await page.evaluate(() => document.fonts.ready);
    const capture = async (name, selector = '.device') => {
      if (process.env.MARKET_PROOF) {
        await page.locator(selector).screenshot({
          path: path.join(process.env.MARKET_PROOF, name + '.png'),
        });
      }
    };
    const entry = page.locator('[name=entry]');
    const frame = page.locator('.device');
    const tap = (selector) => page.tap(selector);
    const state = async (wanted) => {
      await page.waitForFunction(
        (mode) => document.querySelector('.device').dataset.state === mode,
        wanted,
      );
      await page.evaluate(() =>
        Promise.allSettled(document.getAnimations().map((anim) => anim.finished))
      );
    };
    const row = page.locator('.matched');
    const choice = '[data-act="pick:2"]';
    const reset = () => tap('#restart');
    const visible = async () => {
      const data = await page.locator('.options').evaluate((el) => {
        const r = el.getBoundingClientRect();
        return Array.from(el.querySelectorAll('.suggestion')).filter((item) => {
          const b = item.getBoundingClientRect();
          return b.top >= r.top - 1 && b.bottom <= r.bottom + 1;
        }).length;
      });
      return data;
    };
    await state('match');
    const header = page.locator('.picks .pickerTop');
    const close = header.locator('[data-act=closePicks]');
    await capture('00-preview', 'main');
    const anchor = await close.boundingBox();
    assert.match(await row.textContent(), /3× Oat milkUnsweetened/);
    await tap('#shortPhone');
    const results = page.locator('.options');
    assert.equal(await results.evaluate((el) => el.scrollTop), 0);
    const compactAnchor = await close.boundingBox();
    await results.evaluate((el) => el.scrollTop = el.scrollHeight);
    assert(await results.evaluate((el) => el.scrollTop > 0));
    assert.deepEqual(await close.boundingBox(), compactAnchor);
    await close.tap();
    await state('list');
    assert.equal(await page.locator('.line').count(), 6);
    assert.equal(await entry.inputValue(), '');
    await tap('#shortPhone');
    await reset();
    await state('search');
    await capture('01-search');
    const baseline = await entry.boundingBox();
    assert.equal(await visible(), 7);
    await entry.tap();
    await tap(choice);
    await state('adjust');
    assert.equal(await page.locator('.options').count(), 0);
    assert.match(await page.locator('.fresh').textContent(), /2× Oat milkUnsweetened/);
    assert(await entry.evaluate((el) => document.activeElement === el));
    assert.deepEqual(await entry.boundingBox(), baseline);
    await capture('02-adjust');
    await tap('[data-act=more]');
    await entry.fill('oat mil');
    await state('search');
    const persistentChevron = await close.elementHandle();
    assert.equal(await row.count(), 0);
    await entry.press('k');
    await state('match');
    assert.equal(await page.locator('.options .matched').count(), 1);
    assert.equal(await page.locator('.rows[inert]').count(), 1);
    assert.equal(await page.locator('[role=listbox] .matched').count(), 0);
    assert.equal(await page.locator('.onList > strong').textContent(), 'Already on your list');
    assert.match(await row.textContent(), /3× Oat milkUnsweetenedEdit/);
    assert.deepEqual(await close.boundingBox(), anchor);
    assert(await persistentChevron.evaluate((el) => el.isConnected));
    assert.deepEqual(await entry.boundingBox(), baseline);
    await capture('03-match');
    await entry.press('Backspace');
    await state('search');
    assert(await persistentChevron.evaluate((el) => el.isConnected));
    assert.equal(await row.count(), 0);
    assert.equal((await frame.boundingBox()).y, (await page.locator('.picks').boundingBox()).y);
    await entry.fill('  4 OAT MILK  ');
    await state('match');
    await tap('.matched .openRow');
    await tap('[data-act=more]');
    await tap('.editActions .press');
    await state('list');
    assert.match(await page.locator('.line').first().textContent(), /4× Oat milk/);
    assert.equal(await page.locator('.line').count(), 6);
    await capture('04-edited');
    // Exercise an offscreen match and deliberately create a separate entry.
    await entry.fill('Sourdough');
    await state('match');
    assert.match(await row.textContent(), /Sourdough/);
    await tap('.typed');
    await state('adjust');
    assert.equal(await page.locator('.rows .line').count(), 7);
    await tap('[data-act=details]');
    await page.fill('.inlineInput', 'Seeded');
    await page.locator('.inlineInput').press('Enter');
    await tap('[data-act=stores]');
    await tap('[data-act="setStore:1"]');
    assert.match(await page.locator('.line').first().textContent(), /SourdoughSeeded/);
    await tap('.grip');
    await state('list');
    await tap('.store');
    await entry.fill('Sourdough');
    await state('match');
    await page.locator('.matched .buy').first().tap();
    await page.waitForSelector('.notice [data-act=undo]');
    assert.deepEqual(await close.boundingBox(), anchor);
    await entry.fill('Eggs');
    await state('match');
    assert.deepEqual(await close.boundingBox(), anchor);
    assert.match(await row.textContent(), /Eggs/);
    await tap('[data-act=undo]');
    assert.equal(await page.locator('.rows .line').count(), 7);
    await reset();
    await entry.tap();
    await entry.press('ArrowDown');
    await entry.press('ArrowDown');
    await entry.press('Enter');
    await state('adjust');
    assert.match(await page.locator('.fresh').textContent(), /Unsweetened/);
    // Interrupt a collapse with more typing. The original input must survive.
    await entry.fill('banana');
    await entry.fill('bananas');
    await entry.fill('banana');
    await state('search');
    assert.deepEqual(await entry.boundingBox(), baseline);
    await tap('#shortPhone');
    await reset();
    await capture('05-short-search');
    assert.equal(await visible(), 4);
    const cdp = await page.context().newCDPSession(page);
    const target = await page.locator(choice).boundingBox();
    const touch = (type, y) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: y ? [{ x: target.x + 70, y }] : [] });
    await touch('touchStart', target.y + 40);
    for (let i = 1; i <= 9; i++) await touch('touchMove', target.y + 40 - i * 13);
    await touch('touchEnd');
    await page.waitForFunction(() => document.querySelector('.options').scrollTop > 25);
    assert.equal(await entry.inputValue(), '2 oat');
    assert.equal(await page.locator('.line').count(), 5);
    await reset();
    await tap('#lang');
    await tap('#night');
    await page.selectOption('#theme', 'Berry');
    await tap(choice);
    await state('adjust');
    await capture('06-short-added');
    await entry.fill('2 hafermilch');
    await state('match');
    await capture('07-short-match');
    assert.match(await row.textContent(), /HafermilchUngesüßt/);
    await tap('[data-act="pick:1"]');
    await state('adjust');
    assert.equal(await page.locator('.adjusting').count(), 1);
    assert.match(await page.locator('.picks .grip').textContent(), /Hafermilch · Barista/);
    await entry.fill('Hafermilch');
    await state('match');
    assert.equal(await row.count(), 2);
    assert.match(await row.first().textContent(), /Barista/);
    await tap('#lang');
    await state('match');
    assert.equal(await row.count(), 2);
    await capture('10-two-variants');
    await row.last().locator('.openRow').tap();
    assert.equal(await page.locator('[name=details]').inputValue(), 'Unsweetened');
    await tap('[data-act=cancelEdit]');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    let count = 0;
    for (const width of [304, 320, 358, 390, 430, 672, 728]) {
      await page.setViewportSize({ width, height: 860 });
      for (const palette of ['Pickle', 'Berry', 'Lemon', 'Tomato']) {
        for (const german of [false, true]) {
          for (const dim of [false, true]) {
            for (const short of [false, true]) {
              const failure = await page.evaluate(([skin, lang, night, small]) => {
                de = lang;
                dark = night;
                colors.Anna = skin;
                $('main').classList.toggle('short', small);
                $('#shortPhone').setAttribute('aria-pressed', String(small));
                startOver();
                const problems = [];
                const bottom = field().getBoundingClientRect().bottom;
                const device = $('.device').getBoundingClientRect();
                const check = (phase) => {
                  const box = field().getBoundingClientRect();
                  if (Math.abs(box.bottom - bottom) > 0.5 || box.bottom > device.bottom) {
                    problems.push('input shifted');
                  }
                  if ($('.device').dataset.state !== phase) problems.push('state ' + phase);
                  if (
                    document.body.scrollWidth > globalThis.innerWidth ||
                    $('.device').scrollWidth > device.width + 1
                  ) {
                    problems.push('overflow');
                  }
                  if ($('.morePicks')) problems.push('disclosure');
                  if (document.getAnimations().length) problems.push('reduced motion');
                  for (
                    const el of document.querySelectorAll(
                      '.suggestion,.adjust button,.grip,.entry,.matched .buy,.matched .openRow',
                    )
                  ) {
                    const r = el.getBoundingClientRect();
                    if (
                      r.height < 48 || r.width < 48 || r.left < device.left ||
                      r.right > device.right + 1 || el.scrollWidth > el.clientWidth + 1
                    ) problems.push(phase + ' ' + el.className);
                  }
                  if (phase !== 'adjust') {
                    const h = $('.pickerTop').getBoundingClientRect();
                    const button = $('.pickerTop .grip').getBoundingClientRect();
                    if (
                      Math.abs(h.top - device.top) > 1 || button.top < device.top ||
                      button.bottom > h.bottom + 1
                    ) problems.push('hidden header');
                    if (phase === 'match') {
                      const r = $('.picks .onList .matched').getBoundingClientRect();
                      if (r.top < h.bottom || r.bottom > box.top || !$('.rows').inert) {
                        problems.push('covered match');
                      }
                    }
                  } else {
                    const r = $('.fresh').getBoundingClientRect();
                    if (r.top < device.top || r.bottom > $('.picks').getBoundingClientRect().top + .5) {
                      problems.push('covered adjustment');
                    }
                  }
                };
                check('search');
                pickMilk();
                check('adjust');
                type(milkName());
                check('match');
                type(milkName().slice(0, -1));
                check('search');
                type(lang ? 'Bananen' : 'Bananas');
                check('match');
                return problems;
              }, [palette, german, dim, short]);
              assert.deepEqual(failure, [], [width, palette, german, dim, short, failure].join(' '));
              count++;
            }
          }
        }
      }
    }
    await capture('08-wide-match', 'main');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.evaluate(() => {
      de = false;
      dark = false;
      colors.Anna = 'Pickle';
      $('main').classList.remove('short');
      $('#shortPhone').setAttribute('aria-pressed', 'false');
      startOver();
    });
    await capture('09-wide', 'main');
    await tap('#play');
    await page.waitForFunction(
      () => document.querySelector('#play').getAttribute('aria-pressed') === 'false',
      null,
      { timeout: 15000 },
    );
    await state('list');
    assert.match(await page.locator('.rows .line').first().textContent(), /3× Oat milkUnsweetened/);
    await tap('#play');
    await tap('#restart');
    assert.equal(await page.locator('#play').getAttribute('aria-pressed'), 'false');
    assert.equal(await entry.inputValue(), '2 oat');
    // Approximate a keyboard taking space after the add field gained focus.
    await page.setViewportSize({ width: 358, height: 820 });
    await entry.tap();
    await page.setViewportSize({ width: 358, height: 376 });
    await page.waitForSelector('main.compactViewport');
    await tap(choice);
    await state('adjust');
    await entry.fill('oat milk');
    await state('match');
    const matched = await row.boundingBox();
    const input = await entry.boundingBox();
    const bar = await header.boundingBox();
    assert(bar.y >= 0 && matched.y >= bar.y + bar.height && matched.y + matched.height <= input.y);
    assert(input.y + input.height <= 376);
    await capture('11-resized-match');
    assert.deepEqual(errors, []);
    console.log(
      count +
        ' layouts, full-height search, direct touch, keyboard, editing, exact matches, scrolling, reduced motion and demo passed.',
    );
  } finally {
    await browser.close();
  }
}
run().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
