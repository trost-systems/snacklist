const $ = (q) => document.querySelector(q);
const { themes, mark, cues, motion, icons } = pack;
const app = $('#app');
const entry = $('#entry');
const list = $('#items');
const scrollArea = $('#scroller');
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const icon = (name) =>
  '<svg class="icon" aria-hidden="true" viewBox="0 0 512 512"><path transform="translate(0 512) scale(1 -1)" fill="currentColor" d="' +
  icons[name] +
  '"/></svg>';
let layout = 'Market';
let theme = 'Tomato';
let illustrated = true;
let showCharacter = true;
let night = false;
let de = false;
let sound = false;
let viewer = 'Ben';
const other = () => (viewer === 'Ben' ? 'Anna' : 'Ben');
const people = {
  Ben: {
    theme: 'Tomato',
    illustrated: true,
    showCharacter: true,
    night: false,
    de: false,
    sound: false,
    draft: '',
    folded: [false, false],
  },
  Anna: {
    theme: 'Berry',
    illustrated: true,
    showCharacter: true,
    night: false,
    de: false,
    sound: false,
    draft: '',
    folded: [false, false],
  },
};
function switchUser(person) {
  if (person === viewer) return;
  people[viewer] = { theme, illustrated, showCharacter, night, de, sound, draft: entry.value, folded };
  const prefs = people[person];
  ({ theme, illustrated, showCharacter, night, de, sound, folded } = prefs);
  entry.value = prefs.draft;
  viewer = person;
  // Keep undo local to actions in the current view.
  stack = [];
  dismiss();
}
let entries = [];
let serial = 0;
let stack = [];
let folded = [false, false];
let timeout;
const l = (en, ger) => (de ? ger : en);
const layouts = {
  Market: 'A bold shop sign, illustrated rows and a big Add button. Tap a row to check it off.',
  Notepad: 'A smaller header and ruled lines leave more room to scan. Try it without illustrations.',
  Repeat: 'Add olive oil with a single tap. Do the shortcuts earn the space they take up?',
};
const catalog = {
  banana: ['Bananas', 'Bananen', '4'],
  yogurt: ['Strawberry yogurt', 'Erdbeerjoghurt', '2'],
  milk: ['Oat milk', 'Hafermilch', '1 L'],
  bread: ['Sourdough', 'Sauerteigbrot', '1'],
  tomato: ['Tomatoes', 'Tomaten', '500 g'],
  paste: ['Toothpaste', 'Zahnpasta', '1'],
  oil: ['Olive oil', 'Olivenöl', ''],
  salt: ['Salt', 'Salz', ''],
  eggs: ['Eggs', 'Eier', '6'],
};
const display = (entry) => entry.name || catalog[entry.key][Number(de)];
const amount = (entry) => catalog[entry.key]?.[2] || '';
const usuals = () =>
  ['oil', 'salt', 'eggs', 'milk', 'banana', 'paste', 'tomato', 'bread', 'yogurt']
    .filter((key) => !entries.some((e) => e.key === key))
    .slice(0, 3);
const item = (key) => ({ id: ++serial, key, store: Number(key === 'paste') });
const inside = (key) => entries.some((r) => r.key === key);
const sampleKeys = ['banana', 'yogurt', 'milk', 'bread', 'tomato', 'paste'];
const cssVars = (theme) => {
  const c = themes[theme];
  const { paper, ink, muted, rule, tint } = c[night ? 'dark' : 'light'];
  return Object.entries({
    cover: c.cover,
    action: c.action,
    bag: c.action,
    kicks: c.kicks,
    paper,
    ink,
    muted,
    rule,
    tint,
  })
    .map(([k, v]) => '--' + k + ':' + v)
    .join(';');
};

