// An offline study can carry the rest of the library as one compressed
// resource. Keep the scripted rows synchronous, including the first frame.
// A deployed site should request only the groups it needs.
import { gzipSync } from 'node:zlib';
import { aliases, catalogue, lookup } from '../products/catalogue.mjs';
import { productNames } from '../products/names.mjs';
import { embedded, uri } from './assets.mjs';

export function requiredProduct(name) {
  const product = lookup(name,{ allowDetails:false });
  if (!product) throw Error('A study needs a drawing for ' + name);
  return product;
}

// Only illustration IDs, local assets and numeric placeholders go into
// the image tag. Never interpolate a shopper’s title or a file URL there.
function offlineProducts(scripted, bag, compressed) {
  const available = new Map(scripted);
  const known = productNames(available);
  const sources = new Map();
  let loading = false;
  let canUnpack = typeof DecompressionStream === 'function';
  let next = 0;
  let rest;
  const waiting = new Map();

  function source(id) {
    if (!id) return bag;
    if (!sources.has(id)) {
      sources.set(id,'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(rest.drawings[id]));
    }
    return sources.get(id);
  }

  async function unpack() {
    try {
      const bytes = Uint8Array.from(atob(compressed), c => c.charCodeAt(0));
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      const { drawings, names } = await new Response(stream).json();
      rest = { drawings, ...productNames(new Map(names)) };
      for (const img of document.querySelectorAll('img[data-goods-wait]')) {
        const name = waiting.get(img.dataset.goodsWait);
        if (name === undefined) continue;
        const id = rest.lookup(name);
        img.src = source(id);
        img.dataset.goods = id ?? 'bag';
        delete img.dataset.goodsWait;
      }
    } catch (error) {
      // The scripted items still work if gzip decoding is unavailable.
      canUnpack = false;
      console.warn('Using the packaged examples only.', error.name);
      for (const img of document.querySelectorAll('img[data-goods-wait]')) {
        delete img.dataset.goodsWait;
      }
    } finally {
      waiting.clear();
    }
  }

  return function picture(title) {
    const fixed = known.lookup(title,{allowDetails:false});
    const id = fixed?.id ?? rest?.lookup(title);
    let hold = '';
    if (!fixed && !rest && canUnpack) {
      // Read the full archive only on the first custom name. Update the
      // image in place so the field and the viewer keep their focus.
      const key = String(++next);
      waiting.set(key,title);
      hold = ' data-goods-wait="' + key + '"';
      if (!loading) {
        loading = true;
        void unpack();
      }
    }
    return '<img alt="" width="32" height="32" data-goods="' + (id ?? 'bag') + '"' +
      hold + ' src="' + (fixed?.src ?? source(id)) + '">';
  };
}

export function productScript(titles) {
  const { fold } = productNames();
  const fixed = [];
  for (const [en,de] of titles) {
    const product = requiredProduct(en);
    if (requiredProduct(de).id !== product.id) throw Error('Different products for '+en+' and '+de);
    for (const title of [en,de]) fixed.push([fold(title),{id:product.id,src:uri(product.svg)}]);
  }
  const drawings = Object.fromEntries(catalogue.map(p=>[p.id,p.svg]));
  const archive = gzipSync(JSON.stringify({drawings,names:aliases}),{level:9}).toString('base64');
  return productNames.toString() + '\n' + offlineProducts.toString() +
    '\nconst productPicture = offlineProducts(' + embedded(fixed) + ',study.art.bag,"' + archive + '");\n';
}
