const process = require('node:process');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { chromium, webkit, firefox } = require(process.env.SL_PW_PATH || '../../../../e2e/node_modules/playwright');
const url = pathToFileURL(path.resolve(__dirname, '../../out/market-journey.html')).href;
const shotPath = process.env.SL_SHOTS;
if (shotPath) fs.mkdirSync(shotPath, { recursive: true });
const start = async (engine) =>
  await engine.launch({ executablePath: process.env['SL_' + engine.name().toUpperCase()] || undefined });
const act = (a) => '[data-action="' + a + '"]';
const finishMotion = (p) =>
  p.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(document.getAnimations().map((anim) => anim.finished.catch(() => {})));
  });
// Every ingredient can be needed, already at home, or already on the list.
// Reach the states through the same controls a shopper would use.
async function combinations(p) {
  await p.goto(url);
  const total = await p.evaluate(() => {
    const menus = {
      toast: ['eggs', 'bread', 'tomatoes'],
      pizza: ['dough', 'tomatoes', 'cheese', 'basil'],
      pomodoro: ['pasta', 'tomatoes', 'oil', 'salt'],
      pancakes: ['banana', 'eggs', 'milk', 'flour'],
    };
    const groceries = {
      dough: 'Pizza dough',
      cheese: 'Mozzarella',
      banana: 'Bananas',
      oil: 'Olive oil',
      pasta: 'Spaghetti',
    };
    const get = (key) => document.querySelector('[data-action="' + key + '"]');
    const click = (key) => {
      const el = get(key);
      if (!el) throw Error('Missing button for ' + key);
      el.click();
    };
    let total = 0;
    for (const [recipe, ids] of Object.entries(menus)) {
      for (let mask = 0; mask < 3 ** ids.length; mask++) {
        const forState = (n) => ids.filter((_, i) => Math.floor(mask / 3 ** i) % 3 === n);
        const need = forState(0), have = forState(1), exists = forState(2);
        click('route:first');
        click('open');
        for (const id of exists) {
          click('search');
          document.getElementById('name').value = groceries[id] || id;
          document.getElementById('edit').requestSubmit();
        }
        click('save');
        click('meal');
        click('recipe:' + recipe);
        if (document.querySelectorAll('.existing').length !== exists.length) {
          throw Error('Existing ' + recipe + mask);
        }
        for (const id of have) click('have:' + id);
        if (need.length === 0) {
          if (get('preview') || get('plans') || get('keep')) throw Error('Everything covered ' + recipe + mask);
          click('leave');
        } else {
          click('preview');
          const shown = [...document.querySelectorAll('.receipt .added .item-name')].map((el) =>
            el.textContent.toLowerCase()
          );
          const expected = need.map((id) => (groceries[id] || id).toLowerCase());
          if (JSON.stringify(shown) !== JSON.stringify(expected)) throw Error('Proposed items ' + recipe + mask);
          if (get('plans')) throw Error('Premature offer ' + recipe + mask);
          click('keep');
          click('leave');
        }
        const actual = [...document.querySelectorAll('.live .check')].map((el) => el.dataset.action.slice(5))
          .sort();
        if (JSON.stringify(actual) !== JSON.stringify([...exists, ...need].sort())) {
          throw Error('Result ' + recipe + mask);
        }
        total++;
      }
    }
    return total;
  });
  assert.equal(total, 270);
  console.log(total + ' dinner combinations passed');
}
async function walk(engine, w, h, lang, mode, reduce, flavour) {
  const browser = await start(engine);
  const mark = [engine.name(), lang, mode, w].join('-');
  const errors = [];
  try {
    const p = await browser.newPage({
      viewport: { width: w, height: h },
      colorScheme: mode,
      reducedMotion: reduce ? 'reduce' : 'no-preference',
      hasTouch: true,
      locale: lang,
      deviceScaleFactor: 1,
    });
    p.setDefaultTimeout(5200);
    p.on('pageerror', (err) => errors.push(err.message));
    p.on('request', (req) => {
      if (/^https?:/.test(req.url())) errors.push('Connected to ' + req.url());
    });
    await p.addInitScript(() =>
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: (text) => {
            globalThis.copied = text;
            return Promise.resolve();
          },
        },
      })
    );
    await p.goto(url + '?lang=' + lang + '&mode=' + mode + '&theme=' + flavour);
    const tap = (key) => p.locator(act(key)).first().tap();
    const jump = async (name) => {
      if (await p.locator('#entry').isVisible()) await p.locator('#entry').selectOption(name);
      else await tap('route:' + name);
    };
    const screen = async (expected) =>
      assert.equal(await p.locator('#phone').getAttribute('data-scene'), expected, mark);
    const check = async (id, scene = id) => {
      await screen(scene);
      if (shotPath) await finishMotion(p);
      const issues = await p.evaluate(() => {
        const error = [];
        if (document.documentElement.scrollWidth > innerWidth + 1) error.push('page overflow');
        if (!document.fonts.check('700 18px Inter') || !document.fonts.check('800 32px Bric')) error.push('fonts');
        for (
          const el of document.querySelectorAll(
            'img, .cap, .inside, footer, button, .option, .row, .grocery, .scroll, #review, h1, .item, #dialog[open]',
          )
        ) {
          const r = el.getBoundingClientRect();
          if (!r.width || !r.height) continue;
          if (el.nodeName === 'IMG' && el.complete && !el.naturalWidth) error.push('missing art ' + el.className);
          if (el.clientWidth + 2 < el.scrollWidth) {
            error.push(
              el.tagName + '.' + el.className + ' overflow ' + el.clientWidth + ' vs ' + el.scrollWidth + ' ' +
                el.textContent.slice(0, 39),
            );
          }
          if (el.nodeName === 'BUTTON' && (r.height < 43 || r.width < (el.closest('#studio') ? 36 : 43))) {
            error.push('small target ' + el.dataset.action + ' ' + r.width + 'x' + r.height);
          }
        }
        if (matchMedia('(prefers-reduced-motion: reduce)').matches && document.getAnimations().length) {
          error.push('motion');
        }
        return error;
      });
      const targets = {
        welcome: 'open',
        proof: '.added',
        result: 'compat',
        link: 'copy',
        eggs: 'have:bread',
        pantry: 'have:salt',
      };
      const target = targets[id];
      if (target) {
        const selector = target.startsWith('.') ? target : act(target);
        const visible = await p.locator('#phone ' + selector).first().evaluate((el) => {
          const b = el.getBoundingClientRect(), v = el.closest('.scroll').getBoundingClientRect();
          return b.top >= v.top - 1 && b.bottom <= v.bottom + 1;
        });
        if (!visible) issues.push(target + ' outside the initial scrolling area');
      }
      if (issues.length) errors.push([mark, id, ...issues]);
      if (shotPath) {
        await p.screenshot({
          path: path.join(shotPath, mark + '-' + id + '.png'),
          fullPage: true,
          animations: 'disabled',
        });
      }
    };
    const count = (selector) => p.locator('#view ' + selector).count();
    await check('welcome');
    await tap('open');
    await check('pick');
    await tap('add:oil');
    await tap('add:paste');
    await tap('delete:paste');
    await check('draft', 'pick');
    await tap('save');
    await check('list');
    await tap('meal');
    await check('meal');
    await tap('recipe:pomodoro');
    await check('pantry');
    assert.equal(await count('.existing'), 1);
    await tap('have:pasta');
    await tap('have:salt');
    await check('two', 'pantry');
    await tap('preview');
    await check('proof');
    assert.equal(await count('.receipt .grocery'), 1);
    assert.ok((await p.locator('.aside-note').textContent()).includes(lang === 'de' ? 'Olivenöl' : 'Olive oil'));
    assert.equal(await count('.added'), 1);
    await tap('back');
    await tap('have:tomatoes');
    assert.equal(await count(act('preview')), 0);
    await check('covered', 'pantry');
    await tap('back');
    await tap('recipe:pizza');
    await tap('have:basil');
    await tap('preview');
    await check('pizza', 'proof');
    assert.equal(await count('.added'), 3);
    await tap('keep');
    await check('result');
    assert.ok((await p.locator('.aside-note').textContent()).includes(lang === 'de' ? 'Olivenöl' : 'Olive oil'));
    assert.equal(await p.locator('#ann').textContent(), '');
    await tap('compat');
    await check('link');
    await tap('copy');
    const question = await p.locator('#question').textContent();
    assert.equal(await p.evaluate(() => globalThis.copied), question);
    // The prompt should contain exactly one complete, copyable server address.
    const addresses = question.split(/\s+/).filter((word) => URL.canParse(word));
    assert.deepEqual(addresses, ['https://mcp.snacklist.app']);
    await tap('plans');
    await check('offer');
    await tap('details');
    await check('details', 'offer');
    await tap('cancel');
    await tap('lifetime');
    await check('lifetime', 'offer');
    assert.equal(await count(act('details')), 0);
    assert.ok((await p.locator(act('buy')).textContent()).includes('149'));
    await tap('buy');
    await check('handoff');
    await tap('back');
    await tap('yearly');
    await tap('leave');
    await check('kept', 'list');
    assert.equal(await count('.live'), 4);
    await tap('tick:oil');
    await check('tick', 'list');
    await tap('undo');
    assert.equal(await count('.checked'), 0);
    await jump('dinner');
    await tap('recipe:toast');
    await tap('have:eggs');
    await check('eggs', 'pantry');
    await tap('preview');
    await check('toast', 'proof');
    assert.equal(await count('.added'), 2);
    await tap('leave');
    await check('unchanged', 'list');
    assert.equal(await count('.live'), 1);
    await jump('first');
    await tap('open');
    await tap('add:paste');
    await tap('save');
    await check('toothpaste', 'list');
    assert.equal(await count(act('meal')), 0);
    await tap('voice');
    await check('voice');
    assert.match(await p.locator('.voice-phrase').textContent(), /Alexa.*(Zahnpasta|toothpaste)/);
    await tap('iphone');
    await check('iphone', 'voice');
    assert.match(await p.locator('.voice-phrase').textContent(), /Siri.*(Zahnpasta|toothpaste)/);
    await tap('leave');
    await screen('list');
    assert.equal(await count('.live'), 1);
    assert.equal(await count(act('plans')), 0);
    await jump('invited');
    await check('invite');
    await tap('join');
    await check('joined', 'list');
    assert.equal(await count(act('plans')), 0);
    assert.equal(await count('.choice'), 0);
    await tap('alex');
    await check('alex', 'list');
    await jump('first');
    await tap('open');
    await tap('search');
    await p.locator('#name').fill('Tomatoes');
    await check('typing', 'pick');
    await tap('submit');
    await tap('search');
    await p.locator('#name').fill('Tomaten');
    await tap('existing:tomatoes');
    assert.equal(await count('.first'), 1);
    await tap('save');
    await tap('edit:tomatoes');
    const custom = 'It’s <b>my & "item"</b>';
    await p.locator('#name').fill(custom);
    await p.locator('#edit button[type=submit]').tap();
    assert.equal(await p.locator('.item-name').textContent(), custom);
    await tap('share');
    await check('share');
    await tap('accept');
    await screen('list');
    await tap('options');
    await tap('rename');
    await p.locator('#name').fill('Our shopping');
    await p.locator('#name').press('Enter');
    assert.equal(await p.locator('.cap strong').textContent(), 'Our shopping');
    await tap('mode');
    await tap('lang');
    assert.equal(await p.locator('.item-name').textContent(), custom);
    await tap('reset');
    await screen('welcome');
    await tap('open');
    await tap('save');
    await check('empty', 'list');
    await tap('dismiss');
    await tap('search');
    await p.locator('#name').fill('Diet Cola');
    await p.locator('#name').press('Enter');
    assert.equal(await p.locator('.item-name').textContent(), 'Diet Cola');
    await p.locator('#flavour').selectOption('Lemon');
    assert.equal(await p.locator('#phone').getAttribute('data-flavour'), 'Lemon');
    await tap('options');
    await tap('meal');
    await tap('recipe:pancakes');
    await tap('preview');
    await tap('keep');
    await tap('plans');
    await tap('compat');
    await tap('leave');
    assert.equal(await count('.live'), 5);
    if (engine === chromium && w === 728) await combinations(p);
  } finally {
    await browser.close();
  }
  if (errors.length) {
    console.error(errors);
    throw Error(mark + ' failed');
  }
  console.log(mark + ' passed');
}
(async () => {
  const cases = [
    [chromium, 728, 820, 'en', 'light', false, 'Pickle'],
    [chromium, 358, 740, 'de', 'dark', true, 'Berry'],
    [webkit, 390, 844, 'en', 'light', true, 'Pickle'],
    [webkit, 320, 568, 'de', 'light', true, 'Lemon'],
    [firefox, 412, 850, 'de', 'dark', true, 'Tomato'],
  ];
  let failed = 0;
  for (const [i, args] of cases.entries()) {
    if (process.env.SL_CASES && !process.env.SL_CASES.split(',').includes(String(i))) continue;
    try {
      await walk(...args);
    } catch (e) {
      console.error(e);
      failed++;
    }
  }
  if (failed) process.exitCode = 1;
})();