function cue(key) {
  if (!sound) return;
  const [src, db] = cues[key];
  const player = new Audio(src);
  player.volume = 10 ** (db / 20);
  player.play().catch(() => {
    sound = false;
    tools();
    notice('Audio unavailable');
  });
}
function move(el, frames, duration, delay = 0) {
  if (!reduce())
    el.animate(frames, { duration, delay, easing: 'cubic-bezier(.2,.8,.25,1)', fill: 'backwards' });
}
function tools() {
  for (const button of document.querySelectorAll('[data-who]')) {
    const person = button.dataset.who;
    button.setAttribute('aria-pressed', viewer === person);
    button.style.setProperty('--swatch', themes[viewer === person ? theme : people[person].theme].cover);
  }
  $('#layouts').innerHTML = Object.keys(layouts)
    .map(
      (key, i) =>
        '<button data-layout="' +
        key +
        '" aria-pressed="' +
        (layout === key) +
        '"><small>0' +
        (i + 1) +
        '</small>' +
        key +
        '</button>',
    )
    .join('');
  $('#hint').textContent =
    layout === 'Market' && (!illustrated || !showCharacter)
      ? 'The same shop sign in less space. Tap a row, then try Undo.'
      : layouts[layout];
  $('#themes').innerHTML = Object.keys(themes)
    .map(
      (key) =>
        '<button data-theme="' +
        key +
        '" style="' +
        cssVars(key) +
        '" aria-pressed="' +
        (theme === key) +
        '">' +
        character(key, true) +
        '<span>' +
        key +
        '</span><i>' +
        icon('check') +
        '</i></button>',
    )
    .join('');
  const option = (key, text, state, glyph) =>
    '<button data-pref="' +
    key +
    '" aria-pressed="' +
    state +
    '">' +
    (glyph ? icon(glyph) : '') +
    text +
    '</button>';
  $('#tools').innerHTML =
    '<select id="style" aria-label="Illustration level"><option value="all">Full art</option><option value="items">Items only</option><option value="plain">Color only</option></select>' +
    option('night', 'Dark', night, night ? 'light_mode' : 'dark_mode');
  $('#style').value = !illustrated ? 'plain' : showCharacter ? 'all' : 'items';
  $('#options').innerHTML =
    option('sound', 'Sound', sound, sound ? 'volume_up' : 'volume_off') +
    '<div role="group" aria-label="App language">' +
    option('en', 'EN', !de) +
    option('de', 'DE', de) +
    '</div>';
  $('#remote').disabled = inside('oil') && inside('salt');
  $('#remote').textContent = $('#remote').disabled
    ? 'Both on the list'
    : other() + ' adds ' + (inside('salt') ? 'oil' : inside('oil') ? 'salt' : 'oil & salt');
}
function heading() {
  const title = l('Groceries', 'Einkauf');
  const n = entries.length;
  const detail =
    n === 0
      ? l('All done!', 'Erledigt!')
      : n +
        l(
          layout === 'Market' && illustrated && showCharacter
            ? n === 1
              ? ' item left'
              : ' items left'
            : ' left',
          ' offen',
        );
  const art = illustrated && showCharacter ? character(theme) : '';
  $('header').innerHTML =
    '<div class="topcopy"><div class="logo"><span aria-hidden="true">' +
    mark +
    '</span>Snacklist</div><h1>' +
    title +
    '</h1><div class="share"><div class="people" aria-hidden="true"><i>A</i><i>B</i></div><b>' +
    detail +
    '</b></div></div>' +
    art;
  $('header').setAttribute('aria-label', title + ' · ' + l('Anna and Ben', 'Anna und Ben'));
}
function usualButton(key, pin = false) {
  const onList = pin && inside(key);
  return (
    '<button type="button" class="usual" data-add="' +
    key +
    '"' +
    (onList
      ? ' disabled aria-label="' +
        display({ key }) +
        l(' already on the list', ' steht schon auf der Liste') +
        '"'
      : '') +
    '>' +
    (illustrated ? printItem(key) : '') +
    '<span>' +
    display({ key }) +
    '</span>' +
    icon(onList ? 'check' : 'add') +
    '</button>'
  );
}
function createRow(entry) {
  const amt = amount(entry);
  return (
    '<button class="row" data-id="' +
    entry.id +
    '" data-pos="r' +
    entry.id +
    '"><span class="box">' +
    icon('check') +
    '</span>' +
    (illustrated ? printItem(entry.key) : '') +
    '<span class="name"></span><span class="amt">' +
    (amt === '1' ? '' : amt) +
    '</span></button>'
  );
}
function rows() {
  const groups = [l('Supermarket', 'Supermarkt'), l('Drugstore', 'Drogerie')];
  const buttons = ['oil', 'salt', 'eggs'];
  const repeat =
    layout === 'Repeat' && buttons.length
      ? '<div class="usuals" data-pos="u"><h2>' +
        l('Buy again', 'Wieder kaufen') +
        '</h2><div>' +
        buttons.map((key) => usualButton(key, true)).join('') +
        '</div></div>'
      : '';
  let content = '';
  for (const [i, name] of groups.entries()) {
    const items = entries.filter((a) => a.store === i);
    if (!items.length) continue;
    const store =
      '<button class="store" data-group="' +
      i +
      '" data-pos="s' +
      i +
      '" aria-expanded="' +
      !folded[i] +
      '"><strong>' +
      name +
      '</strong><span></span><b>' +
      items.length +
      '</b>' +
      icon('expand_more') +
      '</button>';
    content += store + (folded[i] ? '' : items.map(createRow).join(''));
  }
  if (!entries.length)
    content =
      '<div class="empty">' +
      icon('done_all') +
      '<h2>' +
      l('That’s everything.', 'Das war’s.') +
      '</h2></div>';
  list.innerHTML = repeat + content;
  const itemsById = new Map(entries.map((item) => [item.id, item]));
  for (const row of list.querySelectorAll('.row')) {
    const item = itemsById.get(Number(row.dataset.id));
    const name = display(item);
    row.querySelector('.name').textContent = name;
    row.setAttribute('aria-label', l('Check off ', 'Abhaken · ') + name + ' ' + amount(item));
  }
}
function reframe() {
  app.className =
    layout.toLowerCase() + (illustrated && showCharacter ? '' : ' plain') + (night ? ' night' : '');
  app.lang = de ? 'de' : 'en';
  app.style.cssText =
    cssVars(theme) +
    ';' +
    Object.entries(motion)
      .map(([k, v]) => '--' + k + ':' + v + 'ms')
      .join(';');
  heading();
  rows();
  tools();
  entry.placeholder = l('What do you need?', 'Was brauchst du?');
  entry.setAttribute('aria-label', entry.placeholder);
  $('#add').innerHTML = icon('add') + l('Add', 'Dazu');
  $('#dismiss').innerHTML = icon('close');
  $('#dismiss').setAttribute('aria-label', l('Dismiss', 'Schließen'));
  $('#undo').textContent = l('Undo', 'Zurück');
  if (!$('#drawer').hidden) drawer();
}
function dismiss() {
  clearTimeout(timeout);
  $('#notice').hidden = true;
}
function notice(text, undo = false) {
  dismiss();
  $('#feedback').textContent = text;
  $('#notice').hidden = false;
  $('#undo').hidden = !undo;
  move($('#notice'), [{ transform: 'translateY(12px)' }, { transform: 'none' }], motion.short);
  if (!undo) timeout = setTimeout(dismiss, 4000);
}
function drawer() {
  dismiss();
  const value = entry.value.trim();
  const text = value.toLowerCase();
  const found = text
    ? Object.keys(catalog)
        .filter((k) => display({ key: k }).toLowerCase().includes(text) && !inside(k))
        .slice(0, 3)
    : usuals();
  const title = text ? l('Add to groceries', 'Zum Einkauf hinzufügen') : l('Buy again', 'Wieder kaufen');
  const typed = text
    ? '<button type="button" class="usual" data-typed><span></span>' +
      icon('keyboard_return') +
      '</button>'
    : '';
  $('#drawer').innerHTML =
    '<div><h2>' +
    title +
    '</h2><button type="button" aria-label="' +
    l('Close', 'Schließen') +
    '" data-close>' +
    icon('close') +
    '</button></div>' +
    typed +
    found
      .filter((key) => display({ key }).toLowerCase() !== text)
      .slice(0, text ? 2 : 3)
      .map((key) => usualButton(key))
      .join('') +
    (!found.length && !typed
      ? '<p>' + l('Type an item and press Add.', 'Artikel eingeben und auf „Dazu“ tippen.') + '</p>'
      : '');
  if (typed) $('#drawer [data-typed] span').textContent = value;
  if ($('#drawer').hidden)
    move($('#drawer'), [{ transform: 'translateY(24px)' }, { transform: 'none' }], motion.short);
  $('#drawer').hidden = false;
  $('#scrim').hidden = false;
  scrollArea.inert = true;
}
function closeDrawer() {
  $('#drawer').hidden = true;
  $('#scrim').hidden = true;
  scrollArea.inert = false;
}
const positions = () =>
  new Map(
    [...list.querySelectorAll('[data-pos]')].map((e) => [e.dataset.pos, e.getBoundingClientRect().top]),
  );
