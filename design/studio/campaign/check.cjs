// Run after build.mjs. Optional --export recreates all sixteen PNG drafts.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const process = require('node:process');
const { pathToFileURL } = require('node:url');
const { chromium, firefox, webkit } = require('../../../e2e/node_modules/playwright');

const out = path.resolve(__dirname, '../out');
const sprig = process.argv.includes('--sprig');
const folder = sprig ? 'campaign-sprig' : 'campaign-review';
const bundle = path.join(out, folder);
const url = pathToFileURL(path.join(out, folder + '.html')).href;
const frames = path.join(out, sprig ? 'campaign-sprig-frames' : 'campaign-frames');
const exporting = process.argv.includes('--export');
const surfaces = ['feed', 'x', 'site', 'paid'];
const languages = ['en', 'de'];
const routes = ['a', 'b'];
const errors = [];

async function open(browser, width, scale = 1) {
  const page = await browser.newPage({
    viewport: { width, height: 1040 },
    deviceScaleFactor: scale,
    offline: true,
    hasTouch: true,
    reducedMotion: 'reduce',
    colorScheme: 'light',
  });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (request) => {
    if (/^https?:/.test(request.url())) errors.push(request.url());
  });
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 200));
  });
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  return page;
}

function layouts({ placements, locales, options }) {
  const issues = [];
  let count = 0;
  const choose = (key, option) => document.querySelector(`[data-${key}="${option}"]`).click();
  const wide = matchMedia('(min-width:601px)').matches;
  for (const language of locales) {
    choose('lang', language);
    for (const place of placements) {
      choose('surface', place);
      for (const choice of options) {
        const fail = (why) => issues.push([innerWidth, language, place, choice, why]);
        if (!wide) choose('choice', choice);
        const card = document.querySelector(`figure[data-route="${choice}"]`);
        const art = card.querySelector('.creative');
        const b = art.getBoundingClientRect();
        if (!b.width || card.lang !== language) fail('wrong example');
        if (document.documentElement.scrollWidth > innerWidth) fail('page cropped');
        for (const group of document.querySelectorAll('[role=group]')) {
          if (group.querySelectorAll('[aria-pressed=true]').length !== 1) fail('ambiguous selection');
        }
        for (const button of document.querySelectorAll('button')) {
          const r = button.getBoundingClientRect();
          if (!r.width) continue;
          if (
            r.width < 47.99 || r.height < 47.99 || r.left < 0 || r.right > innerWidth + .01 ||
            button.scrollWidth > button.clientWidth + 1
          ) {
            fail('control ' + button.textContent);
          }
        }
        const label = art.getAttribute('aria-label');
        if (!label.startsWith('Snacklist. ') || label.includes('undefined') || label.length < 105) {
          fail('missing label');
        }
        if (art.querySelectorAll('.brand svg,.headline').length !== 2) fail('missing subject');
        const site = place === 'site';
        if (Boolean(art.querySelector('.cta')) !== site || !art.querySelector('.result i')) {
          fail('wrong outcome');
        }
        if (site && !card.querySelector('p').hidden) fail('unexpected caption');
        if (place === 'x' && card.querySelector('p').textContent.length > 240) fail('long X caption');
        if (site && art.querySelector('.cta').getBoundingClientRect().height < 48) fail('CTA height');
        for (
          const node of art.querySelectorAll('.brand,.result>*,.pitch>*,.nav span,.url span,.headline span')
        ) {
          const r = node.getBoundingClientRect();
          if (r.left < b.left + 6 || r.right > b.right - 6 || r.top < b.top - 1 || r.bottom > b.bottom + 1) {
            fail('word or control clipped ' + node.textContent);
          }
          if (node.scrollWidth > node.clientWidth + 1) {
            fail('text overflow ' + node.textContent);
          }
          if (node.textContent && Number.parseFloat(getComputedStyle(node).fontSize) < 10) fail('tiny type');
        }
        count++;
      }
    }
  }
  return { count, issues };
}

// Test the actual edge of the pouring bottle against the final letter shapes.
// A DOM rectangle cannot describe the negative space to the left of the pour.
async function clearance(page) {
  const shot = async (hide) => {
    const png = await page.locator('.proof').screenshot({
      // Firefox cannot capture a transparent background. Draw black shapes
      // against white on all engines so the red channel measures coverage.
      style: `html,body,.proof,.creative{background:#fff!important}
        .art,.headline,.brand{filter:brightness(0)}
        .pitch,.nav,.receipt,figcaption,figure p,${hide}{visibility:hidden!important}`,
    });
    return 'data:image/png;base64,' + png.toString('base64');
  };
  const art = await shot('.headline,.picture .brand');
  const lettering = await shot('.art');
  return page.evaluate(async (images) => {
    const canvas = document.createElement('canvas');
    const ink = [];
    for (const source of images) {
      const image = new Image();
      image.src = source;
      await image.decode();
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image, 0, 0);
      ink.push(ctx.getImageData(0, 0, canvas.width, canvas.height).data);
    }
    const w = canvas.width;
    const h = canvas.height;
    const [drawing, words] = ink;
    let hit = 0;
    let letters = 0;
    for (let i = 0; i < words.length; i += 4) {
      if (words[i] > 127) continue;
      letters++;
      const x = (i / 4) % w;
      const y = Math.floor(i / (4 * w));
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          if (x + dx < 0 || x + dx >= w || y + dy < 0 || y + dy >= h) continue;
          if (drawing[i + 4 * (dy * w + dx)] < 128) hit++;
        }
      }
    }
    return { hit, letters };
  }, [art, lettering]);
}

