const process = require('node:process');
const { chromium } = require('../../e2e/node_modules/playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const out = path.join(__dirname, 'out');
const run = async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({
      viewport: { width: 720, height: 1300 },
      deviceScaleFactor: 1.5,
      reducedMotion: 'reduce',
    });
    await p.goto(pathToFileURL(path.join(out, 'review.html')).href);
    await p.addStyleTag({ content: '.campaign{display:block}.copy{display:none}' });
    fs.mkdirSync(path.join(out, 'campaign'), { recursive: true });
    for (const lang of ['en', 'de'])
      for (const scene of ['oil', 'yogurt'])
        for (const direction of ['A', 'B', 'C']) {
          await p.evaluate(
            ([i, s, l]) => {
              id = i;
              story = s;
              view = 'Campaign';
              de = l === 'de';
              redraw();
            },
            [direction, scene, lang],
          );
          await p.evaluate(async () => {
            await Promise.all([...document.images].map((img) => img.decode()));
            await document.fonts.ready;
          });
          const filename = path.join(out, 'campaign', [direction, scene, lang].join('-') + '.png');
          const buffer = await p.locator('.poster').screenshot({ path: filename });
          assert.deepEqual([buffer.readUInt32BE(16), buffer.readUInt32BE(20)], [1080, 1350], filename);
        }
    console.log('12 campaign PNGs exported at 1080 × 1350.');
  } finally {
    await b.close();
  }
};
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
