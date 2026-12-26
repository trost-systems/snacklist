// One Orchard timeline for the lettering comparison and editorial examples.
import { clock, ink, marks, palettes } from '../identity/marks.mjs';
import { lettering } from './signatures.mjs';

export const orchard = {
  ink,
  palettes: { orchard: { ...palettes.orchard, blendToInk: true } },
  marks: { apple: { motion: marks.apple.motion } },
  names: Object.fromEntries(Object.entries(lettering).map(([name, draw]) => [name, draw()])),
  clock: {
    fps: clock.fps,
    end: clock.end,
    lift: clock.lift,
    strokes: clock.strokes.map(({ start }) => ({ start })),
  },
};
