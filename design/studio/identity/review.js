// Classic script compiled after the offline assets and playback helper.
const get = (q) => document.querySelector(q);
const groups = Object.keys(kit.marks);
const alphabet = Object.keys(kit.names);
const state = {
  mark: 'apple',
  type: 'sprig',
  view: 'use',
  theme: 'Pickle',
  lang: 'en',
  ink: 'color',
  mode: 'split',
};
const movie = globalThis.makeMotion(kit);
const svg = (box, body, style = '') =>
  `<svg aria-hidden="true" class="${style}" viewBox="${box}" fill="currentColor">${body}</svg>`;
const tr = (en, de) => state.lang === 'en' ? en : de;
const mask = get('#mask');
mask.addEventListener('click', () => {
  const hidden = get('#use').classList.toggle('masked');
  const action = hidden ? 'Show name' : 'Hide name';
  mask.setAttribute('aria-label', action);
  mask.title = action;
  mask.querySelector('span').textContent = action;
  get('#status').textContent = hidden ? 'Symbols only' : 'Names visible';
});

function symbol(key, kind = 'color') {
  const shape = kit.marks[key];
  const box = kind === 'mono' && shape.monoBox ? shape.monoBox : shape.box;
  return svg(box, shape[kind] ?? shape.color, 'opt-' + key);
}
function word(type) {
  const name = kit.names[type];
  return svg(name.viewBox, name.paths.join(''), 'name');
}
function lock(type, kind = 'color') {
  return `<span class="badgeMark">${symbol(state.mark, kind)}</span>${word(type)}`;
}

get('#symbols').innerHTML = groups.map((key, index) => {
  const letter = 'ABC'[index];
  const title = kit.marks[key].title;
  return `<button class="choice" data-mark="${key}" aria-label="${letter} · ${title}${
    index ? '' : ' (current)'
  }">
    <span class="sample">${symbol(key)}</span><span class="badge"><b>${letter}</b>${title}</span></button>`;
}).join('');

get('#flavours').innerHTML = ['Pickle', 'Berry', 'Lemon', 'Tomato'].map((key) =>
  `<button data-theme="${key}" title="${key}" aria-label="${key}"><span class="swatch" style="--cover:${
    kit.themes[key].cover
  }">` +
  svg(
    '0 0 24 24',
    '<path d="M5 12l5 5 9-11" stroke="currentColor" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
  ) +
  `</span><span>${key}</span></button>`
).join('');
get('.words').innerHTML = alphabet.map((key, index) =>
  `<button data-type="${key}" class="choice"><span class="lock"></span>` +
  `<span class="mini">${word(key)}</span><span class="badge">${
    index ? 'Market · Hand-drawn' : 'Sprig · Hand-drawn'
  }</span></button>`
).join('');
get('.product').innerHTML = kit.groceries.paste;
get('#list .language').innerHTML = get('#use .language').innerHTML;

function applications() {
  const theme = kit.themes[state.theme];
  const parent = get('.applications');
  const poster = get('.poster');
  const site = get('.site');
  parent.style.setProperty('--cover', theme.cover);
  parent.style.setProperty('--action', theme.action);
  parent.style.setProperty('--sheet', theme.light.paper);
  parent.style.setProperty('--sheetInk', theme.light.ink);
  for (const host of [poster, site]) host.lang = state.lang;
  for (const brand of parent.querySelectorAll('.brand')) brand.innerHTML = lock(state.type);
  get('.launcher').innerHTML = symbol(state.mark);
  get('.reverse.lock').innerHTML = lock(state.type, 'mono');
  get('.runner').innerHTML = kit.runners[state.theme];
  get('.posterHeadline').innerHTML = tr(
    'Still brushing.<br>Already on the list.',
    'Noch am Putzen.<br>Schon notiert.',
  );
  get('.item').textContent = tr('Toothpaste', 'Zahnpasta');
  get('.added').textContent = tr('Just added', 'Gerade ergänzt');
  get('.promise').innerHTML = tr('Think of it.<br>Add it.', 'Dran denken.<br>Eintragen.');
  get('.cta').textContent = tr('Start a list', 'Liste starten');
  poster.setAttribute(
    'aria-label',
    tr(
      'Snacklist. The last squeeze of toothpaste. Still brushing. Already on the list. Toothpaste just added.',
      'Snacklist. Der letzte Rest Zahnpasta. Noch am Putzen. Schon notiert. Zahnpasta gerade ergänzt.',
    ),
  );
  site.setAttribute(
    'aria-label',
    tr('Snacklist. Think of it. Add it. Start a list.', 'Snacklist. Dran denken. Eintragen. Liste starten.'),
  );
  get('.dock').setAttribute(
    'aria-label',
    kit.marks[state.mark].title + ' app icon and reverse Snacklist logo',
  );
}

