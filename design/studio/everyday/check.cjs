// File-only checks. No servers, customer data, downloads or browser profiles.
const { strict: assert } = require('node:assert');
const { mkdirSync, readFileSync } = require('node:fs');
const { join } = require('node:path');
const process = require('node:process');
const { pathToFileURL } = require('node:url');
const { chromium, firefox, webkit } = require('../../../e2e/node_modules/playwright');

const { visibleFocus } = require('../web/checks.cjs');
const proof = process.env.MARKET_PROOF;
const support = process.argv.includes('--support');
const file = support ? 'market-support.html' : 'market-everyday.html';
const source = pathToFileURL(join(__dirname, '../out', file)).href;
const dictionary = JSON.parse(readFileSync(join(__dirname, support ? 'support.json' : 'copy.json'), 'utf8'));
if (proof) mkdirSync(proof, { recursive: true });

async function run(kind) {
  const name = kind.name();
  const client = await kind.launch();
  const errors = [];
  let views = 0;
  try {
    const p = await client.newPage({
      viewport: { width: 728, height: 900 },
      reducedMotion: 'reduce', colorScheme: 'light', offline: true,
    });
    p.setDefaultTimeout(7500);
    p.on('pageerror', e => errors.push(e.message));
    p.on('request', r => { if (/^https?:/.test(r.url())) errors.push(r.url()); });
    p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    const shots = new Set();
    const capture = async id => {
      if (proof && !shots.has(id)) {
        await p.screenshot({path:join(proof, name + '-' + id + '.png'), fullPage:true});
        shots.add(id);
      }
    };
    const inspect = async tag => {
      await p.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.images].filter(el => el.hasAttribute('src')).map(el => el.decode()));
      });
      const problems = await p.evaluate(() => {
        const issues = [];
        const root = document.documentElement;
        if (root.scrollWidth > root.clientWidth + 1) issues.push('page overflow');
        for (const el of document.querySelectorAll('button,textarea,summary,h1,#situation,#caption')) {
          const box = el.getBoundingClientRect();
          if (!box.width) continue;
          if (el.scrollWidth > el.clientWidth + 1 || box.right > root.clientWidth + 1 || box.left < -1) {
            issues.push('overflow ' + el.id + ' ' + el.textContent);
          }
          if (el.matches('button,summary') && (box.width < 47.9 || box.height < 47.9)) {
            issues.push('small ' + el.id + ' ' + el.textContent);
          }
        }
        if (document.getElementById('screen').naturalHeight !== 1466) issues.push('height');
        if (document.getElementById('screen').naturalWidth !== 716) issues.push('frame');
        if (document.getElementById('runner').naturalWidth === 0) issues.push('runner');
        return issues;
      });
      assert.deepEqual(problems, [], tag);
      assert.deepEqual(errors, []);
      views++;
    };
    const button = (parent, i) => p.locator('#' + parent + ' button').nth(i);
    const click = (id, i) => i === undefined ? p.locator('#' + id).click() : button(id, i).click();
    await p.goto(source);
    if (errors.length) throw Error(errors.join('\n'));
    const modes = support ? [100, 150, 200] : ['light', 'dark'];
    if (support) {
      assert.equal(await button('sizes', 2).getAttribute('aria-pressed'), 'true');
      const screens = new Set();
      for (const i of [0, 1, 2]) {
        await button('sizes', i).press('Space');
        await visibleFocus(button('sizes', i));
        screens.add(await p.locator('#screen').getAttribute('src'));
      }
      assert.equal(screens.size, 3);
    }
    for (const width of [728, 358, 1128, 320, 699, 700, 930, 1024, 390]) {
      await p.setViewportSize({width,height:780});
      for (const lang of ['en','de']) {
        for (const mode of modes) {
          if (await p.locator('html').getAttribute('lang') !== lang) await click('lang');
          if (support) {
            await click('sizes', modes.indexOf(mode));
            assert.equal(await button('sizes', modes.indexOf(mode)).getAttribute('aria-pressed'), 'true');
          } else if (await p.locator('html').getAttribute('data-mode') !== mode) {
            await click('theme');
          }
          for (const i of [0,1,2]) {
            const tag = [width,lang,mode,i].join('-');
            const local = dictionary[lang].stories[i];
            await click('topics',i);
            await inspect(tag);
            assert.equal(await p.textContent('#question'), local.q);
            if ([728,358,1128].includes(width) && (
              mode === 200 || (mode === 'light' && lang === 'en') || (mode === 'dark' && lang === 'de')
            )) await capture(tag);
            assert.equal(await p.textContent('#description'), local.alt[0]);
            if (support && width < 700) {
              assert.ok(await p.evaluate(() =>
                document.getElementById('answers').getBoundingClientRect().bottom <=
                document.getElementById('inspect').getBoundingClientRect().top));
            }
            const first = await p.locator('#screen').getAttribute('src');
            await click('answers', i % 2);
            assert.equal(await p.textContent('#question'), local.result[0][0]);
            await inspect(tag + '-revealed');
            if (width === 358 && (mode === 'dark' || mode === 200) && lang === 'de') await capture(tag + '-result');
            if (width === 728) {
              for (let j = 0; j < 3; j++) {
                await click('steps',j);
                await inspect(tag + '-' + j);
                assert.equal(await p.textContent('#question'), local.result[j][0]);
                assert.equal(await p.textContent('#situation'), local.result[j][1]);
                const now = await p.locator('#screen').getAttribute('src');
                if (support && width === 728 && mode === 200) await capture(tag + '-step-' + j);
                assert.equal(first === now, j === 0);
                assert.equal(await p.locator('#screen').getAttribute('alt'), local.alt[j]);
              }
            }
            const selected = () => button('verdict',i).getAttribute('aria-pressed');
            if (await selected() === 'true') {
              await click('verdict', i);
              assert.equal(await selected(), 'false');
            }
            await click('verdict', i);
            assert.equal(await selected(), 'true');
            await click('back');
          }
        }
      }
    }
    await p.setViewportSize({width:320,height:568});
    await p.addStyleTag({content:'html {font-size:200% !important}'});
    await inspect('large type');
    await click('topics',0);
    await click('skip');
    await button('steps',2).press('Space');
    await visibleFocus(button('steps',2));
    await click('topics',2);
    await click('skip');
    await inspect('large type reveal');
    await capture('large');
    await click('next');
    await p.fill('textarea:first-of-type >> nth=0', 'Private check');
    await click('lang');
    assert.equal(await p.locator('textarea').first().inputValue(), 'Private check');
    await click('inspect');
    assert(await p.locator('dialog').isVisible());
    await p.keyboard.press('Escape');
    await p.waitForSelector('dialog', {state:'hidden'});
    await click('enlarge');
    await p.locator('#zoom').press('Enter');
    const before = await p.locator('dialog').evaluate(el => el.scrollLeft);
    await p.keyboard.press('ArrowRight');
    await p.waitForFunction(left => document.querySelector('dialog').scrollLeft > left, before);
    await click('zoom');
    assert(await p.locator('dialog').evaluate(el => el.scrollWidth === el.clientWidth));
    await click('exit');
    await p.waitForSelector('dialog', {state:'hidden'});
    const [download] = await Promise.all([p.waitForEvent('download'),click('download')]);
    assert.match(readFileSync(await download.path(), 'utf8'), /Private check/);
    await p.reload();
    assert.equal(await p.locator('textarea').first().inputValue(), '');
    await button('answers',1).focus();
    await p.keyboard.press('Enter');
    assert.equal(await p.locator('#question').evaluate(el => el.matches(':focus')), true);
    await click('back');
    await click('answers', 0);
    assert.ok((await p.textContent('#counter')).endsWith(dictionary.en.true));
    const first = await p.textContent('#entries small');
    assert.ok(first.includes(dictionary.en.stories[0].answers[1]));
    if (support) assert.ok(first.includes('200%'));
    await click('next');
    assert.equal(await button('topics',1).getAttribute('aria-pressed'),'true');
    assert.deepEqual(errors, []);
    console.log(name, views, 'layouts,', support ? 54 : 36, 'app screens, review notes, keyboard and zoom passed.');
  } finally {
    await client.close();
  }
}

(async () => {
  for (const engine of [chromium, webkit, firefox]) await run(engine);
})().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
