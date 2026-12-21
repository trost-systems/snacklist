// Check the local interactive film independently of the encoded outputs.
const assert = require('node:assert/strict');
const { join, resolve } = require('node:path');
const { mkdirSync } = require('node:fs');
const { pathToFileURL } = require('node:url');
const process = require('node:process');
const { chromium, webkit, firefox } = require('../../../../e2e/node_modules/playwright');
const root = resolve(__dirname, '../../out');
const frames = join(root, 'review-frames');
const input = pathToFileURL(join(root, 'last-drop.html')).href;
const signature = pathToFileURL(join(root, 'lettering.html')).href;
const sample = [
  0,
  24,
  32,
  41,
  60,
  78,
  101,
  108,
  113,
  117,
  122,
  127,
  137,
  156,
  165,
  190,
  224,
  230,
  232,
  242,
  271,
  299,
];

function inspectFrames() {
  const issue = [];
  const id = (key) => document.getElementById(key);
  const scene = globalThis.scene;
  const outline = id('movie').getBoundingClientRect();
  const scale = outline.width / 360;
  const tall = outline.height / outline.width > 1.5;
  let previous;
  let dinner;
  let start;
  const visible = (item) => {
    for (let n = item; n && n !== document.body; n = n.parentNode) {
      if (n.getAttribute('opacity') === '0' || n.style.display === 'none') return false;
    }
    return true;
  };
  const rect = (item) => {
    const { x, y, width, height } = item.getBoundingClientRect();
    return [
      (x - outline.x) / scale,
      (y - outline.y) / scale,
      (x + width - outline.x) / scale,
      (y + height - outline.y) / scale,
    ];
  };
  for (let f = 0; f < 300; f++) {
    scene.seek(f * 1000 / 30);
    if (document.querySelectorAll('#movie [id=kitchen], #movie [id=second], #movie [id=end]').length !== 3) {
      issue.push('missing art');
    }
    if ([id('kitchen'), id('second'), id('end')].filter(visible).length !== 1) issue.push([f, 'scene']);
    const labels = [...id('movie').querySelectorAll('text')].filter(visible);
    const boxes = labels.map(rect);
    for (const [i, [x, y, r, b]] of boxes.entries()) {
      const label = labels[i].textContent;
      if (x < 12 || r > 348 || y < (tall ? 78 : 7) || b > (tall ? 522 : 445)) {
        issue.push([f, label, 'bounds', boxes[i]]);
      }
      for (let j = 0; j < i; j++) {
        const [xx, yy, rr, bb] = boxes[j];
        // Font metric boxes include the descenders on the line above.
        if (
          Math.min(r, rr) - Math.max(x, xx) > 0 && Math.min(b, bb) - Math.max(y, yy) > 5 &&
          !(labels[i].parentNode === id('question') && labels[j].parentNode === id('question'))
        ) issue.push([f, label, labels[j].textContent, 'overlap']);
      }
    }
    if (f >= 60 && f < 232) {
      const xy = rect(id('olive'));
      if (previous && (xy[1] < previous[1] - .1 || xy[1] - previous[1] > 14)) issue.push([f, 'unstable row']);
      previous = xy;
      if (visible(id('finger')) && rect(id('finger'))[0] < xy[2] + 10) issue.push([f, 'finger over text']);
      if (f >= 137 && (!visible(id('saved')) || !visible(id('byline')) || visible(id('finger')))) {
        issue.push([f, 'result']);
      }
      // Firefox offsets the wrapper bounds by the nested SVG's negative
      // view origin. Measure the graphic itself in all three engines.
      if (
        visible(id('saved')) &&
        rect(id('icon').querySelector('svg'))[1] < rect(id('saved').querySelector('text'))[3]
      ) {
        issue.push([f, 'bottle crosses list heading']);
      }
      if (f >= 192) {
        const pose = id('second').outerHTML;
        dinner ??= pose;
        if (dinner !== pose) issue.push([f, 'dinner moved during the hold']);
      }
      if (f >= 228 && !visible(id('return'))) issue.push([f, 'show dinner until the first stroke']);
      if (f >= 90 && f < 110 && id('options').querySelector('[data-query]').textContent !== 'oli') {
        issue.push([f, 'query']);
      }
    }
    if (f >= 232) {
      const tick = document.querySelector('[data-tick]');
      if (f >= 246) {
        if (!tick) issue.push([f, 'missing check']);
        else {
          const pt = tick.getPointAtLength(0).matrixTransform(tick.getScreenCTM());
          start ??= pt;
          if (Math.hypot(pt.x - start.x, pt.y - start.y) > .01) issue.push([f, 'check drift']);
        }
      }
    }
    if (issue.length > 10) break;
  }
  return issue;
}

