const $ = (q) => document.querySelector(q);
let id = 'A';
let view = 'Website';
let story = 'oil';
let de = false;
let dark = false;
let large = false;
let audioOn = false;
let paid = false;
const listNames = ['Website', 'App', 'Campaign', 'Controls'];
const picks = {};
const { directions, art, photo, marks, cues, motion } = pack;
const tr = (a, b) => (de ? b : a);
const ico = (p) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
  p +
  '"/></svg>';
const tick = ico('M4 13l5 5L20 6');
const arrow = ico('M4 12h16m-7-7 7 7-7 7');
const btn = (label, action, active) =>
  '<button data-do="' +
  action +
  '"' +
  (active === undefined ? '' : ' aria-pressed="' + active + '"') +
  '>' +
  label +
  '</button>';
const storyName = () =>
  story === 'oil' ? tr('Olive oil', 'Olivenöl') : tr('Strawberry yogurt', 'Erdbeerjoghurt');
const question = () =>
  story === 'oil' ? tr('Last drop?', 'Fast leer?') : tr('Last scoop?', 'Letzter Löffel?');
const intro = () =>
  story === 'oil'
    ? tr(
        'Add olive oil while the pan’s still hot. It’s on your shared list for the next shop.',
        'Schreib Olivenöl beim Kochen auf eure Liste. Beim nächsten Einkauf steht es schon drauf.',
      )
    : tr(
        'Put their favorite yogurt on the shared list while you’re still holding the spoon.',
        'Setz den Lieblingsjoghurt auf eure Liste, solange du den Löffel noch in der Hand hast.',
      );
const logo = () =>
  '<div class="identity"><span style="display:contents" aria-hidden="true">' +
  marks[id] +
  '</span>Snacklist</div>';
