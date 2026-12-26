// Offline reviews built from actual Flutter frames and measured controls.
import { Buffer } from 'node:buffer';
import { mkdirSync, writeFileSync } from 'node:fs';
import { flavours, modes } from '../colour/palette.mjs';
import { out } from '../lettering/assets.mjs';
import { encodeFrame, source, swatches, themeButtons } from './captures.mjs';

export function writeGuide({
  id, title, instruction, file, guide, measurements, extras,
  bandsFor, frameHeight = 699, style = '', quality = 53, compact,
}) {
  mkdirSync(out, { recursive: true });
  const steps = [...new Set(Object.entries(guide.scenes).map(([key, scene]) => scene.frame || key))];
  const pairs = compact ? { pickle: 'light', berry: 'dark' } : null;
  const keys = compact ? ['pickle-light', 'berry-dark']
    : flavours.flatMap(name => modes.map(mode => name.toLowerCase() + '-' + mode));
  const parts = [];
  const frames = {};
  const targets = {};
  const ids = new Map();
  for (const key of keys) {
    targets[key] = measurements(key);
    const group = frames[key] = {};
    for (const step of steps) {
      // Only reuse identical encoded rows. A sheet and its backdrop can
      // repeat independently without painting any synthetic UI.
      const bands = compact && bandsFor ? bandsFor(step) : [frameHeight];
      if (bands.at(-1) !== frameHeight) throw Error(`Incomplete capture at ${step}`);
      group[step] = bands.map((end, i) => {
        const y = bands[i - 1] ?? 0;
        const height = end - y;
        const area = '1074x' + height * 3 + '+0+' + ((47 + y) * 3);
        const data = encodeFrame(file(key + '-' + step), compact ? 358 : 716, compact ? quality : 82, area);
        if (!ids.has(data)) {
          ids.set(data, parts.length);
          parts.push(data);
        }
        return [height, ids.get(data)];
      });
    }
  }
  const options = compact ? themeButtons(['Pickle', 'Berry'], { pickle: 'Light', berry: 'Dark' }) : swatches;
  const html = source('field.html')
    .replace('<!--TITLE-->', title)
    .replace('<main>', compact ? '<main class="paired">' : '<main>')
    .replace('<!--INSTRUCTION-->', instruction)
    .replace('/*STYLE*/', () => [source('field.css'), source('editor.css'), source('sharing.css'), style].join('\n'))
    .replace('<!--SWATCHES-->', () => options)
    .replace('<!--EXTRAS-->', () => compact ? '' : extras())
    .replace('/*FRAMES*/', () => 'const review = ' + JSON.stringify({ guide, frames, parts, targets, pairs }) + ';')
    .replace('/*SCRIPT*/', () => source('guided.js'));
  const name = 'market-' + id + (compact ? '-inline' : '') + '.html';
  console.log(name, '·', parts.length, 'images ·', Buffer.byteLength(html), 'bytes');
  if (compact && Buffer.byteLength(html) > 510000) throw Error('Inline review exceeds the host limit.');
  writeFileSync(new URL(name, out), html);
}
