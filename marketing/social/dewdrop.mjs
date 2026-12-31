// The social renderer and the standalone handoff consume the same masters.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const outroFrames = 72;
export const dewdrop = (suffix) =>
  fileURLToPath(new URL('../../design/brand/market/dewdrop/dewdrop' + suffix, import.meta.url));
export const outroFilm = (vertical) => dewdrop(vertical ? '-9x16.mp4' : '-4x5.mp4');

// Check both streams at the actual cut. Duration alone cannot detect a stale
// picture, an extra chime or a shifted musical entrance.
export function checkDewdrop(file, vertical, startFrame = 0) {
  const decode = (input, ...args) =>
    execFileSync('ffmpeg', ['-v', 'error', '-i', input, ...args, '-'], { maxBuffer: 8 * 1024 * 1024 });
  const samples = (input, first) => {
    const bytes = decode(input, '-vn', '-af',
      'atrim=start_sample=' + first * 1600 + ':end_sample=' + (first + outroFrames) * 1600,
      '-ar', '48000', '-ac', '2', '-f', 'f32le');
    return new Float32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4);
  };
  const expected = samples(dewdrop('.wav'), 0);
  const mix = samples(file, startFrame);
  if (mix.length !== 2 * outroFrames * 1600 || mix.length !== expected.length)
    throw Error('Incomplete Dewdrop in ' + file);
  let noise = 0;
  let power = 0;
  for (let i = 0; i < mix.length; i++) {
    noise += (mix[i] - expected[i]) ** 2;
    power += expected[i] ** 2;
  }
  if (!power || noise / power > 0.01) throw Error('Check Dewdrop timing and level in ' + file);
  const height = vertical ? 192 : 135;
  const stride = 108 * height * 3;
  const picture = (input, first) =>
    decode(input, '-an', '-vf', 'trim=start_frame=' + first +
      ',setpts=PTS-STARTPTS,scale=108:' + height + ':flags=area,format=rgb24', '-f', 'rawvideo');
  const source = picture(outroFilm(vertical), 0);
  const cut = picture(file, startFrame);
  if (cut.length !== outroFrames * stride || source.length !== cut.length)
    throw Error('Incomplete Dewdrop picture in ' + file);
  for (let offset = 0; offset < cut.length; offset += stride) {
    let error = 0;
    for (let i = offset; i < offset + stride; i++) error += Math.abs(cut[i] - source[i]);
    if (error / stride > 1) throw Error('Check Dewdrop picture at frame ' + offset / stride + ' in ' + file);
  }
}
