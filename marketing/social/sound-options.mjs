import { Buffer } from 'node:buffer';
// Offline audition mix. Reads the private ElevenLabs takes and leaves
// the approved brand and video masters alone. All offsets are in seconds.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { collection, sampleFrames, set } from './sound-set.mjs';

const { root } = set;
const library = collection === 'pencil' ? 'out/sound-desk/takes' : root + '/takes';
const rate = 48000;
const frames = (sampleFrames * rate) / 30;
const stereo = ['-ar', '48000', '-ac', '2'];
const raw = ['-f', 'f32le', ...stereo];
const tau = 2 * Math.PI;
const two = (n) => String(n).padStart(2, '0');
const ff = (...args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { maxBuffer: 10e6 });
const gain = (dB) => 10 ** (dB / 20);
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const rms = (x) => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length);
const pcm = (x) => new Float32Array(x.buffer, x.byteOffset, x.byteLength / 4);
const samples = (t) => Math.round(t * rate);
for (const d of ['wav', 'video']) mkdirSync(root + '/' + d, { recursive: true });
const takes = JSON.parse(readFileSync(library + '/index.json', 'utf8'));
const source = (i) => library + '/' + takes[i - 1].file;

let mix;
function layer(clip, at, level, pan = 0) {
  // Use the strongest 40 ms for balancing percussive and sustained layers.
  let peak = 0;
  for (let i = 0; i < clip.length; i += 1920) peak = Math.max(peak, rms(clip.subarray(i, i + 3840)));
  const g = gain(level) / peak;
  const start = samples(at) * 2;
  for (let i = 0; i < clip.length && i + start < mix.length; i++) {
    mix[i + start] += clip[i] * g * Math.sqrt(1 + (i % 2 ? pan : -pan));
  }
}
function take(
  number,
  at,
  level,
  {
    from = 0,
    to = 1.52,
    speed = 1,
    pan = 0,
    hp = 55,
    lp = 15500,
    fx = '',
    attack = 0.003,
    release = 0.06,
    reverse = false,
  } = {},
) {
  const chain = [
    `atrim=start=${from}:end=${to}`,
    reverse ? 'areverse' : '',
    'asetrate=' + Math.round(speed * 44100),
    'aresample=' + rate,
    'highpass=f=' + hp,
    'lowpass=f=' + lp,
    fx,
  ]
    .filter(Boolean)
    .join(',');
  const clip = pcm(ff('-i', source(number), '-af', chain, ...raw, '-'));
  for (let j = 0; j < clip.length / 2; j++) {
    const ramp = smooth(j / samples(attack)) * smooth((clip.length / 2 - j) / samples(release));
    clip[2 * j] *= ramp;
    clip[2 * j + 1] *= ramp;
  }
  layer(clip, at, level, pan);
}
function synth(at, duration, level, sound, pan = 0) {
  const clip = new Float32Array(samples(duration) * 2);
  let seed = 81237;
  let phase = 0;
  const sine = (f) => Math.sin((phase += (tau * f) / rate));
  const noise = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2147483648 - 1;
  for (let i = 0; i < clip.length / 2; i++) {
    const t = i / rate;
    clip[i * 2] = clip[i * 2 + 1] = sound(t, t / duration, sine, noise) * smooth((duration - t) / 0.009);
  }
  layer(clip, at, level, pan);
}

function air(at, f, level, duration = 0.13, pan = 0) {
  synth(
    at,
    duration,
    level,
    (_t, u, osc) => osc(f * (0.63 + 1.05 * u ** 1.25)) * Math.sin(Math.PI * u) ** 2,
    pan,
  );
}
// Narrow the widest takes so the chord remains clear on a single phone speaker.

function space(wet) {
  // A few very quiet, asymmetrical reflections give the dry close-ups depth.
  const dry = mix.slice();
  for (const [ms, k] of [
    [15.3, 0.52],
    [26.8, 0.4],
    [43.1, 0.32],
    [67.4, 0.24],
    [95.7, 0.15],
    [143.4, 0.09],
  ]) {
    const shift = 2 * samples(ms / 1000);
    for (let i = shift; i < mix.length; i++) {
      const left = i % 2 === 0;
      const delay = left ? shift : shift - 182;
      mix[i] += dry[(i - delay) ^ 1] * wet * k;
    }
  }
}

