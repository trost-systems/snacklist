// Interactive reviews use the same release colours and Flutter frame encoder.
import { execFileSync } from 'node:child_process';
import { linkSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { flavours, resolve } from '../colour/palette.mjs';
import { out, printArt } from '../lettering/assets.mjs';
import { checkedFrame } from '../products/recording.mjs';

export const source = (name) => readFileSync(new URL(name, import.meta.url), 'utf8');
const art = printArt();
export const themeButtons = (names, subtitles = {}) => names.map((name) => {
  const id = name.toLowerCase();
  const c = resolve('whole', name, 'light');
  return `<button data-theme="${id}" style="--flavour:${c.cover};--on-flavour:${c['on-cover']}">
    <span aria-hidden="true">${art['characters/' + id + '-face.svg']}</span>${subtitles[id] ? '<span class="theme-label">' + name + '<small>' + subtitles[id] + '</small></span>' : name}
    <i aria-hidden="true"></i></button>`;
}).join('');
export const swatches = themeButtons(flavours);

export const encodeFrame = (file, width, quality, crop) => {
  const data = execFileSync('magick', [
    file, '-crop', crop, '+repage', '-resize', width + 'x', '-strip',
    '-quality', String(quality), 'avif:-',
  ]);
  return 'data:image/avif;base64,' + data.toString('base64');
};

// Every name is a Flutter frame. Repeating a still extends a pause without
// changing the timing of the transition. Skip the status and home insets.
export function silentFilm(read, file, names, height) {
  const movie = new URL(file, out);
  // Store each verified frame once, even during long holds. A numbered
  // sequence avoids buffering the entire film twice and keeps the encoder
  // independent of Node's stdin pipe. Publish only a finished file.
  const stage = mkdtempSync(fileURLToPath(new URL('.encode-', out)));
  try {
    const seen = new Map();
    for (const [i, name] of names.entries()) {
      const target = join(stage, String(i).padStart(6, '0') + '.png');
      const original = seen.get(name);
      if (original) {
        linkSync(original, target);
      } else {
        writeFileSync(target, checkedFrame(read(name)));
        seen.set(name, target);
      }
    }
    const encoded = join(stage, 'movie.mp4');
    execFileSync('ffmpeg', [
      '-hide_banner', '-loglevel', 'error', '-nostdin', '-framerate', '30',
      '-i', join(stage, '%06d.png'), '-an', '-vf',
      'crop=1074:' + height * 3 + ':0:141:exact=1,scale=716:' + height * 2 +
        ':flags=lanczos:out_color_matrix=bt709,format=yuv420p,setsar=1',
      '-c:v', 'libx264', '-threads', '2', '-crf', '15', '-colorspace', 'bt709',
      '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart',
      encoded,
    ], { timeout: 240_000 });
    renameSync(encoded, movie);
    return 'data:video/mp4;base64,' + readFileSync(movie).toString('base64');
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}
