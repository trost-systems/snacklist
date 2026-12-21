// Alternate sound-led cuts. Each cue names its source and trim points in seconds.
// The same picture can be auditioned with any of the three performances.
import { outroFrames } from './signoff-sound.mjs';
import { sketches } from './sketches.mjs';
export const actresses = ['eryn', 'yvonne', 'lucy'];
const sources = {
  eryn: {
    call: 'eryn-call2',
    breaks: [
      [0.04, 3.09],
      [3.57, 6.83],
      [7.12, 9.34],
    ],
    story: [
      [0, 3.23],
      [3.81, 6.31],
      [6.62, 8.56],
    ],
  },
  yvonne: {
    call: 'yvonne-call1',
    breaks: [
      [0.06, 3.03],
      [3.65, 7.04],
      [7.43, 9.4],
    ],
    story: [
      [0, 3.25],
      [3.67, 6.38],
      [6.71, 8.73],
    ],
  },
  lucy: {
    call: 'lucy-call2',
    breaks: [
      [0.04, 3.25],
      [3.88, 7.25],
      [7.6, 9.65],
    ],
    story: [
      [0, 3.23],
      [3.57, 6.38],
      [6.65, 8.54],
    ],
  },
};
const shared = (start, name) => [
  [start, 'list', 'I put all three on the list.', name + '-list1', 0, 2, 'home', 0.35],
  [start + 2.55, 'cereal', 'Oh, look at that. I made it to cereal!', 'facundo-guy2', 4.49, 7.2],
  [start + 5.55, 'title', 'One shared list. Zero U-turns.'],
];
const live = (v, name) => [
  [0, 'shopper', 'That’s everything, right?', 'c11', 0, 1.66, 'store', 0.06],
  [1.61, 'anna', 'Yeah. Oh, wait, can you grab spaghetti?', v.call, ...v.breaks[0], 'phone'],
  [4.78, 'shopper', 'Got it. Anything else?', 'c41', 0.05, 1.68, 'store'],
  [6.43, 'anna', 'No, that’s it. Oh! Lasagna sheets for Sunday.', v.call, ...v.breaks[1], 'phone'],
  [9.78, 'shopper', 'Anna, I just left that aisle.', 'facundo-guy2', 0, 2.32, 'store'],
  [12.03, 'anna', 'And, um… penne?', v.call, ...v.breaks[2], 'phone'],
  [14.25, 'shopper', 'I live here now.', 'facundo-guy2', 2.73, 4.15, 'store'],
  ...shared(15.74, name),
];
const recall = (v, name) => [
  [
    0,
    'anna',
    'I sent him down the pasta aisle three times.',
    name + '-story1',
    ...v.story[0],
    'home',
    0.03,
  ],
  [3.23, 'shopper', 'First it was spaghetti.', 'facundo-reply2', 0.06, 1.73],
  [4.82, 'anna', 'Well, then I remembered the lasagna sheets.', name + '-story1', ...v.story[1], 'home'],
  [7.6, 'shopper', 'I finally get to cereal, and she goes…', 'facundo-reply2', 2.13, 4.96],
  [10.18, 'anna', 'Babe? Can you grab penne?', name + '-story1', ...v.story[2], 'home'],
  [12.22, 'shopper', 'I live here now.', 'facundo-guy2', 2.73, 4.15],
  ...shared(13.71, name),
];
// Voice-only auditions change the performance without moving a single visual cue.
const tracks = {
  camping: [
    [0, 'b01'],
    [1.37, 'b11', 0.09, 1, 'bright'],
    [2.35, 'b12', 0, 0.95, 'low'],
    [3.4, 'b22', 0.04, 1.27, 'sheepish'],
    [4.77, 'b41', 0.08, 3.14, 'tent'],
    [7.45, 'b52', 0.07, 1.8, 'bright'],
    [9.58],
  ],
  yogurt: [
    [0, 'a02'],
    [1.2, 'eryn-yogurt1', 0, 1.7],
    [2.74, 'a22', 0.1, 2.88],
    [5.53, 'eryn-yogurt1', 2, 6.8, 'plain'],
    [9.4],
  ],
};
export function quickCut(id, name = 'eryn') {
  if (!actresses.includes(name)) throw new Error('Choose a voice from ' + actresses.join(', '));
  if (id === 'voices') {
    const cues = actresses.flatMap((voice, index) => {
      const v = sources[voice];
      const name = voice[0].toUpperCase() + voice.slice(1);
      const a = recall(v, voice)[0];
      const b = live(v, voice)[3];
      return [
        [index * 7, name, ...a.slice(2)],
        [index * 7 + 3.46, name, ...b.slice(2)],
      ];
    });
    return { id, cues, lines: cues.map((c) => c.slice(0, 3)), end: 21, cover: 1 };
  }
  if (id === 'story' || id === 'call') {
    const cues = (id === 'story' ? recall : live)(sources[name], name);
    return {
      id,
      cues,
      lines: cues.map((c) => c.slice(0, 3)),
      end: cues.at(-1)[0] + 1.86,
      cover: id === 'story' ? 1.2 : 0.49,
    };
  }
  if (!Object.hasOwn(tracks, id)) throw Error('Unknown cut: ' + id);
  const original = sketches[id];
  const cues = tracks[id].map(([start, ...audio], i) => [start, ...original.lines[i].slice(1), ...audio]);
  return {
    id,
    cues,
    lines: cues.map((c) => c.slice(0, 3)),
    end: { camping: 12.9, yogurt: 12.2 }[id],
    cover: { camping: 4.22, yogurt: 4.46 }[id],
  };
}

// Current selection. Titles are picture-only edits, so the existing phone
// performances and cart turns still share their original clock.
export function selectedCut(id) {
  const edit = quickCut(id);
  const { cues } = edit;
  if (id === 'call') {
    const intro = 50 / 30;
    const change = 18;
    const saturday = change + 46 / 30;
    edit.titles = [
      [0, intro, 'Grocery shopping without Snacklist'],
      [change, saturday, 'Grocery shopping with Snacklist'],
    ];
    edit.cover += intro;
    cues.splice(
      6,
      4,
      [14.25, 'shopper', 'Ugh, okay, got it.', 'facundo-finished2', 0.82, 2.85, 'store'],
      ...shared(saturday, 'eryn'),
    );
    for (const cue of cues.slice(0, 7)) cue[0] += intro;
    cues[8] = [
      saturday + 2.55,
      'cereal',
      'Oh, nice! Got it all in one go!',
      'facundo-finished2',
      3.19,
      5.92,
    ];
    // Onset of the second "Oh!" in Eryn's trimmed take, measured in the mix.
    edit.ohDelay = 279 / 30 - cues[3][0];
    edit.outroAt = 809 / 30;
  } else if (id === 'camping') {
    cues.at(-1)[2] = 'Share a list with the boys. Pack it all.';
    edit.claims = [0.6, 1.28, 1.96, 2.64];
    edit.outroAt = 14.4;
  } else if (id === 'yogurt') {
    cues.splice(3, 1);
    cues.at(-1)[0] = 5.7;
    edit.end = 9.8;
  } else throw Error('Choose call, camping or yogurt.');
  if (edit.outroAt) edit.end = edit.outroAt + outroFrames / 30;
  return { ...edit, lines: cues.map((c) => c.slice(0, 3)) };
}
