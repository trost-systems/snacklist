// Export the same brand illustrations as the offline study at 3×.
const { readFileSync, writeFileSync } = require('node:fs');
const { resolve } = require('node:path');
const process = require('node:process');
const { chromium } = require('../../../../e2e/node_modules/playwright');

async function exportDinner() {
  const { dinner, groceries } = await import('./art.mjs');
  const { printArt } = await import('../../lettering/assets.mjs');
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ deviceScaleFactor: 3 });
    await page.route('**/*', route => route.abort());
    for (const [name, svg] of Object.entries({ ...groceries, dinner: dinner(printArt()) })) {
      const width = name === 'dinner' ? 180 : 56;
      await page.setContent('<style>body{margin:0}svg{display:block;width:' + width + 'px}</style>' + svg);
      const png = await page.locator('svg').screenshot({ omitBackground: true });
      const output = resolve(__dirname, '../../../../app/assets/market/', name + '.png');
      if (process.argv.includes('--check')) {
        if (!png.equals(readFileSync(output))) throw Error('Rebuild ' + name + ' with export.cjs');
      } else {
        writeFileSync(output, png);
      }
    }
  } finally {
    await browser.close();
  }
}

exportDinner().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
