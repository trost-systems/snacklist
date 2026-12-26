// From repo root run node design/studio/review/check.cjs --frames --all
const assert = require('node:assert/strict');
const { mkdirSync, readFileSync } = require('node:fs');
const { join, resolve } = require('node:path');
const process = require('node:process');
const { pathToFileURL } = require('node:url');
const { chromium, webkit, firefox } = require('../../../e2e/node_modules/playwright');
const out = resolve(__dirname, '../out');
const frames = join(out, 'review-frames');
const path = join(out, 'market-review.html');
const url = pathToFileURL(path).href;
const names = ['lettering', 'theme', 'controls', 'story', 'kit'];
const widths = [288, 320, 358, 390, 599, 600, 601, 619, 620, 712, 1024];

async function ready(page) {
  const all = await page.locator('iframe').all();
  const frames = [];
  for (const host of all) {
    const frame = await (await host.elementHandle()).contentFrame();
    await frame.waitForFunction(() => document.readyState === 'complete' && globalThis.marketExample);
    await frame.evaluate(() => document.fonts.ready);
    await frame.waitForFunction(() =>
      Math.abs(innerHeight - document.body.getBoundingClientRect().height - 2) < 1.1
    );
    frames.push(frame);
  }
  return frames[0];
}

function inspect() {
  const failures = [];
  const root = document.documentElement;
  if (root.scrollWidth > innerWidth) failures.push(['overflow', root.scrollWidth, innerWidth]);
  for (
    const node of document.querySelectorAll(
      'button, summary, .choice, textarea, h1, h2, legend, strong, .choice span, .trip, section,.list input',
    )
  ) {
    const rect = node.getBoundingClientRect();
    if (!rect.width) continue;
    const target = node.matches('button,summary,.choice,.list input');
    const tooSmall = target && (rect.width < 47.9 || rect.height < 47.9);
    const cropped = rect.left < -.5 || rect.right > innerWidth + .5 ||
      node.scrollWidth > node.clientWidth + 1;
    if (tooSmall || cropped) {
      failures.push([
        node.tagName,
        node.textContent.slice(0, 40),
        rect.x,
        rect.width,
        rect.height,
        node.scrollWidth,
        node.clientWidth,
      ]);
    }
  }
  return failures;
}
async function checkView(page, id) {
  const child = await ready(page);
  const local = await page.evaluate(inspect);
  const inner = (await Promise.all(page.frames().slice(1).map((f) => f.evaluate(inspect)))).flat();
  assert.deepEqual({ local, inner }, { local: [], inner: [] }, id + ' ' + JSON.stringify({ local, inner }));
  return child;
}

async function layouts(page, capture) {
  let total = 0;
  for (const width of widths) {
    await page.setViewportSize({ width, height: 1180 });
    for (const mode of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme: mode, reducedMotion: 'reduce' });
      for (const [i, name] of names.entries()) {
        await page.locator('#step-' + i).tap();
        const id = [name, width, mode].join('-');
        await checkView(page, id);
        assert.equal(await page.locator('[aria-selected=true]').count(), 1);
        if (capture && [358, 712].includes(width)) {
          await page.mouse.move(0, 0);
          await page.screenshot({ path: join(frames, id + '.png'), fullPage: true });
        }
        total++;
      }
    }
  }
  return total;
}

