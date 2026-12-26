const process = require('node:process');
// Verify the paired study as a local file with the same Chromium as the e2e suite.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../../../e2e/node_modules/playwright');

async function run() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    page.setDefaultTimeout(3000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('request', (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../out/quick-add.html')).href);
    await page.evaluate(() => document.fonts.ready);
    const shot = async (name) => {
      if (process.env.MARKET_PROOF) {
        await page.locator('main').screenshot({
          path: path.join(process.env.MARKET_PROOF, name + '.png'),
        });
      }
    };
    const sel = (who, q) => page.locator('[data-user="' + who + '"] ' + q);
    const open = (key) => page.locator('[data-example="' + key + '"]').click();
    const click = (u, key) => sel(u, '[data-act="' + key + '"]').click();
    const type = (u) => sel(u, 'input[name=entry]');

    const size = (width) => page.setViewportSize({ width, height: 970 });
    let count = 0;
    for (const width of [304, 320, 358, 645, 646, 712, 920]) {
      await size(width);
      for (const theme of ['Pickle', 'Berry', 'Lemon', 'Tomato']) {
        for (const isGerman of [true, false]) {
          for (const isDark of [false, true]) {
            for (const scenario of ['usual', 'duplicate', 'long', 'empty']) {
              const findings = await page.evaluate(([skin, german, night, key]) => {
                colors.Anna = colors.Ben = skin;
                dark = night;
                de = german;
                example = key;
                reset();
                const problems = [];
                if (document.body.scrollWidth > innerWidth) problems.push('page overflow');
                for (const u of users) {
                  if (innerWidth <= 645) document.querySelector('[data-view="' + u + '"]').click();
                  const pane = hostFor(u);
                  const frame = pane.querySelector('section').getBoundingClientRect();
                  for (
                    const el of pane.querySelectorAll(
                      '.suggestion,.entry,.clear,.buy,.openRow,.grip,.store',
                    )
                  ) {
                    const box = el.getBoundingClientRect();
                    if (!box.width) continue;
                    if (box.width < 48 || box.height < 48) problems.push('target ' + el.className);
                    if (
                      box.left < frame.left - 1 || box.right > frame.right + 1 ||
                      el.scrollWidth > el.clientWidth + 1
                    ) {
                      problems.push('overflow ' + el.className);
                    }
                  }
                  const choice = pane.querySelector('.suggestion');
                  if (getComputedStyle(pane.querySelector('.entry')).boxShadow !== 'none') {
                    problems.push('entry raised');
                  }
                  if (key === 'usual') {
                    const milk = pane.querySelectorAll('.suggestion')[1];
                    if (
                      !milk.textContent.includes(german ? 'Hafermilch' : 'Oat milk') ||
                      milk.offsetTop + milk.offsetHeight > milk.parentElement.clientHeight + 1
                    ) problems.push('second choice clipped');
                  }
                  if (key === 'duplicate' && !pane.querySelector('.matched')) problems.push('no match');
                  if (key !== 'empty' && choice.getAttribute('aria-selected') !== 'true') {
                    problems.push('first');
                  }
                }
                return problems;
              }, [theme, isGerman, isDark, scenario]);
              count++;
              assert.deepEqual(findings, [], [width, theme, isGerman, isDark, scenario, ...findings].join(' '));
            }
          }
        }
      }
    }
    await size(712);
    await page.selectOption('#theme', 'Pickle');
    await page.click('#night');
    await open('usual');
    await shot('01-choice');
    await click('Anna', 'pick:1');
    assert(await type('Anna').evaluate((el) => el === document.activeElement));
    assert.match(await sel('Anna', '.fresh').textContent(), /2× Oat milkBarista/);
    assert.equal(await type('Ben').inputValue(), '2 oat');
    await type('Ben').press('Enter');
    assert.match(await sel('Ben', '.fresh').textContent(), /2× oat/);
    await shot('02-commits');
    await click('Anna', 'more');
    await click('Anna', 'details');
    await sel('Anna', '.inlineInput').fill('Unsweetened');
    await sel('Anna', '.inlineInput').press('Enter');
    assert.match(await sel('Anna', '.fresh').textContent(), /3× Oat milkUnsweetened/);
    await click('Anna', 'stores');
    await click('Anna', 'setStore:1');
    await type('Anna').fill('salt');
    assert.equal(await sel('Anna', '.adjust').count(), 0);
    await type('Anna').press('ArrowDown');
    await type('Anna').press('Enter');
    assert.equal(await sel('Anna', '.fresh').count(), 2);
    await type('Anna').press('Enter');
    assert.equal(await sel('Anna', '.fresh').count(), 0);
    await open('duplicate');
    await sel('Ben', '.matched .openRow').click();
    await click('Ben', 'more');
    await click('Ben', 'more');
    await shot('03-edit');
    await sel('Ben', '.editActions .press').click();
    assert.match(await sel('Ben', '.line').first().textContent(), /6× Bananas/);
    await sel('Anna', '.matched .buy').click();
    await shot('04-undo');
    await click('Anna', 'undo');
    assert.match(await sel('Anna', '.line').first().textContent(), /4× Bananas/);
    await open('duplicate');
    await type('Ben').press('Enter');
    assert.equal(await sel('Ben', '.line').filter({ hasText: 'Bananas' }).count(), 2);
    await open('long');
    await page.click('#lang');
    await page.selectOption('#theme', 'Lemon');
    await shot('05-long');
    await size(358);
    await page.click('[data-view=Ben]');
    await type('Ben').press('Enter');
    assert.match(await sel('Ben', '.fresh').textContent(), /Vollkorn-Dinkelsauerteigbrot/);
    await shot('06-compact');
    await page.selectOption('#theme', 'Berry');
    await page.click('#night');
    await open('usual');
    await shot('07-berry');
    await click('Ben', 'clear');
    assert.equal(await type('Ben').inputValue(), '');
    await type('Ben').press('Escape');
    assert.equal(await sel('Ben', '.picks').isVisible(), false);
    await page.click('[data-view=Anna]');
    assert.equal(await type('Anna').inputValue(), '2 hafer');
    await shot('08-berry');
    await page.click('#lang');
    await type('Anna').fill('2 oat');
    await type('Anna').press('ArrowDown');
    await type('Anna').press('Enter');
    assert.match(await sel('Anna', '.fresh').textContent(), /2× Oat milk/);
    await page.click('#restart');
    await type('Anna').fill('blue <test> & "quotes"');
    assert.equal(await sel('Anna', '.suggestion test').count(), 0);
    await type('Anna').press('Enter');
    assert.match(await sel('Anna', '.fresh').textContent(), /blue <test> & "quotes"/);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await open('duplicate');
    await sel('Anna', '.matched .buy').click();
    await click('Anna', 'undo');
    assert.match(await sel('Anna', '.line').first().textContent(), /4× Bananas/);
    assert.deepEqual(errors, []);
    console.log(count + ' paired layouts and all interaction checks passed');
  } finally {
    await browser.close();
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
