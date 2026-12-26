// Take one real added row from the working Market web example for each story.
// Nothing from a live list, and no existing campaign export is modified.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '../../../e2e/node_modules/playwright/index.mjs';
import { resolve } from '../colour/palette.mjs';
import { out, page } from '../lettering/assets.mjs';
import { signature } from '../lettering/signatures.mjs';
import { sceneProducts } from '../products/scenes.mjs';
import { embedded, marketCss, uri } from '../web/assets.mjs';
import { copy, groceries } from '../web/landing/messages.mjs';

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');
const texts = JSON.parse(read('copy.json'));
for (const name of ['foundations/market.css', 'market-kitchen-en.html', 'market-kitchen-de.html']) {
  if (!existsSync(new URL(name, out))) throw Error('Build the Market foundations and web study first. See social/README.md.');
}
const css = marketCss();
const density = 6;
const stories = {};
for (const [id, theme, scene, svg] of [
  ['oil', 'Berry', 'last-drop', 'last-drop.svg'],
  ['paste', 'Lemon', 'squeeze', 'squeeze/parts.svg'],
]) {
  const inventory = sceneProducts(scene);
  for (const word of groceries[id][0]) assert.equal(inventory.get(word.toLowerCase())?.id, id);
  const original = read('../campaign/' + svg);
  assert.match(original, /viewBox="0 0 360 360"/);
  // Extend the window to include the shoulder, cap and handle for the wide crop.
  const source = original.replace(' width="360" height="360"', '')
    .replace('viewBox="0 0 360 360"', 'width="2400" height="2400" viewBox="-80 -180 600 600"');
  stories[id] = { theme: theme.toLowerCase(), colors: resolve('whole', theme, 'light'), art: uri(source), rows: {} };
}
const mark = uri(signature('sprig', 'horizontal-small')
  .replace('<svg ', '<svg width="1280" height="288" '));
const browser = await chromium.launch();
try {
  const study = await browser.newPage({
    viewport: { width: 400, height: 1100 }, deviceScaleFactor: density, offline: true, reducedMotion: 'reduce',
  });
  const errors = [];
  study.on('pageerror', error => errors.push(error.message));
  study.on('request', request => {
    if (/^https?:/i.test(request.url())) errors.push('Unexpected request in the local example.');
  });
  for (const [i, language] of ['en', 'de'].entries()) {
    await study.goto(new URL('market-kitchen-' + language + '.html', out).href);
    assert.equal(await study.locator('html').getAttribute('lang'), language);
    await study.evaluate(() => document.fonts.ready);
    for (const [id, story] of Object.entries(stories)) {
      // Only the supported whole-list theme changes. Enter adds the exact
      // name, so it has no extra variety note under the item.
      await study.locator('#shop').evaluate((node, theme) => { node.dataset.theme = theme; }, story.theme);
      const word = groceries[id][0][i];
      const input = study.locator('#need');
      await input.fill(word);
      await input.press('Enter');
      const row = study.locator('#shop .grocery.fresh');
      assert.equal(await row.locator('b').textContent(), word);
      assert.equal(await row.locator('small').textContent(), copy.selected[i]);
      assert.equal(await row.getByRole('checkbox').getAttribute('aria-checked'), 'false');
      assert.equal(await row.locator('img').getAttribute('data-goods'), id);
      const bounds = await row.evaluate(async el => {
        await el.querySelector('img').decode();
        const rect = el.getBoundingClientRect();
        const text = document.createRange();
        const boxes = [...el.querySelectorAll('b, small')].map(part => {
          text.selectNodeContents(part);
          return text.getBoundingClientRect();
        });
        return {
          height: rect.height,
          right: Math.max(...boxes.map(box => box.right)) - rect.x,
          bottom: Math.max(...boxes.map(box => box.bottom)) - rect.y,
          fill: getComputedStyle(el).getPropertyValue('--market-highlight').trim(),
        };
      });
      assert.equal(bounds.height, 57);
      assert.equal(bounds.fill, story.colors.highlight);
      assert(bounds.right <= 230 && bounds.bottom <= 54, 'Check the list row crop ' + JSON.stringify(bounds));
      story.rows[language] = uri(await row.screenshot(), 'image/png');
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}

const data = { stories, texts, mark, density };
const html = page(read('index.html'), css + '\n' + read('review.css'),
  'const kit = ' + embedded(data) + ';\n' + read('review.js'));
assert(!/\/\*(STYLE|REVIEW|BRICO|INTER)\*\/|(?:href|src)="https?:/i.test(html));
mkdirSync(out, { recursive: true });
writeFileSync(new URL('market-social.html', out), html);
console.log('market-social.html · 4 checked captures from the Market web example.');