async function interactions(page, capture) {
  const el = (q) => page.locator(q);
  const press = async (q) => await el(q).tap();
  const pick = async (i) => await el('#answers button').nth(i).tap();
  const step = async (i) => {
    await press('#step-' + i);
    return await ready(page);
  };
  await page.setViewportSize({ width: 358, height: 850 });
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  const lettering = await step(0);
  await lettering.locator('[data-view=header]').tap();
  await checkView(page, 'lettering in use');
  await press('#comments summary');
  const comment = 'Sprig <3. Keep the fruit. </script><b>Text only</b>';
  await el('#note').fill(comment);
  await pick(1);
  assert.equal(await el('#answers [aria-pressed=true]').count(), 0);
  await pick(1);
  await press('#next');
  const colour = await ready(page);
  for (const key of ['flavour=Berry', 'mode-pick=dark', 'lang=de', 'example=focus']) {
    await colour.locator('[data-' + key + ']').tap();
  }
  await colour.locator('summary').tap();
  await checkView(page, 'focus ratios');
  await press('#variants button:last-child');
  await colour.locator('figure[data-market=whole]').waitFor();
  assert.equal(await el('#quick-pick').getAttribute('aria-pressed'), 'true');
  await press('#quick-pick');
  assert.equal(await el('#answers [aria-pressed=true]').count(), 0);
  await pick(0);
  await colour.locator('figure[data-market=sign]').waitFor();
  assert.equal(await el('#quick-pick').textContent(), 'Picked A');
  await press('#next');
  await press('#variants button:last-child');
  const trip = el('[data-style=colour] .trip');
  assert.equal(await trip.getAttribute('lang'), 'de');
  assert.equal(await trip.getAttribute('data-mode'), 'dark');
  assert.equal(await trip.getAttribute('data-theme'), 'berry');
  assert.equal(await trip.getAttribute('data-market'), 'sign');
  await trip.locator('label').nth(1).tap();
  await trip.locator('input.radio').first().press('ArrowDown');
  await trip.locator('input.switch').press('Space');
  for (const fill of ['ink', 'colour']) {
    await press('#variants button:' + (fill === 'ink' ? 'first' : 'last') + '-child');
    const rows = el('[data-style=' + fill + '] .choice input');
    const values = await rows.evaluateAll((set) => set.map((field) => field.checked));
    assert.deepEqual(values, [true, true, false, true, false]);
    assert.equal(await rows.last().evaluate((n) => getComputedStyle(n, '::before').transitionDuration), '0s');
  }
  await press('#examples summary');
  await el('#examples img').evaluateAll((all) => Promise.all(all.map((img) => img.decode())));
  await checkView(page, 'Flutter captures');
  assert.equal(await el('#answers button:last-child').getAttribute('aria-pressed'), 'true');
  await press('#next');
  const story = await ready(page);
  assert.equal(await story.locator('[data-lang=de]').getAttribute('aria-pressed'), 'true');
  await press('#variants button:last-child');
  await press('#quick-pick');
  assert.equal(await el('#answers button:last-child').getAttribute('aria-pressed'), 'true');
  await press('#variants button:first-child');
  assert.equal(await el('#variants button:last-child').getAttribute('data-saved'), 'true');
  await press('#variants button:last-child');
  for (const place of ['x', 'site', 'paid', 'feed']) {
    await story.locator('[data-surface=' + place + ']').tap();
    await checkView(page, 'story ' + place);
  }
  await press('#next');
  const kit = await checkView(page, 'kit');
  assert.equal(await kit.locator('figure:visible').getAttribute('data-route'), 'b');
  assert.equal(await kit.locator('figure:visible').getAttribute('lang'), 'de');
  const list = page.frameLocator('#controls iframe');
  const sample = list.locator('figure:visible');
  assert.equal(await sample.getAttribute('data-market'), 'sign');
  assert.equal(await sample.locator('.list').getAttribute('data-fill'), 'colour');
  const oil = sample.locator('.added input');
  assert.equal(await oil.isChecked(), false);
  assert.equal(
    await sample.locator('.added small').textContent(),
    await kit.locator('figure:visible .result span').textContent(),
  );
  const notes = await el('#result').inputValue();
  assert(notes.includes(comment) && notes.includes('B · Sprig') && notes.includes('A · Sign only'));
  assert.equal(await el('#comments b').count(), 0);
  await press('#reading summary');
  for (const button of await el('.scales button').all()) {
    await button.tap();
    await el('#type-proof').evaluate((img) => img.decode());
    await checkView(page, 'scaled type');
  }
  await press('#reading summary');
  await oil.tap();
  assert.equal(await sample.locator('.store b').textContent(), '2');
  await press('#mix [data-theme-pick=Lemon]');
  await ready(page);
  assert.equal(await oil.isChecked(), true);
  assert.equal(await sample.getAttribute('data-theme'), 'lemon');
  await oil.press('Space');
  assert.equal(await sample.locator('.store b').textContent(), '3');
  // Exercise the blocked-clipboard path without touching the system clipboard.
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined })
  );
  await press('#copy');
  const selection = await el('#result').evaluate((n) => [n.selectionStart, n.selectionEnd, n.value.length]);
  assert.deepEqual(selection, [0, notes.length, notes.length]);
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: (text) => {
          if (text !== document.querySelector('#result').value) throw Error('wrong text');
          return Promise.resolve();
        },
      },
    })
  );
  await press('#copy');
  assert.match(await el('#copied').textContent(), /^Copied/);
  const again = await step(0);
  assert.equal(await el('#note').inputValue(), comment);
  assert.equal(await again.locator('[data-view=header]').getAttribute('aria-pressed'), 'true');
  await el('#step-0').press('ArrowRight');
  const second = await ready(page);
  assert.equal(await second.locator('[data-example=focus]').getAttribute('aria-pressed'), 'true');
  assert.equal(await second.locator('details[open]').count(), 1);
  assert.equal(await second.locator('[data-flavour=Lemon]').getAttribute('aria-pressed'), 'true');
  await el('#step-1').press('End');
  await ready(page);
  await el('#step-4').press('Home');
  await ready(page);
  assert.equal(await el('[aria-selected=true]').getAttribute('id'), 'step-0');
  if (capture) {
    await page.setViewportSize({ width: 712, height: 1140 });
    await step(2);
    await page.mouse.move(0, 0);
    await page.screenshot({ path: join(frames, 'controls-de-mixed.png'), fullPage: true });
  }
}

