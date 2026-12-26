const process = require('node:process');
const { chromium } = require('../../../e2e/node_modules/playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const assert = require('node:assert/strict');
const out = path.join(__dirname, '..', 'out');
const run = async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 712, height: 1100 }, reducedMotion: 'reduce' });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(pathToFileURL(path.join(out, 'pop.html')).href);
    await p.evaluate(() => document.fonts.ready);
    const press = (sel) => p.locator(sel).first().click({ timeout: 3000 });
    const shot = (name, sel = '#app') =>
      p.locator(sel).screenshot({ path: path.join(out, 'p-' + name + '.png') });
    let n = 0;
    for (const w of [712, 358, 320, 651, 920]) {
      await p.setViewportSize({ width: w, height: 1200 });
      for (const v of ['Market', 'Notepad', 'Repeat'])
        for (const t of ['Tomato', 'Berry', 'Pickle', 'Lemon'])
          for (const d of [false, true])
            for (const lang of [true, false])
              for (const art of ['all', 'items', 'plain']) {
                await p.evaluate(
                  ([view, skin, dim, art, language]) => {
                    layout = view;
                    theme = skin;
                    night = dim;
                    illustrated = art !== 'plain';
                    showCharacter = art === 'all';
                    de = language;
                    reset();
                  },
                  [v, t, d, art, lang],
                );
                const bad = await p.evaluate(() => {
                  const appRect = app.getBoundingClientRect();
                  const tooWide = [
                    ...document.querySelectorAll(
                      'main, .name, input, .amt, .box, .tools button, .usual, .store,.row, h1, .share, #themes button,#layouts button',
                    ),
                  ]
                    .filter((e) => {
                      const r = e.getBoundingClientRect();
                      return (
                        e.scrollWidth > e.clientWidth + 2 ||
                        r.right > innerWidth + 2 ||
                        r.left < -2 ||
                        (e.closest('#app') && (r.left < appRect.left || r.right > appRect.right))
                      );
                    })
                    .map((e) => [
                      e.tagName,
                      e.className,
                      e.innerText.slice(0, 20),
                      e.scrollWidth - e.clientWidth,
                    ]);
                  const buddy = $('header .buddy');
                  if (buddy) {
                    const gap =
                      buddy.getBoundingClientRect().left +
                      buddy.getBoundingClientRect().width * 0.06 -
                      Math.max(
                        $('h1').getBoundingClientRect().right,
                        $('.share b').getBoundingClientRect().right,
                      );
                    if (gap < 4) tooWide.push(['heading gap', Math.round(gap)]);
                  }
                  const bottom = scrollArea.getBoundingClientRect().bottom;
                  for (const el of list.querySelectorAll('.store b,.row .name')) {
                    const r = el.getBoundingClientRect();
                    if (r.top < bottom && r.bottom > bottom + 0.5)
                      tooWide.push(['cut', el.textContent, r.bottom - bottom]);
                  }
                  return tooWide;
                });
                if (bad.length) errors.push([[w, v, t, d, lang, art], bad]);
                if (
                  lang === d &&
                  w === 358 &&
                  art === 'all' &&
                  ((t === 'Tomato' && !d) ||
                    (t === 'Pickle' && d) ||
                    (t === 'Lemon' && !d) ||
                    (t === 'Berry' && d))
                )
                  await shot([v, t, d ? 'de' : 'en'].join('-'));
                if (!lang && w === 358 && art === 'plain' && t === 'Berry' && !d) await shot(v + '-plain');
                if (w === 358 && art === 'items' && !lang && !d && t === 'Tomato') await shot(v + '-items');
                if (lang && w === 712 && art === 'all' && t === 'Pickle' && d)
                  await shot(v + '-full', 'main');
                n++;
              }
    }
    console.log('checked', n, 'states, findings', errors.length, JSON.stringify(errors.slice(0, 6)));
    await p.setViewportSize({ width: 358, height: 1150 });
    await p.evaluate(() => {
      layout = 'Market';
      theme = 'Tomato';
      night = false;
      de = false;
      illustrated = true;
      showCharacter = true;
      reset();
    });
    const names = () => p.locator('.row .name').allTextContents();
    const original = await names();
    assert.equal(original.length, 6);
    await press('#remote');
    await shot('anna');
    assert.deepEqual((await names()).slice(0, 2), ['Olive oil', 'Salt']);
    assert.equal(await p.locator('#remote').isDisabled(), true);
    await press('[data-theme=Berry]');
    await press('[data-pref=night]');
    await press('[data-layout=Notepad]');
    assert.equal((await names()).length, 8);
    await press('#undo');
    assert.deepEqual(await names(), original);
    await press('#reset');
    await press('#add');
    await shot('drawer');
    await press('[data-add=oil]');
    assert.equal((await names())[0], 'Olive oil');
    await press('[data-layout=Repeat]');
    await press('[data-add=salt]');
    assert.equal((await names())[0], 'Salt');
    await shot('added');
    await press('[data-pref=de]');
    assert.equal((await names())[0], 'Salz');
    await press('#reset');
    await press('[data-layout=Market]');
    await press('[data-pref=en]');
    await p.fill('#entry', 'Magnesium');
    await p.locator('#entry').press('Enter');
    assert.equal((await names())[0], 'Magnesium');
    await p.fill('#entry', '  MAGNESIUM ');
    await p.locator('#entry').press('Enter');
    assert.equal((await names()).length, 7);
    await p.fill('#entry', '<b>test</b>');
    assert.equal(await p.locator('[data-typed] span').textContent(), '<b>test</b>');
    assert.equal(await p.locator('[data-typed] b').count(), 0);
    await p.locator('#entry').press('Enter');
    assert.equal((await names())[0], '<b>test</b>');
    assert.equal(await p.locator('.row .name b').count(), 0);
    assert.equal(await p.locator('.row').first().getAttribute('aria-label'), 'Check off <b>test</b> ');
    await press('#reset');
    await press('[data-group="0"]');
    assert.equal((await names()).length, 1);
    await press('[data-group="0"]');
    await press('[data-pref=sound]');
    await p.emulateMedia({ reducedMotion: 'no-preference' });
    await press('.row');
    await p.waitForTimeout(100);
    await shot('strike');
    await p.waitForTimeout(450);
    await shot('closed');
    assert.equal((await names()).length, 5);
    await press('#undo');
    assert.deepEqual(await names(), original);
    await p.waitForTimeout(350);
    assert.equal(await p.evaluate(() => sound), true);
    await p.emulateMedia({ reducedMotion: 'reduce' });
    await p.evaluate(() =>
      document.querySelectorAll('.row').forEach(() => document.querySelector('.row').click()),
    );
    assert.equal((await names()).length, 0);
    await shot('empty');
    await press('#undo');
    assert.equal((await names()).length, 1);
    await press('#reset');
    assert.deepEqual(await names(), original);
    await press('[data-theme=Pickle]');
    await press('[data-pref=night]');
    await press('[data-pref=de]');
    await p.fill('#entry', 'Aprikosen');
    await shot('single');
    await press('#scrim');
    assert.deepEqual((await names()).length, 6);
    await press('#add');
    assert.equal((await names())[0], 'Aprikosen');
    await p.fill('#entry', 'private draft');
    await press('[data-who=Anna]');
    assert.equal(await p.locator('#entry').inputValue(), '');
    assert.equal(await p.evaluate(() => theme), 'Berry');
    assert.equal(await p.evaluate(() => night), false);
    assert.equal((await names())[0], 'Aprikosen');
    await press('[data-theme=Lemon]');
    await p.selectOption('#style', 'items');
    assert.equal(await p.locator('header .buddy').count(), 0);
    assert.equal(await p.locator('.row .print').count(), 7);
    await p.selectOption('#style', 'plain');
    await press('#remote');
    assert.equal(await p.locator('#feedback').innerText(), '2 items added by Ben');
    await press('[data-who=Ben]');
    assert.equal(await p.evaluate(() => theme), 'Pickle');
    assert.equal(await p.evaluate(() => de), true);
    assert.equal(await p.locator('#entry').inputValue(), 'private draft');
    assert.deepEqual((await names()).slice(0, 3), ['Olivenöl', 'Salz', 'Aprikosen']);
    await press('[data-who=Anna]');
    assert.equal(await p.evaluate(() => illustrated), false);
    assert.equal(await p.evaluate(() => theme), 'Lemon');
    await p.fill('#entry', 'A'.repeat(64));
    await press('[data-typed]');
    assert.equal((await names())[0].length, 64);
    await p.locator('.row').first().click();
    await press('#undo');
    assert.equal((await names())[0].length, 64);
    console.log('Interactions checked. Total failures', errors.length);
    if (errors.length) {
      require('node:fs').writeFileSync(path.join(out, 'pop-findings.json'), JSON.stringify(errors, null, 2));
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
