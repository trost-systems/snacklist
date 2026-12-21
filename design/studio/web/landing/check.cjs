const assert = require('node:assert/strict');
const process = require('node:process');
const { measure, offline, source, visibleFocus, widths } = require('../checks.cjs');
const sizes = [...widths,340,341,480,520,600,700,701,820,980,981,1280,1920];

async function layout(page, label) {
  await measure(page,label);
  const problems = await page.evaluate(() => {
    const errors = [];
    if (document.querySelector('.control p, [data-text="demo"], [data-text="pageNote"]')) {
      errors.push('The example ends with Restart alone');
    }
    const el = key => document.querySelector(key);
    const rect = key => el(key).getBoundingClientRect();
    const art = rect('.scene svg');
    const drop = rect('[data-part="drop"]');
    const story = rect('.pitch');
    const text = rect('h1');
    const cap = rect('nav picture img');
    const menu = rect('nav .learn');
    const lang = rect('#lang');
    const max = menu.width ? menu.left : lang.left;
    if (max - cap.right < 6) errors.push('mark runs into links');
    if (cap.width < 116) errors.push('Sprig below compact minimum');
    if (art.width < 180 || drop.width < 18) errors.push('drop missing');
    if (drop.bottom > story.bottom || drop.right > innerWidth || drop.top < story.top) errors.push('cropped drop');
    if (rect('h1 span').top < story.top + 10) errors.push('scallops across headline');
    if (text.bottom > rect('.ask').top + 2) errors.push('headline overlaps lead');
    if (art.width && text.right > art.left && text.top < art.bottom && text.bottom > art.top) {
      // The part on the right and the steam below it are the limits on a phone.
      const range = document.createRange();
      for (const node of document.querySelectorAll('h1 span')) {
        range.selectNodeContents(node);
        for (const r of range.getClientRects()) {
          if (r.right > art.left + art.width * .61 && r.bottom > art.top &&
              r.top < drop.bottom) errors.push('text touches bottle');
          if (r.bottom > art.top + art.height * .547 && r.right > art.left + art.width * .19) {
            errors.push('text touches steam');
          }
        }
      }
    }
    for (const element of document.querySelectorAll('summary')) {
      const r = element.getBoundingClientRect();
      if (r.height < 48 || r.width < 48 || r.right > innerWidth + 1) errors.push('question target');
    }
    for (const selector of ['.pair', '.ask', '.pitch', 'nav','#options','#home','#shop']) {
      const node = el(selector);
      if (node.scrollWidth > node.clientWidth + 2 && selector !== '.pitch') errors.push(selector + ' clipped');
    }
    return [...new Set(errors)];
  });
  assert.deepEqual(problems,[],label+' · '+page.viewportSize().width+' · '+problems.join(', '));
}

async function staticPage(page) {
  const quiet = await page.context().browser().newPage({
    viewport:{width:358,height:780}, javaScriptEnabled:false, offline:true,
  });
  try {
    for (const lang of ['en','de']) {
      await quiet.goto(source('market-kitchen-' + lang + '.html'));
      assert.equal(await quiet.locator('html').getAttribute('lang'),lang);
      assert.equal(await quiet.locator('.pair').isVisible(),false);
      assert.equal(await quiet.locator('#lang').isVisible(),false);
      assert.equal(await quiet.locator('.result').isVisible(),true);
      assert.equal(await quiet.locator('.result small').textContent(),
        lang === 'de' ? 'Von Mia hinzugefügt' : 'Added by Mia');
      assert.equal(await quiet.locator('.result b').textContent(),lang === 'de' ? 'Olivenöl' : 'Olive oil');
      assert.equal(await quiet.locator('.scene svg').isVisible(),true);
      assert.equal(await quiet.locator('details').count(),3);
      await quiet.locator('summary').last().click();
      assert.match(await quiet.locator('details[open]').textContent(),/Snacklist Premium/);
    }
  } finally {
    await quiet.close();
  }
}

