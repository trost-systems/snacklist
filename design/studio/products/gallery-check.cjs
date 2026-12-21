// Real touch, keyboard and file exports, with all networking disabled.
const process = require('node:process');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { offline, measure, visibleFocus, widths } = require('../web/checks.cjs');

async function run(page) {
  const { shelf } = await import('./shelf.mjs');
  const catalogue = shelf();
  const loc = (id) => page.locator('#' + id);
  const tap = (id) => loc(id).tap();
  const resize = (width) => page.setViewportSize({ width, height: width < 321 ? 586 : 780 });
  const chip = (key) => page.locator('#rack [data-id="' + key + '"]');
  const count = () => page.locator('#rack>button').count();
  const detail = loc('detail');
  let layouts = 0;
  const verify = async (label, host = 'main') => {
    await measure(page, label, host);
    layouts++;
  };
  const names = await page.evaluate(() => study.items.map((i) => i.id));
  const all = page.url().endsWith('market-illustrations.html');
  if (all) assert.deepEqual(names, catalogue.map((p) => p.id));
  assert.equal(new Set(names).size, names.length);
  assert.equal(await count(), 24);
  page.setDefaultTimeout(11000);
  for (const width of widths) {
    await resize(width);
    for (const lang of ['en', 'de']) {
      if (await page.locator('html').getAttribute('lang') !== lang) await tap('lang');
      const theme = ['Berry', 'Pickle', 'Lemon', 'Tomato'][widths.indexOf(width) % 4];
      await loc('theme').selectOption({ label: theme });
      await verify(lang + ' ' + theme + ' header', '#awning');
      await verify(lang + ' ' + theme + ' gallery');
      await tap('actual');
      await verify(lang + ' list');
      assert.deepEqual(
        await page.locator('.shelf-item').evaluateAll((imgs) => [
          ...new Set(imgs.map((el) => el.offsetWidth)),
        ]),
        [32],
      );
      await tap('blind');
      await verify(lang + ' blind');
      await chip('bread').tap();
      await verify(lang + ' guess', '#detail');
      assert.equal(await loc('drawing').evaluate((img) => img.offsetWidth), 32);
      assert.equal(await loc('answer').isVisible(), false);
      const anchor = async () => (await loc('next').boundingBox()).y;
      const before = await anchor();
      await tap('reveal');
      await verify(lang + ' revealed', '#detail');
      if (width >= 320) assert.ok(Math.abs(await anchor() - before) <= 1, 'arrows moved on reveal');
      assert.equal(await loc('name').textContent(), lang === 'en' ? 'Bread' : 'Brot');
      assert.equal(await loc('small').evaluate((i) => i.offsetWidth), 32);
      await tap('unclear');
      await verify(lang + ' flag', '#detail');
      assert.equal(await loc('flags').innerText().then((x) => x.endsWith('1')), true);
      if (width > 320) assert.ok(Math.abs(await anchor() - before) <= 1, 'arrows moved on flag');
      await tap('unclear');
      await tap('dismiss');
      await tap('blind');
      await tap('actual');
      await tap('mode');
    }
  }
  await resize(358);
  await tap('lang');
  await loc('find').fill('zahnbuerste');
  // Toothbrush heads and children's toothbrushes can also be found.
  // The exact transliterated name must lead the results.
  assert.equal(await page.locator('#rack button').first().getAttribute('data-id'), 'toothbrush');
  if (all) {
    assert.equal(await chip('brush-head').isVisible(), true);
    for (
      const [text, id] of [
        ['Rose', 'roses'],
        ['Rosé', 'rose'],
        ['2 x Rinderhack 500g', 'beef-mince'],
        ['Vitamin C', 'vitamin-c'],
        ['Mutter', 'hex-nut'],
        ['Kohl', 'cabbage'],
        ['2 X Ritter Sport Nuss', 'nut-chocolate'],
        ['Socken', 'socks'],
      ]
    ) {
      await loc('find').fill(text);
      assert.equal(await page.locator('#rack button').first().getAttribute('data-id'), id, text);
    }
    await tap('lang');
    await loc('find').fill('Schlauchtrommel');
    await page.getByRole('button', { name: 'Schlauchtrommel', exact: true }).waitFor();
    await tap('lang');
    await loc('find').fill('zahnbuerste');
  }
  await verify('query');
  await tap('clear');
  await loc('find').fill('2 X olivenöl');
  assert.equal(await page.locator('#rack button').first().getAttribute('data-id'), 'oil');
  await chip('oil').tap();
  const download = async (id) => {
    const [download] = await Promise.all([page.waitForEvent('download'), tap(id)]);
    assert.equal(await download.failure(), null);
    return { name: download.suggestedFilename(), bytes: readFileSync(await download.path()) };
  };
  const svg = await download('svg');
  assert.equal(svg.name, 'oil.svg');
  assert.equal(svg.bytes.toString(), catalogue.find((p) => p.id === 'oil').svg);
  const png = await download('png');
  assert.equal(png.name, 'oil.png');
  assert.equal(png.bytes.toString('ascii', 1, 4), 'PNG');
  assert.equal(png.bytes.readUInt32BE(16), 384);
  assert.equal(png.bytes.readUInt32BE(20), 384);
  assert.equal(png.bytes[25], 6, 'RGBA');
  await tap('unclear');
  const note = 'The <olive> looked like soap & water';
  await loc('memo').fill(note);
  await page.keyboard.press('Escape');
  await detail.waitFor({ state: 'hidden' });
  await tap('flags');
  assert.equal(await count(), 1);
  assert.equal(await loc('hand').innerText(), 'Olive oil [oil] → ' + note);
  const text = await download('save');
  assert.equal(text.bytes.toString().trim(), await loc('hand').innerText());
  await chip('oil').tap();
  assert.equal(await loc('memo').inputValue(), note);
  await tap('unclear');
  await tap('dismiss');
  await loc('reset').waitFor();
  await tap('reset');
  await loc('find').fill('a totally unknown shopping word 8888');
  assert.equal(await count(), 0);
  await tap('reset');
  assert.equal(await count(), 24);
  await loc('group').selectOption('produce');
  assert.ok((await count()) > 0);
  await loc('group').selectOption('');
  await chip('oil').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowRight');
  assert.equal(await loc('name').textContent(), 'Bread');
  await page.keyboard.press('ArrowLeft');
  assert.equal(await loc('name').textContent(), 'Olive oil');
  await page.keyboard.press('Escape');
  await page.locator('#rack [data-id=oil]:focus').waitFor();
  await tap('right');
  assert.notEqual(await page.locator('#rack button').first().getAttribute('data-id'), 'oil');
  await tap('left');
  assert.equal(await chip('oil').isVisible(), true);
  await resize(320);
  await page.evaluate(() => document.documentElement.style.fontSize = '200%');
  await tap('lang');
  await verify('large type sign', '#awning');
  await verify('large type names');
  await chip('detergent').tap();
  await verify('large type compare', '#detail');
  assert.doesNotMatch(await loc('compare').innerText(), /Milch|Karotten|Butter/);
  await tap('dismiss');
  if (all) {
    await loc('find').fill('Schlauchtrommel');
    await tap('blind');
    await chip('hose-reel').press('Enter');
    await loc('reveal').press('Enter');
    await visibleFocus(loc('name'));
    assert(await loc('name').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    await tap('dismiss');
    await tap('blind');
    await tap('clear');
    await page.evaluate(() => document.documentElement.style.fontSize = '');
    const visited = [];
    // Check every drawing through pagination, not just the first screen.
    do {
      await verify('German names · ' + visited.length);
      visited.push(
        ...await page.locator('#rack button').evaluateAll((nodes) => nodes.map((b) => b.dataset.id)),
      );
      if (await loc('right').isDisabled()) break;
      await loc('right').evaluate((button) => button.click());
    } while (visited.length <= names.length);
    assert.deepEqual(visited, names);
    // Walk back in English to cover both sets of captions and reverse pagination.
    await tap('lang');
    const seen = [];
    do {
      await verify('English names · ' + seen.length);
      seen.unshift(
        ...await page.locator('#rack button').evaluateAll((nodes) => nodes.map((b) => b.dataset.id)),
      );
      if (await loc('left').isDisabled()) break;
      await loc('left').evaluate((button) => button.click());
    } while (seen.length <= names.length);
    assert.deepEqual(seen, names);
  }
  assert.equal(await page.evaluate(() => document.querySelectorAll('script[src]').length), 0);
  return layouts + ' layouts, ' + names.length +
    ' drawings, keyboard, 200% type, reveal, flags, SVG + PNG passed';
}

(async () => {
  for (const page of ['market-illustrations.html', 'market-illustrations-inline.html']) {
    await offline(page, run);
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
