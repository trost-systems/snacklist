// The demo catalogue is static. A list can contribute only its own recent purchases.
const catalogue = [
  ['Olive oil', 'Olivenöl', 'oil'],
  ['Oat milk', 'Hafermilch', 'milk'],
  ['Eggs', 'Eier', 'eggs'],
  ['Oat flakes', 'Haferflocken', 'bag'],
  ['Milk', 'Milch', 'milk'],
  ['Salt', 'Salz', 'salt'],
  ['Shampoo', 'Shampoo', 'bag', 1],
  ['Toothpaste', 'Zahnpasta', 'paste', 1],
  ['Tomatoes', 'Tomaten', 'tomato'],
  ['Bread', 'Brot', 'bread'],
  ['Bananas', 'Bananen', 'banana'],
  ['Yogurt', 'Joghurt', 'yogurt'],
].map(([name, de, key, store = 0]) => ({ name, de, key, store }));
const lower = (text) => text.trim().toLocaleLowerCase(de ? 'de' : 'en');
// A few examples, deliberately local. The app owns the full bilingual parser.
function parseDraft(text) {
  const match = text.trim().match(/^(\d+(?:[.,]\d+)?)\s*(kg|g|ml|l|x|×)?\s+(.+)$/i);
  if (!match) return { title: text.trim(), qty: '' };
  return {
    title: match[3],
    qty: match[1] + (match[2] && !/[x×]/i.test(match[2]) ? ' ' + match[2] : ''),
  };
}
function amount(qty) {
  if (!qty || qty === '1') return '';
  return '<strong>' + esc(qty) + (/^\d+$/.test(qty) ? '×' : '') + '</strong> ';
}
function matchRow(v) {
  return matchingRows(v)[0];
}
function matchingRows(v) {
  if (!v.picking || !v.draft.trim()) return [];
  const q = lower(parseDraft(v.draft).title);
  const found = v.list.items.filter((r) => q === lower(itemTitle(r)));
  return comparison?.showAllMatches ? found : found.slice(-1);
}
const adjusted = (v) => v.list.items.find((r) => r.id === v.adjusting);
// Like Suggestion.key in Flutter, the quantity can change without turning
// the same product into another choice. Brand and details distinguish it.
function choiceKey(item) {
  return JSON.stringify([name(item), item.brand, item.details].map((s) => lower(s || '')));
}
function suggestions(v) {
  if (adjusted(v)) return [];
  const { title, qty } = parseDraft(v.draft);
  const q = lower(title);
  const onList = new Set(v.list.items.map((r) => lower(itemTitle(r))));
  const picks = [];
  const exact = [...v.list.items, ...v.list.recent, ...catalogue].find((r) => lower(name(r)) === q);
  if (title) {
    const checked = v.list.recent.find((r) => lower(name(r)) === q);
    if (checked && !onList.has(q)) {
      picks.push({ ...checked, restore: true, source: tr('Put back on list', 'Wieder auf die Liste') });
    }
    picks.push({
      name: title,
      key: exact?.key || 'bag',
      store: exact?.store || 0,
      qty,
      typed: true,
      source: onList.has(q) || picks.length
        ? tr('Add separately', 'Separat hinzufügen')
        : tr('As typed', 'Wie getippt'),
    });
  }
  const seen = new Set([...v.list.items, ...picks].map(choiceKey));
  const usuals = v.list === lists[0] || v.list.history ? catalogue.slice(0, 3) : [];
  const history = v.list.history || [];
  const words = comparison?.words?.(q) ?? catalogue;
  for (const item of [...v.list.recent, ...history, ...(q ? words : usuals)]) {
    if (!name(item)) continue;
    const key = choiceKey(item);
    if (seen.has(key) || !lower(name(item)).includes(q) || (q && q.length < 2)) continue;
    seen.add(key);
    const previous = v.list.recent.includes(item);
    let source = q ? tr('From the catalog', 'Aus dem Katalog') : tr('Due again', 'Wieder fällig');
    if (history.includes(item)) source = tr('Bought before', 'Schon mal gekauft');
    if (previous) source = tr('Recently used', 'Zuletzt verwendet');
    picks.push({ ...item, source, qty: qty || item.qty });
    if (picks.length === 8) break;
  }
  return picks;
}
function pickLabel(u, v, o, index) {
  const alternative = comparison?.option(u, v, o);
  if (alternative) return alternative;
  const picture = o.typed && index === 0 && matchRow(v) ? icon('add') : itemArt(o);
  const info = [o.source, o.brand, o.details].filter(Boolean).join(' · ');
  return (
    picture +
    '<span><span class="pickTitle">' + amount(o.qty) + esc(name(o)) + '</span>' +
    '<small>' + esc(info) + '</small></span>'
  );
}
function quickMarkup(u, v, keepHeader) {
  const item = adjusted(v);
  const handle = btn('closePicks', '<span></span>', 'grip', tr('Close', 'Schließen'));
  if (item) return handle + quickControls(item, v);
  const id = 'picks-' + u;
  const options = suggestions(v);
  // Existing items have independent check and edit actions. They share the
  // scroll area but only the suggestions belong in the combobox listbox.
  const existing = comparison?.existing?.(v) ?? undefined;
  const header = keepHeader ? '' : comparison?.handle?.(v, options, handle, id) ?? handle;
  const listbox = '<div' + (existing === undefined ? ' class="options"' : '') + ' role="listbox" id="' +
    id +
    '" aria-label="' +
    tr('Suggestions', 'Vorschläge') +
    '">' +
    options
      .map((o, i) =>
        btn(
          'pick:' + i,
          pickLabel(u, v, o, i),
          'suggestion' + (o.typed ? ' typed' : ''),
          '',
          'role="option" id="' + id + '-' + i + '" aria-selected="' + (v.active === i) +
            '" tabindex="-1"',
        )
      )
      .join('') +
    '</div>' +
    (!options.length
      ? '<p>' + tr('Type to see suggestions', 'Tippe, um Vorschläge zu sehen') + '</p>'
      : '');
  return header + (existing === undefined ? listbox : '<div class="options">' + existing + listbox + '</div>');
}
globalThis.composer = function composer(_u, v) {
  const prompt = tr('What do you need?', 'Was brauchst du?');
  return (
    '<div class="composer"><div class="picks" hidden></div><form data-form="entry"><div class="entry">' +
    '<input autocomplete="off" name="entry" role="combobox" aria-expanded="false" aria-autocomplete="list" enterkeyhint="next" value="' +
    esc(v.draft) +
    '" placeholder="' +
    prompt +
    '" maxlength="120" aria-label="' +
    prompt +
    '">' +
    btn('camera', icon('photo_camera'), 'square camera', tr('Add a photo', 'Foto hinzufügen')) +
    btn('clear', icon('close'), 'square clear', tr('Clear text', 'Text löschen')) +
    '</div></form></div>'
  );
};
const hostFor = (u) => document.querySelector('article[data-user="' + u + '"]');
function replaceRows(u) {
  const host = hostFor(u);
  const v = views[u];
  const sc = host.querySelector('.rows');
  if (!sc || v.page !== 'list' || v.editing) return;
  const y = sc.scrollTop;
  host.querySelector('.notice')?.remove();
  sc.outerHTML = rowGroup(v);
  host.querySelector('.rows').scrollTop = y;
}
function reveal(el) {
  if (!el) return;
  const sc = el.closest('.scroll');
  const bounds = sc.getBoundingClientRect();
  const row = el.getBoundingClientRect();
  if (row.bottom > bounds.bottom - 10) sc.scrollTop += row.bottom - bounds.bottom + 10;
  else if (row.top < bounds.top + 4) sc.scrollTop += row.top - bounds.top - 4;
  if (sc.scrollTop < 48 && el.offsetTop + el.offsetHeight < sc.clientHeight - 10) sc.scrollTop = 0;
}
function markRows(u) {
  const v = views[u];
  const host = hostFor(u);
  const matches = matchingRows(v);
  const match = matches[0];
  const group = host.querySelector('.picks .onList');
  if (!group && matches.some((r) => v.fold[r.store])) {
    for (const r of matches) v.fold[r.store] = false;
    replaceRows(u);
  }
  const hint = tr(
    'Already on the list. Tap the name to edit or the box to check off.',
    'Schon auf der Liste. Zum Bearbeiten den Namen antippen, zum Abhaken das Kästchen.',
  );
  if (match && v.match !== match.id) $('#announce').textContent = itemTitle(match) + ' · ' + hint;
  v.match = match?.id;
  for (const line of host.querySelectorAll('.rows .line,.picks .line')) {
    const id = +line.dataset.row;
    const current = group ? group.contains(line) : matches.some((r) => id === r.id);
    const fresh = v.fresh.includes(id);
    line.classList.toggle('adjusting', v.adjusting === id);
    line.classList.toggle('matched', current);
    line.classList.toggle('fresh', fresh);
    line.querySelector('.newTag').hidden = !fresh || current;
    const desc = line.querySelector('.matchHint');
    desc.hidden = !current;
    if (comparison && current) comparison.showMatch(desc);
    else desc.textContent = current ? hint : '';
    const button = line.querySelector('.openRow');
    button.setAttribute('aria-description', current ? hint : fresh ? tr('New', 'Neu') : '');
  }
  for (const button of host.querySelectorAll('header button, .rows button')) {
    if (v.picking && !button.closest('.matched')) button.tabIndex = -1;
    else button.removeAttribute('tabindex');
  }
  const watch = group ? null : v.match || v.adjusting;
  if (watch) reveal(host.querySelector('[data-row="' + watch + '"]'));
  const board = host.querySelector('.rows');
  board.style.clipPath = '';
  // At rest let the drawer meet a divider instead of a sliver of the next row.
  // Scrolling restores every pixel of the viewport.
  if (v.picking) {
    const edge = board.getBoundingClientRect().bottom;
    for (const child of board.children) {
      const bounds = child.getBoundingClientRect();
      if (bounds.top >= edge) break;
      if (
        bounds.bottom > edge &&
        edge - bounds.top < bounds.height * 0.64 &&
        !child.matches('.matched,.adjusting')
      ) {
        board.style.clipPath = 'inset(0 0 ' + (edge - bounds.top) + 'px 0)';
        const pinned = board.scrollTop;
        board.onscroll = () => {
          if (board.scrollTop !== pinned) board.style.clipPath = '';
        };
        break;
      }
    }
  }
}
function refreshPicks(u, keepOffset) {
  const host = hostFor(u);
  const v = views[u];
  const input = host?.querySelector('[name=entry]');
  if (!input) return;
  const box = host.querySelector('.picks');
  const previous = comparison?.measure?.(box);
  box.hidden = !v.picking;
  host.querySelector('.camera').hidden = !!v.draft;
  host.querySelector('.clear').hidden = !v.draft;
  input.setAttribute('aria-expanded', String(v.picking && !adjusted(v)));
  input.removeAttribute('aria-activedescendant');
  input.removeAttribute('aria-controls');
  if (!v.picking) {
    box.replaceChildren();
    markRows(u);
    comparison?.resize?.(box, v, previous);
    return;
  }
  const header = box.querySelector('.pickerTop');
  if (header && !adjusted(v)) {
    // Keep the close button mounted while the query changes.
    while (header.nextSibling) header.nextSibling.remove();
    box.insertAdjacentHTML('beforeend', quickMarkup(u, v, true));
  } else box.innerHTML = quickMarkup(u, v, false);
  box.classList.toggle('navigated', !!v.navigated);
  markRows(u);
  updateSteps(host, adjusted(v));
  comparison?.resize?.(box, v, previous);
  const options = box.querySelector('.options');
  if (!options) return;
  input.setAttribute('aria-controls', box.querySelector('[role=listbox]').id);
  const selected = options.querySelector('[aria-selected=true]');
  if (selected) {
    input.setAttribute('aria-activedescendant', selected.id);
    if (v.navigated) {
      options.scrollTop = Math.max(0, selected.offsetTop + selected.offsetHeight - options.clientHeight);
    }
  }
  if (keepOffset !== undefined) options.scrollTop = keepOffset;
  comparison?.track?.(options);
}
function closePicks(u) {
  const v = views[u];
  if (!v?.picking) return;
  v.picking = false;
  v.expanded = false;
  v.active = -1;
  v.fresh = [];
  v.adjusting = null;
  v.panel = '';
  v.example = null;
  v.draft = '';
  const field = hostFor(u)?.querySelector('[name=entry]');
  if (field) field.value = '';
  refreshPicks(u);
}
function openPicks(u, changed = false) {
  const v = views[u];
  if (v.picking && !changed) return;
  v.active = v.draft.trim() ? 0 : -1;
  v.navigated = false;
  if (changed) {
    v.expanded = false;
    v.adjusting = null;
    v.panel = '';
    v.example = null;
  }
  v.picking = true;
  refreshPicks(u);
}
globalThis.choosePick = function choosePick(u, index) {
  const v = views[u];
  const choice = suggestions(v)[index];
  if (!choice) return;
  v.expanded = false;
  v.active = -1;
  v.picking = true;
  const field = hostFor(u).querySelector('input[name=entry]');
  if (!comparison?.previewing?.()) field.focus({ preventScroll: true });
  if (choice.restore) {
    const saved = v.list.recent.find((r) => r.id === choice.id);
    if (!saved) return;
    v.list.recent = v.list.recent.filter((r) => r !== saved);
    add(u, v, saved);
  } else {
    const item = row(choice.name, choice.de || choice.name, choice.key, choice.qty, '', choice.store);
    item.brand = choice.brand || '';
    item.details = choice.details || '';
    if (choice.sampleDetails) item.sampleDetails = choice.sampleDetails;
    add(u, v, item);
  }
};
const pair = $('#phones');
pair.addEventListener('focusin', (e) => {
  if (e.target.name === 'entry') openPicks(e.target.closest('article').dataset.user);
});
document.addEventListener('pointerdown', (e) => {
  if (e.target.closest('.suggestion,.clear,.grip,.quickControl,.storeChoice,.morePicks')) {
    e.preventDefault();
  }
  const host = e.target.closest('article');
  const u = host?.dataset.user;
  if (u && views[u].picking && e.target.closest('.rows,header,.onList')) e.preventDefault();
});
pair.addEventListener(
  'click',
  (e) => {
    const host = e.target.closest('article');
    const u = host?.dataset.user;
    if (!u) return;
    if (e.target.closest('[data-form=entry]') && !e.target.closest('button,input')) {
      host.querySelector('[name=entry]').focus();
      return;
    }
    if (!views[u].picking || e.target.closest('.composer,.notice')) return;
    if (e.target.closest('.matched button')) return;
    e.stopImmediatePropagation();
    closePicks(u);
    host.querySelector('[name=entry]')?.blur();
  },
  true,
);
pair.addEventListener('keydown', (e) => {
  if (e.isComposing) return;
  const u = e.target.closest('article')?.dataset.user;
  const v = views[u];
  if (!v) return;
  if (editKey(e, u, v)) return;
  if (e.key === 'Escape' && v.picking) {
    e.preventDefault();
    closePicks(u);
    e.target.blur();
    return;
  }
  if (e.target.name !== 'entry' || adjusted(v)) return;
  if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
    e.preventDefault();
    openPicks(u);
    const count = suggestions(v).length;
    v.navigated = true;
    if (count) {
      v.active = v.active === -1
        ? e.key === 'ArrowDown' ? 0 : count - 1
        : (v.active + (e.key === 'ArrowDown' ? 1 : -1) + count) % count;
    }
    refreshPicks(u);
  }
});
