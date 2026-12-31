import process from 'node:process';
// The mixer and the offline player must target the same audition directory.
const sets = {
  pencil: {
    root: 'out/check-off',
    stem: 'snacklist-five-checks',
    title: 'Five strokes',
    storage: 'snacklist-checks-v1',
    group: 'Pencil',
    waveformSeconds: 0.5,
  },
  confirm: {
    root: 'out/confirm',
    stem: 'snacklist-five-confirmations',
    title: 'Five sounds',
    storage: 'snacklist-confirm-v1',
    group: 'Confirmation',
    waveformSeconds: 0.7,
  },
};

const flag = process.argv[2] ?? '--pencil';
if (!['--pencil', '--confirm'].includes(flag)) throw Error('Unknown audition ' + flag);
export const collection = flag.slice(2);
export const set = sets[collection];

// Independent foley tests use a short waveform with no brand animation.
export const sampleFrames = 48;
