// The check lands on the high note. The splash variants stay silent.
export const outroFrames = 48;
export function signoffSound(rate) {
  const samples = new Float32Array(((outroFrames * rate) / 30) * 2);
  const gain = 1.8;
  function bell(start, hz, level, decay) {
    for (let i = 0; i < rate * decay * 7; i++) {
      const n = (Math.round(start * rate) + i) * 2;
      if (n + 1 >= samples.length) break;
      const t = i / rate;
      const phase = t * hz * 2 * Math.PI;
      const body =
        Math.sin(phase) + 0.17 * Math.sin(2.003 * phase) * Math.exp(-t * 18) + 0.05 * Math.sin(3 * phase);
      const value = gain * level * body * Math.min(1, t / 0.005) * Math.exp(-t / decay);
      samples[n] += value;
      samples[n + 1] += value;
    }
  }
  bell(0.1, 587.33, 0.084, 0.085);
  bell(0.275, 880, 0.084, 0.157);
  bell(0.28, 1174.66, 0.034, 0.14);
  return new Uint8Array(samples.buffer);
}
