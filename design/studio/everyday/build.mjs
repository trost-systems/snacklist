// An offline first-impression review from real, checked Flutter frames.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { encodeFrame } from '../entry/captures.mjs';
import { printArt } from '../lettering/assets.mjs';
import { signature } from '../lettering/signatures.mjs';
import { checkedFrame } from '../products/recording.mjs';
import { embedded, exportStudy, uri } from '../web/assets.mjs';
import { sizes, supportFrames } from './support.mjs';

const [personal, prices] = process.argv.slice(2);
const support = personal === '--support';
assert(personal && prices, 'Pass both capture directories, or --support and its capture directory.');
const read = (file) => readFileSync(new URL(file, import.meta.url), 'utf8');
const frames = support ? supportFrames(prices) : {};
const art = printArt();
const figures = {};
for (const [mode, fruit] of [['light', 'pickle'], ['dark', 'berry']]) {
  const logo = mode === 'dark' ? 'reverse' : 'full';
  figures[mode] = {
    logo: uri(signature('sprig', 'horizontal', logo)),
    small: uri(signature('sprig', 'horizontal-small', logo)),
    runner: uri(art['characters/' + fruit + '.svg']),
  };
  if (support) continue;
  for (const language of ['en', 'de']) {
    const key = language + '-' + mode;
    const take = (screen, price = false) => {
      const file = price
        ? join(prices, `price-${language}-1.0-${mode}-${screen}.png`)
        : join(personal, `${fruit}-${mode}-${language}-358-${screen}.png`);
      const data = checkedFrame(file, price ? ['banana'] : []);
      assert.deepEqual([data.readUInt32BE(16), data.readUInt32BE(20)], [1074, 2340], file);
      // Skip only the status inset. The bottom navigation is part of the proof.
      return encodeFrame(file, 716, 85, '1074x2199+0+141');
    };
    frames[key] = [
      ['eve', 'choice', 'saved'].map((name) => take(name)),
      ['weight', 'saved', 'open'].map((name) => take(name, true)),
      ['name', 'account', 'notifications'].map((name) => take(name)),
    ];
  }
}
const languages = JSON.parse(read('copy.json'));
if (support) {
  const copy = JSON.parse(read('support.json'));
  for (const lang of ['en', 'de']) Object.assign(languages[lang], copy[lang]);
}
const data = { frames, figures, languages, sizes: support ? sizes : undefined };
exportStudy({
  name: support ? 'market-support.html' : 'market-everyday.html',
  html: read('index.html'),
  css: read('review.css'),
  script: 'const study = ' + embedded(data) + ';\n' + read('review.js'),
});
console.log('Verified', Object.keys(frames).length * 9, 'Flutter captures.');
