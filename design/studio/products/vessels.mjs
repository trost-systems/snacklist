import {
  at,
  blue,
  blush,
  box,
  cream,
  dot,
  gold,
  green,
  grey,
  ink,
  lime,
  line,
  oval,
  paper,
  path,
  pink,
  red,
  sky,
  slate,
  straw,
  tan,
  teal,
  turn,
} from './ink.mjs';
// Recurring three-dimensional pack shapes. Keep a simple, recognisable
// product on the label. The paper and the cap should not carry the idea.
export const drop = (colour = sky) =>
  path('M24 4Q6 24 9 34q2 10 15 10t15-10Q42 24 24 4Z', colour, 3.8) +
  line('M15 30q0 6 6 7', paper, 3.5);
export const grain = (colour = straw) =>
  path('M24 29Q4 29 5 10q19 1 19 19Zm0 8Q22 14 43 13q1 23-19 24Z', colour, 3.8) +
  line('M24 28v16', ink, 3.8);
export const heart = (colour = red) => path('M24 42 7 25C-4 9 17 2 24 16 32 2 51 9 42 24Z', colour, 4);
export const sun = (colour = gold) =>
  dot(24, 24, 11, colour, 3.4) +
  Array.from({ length: 8 }, (_, i) => turn(45 * i, line('M24 3V7', ink, 3.3))).join('');
export const flower = (colour = blush, centre = gold) =>
  Array.from({ length: 5 }, (_, i) => turn(72 * i, oval(24, 13, 8, 10, colour, 3.1))).join('') +
  dot(24, 24, 7, centre, 3);
export const shine = (colour = straw) =>
  path('M24 2q2 19 21 22-18 2-21 21Q20 27 3 24 21 21 24 2Z', colour, 3.5);
export const flake = (colour = blue) =>
  [0, 60, 120].map((i) => turn(i, line('M24 4v40m-7-35 7 6 7-6M17 39l7-6 7 6', colour, 3.1))).join('');
export const wave = (colour = teal) => line('M6 17q8-11 18 0t18 0M6 31q8-11 18 0t18 0', colour, 4.3);
export const capsule = (colour = pink) =>
  turn(
    35,
    box(14, 3, 20, 42, 10, paper, 3.1) +
      path('M14 24h20v11q0 10-10 10T14 35Z', colour, 3.3),
  );
export const dotRing = (colour = gold) => dot(24, 24, 17, colour, 3.4) + dot(24, 24, 7, cream, 3.4);
export const seedPod = (colour = green) =>
  oval(24, 24, 20, 14, colour, 3.6) +
  line('M12 25q9-8 18-6', lime, 4);
export const wafer = (colour = tan) =>
  box(6, 5, 36, 38, 4, colour, 3.6) +
  line('M18 5v38M30 5v38M6 19h36M6 30h36', ink, 3);
export const stars = (colour = straw) =>
  path('m24 3 6 13 14 2-10 10 2 15-12-7-13 7 3-15L4 18l14-2Z', colour, 3.6);
export const curls = (colour = paper) =>
  path('M5 38q-5-7 6-14-2-7 9-9 4-6-2-11Q32 5 34 19q8 1 6 9 8 6 2 11Q29 46 5 38Z', colour, 3.7) +
  line('M11 24q12 4 22-5M8 33q14 6 32-5', ink, 3);
export const carton = (body, cap, stamp) =>
  path('M14 5h20v7l6 8v22H8V20l6-8Z', body) + path('M14 5h20v7H14ZM8 20h22v22H8Z', cap) +
  path('M30 20l4-8 6 8v22H30Z', body) + at(19, 31, .46, stamp);
export const sack = (body, band, stamp) =>
  path('M9 5h30l-4 8q9 14 5 30H8Q4 26 13 13Z', body) +
  path('M9 5h30l-3 7H12ZM7 36h34v7H7Z', band) +
  at(24, 25, .5, stamp);
export const packet = (body, cap, stamp) =>
  path('M8 5h32Q36 23 40 43H8Q12 23 8 5Z', body) +
  path('M8 5h32l-1 6H9ZM9 37h30l1 6H8Z', cap) +
  at(24, 24, .56, stamp);
