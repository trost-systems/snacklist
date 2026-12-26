// The art stays 32 px across. The enlarged view comes only after a guess.
(() => {
  const get = id => document.getElementById(id);
  const title = document.querySelector('h1');
  const dialog = document.querySelector('dialog');
  const seen = new Set();
  const flags = new Set();
  let current;
  let de = false;
  let draft = true;
  let labels = false;
  let dark = matchMedia('(prefers-color-scheme: dark)').matches;
  const t = (en, german) => de ? german : en;
  const name = item => t(...item.label);
  const choices = () => study.items.filter(x => x.candidate === draft);
  const number = index => String(index + 1).padStart(2,'0');
  get('brand').src = study.mark;

  function icon(id, key, label) {
    get(id).innerHTML = study.icons[key];
    get(id).setAttribute('aria-label', label);
    get(id).title = label;
  }

  function caption(item) {
    if (!de) return name(item);
    const breaks = {
      paper:'Toiletten&shy;papier', oats:'Hafer&shy;flocken', detergent:'Wasch&shy;mittel',
      milk:'Hafer&shy;milch', paste:'Zahn&shy;pasta', dough:'Pizza&shy;teig', oil:'Oliven&shy;öl',
    };
    return breaks[item.id] ?? name(item);
  }

  function cell(el, item, i) {
    const known = labels || seen.has(item.id);
    const flagged = flags.has(item.id);
    const index = number(i);
    const hint = known ? name(item) : t('Reveal drawing ','Bild aufdecken ') + index;
    el.setAttribute('aria-label', flagged ? hint + t(', unclear',', unklar') : hint);
    el.setAttribute('aria-haspopup','dialog');
    el.innerHTML = `<span class="index" aria-hidden="true">${index}</span>
      <img width="32" height="32" alt="" src="${item.src}">
      ${flagged ? '<b aria-hidden="true">?</b>' : ''}
      <span class="caption" aria-hidden="true" data-covered="${!known}">${caption(item)}</span>`;
  }

  function summary() {
    const items = study.items.filter(x => flags.has(x.id));
    get('summary').textContent = items.length ?
      t('Hard to recognise','Schwer zu erkennen') + ' · ' + items.map(name).join(', ') : '';
  }

  function sheet() {
    const items = choices();
    const item = items[current];
    const label = name(item);
    const flagged = flags.has(item.id);
    seen.add(item.id);
    cell(get(item.id), item, current);
    get('product').textContent = label;
    get('large').src = item.src;
    get('line').innerHTML = `<img width="32" height="32" src="${item.src}" alt="">
      <strong>${label}</strong><span>32 px</span>`;
    get('flag').setAttribute('aria-pressed',String(flagged));
    get('flag').innerHTML = (flagged ? study.icons.check : '') +
      t('Hard to recognise','Schwer zu erkennen');
    get('save').download = 'snacklist-' + (draft ? 'study-' : '') + item.id + '.svg';
    get('save').href = item.src;
    get('save').textContent = t('Save SVG','SVG speichern');
    summary();
  }

  function rack() {
    get('rack').replaceChildren(...choices().map((item,i) => {
      const button = document.createElement('button');
      button.id = item.id;
      cell(button,item,i);
      button.addEventListener('click',() => {
        current = i;
        sheet();
        dialog.showModal();
        dialog.scrollTop = 0;
      });
      return button;
    }));
    summary();
  }

  function render() {
    document.documentElement.lang = de ? 'de' : 'en';
    document.body.dataset.mode = dark ? 'dark' : 'light';
    title.textContent = draft ? t('What’s in the bag?','Was ist in der Tüte?') :
      t('On the list today','Schon auf der Liste');
    document.title = 'Snacklist · ' + title.textContent;
    document.querySelector('.intro').textContent = draft ?
      t('Twelve new drawings at list size. Guess what each one is, then tap to check.',
        'Zwölf neue Bilder in Listengröße. Erst raten, dann zum Aufdecken tippen.') :
      t('Compare the same 32 px size with the current drawings. Tap one to look closer.',
        'Die bisherigen Motive zum Vergleich, auch in 32 px. Tippe auf ein Bild, um es zu vergrößern.');
    get('lang').textContent = de ? 'EN' : 'DE';
    get('lang').setAttribute('aria-label', de ? 'English' : 'Deutsch');
    icon('mode',dark ? 'light_mode' : 'dark_mode',
      dark ? t('Light mode','Heller Modus') : t('Dark mode','Dunkler Modus'));
    icon('close','expand_more',t('Close','Schließen'));
    icon('previous','arrow_back',t('Previous drawing','Vorheriges Bild'));
    icon('next','arrow_forward',t('Next drawing','Nächstes Bild'));
    get('names').textContent = labels || seen.size > 0 && choices().every(x => seen.has(x.id)) ?
      t('Hide names','Namen ausblenden') : t('Show names','Namen anzeigen');
    get('swap').textContent = draft ?
      t('Compare existing set','Bisherige Bilder') : t('New drawings','Neue Bilder');
    rack();
  }

  function step(by) {
    const count = choices().length;
    current = (current + by + count) % count;
    sheet();
  }

  get('names').onclick = () => {
    labels = !labels && !choices().every(x => seen.has(x.id));
    seen.clear();
    render();
  };
  get('lang').onclick = () => { de = !de; render(); };
  get('mode').onclick = () => { dark = !dark; render(); };
  get('swap').onclick = () => {
    draft = !draft;
    labels = !draft;
    seen.clear();
    render();
    title.scrollIntoView({block:'nearest'});
  };
  get('previous').onclick = () => step(-1);
  get('next').onclick = () => step(1);
  get('close').onclick = () => dialog.close();
  get('flag').onclick = () => {
    const id = choices()[current].id;
    if (flags.has(id)) flags.delete(id);
    else flags.add(id);
    sheet();
  };
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      step(event.key === 'ArrowLeft' ? -1 : 1);
    }
  });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const b = dialog.getBoundingClientRect();
    if (event.clientX < b.left || event.clientX > b.right ||
        event.clientY < b.top || event.clientY > b.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => {
    const id = choices()[current].id;
    render();
    get(id).focus();
  });
  render();
})();
