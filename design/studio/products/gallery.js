// An entirely local reviewer. Notes deliberately stay in this document
// until the reviewer saves a copy. No account, storage or analytics.
(() => {
  const { items, groups, icons } = study;
  const byId = new Map(items.map((item) => [item.id, item]));
  const get = (id) => document.getElementById(id);
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
  };
  const button = (id, icon, title, words = '') => {
    const target = get(id);
    target.innerHTML = icon ? icons[icon] : '';
    target.setAttribute('aria-label', title);
    target.title = title;
    if (words) target.append(el('span', '', words));
  };
  const pressed = (id, state) => get(id).setAttribute('aria-pressed', String(state));
  const names = new Map();
  const flags = new Map();
  const detail = get('detail');
  const query = get('find');
  const pageSize = 24;
  let de = false;
  let dark = false;
  let blind = false;
  let actual = false;
  let flagged = false;
  let page = 0;
  let selected;
  let matches = [];
  let deck = [];
  const t = (en, german) => de ? german : en;
  const fmt = (n) => n.toLocaleString(t('en-US', 'de-DE'));
  const name = (p) => t(...p.label);
  const unknown = (n) => t('Drawing ', 'Zeichnung ') + String(n).padStart(2, '0');
  const { fold, withoutAmount } = productNames();
  const loose = (text) =>
    text.normalize('NFD')
      .replace(/\p{M}/gu, '');
  for (const p of items) {
    names.set(p.id, p.keys.map(loose));
  }
  function search() {
    const key = withoutAmount(fold(query.value));
    const q = loose(key);
    const group = get('group').value;
    const pool = items.filter((p) => (!group || p.section === group) && (!flagged || flags.has(p.id)));
    if (!q) return pool;
    const exact = [];
    const accents = [];
    const heads = [];
    const rest = [];
    for (const p of pool) {
      const list = names.get(p.id);
      if (p.keys.includes(key)) exact.push(p);
      else if (list.includes(q)) accents.push(p);
      else if (list.some((key) => key.startsWith(q))) heads.push(p);
      else if (list.some((key) => key.includes(q))) rest.push(p);
    }
    return [...exact, ...accents, ...heads, ...rest];
  }
  // Keep the readable compound for speech, copy, search and download.
  // Show the natural divide first when a caption has to wrap on a phone.
  const breaks = [
    'Schlauch-trommel',
    'Dinkel-sauer-teig-brot',
    'Schnitt-lauch-frisch-käse',
    'Hähnchen-unter-keulen',
    'Schweine-medaillons',
    'Puten-brust',
    'Pfann-kuchen-mischung',
    'Dinkel-voll-korn-mehl',
    'Knusper-müsli',
    'Aprikosen-marmelade',
    'Zart-bitter-schokolade',
    'Alpen-milch-schokolade',
    'Schokoladen-konfekt',
    'Süß-kartoffel-pommes',
    'Desinfektions-mittel',
    'Spül-maschinen-reiniger',
    'Katzen-trocken-futter',
    'Plätzchen-ausstecher',
    'Desinfektions-tücher',
    'Ceran-kochfeld-reiniger',
    'Wasch-maschinen-reiniger',
    'Frucht-fliegen-falle',
    'Nagellack-entferner',
    'Erwachsenen-windeln',
    'Menstruations-tasse',
    'Schwanger-schafts-test',
    'Kontakt-linsen-lösung',
    'Scheiben-wisch-wasser',
    'Display-schutz-folie',
    'Verlängerungs-kabel',
    'Schrauben-schlüssel',
  ];
  const cuts = new Map(breaks.map((word) => [word.replaceAll('-', ''), word.replaceAll('-', '\u00ad')]));
  function caption(node, title) {
    if (!de) return;
    const broken = title.split(/([ -])/).map((word) => cuts.get(word) ?? word).join('');
    if (broken !== title) {
      node.setAttribute('aria-label', title);
      node.lastElementChild.textContent = broken;
    }
  }
  const go = () => {
    page = 0;
    draw();
  };
  const reset = () => {
    query.value = '';
    get('group').value = '';
    flagged = false;
    go();
  };
  const choices = () => {
    const hide = t('Hide names', 'Ohne Namen');
    button('blind', blind ? 'eye' : 'visibility_off', hide, hide);
    button(
      'actual',
      'list',
      t('Show list rows at 32 pixels', 'Listenzeilen mit 32 Pixeln anzeigen'),
      '32 px',
    );
    button(
      'flags',
      flags.size ? 'star' : 'star_border',
      t('Review flagged drawings', 'Markierungen ansehen') + ' (' + flags.size + ')',
    );
    get('flags').dataset.long = String(flags.size > 9);
    get('flags').append(el('em', '', t('Flagged', 'Markiert')), el('span', '', String(flags.size)));
    for (const [id, state] of [['blind', blind], ['actual', actual], ['flags', flagged]]) {
      pressed(id, state);
    }
  };
  function renderFeedback() {
    get('notes').hidden = !(flagged && flags.size);
    if (get('notes').hidden) return;
    get('save').textContent = t('Save notes', 'Notizen sichern');
    get('noteCount').textContent = t('Hard to recognise', 'Schwer zu erkennen');
    get('help').textContent = t(
      'Save these notes before closing this page. You can also select and copy the list.',
      'Sichere deine Notizen vor dem Schließen. Du kannst diese Liste auch markieren und kopieren.',
    );
    get('hand').textContent = [...flags].map(([id, memo]) =>
      name(byId.get(id)) + ' [' + id + ']' + (memo ? ' → ' + memo : '')
    ).join('\n');
  }
  function draw() {
    get('department').textContent = get('group').selectedOptions[0].textContent;
    choices();
    renderFeedback();
    get('clear').hidden = !query.value;
    matches = search();
    const total = matches.length;
    const count = Math.ceil(total / pageSize);
    page = Math.max(0, Math.min(page, count - 1));
    const offset = pageSize * page;
    const shown = matches.slice(offset, offset + pageSize);
    const rack = get('rack');
    const range = total
      ? fmt(offset + 1) + '–' + fmt(offset + shown.length) + t(' of ', ' von ') + fmt(total)
      : '';
    get('matches').textContent = total
      ? (total > 1 ? range : t('1 match', '1 Treffer')) + '  ·  ' +
        (blind
          ? t('Guess, then tap', 'Raten, dann antippen')
          : t('Tap to inspect', 'Antippen für Details'))
      : '';
    rack.dataset.size = actual ? 'row' : 'gallery';
    rack.dataset.guess = blind ? 'yes' : 'no';
    const nodes = shown.map((p, i) => {
      const tile = el('button');
      const image = el('img', 'shelf-item');
      image.alt = '';
      image.src = p.src;
      const title = blind ? unknown(offset + i + 1) : name(p);
      tile.dataset.id = p.id;
      tile.append(image, el('span', 'title', title));
      caption(tile, title);
      if (flags.has(p.id)) {
        const marker = el('span', 'star');
        marker.innerHTML = icons.star;
        tile.append(marker);
        tile.setAttribute('aria-label', title + t(', flagged', ', markiert'));
      }
      tile.onclick = () => {
        selected = p;
        deck = [...matches];
        inspect();
        detail.showModal();
        detail.scrollTop = 0;
      };
      return tile;
    });
    rack.replaceChildren(...nodes);
    get('pages').hidden = count <= 1;
    get('left').disabled = page === 0;
    get('right').disabled = page + 1 >= count;
    get('counter').textContent = fmt(page + 1) + ' / ' + fmt(count);
    get('empty').hidden = total > 0;
    const noFlags = flagged && flags.size === 0;
    get('empty').querySelector('strong').textContent = noFlags
      ? t('Nothing flagged yet', 'Noch nichts markiert')
      : t('No matching drawings', 'Keine passenden Bilder');
    get('empty').querySelector('p').textContent = noFlags
      ? t(
        'Open a product and mark it if the drawing suggests something else.',
        'Öffne ein Produkt und markiere es, wenn die Zeichnung dich an etwas anderes erinnert.',
      )
      : t(
        'Try a shorter name or search all departments.',
        'Versuch einen kürzeren Namen oder suche in allen Bereichen.',
      );
    get('reset').textContent = t('All products', 'Alle Produkte');
  }
  function goPage(delta) {
    page += delta;
    draw();
    get('tools').scrollIntoView({ block: 'start' });
    get('rack').querySelector('button')?.focus({ preventScroll: true });
  }
  function changeTheme() {
    const theme = get('theme').value.toLowerCase();
    document.body.dataset.theme = theme;
    document.body.dataset.mode = dark ? 'dark' : 'light';
    get('character').src = study.mascots[theme];
    button(
      'mode',
      dark ? 'light_mode' : 'dark_mode',
      dark ? t('Light mode', 'Heller Modus') : t('Dark mode', 'Dunkler Modus'),
    );
  }
  function language() {
    document.documentElement.lang = t('en', 'de');
    document.title = t('Snacklist · Product illustrations', 'Snacklist · Produktbilder');
    document.querySelector('h1').textContent = t('What’s on the list?', 'Was steht auf der Liste?');
    get('kicker').textContent = study.sample
      ? t('Try a selection of the product drawings.', 'Eine Auswahl der Produktbilder zum Ausprobieren.')
      : t(
        'Explore ' + fmt(items.length) + ' illustrations in English and German.',
        'Entdecke ' + fmt(items.length) + ' Zeichnungen auf Deutsch und Englisch.',
      );
    query.placeholder = t('Find an item', 'Produkt suchen');
    query.setAttribute('aria-label', query.placeholder);
    get('lang').textContent = t('DE', 'EN');
    get('lang').setAttribute('aria-label', t('Deutsch', 'English'));
    get('theme').setAttribute('aria-label', t('List theme', 'Listendesign'));
    const aisle = get('group');
    const selected = aisle.value;
    aisle.setAttribute('aria-label', t('Department', 'Bereich'));
    aisle.replaceChildren(
      new Option(t('All departments', 'Alle Bereiche'), ''),
      ...Object.entries(groups)
        .map(([id, text]) => new Option(t(...text), id)),
    );
    aisle.value = selected;
    button('clear', 'close', t('Clear search', 'Suche löschen'));
    button('left', 'arrow_back', t('Previous page', 'Vorherige Seite'), t('Back', 'Zurück'));
    button('right', 'arrow_forward', t('Next page', 'Nächste Seite'), t('Next', 'Weiter'));
    get('pages').setAttribute('aria-label', t('Pages', 'Seiten'));
    button('dismiss', 'close', t('Close', 'Schließen'));
    button('previous', 'arrow_back', t('Previous drawing', 'Vorheriges Bild'));
    button('next', 'arrow_forward', t('Next drawing', 'Nächstes Bild'));
    get('reason').querySelector('span').textContent = t(
      'What did you see instead?',
      'Woran dachtest du zuerst?',
    );
    get('memo').placeholder = get('reason').querySelector('span').textContent;
    get('svg').textContent = t('Save SVG', 'SVG sichern');
    get('png').textContent = t('Save PNG', 'PNG sichern');
    get('reveal').textContent = t('Show the item', 'Produkt aufdecken');
    changeTheme();
    draw();
  }

  function flagButton() {
    const marked = flags.has(selected.id);
    button(
      'unclear',
      marked ? 'star' : 'star_border',
      t('Hard to recognise', 'Schwer zu erkennen'),
      marked
        ? t('Flagged for review', 'Zur Prüfung markiert')
        : t('Hard to recognise', 'Schwer zu erkennen'),
    );
    pressed('unclear', marked);
    get('memo').value = flags.get(selected.id) ?? '';
    get('reason').hidden = !marked;
  }
  function inspect(show = !blind) {
    const p = selected;
    const index = deck.indexOf(p);
    detail.dataset.revealed = String(show);
    detail.dataset.actual = String(actual);
    get('heading').textContent = show ? t(...groups[p.section]) : unknown(index + 1);
    get('status').textContent = '';
    get('answer').inert = !show;
    get('quiz').hidden = show;
    get('guess').textContent = actual
      ? t('Recognise it at 32 px?', 'Erkannt bei 32 px?')
      : t('What did you see?', 'Was hast du erkannt?');
    get('drawing').src = p.src;
    get('large').disabled = show;
    get('large').setAttribute('aria-label', show ? name(p) : get('reveal').textContent);

    get('small').src = p.src;
    get('name').textContent = name(p);
    get('svg').href = p.src;
    get('svg').download = p.id + '.svg';
    const compare = get('compare');
    compare.replaceChildren();
    const related = p.related.map((id) => byId.get(id)).filter(Boolean);
    const peers = items.filter((i) =>
      i.section === p.section && i.set === p.set && p.set !== 'essentials'
    );
    const others = related.length ? related : peers.filter((i) => i.id !== p.id);
    if (others.length) {
      const start = related.length > 0 ? 0 : Math.max(0, peers.indexOf(p) - 1);
      const short = [...others.slice(start), ...others.slice(0, start)].slice(0, 3);
      for (const item of short) {
        const control = el('button');
        const image = el('img');
        image.src = item.src;
        image.alt = '';
        control.append(image, el('span', '', name(item)));
        caption(control, name(item));
        control.onclick = () => {
          if (!deck.includes(item)) deck = [...new Set([p, ...short])];
          selected = item;
          inspect(true);
          get('dismiss').focus({ preventScroll: true });
        };
        compare.append(control);
      }
    }
    get('previous').disabled = deck.length < 2;
    get('next').disabled = deck.length < 2;
    if (!compare.childElementCount) {
      const pair = el('span', 'translation', de ? p.label[0] : p.label[1]);
      pair.lang = t('de', 'en');
      compare.append(pair);
    }
    flagButton();
    detail.scrollTop = 0;
  }
  function move(delta) {
    selected = deck[(deck.indexOf(selected) + deck.length + delta) % deck.length];
    inspect();
  }
  function download(blob, file) {
    const url = URL.createObjectURL(blob);
    const anchor = el('a');
    anchor.download = file;
    anchor.href = url;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }

  get('theme').replaceChildren(...study.flavours.map((theme) => new Option(theme, theme)));
  get('theme').onchange = changeTheme;
  get('mode').onclick = () => {
    dark = !dark;
    changeTheme();
  };
  get('lang').onclick = () => {
    de = !de;
    language();
  };
  get('brand').src = study.mark;
  get('glass').innerHTML = icons.find;
  query.oninput = go;
  get('group').onchange = go;
  get('clear').onclick = () => {
    query.value = '';
    go();
    query.focus();
  };
  get('reset').onclick = () => {
    reset();
    query.focus();
  };
  get('left').onclick = () => goPage(-1);
  get('right').onclick = () => goPage(1);
  get('blind').onclick = () => {
    blind = !blind;
    if (blind) flagged = false;
    draw();
  };
  get('actual').onclick = () => {
    actual = !actual;
    draw();
  };
  get('flags').onclick = () => {
    flagged = !flagged;
    if (flagged) {
      blind = false;
      query.value = '';
      get('group').value = '';
    }
    go();
  };
  get('reveal').onclick = get('large').onclick = () => {
    inspect(true);
    get('name').focus();
  };
  get('previous').onclick = () => move(-1);
  get('next').onclick = () => move(1);
  get('dismiss').onclick = () => detail.close();
  detail.addEventListener('keydown', (e) => {
    if (e.target === get('memo') || e.metaKey || e.altKey || e.ctrlKey) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      move(e.key === 'ArrowRight' ? 1 : -1);
    }
  });
  detail.addEventListener('close', () => {
    const preferred = document.activeElement?.dataset?.id;
    draw();
    (get('rack').querySelector('[data-id="' + preferred + '"]') ?? get('flags')).focus({
      preventScroll: true,
    });
  });
  get('unclear').onclick = () => {
    if (flags.has(selected.id)) flags.delete(selected.id);
    else flags.set(selected.id, '');
    flagButton();
    choices();
    if (flags.has(selected.id)) get('reason').scrollIntoView({ block: 'nearest' });
  };
  get('memo').oninput = (e) => flags.set(selected.id, e.target.value);
  get('save').onclick = () =>
    download(
      new Blob([get('hand').textContent + '\n'], { type: 'text/plain;charset=utf-8' }),
      'snacklist-feedback.txt',
    );
  get('png').onclick = async () => {
    const p = selected;
    try {
      const bytes = atob(await productPng(atob(p.src.split(',')[1])));
      const png = new Blob([Uint8Array.from(bytes, (c) => c.charCodeAt(0))], { type: 'image/png' });
      download(png, p.id + '.png');
    } catch {
      get('status').textContent = t(
        'Use the SVG on this browser.',
        'Bitte nutze in diesem Browser die SVG-Datei.',
      );
    }
  };
  language();
})();