export const tin = (body, band, stamp) =>
  path('M8 10v28q0 6 16 6t16-6V10Z', body) +
  path('M8 16q17 5 32 0v18q-16 6-32 0Z', band) +
  oval(24, 10, 16, 5, grey) + line('M16 10h6', slate) + at(24, 27, .44, stamp);
export const jar = (body, lid, stamp) =>
  path('M13 11h22v4q5 3 5 7v15q0 6-5 6H13q-5 0-5-6V22q0-4 5-7Z', body) +
  box(9, 5, 30, 8, 2, lid) + line('M15 7v3m6-3v3m6-3v3', ink, 1.9) +
  box(8, 19, 32, 19, 1, cream) + at(24, 28.5, .45, stamp);
export const bottle = (body, cap, stamp, label = paper) =>
  path('M18 9h12v7q6 4 6 11v13q0 4-4 4H16q-4 0-4-4V27q0-7 6-11Z', body) +
  box(16, 4, 16, 7, 1, cap) + box(12, 21, 24, 17, 2, label) + at(24, 29.5, .4, stamp);
export const flask = (body, cap, stamp) =>
  path('M15 10h18v5q5 1 5 7v16q0 5-5 5H15q-5 0-5-5V22q0-6 5-7Z', body) +
  box(13, 4, 22, 8, 2, cap) + path('M10 23q13-6 28 0v14H10Z', paper) + at(24, 29, .42, stamp);
export const tube = (body, lid, stamp) =>
  path('M8 4h32l-6 32H14Z', body) + box(14, 36, 20, 8, 2, lid) +
  line('M10 10h28') + at(24, 23, .5, stamp);
export const pump = (body, cap, stamp) =>
  path('M13 18q0-4 6-4h10q6 0 6 5l3 18q0 6-6 6H16q-7 0-6-7Z', body) +
  path('M18 15h12v-5H18Zm3-5h6V7h10V4H16v3h5Z', cap) +
  box(11, 21, 26, 17, 2, paper) + at(24, 29.5, .4, stamp);
export const tub = (body, lid, stamp) =>
  path('M7 16h34l-4 22q-1 3-13 3t-13-3Z', body) +
  box(5, 9, 38, 9, 3, lid) + at(24, 29, .47, stamp);
export const pot = (body, band, stamp) =>
  path('M7 10h34l-5 32H12Z', body) + path('M9 21h30l-2 14H11Z', band) +
  box(5, 6, 38, 8, 2, band) + at(24, 27, .4, stamp);
export const crate = (body, side, stamp) =>
  path('M5 12 14 5h29v31l-9 7H5Z', side) +
  box(5, 12, 29, 31, 1, body) + line('M34 12l9-7') + at(19.5, 27.5, .61, stamp);
export const caseBox = (body, side, stamp) =>
  path('M5 18 15 9h28v21l-10 9H5Z', side) +
  box(5, 18, 28, 21, 1, body) + line('M33 18l10-9') + at(19, 28, .46, stamp);
export const bowl = (body, inside) =>
  path('M4 23q4 18 20 18t20-18Z', body) +
  oval(24, 22, 20, 7, inside) + line('M12 33q11 6 24 0', paper, 2.4);
export const tray = (paper, inside, ribbon = '') =>
  box(4, 8, 40, 32, 6, paper) +
  box(8, 12, 32, 24, 5, cream, 1.9) + at(24, 24, .65, inside) + ribbon;
export const plate = (body, food, size = .84) =>
  oval(24, 25, 20, 16, body) +
  oval(24, 25, 16, 11, paper, 2) + at(24, 23, size, food);
export const can = (body, stamp) =>
  box(11, 5, 26, 38, 5, body) +
  box(13, 4, 22, 6, 2, grey) + line('M15 38h18') + at(24, 24, .55, stamp);
export const glass = (body, head) =>
  path('M7 9h34l-6 32H13Z', body) +
  path('M7 8h34l-2 9H9Z', head) + line('M14 22l2 11', paper, 2.9);
export const twist = (body, filling) =>
  path('M14 17 5 11v25l9-6m20 0 9 6V11l-9 6', body) +
  box(11, 12, 26, 24, 8, body) + path('M22 12h9l-5 24h-9Z', filling, 2);
