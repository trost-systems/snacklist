// From repo root run node design/studio/lettering/build.mjs.
import { mkdirSync, writeFileSync } from 'node:fs';
import { ink, themes } from '../identity/marks.mjs';
import { orchard } from './orchard.mjs';
import { editions, formats, lettering, paper, signature, symbol, tile } from './signatures.mjs';
import { file, out, page, printArt } from './assets.mjs';

const root = new URL('lettering/', out);
const faces = Object.keys(lettering);
const images = printArt();
const colours =
  `:root{--ink:${ink};--paper:${paper};--pickle:${themes.Pickle.cover};--sheet:${themes.Pickle.light.paper};--rule:${themes.Tomato.light.rule}}`;

function detail(family) {
  const focus = lettering[family]().paths.slice(4, 7).join('');
  const x = family === 'market' ? 314 : 335;
  return `<svg role="img" aria-label="Detail of the k, l and i" viewBox="${x} -1 162 122" fill="currentColor">${focus}</svg>`;
}

function example(face) {
  const name = face === 'market' ? 'Market' : 'Sprig';
  return `<article aria-labelledby="${face}">
  <div class="label" id="${face}"><b>${face === 'market' ? 'A' : 'B'}</b>${name}</div>
  <div class="specimen" data-sample="close">
    <div class="hero"><div class="logo">${signature(face, 'stacked')}</div></div>
    <div class="reverse"><div class="stamp">${signature(face, 'horizontal-small', 'reverse')}</div></div>
  </div>
  <div class="specimen mobile" data-sample="header" hidden>
    <div class="sitebar"><div class="home">${
    signature(face, 'horizontal-small')
  }</div><strong>Sign in</strong></div>
    <div class="scene">
      <div class="headline">Last squeeze?<br>List it.</div>
      <div class="bottle">${file('../identity/squeeze.svg')}</div>
    </div>
    <div class="sign">
      <div><div class="home">${signature(face, 'horizontal-small')}</div>
        <div class="title">Groceries</div>
      </div>
      <div class="runner">${images['characters/pickle.svg']}</div>
    </div>
  </div>
  <div class="specimen" data-sample="detail" hidden>
    <div class="hero"><div class="inspection">${detail(face)}</div></div>
    <div class="reverse"><div class="tiny">${signature(face, 'word-small', 'reverse')}</div></div>
  </div>
</article>`;
}

const script = [
  file('../identity/apple.js'),
  file('../identity/lift.js'),
  'const proof = ' + JSON.stringify(orchard).replaceAll('<', '\\u003c') + ';',
  file('lettering.js'),
].join('\n');
const html = page(file('lettering.html'), colours + '\n' + file('lettering.css'), script)
  .replace('<!--PAIRS-->', () => faces.map(example).join('\n'));
function save(folder, name, svg) {
  const dir = new URL(folder + '/', root);
  mkdirSync(dir, { recursive: true });
  writeFileSync(new URL(name + '.svg', dir), svg + '\n');
}
for (const family of faces) {
  for (const format of formats) {
    for (const edition of editions) {
      // Outline type needs only ink and reverse.
      if (format.startsWith('word') && edition === 'full') continue;
      save(family, format + '-' + edition, signature(family, format, edition));
    }
  }
}
for (const edition of editions) save('symbol', 'apple-' + edition, symbol(edition));
save('symbol', 'apple-small', symbol('full', true));
for (const placement of ['avatar', 'tab', 'maskable']) save('symbol', placement, tile(placement));
writeFileSync(new URL('lettering.html', out), html);
console.log('Built lettering.html, two lettering families and the shared symbol set.');
