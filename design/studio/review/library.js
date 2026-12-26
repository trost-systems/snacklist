const get = (id) => document.getElementById(id);
if (library.selected) {
  document.title = 'Snacklist · Sprig brand kit';
  document.querySelector('.top b span').textContent = '· Sprig';
  for (const id of ['family', 'extent']) {
    const control = get(id);
    control.remove(1);
    control.parentElement.hidden = true;
    control.closest('.selects').classList.add('pair');
  }
}
const label = (s) => s[0].toUpperCase() + s.slice(1).replaceAll('-', ' ');
function link(anchor, name, content, mime = 'image/svg+xml') {
  anchor.href = 'data:' + mime + ';charset=utf-8,' + encodeURIComponent(content);
  anchor.download = 'snacklist-' + name.replaceAll('/', '-');
}
function logo() {
  const place = get('placement').value;
  const symbol = library.symbols.includes(place);
  get('family').disabled = symbol;
  const family = symbol ? 'symbol' : get('family').value;
  const fixed = symbol && place !== 'apple';
  const pick = get('finish');
  const current = pick.value;
  pick.replaceChildren();
  pick.disabled = fixed;
  for (const [style, name] of Object.entries(library.finishes)) {
    if (fixed ? style !== 'full' : place.startsWith('word') && style === 'full') continue;
    pick.add(new Option(name, style, false, current === style));
  }
  const id = family + '/' + place + (fixed ? '' : '-' + pick.value) + '.svg';
  const svg = library.logos[id];
  const art = get('mark-image');
  art.dataset.sample = place;
  art.parentElement.dataset.reverse = pick.value === 'reverse';
  const tiny = place === 'apple-small' || place === 'tab';
  art.innerHTML = tiny
    ? [16, 24, 96].map((width) =>
      `<span><span style="width:${width}px">${svg}</span><small>${width}px</small></span>`
    ).join('')
    : svg;
  get('usage').textContent = library.studies.find((row) => row[0] === place)[2];
  link(get('save-logo'), id, svg);
}
for (const [id, name] of library.studies) get('placement').add(new Option(name, id));
for (const select of document.querySelectorAll('#mark select')) select.onchange = logo;
logo();

function picture(href, title, colour) {
  const node = document.createElement('a');
  const art = library.art[href];
  link(node, href, art);
  const suffix = href.startsWith('characters/') && !href.includes('-face') ? ' character' : '';
  node.setAttribute('aria-label', 'Save ' + title + suffix + ' SVG');
  node.innerHTML = '<span aria-hidden="true">' + art + '</span><b>' + title + '</b>';
  if (colour) node.style.setProperty('--swatch', colour);
  return node;
}
for (const [name, colour] of Object.entries(library.accents)) {
  const path = 'characters/' + name;
  get('characters').append(picture(path + '.svg', label(name), colour));
  get('faces').append(picture(path + '-face.svg', label(name) + ' face'));
}
for (const key of Object.keys(library.art).filter((k) => k.startsWith('groceries/'))) {
  const name = key.slice(10, -4);
  get('goods').append(
    picture(key, ({
      paste: 'Toothpaste', bag: 'Bag', oil: 'Olive oil',
      cheese: 'Mozzarella', dough: 'Pizza dough', pasta: 'Spaghetti',
    })[name] ?? label(name)),
  );
}
get('scenes').append(
  picture('scenes/last-drop.svg', 'Last drop', library.accents.berry),
  picture('scenes/dinner.svg', 'Back to dinner', library.accents.lemon),
);

function palette() {
  const theme = get('theme').value;
  const approach = get('extent').value;
  const mode = get('mode').value;
  const area = get('theme-example');
  const set = library.sets.find((item) =>
    item.theme === theme && item.approach === approach && item.mode === mode
  );
  area.dataset.market = approach;
  area.dataset.mode = mode;
  area.dataset.theme = theme.toLowerCase();
  const selector = set.css.split('{')[0].trim();
  get('palette-name').textContent = 'Apply these attributes together on the list container.';
  const code = document.createElement('code');
  code.textContent = selector;
  get('palette-name').append(code);
  get('roles').replaceChildren();
  for (const [role, colour] of Object.entries(set.palette)) {
    const name = document.createElement('dt');
    name.innerHTML = `<i style="--swatch:${colour}"></i><code>--market-${role}</code><code>${colour}</code>`;
    const desc = document.createElement('dd');
    desc.textContent = library.descriptions[role];
    get('roles').append(name, desc);
  }
  link(get('save-theme'), [approach, theme.toLowerCase(), mode].join('-') + '.css', set.css, 'text/css');
}
for (const [name, rgb] of Object.entries(library.brand)) {
  if (name === 'stroke-ink' && rgb === library.brand.ink) continue;
  const title = name === 'ink' && rgb === library.brand['stroke-ink'] ? 'Ink + stroke' : label(name);
  const sample = document.createElement('div');
  sample.innerHTML = `<i style="--swatch:${rgb}"></i><strong>${title}</strong><code>${rgb}</code>`;
  get('brand').append(sample);
}
get('oil').innerHTML = library.art['groceries/oil.svg'];
for (const name of library.flavours) get('theme').add(new Option(name, name));
for (const choice of document.querySelectorAll('#colour select')) choice.onchange = palette;
palette();

const writing = {
  display: '<span>Last drop?</span><span>Oil?</span>',
  story: '<span>Back to dinner.</span><span>All out.</span>',
  cover: 'Groceries',
  sheet: 'Suggestions',
  item: 'Oat milk',
  section: 'Supermarket',
  action: 'Start a list',
  row: 'Greek yogurt',
  body: 'Whoever shops next sees it on your shared list.',
  detail: 'Barista · 2 × 1 L',
  hint: 'Bought before',
};
for (const [key, value] of Object.entries(library.scale)) {
  const row = document.createElement('div');
  const family = value.family === 'display' ? 'Bricolage Grotesque' : 'Inter';
  row.innerHTML = `<div><strong>${
    label(key)
  }</strong><small>${family} · ${value.weight} · ${value.px} px</small></div>
    <div class="market-type-${key}">${writing[key]}</div>`;
  get('specimen').append(row);
}
