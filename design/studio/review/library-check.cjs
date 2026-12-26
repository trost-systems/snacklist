// Check downloads against the same files that go into the portable handoff.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { join, resolve } = require('node:path');
const process = require('node:process');
const { pathToFileURL } = require('node:url');
const { chromium, firefox, webkit } = require('../../../e2e/node_modules/playwright');
const root = resolve(__dirname, '../out');
const directory = join(root, 'review-frames');
const read = (name) => fs.readFileSync(join(root, name), 'utf8');

function gallery() {
  const failures = [];
  if (document.documentElement.scrollWidth > innerWidth) failures.push('viewport');
  function fail(name, item) {
    failures.push([innerWidth, name, item]);
  }
  for (
    const node of document.querySelectorAll('a,select,summary,.paints>div,#specimen>div,dt,dd,#theme-example')
  ) {
    const box = node.getBoundingClientRect();
    const item = node.outerHTML.slice(0, 66);
    if (node.closest('[hidden]')) continue;
    if (box.left < -.5 || box.right > innerWidth + .5 || node.scrollWidth > node.clientWidth + 1) {
      fail('clipped', item);
    }
    if (node.matches('a,select,summary') && Math.min(box.width, box.height) < 47.9) fail('small', item);
  }
  for (const node of document.querySelectorAll('#specimen > div > :last-child')) {
    const key = node.className.replace('market-type-', '');
    const expected = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) *
      library.scale[key].px / 16;
    if (Math.abs(Number.parseFloat(getComputedStyle(node).fontSize) - expected) > .01) fail('type size', key);
    const range = document.createRange();
    range.selectNodeContents(node);
    const rects = [...range.getClientRects()];
    if (rects.some((b) => b.left < 0 || b.right > innerWidth)) fail('type', node.className);
  }
  return failures;
}
async function downloads() {
  const one = (selector) => document.querySelector(selector);
  const links = {};
  const problems = [];
  const set = (selector, value) => {
    const target = one(selector);
    target.value = value;
    target.dispatchEvent(new Event('change'));
  };
  async function check(anchor) {
    const src = anchor.getAttribute('href');
    if (!src.startsWith('data:') || !anchor.download.startsWith('snacklist-')) {
      throw Error('missing download');
    }
    const text = decodeURIComponent(src.slice(src.indexOf(',') + 1));
    links[anchor.download] = text;
    if (anchor.download.endsWith('.svg')) {
      const img = new Image();
      img.src = src;
      await img.decode();
      if (img.naturalWidth === 0 || img.naturalHeight === 0) problems.push(anchor.download);
    }
  }
  for (const family of Array.from(one('#family').options, (o) => o.value)) {
    set('#family', family);
    for (const placement of one('#placement').options) {
      set('#placement', placement.value);
      for (const finish of Array.from(one('#finish').options, (o) => o.value)) {
        set('#finish', finish);
        await check(one('#save-logo'));
        const svg = one('#mark-image svg').getBoundingClientRect();
        if (['tab', 'apple-small'].includes(placement.value) && svg.width !== 16) {
          problems.push('wrong tab size');
        }
        const stage = one('.stage').getBoundingClientRect();
        if (
          svg.top < stage.top || svg.left < stage.left || svg.right > stage.right || svg.bottom > stage.bottom
        ) {
          problems.push(placement.value + ' cropped');
        }
      }
    }
  }
  for (const a of document.querySelectorAll('#art a')) await check(a);
  for (const option of one('#theme').options) {
    set('#theme', option.value);
    for (const mode of ['light', 'dark']) {
      set('#mode', mode);
      for (const choice of Array.from(one('#extent').options, (o) => o.value)) {
        set('#extent', choice);
        await check(one('#save-theme'));
        if (document.querySelectorAll('dt').length !== 20) problems.push('role count');
        for (const row of document.querySelectorAll('dt')) {
          const [name, value] = row.querySelectorAll('code');
          const rendered = getComputedStyle(one('#theme-example')).getPropertyValue(name.textContent).trim();
          if (rendered !== value.textContent || !row.nextElementSibling.textContent) {
            problems.push('wrong role');
          }
        }
      }
    }
  }
  return { links, problems };
}

