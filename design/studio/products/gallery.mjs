// Produce one offline, bilingual review and a small sample for T3.
import { readFileSync } from 'node:fs';
import { signature } from '../lettering/signatures.mjs';
import { flavours } from '../colour/palette.mjs';
import { embedded, exportStudy, images, symbols, uri } from '../web/assets.mjs';
import { productNames } from './names.mjs';
import { departments, shelf } from './shelf.mjs';
import { productPng } from './png.mjs';

const read = (file) => readFileSync(new URL(file, import.meta.url), 'utf8');
const inventory = shelf();
const icons = symbols([
  'dark_mode',
  'light_mode',
  'expand_more',
  'arrow_forward',
  'arrow_back',
  'check',
  'close',
  'list',
  'visibility_off',
  'star',
  'star_border',
]);
// A few utility marks absent from the bundled study subset.
icons.find =
  '<svg class="market-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.8"/><path d="M16 16l5 5"/></svg>';
icons.eye =
  '<svg class="market-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M2 12Q12 -3 22 12 12 27 2 12Z"/><circle fill="currentColor" cx="12" cy="12" r="3"/></svg>';
for (const sample of [false, true]) {
  const keys = new Set(inventory.slice(0, 24).flatMap((p) => [p.id, ...p.related]));
  const chosen = sample ? inventory.filter((p) => keys.has(p.id)) : inventory;
  const items = chosen.map(({ svg, ...rest }) => ({ ...rest, src: uri(svg) }));
  const groups = new Set(items.map((p) => p.section));
  const data = {
    sample,
    items,
    icons,
    flavours,
    groups: Object.fromEntries(Object.entries(departments).filter(([id]) => groups.has(id))),
    mark: uri(signature('sprig', 'horizontal-small')),
    mascots: images(flavours.map((name) => name.toLowerCase())),
  };
  exportStudy({
    name: sample ? 'market-illustrations-inline.html' : 'market-illustrations.html',
    html: read('gallery.html'),
    css: read('gallery.css'),
    script: 'const study = ' + embedded(data) + ';\n' + productNames.toString() + '\n' +
      productPng.toString() + '\n' + read('gallery.js'),
  });
}
