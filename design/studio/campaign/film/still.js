// A 360-unit illustration crop. The tall cut has extra space above and
// below the action so it never needs to shrink the list.
const element = (id) => document.getElementById(id);
const choice = { lang: 'en', size: 'feed', name: 'sprig' };
const movie = element('movie');
const { art } = draft;
const apple = globalThis.makeApple(draft.orchard);
const { lettering } = globalThis.makeLift(draft.orchard);
const words = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const place = (svg, x, y, w, h = w) =>
  svg.replace('<svg ', `<svg x="${x}" y="${y}" width="${w}" height="${h}" `);
const path = (glyph, x, y) =>
  `<path d="${glyph}" transform="translate(${x} ${y}) scale(.054 -.054) translate(-256 -256)"/>`;
const texture = Array.from({ length: 20 }, (_, i) => `<circle cx="${i * 18 + 9}" cy="0" r="9.05"/>`).join('');
const bottle = place(art.oil, -21, -21, 42);
const logo = (frame) => apple(frame) + lettering(frame, 'apple', choice.name);
const spritz = Array.from(
  { length: 5 },
  () => '<ellipse fill="var(--yellow)" stroke="var(--ink)" stroke-width="2.6" rx="4" ry="7"/>',
).join('');
const label = (s, x, y, style = '') => `<text x="${x}" y="${y}" ${style}>${words(s)}</text>`;
const caption = (s, x, y) => label(s, x, y, 'fill="var(--muted)" font-size="14" style="font-weight:500"');
const title = (s, x, y, sz, more = '') => label(s, x, y, `class="display" font-size="${sz}" ${more}`);
const center = 'text-anchor="middle"';

globalThis.composeKitchen = function composeKitchen() {
  const tall = choice.size === 'vertical';
  const height = tall ? 640 : 450;
  const dy = tall ? 76 : 0;
  const copy = draft.script[choice.lang];
  const german = choice.lang === 'de';
  const screen =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 ${height}" fill="var(--ink)" lang="${choice.lang}">
    <g id="action" transform="translate(0 ${dy})">
      <g id="kitchen">
        <rect y="-100" width="360" height="750" fill="var(--berry)"/>
        <g transform="translate(0 61)" id="pour">
          ${art.bottle}
          <g id="splash" opacity="0">${spritz}</g>
        </g>
        <g id="question">${title(copy.hook[0], 22, 110, 66)}${title(copy.hook[1], 22, 172, 66)}</g>
      </g>
      <g id="second">
        <rect y="-100" width="360" height="750" fill="var(--berry)"/>
        <g id="return">
          <rect y="-100" width="360" height="750" fill="var(--lemon)"/>
          ${title(copy.dinner, 180, 63, german ? 39 : 38, center)}
          <g id="cook" transform="translate(0 73)">${art.dinner}</g>
        </g>
        <g id="headline">${title(copy.add, 180, 64, german ? 42 : 46, center)}</g>
        <g id="cover">
          <path fill="var(--pickle)" d="M0 104Q0 86 18 86H354Q360 86 360 92V164H0Z"/>
          ${path(art.down, 26, 116)}
          ${title(copy.header, 52, 124, 25)}
          ${place(art.runner, 274, 88, 77, 55)}
        </g>
        <g id="receipt" fill="var(--sheet)" transform="translate(0 152)">
          <rect y="-.2" width="360" height="600"/>${texture}
        </g>
        <g id="options" fill="var(--label)">
          <path d="M14 171Q14 164 21 164H342Q346 164 346 168V216Q346 223 339 223H18Q14 223 14 219Z" fill="var(--label)" fill-opacity=".034" stroke="var(--muted)" stroke-opacity=".43"/>
          <g transform="translate(30 178)" fill="none" stroke="var(--label)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
            <path d="M3 25L5 18L20 3Q22 1 24 3L26 5Q28 7 26 9L11 24ZM5 18L11 24M17 6L23 12M4 23L6 25"/>
          </g>
          <text data-query="" x="75" y="191" font-size="18">oli</text>
          ${caption(copy.typed, 75, 211)}
          ${place(art.jar, 23, 300, 42)}
          ${label(copy.olives, 75, 319, 'font-size="18"')}
          ${caption(copy.catalog, 75, 339)}
          <path d="M20 357H340" stroke="var(--rule)"/>
          <path d="M15 387Q15 370 32 370H339Q345 370 345 376V408Q345 425 328 425H21Q15 425 15 419Z" fill="var(--label)" fill-opacity=".03" stroke="var(--muted)" stroke-width="2"/>
          <text data-query="" x="33" y="404" font-size="19">oli</text>
          <path id="caret" stroke="var(--label)" stroke-width="2" d="M59 386V410"/>
          ${path(art.clear, 317, 398)}
        </g>
        <g id="saved" fill="var(--label)">
          ${title(copy.list, 20, 379, 22)}
          <path d="M20 410Q20 402 28 402H37Q40 402 40 405V414Q40 422 32 422H23Q20 422 20 419Z" stroke="var(--label)" fill="none" stroke-width="2"/>
          <g id="byline">${caption(copy.saved, 340, 417)}</g>
        </g>
        <rect id="pressed" x="14" y="226" width="332" height="61" rx="8" fill="var(--tint)"/>
        <g id="product" fill="var(--label)">
          <g id="icon" transform="translate(44 257)">${bottle}</g>
          <text id="olive" x="75" y="255" font-size="18">${words(copy.product)}</text>
          <g id="history">${caption(copy.history, 75, 275)}</g>
        </g>
        <g id="finger" fill="var(--ink)" transform="translate(290 256)">
          <circle r="13" stroke="var(--sheet)" stroke-width="2"/>
          <circle r="18" stroke="var(--ink)" fill="none" stroke-width="1.7"/>
        </g>
      </g>
    </g>
    <g id="end">
      <rect width="360" height="${height}" fill="var(--paper)"/>
      <svg id="close" y="${(height - 360) / 2}" width="360" height="360" viewBox="0 0 256 256">${
      logo(71)
    }</svg>
    </g>
  </svg>`;
  movie.innerHTML = screen;
  if (tall) {
    // Keep the byline to the left of the vertical placement controls.
    element('byline').setAttribute('transform', 'translate(-251 19)');
  } else element('byline').setAttribute('text-anchor', 'end');
};
