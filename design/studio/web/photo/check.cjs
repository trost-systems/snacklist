const assert = require('node:assert/strict');
const { Buffer } = require('node:buffer');
const { resolve } = require('node:path');
const process = require('node:process');
const { offline, measure, widths } = require('../checks.cjs');

// Drive the two simultaneous contacts through Chromium's input layer.
// A single contact left on the glass after the pinch must not reset zoom.
async function pinch(page) {
  const box = page.locator('.viewer');
  await box.scrollIntoViewIfNeeded();
  const bounds = await box.boundingBox();
  const point = (id, offset) => ({
    id, x:bounds.x + bounds.width/2 + offset, y:bounds.y + bounds.height/2,
  });
  const session = await page.context().newCDPSession(page);
  try {
    const touch = (type,...touchPoints) => session.send('Input.dispatchTouchEvent',{type,touchPoints});
    await touch('touchStart',point(1,-28),point(2,28));
    await touch('touchMove',point(1,-65),point(2,65));
    await touch('touchEnd');
    await page.waitForFunction(() => Number(document.querySelector('.viewer').dataset.scale) > 2);
    const before = await box.locator('img').evaluate(image => image.style.transform);
    await touch('touchStart',point(3,0));
    await touch('touchMove',point(3,76));
    await touch('touchEnd');
    assert.notEqual(await box.locator('img').evaluate(image => image.style.transform),before);
    assert.ok(Number(await box.getAttribute('data-scale')) > 2);
    // A downward pan in a magnified view must never dismiss it.
    await touch('touchStart',point(4,0));
    await touch('touchMove',{ ...point(4,0), y:point(4,0).y + 190 });
    await touch('touchEnd');
    assert.equal(await box.count(),1);
  } finally {
    await session.detach();
  }
}