async function test(browserType, save) {
  const browser = await browserType.launch();
  try {
    const page = await browser.newPage({ offline: true, hasTouch: true, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('request', (req) => {
      if (/^https?:/.test(req.url())) errors.push(req.url());
    });
    await page.goto(signature);
    const getEnd = () =>
      page.evaluate(() => {
        const keys = ['market', 'sprig'];
        const ref = { market: [], sprig: [] };
        for (let f = 0; f < 72; f++) {
          globalThis.scene.seek(f * 1000 / 30);
          for (const [i, node] of [...document.querySelectorAll('.logo svg')].entries()) {
            ref[keys[i]].push(node.innerHTML);
          }
        }
        return ref;
      });
    const ref = await getEnd();
    await page.goto(input);
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.locator('#play').innerText(), 'Play film');
    assert.equal(await page.locator('video, audio').count(), 0);
    for (const size of ['feed', 'vertical']) {
      for (const lang of ['de', 'en']) {
        await page.locator('[data-size="' + size + '"]').tap();
        await page.locator('[data-lang="' + lang + '"]').tap();
        const ratio = await page.locator('#movie img').evaluate(async (img) => {
          await img.decode();
          return img.naturalHeight / img.naturalWidth;
        });
        assert.ok(Math.abs(ratio - (size === 'feed' ? 1.25 : 16 / 9)) < .002);
        assert.equal(await page.locator('#position').inputValue(), '0');
      }
    }
    for (const width of [288, 320, 358, 375, 599, 600, 712, 1024]) {
      await page.setViewportSize({ width, height: 780 });
      for (const colorScheme of ['light', 'dark']) {
        await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
        for (const size of ['feed', 'vertical']) {
          await page.locator('[data-size="' + size + '"]').tap();
          const failures = await page.evaluate(() => {
            const result = [];
            for (const n of document.querySelectorAll('button,input,output,h1,#movie')) {
              const r = n.getBoundingClientRect();
              if (!r.width) continue;
              if (
                r.x < -.5 || r.right > innerWidth + .5 || n.scrollWidth > n.clientWidth + 1 ||
                n.matches('button,input') && (r.width < 47.9 || r.height < 47.9)
              ) result.push([n.textContent.slice(0, 30), r.width, r.height]);
            }
            if (document.documentElement.scrollWidth > innerWidth) result.push('overflow');
            return result;
          });
          assert.deepEqual(failures, [], [width, colorScheme, size, JSON.stringify(failures)].join(' '));
          if (save && [358, 712].includes(width)) {
            await page.screenshot({
              path: join(frames, ['movie', width, colorScheme, size].join('-') + '.png'),
              fullPage: true,
            });
          }
        }
      }
    }
    await page.setViewportSize({ width: 358, height: 780 });
    for (const size of ['feed', 'vertical']) {
      for (const lang of ['en', 'de']) {
        await page.evaluate((opts) => globalThis.scene.show(opts), { size, lang, name: 'sprig' });
        const issues = await page.evaluate(inspectFrames);
        assert.deepEqual(issues, [], size + ' ' + lang + ' ' + JSON.stringify(issues));
        const restore = await page.evaluate((frames) => {
          const shots = {};
          const visible = (f) =>
            document.getElementById(f < 60 ? 'kitchen' : f < 232 ? 'second' : 'end').outerHTML;
          for (const f of frames) {
            globalThis.scene.seek(f * 1000 / 30);
            shots[f] = visible(f);
          }
          return frames.reverse().filter((f) => {
            globalThis.scene.seek(f * 1000 / 30);
            return shots[f] !== visible(f);
          });
        }, sample);
        assert.deepEqual(restore, []);
      }
    }
    for (const name of ['market', 'sprig']) {
      await page.locator('[data-name="' + name + '"]').tap();
      const cut = await page.evaluate(() => {
        const frames = [];
        for (let i = 0; i < 72; i++) {
          globalThis.scene.seek((228 + i) * 1000 / 30);
          frames.push(document.querySelector('#close').innerHTML);
        }
        return frames;
      });
      // Compare after rounding floating point arithmetic in the seek time.
      const round = (s) =>
        s.replace(/-?\d+\.\d+(?:e[+-]?\d+)?/gi, (n) => String(Math.round(Number(n) * 1e5) / 1e5));
      for (const [i, svg] of cut.entries()) {
        assert.equal(round(svg), round(ref[name][i]), 'Different close ' + name + ' ' + i);
      }
    }
    await page.locator('[data-frame="100"]').tap();
    await page.locator('#position').press('ArrowRight');
    assert.equal(await page.locator('#position').inputValue(), '101');
    await page.locator('#play').tap();
    await page.waitForFunction(() => Number(document.getElementById('position').value) > 108);
    await page.locator('#play').tap();
    assert.equal(await page.locator('#play').textContent(), 'Resume');
    assert.deepEqual(errors, []);
    console.log(
      browserType.name() +
        ': 1,200 poses, 32 layouts, 144 matching closing frames, offline, touch, keyboard and reverse seeking passed.',
    );
  } finally {
    await browser.close();
  }
}
(async () => {
  mkdirSync(frames, { recursive: true });
  await test(chromium, process.argv.includes('--frames'));
  if (process.argv.includes('--all')) {
    await test(webkit, false);
    await test(firefox, false);
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
