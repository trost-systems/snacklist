// Render the approved campaign master for the Flutter welcome cover.
// Run after installing the locked e2e packages and Chromium.
const { readFileSync, writeFileSync } = require('node:fs');
const { resolve } = require('node:path');
const process = require('node:process');
const { chromium } = require('../../../e2e/node_modules/playwright');

async function exportCover() {
  const svg = readFileSync(resolve(__dirname, '../campaign/last-drop.svg'), 'utf8');
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 360, height: 360 }, deviceScaleFactor: 2 });
    await page.route('**/*', route => route.abort());
    await page.setContent('<style>body{margin:0}svg{display:block;width:360px;height:360px}</style>' + svg);
    const png = await page.screenshot({ omitBackground: true });
    const output = resolve(__dirname, '../../../app/assets/market/last-drop.png');
    if (process.argv.includes('--check')) {
      if (!png.equals(readFileSync(output))) throw Error('Rebuild the welcome illustration with last-drop.cjs');
    } else {
      writeFileSync(output, png);
    }
  } finally {
    await browser.close();
  }
}

exportCover().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