function originalStrokes() {
  take(1, 0.062, -17, { to: 0.172, speed: 1.04, lp: 8500, pan: -0.14, release: 0.027 });
  take(1, 0.18, -16, { from: 0.177, to: 0.36, speed: 1.13, lp: 8200, pan: 0.1, release: 0.025 });
}

// Cut the pencil takes at the lifts.
const checks = [
  [
    'Clean check',
    'The original pencil strokes without the wooden stamp',
    () => {
      originalStrokes();
      space(0.2);
    },
  ],
  [
    'Quick flick',
    'A short, light downstroke and a fast upward flick',
    () => {
      take(1, 0.087, -19, {
        from: 0.012,
        to: 0.103,
        speed: 1.34,
        hp: 420,
        lp: 11100,
        pan: -0.09,
        release: 0.019,
      });
      take(1, 0.169, -16, {
        from: 0.179,
        to: 0.351,
        speed: 1.39,
        hp: 420,
        lp: 11300,
        pan: 0.09,
        release: 0.022,
      });
    },
  ],
  [
    'Soft graphite',
    'Gentle pressure on textured paper',
    () => {
      take(1, 0.065, -18, {
        from: 0.806,
        to: 0.918,
        speed: 1.06,
        hp: 550,
        lp: 6600,
        pan: -0.08,
        attack: 0.02,
        release: 0.023,
      });
      take(1, 0.161, -17, {
        from: 1.19,
        to: 1.285,
        speed: 0.76,
        hp: 560,
        lp: 6600,
        pan: 0.09,
        attack: 0.019,
        release: 0.035,
      });
      take(1, 0.068, -23, {
        from: 0.009,
        to: 0.11,
        speed: 1.02,
        hp: 1800,
        lp: 8000,
        pan: -0.08,
        attack: 0.029,
        release: 0.026,
      });
      take(1, 0.171, -22, {
        from: 0.185,
        to: 0.344,
        speed: 1.03,
        hp: 1800,
        lp: 8100,
        pan: 0.09,
        attack: 0.036,
        release: 0.068,
      });
    },
  ],
  [
    'Fine point',
    'A firm first stroke with a bright, fine tip on the way up',
    () => {
      take(1, 0.081, -16, {
        from: 0.187,
        to: 0.272,
        speed: 0.98,
        hp: 450,
        lp: 8800,
        pan: -0.11,
        release: 0.017,
      });
      take(1, 0.181, -17, {
        from: 0.012,
        to: 0.17,
        speed: 1.18,
        hp: 530,
        lp: 11800,
        reverse: true,
        pan: 0.13,
        release: 0.035,
      });
    },
  ],
  [
    'Long sweep',
    'A small lead-in and a broad rising stroke that trails off',
    () => {
      take(1, 0.069, -19, {
        from: 0.009,
        to: 0.11,
        speed: 0.89,
        hp: 240,
        lp: 6150,
        pan: -0.12,
        release: 0.023,
      });
      take(1, 0.166, -16, {
        from: 0.179,
        to: 0.355,
        speed: 0.72,
        hp: 250,
        lp: 6200,
        pan: 0.13,
        attack: 0.031,
        release: 0.083,
      });
      take(1, 0.192, -23, {
        from: 1.007,
        to: 1.106,
        speed: 0.63,
        hp: 270,
        lp: 6600,
        pan: 0.07,
        attack: 0.041,
        release: 0.058,
      });
    },
  ],
];

