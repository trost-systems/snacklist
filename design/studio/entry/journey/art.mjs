import { readFileSync } from 'node:fs';

// The same examples in the browser study and the Flutter export.
const stroke = (content) =>
  '<svg xmlns="http://www.w3.org/2000/svg" class="food" aria-hidden="true" viewBox="0 0 52 52" fill="none" stroke="#29151c" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">' +
  content + '</svg>';
export const groceries = {
  cheese: stroke(
    '<path d="M12 14 9 6h34l-3 8 4 17-3 8 2 7H8l3-7-3-9 4-16Z" fill="#faf7e9"/><path d="M12 14h28l3 14-34 3Z" fill="#a3e6dc"/><ellipse cx="26" cy="27" rx="10" ry="8" fill="#fffbed"/><path d="M11 40h29"/>',
  ),
  dough: stroke(
    '<path d="M16 15 13 4h10l4 4 3-4h9l-3 11c14 11 15 25 6 30-7 4-27 4-33-2-7-6-4-17 7-28Z" fill="#ffe5ae"/><path d="M15 13h22v4H15Z" fill="#ff827f"/><path d="M16 33q8-11 20-3M20 39l3-1M31 36h3"/>',
  ),
  basil: stroke(
    '<path d="M24 33C9 35 4 24 5 13q24-2 19 20ZM27 29Q15 6 45 4q6 23-18 25ZM25 38Q30 26 47 29 42 46 25 38Z" fill="#ace66f"/><path d="M19 48 27 28l10-14M24 35 14 23M24 39l13-5"/>',
  ),
  pasta: stroke(
    '<path d="m18 4 22 3-5 41-23-3Z" fill="#ffde73"/><path d="m22 8-4 34m10-34-4 35m10-34-4 35M17 11l22 3M13 38l22 3"/><path d="m16 17 22 3-2 16-22-3Z" fill="#ff857b"/><path d="m21 25 10 1.5" stroke="#fff9dc"/>',
  ),
  flour: stroke(
    '<path d="M12 13v-8h28v8l4 7v26H8V20Z" fill="#fff5dc"/><path d="M12 13h28M8 21h36v17H8Z" fill="#a4e7ef"/><path d="M22 30h8"/>',
  ),
};

export function dinner(artFiles) {
  // The pot and utensil surround the same portrait as the campaign card.
  const face = artFiles['characters/pickle-face.svg'].replace(/<svg [^>]+>/, '<g>').replace('</svg>', '</g>')
    .replace('cx="76" cy="56"', 'cx="79" cy="54"').replace('cx="97" cy="56"', 'cx="97" cy="54"');
  const chef = readFileSync(new URL('../../campaign/dinner.svg', import.meta.url), 'utf8').replace('<!--PICKLE-->', () => face);
  if (!chef.includes('cx="79" cy="54"')) throw Error('Review the dinner illustration');
  return chef;
}