async function run(page, engine) {
  const el = key => page.locator('[data-do="' + key + '"]').first();
  const surface = page.locator('#surface');
  const current = async name => assert.equal(await surface.getAttribute('data-view'),name);
  const tap = key => el(key).tap();
  const change = async key => {
    await tap(key);
    await measure(page, engine+' '+key);
  };
  const attached = async (id, yes) => {
    assert.equal(await surface.locator('[data-do="look:' + id + '"]').count(), yes ? 1 : 0);
  };
  for (const width of widths) {
    await page.setViewportSize({width,height:width < 358 ? 568 : 780});
    await measure(page, engine+' list');
    await change('look:shampoo');
    await current('inspect');
    assert.equal(await surface.locator('button').count(),1);
    assert.equal(await surface.locator('button[data-do="back"]').count(),1);
    assert.equal((await surface.innerText()).trim(),'');
    assert.equal(await el('tick:shampoo').count(),0);
    const phone = await surface.boundingBox();
    const image = await page.locator('.viewer').boundingBox();
    assert.ok(Math.abs(phone.width-image.width) < 1 && Math.abs(phone.height-image.height) < 1);
    await page.locator('.viewer').press('+');
    assert.equal(await page.locator('.viewer').getAttribute('data-zoom'),'true');
    await page.locator('.viewer').press('0');
    await change('back');
    await change('edit:shampoo');
    await change('attach');
    await change('remove');
    await attached('shampoo',false);
    await change('attach');
    await change('sample');
    await change('use');
    await change('cancel');
    await attached('shampoo',true);
    await tap('lang');
  }
  await page.setViewportSize({width:358,height:780});
  await tap('reset');
  await change('edit:paste');
  await page.locator('#name').fill('Proteinriegel');
  await change('save');
  await el('edit:paste').locator('img[data-goods="protein-bar"]').waitFor({state:'attached'});
  await tap('role:1');
  assert.equal(await el('edit:paste').locator('img').getAttribute('data-goods'),'protein-bar');
  await tap('reset');
  assert.equal(await el('edit:paste').locator('img').getAttribute('data-goods'),'paste');
  await tap('answer:small');
  assert.match(await page.locator('.outcome').textContent(),/smaller/);
  assert.equal(await page.locator('.answers .match').count(),0);
  await tap('answer:other');
  assert.match(await page.locator('.outcome').textContent(),/conditioner/);
  await change('look:shampoo');
  await tap('answer:right');
  assert.match(await page.locator('.outcome').textContent(),/the one/);
  assert.equal(await el('answer:right').locator('svg.market-icon').count(),1);
  if (engine === 'chromium') {
    await pinch(page);
    await page.locator('.viewer').press('0');
  }
  await page.locator('.viewer').press('+');
  await page.locator('.viewer').press('+');
  const image = page.locator('.viewer img');
  const position = () => image.evaluate(pic => pic.style.transform);
  const before = await position();
  await page.locator('.viewer').press('ArrowDown');
  assert.notEqual(await position(),before);
  await page.locator('.viewer').press('0');
  await page.locator('.viewer').dblclick();
  assert.equal(await page.locator('.viewer').getAttribute('data-zoom'),'true');
  await page.locator('.viewer').press('Escape');
  await current('list');
  await attached('shampoo',true);
  await tap('look:shampoo');
  await page.locator('.viewer').scrollIntoViewIfNeeded();
  const box = await page.locator('.viewer').boundingBox();
  const drag = async (x,y) => {
    const start = [box.x+box.width/2, box.y+box.height*.32];
    await page.mouse.move(...start);
    await page.mouse.down();
    await page.mouse.move(start[0]+x, start[1]+y, {steps:7});
    await page.mouse.up();
  };
  await drag(87,96);
  await current('inspect');
  await drag(0,16);
  await current('inspect');
  await drag(2,170);
  await current('list');
  await attached('shampoo',true);
  assert.equal(await el('look:shampoo').evaluate(x => x === document.activeElement),true);
  await change('tick:shampoo');
  await current('list');
  await attached('shampoo',false);
  await tap('role:1');
  assert.equal(await el('undo').count(),0);
  await change('tick:paste');
  await tap('role:0');
  await change('undo');
  assert.equal(await el('tick:paste').count(),0);
  await tap('role:1');
  await change('undo');
  await tap('role:0');
  assert.equal(await el('tick:paste').count(),1);
  await attached('shampoo',true);
  await change('new');
  await attached('shampoo',false);
  assert.equal(await surface.getAttribute('data-theme'),'berry');
  await change('edit:shampoo');
  await tap('more');
  await page.locator('#detail').fill('Blue cap');
  await tap('attach');
  await tap('sample');
  await tap('use');
  await change('role:0');
  await attached('shampoo',false);
  assert.equal(await surface.getAttribute('data-theme'),'pickle');
  assert.doesNotMatch(await surface.textContent(),/Blue cap/);
  await change('role:1');
  await current('edit');
  assert.equal(await page.locator('#count').inputValue(),'2');
  await change('save');
  await page.locator('#prompt [data-do=switch]').waitFor();
  await tap('switch');
  await attached('shampoo',true);
  assert.match(await surface.textContent(),/2× Shampoo/);
  assert.match(await surface.textContent(),/Blue cap/);
  await tap('edit:shampoo');
  await tap('attach');
  await tap('remove');
  await tap('cancel');
  await attached('shampoo',true);
  await tap('edit:shampoo');
  await page.locator('#name').fill('');
  await tap('save');
  await current('edit');
  await page.getByRole('alert').waitFor();
  await tap('cancel');

  // A local file never leaves the page. Invalid input cannot replace a
  // saved photo and changing shoppers cannot leak an unconfirmed file.
  await tap('edit:bread');
  await tap('attach');
  const input = page.locator('#choose');
  await input.setInputFiles({name:'invalid.txt',mimeType:'text/plain',buffer:Buffer.from('example')});
  await page.getByRole('alert').waitFor();
  await input.setInputFiles({name:'broken.png',mimeType:'image/png',buffer:Buffer.from('bad image')});
  await page.getByRole('alert').waitFor();
  assert.equal(await el('use').count(),0);
  await input.setInputFiles(resolve(__dirname,'../../lists/shampoo.webp'));
  await el('use').waitFor();
  await tap('use');
  await tap('role:1');
  await attached('bread',false);
  await tap('role:0');
  await tap('save');
  await tap('role:1');
  await attached('bread',true);
  await tap('look:bread');
  const img = await page.locator('.viewer img').getAttribute('src');
  assert.ok(img.startsWith('blob:'));
  await tap('back');
  await tap('edit:bread');
  await tap('attach');
  await tap('remove');
  await tap('save');
  await tap('role:0');
  await attached('bread',false);

  // Simulate overlapping edits. An old draft cannot replace the photo
  // another shopper just saved.
  await tap('edit:shampoo');
  await tap('role:1');
  await tap('edit:shampoo');
  await page.locator('#detail').fill('For curls');
  await tap('save');
  await tap('role:0');
  await tap('save');
  assert.match(await page.getByRole('alert').textContent(),/changed/);
  await tap('cancel');
  assert.match(await surface.textContent(),/For curls/);
  await tap('reset');
  await page.locator('#settings summary').tap();
  for (const theme of ['pickle','berry','lemon','tomato']) {
    await page.locator('#theme').selectOption(theme);
    for (const mode of ['light','dark']) {
      assert.equal(await surface.getAttribute('data-theme'),theme);
      assert.equal(await surface.getAttribute('data-mode'),mode);
      await change('look:shampoo');
      await tap('back');
      await tap('mode');
    }
  }
  await tap('lang');
  await page.evaluate(() => {document.documentElement.style.fontSize = '25px';});
  await page.setViewportSize({width:320,height:568});
  await measure(page,'large list');
  await change('look:shampoo');
  await tap('back');
  await change('edit:shampoo');
  await change('attach');
  await change('editBack');
  await change('cancel');
  await page.evaluate(() => {document.documentElement.style.fontSize = '';});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.setViewportSize({width:728,height:820});
  await tap('tick:shampoo');
  await el('edit:bread').focus();
  await page.locator('[data-item="shampoo"]').waitFor({state:'detached'});
  assert.equal(await page.evaluate(() => document.activeElement.dataset.do),'edit:bread');
  await tap('undo');
  await tap('tick:shampoo');
  await tap('tick:bread');
  await page.locator('[data-item="bread"]').waitFor({state:'detached'});
  await tap('undo');
  assert.equal(await page.locator('[data-item="shampoo"]').count(),0);
  assert.equal(await page.locator('[data-item="bread"]').count(),1);
  await page.reload();
  await attached('shampoo',true);
  return widths.length + ' sizes, 8 appearances, both shoppers, drafts, zoom, local files and undo passed';
}

offline('market-photo.html',run).catch(err => {
  console.error(err);
  process.exitCode = 1;
});
