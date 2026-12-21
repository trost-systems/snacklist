// Independent lists let someone try the two paths without undoing their first attempt.
let example = 'usual';
colors.Anna = colors.Ben = 'Pickle';
const examples = {
  usual: ['2 oat', '2 hafer'],
  duplicate: ['Bananas', 'Bananen'],
  long: ['Wholegrain spelt sourdough', 'Vollkorn-Dinkelsauerteigbrot'],
  empty: ['', ''],
};
const exampleText = () => tr(...examples[example]);
const descriptions = {
  usual: [
    'Try adding two cartons of your usual oat milk in each version.',
    'Füge in jeder Variante zwei Packungen deiner gewohnten Hafermilch hinzu.',
  ],
  duplicate: [
    'Change the four bananas to six without adding a second row.',
    'Ändere vier Bananen auf sechs, ohne eine zweite Zeile anzulegen.',
  ],
  long: [
    'Add the bread and give it a note. Both lists work independently.',
    'Füge das Brot hinzu und ergänze eine Notiz. Beide Listen sind unabhängig.',
  ],
  empty: [
    'Type a few items in a row. Try “oil” or “salt”.',
    'Gib mehrere Artikel nacheinander ein. Probiere „Öl“ oder „Salz“.',
  ],
};
function setupList() {
  const list = make('Weekly shop', 'Einkauf', ['Anna', 'Ben'], [
    row('Bananas', 'Bananen', 'banana', '4'),
    row('Strawberry yogurt', 'Erdbeerjoghurt', 'yogurt', '2'),
    row('Olive oil', 'Olivenöl', 'oil'),
    row('Eggs', 'Eier', 'eggs', '6'),
    row('Sourdough', 'Sauerteigbrot', 'bread'),
  ]);
  list.history = [
    { ...row('Oat milk', 'Hafermilch', 'milk'), details: 'Barista' },
    row('Sea salt', 'Meersalz', 'salt'),
  ];
  return list;
}
function setTitle(q, text) {
  $(q).title = text;
  $(q).setAttribute('aria-label', text);
}
comparison = {
  start() {
    users = this.people ?? ['Anna', 'Ben'];
    lists = users.map(setupList);
    views = {};
    for (const [i, u] of users.entries()) {
      views[u] = {
        ...pane(lists[i]),
        picking: !!exampleText(),
        draft: exampleText(),
        active: exampleText() ? 0 : -1,
      };
      this.prepare?.(u, views[u]);
    }
    draw();
  },
  label(u) {
    return u === 'Anna' ? tr('A · Item label', 'A · Artikel') : tr('B · Action label', 'B · Aktion');
  },
  cover(u, v) {
    return '<header><h2>' + esc(name(v.list)) + '</h2>' + character(colors[u]) + '</header>';
  },
  showMatch(desc) {
    // Keep Edit inside the one existing name target.
    desc.innerHTML = tr('Already on your list', 'Schon auf der Liste') +
      '<span class="editHint">' + icon('edit') + tr('Edit', 'Bearbeiten') + '</span>';
  },
  option(u, v, o) {
    if (u !== 'Ben' || !o.typed) return null;
    const raw = esc(v.draft.trim());
    const words = matchRow(v)
      ? tr('Add “' + raw + '” separately', '„' + raw + '“ separat hinzufügen')
      : tr('Add “' + raw + '”', '„' + raw + '“ hinzufügen');
    return '<span class="literal">' + words + '</span>' + icon('keyboard_return');
  },
  tools() {
    document.documentElement.lang = tr('en', 'de');
    for (const node of document.querySelectorAll('[data-example]')) {
      const key = node.dataset.example;
      node.setAttribute('aria-pressed', example === key);
      node.textContent = ({
        usual: tr('Usual', 'Üblich'),
        duplicate: tr('On list', 'Auf Liste'),
        long: tr('Long name', 'Lang'),
        empty: tr('Blank', 'Leer'),
      })[key];
    }
    for (const b of document.querySelectorAll('[data-view]')) b.textContent = this.label(b.dataset.view);
    $('#guide').textContent = tr(...descriptions[example]);
    $('#theme').value = colors.Anna;
    $('#lang').textContent = tr('DE', 'EN');
    $('#night').innerHTML = icon(dark ? 'light_mode' : 'dark_mode');
    $('#audio').innerHTML = icon(sound ? 'volume_up' : 'volume_off');
    $('#audio').setAttribute('aria-pressed', sound);
    setTitle('nav', tr('Examples', 'Beispiele'));
    setTitle('#compareUser', tr('Compare', 'Vergleichen'));
    setTitle('#theme', tr('Theme', 'Farbwelt'));
    setTitle('#lang', tr('Switch to German', 'Auf Englisch wechseln'));
    setTitle('#night', dark ? tr('Light mode', 'Heller Modus') : tr('Dark mode', 'Dunkler Modus'));
    setTitle('#audio', tr('Sound', 'Ton'));
    setTitle('#restart', tr('Reset both lists', 'Beide Listen zurücksetzen'));
    const root = document.documentElement.style;
    const roles = pack.roles;
    root.setProperty('--focus', roles[dark ? 'dark' : 'light'].focus);
    for (const [key, value] of Object.entries(roles.shape)) root.setProperty('--' + key, value + 'px');
  },
};
for (const node of document.querySelectorAll('[data-example]')) {
  node.onclick = () => {
    example = node.dataset.example;
    reset();
  };
}
$('#theme').onchange = (e) => {
  colors.Anna = colors.Ben = e.target.value;
  draw();
};
const translate = $('#lang').onclick;
$('#lang').onclick = () => {
  const untouched = users.filter((u) => views[u].draft === exampleText() && !!exampleText());
  for (const u of untouched) views[u].draft = examples[example][de ? 0 : 1];
  translate();
};
// Recalculate the visible list after showing a previously hidden compact pane.
for (const tab of document.querySelectorAll('[data-view]')) {
  tab.addEventListener('click', () => markRowsIfVisible(tab.dataset.view));
}
function markRowsIfVisible(u) {
  const view = views[u];
  if (!view.editing && view.page === 'list') markRows(u);
}
