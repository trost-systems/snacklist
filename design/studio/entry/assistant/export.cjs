// The same original artwork at 3×. Two tintable masks keep the Flutter
// asset cost constant across all four palettes, light and dark.
const { readFileSync, writeFileSync } = require('node:fs');
const { resolve } = require('node:path');
const process = require('node:process');
const { chromium } = require('../../../../e2e/node_modules/playwright');

async function exportConnection() {
  const { connection } = await import('./art.mjs');
  const { printArt } = await import('../../lettering/assets.mjs');
  const { flavours, modes, resolve: palette } = await import('../../colour/palette.mjs');
  const inks = flavours.flatMap(f => modes.map(m => palette('whole', f, m)));
  const ink = inks[0]['on-cover'];
  if (inks.some(p => p['on-cover'] !== ink || p['on-action'] !== ink)) {
    throw Error('The receipt and the bubble need separate inks.');
  }
  const svg = connection(printArt()['groceries/tomato.svg']);
  const layers = {
    slip: '.rays,.bubble,.fruit{display:none}',
    bubble: '.rays,.slip,.fruit,.bubble>g{display:none}.bubble{stroke:none}',
    front: '.rays,.slip{display:none}.bubble>path{fill:none}',
    rays: '.slip,.bubble,.fruit{display:none}',
  };
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ deviceScaleFactor: 3 });
    await page.route('**/*', route => route.abort());
    for (const [layer, css] of Object.entries(layers)) {
      await page.setContent('<style>body{margin:0}svg{display:block;width:296px;--on-cover:' +
        ink + ';--on-action:' + ink + ';--action:black;--text:black}' + css + '</style>' + svg);
      const png = await page.locator('svg').screenshot({ omitBackground: true });
      const output = resolve(__dirname, '../../../../app/assets/market/connect-' + layer + '.png');
      if (process.argv.includes('--check')) {
        if (!png.equals(readFileSync(output))) throw Error('Rebuild ' + layer + ' with export.cjs');
      } else {
        writeFileSync(output, png);
      }
    }
  } finally {
    await browser.close();
  }
}

exportConnection().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
