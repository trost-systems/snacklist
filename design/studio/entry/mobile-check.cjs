const process = require('node:process');
// Use a real touch pointer for the tap targets and the list's native pan.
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
      viewport: { width: 358, height: 850 },
    });
    page.setDefaultTimeout(2800);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('request', (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../out/quick-add-mobile.html')).href);
    await page.evaluate(() => document.fonts.ready);
    const shot = async (name) => {
      if (process.env.MARKET_PROOF) {
        await page.locator('main').screenshot({
          path: path.join(process.env.MARKET_PROOF, name + '.png'),
        });
      }
    };
    const screen = page.locator('[data-user=Anna]');
    const field = screen.locator('[name=entry]');
    const rows = screen.locator('.suggestion');
    const more = screen.locator('.morePicks');
    const reset = () => page.locator('#restart').tap();
    const visible = () =>
      screen.locator('.options').evaluate((el) => {
        const rect = el.getBoundingClientRect();
        return Array.from(el.children).filter((row) => {
          const r = row.getBoundingClientRect();
          return r.top >= rect.top - 1 && r.bottom <= rect.bottom + 1;
        }).length;
      });
    let count = 0;
    for (const width of [304, 320, 358, 390, 430]) {
      await page.setViewportSize({ width, height: 860 });
      for (const theme of ['Pickle', 'Lemon', 'Berry', 'Tomato']) {
        for (const german of [false, true]) {
          for (const night of [true, false]) {
            for (const small of [true, false]) {
              await page.evaluate(([skin, lang, dim, compact]) => {
                de = lang;
                dark = dim;
                colors.Anna = colors.Ben = skin;
                if ($('main').classList.contains('short') !== compact) $('#shortPhone').click();
                reset();
              }, [theme, german, night, small]);
              assert.equal(await page.locator('article:visible').count(), 1);
              assert.equal(await rows.count(), 7);
              assert.equal(await visible(), 2);
              const start = await field.boundingBox();
              await more.tap();
              const fail = [theme, width, german, night, small].join('/');
              assert.equal(await visible(), small ? 3 : 5, fail);
              assert(
                await screen.locator('.picks').evaluate((el) =>
                  parseFloat(getComputedStyle(el, '::after').height) > 0
                ),
                fail,
              );
              assert.deepEqual(await field.boundingBox(), start);
              assert.equal(await screen.locator('.literal').count(), 0);
              const trouble = await screen.evaluate((el) => {
                const issues = [];
                const rect = el.querySelector('section').getBoundingClientRect();
                if (document.body.scrollWidth > globalThis.innerWidth) issues.push('overflow');
                for (const item of el.querySelectorAll('.suggestion,.morePicks,.grip,.entry,.clear')) {
                  const box = item.getBoundingClientRect();
                  if (box.height < 48 || box.width < 48 || item.scrollWidth > item.clientWidth + 1) {
                    issues.push(item.className);
                  }
                  if (
                    (item.matches('.entry') && box.bottom > rect.bottom) || box.left < rect.left ||
                    box.right > rect.right
                  ) issues.push('clipped ' + item.className);
                }
                return issues;
              });
              assert.deepEqual(trouble, [], fail + ' ' + trouble);
              count++;
            }
          }
        }
      }
    }
    await page.setViewportSize({ width: 358, height: 880 });
    await page.selectOption('#theme', 'Pickle');
    await page.tap('#lang');
    await reset();
    await shot('first');
    await field.tap();
    await more.tap();
    await shot('more');
    await rows.nth(2).tap();
    assert.match(await screen.locator('.fresh').textContent(), /2× Oat milkUnsweetened/);
    assert(await field.evaluate((e) => document.activeElement === e));
    await shot('added');
    await field.fill('2 oat');
    const labels = await rows.allTextContents();
    assert(labels.some((label) => label.includes('Barista')));
    assert(labels.some((label) => label.includes('Vanilla')));
    assert(!labels.some((label) => label.includes('Unsweetened')));
    assert.equal(await visible(), 2);
    await reset();
    const cdp = await page.context().newCDPSession(page);
    const rect = await rows.nth(1).boundingBox();
    const touch = (type, y) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: y ? [{ x: rect.x + 90, y }] : [] });
    await touch('touchStart', rect.y + 36);
    for (let i = 1; i <= 9; i++) await touch('touchMove', rect.y + 36 - i * 11);
    await touch('touchEnd');
    await page.waitForFunction(() => document.querySelector('.options').scrollTop > 20);
    await page.waitForFunction(() =>
      parseFloat(getComputedStyle(document.querySelector('.picks'), '::after').top) > 51
    );
    assert.equal(await screen.locator('.fresh').count(), 0);
    assert.equal(await field.inputValue(), '2 oat');
    await more.tap();
    assert(await screen.locator('.options').evaluate((el) => el.scrollTop > 0));
    await reset();
    await more.tap();
    await more.tap();
    assert.equal(await visible(), 2);
    await rows.first().tap();
    assert.match(await screen.locator('.fresh').textContent(), /2× oat/);
    await page.tap('[data-example=duplicate]');
    await screen.locator('.matched .openRow').tap();
    await screen.locator('[data-act=more]').tap();
    await screen.locator('.editActions .press').tap();
    assert.match(await screen.locator('.line').first().textContent(), /5× Bananas/);
    await page.tap('[data-example=usual]');
    await page.tap('#shortPhone');
    await page.tap('#night');
    await page.tap('#lang');
    await page.selectOption('#theme', 'Berry');
    await more.tap();
    await shot('short');
    await rows.nth(2).tap();
    assert.match(await screen.locator('.fresh').textContent(), /2× HafermilchUngesüßt/);
    await shot('short-added');
    await page.setViewportSize({ width: 712, height: 870 });
    await page.tap('#shortPhone');
    await page.tap('#night');
    await page.tap('#lang');
    await page.selectOption('#theme', 'Pickle');
    await reset();
    await shot('both');
    assert.deepEqual(errors, []);
    console.log(
      count +
        ' touch layouts passed, including a pan without selection, expansion, choosing a variant, adding the literal and editing.',
    );
  } finally {
    await browser.close();
  }
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
