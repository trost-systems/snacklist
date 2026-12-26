const process = require('node:process');
const { chromium } = require('../../e2e/node_modules/playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const out = path.join(__dirname, 'out');
const run = async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 712, height: 1100 }, reducedMotion: 'reduce' });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(pathToFileURL(path.join(out, 'review.html')).href);
    await p.evaluate(() => document.fonts.ready);
    const press = (id) =>
      p
        .locator('[data-do="' + id + '"]')
        .first()
        .click();
    let n = 0;
    const draw = async (w, lang, st, dir, place, dim = false, big = false) => {
      await p.setViewportSize({ width: w, height: 1200 });
      await p.evaluate(
        ([l, s, i, v, t, lg]) => {
          de = l === 'de';
          id = i;
          view = v;
          story = s;
          dark = t;
          large = lg;
          resetList();
          redraw();
        },
        [lang, st, dir, place, dim, big],
      );
      await p.evaluate(async () => {
        await Promise.all([...document.images].map((img) => img.decode()));
        await document.fonts.ready;
      });
      const key = [dir, place, w, lang, st, dim ? 'dark' : 'light', big ? 'lg' : 'sm'].join('-');
      const bad = await p.evaluate(() => {
        const area = document.querySelector('.skin').getBoundingClientRect();
        return Array.from(
          document.querySelectorAll(
            'main, .skin, .headline, .try, .head strong, .primary, .secondary, .posterfoot,.poster .identity, .tickbox,.posterart, .app-ui, .headline b, .sectionLabel,.voice, .quote,.lab, .line, .identity, .intro p, .status, .copy, .modes, #directions button, #bar button',
          ),
        )
          .filter((e) => {
            const r = e.getBoundingClientRect();
            if (!r.width || !r.height) return false;
            return (
              e.scrollWidth > e.clientWidth + 2 ||
              r.right > innerWidth + 2 ||
              r.left < -2 ||
              (e.closest('.skin') && (r.bottom > area.bottom + 2 || r.top < area.top - 2))
            );
          })
          .map((e) => [e.className, e.innerText.slice(0, 20), e.scrollWidth - e.clientWidth]);
      });
      if (bad.length) errors.push([key, bad]);
      if ((w === 712 && lang === 'en') || (w === 358 && lang === 'de'))
        await p.locator('#stage').screenshot({ path: path.join(out, key + '.png') });
      n++;
    };
    for (const v of ['Website', 'Campaign', 'App', 'Controls'])
      for (const d of ['A', 'B', 'C']) {
        for (const [w, l, s, k, g] of [
          [712, 'en', 'oil', false, false],
          [358, 'de', 'yogurt', true, true],
          [320, 'en', 'yogurt', false, true],
          [566, 'de', 'oil', true, true],
          [920, 'de', 'yogurt', false, false],
          [358, 'en', 'oil', false, false],
        ])
          await draw(w, l, s, d, v, k, g);
      }
    console.log('checked', n, 'states, findings', errors.length, JSON.stringify(errors.slice(0, 36)));
    await draw(712, 'en', 'oil', 'B', 'Website');
    await press('pick');
    await press('try');
    await press('audio');
    await p.locator('#add').click();
    assert.equal(await p.locator('.line').count(), 4);
    await p.locator('.line').first().click();
    assert.equal(await p.locator('.line[aria-pressed=true]').count(), 1);
    await press('undo');
    assert.equal(await p.locator('.line[aria-pressed=true]').count(), 0);
    await press('undo');
    await press('C');
    await press('voice');
    await p.waitForFunction(() => document.querySelectorAll('.line').length === 4);
    await press('pick');
    await press('dark');
    await press('Controls');
    await press('switch');
    assert.equal(await p.locator('[data-do=switch]').getAttribute('aria-checked'), 'false');
    await press('Campaign');
    await press('paid');
    await press('A');
    await press('pick');
    await p.locator('summary').click();
    assert.match(
      await p.locator('#chosen').innerText(),
      /Website — B Pantry.*App — C Signal.*Campaign — A Pop/,
    );
    await p.selectOption('#story', 'yogurt');
    await p.selectOption('#lang', 'DE');
    assert.match(await p.locator('.headline').innerText(), /Löffel/);
    await p.locator('#reset').click();
    assert.match(await p.locator('#count').innerText(), /0 of 4/);
    await draw(358, 'de', 'yogurt', 'C', 'App', true, true);
    const initialY = (await p.locator('#rows').boundingBox()).y;
    await press('voice');
    assert.equal((await p.locator('#rows').boundingBox()).y, initialY);
    await draw(358, 'de', 'yogurt', 'C', 'Website', true, true);
    await press('simulate');
    await p.waitForSelector('.speak-art.finished');
    await press('try');
    assert.equal(await p.locator('.itemname').first().innerText(), 'Erdbeerjoghurt');
    await press('undo');
    assert.equal(await p.locator('.line').count(), 3);
    await p.locator('#field').fill('   ');
    assert.equal(await p.locator('#add').isDisabled(), true);
    await p.locator('#field').fill('Magnesium');
    await p.locator('#field').press('Enter');
    await p.locator('#field').fill('magnesium');
    await p.locator('#field').press('Enter');
    assert.equal(await p.locator('.line').count(), 4);
    assert.match(await p.locator('#message').innerText(), /Steht schon/);
    await p.emulateMedia({ reducedMotion: 'no-preference' });
    await p.locator('.line').first().click();
    await p.waitForFunction(() =>
      getComputedStyle(document.querySelector('.itemname'), '::after').transform.startsWith('matrix(1,'),
    );
    await p.locator('.line').first().click();
    assert.equal(await p.locator('.line[aria-pressed=true]').count(), 0);
    console.log('interaction checks passed');
    if (errors.length) {
      fs.writeFileSync(path.join(out, 'findings.json'), JSON.stringify(errors, null, 2));
      process.exitCode = 1;
    }
  } finally {
    await b.close();
  }
};
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
