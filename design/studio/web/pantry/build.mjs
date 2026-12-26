import { signature } from '../../lettering/signatures.mjs';
import { embedded, exportStudy, read, symbols, uri } from '../assets.mjs';
import { catalogue } from './catalogue.mjs';

const study = {
  icons: symbols(['dark_mode','light_mode','expand_more','arrow_forward','arrow_back','check']),
  items: catalogue().map(({ svg, ...data }) => ({ ...data, src: uri(svg) })),
  mark: uri(signature('sprig','horizontal-small')),
};

exportStudy({
  name: 'market-pantry.html',
  html: read('pantry/index.html'),
  css: read('pantry/study.css'),
  script: 'const study = ' + embedded(study) + ';\n' + read('pantry/study.js'),
});
