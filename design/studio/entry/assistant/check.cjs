// Real touch and keyboard interactions on the two self-contained review files.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const process = require('node:process');
const { pathToFileURL } = require('node:url');
const { chromium, webkit, firefox } = require('../../../../e2e/node_modules/playwright');
const shots = process.env.SL_SHOTS;
if (shots) fs.mkdirSync(shots, { recursive: true });

async function ready(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map(img => img.decode()));
    await Promise.all(document.getAnimations().map(anim => anim.finished.catch(() => {})));
  });
}

function layout() {
  const issues = [];
  if (document.documentElement.scrollWidth > innerWidth + 1) issues.push('horizontal overflow');
  const box = document.getElementById('phone').getBoundingClientRect();
  for (const el of document.querySelectorAll('button,select,input,summary,.scroll,.inner,footer,header')) {
    if (!el.getClientRects().length) continue;
    const rect = el.getBoundingClientRect();
    const id = el.dataset.do || el.id || el.tagName;
    if (el.scrollWidth > el.clientWidth + 1 && el.tagName !== 'INPUT') issues.push(id + ' text clipped');
    if (el.closest('#phone') && (rect.left < box.left - 1 || rect.right > box.right + 1)) issues.push(id + ' outside');
    if (el.matches('button,input,summary,select')) {
      const expected = el.classList.contains('hit') ? 47.8 * box.width / 358 : el.closest('#phone') && el.tagName === 'BUTTON' ? 47.8 : 43.9;
      if (Math.min(rect.height, rect.width) < expected) issues.push(id + ' small target');
      if (el.tagName === 'BUTTON' && !(el.innerText.trim() || el.getAttribute('aria-label'))) issues.push('no label ' + id);
    }
  }
  return issues;
}