async function combinations(page) {
  const { signature } = await import('../lettering/signatures.mjs');
  await page.setViewportSize({ width: 712, height: 1080 });
  let last = [1, 1, 1, 0];
  for (let n = 0; n < 16; n++) {
    const picks = Array.from({ length: 4 }, (_, i) => (n >> i) & 1);
    for (const [i, item] of picks.entries()) {
      if (item === last[i]) continue;
      await page.locator('#step-' + i).click();
      await page.locator('#answers button').nth(item).click();
    }
    await page.locator('#step-4').click();
    const kit = await checkView(page, 'mix ' + n);
    const example = page.frameLocator('#controls iframe').locator('figure:visible');
    const logo = signature(picks[0] ? 'sprig' : 'market', 'horizontal-small');
    assert.equal(await kit.evaluate(() => globalThis.marketExample.brand), logo);
    assert.equal(await example.getAttribute('data-market'), picks[1] ? 'whole' : 'sign');
    assert.equal(await example.locator('.list').getAttribute('data-fill'), picks[2] ? 'colour' : 'ink');
    assert.equal(await example.locator('.added small').textContent(), 'Added by Mia');
    assert.equal(await example.locator('input:checked').count(), 0);
    assert.equal(await kit.locator('figure:visible').getAttribute('data-route'), picks[3] ? 'b' : 'a');
    assert(!(await page.locator('#result').inputValue()).includes('open'));
    last = picks;
  }
}
async function run(engine) {
  const browser = await engine.launch();
  const errors = [];
  const capture = engine === chromium && process.argv.includes('--frames');
  try {
    if (capture) mkdirSync(frames, { recursive: true });
    const page = await browser.newPage({ offline: true, hasTouch: true, deviceScaleFactor: 1 });
    page.setDefaultTimeout(7500);
    page.on('request', (req) => {
      if (/^https?:/.test(req.url())) errors.push(req.url());
    });
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 160));
    });
    page.on('pageerror', (e) => errors.push(e.message));
    const reset = async () => {
      await page.goto(url);
      await page.locator('#panel').waitFor();
      await page.evaluate(() => document.fonts.ready);
      assert.equal(await page.locator('#step-4').getAttribute('aria-selected'), 'true');
      const campaign = await checkView(page, 'selected design');
      assert.deepEqual((await page.locator('#result').inputValue()).split('\n'), [
        'Lettering — B · Sprig',
        'Theme — B · Whole list',
        'Controls — B · Colour',
        'Story — A · Last drop',
      ]);
      assert.equal(await campaign.locator('figure:visible').getAttribute('data-route'), 'a');
      const sample = page.frameLocator('#controls iframe').locator('figure:visible');
      assert.equal(await sample.getAttribute('data-market'), 'whole');
      assert.equal(await sample.locator('.list').getAttribute('data-fill'), 'colour');
      assert.equal(await sample.locator('input:checked').count(), 0);
    };
    await reset();
    const total = await layouts(page, capture);
    console.log(engine.name() + ': ' + total + ' page layouts, both colour schemes and 11 widths.');
    await interactions(page, capture);
    await reset();
    await combinations(page);
    assert.deepEqual(errors, []);
    console.log(
      engine.name() +
        ': all 16 combinations, notes, keyboard, taps, copy fallback, native captures and offline use passed.',
    );
  } finally {
    await browser.close();
  }
}
async function main() {
  assert(readFileSync(path, 'utf8').length < 512000);
  for (const engine of (process.argv.includes('--all') ? [chromium, firefox, webkit] : [chromium])) {
    await run(engine);
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
