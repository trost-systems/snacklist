// From the repo root, node design/studio/identity/build.mjs
// No network, app build, account or media service is involved.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import process from 'node:process';
import { clock, ink, marks, names, palettes, read, themes } from './marks.mjs';

const root = new URL('../../../', import.meta.url);
const out = new URL('../out/', import.meta.url);
const working = new URL('identity/', out);
const file = (name) => new URL(name, root);
const fonts = 'site/public/fonts/';
const brico = 'bricolage-grotesque-latin-standard-normal';
const artwork = JSON.parse(execFileSync(process.execPath, [
  '-e',
  `const themes = ${JSON.stringify(themes)};\n${read('../pop/art.js')}\n${read('../pop/print-art.js')}`,
]));
const runners = Object.fromEntries(
  Object.keys(themes).map((theme) => [theme, artwork['characters/' + theme.toLowerCase() + '.svg']]),
);
const symbols = Object.keys(marks);
const alphabet = Object.keys(names);
const wave = fileURLToPath(file('design/brand/sounds/17-R-on-the-taps.wav'));
// Only the interactive proof uses this small listening copy. The films use the WAV.
mkdirSync(working, { recursive: true });
// A seekable file lets the encoder include its delay so the first tap stays in sync.
const listen = new URL('listen.mp3', working);
execFileSync('ffmpeg', [
  '-v',
  'error',
  '-y',
  '-i',
  wave,
  '-map_metadata',
  '-1',
  '-codec:a',
  'libmp3lame',
  '-b:a',
  '128k',
  fileURLToPath(listen),
]);
const audio = readFileSync(listen, 'base64');
const groceries = Object.fromEntries(
  ['paste', 'oil', 'salt'].map((key) => [key, artwork['groceries/' + key + '.svg']]),
);
const data = { marks, names, themes, ink, clock, runners, groceries, palettes };
const motion = ['apple.js', 'lift.js', 'motion.js'].map(read).join('\n');
const inter = readFileSync(file(fonts + 'inter-latin-wght-normal.woff2'), 'base64');
const css = read('review.css').replace('/*BRICO*/', readFileSync(file(fonts + brico + '.woff2'), 'base64'));
const notices = ['bricolage-grotesque', 'inter'].map((name) =>
  readFileSync(file(fonts + 'OFL-' + name + '.txt'), 'utf8')
).join('\n\n');
function assemble(template, styles, script, kit) {
  return read(template)
    .replace('/*STYLE*/', () => styles.replace('/*INTER*/', inter))
    .replace('/*DATA*/', () => JSON.stringify(kit).replaceAll('<', '\\u003c'))
    .replace('/*REVIEW*/', () => read(script))
    .replace('/*MOTION*/', () => motion)
    .replace('<!--ART-->', () => read('squeeze.svg'))
    .replace('<!--LICENSES-->', () => notices.replaceAll('&', '&amp;').replaceAll('<', '&lt;'))
    .replace('/*LISTEN*/', audio);
}
const html = assemble('page.html', css, 'review.js', data);
const applePage = assemble('apple.html', read('apple.css'), 'apple-review.js', {
  ink,
  clock,
  palettes,
  marks: { apple: marks.apple },
  names: { market: names.market },
});

const svg = (viewBox, body, color = ink) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" fill="currentColor" color="${color}"><title>Snacklist</title>${body}</svg>`;
const relative = (x, y, width, box, body) =>
  `<svg x="${x}" y="${y}" width="${width}" height="${
    width * box.split(' ')[3] / box.split(' ')[2]
  }" viewBox="${box}">${body}</svg>`;
const nameAt = (name, x, middle, width) => {
  const box = name.viewBox.split(' ').map(Number);
  return relative(x, middle - width * box[3] / box[2] / 2, width, name.viewBox, name.paths.join(''));
};
const markAt = (key, x, center, width) => {
  const mark = marks[key];
  const size = key === 'tile' ? width * 0.86 : width;
  return relative(x + (width - size) / 2, center - size / 2, size, mark.box, mark.color);
};

writeFileSync(new URL('identity.html', out), html);
writeFileSync(new URL('apple-motion.html', out), applePage);
const files = [];
function save(name, value) {
  files.push(name);
  writeFileSync(new URL(name, working), value);
}
save('review.html', html);
save('apple-motion.html', applePage);
save('last-squeeze.svg', read('squeeze.svg'));
save('font-notices.txt', notices);
for (const key of symbols) {
  const mark = marks[key];
  save(key + '.svg', svg(mark.box, mark.color));
  save(key + '-small.svg', svg(mark.box, mark.small ?? mark.color));
  save(key + '-ink.svg', svg(mark.monoBox ?? mark.box, mark.mono));
  if (mark.tinyInk) save(key + '-small-ink.svg', svg(mark.box, mark.tinyInk));
  save(key + '-reverse.svg', svg(mark.monoBox ?? mark.box, mark.mono, '#fff8e9'));
  for (const id of alphabet) {
    save(
      key + '-' + id + '.svg',
      svg('0 0 640 144', markAt(key, 8, 72, 128) + nameAt(names[id], 151, 72, 478)),
    );
  }
}
for (const id of alphabet) save(id + '.svg', svg(names[id].viewBox, names[id].paths.join('')));

// A compact repository preview. Keep the fully interactive file in ignored out/.
const proof = svg(
  '0 0 990 405',
  `<rect width="990" height="405" rx="26" fill="#fff8e9"/>` +
    symbols.map((key, i) => {
      const x = 330 * i;
      const mark = marks[key];
      return markAt(key, x + 85, 109, 160) +
        nameAt(names.market, x + 44, 239, 242) +
        `<text x="${
          x + 165
        }" y="302" font-family="system-ui,sans-serif" font-size="21" font-weight="650" text-anchor="middle">${
          'ABC'[i]
        } · ${mark.title}</text>` +
        `<g color="#fff8e9" fill="currentColor"><rect x="${
          x + 101
        }" y="326" width="128" height="56" rx="21" fill="${ink}"/>` +
        relative(x + 121, 346, 16, mark.monoBox ?? mark.box, mark.tinyInk ?? mark.mono) +
        relative(x + 151, 342, 24, mark.monoBox ?? mark.box, mark.tinyInk ?? mark.mono) +
        relative(x + 189, 338, 32, mark.monoBox ?? mark.box, mark.mono) + '</g>';
    }).join(''),
) + '\n';
if (process.argv.includes('--preview')) writeFileSync(new URL('lineup.svg', import.meta.url), proof);
else if (read('lineup.svg') !== proof) throw Error('Review visual changes, then rebuild with --preview.');
save('lineup.svg', proof);
save(
  'READ-ME.txt',
  [
    'SNACKLIST    /    SYMBOL AND LETTERING STUDY    /    DRAFT',
    'Open review.html offline. Use the controls to compare symbols and switch lettering.',
    'Open apple-motion.html for the second round. The apple is the working symbol.',
    'Only Tile and Current reference existing artwork. All combinations and other art are studies.',
    'Use the existing masters in design/brand for published work. The sound is a listening copy.',
    'The vector files are transparent. Reverse versions need a dark surface.',
    'Use the small version through 24 px. The control lettering in the review is Inter.',
    'The current name and campaign headline use Bricolage Grotesque. Font notices are included.',
  ].join('\n') + '\n',
);
execFileSync('zip', ['-q', '-X', '-FS', '../Snacklist-identity-study.zip', ...files], { cwd: working });
console.log(
  'Built identity.html (' + html.length + ' characters) and the study with ' + files.length + ' files.',
);
