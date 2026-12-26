// Require the row art at build time and again for the actual offline page
// the encoder will film. Include the food in the pan and the dinner scene.
import { preflight } from '../../products/check.mjs';
import { sceneProducts } from '../../products/scenes.mjs';

export function checkKitchen({ art, script }) {
  const products = sceneProducts('last-drop');
  preflight(products.keys());
  for (const lang of ['en', 'de']) {
    const { product, olives } = script[lang];
    for (const [label, svg, id] of [[product, art.oil, 'oil'], [olives, art.jar, 'olives']]) {
      const match = products.get(label.toLowerCase());
      if (match?.id !== id || !svg || match.svg !== svg) {
        throw Error('Check the Last drop drawing for ' + label + ' in ' + lang);
      }
    }
  }
}