async function probe(page) {
  const widths = [272, 288, 304, 320, 358, 390, 410, 600, 601, 712, 760, 1024];
  let total = 0;
  for (const colorScheme of ['light', 'dark']) {
    await page.emulateMedia({
      colorScheme,
      reducedMotion: colorScheme === 'dark' ? 'reduce' : 'no-preference',
    });
    for (const width of widths) {
      await page.setViewportSize({ width, height: 1040 });
      const result = await page.evaluate(layouts, {
        placements: surfaces,
        locales: languages,
        options: routes,
      });
      total += result.count;
      assert.deepEqual(result.issues.slice(0, 5), []);
    }
  }
  await page.setViewportSize({ width: 358, height: 1024 });
  await page.locator('[data-choice=b]').tap();
  await page.locator('[data-surface=site]').press('Space');
  await page.locator('[data-lang=de]').press('Enter');
  assert.equal(await page.locator('.proof').getAttribute('data-placement'), 'site');
  assert.equal(await page.locator('[data-route=b]:visible').getAttribute('lang'), 'de');
  assert.equal(await page.locator('.cta:visible').textContent(), 'Liste starten');
  const choose = (key, value) => page.locator(`[data-${key}=${value}]`).click();
  for (const [width, scheme] of [[712, 'light'], [358, 'dark'], [601, 'dark']]) {
    await page.setViewportSize({ width, height: 1040 });
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    for (const place of surfaces) {
      await choose('surface', place);
      for (const lang of languages) {
        await choose('lang', lang);
        for (const variant of width <= 600 ? routes : ['pair']) {
          if (variant !== 'pair') await choose('choice', variant);
          const title = `${place}-${variant}-${width}-${lang}`;
          if (exporting) await page.locator('main').screenshot({ path: path.join(frames, title + '.png') });
          const { hit, letters } = await clearance(page);
          assert(letters > 200 && hit === 0, `${title}: ${hit} collisions in ${letters} letters pixels`);
        }
      }
    }
  }
  console.log(`${total} placements, 32 lettering masks, keyboard and touch passed offline.`);
}

async function output(browser) {
  const drafts = [];
  const captions = [
    '# Snacklist campaign drafts',
    'Each heading names one image in this folder. Paste the caption separately from the image description. The mobile landing studies have no post copy.',
  ];
  for (const place of surfaces) {
    const wide = place === 'x';
    const scale = wide ? 4 : 3;
    const width = wide ? 400 : 360;
    const page = await open(browser, width, scale);
    // Let the composition itself fill the export. Never rasterise a review
    // control, rounded preview corner or native caption into a creative.
    await page.addStyleTag({
      content: `.top,.routes,#note,figure p{display:none!important}.frame{border-radius:0}`,
    });
    await page.evaluate((p) => document.querySelector(`[data-surface="${p}"]`).click(), place);
    for (const lang of languages) {
      for (const which of routes) {
        await page.evaluate(({ locale, choice }) => {
          document.querySelector(`[data-lang="${locale}"]`).click();
          document.querySelector(`[data-choice="${choice}"]`).click();
        }, { locale: lang, choice: which });
        const name = `${place}-${which}-${lang}.png`;
        const art = page.locator('.creative:visible');
        const png = await art.screenshot({ path: path.join(bundle, name) });
        captions.push('## ' + name);
        if (place !== 'site') captions.push(await page.locator('figure:visible p').textContent());
        captions.push('### Alt text', await art.getAttribute('aria-label'));
        assert.equal(png.readUInt32BE(16), scale * width);
        const height = ({ feed: 1350, x: 900, paid: 1920 })[place];
        if (height) assert.equal(png.readUInt32BE(20), height, name);
        else assert(png.readUInt32BE(20) > 1200);
        drafts.push(name);
      }
    }
    await page.close();
  }
  fs.writeFileSync(path.join(bundle, 'captions.md'), captions.join('\n\n') + '\n');
  execFileSync('zip', [
    '-q',
    '-X',
    '-FS',
    '../' + folder + '.zip',
    'READ-ME.txt',
    'copy.json',
    'captions.md',
    'font-notices.txt',
    'last-drop.svg',
    'dinner.svg',
    'review.html',
    ...drafts,
  ], { cwd: bundle });
  console.log('Packaged ' + drafts.length + ' bilingual PNGs with artwork, text and offline review.');
}

async function main() {
  const engine = process.argv.includes('--webkit')
    ? webkit
    : process.argv.includes('--firefox')
    ? firefox
    : chromium;
  const browser = await engine.launch();
  try {
    if (exporting) fs.mkdirSync(frames, { recursive: true });
    const page = await open(browser, 712);
    await probe(page);
    await page.close();
    if (exporting) await output(browser);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
