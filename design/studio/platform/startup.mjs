// Launch art only for the native preview. Keep the existing startup colours.
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { createRequire } from 'node:module';
import { marks } from '../identity/marks.mjs';
import { paper } from '../lettering/signatures.mjs';
import { ios, paths, res } from './art.mjs';

const size = 128;
const fruit = 104;
const scale = fruit / 120;
const offset = (size - fruit) / 2;
const androidOffset = (288 - fruit) / 2;

function drawable(mark) {
  const apple = paths(mark, paper).map((path) => `        <path ${path}/>`).join('\n');
  return Buffer.from(`<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="288dp" android:height="288dp"
    android:viewportWidth="288" android:viewportHeight="288">
    <group android:translateX="${androidOffset}" android:translateY="${androidOffset}"
        android:scaleX="${scale}" android:scaleY="${scale}">
${apple}
    </group>
</vector>
`);
}

export async function addStartup(files) {
  // The full bounding square fits inside Android 12's central 192 dp circle.
  assert(fruit * Math.SQRT2 < 192);
  const { chromium } = createRequire(import.meta.url)('../../../e2e/node_modules/playwright');
  const browser = await chromium.launch();
  try {
    for (const dark of [false, true]) {
      const mode = dark ? 'dark' : 'light';
      const mark = dark ? marks.apple.mono : marks.apple.color;
      const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" color="${paper}"><g transform="translate(${offset} ${offset}) scale(${scale})">${mark}</g></svg>\n`);
      files.set(`web/splash/mark-${mode}.svg`, svg);
      files.set(`${res}/drawable${dark ? '-night' : ''}/splash_mark.xml`, drawable(mark));
      for (const factor of [1, 2, 3]) {
        const page = await browser.newPage({
          viewport: { width: size, height: size }, deviceScaleFactor: factor,
        });
        await page.setContent(`<style>body{margin:0}img{display:block;width:100%}</style><img src="data:image/svg+xml;base64,${svg.toString('base64')}">`);
        await page.locator('img').evaluate((img) => img.decode());
        const png = await page.screenshot({ omitBackground: true });
        assert.equal(png.readUInt32BE(16), size * factor);
        assert.equal(png.readUInt32BE(20), size * factor);
        const name = `LaunchImage${dark ? '-dark' : ''}${factor > 1 ? `@${factor}x` : ''}.png`;
        files.set(`${ios}/Assets.xcassets/LaunchImage.imageset/${name}`, png);
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
}
