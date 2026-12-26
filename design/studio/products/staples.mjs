import { at, blush, box, cream, dots, gold, ink, leaf, line, path, red, sky, straw } from './ink.mjs';

import { bottle, carton, jar, packet, sack } from './vessels.mjs';
import { noodles } from './deli.mjs';

// Products shown behind the first-use keyboard in German and English.
export const apple = (colour = red) =>
  path('M24 13C6 3-2 22 12 39Q18 47 24 42 39 48 43 23 43 6 24 13Z', colour, 3.8) +
  line('M24 14q0-9-5-11', ink, 3.7) + path('M25 12q-1-10 14-10-2 10-14 10Z', leaf, 3.3) +
  line('M12 24l2-4', blush, 3.4);
export const bow = (colour = straw) =>
  path('M18 18 5 8v33l13-10h12l13 10V8L30 18Z', colour, 3.4) +
  box(18, 16, 12, 17, 5, gold, 3.1) + line('M11 24h6m14 0h6', ink, 2.7);
export const staples = [
  [
    'applesauce',
    'apfelmus|applesauce|apple sauce|apfelmark|apfelkompott|apple purée|apfelpüree',
    jar(straw, red, apple(leaf)),
    -7,
  ],
  [
    'apple-juice',
    'apfelsaft|apple juice|apfel saft|apfelsaft naturtrüb|naturtrüber apfelsaft',
    carton(leaf, straw, apple()),
    6,
  ],
  [
    'apple-spritzer',
    'apfelschorle|apple spritzer|apfelsaftschorle|gespritzter apfelsaft|sparkling apple juice',
    bottle(straw, leaf, apple()) + dots([[14, 17], [9, 10], [34, 14], [40, 8]], 2.1, sky, 1.7),
    -9,
  ],
  ['dry-pasta', 'pasta|pasta|teigwaren|uncooked pasta|dried pasta', packet(cream, red, bow()), -10],
  [
    'noodles',
    'nudeln|noodles|nudel|noodle|eiernudeln|egg noodles|pasta noodles',
    sack(cream, leaf, noodles),
    8,
  ],
  [
    'farfalle',
    'farfalle|bow tie pasta|schleifennudeln|bow ties',
    at(22, 16, .64, bow(), 18) + at(26, 31, .64, bow(gold), -19),
  ],
];