const tagline = () => tr('List it now.', 'Auf die Liste.');
const h = () =>
  '<div class="headline">' +
  question() +
  '<b>' +
  tagline() +
  (id === 'A'
    ? '<svg class="scribble" viewBox="0 0 270 24" preserveAspectRatio="none" aria-hidden="true"><path d="M4 15Q85 -1 260 9Q143 8 68 20" fill="none" stroke="#fff193" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    : '') +
  '</b></div>';
const names = Object.fromEntries(Object.entries(directions).map(([id, d]) => [id, d.name]));
const words = {
  Website: {
    A: 'Would you remember the illustrated bottle tomorrow? Watch whether it steals attention from the promise.',
    B: 'Does the empty bottle remind you of your own kitchen? Check that you can tell what Snacklist does.',
    C: 'Does the sound wave make saying an item feel easy, or make it look like you need a voice assistant?',
  },
  App: {
    A: 'Is the raised Add button easy to find with one hand? Check whether the heavy outlines slow you down.',
    B: 'Can you find the next item at a glance? Notice if the quiet styling hides the main action.',
    C: 'Try the voice demo, then type another item. Is it obvious that both work?',
  },
  Campaign: {
    A: 'Would this stop you scrolling? Look for the same visual signature on the yogurt version.',
    B: 'Does this sell a grocery list or a bottle of oil? Read the product line before deciding.',
    C: 'Can you understand the idea with sound off? Check whether the item is clear in the graphic.',
  },
  Controls: {
    A: 'Does depth help you recognize what you can press? Try the disabled state.',
    B: 'Do the rounded actions still read as buttons at large text sizes?',
    C: 'Does the sharper geometry make fast decisions easier, or feel too technical?',
  },
};
function style() {
  const d = directions[id];
  const c = d.campaign;
  return Object.entries({
    ...d[dark ? 'dark' : 'light'],
    type: d.type,
    weight: d.weight,
    r: d.radius + 'px',
    d: d.depth + 'px',
    ground: c.ground,
    adink: c.ink,
    punch: c.accent,
    cta: c.cta,
    oncta: c.onCta,
    ...Object.fromEntries(Object.entries(motion).map(([k, v]) => [k, v + 'ms'])),
  })
    .map(([k, v]) => '--' + k + ':' + v)
    .join(';');
}
function signal() {
  let bars = '';
  for (let i = 0; i < 42; i++) {
    const x = i * 8 + 9;
    const peak = (p, w) => Math.exp(-((i - p) ** 2) / w);
    const a =
      5 +
      (69 * peak(9, 24) + 37 * peak(22, 9) + 55 * peak(29, 12)) *
        (0.48 + 0.52 * Math.abs(Math.sin(i * 0.68)));
    const y = 95 + 20 * Math.sin(i / 6);
    bars +=
      '<path class="wavebar" style="--j:' +
      i +
      '" stroke="' +
      (i < 25 ? '#a699ff' : '#dfff56') +
      '" d="M' +
      x +
      ' ' +
      (y - a) +
      'v' +
      2 * a +
      '"/>';
  }
  return (
    '<svg class="soundline" aria-hidden="true" viewBox="0 0 360 200"><g stroke-width="5.6" stroke-linecap="round">' +
    bars +
    '</g></svg>'
  );
}
function picture() {
  if (id === 'A') return art[story];
  if (id === 'B')
    return (
      '<img alt="' +
      (story === 'oil'
        ? tr('Last drop falling from the bottle', 'Der letzte Tropfen Öl')
        : tr('An empty yogurt cup', 'Ein leerer Joghurtbecher')) +
      '" src="' +
      photo[story] +
      '">'
    );
  return (
    signal() +
    '<p class="quote">' +
    tr('“', '„') +
    storyName() +
    tr('”', '“') +
    '<small>' +
    tr('Add by voice', 'Per Sprache') +
    '</small></p>'
  );
}
function website() {
  if (id === 'C')
    return (
      '<div class="frame web signalshow">' +
      logo() +
      '<div class="signal-center">' +
      h() +
      '<div class="speak-art playwave">' +
      signal() +
      '<div class="voice-label" aria-live="polite">' +
      tr('“', '„') +
      storyName() +
      tr('”', '“') +
      '</div></div><p>' +
      intro() +
      '</p><div class="ctarow"><button data-do="simulate" class="try">' +
      ico('M9 5a3 3 0 016 0v6a3 3 0 01-6 0zM5 10v1a7 7 0 0014 0v-1M12 18v4') +
      '<span>' +
      tr('Simulate voice', 'Sprache simulieren') +
      '</span></button><button class="open-list" data-do="try">' +
      tr('Try the list', 'Liste testen') +
      ' →</button></div></div></div>'
    );

  return (
    '<div class="frame web playwave">' +
    logo() +
    '<div class="intro">' +
    h() +
    '<p>' +
    intro() +
    '</p><button class="try" data-do="try">' +
    tr('Try the list', 'Liste testen') +
    arrow +
    '</button></div><div class="heroart">' +
    picture() +
    '</div></div>'
  );
}
function modes() {
  return (
    '<div class="modes"><span>' +
    (view === 'App' ? 'Sample item · edit or replace' : 'Prototype states') +
    '</span>' +
    btn('Dark', 'dark', dark) +
    btn('Large type', 'scale', large) +
    (view === 'App' ? btn('Sound', 'audio', audioOn) : '') +
    '</div>'
  );
}
const copy = {
  oil: [
    [
      'You remember olive oil twice. Once while cooking. Once when you get home from the store without it.\n\nTry one small rule. Put it on the list before you put the bottle down.',
      'Wann fällt dir ein, dass das Öl leer ist? Beim Kochen. Und wenn du nach dem Einkauf wieder ohne Öl zu Hause stehst.\n\nProbier mal diese Regel. Erst auf die Liste schreiben, dann die Flasche abstellen.',
    ],
    [
      'The next time you notice you’re low on olive oil, add it to Snacklist. It’ll be on your shared list when either of you shops.',
      'Fast kein Olivenöl mehr da? Schreib es direkt auf eure gemeinsame Einkaufsliste. Beim nächsten Einkauf steht es schon drauf.',
    ],
  ],
  yogurt: [
    [
      'The fridge is full. The one yogurt your partner actually likes is gone.\n\nA tiny kitchen rule worth trying. Whoever takes the last one puts it on the shared list.',
      'Der Kühlschrank ist voll. Trotzdem ist der Lieblingsjoghurt wieder alle.\n\nKleine Idee für den Alltag. Wer den letzten Becher nimmt, setzt ihn gleich auf die Liste.',
    ],
    [
      'One empty cup. One shared list. Add the strawberry yogurt now so it’s there for the next shop.',
      'Letzter Becher leer? Setz den Erdbeerjoghurt auf eure gemeinsame Liste. So denkt ihr beim nächsten Einkauf daran.',
    ],
  ],
};
function campaign() {
  return (
    '<div class="campaign"><div class="paper"><div class="frame poster">' +
    logo() +
    h() +
    '<div class="posterart">' +
    picture() +
    '</div><div class="posterfoot">' +
    tr('The shared shopping list', 'Die gemeinsame Einkaufsliste') +
    '</div></div></div><div class="copy"><div class="foot">' +
    btn('LinkedIn / X', 'organic', !paid) +
    btn('Paid ad', 'paid', paid) +
    '</div><p>' +
    copy[story][Number(paid)][Number(de)] +
    '</p><strong>' +
    (paid ? tr('Try Snacklist →', 'Snacklist testen →') : tr('Draft post', 'Beitragsentwurf')) +
    '</strong></div></div>'
  );
}
let shelf = [];
let draft = '';
let last = '';
let voiceTimer;
let voicePlaying = false;
let history = [];
let seq = 0;
function resetList() {
  shelf = [
    { key: ++seq, name: tr('Tomatoes', 'Tomaten'), qty: '4' },
    { key: ++seq, name: tr('Sea salt', 'Meersalz'), qty: '1' },
    { key: ++seq, name: tr('Sourdough', 'Sauerteigbrot'), qty: '1' },
  ];
  last = '';
  history = [];
  draft = storyName();
}
function sound(key) {
  if (!audioOn) return;
  const clip = new Audio(cues[key]);
  clip.volume = Math.pow(10, (key === '01' ? -9 : -10) / 20);
  clip.play().catch(() => {
    audioOn = false;
    const b = $('[data-do=audio]');
    if (b) {
      b.textContent = 'Audio unavailable';
      b.setAttribute('aria-pressed', false);
    }
  });
}
function updateList(added) {
  const node = $('#rows');
  if (!node) return;
  const current = document.activeElement?.dataset.do;
  node.replaceChildren();
  for (const entry of shelf) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.do = 'row' + entry.key;
    b.className = 'line' + (entry.key === added ? ' new' : '');
    b.setAttribute('aria-pressed', !!entry.done);
    b.innerHTML = '<span class="tickbox">' + tick + '</span><span class="itemname"></span><small></small>';
    b.children[1].textContent = entry.name;
    b.children[2].textContent = entry.qty;
    node.append(b);
    b.children[1].classList.toggle(
      'multi',
      b.children[1].clientHeight > parseFloat(getComputedStyle(b.children[1]).lineHeight) * 1.5,
    );
    if (current === b.dataset.do) b.focus({ preventScroll: true });
  }
  if (added && node.firstElementChild)
    node.style.setProperty('--shift', -node.firstElementChild.offsetHeight + 'px');
  updateStatus();
}
function updateStatus() {
  $('#amount').textContent = shelf.filter((x) => !x.done).length + ' ' + tr('left', 'offen');
  $('#message').textContent =
    last || tr('Tap an item to check it off.', 'Tippe zum Abhaken auf einen Artikel.');
  $('#undo').hidden = history.length === 0;
  $('#add').disabled = !draft.trim() || voicePlaying;
}
function add(word) {
  const name = word.trim();
  if (!name) return;
  if (shelf.some((x) => x.name.toLowerCase() === name.toLowerCase() && !x.done)) {
    last = tr('Already on the list.', 'Steht schon auf der Liste.');
    updateList();
    return;
  }
  history.push(shelf.map((o) => ({ ...o })));
  shelf.unshift({ name, key: ++seq, qty: '1' });
  draft = '';
  $('#field').value = '';
  last = tr('Added ', 'Hinzugefügt · ') + name;
  sound('03');
  updateList(seq);
}
function list() {
  return (
    '<div class="appview"><aside>' +
    logo() +
    '<div class="aside-art">' +
    (id === 'C' ? signal() : picture()) +
    '</div><p>' +
    tr(
      'Replace the example or tap Add. Check off the item, then undo it.',
      'Beispiel ersetzen oder hinzufügen. Dann abhaken und rückgängig machen.',
    ) +
    '</p></aside><div class="app-ui"><div class="head"><span class="compact-mark" aria-hidden="true">' +
    marks[id] +
    '</span><strong>' +
    tr('Our list', 'Unsere Liste') +
    '</strong><div class="people" aria-label="Anna & Ben"><i>A</i><i>B</i></div></div><form class="command"><input id="field" placeholder="' +
    tr('What do you need?', 'Was brauchst du?') +
    '" aria-label="' +
    tr('Item', 'Artikel') +
    '" autocomplete="off" maxlength="64"><button class="primary" id="add">' +
    tr('Add', 'Dazu') +
    '</button></form><button class="voice" data-do="voice">' +
    ico('M9 5a3 3 0 016 0v6a3 3 0 01-6 0zM5 10v1a7 7 0 0014 0v-1M12 18v4') +
    '<span>' +
    tr('Voice demo', 'Sprachdemo') +
    ' · ' +
    storyName() +
    '</span></button><div class="sectionLabel">' +
    tr('Supermarket', 'Supermarkt') +
    '<span id="amount"></span></div><div id="rows"></div><div class="status"><span id="message" aria-live="polite"></span><button id="undo" data-do="undo">' +
    tr('Undo', 'Rückgängig') +
    '</button></div></div></div>'
  );
}
function attachList() {
  const f = $('#field');
  f.value = draft;
  f.onfocus = () => {
    if (draft === storyName()) f.select();
  };
  f.oninput = () => {
    draft = f.value;
    $('#add').disabled = !draft.trim();
  };
  $('.command').onsubmit = (e) => {
    e.preventDefault();
    if (!voicePlaying) add(f.value);
    f.focus();
  };
  updateList();
}
function voice() {
  if (voicePlaying) return;
  if (draft.trim() && draft !== storyName()) {
    last = tr('Finish typing or clear the field first.', 'Bitte erst den Eintrag abschließen.');
    updateList();
    return;
  }
  voicePlaying = true;
  const v = $('.voice');
  v.style.minHeight = v.offsetHeight + 'px';
  v.disabled = true;
  v.querySelector('span').textContent = tr('Adding “', 'Neu „') + storyName() + tr('”', '“');
  $('#field').readOnly = true;
  $('#field').value = storyName();
  $('#add').disabled = true;
  $('.appview').classList.add('playwave');
  voiceTimer = setTimeout(() => {
    voicePlaying = false;
    $('#field').readOnly = false;
    $('#field').value = draft;
    v.disabled = false;
    v.style.minHeight = '';
    v.querySelector('span').textContent = tr('Voice demo', 'Sprachdemo') + ' · ' + storyName();
    $('.appview').classList.remove('playwave');
    add(storyName());
  }, 850);
}

