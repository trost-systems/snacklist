// Sprig. Nine original ink outlines, with a leaf for the dot on the i.
// The first number includes each letter's optical trailing space. The
// fixed pen angle leans the tops forward by six degrees about the midline.
const stem = 'M3 47Q3 35 17 35Q29 35 29 47V96Q29 109 15 109Q3 109 3 96Z';
const leaf = 'M4 26C3 12 14 4 31 4Q34 4 34 7C31 21 21 29 7 29Q4 29 4 26Z';
// At 96 px the long diagonal reads as an acute accent. Shorten it to a
// rounded dot with a single soft point, centred optically over the stem.
const compactDot = 'M3 17C3 9 9 5 17 5Q24 5 27 4Q29 18 25 23C19 31 3 30 3 17Z';
const glyphs = {
  S: [
    87,
    'M4 91C-1 80 7 70 17 70C29 70 27 89 46 89C53 89 59 86 59 80C59 63 5 78 5 42C5 23 22 11 44 11C65 11 80 21 80 34C80 42 74 47 67 47C54 47 57 31 42 31Q30 31 30 39C30 55 84 42 84 77C84 98 67 110 43 110C23 110 9 102 4 91Z',
  ],
  n: [
    81,
    'M3 47Q3 35 15 35Q26 35 27 47C32 38 41 33 51 33C68 33 76 45 76 64V95Q76 109 62 109Q50 109 50 96V66Q50 55 41 55C34 55 29 62 29 72V95Q29 109 15 109Q3 109 3 96Z',
  ],
  a: [
    85,
    'M55 46Q56 35 67 35Q80 35 80 48V95Q80 109 68 109Q57 109 56 98Q49 110 33 110C13 110 2 94 2 73C2 50 16 33 35 33Q48 33 55 46ZM56 71C56 60 51 53 42 53C32 53 27 62 27 73C27 83 32 90 40 90C50 90 56 81 56 71Z',
  ],
  c: [
    74,
    'M40 110C17 110 2 95 2 73C2 49 19 33 42 33C59 33 72 43 72 55C72 63 67 67 60 67C49 67 52 54 41 54C33 54 28 62 28 73C28 84 33 90 41 90C53 90 51 77 61 77C68 77 72 82 72 88C72 100 57 110 40 110Z',
  ],
  k: [
    77,
    'M4 22Q4 9 18 9Q30 9 30 22V61Q41 55 48 42C55 31 71 31 72 44Q73 55 52 70L71 90C82 104 62 117 50 104L30 80V95Q30 109 16 109Q4 109 4 96Z',
  ],
  l: [34, 'M3 22Q3 9 17 9Q29 9 29 22V96Q29 109 15 109Q3 109 3 96Z'],
  i: [33, stem + leaf],
  s: [
    70,
    'M3 94C2 88 6 84 12 84C21 84 22 94 36 94Q45 94 45 89C45 77 4 89 4 58C4 43 18 33 37 33C54 33 66 40 66 50Q66 59 57 59C48 59 46 49 35 49Q26 49 26 54C26 67 68 55 68 85C68 101 55 110 34 110C16 110 5 104 3 94Z',
  ],
  t: [
    57,
    'M10 36V29Q10 15 25 15Q36 15 36 28V36H48Q59 36 59 46Q59 56 48 56H36V79Q36 88 43 88C48 88 49 85 54 85C60 85 63 90 63 96C63 105 53 110 39 110C20 110 10 101 10 83V56Q0 56 0 46Q0 36 10 36Z',
  ],
};

export function sprigLetters(tracking = 0) {
  let x = 10;
  const paths = Array.from('Snacklist', (letter, index) => {
    if (index) x += tracking;
    const [advance, normal] = glyphs[letter];
    const d = tracking > 0 && letter === 'i' ? stem + compactDot : normal;
    const path =
      `<path fill-rule="evenodd" transform="translate(${x} 0) matrix(1 0 -.105 1 6.51 0)" d="${d}"/>`;
    x += advance;
    return path;
  });
  return { viewBox: `3 0 ${x + 2} 116`, paths };
}
