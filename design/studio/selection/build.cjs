// Build after running the isolated test/selection_test.dart with SELECTION_OUT.
const { execFileSync } = require('node:child_process');
const { readFileSync, writeFileSync } = require('node:fs');
const { join, resolve } = require('node:path');
const process = require('node:process');
const out = resolve(__dirname, '../out');
const frames = process.env.SELECTION_OUT ?? join(out, 'selection-frames');
const read = (file) => readFileSync(join(__dirname, file), 'utf8');
const themes = JSON.parse(read('../pop/themes.json'));
const covers = {};
const shots = {};
function add(id, name) {
  // Keep the 2× raster for the small ticks and type on high-density phones.
  const data = execFileSync('magick', [
    join(frames, name + '.png'),
    '-define',
    'heic:speed=7',
    '-define',
    'heic:chroma=444',
    '-quality',
    '44',
    'avif:-',
  ]);
  shots[id] = 'data:image/avif;base64,' + data.toString('base64');
}
for (const name of ['Pickle', 'Berry', 'Lemon', 'Tomato']) {
  covers[name] = themes[name].cover;
  for (const mode of ['light', 'dark']) {
    for (const fill of ['ink', 'colour']) {
      for (const lang of ['en', 'de']) {
        const id = [name.toLowerCase(), mode, fill, lang].join('-');
        add(id, id + '-1');
      }
    }
  }
}

for (const id of ['focus', 'hover', 'press', 'disabled']) add(id, id);
add('off', 'toggle-false-5');
add('large', 'pickle-light-colour-de-2');
const data = { covers, shots };
const page = read('page.html')
  .replace('/*DATA*/', () => JSON.stringify(data).replaceAll('<', '\\u003c'))
  .replace('/*LOGIC*/', () => read('review.js'));
writeFileSync(join(out, 'selection.html'), page);
console.log(`${Object.keys(shots).length} Flutter frames in selection.html (${page.length} characters)`);
