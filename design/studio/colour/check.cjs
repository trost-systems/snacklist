// Run after build.mjs. Optional proof captures stay in ignored out/colour/frames.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const process = require('node:process');
const { pathToFileURL } = require('node:url');
const { chromium, firefox, webkit } = require('../../../e2e/node_modules/playwright');

const root = path.resolve(__dirname, '../out');
const out = path.join(root, 'colour');
const frames = path.join(out, 'frames');
const widths = [288, 320, 358, 390, 599, 600, 680, 681, 712, 1024];

async function tokens() {
  const { buildPalettes, contrast, portable, resolve, stylesheet } = await import('./palette.mjs');
  const read = (file) => fs.readFileSync(path.join(out, file), 'utf8');
  assert.equal(contrast('#ffffff', '#000000'), 21);
  assert.equal(contrast('#2d1730', '#2d1730'), 1);
  assert.throws(() => contrast('#fff', '#123456'));
  assert.throws(() => resolve('missing', 'Pickle', 'light'));
  const { entries, checks } = buildPalettes();
  assert.equal(entries.length, 16);
  assert.equal(checks.length, 416);
  const exported = JSON.parse(read('market.tokens.json'));
  assert.deepEqual(exported, portable(entries));
  for (const { approach, theme, mode, palette } of entries) {
    const group = exported.color[approach][theme.toLowerCase()][mode];
    for (const [key, hex] of Object.entries(palette)) {
      const { $value, $description } = group[key];
      assert.ok($description);
      assert.equal($value.hex, hex);
      const rgb = $value.components.map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
      assert.equal('#' + rgb, hex);
    }
  }
  assert.equal(read('market.css'), stylesheet(entries));
  assert.equal(read('contrast.csv').trimEnd().split('\n').length, 1 + checks.length);
  for (const mode of ['light', 'dark']) {
    const fixed = entries.filter((s) => s.mode === mode);
    for (const role of ['success', 'pending', 'error', 'on-cover', 'focus-on-cover']) {
      assert.equal(new Set(fixed.map((s) => s.palette[role])).size, 1, role);
    }
    const sign = fixed.filter((s) => s.approach === 'sign');
    for (const role of Object.keys(sign[0].palette)) {
      assert.equal(new Set(sign.map((s) => s.palette[role])).size, role === 'cover' ? 4 : 1, role);
    }
  }
  return entries;
}

// Run the matrix in the page so every check observes the actual rendered CSS.
function measure(entries) {
  const many = (q, root = document) => Array.from(root.querySelectorAll(q));
  const results = [];
  let checked = 0;
  let icon;
  const choose = (key, value) => {
    const button = document.querySelector('[data-' + key + '="' + value + '"]');
    if (button.getAttribute('aria-pressed') !== 'true') button.click();
  };
  const error = (message) => {
    if (results.length < 5) {
      results.push([
        innerWidth,
        ...many('button[aria-pressed=true]').map((b) => b.textContent.trim()),
        message,
      ]);
    }
  };
  const rgb = (hex) =>
    'rgb(' + hex.slice(1).match(/../g).map((part) => Number.parseInt(part, 16)).join(', ') + ')';
  const compact = matchMedia('(max-width:599px)').matches;
  for (const theme of ['Pickle', 'Berry', 'Lemon', 'Tomato']) {
    choose('flavour', theme);
    for (const group of many('[role=group]')) {
      if (group.getBoundingClientRect().width && many('[aria-pressed=true]', group).length !== 1) {
        error('selection');
      }
    }
    for (const b of many('button,summary')) {
      const r = b.getBoundingClientRect();
      if (r.width && (r.width < 47.99 || r.height < 47.99 || b.scrollWidth > b.clientWidth + 1)) {
        error('target ' + b.textContent);
      }
    }
    for (const mode of ['light', 'dark']) {
      choose('mode-pick', mode);
      for (const lang of ['en', 'de']) {
        choose('lang', lang);
        const rail = new Set();
        for (const example of ['added', 'pending', 'bought', 'focus', 'error']) {
          choose('example', example);
          for (const variant of compact ? ['sign', 'whole'] : ['whole']) {
            choose('variant', variant);
            rail.add(document.querySelector('.states').getBoundingClientRect().top);
            const visible = many('figure').filter((el) => el.getBoundingClientRect().width);
            if (visible.length !== (compact ? 1 : 2)) error('variant count');
            if (document.documentElement.scrollWidth > innerWidth) error('overflow');
            for (const fig of visible) {
              const { palette } = entries.find((s) =>
                s.theme === theme && s.mode === mode && s.approach === fig.dataset.market
              );
              const one = (sel) => fig.querySelector(sel);
              const check = (sel, property, role) => {
                const actual = getComputedStyle(one(sel))[property];
                if (actual !== rgb(palette[role])) error([sel, role, actual, palette[role]]);
              };
              check('.sign', 'backgroundColor', 'cover');
              check('strong', 'color', 'on-cover');
              check('.list', 'backgroundColor', 'paper');
              check('.label', 'color', 'text');
              check('.row small', 'color', 'detail');
              check('.field', 'borderTopColor', 'boundary');
              check('.field', 'backgroundColor', 'field');
              check('.store b', 'color', 'on-selection');
              if (example === 'focus') check('.ring', 'outlineColor', 'focus-on-cover');
              if (['added', 'pending'].includes(example)) {
                check('.feedback .row', 'backgroundColor', 'highlight');
                check('.feedback small', 'color', example === 'added' ? 'success' : 'pending');
              }
              if (['error', 'bought'].includes(example)) {
                check('.notice u', 'color', example === 'error' ? 'error' : 'on-notice');
                check('.notice', 'backgroundColor', example === 'error' ? 'highlight' : 'notice');
              }
              const lock = one('.lock').innerHTML;
              icon ??= lock;
              if (lock !== icon) error('mark changed');
              if (
                one('.list').lang !== lang || !one('.list').getAttribute('aria-label')?.includes('Snacklist')
              ) error('label');
              for (const node of many('.sign,.store,.row,.notice,.field,.label,.amount,small,strong', fig)) {
                if (node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1) {
                  error('overflow ' + node.tagName + '.' + node.className);
                }
              }
              const gap = one('.sign .character').getBoundingClientRect().left -
                one('strong').getBoundingClientRect().right;
              if (gap < 8) error('focus gap ' + gap);
              checked++;
            }
          }
        }
        if (rail.size !== 1) error('control moved ' + Array.from(rail).join(','));
      }
    }
  }
  return { results, checked };
}

