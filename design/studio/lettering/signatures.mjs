// Review-only SVGs. Keep each glyph and the approved working apple as paths.
// Use a shared coordinate frame for all wordmarks so swapping names never
// displaces the check in the stacked lockup or changes the page layout.
import { ink, marks, themes } from '../identity/marks.mjs';
import { marketLetters } from '../identity/market.mjs';
import { sprigLetters } from './sprig.mjs';

export const lettering = { market: marketLetters, sprig: sprigLetters };
export const paper = themes.Tomato.light.paper;
export const formats = ['horizontal', 'horizontal-small', 'stacked', 'word', 'word-small'];
export const editions = ['full', 'ink', 'reverse'];

const apple = marks.apple;
function svg(frame, body, color = ink) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${frame}" fill="${color}" color="${color}" role="img" aria-label="Snacklist">${body}</svg>`;
}
const draw = (body, x, y, scale) => `<g transform="translate(${x} ${y}) scale(${scale})">${body}</g>`;
function textArt(face, x, centerY, width) {
  const [left, top, w, h] = face.viewBox.split(' ').map(Number);
  const factor = width / w;
  return draw(face.paths.join(''), x - left * factor, centerY - (top + h / 2) * factor, factor);
}

export function signature(family, format, edition = 'full') {
  if (!Object.hasOwn(lettering, family) || !formats.includes(format) || !editions.includes(edition)) {
    throw Error('Unknown lettering, format or edition');
  }
  const compact = format.endsWith('-small');
  const letters = lettering[family](compact ? 3 : 0);
  const color = edition === 'reverse' ? paper : ink;
  const fruit = edition === 'full' ? (compact ? apple.small : apple.color) : apple.mono;
  if (format.startsWith('word')) return svg(letters.viewBox, letters.paths.join(''), color);
  if (format === 'stacked') {
    // Same positions as the closing film, cropped to the artwork with a slim bleed.
    const picture = draw(fruit, 80.6, 56.6, .79);
    return svg('34 52 188 144', picture + textArt(letters, 128 - 181.524 / 2, 174.168, 181.524), color);
  }
  return svg('0 0 640 144', draw(fruit, 8, 8, 128 / 120) + textArt(letters, 151, 72, 478), color);
}

export function symbol(edition = 'full', compact = false) {
  const body = edition === 'full' ? (compact ? apple.small : apple.color) : apple.mono;
  return svg(apple.box, body, edition === 'reverse' ? paper : ink);
}

// Square artwork travels unmasked. A browser tab needs more fruit than a
// circular account avatar. Never bake a platform radius into an icon.
export function tile(placement) {
  const span = { tab: 116, avatar: 88, maskable: 84 }[placement];
  if (!span) throw Error('Unknown square artwork');
  const pad = (120 - span) / 2;
  const fruit = placement === 'tab' ? apple.small : apple.color;
  // The right-hand leaf reaches furthest. Leave it inside the central
  // 80% circle even if the image is clipped tightly by its host.
  const dx = placement === 'maskable' ? -.5 : 0;
  const dy = placement === 'maskable' ? 1 : 0;
  const background = `<path fill="${paper}" d="M0 0h120v120H0Z"/>`;
  return svg(apple.box, background + draw(fruit, pad + dx, pad + dy, span / 120));
}
