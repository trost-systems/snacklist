import { readFileSync } from 'node:fs';
import { flavours, resolve } from '../../colour/palette.mjs';
import { embedded, exportStudy, images, read, symbols, uri } from '../assets.mjs';
import { productScript } from '../products.mjs';

const strings = ['en','de'].map(lang =>
  JSON.parse(read('../../../app/l10n/app_' + lang + '.arb')));
const copy = Object.fromEntries([
  'undo','fieldName','fieldBrand','itemQuantity','fieldProperties','cancel',
  'close','done','onboardingBack','chipStoreShort','retry','editSheet',
].map(id => {
  const values = strings.map(pack => pack[id]);
  if (values.some(v => typeof v !== 'string')) throw Error('Missing app text ' + id);
  return [id, values];
}));
const study = {
  copy,
  covers: Object.fromEntries(flavours.map(name => [
    name.toLowerCase(), resolve('whole', name, 'light'),
  ])),
  icons: symbols([
    'open_in_full','photo_camera','image','check','add',
    'arrow_back','expand_more','photo_library','close','replay','dark_mode',
    'light_mode','group','undo','delete','arrow_forward',
  ]),
  sample: uri(readFileSync(new URL('../../lists/shampoo.webp', import.meta.url)), 'image/webp'),
  art: images(['berry','pickle','tomato','lemon','bag']),
  items: {
    shampoo:['Shampoo','Shampoo'], paste:['Toothpaste','Zahnpasta'], bread:['Bread','Brot'],
    oil:['Olive oil','Olivenöl'], milk:['Oat milk','Hafermilch'], eggs:['Eggs','Eier'],
    tomatoes:['Tomatoes','Tomaten'],
  },
};

exportStudy({
  name: 'market-photo.html',
  html: read('photo/index.html'),
  css: read('photo/study.css'),
  script: 'const study = ' + embedded(study) + ';\n' + productScript(Object.values(study.items)) + read('photo/study.js'),
});
