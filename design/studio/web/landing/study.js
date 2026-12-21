// An isolated shopping exercise. Real browser controls, fictional shoppers,
// one in-memory list. The text field never submits to a service.
(() => {
  const get = id => document.getElementById(id);
  const el = selector => document.querySelector(selector);
  const dialog = el('dialog');
  const input = get('need');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const icons = study.icons;
  const needle = 'oli';
  const product = study.groceries;
  const src = name => study.art[name];
  const picture = name => `<img src="${src(name)}" alt="" width="32" height="32">`;
  const escape = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;')
    .replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
  const locale = new URLSearchParams(location.search).get('lang');
  let de = locale ? locale === 'de' :
    (study.initial ?? navigator.language).startsWith('de');
  const local = pair => pair[de ? 1 : 0];
  const t = key => local(study.copy[key]);
  const lang = () => de ? 'de' : 'en';
  const text = entry => entry.name ?? local(product[entry.kind][0]);
  const note = entry => entry.detail ?? local(product[entry.kind]?.[1] ?? ['','']);
  const title = entry => (entry.count > 1 ? entry.count + '× ' : '') + text(entry);
  const normal = raw => raw.trim().toLocaleLowerCase(lang()).normalize('NFC').replace(/\s+/g,' ');
  // A built-in item can change language. Match both of its labels so
  // typing “Brot” next to “Bread” cannot produce two rows after a switch.
  const findKind = name => Object.keys(product).find(id =>
    product[id][0].some(label => normal(label) === normal(name)));
  const matches = (entry,name) => normal(text(entry)) === normal(name) ||
    Boolean(entry.kind && entry.kind === findKind(name));
  const findMatch = name => entries.find(entry => matches(entry,name));
  const byId = id => entries.find(entry => entry.id === id);
  const say = words => {get('status').textContent = words;};
  const action = (cmd,label,content,css = '') =>
    `<button type="button" class="${css}" data-do="${cmd}" aria-label="${escape(label)}">${content}</button>`;

  let entries = [];
  let serial = 0;
  let active;
  let query = '';
  let starter = true;
  let actionKey = 'instructions';
  let removed = null;
  let editing = null;
  let exitTimer;
  let moving = null;
  let options = [];
  const item = kind => ({kind,id:++serial,count:1,added:false});
  const option = (kind, count, name) => ({kind,name,count,added:true});

  function suggestions() {
    const raw = query.trim();
    const parts = /^([1-9]\d?)\s*(?:[x×]\s*|\s+)(.+)$/i.exec(raw);
    const name = parts?.[2].trim() || raw;
    const count = parts ? Number(parts[1]) : 1;
    const existing = name && findMatch(name);
    if (existing) return [existing];
    const kind = name && findKind(name);
    // The sample begins with an unfinished query. The prefilled example
    // leads with the grocery. A visitor typing gets the exact-text row.
    const result = name && !starter ? [{...option(kind,count,name),detail:''}] : [];
    for (const id of Object.keys(product)) {
      if (result.length >= 3) break;
      const label = local(product[id][0]);
      if (id !== kind && !findMatch(label) && normal(label).includes(normal(name))) {
        result.push(option(id,count));
      }
    }
    return result;
  }

  function contents(entry,sub) {
    return productPicture(text(entry)) + `<span><b>${escape(title(entry))}</b>${
      sub ? '<small>' + escape(sub) + '</small>' : ''
    }</span>`;
  }

  function renderGuide() {
    // All copy comes from the fixed bilingual text. User input stays out
    // of this template and is escaped on both sides of the exercise.
    const guidance = actionKey === 'instructions' && !starter ? t('type') : t(actionKey);
    get('guide').innerHTML = escape(guidance).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>');
  }

  function renderOptions() {
    const saved = !query && byId(active);
    get('clear').hidden = !query;
    if (!query && actionKey === 'checked' && removed) {
      options = [];
      get('options').innerHTML = `<div class="received">
        ${picture('bag')}
        <strong>${escape(title(removed.entry))}</strong>
        <p>${t('picked')}</p></div>`;
      return;
    }
    if (saved) {
      options = [];
      get('options').innerHTML = `<div class="saved">
        <p>${t('saved')}</p>
        ${action('edit:' + saved.id,[t('revise'),title(saved),note(saved)].filter(Boolean).join(', '),
          contents(saved,note(saved)) + icons.edit,'pick change')}
        <div class="counter">
          <button data-do="less" aria-label="${t('less')}" ${saved.count <= 1 ? 'disabled' : ''}>−</button>
          <output aria-label="${t('itemQuantity')}">${saved.count}</output>
          <button data-do="more" aria-label="${t('more')}" ${saved.count >= 99 ? 'disabled' : ''}>+</button>
        </div></div>`;
      return;
    }
    options = suggestions();
    get('options').innerHTML = options.map((entry,i) => {
      const typed = i === 0 && query.trim() && !starter;
      const sub = entry.id ? t('suggestionsExisting') :
        typed ? t('suggestionTyped') : entry.kind === 'oliveBread' ? t('suggestionCatalog') :
          [note(entry), t('suggestionHistory')].filter(Boolean).join(' · ');
      const words = [title(entry), sub].join(', ');
      return action('pick:' + i,words,contents(entry,sub) + (entry.id ? icons.edit : ''),
        'pick' + (typed ? ' exact' : starter && i === 0 ? ' first' : ''));
    }).join('') || '<p>' + t('zero') + '</p>';
  }

  function row(entry) {
    const leaving = entry.id === moving;
    const hot = entry.id === active && !leaving;
    const check = `<button class="market-check" role="checkbox" aria-checked="${leaving}"
      aria-label="${escape(t('tick') + ' · ' + title(entry))}" data-do="tick:${entry.id}">
      <span>${icons.check}</span></button>`;
    const detail = entry.added ? [note(entry),t('selected')].filter(Boolean).join(' · ') : note(entry);
    const edit = action('edit:' + entry.id,[t('revise'),title(entry),detail].filter(Boolean).join(', '),
      contents(entry,detail),'name');
    return `<div class="grocery${hot ? ' fresh' : ''}${leaving ? ' leaving' : ''}"
      data-row="${entry.id}" ${leaving ? 'inert' : ''}>${check}${edit}</div>`;
  }

  function renderShop() {
    const display = [...entries];
    if (removed && moving) display.splice(removed.index,0,removed.entry);
    get('groceries').innerHTML = display.length ? display.map(row).join('') :
      `<p class="empty">${picture('bag')}${t('empty')}</p>`;
    get('notice').hidden = !removed;
    get('notice').innerHTML = removed ?
      `<span>${escape(text(removed.entry))} · ${t('off')}</span>${
        action('undo',t('undo'),icons.undo + t('undo'))
      }` : '';
    const retiring = el('.grocery.leaving');
    if (retiring) retiring.style.setProperty('--extent',retiring.scrollHeight+'px');
    renderGuide();
  }

  function repaint() {
    renderOptions();
    renderShop();
  }

  function reset() {
    clearTimeout(exitTimer);
    moving = null;
    removed = null;
    active = null;
    entries = [item('bread'),item('milk')];
    starter = true;
    query = input.value = needle;
    actionKey = 'instructions';
    repaint();
    say('');
  }

  function reveal(node) {
    const rect = node.getBoundingClientRect();
    if (rect.top < 0 || rect.bottom > innerHeight) node.scrollIntoView({block:'nearest'});
  }

  function focus(node) {
    node.focus({preventScroll:true});
    reveal(node);
  }

  function clearError() {
    const field = dialog.querySelector('[aria-invalid]');
    if (!field) return;
    field.removeAttribute('aria-invalid');
    field.removeAttribute('aria-describedby');
    get('error').textContent = '';
  }

  function edit(entry) {
    if (!entry || dialog.open) return;
    editing = entry.id;
    get('name').value = text(entry);
    get('count').value = entry.count;
    get('note').value = note(entry);
    clearError();
    dialog.showModal();
    dialog.scrollTop = 0;
  }

  function save() {
    const entry = byId(editing);
    if (!entry) return;
    const name = get('name').value.trim();
    const amount = get('count').value.trim();
    const count = /^\d{1,2}$/.test(amount) ? Number(amount) : 0;
    const detail = get('note').value.trim();
    const conflict = findMatch(name);
    const problem = !name ? ['invalid','name'] :
      conflict && conflict !== entry ? ['duplicate','name'] :
      count < 1 || count > 99 ? ['qtyInvalid','count'] : null;
    clearError();
    if (problem) {
      const field = get(problem[1]);
      get('error').textContent = t(problem[0]);
      field.setAttribute('aria-invalid','true');
      field.setAttribute('aria-describedby','error');
      focus(field);
      get('error').scrollIntoView({block:'nearest'});
      return;
    }
    if (name !== text(entry)) {
      entry.name = name;
      entry.kind = findKind(name);
    }
    entry.detail = detail;
    entry.count = count;
    if (removed && matches(removed.entry,name)) removed = null;
    dialog.close();
    starter = false;
    query = input.value = '';
    active = entry.id;
    actionKey = 'together';
    repaint();
    focus(el('.change'));
    say(t('saved') + ' · ' + title(entry));
  }

  function arrive(line) {
    if (reduce.matches) return;
    line.style.setProperty('--extent',line.scrollHeight + 1 + 'px');
    line.classList.add('arrival');
    line.addEventListener('animationend',() => line.classList.remove('arrival'),{once:true});
  }

  function add(candidate) {
    if (!candidate) return;
    if (candidate.id) {
      edit(byId(candidate.id));
      return;
    }
    const duplicate = findMatch(text(candidate));
    if (duplicate) {
      edit(duplicate);
      return;
    }
    starter = false;
    const entry = { ...candidate,id:++serial };
    if (removed && matches(removed.entry,text(entry))) removed = null;
    entries.splice(1,0,entry);
    active = entry.id;
    actionKey = 'together';
    query = input.value = '';
    repaint();
    const line = el('.fresh');
    const change = el('.change');
    // Keep the focused edit button in view when the two lists stack.
    if (line.getBoundingClientRect().bottom - change.getBoundingClientRect().top > innerHeight) {
      focus(line.querySelector('.name'));
    } else {
      focus(change);
      reveal(line);
    }
    arrive(line);
    say(title(entry) + ' · ' + t('selected'));
  }

  function adjust(by) {
    const entry = byId(active);
    if (!entry || entry.count + by < 1 || entry.count + by > 99) return;
    entry.count += by;
    repaint();
    const key = by > 0 ? 'more' : 'less';
    const target = el('[data-do="' + key + '"]');
    focus(target.disabled ? el('.counter button:enabled') : target);
    say(title(entry));
  }

  function tick(entry) {
    if (!entry) return;
    clearTimeout(exitTimer);
    const index = entries.indexOf(entry);
    entries.splice(index,1);
    if (starter) query = input.value = '';
    starter = false;
    removed = {entry,index};
    if (active === entry.id) active = null;
    moving = reduce.matches ? null : entry.id;
    actionKey = 'checked';
    repaint();
    focus(el('[data-do="undo"]'));
    say(t('off') + ' · ' + title(entry));
    if (moving) {
      const row = el('.grocery.leaving');
      const finish = () => {
        if (moving !== entry.id) return;
        moving = null;
        el('.grocery.leaving')?.remove();
        if (!entries.length) {
          const restoreFocus = document.activeElement === el('[data-do="undo"]');
          renderShop();
          if (restoreFocus) el('[data-do="undo"]').focus({preventScroll:true});
        }
      };
      row.addEventListener('animationend',event => {
        if (event.target === row) finish();
      });
      exitTimer = setTimeout(finish,550);
    }
  }

  function undo() {
    if (!removed) return;
    clearTimeout(exitTimer);
    const { entry, index } = removed;
    entries.splice(index,0,entry);
    active = entry.id;
    removed = moving = null;
    actionKey = 'together';
    repaint();
    const line = el('[data-row="' + entry.id + '"]');
    focus(line.querySelector('.market-check'));
    arrive(line);
    say(t('restore') + ' · ' + title(entry));
  }

  function language() {
    document.title = t('title');
    document.documentElement.lang = lang();
    for (const tag of document.querySelectorAll('[data-text]')) tag.textContent = t(tag.dataset.text);
    get('lang').textContent = de ? 'EN' : 'DE';
    get('lang').setAttribute('aria-label',de ? 'English' : 'Deutsch');
    get('lang').lang = de ? 'en' : 'de';
    el('.scene').setAttribute('aria-label',t('artwork'));
    input.placeholder = t('addFieldHint');
    input.setAttribute('aria-label',t('addFieldHint'));
    get('clear').setAttribute('aria-label',t('clearInput'));
    get('exit').setAttribute('aria-label',t('cancel'));
    get('reset').innerHTML = icons.replay + t('restart');
    const open = [...document.querySelectorAll('details')].map(node => node.open);
    get('more').innerHTML = study.copy.questionsList.map(([question,answer],i) =>
      `<details ${open[i] ? 'open' : ''}><summary>${local(question)}${icons.expand_more}</summary>
       <p>${local(answer)}</p></details>`).join('');
    say('');
  }

  el('picture source').srcset = study.compact;
  el('picture img').src = study.mark;
  el('footer img').src = study.compact;
  el('.path').innerHTML = icons.arrow_forward;
  el('.down').innerHTML = get('exit').innerHTML = icons.expand_more;
  get('clear').innerHTML = icons.close;
  for (const tag of document.querySelectorAll('[data-art]')) tag.src = src(tag.dataset.art);
  dialog.addEventListener('input',event => {
    if (event.target.hasAttribute('aria-invalid')) clearError();
  });
  el('form').addEventListener('submit', event => {event.preventDefault(); save();});
  get('exit').onclick = get('cancel').onclick = () => dialog.close();
  get('lang').onclick = () => { de = !de; language(); repaint(); };
  get('reset').onclick = () => {
    reset();
    focus(get('example'));
    get('example').scrollIntoView({block:'start'});
  };
  input.addEventListener('focus',() => {
    if (starter) input.select();
  });
  input.addEventListener('click',() => {
    if (starter) input.select();
  });
  get('clear').onclick = () => {
    starter = false;
    query = input.value = '';
    active = null;
    renderGuide();
    renderOptions();
    focus(input);
  };
  input.addEventListener('input', () => {
    starter = false;
    active = null;
    query = input.value;
    renderGuide();
    renderOptions();
  });
  input.addEventListener('keydown', event => {
    if (event.isComposing) return;
    if (event.key === 'Enter' && query.trim()) {
      event.preventDefault();
      add(options[0]);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      get('clear').click();
    } else if (event.key === 'ArrowDown' && el('#options .pick')) {
      event.preventDefault();
      focus(el('#options .pick'));
    }
  });
  get('options').addEventListener('keydown', event => {
    if (!event.target.classList.contains('pick')) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const direction = event.key === 'ArrowDown' ? 'nextElementSibling' : 'previousElementSibling';
      focus(event.target[direction]?.matches('.pick') ? event.target[direction] : input);
    }
  });
  el('.pair').addEventListener('click', event => {
    const button = event.target.closest('button[data-do]');
    if (!button || button.disabled) return;
    const [key,id] = button.dataset.do.split(':');
    switch (key) {
      case 'more': adjust(1); break;
      case 'less': adjust(-1); break;
      case 'pick': add(options[Number(id)]); break;
      case 'edit': edit(byId(Number(id))); break;
      case 'tick': tick(byId(Number(id))); break;
      case 'undo': undo(); break;
    }
  });
  language();
  reset();
  document.body.dataset.ready = '';
})();