const confirmations = [
  [
    'Switch on',
    'A small spring switch clicks into place',
    () => {
      take(1, 0.147, -15, { from: 0.182, to: 0.342, speed: 0.78, hp: 260, lp: 8600, release: 0.041 });
      space(0.13);
    },
  ],
  [
    'Bubble pop',
    'A round pop that bends upward',
    () => {
      take(2, 0.198, -15, { to: 0.113, speed: 0.61, hp: 200, lp: 6200, attack: 0.0007, release: 0.065 });
      air(0.154, 510, -19, 0.091);
      space(0.09);
    },
  ],
  [
    'Checkout scan',
    'One short supermarket scanner beep',
    () => {
      // Isolate just the first read of the scanner and soften the buzzy harmonics.
      take(3, 0.172, -15, {
        from: 0.067,
        to: 0.157,
        speed: 1.15,
        hp: 1350,
        lp: 2070,
        attack: 0.008,
        release: 0.035,
      });
      synth(
        0.178,
        0.094,
        -18,
        (t, u, osc) => osc(908 - 110 * Math.exp(-t * 190)) * smooth(t / 0.006) * smooth((1 - u) / 0.62),
      );
    },
  ],
  [
    'Finger snap',
    'A single close finger snap',
    () => {
      take(4, 0.123, -33, {
        from: 0.048,
        to: 0.142,
        reverse: true,
        speed: 0.96,
        hp: 2400,
        lp: 8000,
        attack: 0.042,
        release: 0.009,
      });
      take(4, 0.211, -15, { to: 0.178, speed: 0.932, hp: 360, lp: 8400, attack: 0.0006, release: 0.089 });
      take(4, 0.211, -19, { to: 0.031, speed: 0.422, hp: 300, lp: 1540, attack: 0.0007, release: 0.061 });
    },
  ],
  [
    'Level up',
    'A rising arcade reward',
    () => {
      take(5, 0.115, -15, { to: 0.331, speed: 0.709, hp: 220, lp: 3100, attack: 0.004, release: 0.146 });
      synth(
        0.115,
        0.358,
        -20,
        (t, u, osc) =>
          osc(t < 0.073 ? 330 : t < 0.117 ? 370 : 495) * smooth(t / 0.005) * smooth((1 - u) / 0.69),
      );
    },
  ],
];

const bin = (clip) => Buffer.from(clip.buffer, clip.byteOffset, clip.byteLength);
function measure(clip) {
  const report = spawnSync(
    'ffmpeg',
    ['-hide_banner', '-nostats', ...raw, '-i', '-', '-af', 'loudnorm=print_format=json', '-f', 'null', '-'],
    { input: bin(clip), encoding: 'utf8' },
  ).stderr;
  return JSON.parse(report.match(/\{[\s\S]*\}/)[0]);
}
function master(clip) {
  const a = measure(clip);
  const level = gain(-23.5 - Number(a.input_i));
  // Tame isolated contact transients while preserving the note envelopes.
  const limited = clip.map((x) => 0.44 * Math.tanh((x * level) / 0.44));
  const b = measure(limited);
  const correction = gain(Math.min(-23.5 - Number(b.input_i), -4.5 - Number(b.input_tp)));
  return limited.map((x) => x * correction);
}
const manifest = [];
const selected = { pencil: checks, confirm: confirmations }[collection];
for (const [i, [name, description, compose]] of selected.entries()) {
  mix = new Float32Array(2 * frames);
  compose();
  for (let j = 0; j < mix.length; j++) mix[j] *= smooth((mix.length - j) / (rate * 0.14));
  const result = master(mix);
  const { input_i, input_tp } = measure(result);
  const key = two(i + 1) + '-' + name.toLowerCase().replaceAll(' ', '-');
  const wav = root + '/wav/' + key + '.wav';
  const video = root + '/video/' + key + '.mp4';
  execFileSync('ffmpeg', ['-v', 'error', '-y', ...raw, '-i', '-', '-c:a', 'pcm_s24le', wav], {
    input: bin(result),
  });
  ff(
    '-i',
    wav,
    '-filter_complex',
    'color=c=0xfff8e9:s=1080x1350:r=30:d=' + sampleFrames / 30 + '[paper];' +
      '[0:a]showwavespic=s=928x450:colors=0x29151c:scale=sqrt[wave];' +
      '[paper][wave]overlay=x=76:y=450,format=yuv420p[v]',
    '-map',
    '[v]',
    '-map',
    '0:a:0',
    '-c:v',
    'libx264',
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-movflags',
    '+faststart',
    video,
  );
  manifest.push({
    key,
    name,
    description,
    group: set.group,
    lufs: +input_i,
    dbtp: +input_tp,
  });
  console.log(key, input_i + ' LUFS', input_tp + ' dBTP');
}
writeFileSync(root + '/mixes.json', JSON.stringify(manifest, null, 2) + '\n');
