// Local edit of the selected ElevenCreative takes. No API calls in this file.
// Each entry is [take, offset from caption in seconds, mix treatment].
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const tracks = {
  yogurt: [['a02'], ['a11'], ['a22'], ['a31', 0.02, 'laugh'], ['a42', 0.3]],
  camping: [
    ['b01'],
    ['b11', 0.16, 'bright'],
    ['b12', 0.16, 'low'],
    ['b22', 0.04, 'sheepish'],
    ['b41', 0.04],
    ['b52', 0.15, 'bright'],
    ['b61'],
  ],
  pasta: [
    ['c01', 0.07],
    ['c11', -0.02, 'store'],
    ['c21', 0, 'phone'],
    ['c32', 0],
    ['c41', -0.02, 'store'],
    ['c51', 0, 'phone'],
    ['c61', -0.08],
    ['c71', -0.12, 'phone'],
    ['c82', 0.04],
  ],
};
const rate = 48000;
const filter = {
  handset:
    'highpass=f=240,lowpass=f=4700,equalizer=f=1450:t=q:w=1:g=1.5,acompressor=threshold=0.11:ratio=3',
  room: 'highpass=f=105,lowpass=f=10600,aecho=0.95:0.92:33:0.065',
  phone: 'highpass=f=340,lowpass=f=3400,equalizer=f=1530:t=q:w=1:g=2,acompressor=threshold=0.11:ratio=3',
  store: 'asetrate=50200,aresample=48000,highpass=f=170,lowpass=f=6100,aecho=0.94:0.9:44:0.12',
  bright: 'asetrate=51600,aresample=48000',
  low: 'asetrate=43400,aresample=48000',
  sheepish: 'asetrate=46000,aresample=48000',
};
function voice(file, fx, from = 0, to = Infinity) {
  const trim = from || to !== Infinity ? 'atrim=start=' + from + (to === Infinity ? '' : ':end=' + to) : '';
  const chain = [trim, 'aresample=48000', filter[fx], 'highpass=f=76'].filter(Boolean).join(',');
  const pcm = execFileSync('ffmpeg', [
    '-v',
    'error',
    '-i',
    (file.includes('-') ? 'out/callback/takes/' : 'out/takes/') + file + '.mp3',
    '-af',
    chain,
    '-ar',
    '48000',
    '-ac',
    '1',
    '-f',
    'f32le',
    '-',
  ]);
  const raw = new Float32Array(pcm.buffer, pcm.byteOffset, pcm.length / 4);
  // Only cut into the silent parts between phrases. Preserve the laugh and the dry pause.
  if (fx === 'tent')
    return Float32Array.from([...raw.subarray(0, 1.29 * rate), ...raw.subarray(1.7 * rate)]);
  if (fx === 'plain')
    return Float32Array.from([
      ...raw.subarray(0, 0.61 * rate),
      ...raw.subarray(0.95 * rate, 1.67 * rate),
      ...raw.subarray(2.09 * rate, 3.32 * rate),
      ...raw.subarray(3.52 * rate),
    ]);
  if (fx !== 'laugh') return raw;
  // Remove just the silent centers of Sasha’s three long pauses.
  const chunks = [
    [0, 0.53],
    [0.83, 1.58],
    [1.92, 3.09],
    [3.29, 4.64],
  ].map(([a, b]) => raw.subarray(a * rate, b * rate));
  return Float32Array.from(chunks.flatMap((chunk) => Array.from(chunk)));
}