function update(before, added = [], delay = 0) {
  const oldTop = scrollArea.scrollTop;
  heading();
  rows();
  scrollArea.scrollTop = oldTop;
  const target = list.querySelector('[data-id="' + added[0] + '"]');
  if (target) {
    const r = target.getBoundingClientRect();
    const v = scrollArea.getBoundingClientRect();
    if (r.top < v.top || r.bottom > v.bottom) scrollArea.scrollTop += r.top - v.top - 48;
  }
  const current = positions();
  for (const node of list.querySelectorAll('[data-pos]')) {
    const id = node.dataset.pos;
    const dy = before.get(id) - current.get(id);
    if (Number.isFinite(dy) && dy)
      move(node, [{ transform: 'translateY(' + dy + 'px)' }, { transform: 'none' }], motion.medium, delay);
    else if (!before.has(id))
      move(
        node,
        [
          { opacity: 0, transform: 'translateY(-5px)' },
          { opacity: 1, transform: 'none' },
        ],
        motion.medium,
        delay,
      );
    if (added.includes(+node.dataset.id)) {
      node.classList.add('fresh');
      setTimeout(() => node.classList.remove('fresh'), 1400);
    }
  }
  tools();
}
function save(action) {
  stack.push({ entries: [...entries], action });
}
function insert(items, remote = false) {
  closeDrawer();
  const before = positions();
  const existing = items.find((a) =>
    entries.some((e) => display(e).toLowerCase() === display(a).toLowerCase()),
  );
  if (existing) {
    notice(l('Already on the list', 'Steht schon auf der Liste'));
    return;
  }
  save('add');
  for (const a of items) folded[a.store] = false;
  entries = [...items, ...entries];
  if (!remote) {
    entry.value = '';
    cue('03');
  }
  const label = remote
    ? items.length > 1
      ? l('2 items added by ' + other(), other() + ' hat 2 Artikel ergänzt')
      : other() + l(' added ', ' ergänzt ') + display(items[0])
    : l('Added ', 'Hinzugefügt · ') + display(items[0]);
  notice(label, true);
  update(
    before,
    items.map((x) => x.id),
  );
}
function typeAdd() {
  const text = entry.value.trim();
  if (!text) {
    entry.focus();
    drawer();
    return;
  }
  const key = Object.keys(catalog).find((k) => display({ key: k }).toLowerCase() === text.toLowerCase());
  insert([key ? item(key) : { ...item('bag'), name: text }]);
}
function tick(button) {
  const id = Number(button.dataset.id);
  const e = entries.find((x) => x.id === id);
  if (!e) return;
  const before = positions();
  const r = button.getBoundingClientRect();
  const area = scrollArea.getBoundingClientRect();
  save('check');
  entries = entries.filter((x) => x.id !== id);
  if (!reduce()) {
    const ghost = button.cloneNode(true);
    ghost.removeAttribute('data-id');
    ghost.removeAttribute('data-pos');
    ghost.inert = true;
    ghost.setAttribute('aria-hidden', 'true');
    Object.assign(ghost.style, {
      top: r.top - area.top + scrollArea.scrollTop + 'px',
      width: r.width + 'px',
      height: r.height + 'px',
      left: r.left - area.left + 'px',
    });
    ghost.className = 'row ghost';
    scrollArea.append(ghost);
    const title = ghost.querySelector('.name');
    if (title.clientHeight > parseFloat(getComputedStyle(title).lineHeight) * 1.5)
      title.classList.add('multi');
    ghost
      .animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: motion.medium,
        delay: motion.short,
        fill: 'forwards',
      })
      .finished.then(() => ghost.remove());
  }
  cue('01');
  notice(l('Checked off ', 'Abgehakt · ') + display(e), true);
  update(before, [], motion.short);
}
function undo() {
  const saved = stack.pop();
  if (!saved) return;
  const before = positions();
  const ids = new Set(entries.map((r) => r.id));
  scrollArea.querySelectorAll('.ghost').forEach((el) => el.remove());
  entries = saved.entries;
  const restored = entries.filter((r) => !ids.has(r.id));
  for (const row of restored) folded[row.store] = false;
  if (saved.action === 'check') cue('02');
  notice(l('Undone', 'Rückgängig gemacht'), stack.length > 0);
  update(
    before,
    restored.map((r) => r.id),
  );
}
function reset() {
  people[other()].draft = '';
  people[other()].folded = [false, false];
  closeDrawer();
  dismiss();
  stack = [];
  entry.value = '';
  entries = sampleKeys.map(item);
  folded = [false, false];
  scrollArea.querySelectorAll('.ghost').forEach((n) => n.remove());
  reframe();
  scrollArea.scrollTop = 0;
}
$('#remote').onclick = () => {
  const add = ['oil', 'salt'].filter((key) => !inside(key)).map(item);
  if (add.length) insert(add, true);
};
$('#reset').onclick = reset;
$('#undo').onclick = undo;
$('#dismiss').onclick = dismiss;
entry.oninput = drawer;
entry.onfocus = drawer;
entry.onclick = drawer;
$('form').onsubmit = (e) => {
  e.preventDefault();
  typeAdd();
};
$('#tools').onchange = (e) => {
  if (e.target.id !== 'style') return;
  illustrated = e.target.value !== 'plain';
  showCharacter = e.target.value === 'all';
  reframe();
  $('#style').focus({ preventScroll: true });
};
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeDrawer();
    entry.blur();
    dismiss();
  }
});
document.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('#tray,#scrim')) closeDrawer();
});
$('#scrim').onclick = closeDrawer;
document.addEventListener('focusin', (e) => {
  if (!e.target.closest('#tray')) closeDrawer();
});
document.addEventListener('click', (e) => {
  const button = e.target.closest('button');
  if (!button) return;
  const d = button.dataset;
  if (d.id) {
    if (!$('#drawer').hidden) {
      closeDrawer();
      return;
    }
    const idx = [...list.querySelectorAll('.row')].indexOf(button);
    tick(button);
    if (!e.detail) {
      const rows = list.querySelectorAll('.row');
      (rows[Math.min(idx, rows.length - 1)] || $('#undo')).focus({ preventScroll: true });
    }
    return;
  }
  if ('typed' in d) {
    typeAdd();
    return;
  }
  if (d.add) {
    insert([item(d.add)]);
    if (!e.detail) $('#undo').focus({ preventScroll: true });
    return;
  }
  if ('close' in d) {
    closeDrawer();
    return;
  }
  if (d.group) {
    const before = positions();
    folded[d.group] = !folded[d.group];
    update(before);
    if (!e.detail) list.querySelector('[data-group="' + d.group + '"]').focus({ preventScroll: true });
    return;
  }
  const type = ['layout', 'theme', 'pref', 'who'].find((k) => d[k]);
  if (!type) return;
  const choice = d[type];
  if (type === 'layout') layout = choice;
  if (type === 'who') switchUser(choice);
  if (type === 'theme') theme = choice;

  if (choice === 'night') night = !night;
  if (choice === 'sound') sound = !sound;
  if (['en', 'de'].includes(choice)) {
    de = choice === 'de';
    dismiss();
  }
  closeDrawer();
  reframe();
  if ((type === 'theme' || type === 'who') && $('header .buddy'))
    move(
      $('header .buddy'),
      [
        { transform: 'rotate(-7deg) scale(.93)' },
        { transform: 'rotate(3deg) scale(1.02)' },
        { transform: 'none' },
      ],
      motion.medium,
    );
  if (!e.detail) $('[data-' + type + '="' + choice + '"]').focus({ preventScroll: true });
});
reset();
