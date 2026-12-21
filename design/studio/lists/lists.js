const $ = (q) => document.querySelector(q);
const { mark, themes, sample, motion, icons, cues } = pack;
const icon = (k) =>
  '<svg class="icon" aria-hidden="true" viewBox="0 0 512 512"><path transform="translate(0 512) scale(1 -1)" fill="currentColor" d="' +
  icons[k] +
  '"/></svg>';
const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const tr = (a, b) => (de ? b : a);
const name = (o) => (de && o.de ? o.de : o.name);
// The recording kit resolves exact EN and DE product names. A typed prefix
// gets a pencil. Unknown saved items stay usable outside filmed examples.
function itemArt(item) {
  if (!pack.products) return printItem(item.key);
  const title = lower(name(item));
  if (Object.hasOwn(pack.products, title)) return pack.products[title];
  if (!item.typed) return printItem(item.key);
  return '<svg class="print" aria-hidden="true" data-entry-draft viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"><path d="M9 31 32 8l7 7-23 23H9Zm17-17 7 7"/></svg>';
}
const guest = 'Sam';
const colors = { Anna: 'Berry', Ben: 'Pickle', Sam: 'Lemon' };
const urls = new Set();
// The Quick Add study shares the list interactions, with its own examples and labels.
let comparison;
let de = false;
let sound = false;
let dark = false;
let which = 'quick';
let next = 0;
let lists;
let views;
let users;
let pending;
let fileTarget;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const row = (name, de, key, qty = '', photo = '', store = 0) => ({
  id: ++next,
  name,
  de,
  key,
  qty,
  photo,
  store,
  by: 'Anna',
  brand: '',
  details: '',
  claims: [],
});
const make = (name, de, members, items) => ({
  id: ++next,
  name,
  de,
  members,
  items,
  order: items.map((r) => r.id),
  recent: [],
  invited: false,
});
const pane = (list, page = 'list', id = null) => ({
  list,
  page,
  id,
  draft: '',
  picking: false,
  active: -1,
  fresh: [],
  adjusting: null,
  panel: '',
  match: null,
  editing: null,
  fold: [false, false, false, false],
  feedback: '',
  undo: null,
  zoom: false,
  scroll: 0,
});
function reset() {
  for (const url of urls) URL.revokeObjectURL(url);
  urls.clear();
  fileTarget = null;
  pending = null;
  lists = [
    make(
      'Groceries',
      'Einkauf',
      ['Anna', 'Ben'],
      [
        row('Shampoo', 'Shampoo', 'bag', '', sample, 1),
        row('Toothpaste', 'Zahnpasta', 'paste', '', '', 1),
        row('Strawberry yogurt', 'Erdbeerjoghurt', 'yogurt', '2'),
        row('Bananas', 'Bananen', 'banana', '4'),
        row('Sourdough', 'Sauerteigbrot', 'bread'),
      ],
    ),
    make(
      'Cabin trip',
      'Hüttentour',
      ['Anna'],
      [
        row('Olive oil', 'Olivenöl', 'oil'),
        row('Bread', 'Brot', 'bread'),
        row('Eggs', 'Eier', 'eggs', '6'),
      ],
    ),
    make('Gift ideas', 'Geschenke', ['Anna'], [row('Concert tickets', 'Konzertkarten', 'bag', '2')]),
    make('Gym bag', 'Sporttasche', ['Ben'], [row('Water bottle', 'Trinkflasche', 'bag')]),
    make('My list', 'Meine Liste', ['Sam'], [row('Coffee', 'Kaffee', 'bag')]),
  ];
  if (comparison) comparison.start();
  else scenario('edit');
}
function scenario(tab) {
  which = tab;
  compareUser('Anna');
  $('#compareUser').hidden = tab !== 'edit';
  users = ['Anna', 'Ben'];
  views = { Anna: pane(lists[0]), Ben: pane(lists[0]) };
  const yogurt = lists[0].items.find((r) => r.key === 'yogurt');
  if (tab === 'quick' && yogurt) {
    Object.assign(views.Ben, { picking: true, fresh: [yogurt.id], adjusting: yogurt.id });
  }
  if (tab === 'edit') {
    const item = lists[0].items.find((r) => r.key === 'banana') || lists[0].items[0];
    if (item) {
      Object.assign(views.Anna, { picking: true, draft: itemTitle(item), active: 0, example: item.id });
      prepareEdit(views.Ben, item);
    }
  }
  if (tab === 'photo') {
    const photo = lists[0].items.find((o) => o.photo);
    if (photo) views.Ben = pane(lists[0], 'detail', photo.id);
  }
  if (tab === 'lists') { for (const v of Object.values(views)) v.page = 'picker'; }
  draw();
}
function tone(key) {
  if (!sound) return;
  const [src, db] = cues[key];
  const clip = new Audio(src);
  clip.volume = 10 ** (db / 20);
  clip.play().catch(() => {
    sound = false;
    tools();
    $('#guide').textContent = 'Audio unavailable in this view.';
  });
}
function btn(action, content, cls = '', label = '', extra = '') {
  return (
    '<button type="button" class="' +
    cls +
    '" data-act="' +
    action +
    '" ' +
    (label ? 'aria-label="' + esc(label) + '" ' : '') +
    extra +
    '>' +
    content +
    '</button>'
  );
}
const primary = (a, t, g) => btn(a, (g ? icon(g) : '') + esc(t), 'press');
function tools() {
  if (comparison) return comparison.tools();
  for (const b of document.querySelectorAll('[data-tab]')) {
    b.setAttribute('aria-pressed', b.dataset.tab === which);
  }
  for (const button of document.querySelectorAll('button[data-view]')) {
    button.textContent = button.dataset.view +
      ' · ' +
      (views[button.dataset.view]?.editing ? 'Editor' : colors[button.dataset.view]);
  }
  $('#guide').textContent = {
    quick: 'Type “2 oat” and pick Oat milk. Change the quantity, then type the next item.',
    edit: 'Tap the item name to edit, the checkbox to check it off, or a photo to see it up close.',
    photo:
      'Tap the bottle to zoom. Try “Mark as bought” on Ben’s screen or add your own photo with the camera button.',
    lists: 'Choose Invite next to Cabin trip and invite Sam. Sharing is simulated on this page.',
  }[which];
  if (which === 'lists' && views.Anna.page === 'list') {
    $('#guide').textContent = 'Tap the list name to switch lists or invite someone.';
  }
  if (views.Anna.page === 'share') {
    $('#guide').textContent =
      'Invites stay in this demo. Try joining as Sam, then remove him from the list.';
  } else if (views.Anna.page === 'picker') {
    $('#guide').textContent =
      'Choose Invite next to Cabin trip and invite Sam. Sharing is simulated on this page.';
  }
  $('#theme').value = colors.Anna;
  $('#lang').textContent = de ? 'EN' : 'DE';
  $('#night').innerHTML = icon(dark ? 'light_mode' : 'dark_mode');
  $('#audio').innerHTML = icon(sound ? 'volume_up' : 'volume_off');
  for (
    const [key, val] of [
      ['night', dark],
      ['audio', sound],
    ]
  ) {
    $('#' + key).setAttribute('aria-pressed', val);
  }
}
const itemTitle = (r) => name(r) || tr('Photo item', 'Fotoartikel');
const sharedWith = (l, u) => l.members.filter((v) => v !== u).join(', ') || tr('Only you', 'Nur du');
function head(u, v) {
  if (comparison) return comparison.cover(u, v);
  const l = v.list;
  const title = name(l);
  return (
    '<header><div class="topcopy"><div class="logo"><span aria-hidden="true">' +
    mark +
    '</span>Snacklist</div>' +
    btn(
      'picker',
      '<strong>' + esc(title) + '</strong>' + icon('expand_more'),
      'title' + (title.length > 9 ? ' small' : ''),
      tr('Switch list', 'Liste wechseln') + ' · ' + title,
    ) +
    '</div>' +
    character(colors[u]) +
    '</header>'
  );
}
const minorHead = (_v, title, back = 'list') =>
  '<div class="bar">' +
  btn(back, icon('arrow_back'), 'square', tr('Back', 'Zurück')) +
  '<strong>' +
  esc(title) +
  '</strong></div>';
