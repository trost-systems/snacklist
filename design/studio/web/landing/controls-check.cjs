const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const process = require('node:process');
const { measure, offline, visibleFocus, widths } = require('../checks.cjs');
const proof = process.env.MARKET_PROOF;
if (proof) mkdirSync(proof,{recursive:true});

async function grocery(page) {
  const el = key => page.locator(key);
  const field = el('#note');
  const box = el('#bought');
  const done = el('#done');
  const saved = el('#saved');
  await el('#edit').tap();
  assert(await field.evaluate(node => node === document.activeElement));
  assert(await done.isDisabled());
  await field.fill(' Barista ');
  await field.press('Enter');
  assert.equal(await saved.textContent(), 'Barista');
  assert(await done.isDisabled());
  assert.equal(await field.isVisible(),false);
  assert.equal(await el('#edit').getAttribute('aria-expanded'),'false');
  await el('#edit').press('Enter');
  await field.fill('Unsweetened');
  await el('#language').tap();
  assert.equal(await field.inputValue(),'Unsweetened');
  await el('#details button[type="reset"]').tap();
  assert.equal(await field.inputValue(), 'Barista');
  await box.press('Space');
  assert.equal(await box.getAttribute('aria-checked'),'true');
  assert.equal(await el('#message').textContent(),'Hafermilch abgehakt.');
  await el('#language').tap();
  assert.equal(await el('#message').textContent(),'Oat milk checked off.');
  await box.tap();
  assert.equal(await box.getAttribute('aria-checked'),'false');
  await el('#edit').tap();
  await field.fill('O'.repeat(80));
  await done.tap();
}

async function drag(page, dx, dy, start = 'track') {
  const input = page.locator('#remind');
  const track = page.locator('#remind ~ .market-indicator');
  await input.scrollIntoViewIfNeeded();
  const bounds = await track.boundingBox();
  const x = bounds.x + (start === 'label' ? -60 : 26);
  const y = bounds.y + 15;
  if (start === 'cancel') {
    await input.evaluate(node => node.addEventListener('pointerdown',event => {
      node.addEventListener('pointermove',() => {
        node.dispatchEvent(new PointerEvent('pointercancel',{pointerId:event.pointerId}));
      },{once:true});
    },{once:true}));
  }
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x+dx,y+dy,{steps:2});
  await page.mouse.up();
  assert.equal(await track.getAttribute('data-dragging'),null);
}

async function marks(page, detail) {
  const result = await page.evaluate(() => Array.from(document.querySelectorAll('.market-choice'),row => {
    const input = row.querySelector('input');
    const mark = row.querySelector('.market-indicator');
    const face = getComputedStyle(mark);
    const glyph = getComputedStyle(mark,'::after');
    const matrix = new DOMMatrixReadOnly(glyph.transform);
    const track = input.type === 'checkbox';
    const position = track ? matrix.m41 : matrix.m11;
    const rect = input.getBoundingClientRect();
    const rowBox = row.getBoundingClientRect();
    return {
      size:[face.width,face.height,glyph.width,glyph.height,face.borderTopWidth],
      correct:position === (input.checked ? (track ? 22 : 1) : 0),
      visible:face.backgroundColor !== (track || input.checked ? glyph.backgroundColor : face.borderTopColor),
      full:rect.width === rowBox.width && rect.height === rowBox.height,
      motion:glyph.transitionDuration,
    };
  }));
  assert.equal(result.length,3);
  for (const [i,mark] of result.entries()) {
    const size = i === 0 ? ['52px','30px','20px','20px','2px'] : ['24px','24px','10px','10px','2px'];
    assert.deepEqual(mark,{size,correct:true,visible:true,full:true,motion:'0s'},detail);
  }
}