async function run(engine, selected) {
  const name = selected ? 'sprig' : 'market-library';
  const url = pathToFileURL(join(root, name + '.html')).href;
  const { stylesheet, buildPalettes } = await import('../colour/palette.mjs');
  const { libraryArt } = await import('./product-art.mjs');
  const originals = libraryArt();
  // Sprig ships a portable selection. Each product in that kit must be
  // identical to its master and have a checked tile in the app.
  const { catalogue } = await import('../products/catalogue.mjs');
  const { checkedSheet } = await import('../products/fingerprint.mjs');
  const shipped = Object.keys(originals).filter(key => key.startsWith('groceries/'));
  assert.ok(shipped.includes('groceries/bag.svg'));
  assert.equal(shipped.length, 16);
  for (const key of shipped) {
    if (key === 'groceries/bag.svg') continue;
    const name = key.slice('groceries/'.length, -4);
    const id = name === 'tomato' ? 'tomatoes' : name;
    assert.equal(catalogue.find(p => p.id === id)?.svg, originals[key], 'Product master ' + id);
    checkedSheet(id);
  }
  const expected = {};
  for (const folder of ['market', 'sprig', 'symbol']) {
    if (selected && folder === 'market') continue;
    const dir = join(root, 'lettering', folder);
    for (const file of fs.readdirSync(dir).filter((name) => name.endsWith('.svg'))) {
      expected['snacklist-' + folder + '-' + file] = read('lettering/' + folder + '/' + file);
    }
  }
  for (const [name, svg] of Object.entries(originals)) expected['snacklist-' + name.replace('/', '-')] = svg;
  for (const name of ['last-drop', 'dinner']) {
    expected['snacklist-scenes-' + name + '.svg'] = read('campaign-review/' + name + '.svg');
  }
  for (const set of buildPalettes().entries) {
    if (selected && set.approach !== 'whole') continue;
    const id = [set.approach, set.theme.toLowerCase(), set.mode].join('-');
    expected['snacklist-' + id + '.css'] = stylesheet([set]);
  }
  const count = Object.keys(expected).length;
  assert.equal(count, selected ? 54 : 75);
  const browser = await engine.launch();
  const capture = engine === chromium && process.argv.includes('--frames');
  const errors = [];
  try {
    if (capture) fs.mkdirSync(directory, { recursive: true });
    const page = await browser.newPage({ offline: true, hasTouch: true });
    page.on('request', (req) => {
      if (/^https?:/.test(req.url())) errors.push(req.url());
    });
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 130));
    });
    page.on('pageerror', (err) => errors.push(err.message));
    await page.goto(url);
    await page.evaluate(() => document.fonts.ready);
    for (const width of [288, 320, 358, 390, 540, 620, 621, 712, 920, 1024]) {
      await page.setViewportSize({ width, height: 912 });
      for (const colorScheme of ['light', 'dark']) {
        await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
        await page.evaluate(() =>
          document.querySelectorAll('details').forEach((el) => {
            el.open = true;
          })
        );
        const layout = await page.evaluate(gallery);
        assert.deepEqual(layout, [], JSON.stringify({ width, colorScheme, layout: layout.slice(0, 3) }));
        if (capture && [358, 712].includes(width)) {
          await page.evaluate(() =>
            document.querySelectorAll('details').forEach((el) => {
              el.open = false;
            })
          );
          await page.screenshot({
            path: join(directory, name + '-' + width + '-' + colorScheme + '.png'),
            fullPage: true,
          });
        }
      }
    }
    const { links, problems } = await page.evaluate(downloads);
    assert.deepEqual(problems, []);
    assert.deepEqual(Object.keys(links).sort(), Object.keys(expected).sort());
    for (const [key, value] of Object.entries(links)) assert.equal(value, expected[key], key);
    assert.deepEqual(errors, []);
    if (engine === chromium) {
      await page.setViewportSize({ width: 358, height: 870 });
      for (const selector of ['#save-theme', '#save-logo', '#art a']) {
        const [file] = await Promise.all([
          page.waitForEvent('download', { timeout: 5500 }),
          page.locator(selector).first().tap(),
        ]);
        const path = await file.path();
        assert.equal(fs.readFileSync(path, 'utf8'), expected[file.suggestedFilename()]);
        await file.delete();
      }
    }
    console.log(engine.name(), name, '20 library layouts and', count, 'downloads match the sources.');
  } finally {
    await browser.close();
  }
}
async function main() {
  for (const engine of (process.argv.includes('--all') ? [chromium, firefox, webkit] : [chromium])) {
    await run(engine, true);
    await run(engine, false);
  }
}
main().catch((e) => {
  console.error(e.message.slice(0, 600), e.stack?.split('\n').slice(-2));
  process.exitCode = 1;
});