async function check(engine, compact) {
  const file = 'market-assistant' + (compact ? '-inline' : '') + '.html';
  const browser = await engine.launch();
  const errors = [];
  let checked = 0;
  try {
    const page = await browser.newPage({ offline: true, hasTouch: true, reducedMotion: 'reduce', viewport: {width: 728, height: 900} });
    page.on('pageerror', err => errors.push(err.message));
    page.on('request', req => { if (/^https?:/.test(req.url())) errors.push(req.url()); });
    page.setDefaultTimeout(5000);
    await page.goto(pathToFileURL(path.resolve(__dirname, '../../out', file)).href);
    const screen = page.locator('#phone');
    const target = id => page.locator('[data-do="' + id + '"]');
    const items = () => page.locator('.grocery span').allTextContents();
    const select = id => page.selectOption('#sample', id);
    const checkState = async step => {
      assert.equal(await screen.getAttribute('data-page'), step);
      await ready(page);
      const failures = await page.evaluate(layout);
      assert.deepEqual(failures, [], [file, engine.name(), page.viewportSize().width, step, ...failures].join(' · '));
      checked++;
    };
    const settled = () => page.waitForFunction(() => !document.getElementById('phone').hasAttribute('data-settling'));
    const tap = async (id, step) => {
      if (!['route-a','route-b','restart','plans','en','de'].includes(id)) await settled();
      await target(id).tap();
      if (step) await checkState(step);
    };
    const capture = async (id, whole = false) => {
      if (!shots || engine !== chromium || !compact) return;
      await ready(page);
      const out = path.join(shots, id + '.png');
      if (whole) await page.screenshot({path:out,fullPage:true});
      else await screen.screenshot({path:out});
    };

    await checkState('request');
    await capture('01-choose', true);
    await tap('route-a', 'setup');
    await capture('01-after', true);
    await capture('a');
    // Use real pointer coordinates so a second press can land on the action
    // under the disappearing one, just as a fast double tap on a phone can.
    const twice = async (id, expected) => {
      await settled();
      const bounds = await target(id).boundingBox();
      await page.mouse.dblclick(bounds.x + bounds.width/2, bounds.y + bounds.height/2, {delay:80});
      await settled();
      await checkState(expected);
    };
    await twice('request', 'request');
    await twice('review', 'review');
    await capture('one-review');
    await tap('allow', 'chat');
    await twice('ask', 'reply');
    await tap('route-a');
    await tap('plans', 'plans');
    await capture('yearly');
    await tap('switch', 'plans');
    await capture('life');
    await tap('free', 'list');
    assert.equal(await target('setup').count(), 0);
    await tap('plans');
    await tap('buy', 'setup');
    await tap('manual', 'manual');
    await page.locator('summary').tap();
    assert.equal(await page.locator('code').innerText(), 'https://mcp.snacklist.app');
    await capture('manual');
    await tap('request', 'request');
    await tap('review', 'review');
    await tap('back', 'request');
    await page.keyboard.press('Escape');
    await checkState('manual');
    await tap('back', 'setup');
    await tap('request', 'request');
    await capture('allow');
    await tap('deny', 'denied');
    await capture('deny');
    await tap('list', 'list');
    assert.deepEqual(await items(), ['Tomatoes', 'Olive oil']);
    await tap('more', 'more');
    await tap('access', 'access');
    await tap('setup', 'setup');
    await tap('back', 'access');

    await select('waiting');
    await tap('confirm', 'list');
    await tap('list');
    await tap('fold', 'list');
    assert.equal(await target('fold').getAttribute('aria-expanded'), 'false');
    assert.deepEqual(await items(), []);
    await tap('fold', 'list');
    assert.deepEqual(await items(), ['Tomatoes', 'Olive oil']);
    await tap('dismiss', 'list');
    assert.equal(await target('setup').count(), 0);
    await tap('more', 'more');
    await tap('access', 'access');
    await tap('setup', 'setup');
    await tap('request', 'request');
    await tap('review', 'review');
    await tap('allow', 'chat');
    await capture('chat');
    await tap('ask', 'reply');
    await capture('ask');
    assert.equal(await page.locator('.ingredient').count(), 2);
    await tap('ingredient-basil');
    assert.equal(await target('add').innerText(), 'Add 1 item');
    await tap('ingredient-cheese');
    assert.equal(await target('add').count(), 0);
    await tap('ingredient-cheese');
    await tap('ingredient-basil');
    await tap('add', 'list');
    await capture('added');
    assert.deepEqual(await items(), ['Mozzarella', 'Basil', 'Tomatoes', 'Olive oil']);
    assert.equal(await page.locator('.notice span').innerText(), '2 items added by Example AI');
    await tap('de');
    assert.equal(await page.locator('.notice span').innerText(), '2 Artikel von Example AI hinzugefügt');
    await tap('en');
    await tap('undo', 'list');
    assert.deepEqual(await items(), ['Tomatoes', 'Olive oil']);
    await tap('more');
    await tap('access', 'access');
    await capture('connected');
    await tap('confirm-disconnect', 'disconnect');
    await tap('access', 'access');
    await tap('confirm-disconnect');
    await tap('disconnect', 'access');
    assert.equal(await target('confirm-disconnect').count(), 0);
    await tap('back');
    await tap('list');
    assert.deepEqual(await items(), ['Tomatoes', 'Olive oil']);

    await select('waiting');
    await checkState('list');
    await capture('waiting');
    assert.equal(await target('setup').count(), 0);
    await page.fill('#quick input', 'Bread');
    await page.locator('#quick input').press('Enter');
    await tap('confirm', 'list');
    assert.deepEqual(await items(), ['Bread', 'Tomatoes', 'Olive oil']);
    await tap('setup');
    await tap('back', 'list');
    await page.fill('#quick input', 'bread');
    await page.locator('#quick input').press('Enter');
    assert.equal((await items()).length, 3);

    await select('linked');
    await tap('setup', 'chat');
    await tap('pizza');
    await tap('ask');
    await tap('add', 'list');
    assert.deepEqual(await items(), ['Pizza dough', 'Mozzarella', 'Basil', 'Tomatoes', 'Olive oil']);
    await tap('tick-basil');
    assert.equal((await items()).length, 4);
    await tap('undo');
    assert.equal((await items()).length, 5);

    await tap('route-b', 'request');
    await capture('choose');
    assert.ok(await target('review').isDisabled());
    await tap('choose-cabin', 'request');
    await tap('review', 'review');
    await tap('allow', 'chat');
    await tap('ask');
    assert.deepEqual(await page.locator('.ingredient span').allTextContents(), ['Tomatoes','Olive oil','Basil']);
    await tap('add', 'list');
    assert.deepEqual(await items(), ['Tomatoes','Olive oil','Basil','Mozzarella','Bread']);
    await tap('switch-list', 'lists');
    await tap('shop-home', 'list');
    assert.deepEqual(await items(), ['Tomatoes', 'Olive oil']);
    await tap('more');
    await tap('access');
    await tap('setup');
    await tap('ask');
    assert.equal(await target('add').count(), 0);
    await tap('chat');
    await tap('pizza');
    await tap('ask');
    await tap('add');
    assert.deepEqual(await items(), ['Pizza dough','Tomatoes','Olive oil','Basil','Mozzarella','Bread']);
    await tap('switch-list');
    await tap('shop-home');
    assert.deepEqual(await items(), ['Tomatoes', 'Olive oil']);

    // Selecting every existing row is still a snapshot. Later memberships
    // are visible in Snacklist only, and creation is a separate choice.
    await select('several');
    await tap('choose-home');
    await tap('choose-cabin');
    await tap('choose-gifts');
    await tap('create');
    await tap('review', 'review');
    assert.equal(await page.locator('.access-name').count(), 3);
    await tap('back', 'request');
    assert.equal(await target('create').getAttribute('aria-checked'), 'false');
    await tap('review');
    await tap('allow', 'destinations');
    await tap('join-later', 'destinations');
    assert.equal(await target('target-later').count(), 0);
    assert.equal(await target('new-list').count(), 0);
    await capture('snapshot', true);
    await tap('target-cabin', 'chat');
    assert.equal(await target('new-list').count(), 0);
    await tap('destinations');
    assert.equal(await target('rename').count(), 0);
    await tap('back', 'chat');
    await tap('list');
    await tap('switch-list', 'lists');
    assert.equal(await target('shop-later').count(), 1);
    await tap('shop-later', 'list');
    assert.deepEqual(await items(), ['Olive oil', 'Milk']);

    // The creation grant grows by the list this connection created. The
    // title and initial items are saved together. Undo affects only items.
    await select('several');
    await tap('choose-home');
    await tap('choose-cabin');
    await capture('choose-two');
    await tap('review', 'review');
    await capture('review-two');
    await tap('allow', 'destinations');
    await capture('destinations');
    assert.equal(await target('target-gifts').count(), 0);
    await tap('new-list', 'new');
    await page.fill('#title-field', '   ');
    assert.ok(await target('submit-name').isDisabled());
    await page.fill('#title-field', 'Friday & friends');
    await capture('new');
    await tap('submit-name', 'reply');
    assert.equal(await page.locator('.ingredient').count(), 4);
    await tap('back', 'new');
    assert.equal(await page.inputValue('#title-field'), 'Friday & friends');
    await page.press('#title-field', 'Enter');
    await checkState('reply');
    await tap('ingredient-oil');
    await capture('new-review');
    await tap('add', 'list');
    await capture('created');
    assert.deepEqual(await items(), ['Tomatoes', 'Mozzarella', 'Basil']);
    assert.equal(await target('switch-list').innerText(), 'Friday & friends');
    await tap('undo', 'list');
    assert.deepEqual(await items(), []);
    await tap('join-later');
    await tap('inspect', 'access');
    assert.equal(await page.locator('.access-name').count(), 3);
    assert.ok(!(await screen.innerText()).includes('Shared dinner'));
    await capture('created-access', true);
    await tap('setup');
    await tap('destinations', 'destinations');
    assert.equal(await target('target-later').count(), 0);
    await tap('rename', 'rename');
    assert.ok(await target('submit-name').isDisabled());
    await page.fill('#title-field', 'Friday <b> & "friends"');
    await tap('submit-name', 'chat');
    assert.equal(await target('destinations').innerText(), 'Friday <b> & "friends"');
    await capture('renamed');
    await tap('list');
    await tap('switch-list', 'lists');
    assert.equal(await target('shop-later').count(), 1);
    await tap('shop-home', 'list');
    assert.deepEqual(await items(), ['Tomatoes', 'Olive oil']);

    // Only the explicit future-lists option follows a later invitation.
    await select('several');
    await target('selected-only').press('ArrowDown');
    assert.equal(await target('all').getAttribute('aria-checked'), 'true');
    await capture('future');
    await tap('review', 'review');
    await capture('review-future');
    assert.ok((await screen.innerText()).includes('shared lists'));
    await tap('allow', 'destinations');
    await tap('join-later');
    await capture('joined', true);
    await tap('target-later', 'chat');
    await tap('ask', 'reply');
    assert.deepEqual(await page.locator('.ingredient span').allTextContents(), ['Tomatoes','Mozzarella','Basil']);
    await tap('add', 'list');
    await tap('inspect', 'access');
    assert.equal(await page.locator('.access-name').count(), 4);
    await capture('all-access');
    await tap('confirm-disconnect');
    await tap('disconnect', 'access');
    await tap('setup');
    await tap('request');
    assert.equal(await target('all').getAttribute('aria-checked'), 'false');
    assert.ok(await target('review').isDisabled());
    await tap('choose-later');
    await tap('review');
    await tap('deny', 'denied');
    await tap('list');
    assert.deepEqual(await items(), ['Tomatoes','Mozzarella','Basil','Olive oil','Milk']);

    // Empty private lists have no groceries to undo and the original list
    // stays where it was. Names may be up to 60 characters.
    await select('fresh');
    await tap('request');
    await tap('review');
    await tap('allow');
    await tap('new-list');
    const longTitle = 'a'.repeat(60);
    await page.fill('#title-field', longTitle);
    await tap('submit-name', 'reply');
    for (const id of ['tomatoes','oil','cheese','basil']) await tap('ingredient-' + id);
    assert.equal(await target('add').innerText(), 'Create empty list');
    await tap('add', 'list');
    assert.equal(await target('undo').count(), 0);
    assert.equal(await target('switch-list').innerText(), longTitle);
    await tap('switch-list', 'lists');
    await tap('shop-home');
    assert.deepEqual(await items(), ['Tomatoes', 'Olive oil']);

    await select('fresh');
    await target('route-a').press('Enter');
    await target('request').press('Space');
    await checkState('request');
    await page.keyboard.press('Escape');
    await checkState('setup');

    const n = await page.locator('#palette option').count();
    assert.equal(n, compact ? 2 : 8);
    for (let id = 0; id < n; id++) {
      await page.selectOption('#palette', String(id));
      await tap('plans', 'plans');
      await tap('switch', 'plans');
      await tap('buy', 'setup');
      await tap('request', 'request');
      await tap('review', 'review');
      await tap('allow', 'chat');
      await tap('ask', 'reply');
      await tap('add', 'list');
    }
    await page.selectOption('#palette', '1');
    await tap('de');
    for (const width of [240, 280, 320, 358, 390, 654, 655, 728, 1152]) {
      await page.setViewportSize({width,height:width < 358 ? 568 : 844});
      await tap('route-a', 'setup');
      if (width === 320) await capture('de-a');
      await tap('route-b', 'request');
      if (width === 320) await capture('de-two');
      await tap('choose-home');
      await tap('review', 'review');
      if (width === 320) await capture('de-review');
      await tap('allow', 'chat');
      await tap('pizza');
      await tap('ask', 'reply');
      await tap('add', 'list');
      if (width === 320) await capture('de-list');
      await select('fresh');
      await tap('back', 'list');
      await tap('more', 'more');
      await tap('access', 'access');
      await tap('setup');
      await tap('manual', 'manual');
    }
    for (const [width, height] of [[320,568],[358,700],[390,844]]) {
      await page.setViewportSize({width,height});
      await select('fresh');
      await tap('route-a', 'setup');
      await tap('en');
      await tap('request', 'request');
      const box = await target('deny').boundingBox();
      assert.ok(box.y + box.height <= height, 'Deny must stay on the phone');
      const create = await target('create').boundingBox();
      if (width >= 358) assert.ok(create.y + create.height <= box.y + 3, 'Creation must be visible');
      await tap('de');
      await tap('route-b', 'request');
      const pick = await target('choose-home').boundingBox();
      assert.ok(pick.y >= 0 && pick.y + pick.height <= height, 'Bring first list into view');
      const top = await page.locator('.scroll').evaluate(el => el.scrollTop);
      assert.equal(top, 0);
      await tap('choose-cabin', 'request');
      await tap('create');
      await tap('review', 'review');
      await target('allow').scrollIntoViewIfNeeded();
      const last = await target('allow').boundingBox();
      assert.ok(last.y + last.height <= height + 1, 'Allow must be reachable');
      await capture('viewport-' + width, true);
    }
    await page.setViewportSize({width:358,height:780});
    await page.emulateMedia({reducedMotion:'no-preference',colorScheme:'dark'});
    await select('fresh');
    await tap('en');
    await tap('route-a','setup');
    await twice('request','request');
    await twice('review','review');
    await tap('allow','chat');
    await twice('ask','reply');
    await tap('add','list');
    await capture('berry-list');
    // Seek to the last frame before the browser delivers the finish callback.
    // The old rows must remain invisible under the groceries moving up.
    const checkExit = async (id, count) => {
      const recorded = await page.evaluateHandle(() => []);
      await page.evaluate(values => {
        document.addEventListener('click', () => {
          for (const row of document.querySelectorAll('.ghost')) {
            const [fade] = row.getAnimations();
            fade.pause();
            fade.currentTime = fade.effect.getComputedTiming().endTime;
            values.push(getComputedStyle(row).opacity);
            fade.finish();
          }
        }, {once: true});
      }, recorded);
      await tap(id, 'list');
      assert.deepEqual(await recorded.jsonValue(), Array(count).fill('0'));
      await recorded.dispose();
    };
    await checkExit('undo', 2);
    assert.deepEqual(await items(), ['Tomatoes', 'Olive oil']);
    await checkExit('tick-tomatoes', 1);
    assert.deepEqual(await items(), ['Olive oil']);
    await tap('undo', 'list');
    assert.deepEqual(await items(), ['Tomatoes', 'Olive oil']);
    await select('linked');
    await tap('route-a', 'setup');
    await select('waiting');
    await tap('route-b', 'request');
    await tap('route-a', 'setup');
    assert.equal(await target('request').count(), 1);
    if (compact && process.argv.includes('--native')) {
      await page.goto(pathToFileURL(path.resolve(__dirname, '../../out/market-assistant-flutter.html')).href);
      await ready(page);
      const tabs = page.locator('nav button');
      const sizes = page.locator('#sizes button');
      const language = page.locator('#language');
      const create = page.locator('input');
      const visible = page.locator('section:visible');
      assert.equal(await tabs.count(), 5);
      assert.equal(await sizes.count(), 3);
      for (const width of [320, 740]) {
        await page.setViewportSize({width,height:780});
        const verify = async (id, showCheckbox = false) => {
          assert.equal(await visible.getAttribute('id'), id);
          assert.equal(await visible.locator('img').count(), 2);
          assert.equal(await create.isVisible(), showCheckbox);
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
          for (const img of await visible.locator('img').all()) {
            const small = id.startsWith('small-');
            const permission = /^(one|two|three|future)-/.test(id);
            const size = await img.evaluate(el=>[el.naturalWidth, el.naturalHeight]);
            assert.deepEqual(size, small ? [960,1704] : [1074, permission ? 2157 : 2097]);
          }
          checked++;
        };
        for (const lang of ['en', 'de']) {
          await tabs.first().tap();
          for (const [i,key] of ['setup','small','large'].entries()) {
            await sizes.nth(i).tap();
            assert.equal(await sizes.nth(i).getAttribute('aria-pressed'),'true');
            await verify(key + '-' + lang);
          }
          await tabs.nth(1).tap();
          await verify('one-create-' + lang, true);
          await create.press('Space');
          for (const [i,key] of [[1,'one'],[2,'two'],[3,'three'],[4,'future'],[3,'three']]) {
            await tabs.nth(i).tap();
            assert.equal(await tabs.nth(i).getAttribute('aria-pressed'), 'true');
            assert.equal(await sizes.first().isVisible(), false);
            await verify(key + (i === 4 ? '-' : '-only-') + lang, i !== 4);
          }
          if (width === 320) {
            await visible.locator('a').first().tap();
            assert.equal(await page.evaluate(() => location.hash), '#three-only-' + lang + '-second');
            await visible.locator('a').last().tap();
            assert.equal(await page.evaluate(() => location.hash), '#actions');
          }
          const next = lang === 'en' ? 'de' : 'en';
          await language.tap();
          await verify('three-only-' + next, true);
          await create.tap();
          await verify('three-create-' + next, true);
          await tabs.nth(2).tap();
          await verify('two-create-' + next, true);
        }
      }
    }
    assert.deepEqual(errors, []);
    console.log(engine.name(),file,checked,'layout checks. Journeys, scope, undo and keyboard passed.');
  } finally { await browser.close(); }
}

(async()=>{
  if (process.argv.includes('--quick')) return check(chromium, true);
  await Promise.all([chromium, webkit, firefox].map(async engine => {
    await check(engine, true);
    await check(engine, false);
  }));
})().catch(err=>{console.error(err); process.exitCode = 1;});