async function capture(page) {
  fs.mkdirSync(frames, { recursive: true });
  await page.evaluate(() => document.activeElement?.blur());
  for (const width of [358, 712]) {
    await page.setViewportSize({ width, height: 1024 });
    for (
      const [theme, mode, lang, example] of [
        ['Pickle', 'light', 'en', 'added'],
        ['Pickle', 'dark', 'en', 'added'],
        ['Berry', 'dark', 'de', 'pending'],
        ['Lemon', 'light', 'de', 'error'],
        ['Tomato', 'dark', 'en', 'focus'],
        ['Berry', 'light', 'en', 'bought'],
      ]
    ) {
      await page.emulateMedia({ colorScheme: mode });
      for (const variant of width < 600 ? ['sign', 'whole'] : ['both']) {
        await page.evaluate((choices) => {
          for (const [key, value] of Object.entries(choices)) {
            if (value !== 'both') document.querySelector('[data-' + key + '="' + value + '"]').click();
          }
        }, { flavour: theme, 'mode-pick': mode, lang, example, variant });
        const name = [width, theme, mode, lang, example, variant].join('-') + '.png';
        await page.locator('main').screenshot({ path: path.join(frames, name) });
      }
    }
  }
}

async function exercise(engine, entries) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({ offline: true, reducedMotion: 'reduce', hasTouch: true });
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('request', (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 160));
    });
    await page.goto(pathToFileURL(path.join(root, 'colour.html')).href);
    await page.evaluate(() => document.fonts.ready);
    await page.setViewportSize({ width: 358, height: 940 });
    const a = page.locator('[data-variant=sign]');
    await a.tap();
    assert.equal(await a.getAttribute('aria-pressed'), 'true');
    await page.locator('[data-variant=whole]').press('Space');
    assert.equal(await a.getAttribute('aria-pressed'), 'false');
    await page.locator('summary').press('Enter');
    assert.equal(await page.locator('tbody tr:visible').count(), 7);
    await page.locator('summary').tap();
    assert.equal(await page.locator('tbody tr:visible').count(), 0);
    let measured = 0;
    for (const width of widths) {
      await page.setViewportSize({ width, height: 940 });
      const { results, checked } = await page.evaluate(measure, entries);
      errors.push(...results);
      measured += checked;
    }
    if (engine === chromium && process.argv.includes('--frames')) await capture(page);
    assert.deepEqual(errors.slice(0, 5), []);
    assert.equal(measured, widths.length * 160);
    console.log(
      `${engine.name()} · ${measured} rendered list states across ${widths.length} widths. Token parity, colour roles, bounds, switch positions, touch and keyboard passed.`,
    );
  } finally {
    await browser.close();
  }
}
async function run() {
  const entries = await tokens();
  for (const engine of process.argv.includes('--engines') ? [chromium, webkit, firefox] : [chromium]) {
    await exercise(engine, entries);
  }
}
run().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