const notice = (v) =>
  v.feedback
    ? '<div class="notice"><span>' +
      esc(v.feedback) +
      '</span>' +
      (v.undo ? btn('undo', tr('Undo', 'Rückgängig'), 'link') : '') +
      btn('dismiss', icon('close'), 'square', tr('Dismiss', 'Schließen')) +
      '</div>'
    : '';
function renderRow(r) {
  const title = itemTitle(r);
  const subtitle = [r.brand, r.details, r.claims.join(', ')].filter(Boolean).join(' · ');
  const info = subtitle || (r.photo ? r.by + tr('’s photo', ' · Foto') : '');
  const label = (r.qty ? r.qty + ' ' : '') + title + (info ? ', ' + info : '');
  return `<div class="line" data-row="${r.id}">
    ${
    btn(
      'check:' + r.id,
      '<span class="box">' + icon('check') + '</span>',
      'buy',
      tr('Check off ', 'Abhaken · ') + label,
      'role="checkbox" aria-checked="false"',
    )
  }
    ${
    r.photo
      ? btn(
        'detail:' + r.id,
        '<span class="thumb"><img alt="" src="' + r.photo + '"><i>' + icon('open_in_full') +
          '</i></span>',
        'reference',
        tr('View photo of ', 'Foto ansehen · ') + title,
      )
      : ''
  }
    ${
    btn(
      'edit:' + r.id,
      (r.photo ? '' : itemArt(r)) +
        '<span class="text"><span class="name">' +
        amount(r.qty) +
        esc(title) +
        '</span>' +
        (info ? '<small>' + esc(info) + '</small>' : '') +
        '<small class="matchHint" hidden></small></span><b class="newTag" hidden>' +
        tr('New', 'Neu') +
        '</b>',
      'openRow',
      tr('Edit ', 'Bearbeiten · ') + label,
      'aria-keyshortcuts="F2 Shift+F10"',
    )
  }
  </div>`;
}
function recentRows(v) {
  const active = new Set(v.list.items.filter((r) => name(r)).map((r) => lower(name(r))));
  const rows = v.list.recent.filter((r) => !name(r) || !active.has(lower(name(r)))).slice(0, 20);
  if (!rows.length) return '';
  const header = btn(
    'fold:3',
    '<strong>' + tr('Recently used', 'Zuletzt verwendet') + '</strong><span></span>' +
      icon('expand_more'),
    'store recentTitle',
    '',
    'aria-expanded="' + !v.fold[3] + '"',
  );
  if (v.fold[3]) return header;
  return (
    header +
    rows
      .map((r) => {
        const description = [r.brand, r.details].filter(Boolean).join(' · ');
        const image = r.photo ? '<img alt="" src="' + r.photo + '">' : itemArt(r);
        const label = [r.qty, itemTitle(r), description].filter(Boolean).join(' ');
        return btn(
          'restore:' + r.id,
          icon('undo') +
            image +
            '<span class="text">' +
            amount(r.qty) +
            esc(itemTitle(r)) +
            (description ? '<small>' + esc(description) + '</small>' : '') +
            '</span>',
          'putBack',
          tr('Put back on list · ', 'Wieder auf die Liste · ') + label,
        );
      })
      .join('')
  );
}
function rowGroup(v) {
  const groups = stores();
  let body = '';
  for (const i of [1, 0, 2]) {
    const rs = v.list.items.filter((r) => r.store === i);
    if (!rs.length) continue;
    body += btn(
      'fold:' + i,
      '<strong>' + groups[i] + '</strong><span></span><b>' + rs.length + '</b>' + icon('expand_more'),
      'store',
      '',
      'aria-expanded="' + !v.fold[i] + '"',
    );
    if (!v.fold[i]) body += rs.map(renderRow).join('');
  }
  return (
    '<div class="scroll rows">' +
    (body ||
      '<div class="empty">' +
        icon('done_all') +
        '<h2>' +
        tr('Nothing left to buy', 'Alles erledigt') +
        '</h2></div>') +
    recentRows(v) +
    '</div>' +
    notice(v)
  );
}
function listPage(u, v) {
  return v.editing
    ? '<div class="behind" inert>' + head(u, v) + rowGroup(v) + '</div>' + editForm(u, v)
    : head(u, v) + rowGroup(v) + composer(u, v);
}
// Keep the real input mounted throughout a run of adds, including on mobile.
function showAdded(l) {
  if (
    users.some(
      (u) =>
        views[u].list === l &&
        (views[u].page !== 'list' || (!hostFor(u).querySelector('.composer') && !views[u].editing)),
    )
  ) {
    draw();
    return;
  }
  for (const u of users) {
    const v = views[u];
    if (v.list !== l || v.page !== 'list' || v.editing) continue;
    const host = hostFor(u);
    const field = host.querySelector('[name=entry]');
    if (field.value !== v.draft) field.value = v.draft;
    host.querySelector('.notice')?.remove();
    replaceRows(u);
    refreshPicks(u);
  }
}
function photoDetail(u, v) {
  const r = v.list.items.find((a) => a.id === v.id);
  if (v.photoEdit?.picture) {
    return (
      minorHead(v, v.photoEdit.name) +
      '<div class="inside product"><div class="picture"><img class="staged" src="' +
      v.photoEdit.picture +
      '" alt="' +
      esc(v.photoEdit.name) +
      '"></div></div>'
    );
  }
  const edit = r.photo && u === r.by;
  return (
    minorHead(v, name(v.list)) +
    '<div class="inside product"><div class="headline"><h1>' +
    esc(itemTitle(r)) +
    '</h1><p>' +
    esc(
      r.photo
        ? tr('Photo by ', 'Foto von ') + r.by
        : tr('Add a reference photo', 'Produktfoto hinzufügen'),
    ) +
    '</p></div>' +
    (r.photo
      ? '<div class="picture ' +
        (v.zoom ? 'zoom' : '') +
        '"><div class="pan">' +
        btn(
          'zoom',
          '<img alt="' + esc(itemTitle(r)) + '" src="' + r.photo + '">',
          'shot',
          tr('Toggle zoom', 'Zoom umschalten'),
        ) +
        '</div>' +
        btn('zoom', icon(v.zoom ? 'zoom_out' : 'zoom_in'), 'square lens', tr('Zoom', 'Vergrößern')) +
        '</div>'
      : '<div class="missing">' + itemArt(r) + '</div>') +
    '<div class="actions">' +
    (!r.photo || edit
      ? btn(
        'camera',
        icon('photo_camera') +
          tr(r.photo ? 'Replace' : 'Add photo', r.photo ? 'Ersetzen' : 'Foto hinzufügen'),
        'link',
      )
      : '') +
    (edit ? btn('removePhoto', tr('Remove photo', 'Foto entfernen'), 'link') : '') +
    '</div></div><div class="bottom">' +
    primary('check:' + r.id, tr('Mark as bought', 'Gekauft'), 'check') +
    '</div>'
  );
}
function photoForm(_u, v) {
  const r = v.list.items.find((a) => a.id === v.id);
  return (
    minorHead(v, r ? itemTitle(r) : name(v.list), r ? 'backDetail' : 'cancelPhoto') +
    '<div class="inside capture"><h1>' +
    tr('Add a photo', 'Foto hinzufügen') +
    '</h1><p>' +
    tr('Local preview only. Nothing is uploaded.', 'Lokale Vorschau. Kein Upload.') +
    '</p>' +
    (v.photo
      ? '<div class="preview"><img src="' + v.photo + '" alt="' + tr('Preview', 'Vorschau') + '"></div>'
      : '') +
    btn(
      'file',
      icon('photo_library') +
        tr(v.photo ? 'Choose another' : 'Choose photo', v.photo ? 'Anderes Foto' : 'Foto wählen'),
      'secondary',
    ) +
    (!v.photo
      ? btn(
        'sample',
        '<img src="' + sample + '" alt="">' + tr('Try the shampoo photo', 'Shampoofoto testen'),
        'secondary',
      )
      : '') +
    (!r
      ? '<label>' +
        tr('Item name (optional)', 'Artikelname (optional)') +
        '<input autocomplete="off" name="caption" maxlength="64" placeholder="' +
        tr('Photo item', 'Fotoartikel') +
        '" value="' +
        esc(v.caption || '') +
        '"></label>'
      : '') +
    '<p class="error" role="status">' +
    esc(v.error || '') +
    '</p></div><div class="bottom">' +
    btn(
      'savePhoto',
      tr(r ? 'Save photo' : 'Add to list', r ? 'Foto speichern' : 'Auf die Liste'),
      'press',
      '',
      v.photo ? '' : 'disabled',
    ) +
    '</div>'
  );
}
function chooser(u, _v) {
  const all = lists.filter((l) => l.members.includes(u));
  return (
    '<header><div class="topcopy"><div class="logo"><span aria-hidden="true">' +
    mark +
    '</span>Snacklist</div><h1>' +
    tr('My lists', 'Listen') +
    '</h1></div>' +
    character(colors[u]) +
    '</header><div class="inside listmenu">' +
    lists
      .filter((l) => u === guest && l.invited)
      .map(
        (l) =>
          '<div class="invite"><strong>' +
          tr('Anna invited you to ', 'Anna lädt dich ein · ') +
          esc(name(l)) +
          '</strong><p>' +
          tr('Join to view and edit this list.', 'Beitreten, um diese Liste zu bearbeiten.') +
          '</p><div>' +
          primary('join:' + l.id, tr('Join list', 'Beitreten')) +
          btn('decline:' + l.id, tr('Decline', 'Ablehnen'), 'link') +
          '</div></div>',
      )
      .join('') +
    all
      .map(
        (l) =>
          '<div class="choiceRow">' +
          btn(
            'select:' + l.id,
            '<span class="badge">' +
              icon(l.members.length > 1 ? 'group' : 'lock') +
              '</span><span class="text"><strong>' +
              esc(name(l)) +
              '</strong><small>' +
              l.items.length +
              tr(l.items.length === 1 ? ' item' : ' items', ' Artikel') +
              ' · ' +
              esc(sharedWith(l, u)) +
              '</small></span>',
            'choice',
          ) +
          btn(
            'manage:' + l.id,
            icon('person_add') + '<span>' + tr('Invite', 'Einladen') + '</span>',
            'manage',
            tr('Invite to ', 'Einladen zu ') + name(l),
          ) +
          '</div>',
      )
      .join('') +
    '</div><div class="bottom">' +
    (u === guest
      ? btn('create', icon('add') + tr('New list', 'Neue Liste'), 'secondary')
      : primary('create', tr('New list', 'Neue Liste'), 'add')) +
    '</div>'
  );
}
function sharePage(u, v) {
  const l = v.list;
  const owner = l.members[0];
  const joined = l.members.includes(guest);
  return (
    minorHead(v, name(l), 'picker') +
    '<div class="inside access"><h1>' +
    tr('Invite & manage access', 'Einladen & verwalten') +
    '</h1><p>' +
    tr(
      'Members can view and edit items and see photos on this list.',
      'Mitglieder können Artikel bearbeiten und Fotos auf dieser Liste sehen.',
    ) +
    '</p>' +
    l.members
      .map(
        (person) =>
          '<div class="member"><i style="background:' +
          themes[colors[person]].cover +
          '">' +
          person[0] +
          '</i><strong>' +
          person +
          (u === person ? tr(' (you)', ' (du)') : '') +
          '</strong>' +
          (person === guest && u === owner
            ? btn('revoke', tr('Remove', 'Entfernen'), 'link')
            : '<small>' +
              tr(owner === person ? 'Owner' : 'Member', owner === person ? 'Erstellt' : 'Mitglied') +
              '</small>') +
          '</div>',
      )
      .join('') +
    (u === owner && u === 'Anna' && !joined
      ? '<div class="invite"><strong>' +
        esc(
          l.invited
            ? tr('Waiting for Sam', 'Warten auf Sam')
            : tr('Invite Sam to ', 'Sam einladen · ') + name(l),
        ) +
        '</strong><p>' +
        tr('Sam gets access to this list only.', 'Sam bekommt nur Zugriff auf diese Liste.') +
        '</p>' +
        primary(
          l.invited ? 'cancelInvite' : 'invite',
          l.invited ? tr('Cancel invite', 'Zurückziehen') : tr('Invite Sam', 'Sam einladen'),
          l.invited ? 'close' : 'person_add',
        ) +
        '</div>'
      : '') +
    (u !== 'Anna'
      ? '<p>' + tr('In this demo Anna can invite Sam.', 'In der Demo kann Anna Sam einladen.') + '</p>'
      : '') +
    '</div>'
  );
}
function editor(_u, v) {
  return (
    minorHead(v, tr('New list', 'Neue Liste'), 'picker') +
    '<form class="editor" data-form="create"><label>' +
    tr('List name', 'Listenname') +
    '<input autocomplete="off" name="new" maxlength="48" required value="' +
    esc(v.newName || '') +
    '"></label><p>' +
    tr(
      'Only you can see this list until you share it.',
      'Nur du siehst diese Liste, bis du sie teilst.',
    ) +
    '</p><button class="press">' +
    tr('Create list', 'Liste erstellen') +
    '</button></form>'
  );
}
const pages = {
  list: listPage,
  picker: chooser,
  detail: photoDetail,
  camera: photoForm,
  share: sharePage,
  create: editor,
};
function draw(focusUser = null) {
  tools();
  const target = $('#phones');
  for (const el of target.querySelectorAll('.scroll')) {
    const v = views[el.closest('article').dataset.user];
    if (v && v.list.id === +el.closest('section').dataset.list) v.scroll = el.scrollTop;
  }
  const active = document.activeElement;
  const who = active?.closest('article')?.dataset.user;
  const oldField = active?.name;
  const caret = active?.selectionStart;
  target.innerHTML = users
    .map((u) => {
      let v = views[u];
      if (!v.list.members.includes(u)) {
        views[u] = v = pane(
          lists.find((l) => l.members.includes(u)),
          'picker',
        );
      }
      if (v.page === 'detail' && !v.list.items.some((r) => r.id === v.id)) v.page = 'list';
      const c = themes[colors[u]];
      const vars = {
          ...c[dark ? 'dark' : 'light'],
          cover: c.cover,
          action: c.action,
          bag: c.action,
          kicks: c.kicks,
          short: motion.short + 'ms',
          press: motion.press + 'ms',
          release: motion.release + 'ms',
        };
      const style = Object.entries(vars)
        .map(([k, val]) => '--' + k + ':' + val)
        .join(';');
      return (
        '<article data-user="' +
        u +
        '"><div class="person"><strong>' +
        (comparison ? comparison.label(u) : u) +
        '</strong><span>' +
        colors[u] +
        '</span></div><section aria-label="' +
        (comparison ? comparison.label(u) : u) +
        '" data-list="' +
        v.list.id +
        '" class="device market ' +
        (dark ? 'night' : '') +
        '" lang="' +
        (de ? 'de' : 'en') +
        '" style="' +
        style +
        '">' +
        pages[v.page](u, v) +
        '</section></article>'
      );
    })
    .join('');
  for (const u of users) {
    const host = target.querySelector('[data-user="' + u + '"]');
    const sc = host.querySelector('.scroll');
    if (sc) sc.scrollTop = views[u].scroll;
    refreshPicks(u);
    updateSteps(host, changeTarget(views[u]));
    if (views[u].zoom) {
      const pan = host.querySelector('.pan');
      if (pan) {
        pan.scrollLeft = (pan.scrollWidth - pan.clientWidth) / 2;
        pan.scrollTop = (pan.scrollHeight - pan.clientHeight) * 0.69;
      }
    }
    if (who === u && oldField && !focusUser) {
      const field = host.querySelector('input[name="' + oldField + '"]');
      if (field) {
        field.focus({ preventScroll: true });
        if (caret !== null) field.setSelectionRange(caret, caret);
      }
    }
    if (focusUser === u) host.querySelector('button,input')?.focus({ preventScroll: true });
  }
}
function inform(l, message) {
  for (const u of users) {
    const v = views[u];
    if (v.list !== l) continue;
    v.feedback = message;
    v.undo = null;
  }
  $('#announce').textContent = message;
}
function add(u, v, r) {
  if (!r.photo || !r.by) r.by = u;
  if (!v.list.order.includes(r.id)) v.list.order.unshift(r.id);
  insertItem(v.list, r);
  v.draft = '';
  v.page = 'list';
  v.id = null;
  inform(v.list, tr('Added ', 'Hinzugefügt · ') + itemTitle(r));
  if (v.picking) {
    for (const person of users) {
      if (views[person].list === v.list && views[person].picking) views[person].feedback = '';
    }
    v.fresh.push(r.id);
    v.adjusting = r.id;
    v.panel = '';
    v.example = null;
  }
  for (const person of users) {
    const a = views[person];
    if (a.list === v.list) {
      a.fold[r.store] = false;
    }
  }
  tone('03');
  showAdded(v.list);
  for (const el of document.querySelectorAll('[data-row="' + r.id + '"]')) {
    const viewer = views[el.closest('article').dataset.user];
    if (!viewer.picking || viewer === v) reveal(el);
    if (!reduced() && !el.classList.contains('fresh')) {
      el.animate(
        [
          { background: 'var(--tint)', offset: 0 },
          { background: 'var(--tint)', offset: 0.75 },
          { background: 'transparent' },
        ],
        1300,
      );
    }
  }
}
// Keep the list order independent of the order in which people undo purchases.
function insertItem(list, item) {
  const pos = list.order.indexOf(item.id);
  const next = list.items.findIndex((r) => list.order.indexOf(r.id) > pos);
  list.items.splice(next < 0 ? list.items.length : next, 0, item);
}
function tickFeedback(u, v, item) {
  const undo = { item };
  v.feedback = tr('Ticked: ', 'Abgehakt: ') + itemTitle(item);
  v.undo = undo;
  $('#announce').textContent = v.feedback;
  // A second tick supersedes this notice. Never take away a focused action.
  function expire() {
    if (views[u] !== v || v.undo !== undo) return;
    const bar = hostFor(u)?.querySelector('.notice');
    if (bar?.matches(':focus-within')) {
      bar.addEventListener('focusout', () => queueMicrotask(expire), { once: true });
      return;
    }
    v.feedback = '';
    v.undo = null;
    bar?.remove();
    if (v.picking && v.page === 'list' && !v.editing) markRows(u);
  }
  setTimeout(expire, 4000);
}
function putBack(u, v, item) {
  if (!item || v.list.items.includes(item)) return;
  const list = v.list;
  list.recent = list.recent.filter((r) => r !== item);
  insertItem(list, item);
  for (const viewer of Object.values(views)) {
    if (viewer.undo?.item === item) {
      viewer.feedback = '';
      viewer.undo = null;
    }
  }
  v.fold[item.store] = false;
  $('#announce').textContent = itemTitle(item) + tr(' back on the list', ' wieder auf der Liste');
  tone('02');
  showAdded(list);
  const line = hostFor(u).querySelector('[data-row="' + item.id + '"]');
  reveal(line);
  if (!v.picking) line?.querySelector('.openRow').focus({ preventScroll: true });
  else hostFor(u).querySelector('[name=entry]').focus({ preventScroll: true });
}
function check(u, v, r) {
  if (!r || pending) return;
  const l = v.list;
  const exit = [...document.querySelectorAll('[data-row="' + r.id + '"]')].filter(
    (el) => !el.closest('[inert]'),
  );
  tone('01');
  if (v.page === 'detail') v.page = 'list';
  function commit() {
    if (pending !== commit) return;
    pending = null;
    l.items = l.items.filter((o) => o !== r);
    r.claims = [];
    l.recent = [r, ...l.recent.filter((x) => !name(r) || lower(name(x)) !== lower(name(r)))].slice(
      0,
      20,
    );
    for (const person of users) {
      const other = views[person];
      if (other.list === l && !other.undo) other.feedback = '';
      if (other.list === l && other.editing?.id === r.id) other.editing = null;
      if (other.list === l && other.id === r.id) {
        other.photoEdit = null;
        other.page = 'list';
        other.id = null;
        other.photo = '';
        other.zoom = false;
      }
    }
    const boxes = [...hostFor(u).querySelectorAll('.line .buy')];
    const pos = boxes.findIndex(
      (box) => box.matches(':focus-visible') && box.closest('.line').dataset.row === String(r.id),
    );
    tickFeedback(u, v, r);
    if (v.picking) showAdded(l);
    else draw();
    if (pos >= 0 && !v.picking) {
      const host = hostFor(u);
      const remaining = host.querySelectorAll('.line .buy');
      (remaining[pos] || remaining[pos - 1] || host.querySelector('[data-act=undo]'))?.focus({
        preventScroll: true,
      });
    }
  }
  pending = commit;
  if (reduced() || !exit.length) {
    commit();
    return;
  }
  for (const el of exit) {
    el.classList.add('struck');
    el.querySelector('.buy').setAttribute('aria-checked', 'true');
    const h = el.offsetHeight;
    el.animate(
      [
        { height: h + 'px', opacity: 1 },
        { height: 0, opacity: 0 },
      ],
      { delay: motion.short, duration: motion.medium, fill: 'forwards', easing: 'ease-out' },
    );
  }
  setTimeout(commit, motion.short + motion.medium);
}
function pick(u, v) {
  const chooser = $('#file');
  fileTarget = { u, v, list: v.list, id: v.id };
  chooser.value = '';
  chooser.click();
}
$('#file').onchange = async (e) => {
  const target = fileTarget;
  const file = e.target.files[0];
  if (!file || !target) return;
  const { u, v, list, id } = target;
  if (!/^image\/(png|jpeg|webp|avif)$/.test(file.type) || file.size > 12 * 1024 * 1024) {
    v.error = tr(
      'Choose a JPG, PNG, WebP or AVIF up to 12 MB.',
      'JPG, PNG, WebP oder AVIF bis 12 MB wählen.',
    );
    draw();
    return;
  }
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.src = url;
  try {
    await img.decode();
    if (
      target !== fileTarget ||
      v !== views[u] ||
      v.id !== id ||
      v.page !== 'camera' ||
      !list.members.includes(u)
    ) {
      URL.revokeObjectURL(url);
      return;
    }
    urls.add(url);
    v.photo = url;
    v.error = '';
  } catch {
    URL.revokeObjectURL(url);
    v.error = tr('This picture could not be opened.', 'Foto konnte nicht geöffnet werden.');
  }
  draw();
};
$('#phones').addEventListener('input', (e) => {
  const v = views[e.target.closest('article').dataset.user];
  if (editInput(e.target, v)) return;
  const key = { entry: 'draft', caption: 'caption', new: 'newName' }[e.target.name];
  if (key) v[key] = e.target.value;
  if (e.target.name === 'entry') openPicks(e.target.closest('article').dataset.user, true);
});
$('#phones').addEventListener('submit', (e) => {
  e.preventDefault();
  if (pending) pending();
  const u = e.target.closest('article').dataset.user;
  const v = views[u];
  if (e.target.dataset.form === 'edit') {
    saveEdit(u, v);
    return;
  }
  if (e.target.dataset.form === 'create') {
    const title = v.newName?.trim();
    if (!title) return;
    const l = make(title, title, [u], []);
    lists.push(l);
    views[u] = pane(l);
    draw();
    return;
  }
  if (v.active >= 0 || v.draft.trim()) choosePick(u, Math.max(0, v.active));
  else {
    closePicks(u);
    e.target.querySelector('input').blur();
  }
});
let drag = null;
$('#phones').addEventListener('pointerdown', (e) => {
  const pan = e.target.closest('.zoom .pan');
  if (!pan || e.pointerType !== 'mouse' || e.button !== 0) return;
  e.preventDefault();
  drag = { pan, x: e.clientX, y: e.clientY, left: pan.scrollLeft, top: pan.scrollTop, moved: false };
});
document.addEventListener('pointermove', (e) => {
  if (!drag || !e.buttons) return;
  const dx = e.clientX - drag.x;
  const dy = e.clientY - drag.y;
  if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
  if (drag.moved) {
    drag.pan.scrollLeft = drag.left - dx;
    drag.pan.scrollTop = drag.top - dy;
  }
});
document.addEventListener('pointerup', () => {
  setTimeout(() => {
    drag = null;
  }, 0);
});
document.addEventListener('pointercancel', () => {
  drag = null;
});
$('#phones').addEventListener('click', (e) => {
  if (drag?.moved) return;
  if (e.target.name === 'entry') {
    openPicks(e.target.closest('article').dataset.user);
    return;
  }
  const hit = e.target.closest('[data-act]');
  if (!hit) return;
  const u = hit.closest('article').dataset.user;
  const [action, value] = hit.dataset.act.split(':');
  if (pending) pending();
  const v = views[u];
  const l = v.list;
  const r = l.items.find((r) => r.id === (value ? +value : v.id));
  const choice = lists.find((l) => l.id === +value);
  if (!l.members.includes(u)) return;
  if (action === 'morePicks') {
    v.expanded = !v.expanded;
    refreshPicks(u, hostFor(u).querySelector('.options').scrollTop);
    if (!e.detail) hostFor(u).querySelector('.morePicks')?.focus({ preventScroll: true });
    return;
  }
  if (action === 'undo' || action === 'restore') {
    const item = action === 'undo' ? v.undo?.item : l.recent.find((x) => x.id === +value);
    putBack(u, v, item);
    return;
  }
  if (handleEditing(u, v, action, value, r)) return;
  if (action === 'pick') {
    choosePick(u, +value);
    return;
  }
  if (action === 'clear') {
    v.draft = '';
    const field = hostFor(u).querySelector('[name=entry]');
    field.value = '';
    field.focus();
    openPicks(u, true);
    return;
  }
  if (action === 'closePicks') {
    closePicks(u);
    document.activeElement?.blur();
    return;
  }
  closePicks(u);
  if (action === 'manage' && choice?.members.includes(u)) {
    if (choice !== v.list) views[u] = pane(choice, 'share');
    else v.page = 'share';
  } else if (['list', 'picker', 'create'].includes(action)) {
    v.page = action;
    v.id = null;
    v.zoom = false;
  } else if (action === 'fold') v.fold[value] = !v.fold[value];
  else if (action === 'detail' && r) {
    v.page = 'detail';
    v.id = r.id;
    v.zoom = false;
  } else if (action === 'zoom') v.zoom = !v.zoom;
  else if (action === 'check') {
    check(u, v, r);
    return;
  } else if (action === 'dismiss') {
    v.feedback = '';
    v.undo = null;
  } else if (action === 'camera') {
    v.page = 'camera';
    v.caption = v.draft;
    v.photo = '';
    v.error = '';
    v.zoom = false;
  } else if (action === 'file') {
    pick(u, v);
    return;
  } else if (action === 'sample') {
    v.photo = sample;
    v.error = '';
  } else if (action === 'backDetail' || action === 'cancelPhoto') {
    v.page = action === 'backDetail' ? 'detail' : 'list';
    if (v.photoEdit) {
      v.editing = v.photoEdit;
      v.photoEdit = null;
      v.page = 'list';
      v.id = null;
    }
    v.photo = '';
  } else if (action === 'savePhoto' && v.photo) {
    if (v.photoEdit) {
      v.editing = v.photoEdit;
      v.editing.picture = v.photo;
      v.editing.dirty.add('picture');
      v.photoEdit = null;
      v.page = 'list';
      v.id = null;
    } else if (r) {
      if (r.photo && r.by !== u) return;
      r.photo = v.photo;
      if (!r.photo || !r.by) r.by = u;
      v.page = 'detail';
      inform(l, tr('Photo saved', 'Foto gespeichert'));
    } else {
      const label = v.caption.trim();
      const item = row(label, label, 'bag', '', v.photo);
      item.by = u;
      v.photo = '';
      add(u, v, item);
      return;
    }
    v.photo = '';
  } else if (action === 'removePhoto' && r?.by === u) {
    r.photo = '';
    if (!name(r)) {
      r.name = 'Item';
      r.de = 'Artikel';
    }
    v.page = 'list';
    v.id = null;
    inform(l, tr('Photo removed', 'Foto entfernt'));
  } else if (action === 'select' && choice?.members.includes(u)) {
    if (choice === v.list) v.page = 'list';
    else views[u] = pane(choice);
  } else if (action === 'invite' && u === 'Anna' && l.members[0] === u && !l.members.includes(guest)) {
    l.invited = true;
    users = ['Anna', guest];
    views[guest] = pane(lists[4], 'picker');
  } else if (action === 'cancelInvite' && l.members[0] === u) l.invited = false;
  else if (action === 'decline' && u === guest && choice?.invited) choice.invited = false;
  else if (action === 'join' && u === guest && choice?.invited) {
    choice.invited = false;
    choice.members.push(guest);
    views[u] = pane(choice);
  } else if (action === 'revoke' && l.members[0] === u) {
    l.members = l.members.filter((person) => person !== guest);
    if (views[guest]?.list === l) views[guest] = pane(lists[4], 'picker');
  }
  draw(e.detail === 0 ? u : null);
  if (matchMedia('(max-width:645px)').matches && ['invite', 'join', 'decline'].includes(action)) {
    const target = action === 'invite' ? guest : 'Anna';
    const card = $('article[data-user="' + target + '"]');
    card.scrollIntoView({ block: 'start', behavior: reduced() ? 'instant' : 'smooth' });
    if (e.detail === 0) {
      card.querySelector('.invite .press,.member .link,button')?.focus({ preventScroll: true });
    }
  }
  if (action === 'create') $('article[data-user="' + u + '"] input')?.focus({ preventScroll: true });
});
for (const b of document.querySelectorAll('[data-tab]')) {
  b.onclick = () => {
    if (pending) pending();
    scenario(b.dataset.tab);
  };
}
$('#restart').innerHTML = icon('replay');
$('#restart').onclick = () => {
  pending = null;
  reset();
};
$('#theme').onchange = (e) => {
  colors.Anna = e.target.value;
  draw();
};
$('#lang').onclick = () => {
  de = !de;
  for (const u of users) {
    const v = views[u];
    const item = v.list.items.find((r) => r.id === v.example);
    if (item) v.draft = itemTitle(item);
    const ed = v.editing;
    if (ed && ed.name === ed.initialName) {
      ed.initialName = ed.name = itemTitle(v.list.items.find((r) => r.id === ed.id));
    }
  }
  draw();
};
$('#night').onclick = () => {
  dark = !dark;
  draw();
};
$('#audio').onclick = () => {
  sound = !sound;
  tools();
};