async function controls(page,engine) {
  const el = id => page.locator('#' + id);
  const snapshot = async name => {
    if (!proof) return;
    await page.evaluate(() => Promise.all(Array.from(document.images,image => image.decode())));
    await page.screenshot({path:join(proof,engine+'-'+name+'.png'),fullPage:true});
  };
  const focused = async id => assert.equal(await page.evaluate(() => document.activeElement.id),id);
  const language = async lang => {
    if (await page.locator('html').getAttribute('lang') !== lang) await el('language').click();
    assert.equal(await page.locator('html').getAttribute('lang'),lang);
  };
  const viewport = async (width,large=false) => {
    await page.setViewportSize({width,height:780});
    await page.evaluate(big => {document.documentElement.style.fontSize = big ? '200%' : '';},large);
  };
  const toggle = el('remind');
  const hour = el('hour');
  const minute = el('minute');
  const save = el('save');
  const tab = engine === 'webkit' ? 'Alt+Tab' : 'Tab';
  await viewport(358);
  assert.deepEqual(await page.evaluate(() => Array.from(document.fonts,font => font.status)),['loaded','loaded']);
  await snapshot('en-358');
  assert.equal(await page.getByRole('switch',{name:'Remind me',checked:true}).count(),1);
  assert.equal(await page.getByRole('group',{name:'When'}).count(),1);
  assert.equal(await el('summary').innerText(),'Friday at 19:00');
  assert(await save.isDisabled());
  await toggle.focus();
  await page.keyboard.press(tab);
  await focused('before');
  const ring = await el('before').evaluate(node => {
    const css = getComputedStyle(node.parentElement);
    return [css.outlineStyle,css.outlineWidth,css.outlineOffset];
  });
  assert.deepEqual(ring,['solid','3px','-3px']);
  await snapshot('focus');
  await page.keyboard.press('ArrowDown');
  await focused('today');
  assert(await el('today').isChecked());
  assert(await save.isEnabled());
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Shift+'+tab);
  await focused('remind');
  await toggle.press('Space');
  assert.equal(await toggle.isChecked(),false);
  for (const id of ['before','today','hour','minute','save','discard']) assert(await el(id).isDisabled());
  await page.keyboard.press('Tab');
  await focused('simulation');
  await marks(page,'off');
  await snapshot('disabled');
  await drag(page,22,0,'cancel');
  await drag(page,22,0,'label');
  await drag(page,0,20);
  assert.equal(await toggle.isChecked(),false);
  await drag(page,22,0);
  assert(await toggle.isChecked());
  await drag(page,-22,0);
  assert.equal(await toggle.isChecked(),false);
  await toggle.tap({position:{x:14,y:20}});
  assert(await toggle.isChecked());
  await el('today').tap({position:{x:14,y:20}});
  await language('de');
  assert.equal(await page.getByRole('switch',{name:'Mich erinnern',checked:true}).count(),1);
  assert.equal(await page.getByRole('radio',{name:'Am Einkaufstag',checked:true}).count(),1);
  assert.equal(await page.getByRole('group',{name:'Wann'}).count(),1);
  await snapshot('de-358');
  await el('theme').selectOption('berry');
  await el('mode').selectOption('dark');
  await minute.selectOption('35');
  for (const invalid of ['','x','24']) {
    await hour.fill(invalid);
    await hour.press('Enter');
    await focused('hour');
    assert.equal(await hour.getAttribute('aria-invalid'),'true');
    assert.equal(await hour.getAttribute('aria-describedby'),'problem');
    assert.match(await el('problem').innerText(),/0 bis 23/);
  }
  await snapshot('invalid');
  await language('en');
  assert.match(await el('problem').innerText(),/0 to 23/);
  await hour.fill('7');
  assert.equal(await hour.getAttribute('aria-invalid'),null);
  await toggle.tap();
  await toggle.tap();
  assert.equal(await hour.inputValue(),'7');
  assert.equal(await minute.inputValue(),'35');
  await el('simulation').selectOption('once');

  // Hold a pending save for inspection without racing a wall clock.
  await page.clock.install({time:new Date(0)});
  await page.clock.pauseAt(new Date(60000));
  await save.press('Enter');
  assert.equal(await el('reminder').getAttribute('aria-busy'),'true');
  assert.equal(await save.getAttribute('aria-disabled'),'true');
  assert.equal(await save.innerText(),'Saving…');
  assert(await toggle.isDisabled());
  assert(await minute.isDisabled());
  await marks(page,'saving');
  await snapshot('busy');
  await save.press('Enter');
  await language('de');
  await page.clock.fastForward(1000);
  assert.equal(await el('reminder').getAttribute('aria-busy'),'false');
  assert.equal(await el('simulation').inputValue(),'normal');
  assert.equal(await save.innerText(),'Erneut versuchen');
  assert.match(await el('summary').innerText(),/Freitag um 19:00/);
  assert.match(await el('problem').innerText(),/fehlgeschlagen/);
  assert.equal(await minute.inputValue(),'35');
  assert.equal(await hour.inputValue(),'7');
  await snapshot('failed');
  await viewport(320,true);
  await measure(page,'retry at 200%');
  await snapshot('de-320-large');
  await page.setViewportSize({width:320,height:568});
  await hour.fill('24');
  await hour.press('Enter');
  await visibleFocus(hour);
  assert(await el('problem').evaluate(node => node.getBoundingClientRect().bottom <= innerHeight + 1));
  await hour.fill('7');
  await el('simulation').selectOption('once');
  await save.press('Enter');
  await page.clock.fastForward(1000);
  await visibleFocus(save);
  await page.keyboard.press('Enter');
  await page.clock.fastForward(1000);
  await visibleFocus(toggle);
  await viewport(358);
  assert.equal(await el('summary').innerText(),'Samstag um 07:35 Uhr');
  assert.equal(await el('problem').innerText(),'');
  assert(await save.isDisabled());
  await snapshot('retried');
  await hour.fill('17');
  await el('before').tap();
  await el('discard').tap();
  assert.equal(await hour.inputValue(),'07');
  assert(await el('today').isChecked());
  await focused('today');
  await page.clock.resume();
  await page.reload();
  assert.equal(await el('summary').innerText(),'Friday at 19:00');
  await language('de');
  await viewport(320);
  await snapshot('de-320');
  await viewport(358);
  await el('theme').selectOption('berry');
  await el('mode').selectOption('dark');
  await page.emulateMedia({forcedColors:'active',reducedMotion:'reduce'});
  assert(await page.evaluate(() => matchMedia('(forced-colors:active)').matches));
  await toggle.focus();
  await page.keyboard.press(tab);
  await snapshot('forced');
  await toggle.press('Space');
  await marks(page,'forced disabled');
  await toggle.press('Space');
  await page.emulateMedia({forcedColors:'none',reducedMotion:'reduce'});
  await language('en');
  await grocery(page);

  let total = 0;
  for (const lang of ['en','de']) {
    await language(lang);
    for (const theme of ['pickle','berry','lemon','tomato']) {
      await el('theme').selectOption(theme);
      for (const mode of ['light','dark']) {
        await el('mode').selectOption(mode);
        assert.equal(await page.locator('body').getAttribute('data-mode'),mode);
        assert.equal(await page.locator('body').getAttribute('data-theme'),theme);
        const detail = [lang,theme,mode].join(' ');
        await marks(page,detail);
        for (const width of widths) {
          await viewport(width);
          await measure(page,detail);
          total++;
        }
        await viewport(320,true);
        await el('edit').tap();
        await el('note').fill('Test');
        await measure(page,detail+' 200%');
        await page.locator('#details button[type="reset"]').tap();
        await viewport(358);
        await page.emulateMedia({forcedColors:'active',reducedMotion:'reduce'});
        await marks(page,detail+' forced colors');
        await measure(page,detail+' forced colors');
        await page.emulateMedia({forcedColors:'none',reducedMotion:'reduce'});
        total += 2;
      }
    }
  }
  await el('edit').tap();
  await el('note').fill('');
  await el('done').tap();
  assert.equal(await el('saved').textContent(),'');
  await page.emulateMedia({reducedMotion:'no-preference'});
  const motion = await page.locator('.market-indicator').evaluateAll(nodes =>
    nodes.map(node => getComputedStyle(node,'::after').transitionDuration));
  assert.deepEqual(motion,['0.26s','0.18s','0.18s']);
  return total + ' control layouts, EN/DE, edit, keyboard, touch, drag/cancel, error, retry, motion and forced colors';
}

offline(process.env.MARKET_EXAMPLE ?? 'market-controls-web.html',controls).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
