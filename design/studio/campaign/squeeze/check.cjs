const assert = require('node:assert/strict');
const process = require('node:process');
const { measure, offline, widths } = require('../../web/checks.cjs');

async function pictures(page,size,lang) {
  const issues = await page.evaluate(([cut,language]) => {
    const { mount, draw, time } = globalThis.squeeze;
    const get = id => document.getElementById(id);
    const errors = new Map();
    const box = get('screen').getBoundingClientRect();
    const fail = (n,label) => {
      if (!errors.has(label)) errors.set(label,n);
    };
    const screenWidth = cut==='x' ? 640 : 360;
    const ids = Array.from(document.querySelectorAll('[id]'),node=>node.id);
    if (new Set(ids).size!==ids.length) fail(-1,'duplicate id');
    const ratio = box.width/screenWidth;
    const steady = [];
    mount(cut,language);
    let hold;
    // Include the poster, the actual Flutter opening, every tap frame
    // and all four frames in which the ending is transparent.
    for (let n=-1;n<time.end;n++) {
      const poster = n===-1;
      draw(poster ? 0:n,poster);
      const screen = get('screen').getBoundingClientRect();
      if (screen.width!==box.width || screen.height!==box.height || screen.y!==box.y) fail(n,'layout shift');
      const inside = (r,gap=0) => r.left >= box.left+gap && r.right <= box.right-gap &&
        r.top >= box.top+gap && r.bottom <= box.bottom-gap;
      for (const word of get('screen').querySelectorAll('text')) {
        const r = word.getBoundingClientRect();
        if (!r.width || !word.getClientRects().length) continue;
        if (!inside(r,6*ratio)) fail(n,'clipped text '+word.textContent);
      }
      if (!poster && n<time.enter) {
        const tooth = get('pal').querySelector('[data-part="enamel"]').getBoundingClientRect();
        const drop = get('bead').getBoundingClientRect();
        if (!inside(drop,6*ratio)) fail(n,'missing toothpaste');
        if (n>=time.joke && !inside(tooth,5*ratio)) fail(n,'tooth cut off');
        if (n>=time.joke && tooth.bottom>drop.top+2*ratio) fail(n,'tooth touches drop');
      }
      if (n===time.press) {
        const touch = get('finger').getBoundingClientRect();
        if (!inside(touch,5*ratio) || touch.width<10*ratio) fail(n,'tap clipped');
      }
      if (n>time.press+21 && n<time.orchard+4) {
        const row = get('phone').getBoundingClientRect();
        if (row.width>box.width+.1) fail(n,'cropped app width');
        steady.push(row.top);
      }
      if (n>=time.hold && n<time.orchard+4) {
        const tooth = get('thanks').querySelector('[data-part="enamel"]').getBoundingClientRect();
        if (!tooth.width || !inside(tooth,4*ratio)) fail(n,'smile clipped');
      }
      if (n>=time.orchard+4) {
        const svg = get('apple').innerHTML;
        if (n===time.end-20) hold=svg;
        if (hold && svg!==hold) fail(n,'closing mark shifted');
        if (!svg.includes('path')) fail(n,'missing end frame');
      }
    }
    if (new Set(steady).size!==1) fail(0,'result row moved');
    // Seek backwards from the last frame. In particular a scrub from the
    // impact pose must not move the copy of the brush in the clean-up scene.
    const pose = n => {
      draw(n);
      return ['thanks','brushing','foam','title','window'].map(key=>{
        const el=get(key);
        return el.getAttribute('transform')+'|'+el.getAttribute('y')+'|'+el.textContent;
      }).join('|');
    };
    const after = pose(time.hold);
    draw(40);
    if (pose(time.hold)!==after) fail(time.hold,'different backwards seek');
    draw(0,true);
    return Array.from(errors).map(([label,n])=>n+' '+label);
  },[size,lang]);
  assert.deepEqual(issues,[],size+' '+lang+' '+page.viewportSize().width+' · '+issues.join(', '));
}

async function check(page) {
  const el = key => page.locator(key);
  const tap = key => el(key).tap();
  const shot = async () => {
    await page.evaluate(()=>document.fonts.ready);
    return el('#screen').screenshot();
  };
  await page.evaluate(()=>globalThis.ready);
  const range = el('#position');
  assert.equal(await range.inputValue(),'0');
  assert.equal(await el('#cover').getAttribute('aria-pressed'),'true');
  await page.setViewportSize({width:358,height:780});
  const poster = await shot();
  await tap('#cover');
  assert.equal(await el('#cover').getAttribute('aria-pressed'),'false');
  assert(!(await shot()).equals(poster));
  await tap('#cover');
  assert((await shot()).equals(poster),'still poster');
  let layouts = 0;
  let frames = 0;
  for (const width of [...widths,671]) {
    await page.setViewportSize({width,height:width<358 ? 568:780});
    if (width===390) await page.emulateMedia({colorScheme:'dark'});
    if (width===1440) await page.emulateMedia({colorScheme:'light'});
    for (const lang of ['en','de']) {
      await tap('[data-lang="'+lang+'"]');
      for (const size of ['feed','vertical','x']) {
        await tap('button[data-size="'+size+'"]');
        assert.equal(await el('#screen').getAttribute('data-size'),size);
        assert.equal(await el('#screen').getAttribute('lang'),lang);
        assert.equal(await el('button[data-size][aria-pressed=true]').count(),1);
        await measure(page,lang+' '+size);
        layouts++;
        if (width===358 || width===1440) {
          await pictures(page,size,lang);
          frames+=331;
        }
      }
    }
  }
  await page.setViewportSize({width:320,height:568});
  await tap('button[data-size="vertical"]');
  for (const button of await el('[data-frame]').all()) {
    await button.tap();
    assert.equal(await button.getAttribute('aria-current'),'true');
    assert.equal(await range.inputValue(),await button.getAttribute('data-frame'));
    const rect = await el('#screen').boundingBox();
    assert(rect.y>=-1 && rect.y+rect.height<=569,'scene above the fold after a tap');
  }
  await page.evaluate(()=>{document.documentElement.style.fontSize='200%';});
  await measure(page,'large type');
  await page.evaluate(()=>{document.documentElement.style.fontSize='';});
  await range.press('Home');
  await range.press('ArrowRight');
  assert.equal(await range.inputValue(),'1');
  await range.press('End');
  assert.equal(await range.inputValue(),'329');
  await tap('#play');
  await page.waitForFunction(()=>Number(document.getElementById('position').value)>3 &&
    Number(document.getElementById('position').value)<329);
  await page.keyboard.press('Escape');
  assert.equal(await el('#play').textContent(),'Resume');
  await tap('#cover');
  await tap('summary');
  await measure(page,'descriptions');
  assert.match(await el('#description').innerText(),/Minze/);
  return layouts+' layouts, '+frames+' frames, stills, tap, keyboard, pause and replay';
}

offline('market-squeeze.html',check).catch(error=>{
  console.error(error);
  process.exitCode = 1;
});
