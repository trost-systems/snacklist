// Check the public handoff in isolation. No CSS or embedded fonts from the
// study may mask a missing variable, broken alias or missing font here.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join, resolve } = require('node:path');
const process = require('node:process');
const { pathToFileURL } = require('node:url');
const { chromium, firefox, webkit } = require('../../../e2e/node_modules/playwright');

const out = resolve(__dirname, '../out');
const folder = join(out, 'foundations');
const file = (path) => readFileSync(join(folder, path), 'utf8');

async function inspect({ labels, sets }) {
  const body = document.body;
  const issues = [];
  const current = getComputedStyle(document.documentElement);
  const close = (a, b) => Math.abs(a - b) < .04;
  for (
    const [role, value] of Object.entries({
      'size-target': '48px',
      'radius-round': '17px',
      'radius-tight': '6px',
      'radius-check-round': '8px',
      'radius-check-tight': '3px',
      'border-width': '2px',
      'focus-width': '3px',
      'depth-press': '4px',
      'duration-press': '70ms',
      'duration-release': '160ms',
    })
  ) {
    if (current.getPropertyValue('--market-' + role).trim() !== value) issues.push(role);
  }
  for (const set of sets) {
    const sample = document.createElement('section');
    sample.dataset.market = set.approach;
    sample.dataset.theme = set.theme.toLowerCase();
    sample.dataset.mode = set.mode;
    body.append(sample);
    const style = getComputedStyle(sample);
    for (const [key, val] of Object.entries(set.palette)) {
      const color = style.getPropertyValue('--market-' + key).trim();
      if (color !== val) issues.push([set.approach, set.theme, set.mode, key, color, val]);
    }
  }
  for (const base of [16, 20, 32]) {
    document.documentElement.style.fontSize = base + 'px';
    for (const [role, label] of Object.entries(labels)) {
      const el = document.createElement('div');
      el.textContent = 'Öl für die nächste Woche · 500 ml';
      el.className = 'market-type-' + role;
      body.append(el);
      const style = getComputedStyle(el);
      const family = label.family === 'display' ? 'Bricolage Grotesque' : 'Inter';
      const size = label.px * base / 16;
      const loaded = await document.fonts.load(
        label.weight + ' ' + size + 'px "' + family + '"',
        el.textContent,
      );
      const wrong = loaded.length !== 1 || !style.fontFamily.includes(family) ||
        !close(parseFloat(style.fontSize), size) || Number(style.fontWeight) !== label.weight ||
        !close(parseFloat(style.lineHeight), label.height * size) ||
        !close(parseFloat(style.letterSpacing) || 0, label.spacing * base / 16);
      if (wrong) {
        issues.push([
          role,
          base,
          loaded.length,
          style.fontFamily,
          style.fontSize,
          style.lineHeight,
          style.letterSpacing,
        ]);
      }
    }
  }
  return issues;
}

async function main() {
  const { scale, typeTokens } = await import('./scale.mjs');
  const { buildPalettes, portable, stylesheet } = await import('../colour/palette.mjs');
  const { entries } = buildPalettes();
  const tokens = JSON.parse(file('market.tokens.json'));
  assert.deepEqual(tokens.type, typeTokens());
  assert.deepEqual(tokens.color, portable(entries).color);
  assert(file('market.css').endsWith(stylesheet(entries)));
  assert.equal(Object.keys(scale).length, 11);
  const engines = process.argv.includes('--all') ? [chromium, firefox, webkit] : [chromium];
  for (const engine of engines) {
    const browser = await engine.launch();
    try {
      const page = await browser.newPage({ offline: true });
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('request', (req) => {
        if (/^https?:/.test(req.url())) errors.push(req.url());
      });
      // Start on a local document, clear it completely, then let the browser
      // resolve the font paths located next to the exported stylesheet.
      await page.goto(pathToFileURL(join(out, 'selection.html')).href);
      await page.setContent('<!doctype html><meta charset="utf-8"><title>Type test</title><body></body>');
      await page.addStyleTag({ url: 'foundations/market.css' });
      const issues = await page.evaluate(inspect, { labels: scale, sets: entries });
      assert.deepEqual(issues.slice(0, 4), []);
      assert.deepEqual(errors, []);
      console.log(
        engine.name() +
          ': 11 type roles at three base sizes, two local fonts, 320 colours, geometry and motion passed.',
      );
    } finally {
      await browser.close();
    }
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