function compareCurrent() {
  return (
    '<details class="baseline"><summary>Compare with today’s Flutter controls</summary><p>Existing screenshots. Compare geometry here. Text scales differ.</p><div class="pairs">' +
    pack.samples
      .map(
        (src, i) =>
          '<figure><figcaption>' +
          (i ? 'Soft · 0.85× text' : 'Hex · default text') +
          '</figcaption><img src="' +
          src +
          '" alt="Existing ' +
          (i ? 'soft' : 'hex') +
          ' controls in resting, hover, focus, pressed and disabled states"></figure>',
      )
      .join('') +
    '</div></details>'
  );
}
function marksRow() {
  return (
    '<div class="lab-group"><span>Mark test · 24 px and 48 px</span><div class="markrow">' +
    ['original', 'A', 'B', 'C']
      .map(
        (k) =>
          '<div class="candidate" style="--symbol:' +
          (k === 'original' ? 'transparent' : directions[k][dark ? 'dark' : 'light'].ink) +
          '"><div>' +
          marks[k] +
          marks[k] +
          '</div>' +
          (k === 'original' ? 'Current' : names[k]) +
          '</div>',
      )
      .join('') +
    '</div></div>'
  );
}
function controls() {
  const colors = directions[id][dark ? 'dark' : 'light'];
  return (
    '<div class="lab"><h2>' +
    tr('Add to our list', 'Auf unsere Liste') +
    '</h2><div class="lab-group"><span>Actions · try the primary button</span><button class="primary" data-do="save">' +
    tr('Add item', 'Hinzufügen') +
    '</button><button class="secondary" data-do="cancel">' +
    tr('Cancel', 'Abbrechen') +
    '</button><button disabled class="primary">' +
    tr('Add item', 'Hinzufügen') +
    '</button></div><div class="lab-group"><span>Selection · keyboard and touch</span><button class="toggle" role="switch" aria-checked="' +
    audioOn +
    '" data-do="switch"><i></i>' +
    tr('Sound effects', 'Töne') +
    '</button></div><div class="lab-group"><span>Draft roles · ' +
    (dark ? 'dark' : 'light') +
    '</span>' +
    ['paper', 'ink', 'action', 'accent', 'tint']
      .map(
        (k) =>
          '<div class="tile"><b style="background:' +
          colors[k] +
          '"></b>' +
          k +
          '<code>' +
          colors[k] +
          '</code></div>',
      )
      .join('') +
    '</div>' +
    marksRow() +
    '</div>'
  );
}
function choose() {
  const selected = picks[view] === id;
  $('#guide').innerHTML =
    '<p><b>' +
    id +
    ' · ' +
    names[id] +
    '.</b> ' +
    words[view][id] +
    '</p><button id="pick" data-do="pick" aria-pressed="' +
    selected +
    '">' +
    (selected ? 'Selected' : 'Pick') +
    ' ' +
    id +
    ' for ' +
    view.toLowerCase() +
    '</button>';
  $('#chosen').textContent = summary();
  $('#count').textContent = Object.keys(picks).length + ' of 4';
}
function summary() {
  return listNames.map((n) => n + ' — ' + (picks[n] ? picks[n] + ' ' + names[picks[n]] : 'open')).join(' · ');
}
function redraw() {
  clearTimeout(voiceTimer);
  voicePlaying = false;
  $('#directions').innerHTML = Object.entries(directions)
    .map(([k, d]) =>
      btn(
        '<span class="letter">' +
          k +
          '</span>' +
          d.name +
          '<span class="swatches">' +
          [
            d.campaign.ground,
            d.campaign.ink,
            d.campaign.cta,
            k === 'B' ? d.campaign.accent : k === 'C' ? '#9987fc' : '#293b94',
          ]
            .map((c) => '<i style="background:' + c + '"></i>')
            .join('') +
          '</span>',
        k,
        k === id,
      ),
    )
    .join('');
  $('#surfaces').innerHTML = listNames.map((n) => btn(n, n, n === view)).join('');
  $('#options').innerHTML =
    (view === 'Controls'
      ? ''
      : '<select aria-label="Kitchen moment" id="story"><option value="oil">Olive oil</option><option value="yogurt">Yogurt</option></select>') +
    '<select aria-label="Language" id="lang"><option>EN</option><option>DE</option></select>';
  if ($('#story')) $('#story').value = story;
  $('#lang').value = de ? 'DE' : 'EN';
  const app = view === 'App' || view === 'Controls';
  $('#stage').innerHTML =
    (app ? modes() : '') +
    '<div class="skin ' +
    id +
    (large && app ? ' big' : '') +
    '" lang="' +
    (de ? 'de' : 'en') +
    '" style="' +
    style() +
    '">' +
    { Website: website, App: list, Campaign: campaign, Controls: controls }[view]() +
    '</div>' +
    (view === 'Controls' ? compareCurrent() : '');
  if (view === 'App') attachList();
  choose();
}
$('#options').onchange = (e) => {
  const sel = e.target.id;
  if (sel === 'lang') de = e.target.value === 'DE';
  else story = e.target.value;
  resetList();
  redraw();
  $('#' + sel).focus({ preventScroll: true });
};
document.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-do]');
  if (!b) return;
  const a = b.dataset.do;
  if (a === 'simulate') {
    const viz = $('.speak-art');
    b.disabled = true;
    const tag = $('.voice-label');
    viz.classList.remove('playwave', 'finished');
    void viz.offsetWidth;
    viz.classList.add('playwave');
    tag.textContent = tr('“', '„') + storyName() + tr('”', '“');
    b.querySelector('span').textContent = tr('Demo playing', 'Demo läuft');
    const label = storyName();
    voiceTimer = setTimeout(() => {
      if (!viz.isConnected) return;
      viz.classList.add('finished');
      tag.innerHTML = tick + ' ' + tr('Added · ', 'Hinzugefügt · ') + label;
      if (!shelf.some((x) => x.name === label && !x.done)) {
        history.push(shelf.map((o) => ({ ...o })));
        shelf.unshift({ key: ++seq, name: label, qty: '1' });
        if (draft === label) draft = '';
        sound('03');
        last = tr('Added · ', 'Hinzugefügt · ') + label;
      }
      b.querySelector('span').textContent = tr('Replay', 'Wiederholen');
      b.disabled = false;
      $('.open-list').textContent = tr('View list →', 'Liste ansehen →');
    }, 1050);
    return;
  }
  if (Object.hasOwn(names, a)) id = a;
  else if (listNames.includes(a)) view = a;
  else if (a === 'try') {
    view = 'App';
  } else if (a === 'dark') dark = !dark;
  else if (a === 'scale') large = !large;
  else if (a === 'audio') audioOn = !audioOn;
  else if (a === 'voice') {
    voice();
    return;
  } else if (a === 'paid' || a === 'organic') paid = a === 'paid';
  else if (a === 'pick') {
    if (picks[view] === id) delete picks[view];
    else picks[view] = id;
    choose();
    if (e.detail === 0) $('#pick').focus();
    return;
  } else if (a.startsWith('row')) {
    const entry = shelf.find((o) => o.key === Number(a.slice(3)));
    history.push(shelf.map((o) => ({ ...o })));
    entry.done = !entry.done;
    sound(entry.done ? '01' : '02');
    last =
      tr(entry.done ? 'Checked off ' : 'Restored ', entry.done ? 'Abgehakt · ' : 'Zurück · ') + entry.name;
    b.setAttribute('aria-pressed', entry.done);
    updateStatus();
    return;
  } else if (a === 'undo') {
    if (history.length) {
      const prior = history.pop();
      if (prior.some((r, i) => !r.done && r.key === shelf[i]?.key && shelf[i].done)) sound('02');
      shelf = prior;
      last = tr('Undone.', 'Rückgängig gemacht.');
      updateList();
    }
    return;
  } else if (a === 'switch') {
    audioOn = !audioOn;
    b.setAttribute('aria-checked', audioOn);
    return;
  } else if (a === 'cancel') {
    view = 'App';
  } else if (a === 'save') {
    b.disabled = true;
    b.textContent = tr('Adding…', 'Wird ergänzt…');
    setTimeout(() => {
      sound('03');
      b.textContent = tr('Added', 'Erledigt');
      setTimeout(() => {
        b.textContent = tr('Add item', 'Hinzufügen');
        b.disabled = false;
      }, 900);
    }, 520);
    return;
  }
  redraw();
  if (e.detail === 0)
    (a === 'try' || a === 'cancel' ? $('#field') : $('[data-do="' + a + '"]'))?.focus({
      preventScroll: true,
    });
});
$('#copy').onclick = async () => {
  const v = summary() + '\n' + $('#notes').value;
  try {
    await navigator.clipboard.writeText(v);
    $('#copy').textContent = 'Copied';
    setTimeout(() => ($('#copy').textContent = 'Copy feedback'), 1500);
  } catch {
    $('#fallback').hidden = false;
    $('#fallback').value = v;
    $('#fallback').select();
  }
};
$('#reset').onclick = () => {
  for (const n of listNames) delete picks[n];
  choose();
  $('#fallback').hidden = true;
};
resetList();
redraw();
