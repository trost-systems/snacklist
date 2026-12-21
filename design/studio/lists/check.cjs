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
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 160));
    });
    p.on('request', (req) => {
      if (/^https?:/.test(req.url())) errors.push('Network request');
    });
    await p.goto(pathToFileURL(path.join(out, 'lists.html')).href);
    await p.evaluate(() => document.fonts.ready);
    p.setDefaultTimeout(2500);
    const sel = (u, s) => p.locator('[data-user="' + u + '"] ' + s);
    const act = (u, a) =>
      sel(u, '[data-act="' + a + '"]')
        .first()
        .click();
    const click = (s) => p.locator(s).first().click();
    const shot = (n) => p.locator('main').screenshot({ path: path.join(out, 'l-' + n + '.png') });
    const tab = (t) => click('[data-tab=' + t + ']');
    let num = 0;
    for (const width of [712, 358, 320, 650, 920]) {
      await p.setViewportSize({ width, height: 1700 });
      for (const skin of ['Lemon', 'Berry'])
        for (const dim of [true, false])
          for (const lang of [true, false])
            for (const state of ['quick', 'edit', 'photo', 'lists', 'invite', 'recovery']) {
              await p.evaluate(
                async ([skin, dim, lang, state]) => {
                  reset();
                  colors.Anna = skin;
                  dark = dim;
                  de = lang;
                  scenario(state === 'invite' ? 'lists' : state);
                  if (state === 'recovery') {
                    const v = views.Anna;
                    check(
                      'Anna',
                      v,
                      v.list.items.find((r) => r.key === 'banana'),
                    );
                    if (!hostFor('Anna').querySelector('[data-act=undo]'))
                      throw Error('Missing Undo in recovery layout');
                  }
                  if (state === 'invite') {
                    views.Anna.page = 'share';
                    views.Anna.list = lists[1];
                    draw();
                  }
                  await Promise.all([...document.images].map((img) => img.decode()));
                },
                [skin, dim, lang, state],
              );
              if (state === 'recovery') {
                const complete = await sel('Anna', '.putBack').evaluate(
                  (el) =>
                    el.getBoundingClientRect().bottom <=
                    el.closest('.rows').getBoundingClientRect().bottom + 1,
                );
                if (!complete) errors.push([width, skin, dim, lang, 'Clipped restore row']);
              }
              const bad = await p.evaluate(() =>
                [
                  ...document.querySelectorAll(
                    'main, .device, .line.matched, .line.fresh, .openRow, .name, .entry, .title, .manage, .picks, .suggestion, .device button, .device input, .claim, .adjust .storeSelect span, .invite, .member, .picture, .headline, .choice, .press, .store, h1, .prefs, form',
                  ),
                ]
                  .filter((el) => {
                    const r = el.getBoundingClientRect();
                    if (!r.width && !r.height) return false;
                    if (
                      el.matches('button,input:not([type=checkbox]),.claim') &&
                      (r.width < 47.9 || r.height < 47.9)
                    )
                      return true;
                    if (el.matches('.line.matched,.line.fresh')) {
                      const bounds = el.closest('.rows').getBoundingClientRect();
                      if (r.top < bounds.top - 1 || r.bottom > bounds.bottom + 1) return true;
                    }
                    return r.left < -2 || r.right > innerWidth + 2 || el.scrollWidth > el.clientWidth + 2;
                  })
                  .map((el) => [el.className, el.innerText.slice(0, 20), el.clientWidth, el.clientHeight]),
              );
              if (bad.length) errors.push([width, skin, dim, lang, state, bad]);
              if (
                (width === 712 && skin === 'Berry' && !dim && !lang) ||
                (width === 358 && skin === 'Lemon' && dim && lang)
              )
                await shot(state + '-' + width);
              num++;
            }
    }
    console.log('Checked', num, 'layouts', errors.length, 'findings', JSON.stringify(errors.slice(0, 5)));
    await p.setViewportSize({ width: 712, height: 1100 });
    await click('#restart');
    await tab('quick');
    const input = sel('Anna', '[name=entry]');
    const picks = sel('Anna', '.suggestion');
    const manageTrip = async () => {
      await tab('lists');
      await sel('Anna', '.choiceRow').filter({ hasText: 'Cabin trip' }).locator('.manage').click();
    };
    assert.equal(
      await p.locator('.device header .share,.composer .press,.device [data-act=share]').count(),
      0,
    );
    await input.click();
    assert.equal(await picks.count(), 3);
    const initialField = await input.elementHandle();
    await input.fill('2 oat');
    await shot('search');
    assert.deepEqual(await picks.locator('.pickTitle').allTextContents(), [
      '2× oat',
      '2× Oat milk',
      '2× Oat flakes',
    ]);
    await picks.nth(1).click();
    assert.match(await sel('Ben', '.rows').innerText(), /Oat milk/);
    assert.equal(await input.inputValue(), '');
    assert.equal(await input.evaluate((el) => el === document.activeElement), true);
    assert.equal(await initialField.evaluate((el) => el === document.activeElement), true);
    assert.equal(await sel('Anna', '.suggestion[aria-selected="true"]').count(), 0);
    await shot('picked');
    assert.equal(await sel('Anna', '[name=qty]').inputValue(), '2');
    await act('Anna', 'more');
    await act('Anna', 'stores');
    await act('Anna', 'setStore:1');
    await act('Anna', 'details');
    await sel('Anna', '[name=details]').fill('No sugar');
    await sel('Anna', '[name=details]').press('Enter');
    assert.equal(await initialField.evaluate((el) => el === document.activeElement), true);
    assert.match(await sel('Ben', '.rows').innerText(), /3× Oat milk/);
    assert.match(await sel('Ben', '.rows').innerText(), /No sugar/);
    await input.fill('Oat milk');
    assert.equal(await sel('Anna', '.matched').count(), 1);
    assert.equal(await sel('Anna', '.adjust').count(), 0);
    await shot('match');
    await input.press('Enter');
    assert.equal(await sel('Anna', '.name').filter({ hasText: 'Oat milk' }).count(), 2);
    assert.equal(await sel('Anna', '.fresh').count(), 2);
    await input.fill('Test');
    await act('Anna', 'clear');
    assert.equal(await input.inputValue(), '');
    await input.fill('Salted caramel');
    await input.press('Enter');
    assert.match(await sel('Anna', '.rows').innerText(), /Salted caramel/);
    await input.fill('Ol');
    await input.press('ArrowDown');
    await input.press('Enter');
    assert.match(await sel('Anna', '.rows').innerText(), /Olive oil/);
    await input.fill('Any item');
    await input.press('Escape');
    assert.equal(await input.getAttribute('aria-expanded'), 'false');
    assert.equal(await input.inputValue(), '');
    assert.equal(await sel('Anna', '.fresh').count(), 0);
    await input.click();
    const spot = await sel('Anna', '.buy').first().boundingBox();
    await p.mouse.click(spot.x + 14, spot.y + 20);
    assert.equal(await input.getAttribute('aria-expanded'), 'false');
    assert.equal(await sel('Anna', '.thumb').count(), 1);
    await click('#restart');
    await tab('edit');
    await shot('edit-match');
    assert.equal(await p.locator('[data-edit]').count(), 0);
    const itemCheckbox = (u, label) =>
      sel(u, '.line').filter({ hasText: label }).first().getByRole('checkbox');
    const order = (u) => sel(u, '.rows .name').allTextContents();
    assert.equal(await sel('Anna', '.matched').count(), 1);
    await sel('Ben', '[name=brand]').fill('Demo');
    await act('Ben', 'stores');
    await act('Ben', 'setStore:1');
    await act('Ben', 'more');
    await act('Ben', 'cancelEdit');
    assert.doesNotMatch(await sel('Anna', '.rows').innerText(), /Demo/);
    const bananas = (u) => sel(u, '.openRow').filter({ hasText: 'Bananas' }).first();
    const spot2 = await bananas('Anna').boundingBox();
    await p.mouse.move(spot2.x + 16, spot2.y + 20);
    await p.mouse.down();
    await p.waitForTimeout(410);
    assert.equal(await sel('Anna', '.itemEdit').count(), 0);
    await p.mouse.move(spot2.x + 86, spot2.y + 20, { steps: 5 });
    await p.mouse.up();
    assert.equal(await sel('Anna', '.itemEdit').count(), 0);
    assert.equal(await sel('Anna', '.matched').count(), 1);
    await bananas('Anna').click();
    assert.equal(await sel('Anna', '[name=name]').inputValue(), 'Bananas');
    assert.equal(await sel('Anna', '.notice').count(), 0);
    assert.equal(await bananas('Ben').count(), 1);
    await act('Anna', 'more');
    await sel('Anna', '[name=brand]').fill('Fair');
    await sel('Anna', '[name=details]').fill('Ripe');
    await sel('Anna', '.claim').click();
    await sel('Anna', '.itemEdit .press').click();
    assert.match(await sel('Ben', '.rows').innerText(), /5× Bananas/);
    assert.match(await sel('Ben', '.rows').innerText(), /Fair · Ripe · Anna/);
    await bananas('Ben').click({ button: 'right' });
    await sel('Ben', '[name=name]').fill('');
    assert(await sel('Ben', '.itemEdit .press').isDisabled());
    await sel('Ben', '[name=name]').press('Escape');
    await bananas('Ben').click();
    await sel('Ben', '[name=qty]').fill('500 g');
    await act('Ben', 'more');
    await sel('Ben', '[name=details]').press('Enter');
    assert.match(await sel('Anna', '.rows').innerText(), /600 g Bananas/);
    await input.fill('Bananas');
    await itemCheckbox('Anna', 'Bananas').click();
    assert.equal(await input.inputValue(), '');
    assert.equal(await input.getAttribute('aria-expanded'), 'true');
    assert.equal(await bananas('Anna').count(), 0);
    assert.equal(await sel('Anna', '[data-act=undo]').count(), 1);
    assert.equal(await sel('Ben', '[data-act=undo]').count(), 0);
    await act('Anna', 'undo');
    assert.equal(await input.getAttribute('aria-expanded'), 'true');
    assert.equal(await bananas('Anna').count(), 1);
    await input.fill('Bananas');
    await itemCheckbox('Anna', 'Bananas').click();
    await input.fill('Bananas');
    assert.match(await picks.first().innerText(), /Put back/);
    await input.press('Enter');
    assert.match(await sel('Anna', '.rows').innerText(), /600 g Bananas/);
    await input.press('Enter');
    assert.equal(await input.getAttribute('aria-expanded'), 'false');
    await click('#restart');
    await tab('quick');
    const original = await order('Anna');
    await sel('Anna', '.openRow').first().click();
    assert.equal(await sel('Anna', '[name=name]').inputValue(), 'Shampoo');
    await act('Anna', 'cancelEdit');
    assert.deepEqual(await order('Anna'), original);
    await sel('Anna', '.openRow').nth(1).press('F2');
    await act('Anna', 'editPhoto');
    await act('Anna', 'sample');
    await act('Anna', 'savePhoto');
    assert.equal(await sel('Ben', '.thumb').count(), 1);
    await sel('Anna', '.itemEdit .press').click();
    assert.equal(await sel('Ben', '.thumb').count(), 2);
    await click('#restart');
    await tab('quick');
    const checkBox = await itemCheckbox('Anna', 'Toothpaste').boundingBox();
    await p.mouse.move(checkBox.x + 12, checkBox.y + 15);
    await p.mouse.down();
    await p.mouse.move(checkBox.x + 12, checkBox.y + 36, { steps: 5 });
    await p.mouse.up();
    assert.deepEqual(await order('Anna'), original);
    await itemCheckbox('Anna', 'Toothpaste').click();
    await itemCheckbox('Anna', 'Bananas').click();
    assert.equal(await sel('Anna', '.notice').count(), 1);
    assert.match(await sel('Anna', '.notice').innerText(), /Bananas/);
    await act('Anna', 'undo');
    assert.equal(await bananas('Anna').count(), 1);
    assert.equal(await sel('Anna', '.putBack').count(), 1);
    await sel('Anna', '.putBack').click();
    assert.deepEqual(await order('Anna'), original);
    assert.deepEqual(await order('Ben'), original);
    await itemCheckbox('Anna', 'Shampoo').press('Space');
    assert.equal(
      await itemCheckbox('Anna', 'Toothpaste').evaluate((el) => el === document.activeElement),
      true,
    );
    assert.equal(await sel('Anna', '.thumb').count(), 0);
    await sel('Anna', '[data-act=undo]').waitFor({ state: 'detached', timeout: 5500 });
    assert.equal(await sel('Anna', '.putBack').count(), 1);
    await sel('Anna', '.putBack').click();
    assert.deepEqual(await order('Anna'), original);
    assert.equal(await sel('Anna', '.thumb').count(), 1);
    assert.equal(await sel('Anna', '.putBack').count(), 0);
    await itemCheckbox('Anna', 'Bananas').click();
    await act('Ben', 'closePicks');
    await sel('Ben', '.putBack').click();
    assert.equal(await sel('Anna', '[data-act=undo]').count(), 0);
    assert.deepEqual(await order('Anna'), original);
    await act('Anna', 'picker');
    await shot('picker');
    assert.equal(await sel('Anna', '.manage').nth(1).innerText(), 'Invite');
    await click('#lang');
    assert.equal(await sel('Anna', '.manage').nth(1).innerText(), 'Einladen');
    await click('#lang');
    await sel('Anna', '.choiceRow').filter({ hasText: 'Cabin trip' }).locator('.manage').click();
    await shot('manage');
    await act('Anna', 'picker');
    await sel('Anna', '.choice').first().click();
    assert.equal(await input.count(), 1);
    await tab('photo');
    await act('Ben', 'zoom');
    await shot('zoom');
    await act('Ben', 'zoom');
    await sel('Anna', '.reference').first().click();
    assert.equal(await p.locator('.picture').count(), 2);
    await act('Anna', 'list');
    await sel('Ben', '.bottom .press').click();
    assert.equal(await p.locator('.thumb').count(), 0);
    await act('Ben', 'undo');
    assert.equal(await p.locator('.thumb').count(), 2);
    await act('Anna', 'camera');
    await shot('camera');
    const [chooser] = await Promise.all([p.waitForEvent('filechooser'), act('Anna', 'file')]);
    await chooser.setFiles(path.join(__dirname, 'shampoo.webp'));
    await sel('Anna', '.preview img').waitFor();
    await act('Anna', 'savePhoto');
    assert.equal(await p.locator('.thumb').count(), 4);
    await sel('Ben', '.reference:has(img[src^="blob:"])').click();
    assert.equal(await sel('Ben', 'h1').innerText(), 'Photo item');
    await act('Ben', 'list');
    await sel('Anna', '.reference:has(img[src^="blob:"])').click();
    await act('Anna', 'removePhoto');
    assert.equal(await p.locator('.thumb').count(), 2);
    await sel('Anna', 'input').fill('Pesto');
    await sel('Anna', 'input').press('Enter');
    assert.match(await sel('Ben', '.rows').innerText(), /Pesto/);
    await tab('lists');
    await act('Ben', 'create');
    await sel('Ben', 'input').fill('A private list');
    await sel('Ben', 'input').press('Enter');
    await act('Ben', 'picker');
    assert.doesNotMatch(await sel('Anna', '.listmenu').innerText(), /A private list/);
    await manageTrip();
    await act('Anna', 'invite');
    await shot('pending');
    assert.doesNotMatch(await sel('Sam', '.inside').innerText(), /Olive oil|Shampoo|Groceries|Gift ideas/);
    await sel('Sam', '.invite .press').click();
    await shot('joined');
    assert.match(await sel('Sam', '.rows').innerText(), /Olive oil/);
    await act('Sam', 'camera');
    await act('Sam', 'sample');
    await act('Sam', 'savePhoto');
    await sel('Sam', '.reference:has(img)').click();
    await act('Anna', 'revoke');
    await shot('revoke');
    assert.equal(await sel('Sam', 'img').count(), 0);
    assert.doesNotMatch(
      await sel('Sam', '.listmenu').innerText(),
      /Cabin|Olive oil|Shampoo|Groceries|Gift ideas/,
    );
    await act('Anna', 'invite');
    await act('Anna', 'cancelInvite');
    assert.equal(await sel('Sam', '.invite').count(), 0);
    await click('#restart');
    await tab('photo');
    await click('#audio');
    await p.emulateMedia({ reducedMotion: 'no-preference' });
    await sel('Ben', '.bottom .press').click();
    await p.waitForTimeout(100);
    await shot('strike');
    await p.locator('.struck').waitFor({ state: 'detached' });
    assert.equal(await p.locator('.thumb').count(), 0);
    await act('Ben', 'undo');
    assert.equal(await p.locator('.thumb').count(), 2);
    await p.emulateMedia({ reducedMotion: 'reduce' });
    await p.setViewportSize({ width: 358, height: 844 });
    await manageTrip();
    await act('Anna', 'invite');
    await p.waitForFunction(
      () =>
        document.querySelector('[data-user=Sam] .invite .press').getBoundingClientRect().bottom <=
        innerHeight,
    );
    await sel('Sam', '.invite .press').click();
    await p.waitForFunction(
      () => document.querySelector('[data-user=Anna] .member .link').getBoundingClientRect().top >= 0,
    );
    await act('Anna', 'revoke');
    await click('#restart');
    await tab('edit');
    await click('[data-view=Ben]');
    assert.equal(await sel('Ben', '.itemEdit').isVisible(), true);
    await click('[data-view=Anna]');
    assert.equal(await sel('Anna', '.matched').isVisible(), true);
    await bananas('Anna').click();
    assert.equal(await sel('Anna', '.itemEdit').isVisible(), true);
    await act('Anna', 'cancelEdit');
    const touch = await b.newPage({
      viewport: { width: 358, height: 850 },
      hasTouch: true,
      isMobile: true,
      reducedMotion: 'reduce',
    });
    touch.on('pageerror', (e) => errors.push(e.message));
    touch.setDefaultTimeout(2300);
    await touch.goto(p.url());
    await touch.locator('[data-tab=quick]').tap();
    const touchField = touch.locator('[data-user=Anna] input[name=entry]');
    await touchField.tap();
    await touchField.fill('2 oat');
    await touch.locator('[data-user=Anna] .suggestion').nth(1).tap();
    assert.equal(await touch.locator('[data-user=Anna] [name=qty]').inputValue(), '2');
    await touch.locator('[data-user=Anna] .grip').tap();
    const touchMilk = touch.locator('[data-user=Anna] .openRow').filter({ hasText: 'Oat milk' });
    await touchMilk.dispatchEvent('contextmenu', { pointerType: 'touch', button: 2 });
    assert.equal(await touch.locator('[data-user=Anna] .itemEdit').count(), 0);
    await touchMilk.tap();
    assert.equal(await touch.locator('[data-user=Anna] [name=name]').inputValue(), 'Oat milk');
    await touch.locator('[data-user=Anna] [data-act=cancelEdit]').tap();
    const box = touch.locator('[data-user=Anna] .line').filter({ hasText: 'Oat milk' }).getByRole('checkbox');
    await box.tap();
    await touch.locator('[data-user=Anna] [data-act=undo]').tap();
    assert.equal(await touch.locator('[data-user=Anna] .openRow').filter({ hasText: 'Oat milk' }).count(), 1);
    await touch.close();
    console.log(
      'Interaction and local-only checks complete.',
      errors.length,
      'findings',
      JSON.stringify(errors.slice(-2)),
    );
    assert.equal(errors.length, 0);
  } finally {
    await b.close();
  }
};
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
