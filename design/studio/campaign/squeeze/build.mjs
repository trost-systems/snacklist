import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { out } from '../../lettering/assets.mjs';
import { orchard } from '../../lettering/orchard.mjs';
import { paper, signature } from '../../lettering/signatures.mjs';
import { resolve } from '../../colour/palette.mjs';
import { sceneProducts } from '../../products/scenes.mjs';
import { checkedFrame } from '../../products/recording.mjs';
import { embedded, exportStudy, uri } from '../../web/assets.mjs';
import { copy, cuts, time } from './script.mjs';

sceneProducts('squeeze');
const source = process.argv[2];
if (!source) throw Error('Pass the directory from market_history_test.dart');
const read = file => readFileSync(new URL(file,import.meta.url),'utf8');
const colors = resolve('whole','Lemon','light');
const art = file => read(file)
  .replace(/^<svg [^>]+>/,'')
  .replace(/<title>.*?<\/title>/,'')
  .replace(/<\/svg>\s*$/,'');
const inputs = {};
const images = [];
const hashes = new Map();

// The phone is 360 × 780 at 3×. Crop below the real field, above the
// synthetic keyboard inset. Retain the entire width and native pixel grid.
function shot(file) {
  const input = join(source,file + '.png');
  const bytes = checkedFrame(input);
  assert.equal(bytes.readUInt32BE(16),1080);
  assert.equal(bytes.readUInt32BE(20),2340);
  const value = bytes.toString('base64');
  if (hashes.has(value)) return hashes.get(value);
  const n = images.length;
  const png = execFileSync('magick',[input,'-crop','1080x1080+0+0','+repage','-strip','png:-']);
  assert.equal(png.readUInt32BE(20),1080);
  images.push(uri(png,'image/png'));
  hashes.set(value,n);
  return n;
}
for (const language of Object.keys(copy)) {
  const stem = 'squeeze-' + language;
  const point = JSON.parse(readFileSync(join(source,stem+'.json'),'utf8'));
  assert.equal(point.top,0);
  assert.equal(point.release,time.release-time.press);
  const [left,top,width,height] = point.row;
  assert(left>=0 && width>=300 && height>=48 && left+width<=360);
  assert(point.x>left && point.x<left+width && point.y>top && point.y<top+height);
  assert.equal(point.length,language === 'de' ? 4 : 5);
  assert(point.x > 275 && point.x < 350 && point.y > 112 && point.y < 208 && point.bottom <= 360);
  inputs[language] = {
    point,
    type:Array.from({length:point.length},(_,i) => shot(stem+'-type-'+(i+1))),
    tap:Array.from({length:21},(_,i) => shot(stem+'-tap-'+i)),
    saved:shot(stem+'-added'),
  };
}
const study = {
  cuts, time, copy, colors, paper, inputs, images,
  parts:art('parts.svg'), tooth:art('tooth.svg'),
  compact:uri(signature('sprig','horizontal-small')),
  mark:uri(signature('sprig','horizontal')),
  orchard:{...orchard, names:{sprig:orchard.names.sprig}},
};
const code = [
  read('../../identity/apple.js'),read('../../identity/lift.js'),
  'const story = '+embedded(study)+';',read('film.js'),read('player.js'),
].join('\n');

const dist = new URL('squeeze/', out);
mkdirSync(dist,{recursive:true});
writeFileSync(new URL('story.json',dist),JSON.stringify({cuts,time,copy},null,2)+'\n');
exportStudy({
  name:'market-squeeze.html', html:read('player.html'), css:read('player.css'), script:code,
});
console.log(images.length,'unique Flutter frames, two languages, three formats.');
