const process = require('node:process');
// Exercise the offline comparison without installing anything into the studio.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../../../e2e/node_modules/playwright');
const url = pathToFileURL(path.resolve(__dirname, '../out/controls.html')).href;

async function check() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ reducedMotion:'reduce' });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('request', r => { if (/^https?:/.test(r.url())) errors.push(r.url()); });
    await page.goto(url);
    await page.evaluate(() => document.fonts.ready);
    const click = q => page.locator(q).click({ timeout: 2000 });
    const snap = async name => {
      if (process.env.MARKET_PROOF) await page.screenshot({
        path:path.join(process.env.MARKET_PROOF, name+'.png'), fullPage:true,
      });
    };
    const texts = q => page.locator(q).allTextContents();
    let cases = 0;
    for (const width of [320, 358, 649, 650, 712, 920]) {
      await page.setViewportSize({width,height:800});
      for (const language of ['en','de']) {
        for (const mode of ['light','dark']) {
          for (const theme of ['Pickle','Lemon','Berry','Tomato']) {
            await click('[data-name="'+theme+'"]');
            for (const side of width < 650 ? ['a','b'] : ['both']) {
              if (side !== 'both') await click('#tab-'+side);
              const problems = await page.evaluate(({ side, language, mode, theme }) => {
                const shown = [...document.querySelectorAll('section')].filter(s => s.offsetWidth);
                const flags = [];
                if (shown.map(s=>s.id).join('') !== (side === 'both' ? 'ab' : side)) flags.push('panels');
                if (document.documentElement.lang !== language) flags.push('locale');
                if (document.documentElement.scrollWidth > innerWidth) flags.push('page overflow');
                for (const panel of shown) {
                  const style = getComputedStyle(panel);
                  if (style.getPropertyValue('--paper') !== themes[theme][mode].paper) flags.push('palette');
                  if (panel.querySelectorAll('button.raised:not(.edit)').length !== (panel.id==='a'?1:4)) flags.push('depth');
                  for (const el of panel.querySelectorAll('button, .claim, .quantity, h3, h4, p')) {
                    if (!el.offsetWidth) continue;
                    if (el.scrollWidth > el.clientWidth+1) flags.push(el.className+' overflow');
                    if (el.matches('button,.claim') && Math.min(el.offsetWidth, el.offsetHeight)<48) flags.push('target');
                  }
                }
                if (shown.length===2 && shown[0].offsetHeight!==shown[1].offsetHeight) flags.push('alignment');
                return flags;
              },{side,language,mode,theme});
              assert.deepEqual(problems, [], [width,language,mode,theme,side, ...problems].join(' '));
              cases++;
            }
            if (width === 358 && theme === 'Berry' && language === 'de' && mode === 'dark') await snap('berry-358');
            if (width === 712 && theme === 'Pickle' && language === 'en' && mode === 'light') await snap('pickle-712');
          }
          await click('#mode');
        }
        await click('#language');
      }
    }
    await click('#a .plus');
    await click('#b .plus');
    await click('#a .claim');
    assert.deepEqual(await texts('strong'), ['6','6']);
    assert(await page.isChecked('#b .claim input'));
    await click('#simulate');
    await click('#b .done');
    assert.deepEqual(await texts('.done span'), ['Try again','Try again']);
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.act),'done');
    await page.keyboard.press('Enter');
    assert.deepEqual(await texts('h4'), ['6× Bananas','6× Bananas']);
    await click('#a .edit');
    await click('#b .minus');
    await click('#a .claim');
    await click('#a .cancel');
    assert.deepEqual(await texts('h4'), ['6× Bananas','6× Bananas']);
    await click('#reset');
    await page.setViewportSize({width:358,height:760});
    await click('#tab-b');
    await click('#b .plus');
    await click('#tab-a');
    assert.equal(await page.textContent('#a strong'),'5');
    await page.locator('#a .plus').focus();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Space');
    assert(await page.isChecked('#a .claim input'));
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.act),'cancel');
    await page.evaluate(() => {for (let i=0;i<101;i++) document.querySelector('#a .minus').click();});
    assert(await page.isDisabled('#a .minus'));
    assert.equal(await page.textContent('#a strong'),'1');
    await page.evaluate(() => {for (let i=0;i<101;i++) document.querySelector('#a .plus').click();});
    assert(await page.isDisabled('#a .plus'));
    assert.equal(await page.textContent('#a strong'),'99');
    await click('#reset');
    const target = page.locator('#a .done');
    const face = target.locator('span');
    const duration = () => face.evaluate(el=>getComputedStyle(el).transitionDuration);
    assert.equal(await duration(), '0s');
    await page.emulateMedia({reducedMotion:'no-preference'});
    assert.equal(await duration(), '0.16s');
    const box = await target.boundingBox();
    await target.hover();
    await page.mouse.down();
    assert.equal(await duration(), '0.07s');
    await page.evaluate(() => Promise.all(document.getAnimations().map(anim=>anim.finished)));
    assert.deepEqual(await target.boundingBox(),box);
    assert.equal((await face.boundingBox()).y-box.y,4);
    await page.mouse.up();
    assert.deepEqual(errors,[]);
    console.log(cases+' layouts passed, plus shared draft, retry, keyboard, bounds, pressed and reduced motion.');
  } finally { await browser.close(); }
}

check().catch(error=>{console.error(error);process.exitCode=1;});
