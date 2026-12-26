const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { Buffer } = require('node:buffer');
const process = require('node:process');
const { offline, measure, widths } = require('../checks.cjs');

async function run(page, engine) {
  const { catalogue } = await import('./catalogue.mjs');
  const items = catalogue();
  const candidates = items.filter(item => item.candidate);
  const old = items.filter(item => !item.candidate);
  assert.equal(candidates.length,12);
  assert.equal(old.length,16);
  const tap = id => page.locator('#' + id).tap();
  const names = () => page.locator('.caption:visible').count();
  const shapes = () => page.locator('#rack button,#controls').evaluateAll(nodes =>
    nodes.map(node => [node.offsetTop,node.offsetHeight]));
  const checkChoices = async (rows, label) => {
    await measure(page,label);
    assert.deepEqual(await page.locator('#rack img').evaluateAll(images =>
      images.map(image => [image.offsetWidth,image.offsetHeight])),rows.map(() => [32,32]));
    assert.deepEqual(await page.locator('#rack button').evaluateAll(nodes =>
      nodes.map(node => node.id)),rows.map(row => row.id));
  };

  let checked = 0;
  for (const width of widths) {
    await page.setViewportSize({width,height:width < 358 ? 568 : 780});
    for (const lang of ['en','de']) {
      if (lang !== await page.locator('html').getAttribute('lang')) await tap('lang');
      assert.equal(await names(),0);
      await checkChoices(candidates,lang + ' blind');
      const before = await shapes();
      await tap('names');
      await checkChoices(candidates,lang + ' named');
      assert.equal(await names(),12);
      assert.deepEqual(await shapes(),before,'Keep the answer grid still');
      await tap('detergent');
      await page.locator('dialog[open]').waitFor();
      await measure(page,lang + ' detail','dialog');
      assert.equal(await page.locator('#product').innerText(),
        lang === 'en' ? 'Laundry detergent' : 'Waschmittel');
      await tap('close');
      await page.locator('dialog:not([open])').waitFor({state:'attached'});
      await tap('swap');
      await checkChoices(old,lang + ' existing');
      await tap('mode');
      await tap('swap');
      checked += 4;
    }
  }

  await page.setViewportSize({width:358,height:780});
  await tap('lang');
  await tap('shampoo');
  await tap('flag');
  assert.equal(await page.locator('#flag').getAttribute('aria-pressed'),'true');
  await page.keyboard.press('ArrowLeft');
  assert.equal(await page.locator('#product').textContent(),'Carrots');
  await tap('next');
  assert.equal(await page.locator('#flag').getAttribute('aria-pressed'),'true');
  await page.keyboard.press('Escape');
  await page.locator('#shampoo:focus').waitFor();
  assert.equal(await names(),2);
  assert.equal(await page.locator('#summary').textContent(),'Hard to recognise · Shampoo');
  await tap('names');
  await tap('names');
  assert.equal(await names(),0);

  for (const rows of [candidates,old]) {
    await tap(rows[0].id);
    for (const item of rows) {
      const current = page.locator('#save');
      assert.equal(await page.locator('#product').textContent(),item.label[0]);
      const href = await current.getAttribute('href');
      assert.equal(Buffer.from(href.split(',')[1],'base64').toString('utf8'),item.svg);
      if (item === rows[0] && engine === 'chromium') {
        const [file] = await Promise.all([page.waitForEvent('download'),current.tap()]);
        assert.equal(readFileSync(await file.path(),'utf8'),item.svg);
        assert.equal(file.suggestedFilename(),await current.getAttribute('download'));
        await file.delete();
      }
      if (item.id === 'shampoo') await tap('flag');
      await tap('next');
    }
    await tap('close');
    await tap('swap');
  }
  assert.equal(await page.locator('#summary').textContent(),'');
  await page.evaluate(() => {document.documentElement.style.fontSize = '200%';});
  await tap('lang');
  await tap('names');
  await checkChoices(candidates,'large type');
  await tap('paper');
  await measure(page,'large type detail','dialog');
  await page.setViewportSize({width:640,height:320});
  await measure(page,'short detail','dialog');
  await tap('flag');
  await page.reload();
  await page.locator('#rack button').first().waitFor();
  assert.equal(await page.locator('#summary').textContent(),'');
  assert.equal(await names(),0);
  return checked + ' layouts, 28 SVGs, flags, keyboard, 200% type and local reset passed';
}

offline('market-pantry.html',run).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
