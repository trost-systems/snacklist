// An offline product study. Two shoppers have their own drafts and
// preferences. Only Done changes the shared, in-memory list.
(() => {
  const find = value => document.querySelector(value);
  const surface = find('#surface');
  const picker = find('#choose');
  const icon = key => study.icons[key];
  const art = key => `<img src="${study.art[key]}" alt="">`;
  const esc = text => String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
  const people = ['Sam', 'Mia'];
  const themes = ['pickle', 'berry', 'lemon', 'tomato'];
  let de = false;
  const t = (en, german) => de ? german : en;
  const msg = key => t(...study.copy[key]);
  const product = id => t(...study.items[id]);
  const groupName = id => id === 0 ? t('Chemist','Drogerie') : t('Corner shop','Supermarkt');
  const listName = () => t('Groceries','Einkauf');
  const viewLabel = name => t('Photo from ','Foto von ') + name;
  const sample = person => ({ url:study.sample, author:person, sample:true });
  const scene = where => ({
    theme:where === 0 ? 'pickle' : 'berry', dark:false, screen:'list',
    id:'shampoo', draft:null, error:'', preview:null, original:null, last:'',
  });
  const initial = () => [scene(0), scene(1)];
  const base = (hasPhoto = true) => ['shampoo','paste','bread','tomatoes','oil','milk','eggs'].map((id, i) => ({
    id, count:id === 'tomatoes' ? 4 : 1, title:'', detail:id === 'milk' ? 'Barista' : '', brand:'',
    store:i < 2 ? 0 : 1,
    photo:id === 'shampoo' && hasPhoto ? sample('Mia') : null, bought:false, version:0,
  }));
  let pair = initial();
  let items = base();
  let actor = 0;
  let answer = '';
  let handoff = false;
  let leaving = '';
  let timer;
  let fileRequest = 0;
  let tearDownViewer = null;
  const custom = new Set();
  const who = () => people[actor];
  const user = () => pair[actor];
  const item = id => items.find(entry => entry.id === id);
  const title = row => row.title === null ? '' : row.title || product(row.id);
  const label = row => (row.count > 1 ? row.count + '× ' : '') + title(row);
  const detail = row => [row.brand,row.detail].filter(Boolean).join(' · ');
  const action = (id, text, cls = '', attrs = '') =>
    `<button type="button" class="${cls}" data-do="${id}" ${attrs}>${text}</button>`;
  const btn = (id, text, kind = 'secondary', attrs = '') =>
    action(id, text, 'market-btn', `data-kind="${kind}" ${attrs}`);
  const round = (id, symbol, name) =>
    btn(id, icon(symbol), 'icon', `aria-label="${esc(name)}" title="${esc(name)}"`);
  const hint = text => `<p class="hint">${icon('group')}<span>${text}</span></p>`;
  const audience = () => t('Everyone on Groceries will see this photo.',
    'Alle auf der Liste „Einkauf“ sehen dieses Foto.');
  const mark = row => t('Mark ' + title(row) + ' as bought', title(row) + ' abhaken');
  const photoAlt = row => row.photo.sample
    ? t('Pink Moru bottle with a blue cap. Curl shampoo, 300 ml.',
      'Rosafarbene Moru-Flasche mit blauem Deckel. Lockenshampoo, 300 ml.')
    : [title(row),detail(row),viewLabel(row.photo.author)].filter(Boolean).join('. ');
  const tell = message => { find('#status').textContent = message; };
  const error = () => user().error ? `<p role="alert" class="alert">${esc(user().error)}</p>` : '';
  const header = (text, back, closeLabel) => `<header class="market-sign">
    ${back ? round(back, back === 'back' ? 'arrow_back' : 'expand_more', closeLabel) : ''}
    <strong>${esc(text)}</strong>${art(user().theme)}</header>`;
  const field = (key, name, value, max, extra = '') => `<label>
    <span class="field-label">${esc(name)}</span>
    <input id="${key}" class="market-input" type="text" autocomplete="off" maxlength="${max}"
      value="${esc(value)}" ${extra}></label>`;
  const by = (value, name) => `aria-pressed="${value}" aria-label="${esc(name)}"`;
  const storeOptions = selected => [0,1].map(id =>
    `<option value="${id}" ${selected === id ? 'selected' : ''}>${groupName(id)}</option>`).join('');

  function keepLivePhotos() {
    const live = new Set(items.map(row => row.photo?.url));
    for (const person of pair) {
      live.add(person.preview?.url);
      live.add(person.draft?.photo?.url);
    }
    for (const url of custom) {
      if (live.has(url)) continue;
      URL.revokeObjectURL(url);
      custom.delete(url);
    }
  }

  function rowView(row) {
    const { id, photo } = row;
    const crossing = id === leaving;
    const tick = action('tick:' + id, `<span>${icon('check')}</span>`, 'market-check',
      `role="checkbox" aria-checked="${crossing}" aria-label="${esc(mark(row))}"`);
    const inspect = photo ? action('look:' + id,
      `<img alt="" src="${photo.url}">${icon('open_in_full')}`, 'thumb',
      `aria-label="${esc(t('View photo of ','Foto ansehen für ') + title(row))}"`) : '';
    const caption = detail(row) || (photo ? viewLabel(photo.author) : '');
    const name = action('edit:' + id, `${photo ? '' : productPicture(title(row))}
      <span><b>${esc(label(row))}</b>${caption ? '<small>' + esc(caption) + '</small>' : ''}</span>`,
      'name', `aria-label="${esc([msg('editSheet'),label(row),caption].filter(Boolean).join(' · '))}"`);
    return `<div class="grocery${crossing ? ' leaving' : ''}" data-item="${id}">${tick}${inspect}${name}</div>`;
  }

  function list() {
    const groups = [0,1].map(store => {
      const open = items.filter(row => row.store === store && (!row.bought || row.id === leaving));
      const count = open.length;
      const amount = t(count === 1 ? '1 item' : count + ' items', count + ' Artikel');
      return count ? `<div class="group"><h2>${groupName(store)}</h2><i class="rule"></i>
        <span class="count">${amount}</span></div>${open.map(rowView).join('')}` : '';
    }).join('');
    const empty = `<div class="empty">${art('bag')}<h2>${t('All done.','Alles erledigt.')}</h2></div>`;
    const { last } = user();
    const receipt = last && item(last).bought ? `<div class="notice">
      <span>${esc(t(title(item(last)) + ' checked off',title(item(last)) + ' abgehakt'))}</span>
      ${action('undo', icon('undo') + msg('undo'))}</div>` : '';
    return header(listName()) + `<div class="body list">${groups || empty}</div>` + receipt;
  }

  function edit() {
    const draft = user().draft;
    const chosen = draft.photo;
    const prompt = chosen
      ? action('attach', `<img alt="" src="${chosen.url}"><span>${esc(viewLabel(chosen.author))}
        <small class="help">${t('Change or remove','Ändern oder entfernen')}</small></span>${icon('image')}`, 'open')
      : action('attach', icon('photo_library') + t('Add a photo','Foto hinzufügen'), 'attach');
    const count = `<div><label class="field-label" for="count">${msg('itemQuantity')}</label>
      <div class="count-edit">
      ${btn('less','<span aria-hidden="true" class="minus">−</span>','secondary',
        `aria-label="${t('One less','Eins weniger')}" ${draft.count === 1 ? 'disabled' : ''}`)}
      <input id="count" class="market-input" type="text" autocomplete="off" inputmode="numeric"
        maxlength="3" value="${draft.count}">
      ${btn('more',icon('add'),'secondary',`aria-label="${t('One more','Eins mehr')}" ${draft.count === 999 ? 'disabled' : ''}`)}
      </div></div>`;
    return header(msg('editSheet'), 'cancel', msg('close')) + `<div class="body sheet">
      ${field('name',msg('fieldName'),title(draft),80)}
      ${count}
      ${field('detail',msg('fieldProperties'),draft.detail,160)}
      ${prompt}
      ${chosen && draft.photo !== user().original ? hint(audience()) : ''}
      ${field('brand',msg('fieldBrand'),draft.brand,48)}
      <label><span class="field-label">${msg('chipStoreShort')}</span>
        <select id="store" class="market-input">${storeOptions(draft.store)}</select></label>
      </div>${error()}<footer>${btn('cancel',msg('cancel'),'quiet')}${btn('save',msg('done'),'primary')}</footer>`;
  }

  function attach() {
    const u = user();
    const current = u.draft.photo;
    const image = u.preview;
    const adding = t('Add a photo','Foto hinzufügen');
    return header(current ? t('Item photo','Artikelfoto') : adding, 'editBack', msg('close')) +
      `<div class="body sheet">
      ${image ? `<img class="preview" alt="${esc(photoAlt({ ...u.draft, photo:image }))}" src="${image.url}">` :
        `<h2>${t('Which one?','Welches genau?')}</h2>
          <p>${t('Show the label so the next shopper can spot it on the shelf.',
            'Zeig das Etikett, damit die anderen das richtige Produkt finden.')}</p>`}
      ${hint(audience())}
      ${action('choose',icon('photo_library') + t('Choose a photo','Foto auswählen'),'attach')}
      ${u.id === 'shampoo' && !image?.sample ? action('sample',
        `<img src="${study.sample}" alt=""><span>${t('Try the sample photo','Beispielfoto ausprobieren')}</span>${icon('arrow_forward')}`,'open example') : ''}
      ${current ? btn('remove', t('Remove photo','Foto entfernen'),'danger') : ''}
      <p class="help">${t('This study only opens files on this device. Nothing is uploaded.',
        'Dieser Entwurf öffnet Dateien nur auf diesem Gerät. Nichts wird hochgeladen.')}</p>
      ${error()}</div><footer>${btn('editBack',msg('cancel'),'quiet')}
      ${image ? btn('use',t('Use photo','Foto verwenden'),'primary') : ''}</footer>`;
  }

  function inspect() {
    const row = item(user().id);
    const help = t(
      'Product photo. Pinch or double-tap to zoom. Swipe down to close at the original size. Use plus, minus, arrow keys and Escape on a keyboard.',
      'Produktfoto. Mit zwei Fingern oder Doppeltipp zoomen. In Originalgröße nach unten wischen zum Schließen. Mit der Tastatur Plus, Minus, Pfeiltasten und Escape verwenden.');
    return `<div class="viewer" tabindex="0" role="group" aria-label="${esc(help)}">
        <img alt="${esc(photoAlt(row))}" draggable="false" src="${row.photo.url}">
      </div>${round('back','close',msg('close'))}`;
  }

  // Three nearly identical, fictional variants. The shelf belongs to the
  // review exercise, outside the phone. The product only displays a photo.
  function bottle(kind, size) {
    return `<svg class="bottle" viewBox="0 0 96 152" aria-hidden="true">
      <g stroke="#281720" stroke-width="2.1" stroke-linejoin="round">
        <path fill="#4058db" d="M27 27V9Q27 4 32 4H63Q69 4 69 9V27Z"/>
        <path fill="none" stroke="#7186f6" stroke-linecap="round" d="M33 8H55"/>
        <path fill="#f3a5cc" d="M8 53Q8 23 30 21Q48 19 67 21Q88 23 88 53L85 127Q84 146 68 147Q45 149 28 147Q11 146 11 127Z"/>
        <path fill="none" stroke-width="3.3" stroke-linecap="round" stroke="#ffd8ed" d="M17 53Q17 31 30 29M17 60V62"/>
        <path fill="none" stroke="#3448c5" d="M48 72Q56 88 50 99"/>
      </g>
      <g text-anchor="middle" fill="#19268f" font-family="Inter,sans-serif" font-weight="830">
        <text x="49" y="52" font-size="21" letter-spacing="-1">moru</text>
        <path fill="#ef580b" d="M40 77C25 70 35 58 44 62C50 50 62 61 57 66C71 73 58 84 51 77C46 87 36 84 40 77Z"/>
        <path d="M51 97Q36 92 35 82Q51 82 51 97M52 93Q54 79 67 82Q62 92 52 93"/>
        <circle cx="49" cy="73" r="4"/>
        <text x="48" y="110" font-size="10">CURL</text>
        <text x="48" y="120" font-size="${kind === 'shampoo' ? 10 : 8}">${kind.toUpperCase()}</text>
        <text x="48" y="136" font-size="8">${size} ml</text>
      </g>
    </svg>`;
  }

  function shelf() {
    const choices = [
      ['small', 'shampoo', 250], ['right', 'shampoo', 300], ['other', 'conditioner', 300],
    ];
    const verdict = {
      small: t('Same shampoo, smaller bottle.', 'Gleiches Shampoo, kleiner.'),
      right: t('That’s the one!', 'Genau die!'),
      other: t('That’s conditioner.', 'Das ist Spülung.'),
    }[answer] || t('On the shelf', 'Im Regal');
    const prompt = {
      small: t('Check the size below the flower.', 'Schau auf die Größe unter der Blume.'),
      right: user().screen === 'inspect'
        ? t('Close the photo to check it off on the list.', 'Schließe das Foto zum Abhaken auf der Liste.')
        : t('You can check it off now.', 'Jetzt kannst du es abhaken.'),
      other: t('Check the word below the flower.', 'Lies den Namen unter der Blume.'),
    }[answer] || (user().screen === 'inspect'
      ? t('Which bottle matches Mia’s photo?', 'Welche Flasche passt zu Mias Foto?')
      : t('Tap the photo on the list to check the label.', 'Tippe auf das Foto in der Liste, um das Etikett zu lesen.'));
    return `<div class="outcome"><h2>${verdict}</h2><p>${prompt}</p></div>
      <div class="answers">${choices.map(([key, kind, size]) => {
        const word = kind === 'shampoo' ? 'Shampoo' : t('Conditioner','Spülung');
        return action('answer:' + key,
          `${bottle(kind,size)}<span>${word}</span><b>${size} ml</b>
          ${answer === key && key === 'right' ? icon('check') : ''}`,
          answer === key && key === 'right' ? 'match' : '',
          by(answer === key,word + ', ' + size + ' ml'));
      }).join('')}</div>
      ${action('new', t('Try adding the photo at home','Zu Hause ein Foto hinzufügen') + icon('arrow_forward'))}`;
  }

  function challenge() {
    const u = user();
    const row = item('shampoo');
    if (handoff && u.screen === 'list') {
      return [
        t('Photo saved.', 'Foto gespeichert.'),
        t('Now see the list as ', 'Jetzt zur Ansicht von ') + people[1-actor] + '.',
        '<h2>' + t('Ready for the next shop.', 'Bereit für den Einkauf.') + '</h2><p>' +
        t('The photo stays with the item on the shared list.',
          'Auf der gemeinsamen Liste bleibt das Foto beim Artikel.') + '</p>',
      ];
    }
    if (u.screen === 'edit' || u.screen === 'attach') {
      return [
        t('Show the label.', 'Zeig das Etikett.'),
        t('You can add a photo without writing out the whole label.',
          'Du kannst ein Foto ergänzen, ohne das ganze Etikett abzutippen.'),
        `<h2>${t('Who can see it?', 'Wer sieht es?')}</h2>
        <p>${t('Both shoppers see the saved version. Switch perspectives before tapping Done to see what the other person sees.',
        'Beide sehen die gespeicherte Version. Wechsle vor dem Speichern die Ansicht, um zu sehen, was die andere Person sieht.')}</p>
        ${action('switch',t('See as ', 'Ansicht von ') + people[1-actor] + icon('arrow_forward'))}`,
      ];
    }
    if (row.bought) {
      return [
        t('Shampoo checked off.', 'Shampoo abgehakt.'),
        t('Both see the change. Each shopper can undo their own last check.',
          'Beide sehen die Änderung. Wer einen Artikel abhakt, kann ihn direkt zurückholen.'),
        `<h2>${t('Try the other side.', 'Jetzt die andere Seite.')}</h2>
        <p>${t('Start with just the word “Shampoo” and attach a photo at home.',
        'Starte nur mit dem Wort „Shampoo“ und füge zu Hause ein Foto hinzu.')}</p>
        ${action('new', t('Start at home','Zu Hause starten')+icon('arrow_forward'),'proceed')}`,
      ];
    }
    if (actor === 0 && row.photo?.sample && !row.title && row.photo.author === 'Mia') {
      return [
        t('“The pink one.”', '„Das rosafarbene.“'),
        t('Three pink bottles. Can you find Mia’s shampoo without calling her?',
          'Drei rosa Flaschen. Findest du Mias Shampoo, ohne sie anzurufen?'),
        shelf(),
      ];
    }
    if (!row.photo) {
      return [
        t('“Which shampoo?”','„Welches Shampoo?“'),
        t('Mia knows the bottle. Sam is at the chemist.', 'Mia kennt die Flasche. Sam ist in der Drogerie.'),
        `<h2>${t('A photo with the item','Ein Foto am Artikel')}</h2>
          <p>${t('Open the item name and try the example photo. Save it, then switch to Sam.',
            'Tippe auf den Artikelnamen und probiere das Beispielfoto. Speichere und wechsle dann zu Sam.')}</p>
          ${actor ? action('edit:shampoo',t('Edit item','Artikel bearbeiten') + icon('arrow_forward'),'proceed') :
            action('switch',t('Switch to Mia','Zu Mia wechseln') + icon('arrow_forward'),'proceed')}`,
      ];
    }
    return [
      actor ? t('Ready for the shop.', 'Bereit für den Einkauf.') : t('A closer look.', 'Genau hinsehen.'),
      actor ? t('Sam sees the same photo on the shared list.', 'Sam sieht dasselbe Foto auf der geteilten Liste.') :
        t('Open the photo to check the details.', 'Öffne das Foto, um die Details zu prüfen.'),
      `<h2>${t('Same list, own colours.', 'Eine Liste, eigene Farben.')}</h2>
        <p>${t('Switch shoppers. Both share the same groceries. Each can choose a colour.',
          'Wechsle die Ansicht. Beide teilen die Einkäufe. Die Farbe wählt jeder selbst.')}</p>
        ${action('switch',t('See as ', 'Ansicht von ') + people[1-actor] + icon('arrow_forward'),'proceed')}`,
    ];
  }

  function guidance() {
    document.documentElement.lang = de ? 'de' : 'en';
    const u = user();
    const [headline, note, task] = challenge();
    find('#options').innerHTML = people.map((name, i) => {
      const where = i ? t('At home','Zu Hause') : t('Shopping','Im Laden');
      const color = study.covers[pair[i].theme];
      return action('role:' + i, `${art(pair[i].theme)}<span>${name}<small>${where}</small></span>`, '',
        by(i === actor, name + ', ' + where) + ` style="--sign:${color.cover};--ink:${color['on-cover']}"`);
    }).join('');
    find('#prompt').innerHTML = `<h1 id="question">${headline}</h1><p>${note}</p>`;
    if (handoff && u.screen === 'list') {
      find('#prompt').insertAdjacentHTML('beforeend',action('switch',
        t('See as ', 'Ansicht von ') + people[1-actor] + icon('arrow_forward'),'proceed'));
    }
    find('#task').innerHTML = task;
    const main = find('main');
    const color = study.covers[u.theme];
    main.style.setProperty('--current',color.cover);
    main.style.setProperty('--on-current',color['on-cover']);
    const wasOpen = find('#settings details')?.open;
    const names = ['Pickle','Berry','Lemon','Tomato'];
    find('#settings').innerHTML = `<div id="tools">
      ${action('reset', icon('replay') + t('Restart','Neu starten'))}
      ${action('lang', de ? 'English' : 'Deutsch')}
      </div>
      <details ${wasOpen ? 'open' : ''}>
        <summary>${t('Change colours or start at home', 'Farbe ändern oder zu Hause starten')}</summary>
        <div class="toolbar">
        <select id="theme" aria-label="${t('Theme','Farbe')}">
          ${themes.map((k,i) => `<option value="${k}" ${k === u.theme ? 'selected' : ''}>${names[i]}</option>`).join('')}
        </select>
        ${action('mode',icon(u.dark ? 'light_mode' : 'dark_mode') + (u.dark ? t('Light','Hell') : t('Dark','Dunkel')))}
        </div>
        ${action('new',t('Restart at home','Zu Hause neu starten'))}
      </details>
      <p>${t('Photo study · This local example uses two fictional shoppers. No upload or account. Reload to clear everything.',
        'Fotoentwurf · Lokales Beispiel mit zwei fiktiven Personen. Kein Upload oder Konto. Neu laden löscht alles.')}</p>`;
  }

  // Magnification is tied to the image's actual contained size. Moving
  // fingers keep the detail under their midpoint. A pull to close is
  // reserved for a single contact that started on an unzoomed image.
  function enableZoom() {
    const box = find('.viewer');
    const picture = box.querySelector('img');
    let z = 1;
    let x = 0;
    let y = 0;
    let down = null;
    const points = new Map();
    const clamp = (n, extent) => Math.max(-extent,Math.min(n,extent));
    function paint() {
      const w = box.clientWidth;
      const h = box.clientHeight;
      const ratio = picture.naturalWidth / picture.naturalHeight || 1;
      const dx = Math.max(0, (Math.min(w,h * ratio) * z - w) / 2);
      const dy = Math.max(0, (Math.min(h,w / ratio) * z - h) / 2);
      x = clamp(x, dx);
      y = clamp(y, dy);
      picture.style.transform = `translate(${x}px,${y}px) scale(${z})`;
      box.dataset.zoom = String(z > 1);
      box.dataset.scale = String(z);
    }
    function position(event) {
      const b = box.getBoundingClientRect();
      return { x:event.clientX - b.left - b.width / 2, y:event.clientY - b.top - b.height / 2 };
    }
    function middle() {
      const [a,b] = [...points.values()];
      return b ? {
        x:(a.x+b.x)/2, y:(a.y+b.y)/2, span:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),
      } : { ...a, span:1 };
    }
    function zoom(value, start = {x:0,y:0}, end = start) {
      const next = Math.max(1,Math.min(6, value));
      x = end.x + (x-start.x) * next / z;
      y = end.y + (y-start.y) * next / z;
      z = next;
      paint();
    }
    let pendingTap;
    let pull;
    function springBack() {
      pull = null;
      box.removeAttribute('data-pulling');
      box.style.removeProperty('--drop');
    }
    box.onpointerdown = e => {
      if (e.button !== 0 || points.size >= 2) return;
      box.setPointerCapture(e.pointerId);
      const pt = position(e);
      points.set(e.pointerId,pt);
      if (points.size === 1) {
        down = pt;
        pull = z === 1 ? { start:pt, amount:0, since:e.timeStamp } : null;
      } else {
        down = pendingTap = null;
        springBack();
      }
    };
    box.onpointermove = e => {
      if (!points.has(e.pointerId)) return;
      const before = middle();
      const p = position(e);
      points.set(e.pointerId,p);
      if (down && Math.hypot(p.x-down.x,p.y-down.y) > 7) down = pendingTap = null;
      if (pull) {
        const dx = Math.abs(p.x-pull.start.x);
        const dy = p.y-pull.start.y;
        if (dy < -16 || (dx > 16 && dx * 1.35 > dy)) {
          springBack();
          return;
        }
        pull.amount = Math.max(0,dy);
        box.dataset.pulling = 'true';
        box.style.setProperty('--drop',pull.amount + 'px');
        return;
      }
      const after = middle();
      zoom(z * after.span / before.span,before,after);
    };
    box.onpointerup = e => {
      if (!points.delete(e.pointerId)) return;
      if (pull) {
        const { amount, since } = pull;
        const threshold = Math.min(140,Math.max(72,box.clientHeight * .15));
        if (amount >= threshold || (amount >= 36 && amount > (e.timeStamp - since)*.7)) {
          change('back');
          return;
        }
        springBack();
      }
      if (down) {
        if (pendingTap && e.timeStamp - pendingTap.time < 340 &&
            Math.hypot(pendingTap.x - down.x, pendingTap.y - down.y) < 40) {
          zoom(z > 1 ? 1 : 2.5,down);
          pendingTap = null;
        } else {
          pendingTap = { ...down, time:e.timeStamp };
        }
      }
      down = null;
    };
    box.onlostpointercapture = box.onpointercancel = e => {
      if (!points.delete(e.pointerId)) return;
      down = pendingTap = null;
      springBack();
    };
    box.onwheel = e => {
      if (e.metaKey || e.ctrlKey || points.size || !e.deltaY || document.activeElement !== box) return;
      e.preventDefault();
      zoom(z * Math.exp(-e.deltaY * .002),position(e));
    };
    box.onkeydown = e => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const dir = {ArrowLeft:[36,0],ArrowRight:[-36,0],ArrowUp:[0,36],ArrowDown:[0,-36]}[e.key];
      if (dir && z > 1) {
        x += dir[0];
        y += dir[1];
        paint();
      } else if (['Enter',' '].includes(e.key)) zoom(z > 1 ? 1 : 2.5);
      else if (e.key === '+' || e.key === '=') zoom(z * 1.5);
      else if (e.key === '-') zoom(z / 1.5);
      else if (e.key === '0') zoom(1);
      else return;
      e.preventDefault();
    };
    picture.onload = paint;
    const resize = new ResizeObserver(paint);
    resize.observe(box);
    tearDownViewer = () => {
      resize.disconnect();
      picture.onload = null;
    };
  }

  const control = key => find(`[data-do="${key}"]`);
  function paint(focus = '', options = {}) {
    const u = user();
    const prev = surface.querySelector('.body')?.scrollTop || 0;
    tearDownViewer?.();
    tearDownViewer = null;
    if (u.screen === 'inspect' && (!item(u.id)?.photo || item(u.id).bought)) u.screen = 'list';
    surface.dataset.mode = u.dark ? 'dark' : 'light';
    surface.dataset.theme = u.theme;
    surface.dataset.view = u.screen;
    surface.innerHTML = { list,edit,attach,inspect }[u.screen]();
    if (u.screen === 'inspect') enableZoom();
    const leavingRow = surface.querySelector('.leaving');
    if (leavingRow) {
      leavingRow.inert = true;
      leavingRow.style.setProperty('--row-height', leavingRow.scrollHeight + 'px');
    }
    guidance();
    if (options.scroll) find('#surface .body').scrollTop = prev;
    if (focus) {
      const target = focus.startsWith('.') || focus.startsWith('#') ? find(focus) : control(focus);
      const node = target && !target.disabled ? target : surface;
      if (node === surface) node.tabIndex = -1;
      node.focus({preventScroll:true});
      if (surface.contains(node) && options.reveal) {
        if (matchMedia('(max-width:674px)').matches) {
          const rect = surface.getBoundingClientRect();
          if (u.screen === 'inspect' || rect.top < 0 || rect.bottom > innerHeight) {
            surface.scrollIntoView({block:'start'});
          }
        }
        node.scrollIntoView({block:'nearest'});
      }
    }
    keepLivePhotos();
  }

  function startOver(where) {
    ++fileRequest;
    clearTimeout(timer);
    actor = where;
    handoff = false;
    answer = leaving = '';
    items = base(where === 0);
    pair = pair.map((value,i) => ({...scene(i),theme:value.theme,dark:value.dark}));
    paint('role:' + actor);
    find('main').scrollIntoView({block:'start'});
    tell(t('Example restarted','Beispiel neu gestartet'));
  }
  function cancelEdit() {
    const u = user();
    ++fileRequest;
    u.screen = 'list';
    u.draft = u.preview = u.original = null;
    u.error = '';
    paint('edit:' + u.id,{reveal:true});
  }
  function save() {
    const u = user();
    const current = item(u.id);
    const draft = u.draft;
    const name = find('#name').value.trim();
    const count = Number(find('#count').value);
    if (!name || !Number.isInteger(count) || count < 1 || count > 999) {
      u.error = !name ? t('Give the item a name.','Gib dem Artikel einen Namen.') :
        t('Choose a quantity between 1 and 999.', 'Wähle eine Menge von 1 bis 999.');
      paint(!name ? '#name' : '#count',{reveal:true});
      return;
    }
    if (current.version !== draft.version || current.bought) {
      u.error = t('This item changed. Cancel and open it again.',
        'Dieser Artikel hat sich geändert. Brich ab und öffne ihn erneut.');
      paint('cancel');
      return;
    }
    current.title = name === product(u.id) ? '' : name;
    current.count = count;
    current.detail = draft.detail.trim();
    current.brand = draft.brand.trim();
    current.store = draft.store;
    handoff = Boolean(draft.photo && current.photo !== draft.photo);
    current.photo = draft.photo;
    current.version += 1;
    if (u.id === 'shampoo') answer = '';
    cancelEdit();
    if (handoff) {
      find('#prompt [data-do=switch]').focus({preventScroll:true});
      find('main').scrollIntoView({block:'start'});
    }
    tell(t('Saved to Groceries.','Auf der Liste „Einkauf“ gespeichert.'));
  }
  function tick(id) {
    const row = item(id);
    if (!row || row.bought) return;
    clearTimeout(timer);
    row.bought = true;
    row.version += 1;
    user().screen = 'list';
    user().last = id;
    const instant = matchMedia('(prefers-reduced-motion: reduce)').matches;
    leaving = instant ? '' : id;
    paint('undo',{reveal:true});
    tell(t(title(row) + ' checked off',title(row) + ' abgehakt'));
    if (!instant) {
      timer = setTimeout(() => {
        leaving = '';
        // Avoid rebuilding a different view, replacing focus or resetting
        // typed fields if another interaction began before the exit.
        if (user().screen === 'list') {
          const scroll = surface.querySelector('.list');
          const top = scroll.scrollTop;
          const focused = scroll.contains(document.activeElement) ? document.activeElement.dataset.do : null;
          const body = document.createElement('template');
          body.innerHTML = list();
          const next = body.content.querySelector('.list');
          scroll.replaceWith(next);
          next.scrollTop = top;
          if (focused) control(focused)?.focus({preventScroll:true});
        }
      },440);
    }
  }
  function undo() {
    const { last } = user();
    if (!last || !item(last).bought) return;
    clearTimeout(timer);
    const row = item(last);
    row.bought = false;
    ++row.version;
    user().last = leaving = '';
    paint('tick:' + row.id,{reveal:true});
    const inserted = surface.querySelector('[data-item="' + row.id + '"]');
    inserted.style.setProperty('--row-height',inserted.offsetHeight + 'px');
    inserted.classList.add('restoring');
    inserted.addEventListener('animationend',() => inserted.classList.remove('restoring'),{once:true});
    tell(t('Back on the list.','Wieder auf der Liste.'));
  }
  function switchTo(where) {
    clearTimeout(timer);
    leaving = '';
    actor = where;
    ++fileRequest;
    paint('role:' + actor);
    find('main').scrollIntoView({block:'start'});
  }

  picker.onchange = async () => {
    const file = picker.files?.item(0);
    picker.value = '';
    if (!file || user().screen !== 'attach') return;
    const u = user();
    const id = ++fileRequest;
    const fail = () => {
      if (id !== fileRequest) return;
      u.error = t('Choose a JPEG, PNG, WebP or AVIF up to 12 MB and 50 megapixels.',
        'Wähle ein JPEG, PNG, WebP oder AVIF mit bis zu 12 MB und 50 Megapixeln.');
      paint('choose',{scroll:true});
    };
    if (!/^image\/(?:png|jpeg|webp|avif)$/.test(file.type) || file.size > 12000000) {
      fail();
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.src = url;
    try {
      await img.decode();
      if (img.naturalWidth * img.naturalHeight > 50000000) throw Error('Oversize image');
      if (id !== fileRequest || u !== user() || u.screen !== 'attach') {
        URL.revokeObjectURL(url);
        return;
      }
    } catch {
      URL.revokeObjectURL(url);
      fail();
      return;
    }
    custom.add(url);
    u.preview = { url, author:who(), sample:false };
    u.error = '';
    paint('use',{reveal:true});
  };

  function change(action, value) {
    const u = user();
    const row = value ? item(value) : null;
    if (!['mode','lang'].includes(action)) handoff = false;
    const reveal = {reveal:true};
    switch (action) {
      case 'reset': startOver(0); break;
      case 'new': startOver(1); break;
      case 'role': switchTo(Number(value)); break;
      case 'switch': switchTo(1 - actor); break;
      case 'lang':
        de = !de;
        paint('lang',{scroll:true});
        find('main').scrollIntoView({block:'start'});
        break;
      case 'mode':
        u.dark = !u.dark;
        paint('mode',{scroll:true});
        break;
      case 'answer':
        answer = value;
        find('#task').innerHTML = shelf();
        control('answer:' + answer).focus({preventScroll:true});
        tell([find('.outcome h2').textContent,find('.outcome p').textContent].join(' '));
        break;
      case 'look':
        if (!row?.photo || row.bought) break;
        u.id = row.id;
        u.beforePhoto = surface.querySelector('.list')?.scrollTop || 0;
        u.screen = 'inspect';
        paint('.viewer',reveal);
        break;
      case 'back':
        u.screen = 'list';
        paint('look:' + u.id,reveal);
        surface.querySelector('.list').scrollTop = u.beforePhoto || 0;
        break;
      case 'tick': tick(value); break;
      case 'undo': undo(); break;
      case 'edit':
        if (!row || row.bought) break;
        u.id = value;
        u.draft = {...row};
        u.original = row.photo;
        u.error = '';
        u.screen = 'edit';
        paint('cancel',reveal);
        break;
      case 'less':
      case 'more': {
        const input = find('#count');
        const delta = action === 'more' ? 1 : -1;
        u.draft.count = Math.min(999,Math.max(1,(Number(input.value) || 0) + delta));
        paint(action,{scroll:true});
        break;
      }
      case 'attach':
        u.preview = u.draft.photo;
        u.error = '';
        u.screen = 'attach';
        paint('editBack',reveal);
        break;
      case 'choose': picker.click(); break;
      case 'sample':
        ++fileRequest;
        u.preview = sample(who());
        u.error = '';
        paint('use',reveal);
        break;
      case 'use':
      case 'remove':
      case 'editBack':
        ++fileRequest;
        if (action !== 'editBack') u.draft.photo = action === 'use' ? u.preview : null;
        u.screen = 'edit';
        u.preview = null;
        u.error = '';
        paint('attach',reveal);
        break;
      case 'cancel': cancelEdit(); break;
      case 'save': save(); break;
    }
  }

  document.addEventListener('click', event => {
    const el = event.target.closest('button[data-do]');
    if (!el || el.disabled) return;
    const [cmd,value] = el.dataset.do.split(':');
    change(cmd,value);
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    const cmd = { attach:'editBack',edit:'cancel',inspect:'back' }[user().screen];
    if (cmd) {
      event.preventDefault();
      change(cmd);
    }
  });
  surface.addEventListener('input', ({target}) => {
    const draft = user().draft;
    if (!draft) return;
    if (target.id === 'name') draft.title = target.value || null;
    if (target.id === 'brand') draft.brand = target.value;
    if (target.id === 'detail') draft.detail = target.value;
    if (target.id === 'count') {
      target.value = target.value.replace(/[^0-9]/g,'').slice(0,3);
      draft.count = target.value;
      control('less').disabled = Number(draft.count) <= 1;
      control('more').disabled = Number(draft.count) >= 999;
    }
  });
  document.addEventListener('change', ({target}) => {
    if (target.id === 'store') user().draft.store = Number(target.value);
    if (target.id === 'theme') {
      user().theme = target.value;
      paint('#theme',{scroll:true});
    }
  });
  paint();
})();
