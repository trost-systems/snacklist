const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium, firefox, webkit } = require('../../../e2e/node_modules/playwright');

const widths = [240, 280, 320, 358, 390, 654, 675, 728, 1024, 1440];
const source = name => pathToFileURL(resolve(__dirname,'../out',name)).href;

async function offline(name, exercise) {
  for (const engine of [chromium, webkit, firefox]) {
    const browser = await engine.launch();
    try {
      const page = await browser.newPage({
        viewport:{width:728,height:820}, hasTouch:true,
        reducedMotion:'reduce', offline:true,
      });
      const problems = [];
      page.setDefaultTimeout(5800);
      page.on('request', req => {
        if (/^https?:/i.test(req.url())) problems.push('Network request in offline study');
      });
      page.on('console', msg => {
        if (msg.type() === 'error') problems.push(msg.text().slice(0,200));
      });
      page.on('pageerror', err => problems.push(err.message));
      await page.goto(source(name));
      await page.evaluate(() => document.fonts.ready);
      const result = await exercise(page, engine.name());
      assert.deepEqual(problems,[]);
      console.log(name, engine.name(), result);
    } finally {
      await browser.close();
    }
  }
}

async function measure(page, detail, selector = 'main') {
  const size = page.viewportSize();
  const problems = await page.evaluate(async css => {
    const host = document.querySelector(css);
    const errors = [];
    await document.fonts.ready;
    if (document.documentElement.scrollWidth > innerWidth + 1) errors.push('horizontal overflow');
    for (const image of host.querySelectorAll('img:not([loading="lazy"])')) {
      if (!image.getClientRects().length) continue;
      await image.decode();
      if (!image.naturalWidth) errors.push('empty image');
    }
    const seen = [];
    for (const el of host.querySelectorAll('button,a[href],input,textarea,select')) {
      if (!el.getClientRects().length || el.type === 'hidden' || el.closest('[inert],details:not([open])')) continue;
      const rect = el.getBoundingClientRect();
      const name = el.dataset.do || el.id || el.textContent.trim().slice(0,25);
      const min = el.closest('[data-market]') ? 47.8 : 43.8;
      if (el.scrollWidth > el.clientWidth + 2 && !el.matches('input,textarea,select')) errors.push(name+' cropped');
      if (rect.height < min || rect.width < min) errors.push(name+' target '+rect.width+'×'+rect.height);
      if (rect.right > innerWidth + 1 || rect.left < -1) errors.push(name+' outside window');
      const clip = el.closest('.body,footer,.notice');
      if (clip && getComputedStyle(clip).overflowY !== 'visible') {
        const bounds = clip.getBoundingClientRect();
        if (rect.bottom <= bounds.top || rect.top >= bounds.bottom) continue;
      }
      for (const other of seen) {
        if (clip !== other.clip) continue;
        const b = other.rect;
        if (Math.min(rect.right,b.right) - Math.max(rect.left,b.left) > 1 &&
            Math.min(rect.bottom,b.bottom) - Math.max(rect.top,b.top) > 1) {
          errors.push(name+' overlaps '+other.name);
        }
      }
      seen.push({rect,name,clip});
    }
    return errors;
  }, selector);
  assert.deepEqual(problems,[], [detail, size.width + '×' + size.height,...problems].join(' · '));
}

// Reading the bounds must not scroll an offscreen control back into view.
async function visibleFocus(target) {
  const visible = await target.evaluate(el => {
    const box = el.getBoundingClientRect();
    const middle = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return el.matches(':focus') && el.contains(middle) && box.top >= -1 && box.bottom <= innerHeight + 1;
  });
  assert.ok(visible, target + ' should have visible keyboard focus');
}

module.exports = { offline, measure, widths, source, visibleFocus };
