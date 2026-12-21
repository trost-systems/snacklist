// Check the local review, including the mobile A/B switch and all embedded images.
const assert = require('node:assert/strict');
const { join, resolve } = require('node:path');
const process = require('node:process');
const { pathToFileURL } = require('node:url');
const { chromium, firefox, webkit } = require('../../../e2e/node_modules/playwright');
const source = pathToFileURL(resolve(__dirname, '../out/selection.html')).href;
const widths = [712, 288, 320, 323, 358, 390, 619, 620, 1024];

async function check(engine) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({
      offline: true,
      hasTouch: true,
      reducedMotion: 'reduce',
      deviceScaleFactor: 2,
    });
    const errors = [];
    page.setDefaultTimeout(5000);
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('request', (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });
    await page.goto(source);
    const snap = async (name) => {
      if (process.env.MARKET_PROOF) {
        await page.screenshot({
          path: join(process.env.MARKET_PROOF, `review-${engine.name()}-${name}.png`),
          fullPage: true,
        });
      }
    };
    const tap = (q) => page.locator(q).tap();
    const images = await page.evaluate(async () => {
      const sources = Object.values(selection.shots);
      await Promise.all(sources.map((src) => {
        const image = new Image();
        image.src = src;
        return image.decode().then(() => {
          if (image.naturalWidth < 640) throw new Error('Expected the 2× Flutter capture');
        });
      }));
      return new Set(sources).size;
    });
    assert.equal(images, 38);
    for (const width of widths) {
      await page.setViewportSize({ width, height: 760 });
      await page.emulateMedia({ colorScheme: width === 358 ? 'dark' : 'light' });
      const compact = width < 620;
      const visible = page.locator('#compare figure:visible');
      assert.equal(await visible.count(), compact ? 1 : 2);
      if (compact) {
        assert.equal(await visible.getAttribute('id'), 'colour');
        await tap('[data-fill=ink]');
        assert.equal(await visible.getAttribute('id'), 'ink');
        await tap('[data-fill=colour]');
      }
      if (width === 288 || width === 358) {
        await tap('#flavours button:last-child');
        await tap('#mode');
        await tap('#lang');
      }
      await page.evaluate(() => Promise.all(Array.from(document.images, (img) => img.decode())));
      const height = await page.locator('main').evaluate((el) => el.offsetHeight);
      assert.ok(height <= 760, `${height}px tall at ${width}px`);
      if ([288, 358, 712].includes(width)) await snap(width);
      await page.locator('summary').press('Enter');
      assert.ok(await page.locator('#sample').isVisible());
      const problems = await page.evaluate(() => {
        const visible = [...document.querySelectorAll('button,summary')].filter((el) => el.offsetWidth);
        const invalid = visible.filter((el) =>
          el.offsetWidth < 48 || el.offsetHeight < 48 || el.scrollWidth > el.clientWidth + 1
        );
        if (document.documentElement.scrollWidth > innerWidth) invalid.push(document.body);
        return invalid.map((el) => el.textContent.slice(0, 40));
      });
      assert.deepEqual(problems, [], `${engine.name()} ${width}px`);
      if (width === 712) {
        await snap('states');
        for (const button of await page.locator('#states button').all()) {
          await button.press('Enter');
          assert.equal(await button.getAttribute('aria-pressed'), 'true');
          assert.equal(await page.locator('#state-name').textContent(), await button.textContent());
          assert.ok(
            await button.evaluate((el) =>
              document.querySelector('#sample').src === selection.shots[el.dataset.state]
            ),
          );
        }
      }
      await page.locator('summary').press('Enter');
      if (width === 288 || width === 358) {
        await tap('#flavours button:first-child');
        await tap('#mode');
        await tap('#lang');
      }
    }
    for (const button of await page.locator('#flavours button').all()) {
      await button.press('Enter');
      assert.equal(await button.getAttribute('aria-pressed'), 'true');
      for (const mode of ['light', 'dark']) {
        for (const lang of ['en', 'de']) {
          const id = (await button.textContent()).toLowerCase();
          assert.ok(
            await page.evaluate(
              ({ id, mode, lang }) =>
                ['ink', 'colour'].every((fill) =>
                  document.querySelector(`#${fill} img`).src ===
                    selection.shots[[id, mode, fill, lang].join('-')]
                ),
              { id, mode, lang },
            ),
          );
          await tap('#lang');
        }
        await tap('#mode');
      }
    }
    assert.deepEqual(errors, []);
    console.log(
      `${engine.name()} · ${widths.length} widths, ${images} captures, offline, keyboard and touch passed.`,
    );
  } finally {
    await browser.close();
  }
}

async function run() {
  for (const engine of process.argv.includes('--all') ? [chromium, firefox, webkit] : [chromium]) {
    await check(engine);
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