// Stereo source placement with a strong center for the phone speaker.
export function castMix(name, lines, end, cues, quick, output = name) {
  const n = Math.round(end * rate);
  const audio = new Float32Array(n * 2);
  let seed = 1793;
  function sample(i, x, pan = 0) {
    audio[2 * i] += x * (1 - pan);
    audio[2 * i + 1] += x * (1 + pan);
  }
  function layer(file, at, fx = '', db = -18, pan = 0, from = 0, to = Infinity) {
    const samples = voice(file, fx, from, to);
    const start = Math.round(at * rate);
    if (start < 0 || start + samples.length > n) throw Error('Clip does not fit ' + file);
    let squares = 0;
    let count = 0;
    for (const s of samples)
      if (Math.abs(s) > 0.008) {
        squares += s * s;
        count++;
      }
    const gain = 10 ** (db / 20) / Math.sqrt(squares / count);
    for (let i = 0; i < samples.length; i++) {
      const edge = Math.min(1, i / 240, (samples.length - i) / 480);
      sample(start + i, samples[i] * edge * gain, pan);
    }
  }
  function tone(time, hz, length, level, shift = 0) {
    for (let j = 0; j < length * rate; j++) {
      const x = j / rate;
      const env = Math.sin((Math.PI * x) / length) ** 2;
      sample(
        Math.round(time * rate) + j,
        level * env * Math.sin(2 * Math.PI * x * (hz + (shift * x) / length)),
      );
    }
  }
  // A lightly audible room tone keeps the pauses between voice tracks continuous.
  let low = 0;
  for (let i = 0; i < n; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    low = 0.96 * low + 0.04 * (seed / 2147483648 - 1);
    const env = Math.min((i / rate) * 4, ((n - i) / rate) * 2, 1);
    sample(i, env * low * (name === 'pasta' ? 0.008 : 0.001));
    if (name !== 'pasta') sample(i, cues[i] * (i / rate < lines.at(-1)[0] ? 0.18 : 0.29));
  }
  if (quick) {
    for (const [at, , , file, from, to, fx, delay = 0] of quick.cues) {
      if (!file) continue;
      const effect = fx === 'phone' ? 'handset' : fx === 'store' ? 'room' : fx;
      layer(
        file,
        at + delay,
        effect,
        fx === 'phone' ? -19 : -18,
        fx === 'phone' || fx === 'home' ? 0.07 : -0.04,
        from,
        to,
      );
    }
    if (name === 'pasta' && quick.id !== 'voices') {
      const change = lines.at(-3)[0];
      if (quick.titles) {
        for (const [i, [start]] of quick.titles.entries()) {
          const notes = i === 0 ? [660, 494, 392] : [494, 659, 988];
          notes.forEach((hz, j) => tone(start + 0.08 + j * 0.115, hz, 0.22, 0.036));
        }
      }
      for (const local of quick.id === 'call' ? [3.69, 9.16] : [3.31, 6.05, 11.23]) {
        const at = local + lines[0][0];
        tone(at, 830, 0.13, 0.021, 162);
        tone(at + 0.14, 974, 0.1, 0.013, -90);
      }
      for (const [dt, hz] of [
        [0.33, 587],
        [0.78, 740],
        [1.23, 880],
        [1.64, 1175],
        [1.8, 1480],
        [5.53, 880],
        [5.66, 1175],
      ])
        tone(change + dt, hz, 0.24, 0.044);
    } else if (name === 'camping') {
      quick.claims?.forEach((dt, i) => {
        const at = lines.at(-1)[0] + dt;
        tone(at + 0.04, [494, 587, 740, 988][i], 0.18, 0.047, 10);
        if (i === 3) tone(at + 0.16, 1480, 0.21, 0.023);
      });
      for (const t of [7.18, 7.34, 9.12, 9.28]) tone(t, 2560, 0.105, 0.017, 270);
    } else if (name === 'yogurt' && lines.length === 4) {
      tone(lines.at(-1)[0] + 0.65, 880, 0.19, 0.04);
      tone(lines.at(-1)[0] + 0.77, 1175, 0.21, 0.031);
    }
  } else {
    tracks[name].forEach(([file, offset = 0.13, fx], i) => {
      const pan = fx === 'phone' ? 0.12 : fx === 'store' ? -0.09 : 0;
      layer(file, lines[i][0] + offset, fx, pan ? -20 : -18, pan);
    });
    if (name === 'pasta') {
      layer('c91', 0.33, 'phone', -32, 0.22);
      layer('cx1', 15.67, 'phone', -32, 0.22);
      // Shopping cart squeaks at the two turns and a short checkout chime.
      for (const at of [7.95, 15.92]) {
        tone(at, 830, 0.14, 0.026, 162);
        tone(at + 0.16, 974, 0.1, 0.015, -90);
      }
      for (const [t, f] of [
        [24.05, 784],
        [24.29, 988],
        [26.24, 587],
        [26.39, 880],
        [26.54, 1175],
      ])
        tone(t, f, 0.32, 0.034);
    }
    if (name === 'camping') {
      // An awkward silence at the campsite.
      for (const t of [10.69, 10.86, 13.43, 13.61]) tone(t, 2560, 0.118, 0.016, 270);
    }
  }
  writeFileSync('out/' + output + '-mix.f32', new Uint8Array(audio.buffer));
  return ['-f', 'f32le', '-ar', String(rate), '-ac', '2', '-i', 'out/' + output + '-mix.f32'];
}
