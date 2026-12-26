// Compare at a paused frame without losing the position. Replaying a different
// colourway always starts with the first stroke and uses just one audio track.
function reviewApple(data) {
  const panel = document.querySelector('#choices');
  const grid = document.querySelector('#grid');
  const screen = document.querySelector('#screen');
  const speed = document.querySelector('#speed');
  const time = document.querySelector('#time');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const { fps, end } = data.clock;
  const entries = Object.entries(data.palettes);
  let selected = 'orchard';
  let position = end;
  function swatch(palette) {
    const paths = palette.colors.map((color, i) => {
      const curve = `M${9 + i * 12} 26q6 -6 10 -16`;
      const path = (hue, width) => `<path d="${curve}" stroke="${hue}" stroke-width="${width}"/>`;
      return palette.outline && color !== data.ink ? path(data.ink, 9.5) + path(color, 6) : path(color, 9.5);
    }).join('');
    return `<svg aria-hidden="true" viewBox="0 0 52 36" fill="none" stroke-linecap="round">${paths}</svg>`;
  }
  for (const [i, [key, palette]] of entries.entries()) {
    const label = `${i + 1} · ${palette.name}`;
    panel.insertAdjacentHTML(
      'beforeend',
      `<button data-palette="${key}">${swatch(palette)}${label}</button>`,
    );
    grid.insertAdjacentHTML(
      'beforeend',
      `<div data-cell="${key}"><b>${label}</b><svg viewBox="0 0 256 256" aria-hidden="true"></svg></div>`,
    );
  }
  panel.insertAdjacentHTML(
    'beforeend',
    '<button id="compare"><svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor"><path d="M1 1h8v8H1ZM11 1h8v8h-8ZM1 11h8v8H1ZM11 11h8v8h-8Z"/></svg>Compare all</button>',
  );
  const cells = Array.from(grid.children);
  const buttons = Array.from(panel.children);
  const film = globalThis.makeMotion(data, (f, draw) => {
    position = f;
    if (selected === 'compare') {
      for (const cell of cells) cell.querySelector('svg').innerHTML = draw(cell.dataset.cell);
    } else {
      screen.innerHTML = draw(selected);
    }
    time.textContent = `${(f / fps).toFixed(2)} / ${(end / fps).toFixed(2)} s`;
  });
  const keyOf = (button) => button.dataset.palette ?? button.id;
  function layout() {
    grid.hidden = selected !== 'compare';
    screen.toggleAttribute('hidden', !grid.hidden);
    for (const button of buttons) button.setAttribute('aria-pressed', String(keyOf(button) === selected));
  }
  for (const button of buttons) {
    button.addEventListener('click', () => {
      selected = keyOf(button);
      layout();
      if (film.playing || (!reduce.matches && position >= end)) film.restart();
      else film.redraw();
    });
  }
  speed.addEventListener('click', () => {
    const slow = speed.getAttribute('aria-pressed') !== 'true';
    speed.setAttribute('aria-pressed', String(slow));
    film.setSpeed(slow ? .5 : 1);
  });
  layout();
  film.show('apple', 'market');
}
reviewApple(kit);