function shoppingList() {
  const arrow = svg(
    '0 0 24 24',
    '<path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>',
  );
  const title = tr('Groceries', 'Einkauf');
  const store = (label, count) => `<div class="store">${label}<i></i><b>${count}</b>${arrow}</div>`;
  const item = (id, label) => `<div class="row"><i></i>${kit.groceries[id]}<span>${label}</span></div>`;
  const paste = tr('Toothpaste', 'Zahnpasta');
  const salt = tr('Salt', 'Salz');
  const oil = tr('Olive oil', 'Olivenöl');
  get('.pair').innerHTML = ['Pickle', 'Berry'].map((key, index) => {
    const theme = kit.themes[key];
    const mode = state.mode === 'split' ? (index ? 'dark' : 'light') : state.mode;
    const colors = theme[mode];
    const props = Object.entries({ ...colors, cover: theme.cover }).map(([role, hex]) =>
      '--list-' + role + ':' + hex
    );
    return `<figure style="${props.join(';')}">
      <figcaption>${key} · ${mode}</figcaption>
      <div class="shopping" role="img" lang="${state.lang}" aria-label="Snacklist. ${title}. ${paste}, ${salt}, ${oil}.">
        <div class="sign">
          <div class="lock">${lock(state.type, 'small')}</div>
          <strong>${title}${arrow}</strong>
          <div class="shopper">${kit.runners[key]}</div>
        </div>
        <div class="items">
          ${store(tr('Drugstore', 'Drogerie'), 1)}
          ${item('paste', paste)}
          ${store(tr('Supermarket', 'Supermarkt'), 2)}
          ${item('salt', salt)}${item('oil', oil)}
        </div>
        <div class="entryMock">${tr('What do you need?', 'Was brauchst du?')}</div>
      </div>
    </figure>`;
  }).join('');
}

function scale() {
  const ruler = get('.ruler');
  ruler.className = 'ruler ' + state.ink;
  const mono = state.ink !== 'color';
  const sizes = [[16, 'Browser tab'], [24, 'Toolbar'], [48, 'App'], [72, 'Avatar']];
  ruler.style.setProperty('--theme', kit.themes[state.theme].cover);
  ruler.innerHTML = sizes.map(([size, label]) => {
    const row = groups.map((key) => {
      const ink = size <= 24 && kit.marks[key].tinyInk ? 'tinyInk' : 'mono';
      const icon = symbol(key, mono ? ink : size <= 24 ? 'small' : 'color');
      const body = size === 72 ? `<i>${icon}</i>` : icon;
      return `<span role="img" aria-label="${kit.marks[key].title} at ${size} pixels">${body}</span>`;
    }).join('');
    return `<div class="scaleLabel">${label} · ${size} px</div><div class="scaleRow" style="--size:${size}px">${row}</div>`;
  }).join('');
}

function draw() {
  for (const [field, value] of Object.entries(state)) {
    for (const button of document.querySelectorAll('[data-' + field + ']')) {
      button.setAttribute('aria-pressed', String(button.dataset[field] === value));
    }
  }
  for (const panel of document.querySelectorAll('main>section')) panel.hidden = panel.id !== state.view;
  if (state.view === 'use') applications();
  if (state.view === 'list') shoppingList();
  if (state.view === 'sizes') scale();
  if (state.view === 'type') {
    for (const option of get('.words').children) {
      option.querySelector('.lock').innerHTML = lock(option.dataset.type);
    }
  }
  if (state.view === 'close') {
    movie.show();
    get('#status').textContent = 'Dewdrop, Apple and Sprig lettering.';
    return;
  }
  get('#status').textContent = `${kit.marks[state.mark].title}, ${state.type} lettering. ${
    get('[data-view="' + state.view + '"]').textContent
  }.`;
}

// The controls stay mounted so a choice never moves keyboard focus.
document.querySelector('main').addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  const field = Object.keys(button.dataset).find((key) => Object.hasOwn(state, key));
  if (!field || button.dataset[field] === state[field]) return;
  movie.stop();
  state[field] = button.dataset[field];
  draw();
});
draw();
