const stores = () => [
  tr('Supermarket', 'Supermarkt'),
  tr('Drugstore', 'Drogerie'),
  tr('No store', 'Ohne Laden'),
];
function compareUser(user) {
  document
    .querySelectorAll('button[data-view]')
    .forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.view === user)));
  $('#phones').dataset.view = user;
}
for (const button of document.querySelectorAll('button[data-view]')) {
  button.onclick = () => compareUser(button.dataset.view);
}
const changeTarget = (v) => v.editing || adjusted(v);
function step(value, delta) {
  const m = (value.trim() || '1').match(/^(\d{1,6}(?:[.,]\d{1,3})?)(\s*\p{L}.*)?$/u);
  if (!m) return null;
  const unit = m[2] || '';
  const n = Number(m[1].replace(',', '.'));
  const step = n >= 100 && /^(g|gr|gramm|ml)$/i.test(unit.trim()) ? 100 : 1;
  const next = Number((n + delta * step).toFixed(6));
  if (next < step || !Number.isFinite(next)) return null;
  const text =
    next.toFixed(m[1].split(/[.,]/)[1]?.length || 0).replace('.', m[1].includes(',') ? ',' : '.') + unit;
  return text.length <= 40 ? text : null;
}
function stepper(item) {
  return (
    '<div class="stepper">' +
    btn('less', '−', 'quickControl', tr('One less', 'Eins weniger')) +
    '<input autocomplete="off" name="qty" aria-label="' +
    tr('Quantity', 'Menge') +
    '" placeholder="1" maxlength="40" value="' +
    esc(item.qty) +
    '">' +
    btn('more', '+', 'quickControl', tr('One more', 'Eins mehr')) +
    '</div>'
  );
}
function updateSteps(host, item) {
  const control = host.querySelector('.stepper');
  if (!control || !item) return;
  for (
    const [what, delta] of [
      ['less', -1],
      ['more', 1],
    ]
  ) {
    const button = control.querySelector('[data-act=' + what + ']');
    button.disabled = step(item.qty, delta) === null;
    button.hidden = !!item.qty.trim() && !/^\d/.test(item.qty.trim());
  }
}
function storeButton(r, v) {
  const label = stores()[r.store];
  return btn(
    'stores',
    '<span>' + label + '</span>' + icon('expand_more'),
    'storeSelect quickControl',
    tr('Store · ', 'Laden · ') + label,
    'aria-expanded="' + (v.panel === 'store') + '"',
  );
}
function storeOptions(r, v) {
  if (v.panel !== 'store') return '';
  return (
    '<div class="storeOptions">' +
    stores()
      .map((s, i) =>
        btn('setStore:' + i, s, 'storeChoice', '', 'aria-pressed="' + (r.store === i) + '"')
      )
      .join('') +
    '</div>'
  );
}
globalThis.quickControls = function quickControls(r, v) {
  const hint = tr('Details', 'Eigenschaften');
  return (
    '<div class="adjust">' +
    stepper(r) +
    storeButton(r, v) +
    btn(
      'details',
      icon('edit'),
      'quickControl inlineDetails',
      hint + ' · ' + itemTitle(r),
      'aria-expanded="' + (v.panel === 'details') + '"',
    ) +
    '</div>' +
    storeOptions(r, v) +
    (v.panel === 'details'
      ? '<input class="inlineInput" name="details" aria-label="' +
        hint +
        '" autocomplete="off" maxlength="120" placeholder="' +
        tr('e.g. unsweetened', 'z. B. ungesüßt') +
        '" value="' +
        esc(r.details) +
        '">'
      : '')
  );
};
function prepareEdit(v, r) {
  const title = itemTitle(r);
  v.editing = {
    id: r.id,
    name: title,
    initialName: title,
    qty: r.qty,
    brand: r.brand,
    details: r.details,
    store: r.store,
    picture: r.photo,
    claims: [...r.claims],
    dirty: new Set(),
    initial: { ...r },
  };
  v.panel = '';
}
globalThis.editForm = function editForm(u, v) {
  const ed = v.editing;
  const field = (key, label, len, hint = '') =>
    '<label>' +
    label +
    '<input autocomplete="off" maxlength="' +
    len +
    '" name="' +
    key +
    '" value="' +
    esc(ed[key]) +
    '" placeholder="' +
    hint +
    '"></label>';
  const photo = ed.picture ? tr('View photo', 'Foto ansehen') : tr('Add photo', 'Foto hinzufügen');
  return (
    '<form data-form="edit" aria-label="' +
    tr('Edit item', 'Artikel bearbeiten') +
    '" class="itemEdit">' +
    '<div class="editBody">' +
    field('name', tr('Name', 'Bezeichnung'), 120) +
    field('brand', tr('Brand', 'Marke'), 60, tr('No brand', 'Ohne Marke')) +
    stepper(ed) +
    field('details', tr('Details', 'Eigenschaften'), 120, tr('e.g. ripe, organic', 'z. B. reif, Bio')) +
    '<div class="editExtras">' +
    storeButton(ed, v) +
    btn('editPhoto', icon('photo_camera') + '<span>' + photo + '</span>', 'link') +
    '</div>' +
    storeOptions(ed, v) +
    (v.list.members.length > 1
      ? '<label class="claim"><input name="claim" type="checkbox" ' +
        (ed.claims.includes(u) ? 'checked' : '') +
        '>' +
        tr('I’ll bring it', 'Ich bringe das') +
        '</label>'
      : '') +
    '</div><div class="editActions">' +
    btn('cancelEdit', tr('Cancel', 'Abbrechen'), 'link') +
    '<button class="press" type="submit" ' +
    (ed.name.trim() ? '' : 'disabled') +
    '>' +
    tr('Done', 'Fertig') +
    '</button></div></form>'
  );
};
function startEdit(u, r) {
  const v = views[u];
  if (!r) return;
  closePicks(u);
  prepareEdit(v, r);
  draw();
  hostFor(u).querySelector('[name=name]').focus({ preventScroll: true });
}
function finishEdit(u, v) {
  const id = v.editing.id;
  v.editing = null;
  v.panel = '';
  draw();
  const el = hostFor(u).querySelector('[data-row="' + id + '"]');
  reveal(el);
  el?.querySelector('.openRow').focus({ preventScroll: true });
}
globalThis.saveEdit = function saveEdit(u, v) {
  const ed = v.editing;
  const r = v.list.items.find((a) => a.id === ed.id);
  if (!r || !ed.name.trim()) return;
  const changed = [];
  if (ed.name.trim() !== ed.initialName) {
    r.name = r.de = ed.name.trim();
    r.key = catalogue.find((x) => lower(name(x)) === lower(r.name))?.key || 'bag';
    changed.push(tr('Name', 'Bezeichnung') + ' · ' + r.name);
  }
  for (
    const [key, label] of [
      ['qty', tr('Quantity', 'Menge')],
      ['brand', tr('Brand', 'Marke')],
      ['details', tr('Details', 'Eigenschaften')],
      ['store', tr('Store', 'Laden')],
    ]
  ) {
    if (!ed.dirty.has(key)) continue;
    const value = key === 'store' ? ed[key] : ed[key].trim();
    if (value === ed.initial[key] || value === r[key]) continue;
    r[key] = value;
    changed.push(
      label + ' · ' + (key === 'store' ? stores()[value] : value || tr('removed', 'entfernt')),
    );
  }
  if (ed.dirty.has('claim') && ed.claims.includes(u) !== ed.initial.claims.includes(u)) {
    r.claims = [...r.claims.filter((c) => c !== u), ...ed.claims.filter((c) => c === u)];
  }
  if (ed.dirty.has('picture') && !r.photo) {
    r.photo = ed.picture;
    r.by = u;
  }
  if (changed.length) $('#announce').textContent = changed.join(', ');
  v.fold[r.store] = false;
  finishEdit(u, v);
};
function reflect(u) {
  const v = views[u];
  for (const who of users) {
    const view = views[who];
    if (view.list !== v.list || view.page !== 'list' || view.editing) continue;
    replaceRows(who);
    markRows(who);
  }
}
globalThis.editInput = function editInput(el, v) {
  const item = changeTarget(v);
  if (!item || !['name', 'brand', 'details', 'qty', 'claim'].includes(el.name)) return false;
  const u = el.closest('article').dataset.user;
  if (el.name === 'claim') {
    item.claims = el.checked ? [...item.claims, u] : item.claims.filter((c) => c !== u);
  } else item[el.name] = el.value;
  item.dirty?.add(el.name);
  if (el.name === 'qty') updateSteps(hostFor(u), item);
  if (v.editing) hostFor(u).querySelector('.itemEdit .press').disabled = !item.name.trim();
  else reflect(u);
  return true;
};
globalThis.editKey = function editKey(e, u, v) {
  const el = e.target.closest('.line');
  const action = e.key === 'F2' || (e.key === 'F10' && e.shiftKey);
  if (action && el) {
    e.preventDefault();
    startEdit(
      u,
      v.list.items.find((r) => r.id === +el.dataset.row),
    );
    return true;
  }
  if (e.key === 'Escape' && v.editing) {
    e.preventDefault();
    finishEdit(u, v);
    return true;
  }
  if (e.key === 'Enter' && v.picking && ['qty', 'details'].includes(e.target.name)) {
    e.preventDefault();
    v.panel = '';
    refreshPicks(u);
    hostFor(u).querySelector('[name=entry]').focus();
    return true;
  }
  return false;
};
globalThis.handleEditing = function handleEditing(u, v, action, value, r) {
  const host = hostFor(u);
  if (action === 'edit') {
    startEdit(u, r);
    return true;
  }
  if (action === 'cancelEdit') {
    finishEdit(u, v);
    return true;
  }
  if (action === 'editPhoto') {
    const ed = v.editing;
    v.id = ed.id;
    v.photoEdit = ed;
    v.editing = null;
    v.photo = '';
    v.error = '';
    v.page = ed.picture ? 'detail' : 'camera';
    draw();
    return true;
  }
  if (v.photoEdit && v.page === 'detail' && action === 'list') {
    v.editing = v.photoEdit;
    v.photoEdit = null;
    v.page = 'list';
    v.id = null;
    v.zoom = false;
    draw();
    return true;
  }
  if (action === 'check' && v.picking && r && matchingRows(v).includes(r)) {
    v.draft = '';
    v.example = null;
    v.active = -1;
    v.match = null;
    const field = host.querySelector('[name=entry]');
    field.value = '';
    field.focus({ preventScroll: true });
    check(u, v, r);
    return true;
  }
  const item = changeTarget(v);
  if (!item) return false;
  if (action === 'more' || action === 'less') {
    const val = step(item.qty, action === 'more' ? 1 : -1);
    if (val !== null) {
      item.qty = val;
      item.dirty?.add('qty');
      host.querySelector('[name=qty]').value = val;
      updateSteps(host, item);
      if (!v.editing) reflect(u);
    }
    return true;
  }
  if (!['stores', 'setStore', 'details'].includes(action)) return false;
  if (action === 'setStore') {
    item.store = +value;
    item.dirty?.add('store');
    v.panel = '';
    if (!v.editing) {
      v.fold[item.store] = false;
      reflect(u);
    }
  } else {
    const next = action === 'stores' ? 'store' : 'details';
    v.panel = v.panel === next ? '' : next;
  }
  if (v.editing) {
    draw();
    const card = hostFor(u);
    card.querySelector(v.panel === 'store' ? '.storeChoice[aria-pressed=true]' : '.storeSelect').focus();
  } else {
    refreshPicks(u);
    host
      .querySelector(
        v.panel === 'details'
          ? '[name=details]'
          : v.panel === 'store'
          ? '.storeChoice[aria-pressed=true]'
          : '[name=entry]',
      )
      .focus({ preventScroll: true });
    markRows(u);
  }
  return true;
};
// A drag on a row must never turn into an edit or a purchase on release.
// The only custom swipe is on the add sheet's handle.
let pointer = null;
let suppressClick = false;
pair.addEventListener('pointerdown', (e) => {
  suppressClick = false;
  pointer = null;
  const u = e.target.closest('article')?.dataset.user;
  if (!u || e.button !== 0 || !e.target.closest('.line,.grip,.putBack')) return;
  pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, grip: e.target.closest('.grip') ? u : null };
});
document.addEventListener('pointermove', (e) => {
  if (pointer?.id === e.pointerId && Math.hypot(e.clientX - pointer.x, e.clientY - pointer.y) > 12) {
    suppressClick = true;
  }
});
document.addEventListener('pointerup', (e) => {
  if (pointer?.id !== e.pointerId) return;
  if (pointer.grip && e.clientY - pointer.y >= 48) {
    suppressClick = true;
    closePicks(pointer.grip);
    hostFor(pointer.grip).querySelector('[name=entry]')?.blur();
  }
  pointer = null;
});
document.addEventListener('pointercancel', (e) => {
  if (pointer?.id === e.pointerId) {
    pointer = null;
    suppressClick = true;
  }
});
pair.addEventListener(
  'click',
  (e) => {
    if (suppressClick && e.detail) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },
  true,
);
// Only a real mouse context click edits. Phones can dispatch contextmenu on touch.
pair.addEventListener('contextmenu', (e) => {
  const line = e.target.closest('.line');
  if (!line || e.target.closest('.reference')) return;
  e.preventDefault();
  if (
    e.pointerType === 'touch' ||
    e.pointerType === 'pen' ||
    e.sourceCapabilities?.firesTouchEvents ||
    e.button !== 2
  ) {
    suppressClick = true;
    return;
  }
  const u = line.closest('article').dataset.user;
  const v = views[u];
  if (v.picking && !line.classList.contains('matched')) return;
  startEdit(
    u,
    v.list.items.find((r) => r.id === +line.dataset.row),
  );
});
