// `compose.mjs --market`: the Market preview's phone covers (design/studio/listing: its scenes,
// art and cover) with captions.yaml's `market` words, over the Flutter frames that
// scripts/store-screenshots.sh --market left in out/market/raw/{squeeze,editor}.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { coverTab, drawCover } from '../../design/studio/listing/draw.mjs';
import { records } from '../../design/studio/listing/scenes.mjs';
import { checkedFrame } from '../../design/studio/products/recording.mjs';
import { marketCaptionsFor } from './captions.mjs';
import { SETS } from './sets.mjs';

/** Writes the locale's Market covers under `out` and returns what compose's record() needs. */
export async function marketFrames({ browser, locale, stores, sets, only, out, work }) {
  const words = marketCaptionsFor(locale);
  const chosen = records().filter((r) => r.locale === locale && stores.includes(SETS[r.set].store) && sets.includes(r.set) && (!only.length || only.includes(r.id)));
  const tab = await coverTab(browser);
  const made = [];
  for (const scene of chosen) {
    const { h, s, alt, status } = words[scene.id];
    const src = join(out, 'raw', scene.frame.startsWith('editor-') ? 'editor' : 'squeeze', scene.frame);
    if (!existsSync(src)) throw new Error(`no Market frame ${src}: run scripts/store-screenshots.sh --market without --compose-only`);
    // Refuses a frame filmed without the current product drawings.
    checkedFrame(src, scene.required);
    const { png, place: [left, top, width, height], ratio } = await drawCover(tab, { ...scene, words: { title: h, line: s, alt } });
    const held = ['blocked', 'on-hold'].includes(status) ? `.${status.toUpperCase()}` : '';
    const file = join(out, scene.file.replace(/\.png$/, `${held}.png`));
    const cover = join(work, 'cover.png');
    mkdirSync(work, { recursive: true });
    mkdirSync(join(file, '..'), { recursive: true });
    writeFileSync(cover, png);
    const [x, y, cropWidth, cropHeight] = scene.crop;
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', cover, '-i', src, '-filter_complex',
      `[1]format=rgb24,crop=${cropWidth}:${cropHeight}:${x}:${y},scale=${width}:${height}:flags=lanczos[app];[0]format=rgb24[c];[c][app]overlay=${left}:${top}:format=rgb,format=rgb24`,
      '-frames:v', '1', file]);
    made.push({ file, size: scene.size, store: SETS[scene.set].store, text: ratio, locale, set: scene.set, shot: scene.id, status, alt, caption: [...h, ...s].join(' / ') });
  }
  await tab.close();
  return made;
}
