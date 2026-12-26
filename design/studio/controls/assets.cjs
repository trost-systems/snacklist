const process = require('node:process');
// Rasterise today's Market drawings. Flutter tokens come from type/build.mjs.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../../..');
const studyOnly = process.argv.includes('--study-only');
async function render() {
  const { printArt } = await import('../lettering/assets.mjs');
  const { signature } = await import('../lettering/signatures.mjs');
  const { chromium } = require(path.join(root, 'e2e/node_modules/playwright'));
  const runtime = path.join(root, 'app/assets/market');
  const catalog = path.join(root, 'app/widgetbook/assets/market');
  if (!studyOnly) fs.mkdirSync(runtime, {recursive: true});
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({deviceScaleFactor: 3});
    if (!studyOnly) {
      for (const edition of ['full', 'reverse']) {
        const svg = signature('sprig', 'horizontal-small', edition);
        await page.setContent('<style>body{margin:0}svg{display:block;width:144px}</style>'+svg);
        await page.locator('svg').screenshot({omitBackground:true, path:path.join(runtime, 'sprig-'+edition+'.png')});
      }
    }
    for (const [file, svg] of Object.entries(printArt())) {
      if (studyOnly && file !== 'groceries/yogurt.svg') continue;
      const item = file.startsWith('groceries/');
      if (!(file.startsWith('characters/') && !file.includes('-face')) && !item) continue;
      // Tomato the character and tomatoes in the produce aisle share a basename.
      const name = file === 'groceries/tomato.svg' ? 'tomatoes' : path.basename(file, '.svg');
      const width = item ? 56 : 152;
      await page.setContent('<style>body{margin:0}svg{display:block;width:'+width+'px}</style>'+svg);
      const png = await page.locator('svg').screenshot({omitBackground:true});
      if (!studyOnly) fs.writeFileSync(path.join(runtime, name+'.png'), png);
      if (!item || ['yogurt', 'banana', 'bag', 'milk', 'salt'].includes(name)) {
        fs.writeFileSync(path.join(catalog, name+'.png'), png);
      }
    }
  } finally { await browser.close(); }
}
render().catch(error=>{console.error(error);process.exitCode=1;});
