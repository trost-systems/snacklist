import { groceries } from '../entry/journey/art.mjs';
import { printArt } from '../lettering/assets.mjs';

// Selected artwork only. The first-trip ingredients also appear in
// MarketProduct, so a shopper can see the same drawing on every surface.
export function libraryArt() {
  const art = printArt();
  for (const [name, drawing] of Object.entries(groceries)) {
    const path = 'groceries/' + name + '.svg';
    if (path in art) throw Error('Duplicate product artwork ' + path);
    art[path] = drawing.replace('class="food" aria-hidden="true"', 'class="print"');
  }
  return art;
}
