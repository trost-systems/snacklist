// A tabbed journey uses the Flutter tests' exact screens and tap bounds.
// The tabs float into the home inset. Leave 12 points of paper under their
// bottom edge at y=754. Keep the same crop in film and both guides.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import { resolve as colour } from '../colour/palette.mjs';
import { encodeFrame, silentFilm } from './captures.mjs';
import { writeGuide } from './guided-page.mjs';

const frameHeight = 754 + 12 - 47;
const phone = '1074x' + (frameHeight * 3) + '+0+141';

export function journey({
  id, title, guide, instruction, clips, groups, columns, bandsFor, quality = 60,
}) {
  const directory = process.argv[2];
  if (!directory) throw Error('Pass SCREENSHOT_DIR from the matching Flutter test.');
  const read = key => JSON.parse(readFileSync(resolve(directory, id + '-' + key + '.json'), 'utf8'));
  const frame = key => resolve(directory, id + '-' + key + '.png');
  const still = step => frame('pickle-light-' + step);

  function video({ label, caption, alt, cover, suffix = '', parts }) {
    const names = parts.flatMap(part => {
      if (typeof part === 'string') part = { motion: part };
      if (Array.isArray(part)) return Array(part[1]).fill(part[0]);
      const { motion, count = 21 } = part;
      return Array.from({ length: count }, (_, i) => 'motion-' + id + '-' + motion + '-' + i);
    });
    const filename = 'market-' + id + suffix + '.mp4';
    const movie = silentFilm(key => key.startsWith('motion-')
      ? resolve(directory, 'first-' + key + '.png') : still(key), filename, names, frameHeight);
    const poster = encodeFrame(still(cover), 716, 84, phone);
    const seconds = (names.length / 30).toFixed(1);
    console.log(filename, names.length, 'frames ·', seconds, 'seconds');
    return `<details><summary>${label} · ${seconds} seconds</summary>
    <p>${caption}</p>
    <figure><video controls playsinline muted preload="none" width="716" height="${2 * frameHeight}" poster="${poster}"
      src="${movie}" aria-label="${alt}"></video>
    <a download="${filename}">Download the silent MP4</a></figure></details>`;
  }

  function extras() {
    return clips.map(video).join('') +
      groups.map(([caption, shots]) => `<details><summary>${caption}</summary><div class="variations">
      ${shots.map(([key, label]) => `<figure><figcaption>${label}</figcaption>
        <img alt="${label} · Flutter" loading="lazy" src="${encodeFrame(frame(key),716,84,phone)}" width="358" height="${frameHeight}"></figure>`).join('')}
    </div></details>`).join('');
  }

  for (const compact of [true, false]) {
    if (compact && process.argv.includes('--full')) continue;
    if (!compact && process.argv.includes('--compact')) continue;
    writeGuide({
      id, title, compact, file: frame, guide: { ...guide, briefFirst: true }, instruction,
      measurements: read, frameHeight, quality, extras, bandsFor,
      style: `.steps{grid-template-columns:${columns}}
      .steps button{padding-inline:2px;grid-column:auto}
      main[data-scene=confirm] #next{
        background:transparent;border-color:currentColor;
        color:${colour('whole','Pickle','light').error}
      }
      @media(prefers-color-scheme:dark){
        main[data-scene=confirm] #next{color:${colour('whole','Pickle','dark').error}}
      }
      @media(max-width:380px){.steps{grid-template-columns:1fr 1fr}.steps button:nth-child(n){grid-column:auto}}
      .variations{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(224px,100%),1fr));gap:16px}
      .variations figure{margin:0 auto;width:100%;max-width:358px}
      .variations img{display:block;width:100%;height:auto;border-radius:12px}
      .variations figcaption{font-size:15px;font-weight:650;margin:10px 0}
      @media(max-width:654px){
        .walk{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:auto;gap:10px 8px}
        .walk>*,.chapter>*{grid-column:1/-1}
        .viewer{grid-row:auto;order:3}
        #state{order:0;padding:6px 6px 0}
        #state h1{margin-bottom:5px}
        #next,#second{order:1;align-self:stretch}
        #next svg{flex:none}
        #next:has(+ #second:not([hidden])),#second{grid-column:auto;padding-inline:8px}
        #second{order:2}
        .steps{order:4}.choices{order:5}.meta{order:6}
      }
      @media(max-width:319px){#next:has(+ #second:not([hidden])),#second{grid-column:1/-1}}`,
    });
  }
}