async function run(page) {
  await staticPage(page);
  const one = css => page.locator(css);
  const tap = css => one(css).tap();
  const cmd = name => tap('[data-do="' + name + '"]');
  const current = async text => assert.match(await one('.fresh').innerText(),text);
  const lang = tag => one('html[lang="' + tag + '"]').waitFor({state:'attached'});
  const trip = async de => {
    await lang(de ? 'de' : 'en');
    await tap('.ask a');
    await layout(page, 'start');
    assert.equal(await one('#shop .grocery').count(),2);
    assert.match(await one('.pick.first').innerText(),/Oli/);
    await cmd('pick:0');
    await current(de ? /Olivenöl/ : /Olive oil/);
    await layout(page, 'added');
    assert.equal(await one('.fresh [aria-checked=false]').count(),1);
    await cmd('more');
    await current(/2×/);
    assert.match(await one('.change').getAttribute('aria-label'), /2×/);
    await tap('.change');
    await measure(page, 'sheet','dialog');
    await tap('#cancel');
    await tap('.fresh .market-check');
    await layout(page,'checked');
    assert.equal(await one('#shop .grocery').count(),2);
    assert.equal(await one('#home .received').count(),1);
    await cmd('undo');
    assert.equal(await one('.fresh [aria-checked=false]').count(),1);
    await tap('#reset');
  };
  if (await one('html').getAttribute('lang') !== 'en') await tap('#lang');
  let states = 0;
  for (const width of sizes) {
    await page.setViewportSize({width,height:width < 358 ? 568 : 800});
    await layout(page,'headline');
    await tap('#lang');
    await layout(page,'German');
    states += 2;
    if ([240,320,358,728,1024,1440].includes(width)) {
      await trip(true);
      await tap('#lang');
      await trip(false);
      states += 8;
    } else await tap('#lang');
  }
  await page.setViewportSize({width:358,height:780});
  await tap('.ask a');
  await one('#need').press('Enter');
  await current(/Olive oil/);
  await tap('#reset');
  assert.deepEqual(await one('#shop img[data-goods]').evaluateAll(nodes =>
    nodes.map(el => el.dataset.goods).sort()),['bread','oat-milk']);
  assert.deepEqual(await one('#home .pick img[data-goods]').evaluateAll(nodes =>
    nodes.map(el => el.dataset.goods).sort()),['oil','olive-bread','olives']);
  await one('#need').fill('o');
  await one('#need').fill('oli');
  assert.match(await one('.pick.exact').innerText(),/As typed/);
  await one('#need').press('Enter');
  assert.equal(await one('.fresh b').textContent(),'oli');
  await tap('#reset');
  await cmd('pick:0');
  await tap('.change');
  await one('#name').fill('Bread');
  await tap('[type=submit]');
  assert.match(await one('#error').textContent(),/already/);
  await one('#name').fill('  ');
  await tap('[type=submit]');
  assert.match(await one('#error').textContent(),/name/);
  await one('#name').fill('Oil');
  await one('#count').fill('00');
  await tap('[type=submit]');
  assert.match(await one('#error').textContent(),/99/);
  await one('#count').fill('1e1');
  await tap('[type=submit]');
  assert.match(await one('#error').textContent(),/99/);
  await one('#count').fill('2');
  await one('#note').fill('Glass bottle');
  await page.keyboard.press('Escape');
  await current(/Olive oil/);
  await tap('.fresh .name');
  await one('#note').fill('Glass bottle');
  await tap('[type=submit]');
  await current(/Glass bottle/);
  const field = one('#need');
  await field.fill('oil');
  await tap('#clear');
  await field.fill('OLIVE OIL');
  await field.press('Enter');
  await one('dialog[open]').waitFor();
  await tap('#exit');
  assert.equal(await one('#shop .grocery').count(),3);
  await field.fill('Brot');
  await field.press('Enter');
  await one('dialog[open]').waitFor();
  assert.equal(await one('#name').inputValue(),'Bread');
  await tap('#exit');
  await field.fill('sAlT');
  await field.press('Enter');
  assert.equal(await one('.fresh b').textContent(),'sAlT');
  // Type a name outside the small set of suggestions. The shared
  // illustration archive is local. Resolving a title keeps keyboard focus.
  await field.fill('Milch laktosefrei');
  await one('.pick.exact img[data-goods="lf-milk"]').waitFor({state:'attached'});
  assert.equal(await field.evaluate(e => e === document.activeElement),true);
  await field.press('Enter');
  await current(/Milch laktosefrei/);
  assert.equal(await one('.fresh img').getAttribute('data-goods'),'lf-milk');
  await field.fill('3x Mangoes');
  await field.press('Enter');
  await current(/3× Mangoes/);
  assert.equal(await one('.fresh img').getAttribute('data-goods'),'mango');
  await cmd('less');
  await current(/2× Mangoes/);
  await field.fill('<i>Hot & cold</i>');
  await field.press('Enter');
  await current(/<i>Hot & cold<\/i>/);
  assert.equal(await one('.fresh i').count(),0);
  assert.equal(await one('.fresh img').getAttribute('data-goods'),'bag');
  await field.fill('ba');
  await field.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await current(/Bananas/);
  await tap('#lang');
  await current(/Bananen/);
  assert.equal(await one('.fresh img').getAttribute('data-goods'),'banana');
  assert.match(await one('#shop').innerText(),/2× Mangoes/);
  assert.match(await one('#shop').innerText(),/sAlT/);
  assert.equal(await one('#shop .grocery b').filter({hasText:/^Brot$/}).count(),1);
  await tap('#reset');
  await one('summary').last().tap();
  assert.match(await one('details[open]').innerText(),/Snacklist Premium/);
  await tap('#lang');
  assert.match(await one('details[open]').innerText(),/disconnect/);
  await tap('#reset');
  await field.fill('a'.repeat(64));
  await field.press('Enter');
  await measure(page,'long item');
  await tap('.fresh .market-check');
  await measure(page,'long receipt');
  await cmd('undo');
  await tap('#reset');
  for (const width of [280,320,358,525,728,1024,1440]) {
    await page.setViewportSize({width,height:650});
    await page.evaluate(() => {document.documentElement.style.fontSize = '200%';});
    await layout(page,'large EN');
    await tap('#lang');
    await layout(page,'large DE');
    await tap('#lang');
    states += 2;
  }
  await page.setViewportSize({width:320,height:568});
  await field.fill('Vollkorn-Dinkelsauerteigbrot');
  await field.press('Enter');
  await visibleFocus(one('.fresh .name'));
  await page.keyboard.press('Enter');
  await one('#count').fill('0');
  await one('#count').press('Enter');
  await visibleFocus(one('#count'));
  assert.equal(await one('#count[aria-invalid=true]').getAttribute('aria-describedby'),'error');
  await page.keyboard.press('Escape');
  await page.evaluate(() => {document.documentElement.style.fontSize = '';});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.setViewportSize({width:358,height:780});
  await tap('#reset');
  await cmd('pick:0');
  await tap('.fresh .market-check');
  await cmd('undo');
  await page.waitForFunction(() => document.querySelector('.fresh')?.offsetHeight >= 48);
  await current(/Olive oil/);
  for (let count = 3; count > 0; count--) {
    assert.equal(await one('#shop .grocery:not(.leaving)').count(),count);
    await one('#shop .grocery:not(.leaving) .market-check').first().tap();
  }
  await one('#shop .empty').waitFor();
  await cmd('undo');
  assert.equal(await one('#shop .grocery').count(),1);
  await page.reload();
  await one('#shop .grocery').first().waitFor();
  assert.equal(await one('#shop .grocery').count(),2);
  assert.equal(await one('.fresh').count(),0);
  assert.equal(await one('#need').inputValue(),'oli');
  return states + ' layouts, add, edit, keyboard, undo, large type, reset and static EN/DE';
}

offline('market-kitchen.html',run).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
