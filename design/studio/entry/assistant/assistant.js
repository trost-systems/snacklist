// An isolated review. Nothing leaves this document, including the example chat.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const phone = $('phone');
  const stage = $('stage');
  const params = new URLSearchParams(location.search);
  const { images, versions, frames, strings } = study;
  let de = params.get('lang') === 'de';
  const t = (en, german) => de ? german : en;
  let palette = Math.max(0, versions.findIndex(([name, light]) =>
    name === params.get('theme') && light === (params.get('mode') || 'light')));
  let view;
  let sample;
  let state;
  const paths = {
    back: 'M20 12H4m7-7-7 7 7 7',
    next: 'm9 6 6 6-6 6',
    arrow: 'M4 12h16m-7-7 7 7-7 7',
    jump: 'M6 18 18 6M8 6h10v10',
    down: 'm6 9 6 6 6-6',
    close: 'M6 6l12 12M6 18 18 6',
    check: 'M4 12l5 5L20 6',
    tick: 'M21 12a9 9 0 1 1-9-9q2 0 3 .5M8 11l4 4 9-10',
    more: 'M4 6h16M4 12h16M4 18h16',
    people: 'M14 20v-1a6 6 0 0 0-12 0v1M11.5 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0ZM16 4a3.5 3.5 0 0 1 0 7m1 3a6 6 0 0 1 5 6',
    plus: 'M4 12h16M12 4v16',
    edit: 'M4 15 16 3l5 5L9 20l-6 1Zm10-10 5 5',
    list: 'M10 6h11M10 12h11M10 18h11M3 5.5l1 1 2-2M3 11.5l1 1 2-2M3 17.5l1 1 2-2',
    chain: 'm10 14 4-4M7 12l-2 2a4 4 0 0 0 6 6l2-2M17 12l2-2a4 4 0 0 0-6-6l-2 2',
    chat: 'M3 5q0-2 2-2h14q2 0 2 2v10q0 2-2 2H9l-6 4m0 0V5m4 3h10M7 12h6',
    restart: 'M4 10a8.5 8.5 0 1 1 1 7M4 4v6h6',
  };
  const names = {
    oil: ['Olive oil', 'Olivenöl'], tomatoes: ['Tomatoes', 'Tomaten'],
    cheese: ['Mozzarella', 'Mozzarella'], basil: ['Basil', 'Basilikum'],
    dough: ['Pizza dough', 'Pizzateig'], bread: ['Bread', 'Brot'], milk: ['Milk', 'Milch'],
  };
  const icon = key => '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="' + paths[key] + '"/></svg>';
  const picture = (key, cls = 'food') =>
    '<img class="' + cls + '" src="' + images[key] + '" draggable="false" alt="">';
  const escape = value => String(value).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const button = (action, label, cls = '', opts = '') =>
    '<button type="button" class="' + cls + '" data-do="' + action + '" ' + opts + '>' + label + '</button>';
  const pressed = value => 'aria-pressed="' + value + '"';
  const primary = (action, text, attrs) => button(action, text, 'primary', attrs);
  const link = (action, text) => button(action, text, 'link');
  const tap = (action, symbol, label) =>
    button(action, icon(symbol), 'round', 'aria-label="' + escape(label) + '" title="' + escape(label) + '"');
  const status = label => '<div class="status">' + icon('tick') + label + '</div>';
  const nextRow = (action, symbol, title, detail = '') => button(action,
    icon(symbol) + '<span>' + title + (detail ? '<small>' + detail + '</small>' : '') + '</span>' +
    icon('next'), 'row');
  const copy = key => t(...study.messages[key]).replace(/\{(?:client|name)\}/g, 'Example AI');
  const defaultNames = {
    home: ['Groceries', 'Einkaufsliste'], cabin: ['Cabin trip', 'Hüttenwochenende'],
    gifts: ['Gifts', 'Geschenke'], later: ['Shared dinner', 'Kochabend'],
  };
  const shared = id => id === 'cabin' || id === 'later';
  const audience = id => {
    const label = shared(id) ? t('3 people', '3 Personen') : copy('flatPrivate');
    const choices = view === 'destinations' ? allowed() : allIds();
    const duplicate = choices.some(key => id !== key && shared(id) === shared(key) &&
      titleOf(id).toLowerCase() === titleOf(key).toLowerCase());
    return duplicate ? label + ' · ' + id : label;
  };
  const titleOf = id => state.titles[id] ?? t(...defaultNames[id]);
  const listName = (id = state.list) => escape(titleOf(id));
  const allIds = () => Object.keys(state.rows);
  const scope = () => state.all ? 'all' : state.create ? 'create' : 'selected';
  const chosen = () => allIds().filter(id => state.all || state.selected.includes(id));
  // The granted IDs are a snapshot. Only the explicit "all" choice follows
  // new memberships. Each private list created by this assistant joins its grant.
  const allowed = () => !state.grant ? [] : state.grant.mode === 'all' ? allIds() : [...state.grant.ids];
  const canCreate = () => state.grant && state.grant.mode !== 'selected';
  const description = mode => copy({ selected: 'agentReviewOnly', create: 'agentReviewCreate', all: 'agentReviewAll' }[mode]);
  const permissionTitle = mode => copy({ selected: 'agentSelected', create: 'agentCreate', all: 'agentAll' }[mode]);
  const toggle = (values, id) => values.includes(id) ? values.filter(key => key !== id) : [...values, id];
  const product = id => names[id] ? t(...names[id]) : state.custom[id];
  const ingredients = () => ['tomatoes', state.pizza ? 'dough' : 'oil', 'cheese', 'basil'];
  const missing = () => ingredients().filter(id => state.making || !state.rows[state.connected].includes(id));
  const pending = () => missing().filter(id => !state.skip.includes(id));
  const joined = ids => new Intl.ListFormat(de ? 'de' : 'en').format(ids.map(id => de ? product(id) : product(id).toLowerCase()));
  const count = n => t(n + (n === 1 ? ' item' : ' items'), n + ' Artikel');
  const active = () => copy('agentActive');
  const cancel = () => t('Cancel', 'Abbrechen');
  const moreText = () => t('More', 'Mehr');
  const accessText = () => t('Integrations & Access', 'Integrationen & Zugänge');
  const connectText = () => copy('agentSetupTitle');
  const freshGrant = () => {
    state.selected = allIds().length === 1 ? allIds() : [];
    state.all = false;
    state.create = true;
  };
  const reset = (which = 'several') => {
    sample = which;
    const multi = which === 'several';
    const linked = which === 'linked';
    state = {
      list: 'home', connected: linked ? 'home' : null,
      grant: linked ? { mode: 'selected', ids: ['home'] } : null,
      rows: { home: ['tomatoes', 'oil'], ...(multi && { cabin: ['cheese', 'bread'], gifts: ['milk'] }) },
      paid: which !== 'waiting' && which !== 'plans',
      waiting: which === 'waiting', notice: true, lifetime: false,
      titles: {}, draft: '', making: false, custom: {}, input: '', skip: [], pizza: false,
      undo: null, added: [], folded: {}, returnTo: 'list', method: 'setup',
    };
    freshGrant();
    show(which === 'plans' ? 'plans' : state.waiting || linked ? 'list' : multi ? 'request' : 'setup');
  };


  // Captured at 358 logical pixels. Use the actual Flutter hit rectangles.
  function plans() {
    const data = frames[versions[palette].join('')];
    const hit = (action, key, label) => {
      const [x, y, w, h] = data.regions[key];
      return button(action, '', 'hit', 'aria-label="' + label + '" style="left:' + x / 358 * 100 +
        '%;top:' + y / 699 * 100 + '%;width:' + w / 358 * 100 + '%;height:' + h / 699 * 100 + '%"');
    };
    const life = state.lifetime;
    const buy = life ? strings.premiumBuyLifetimeShort : strings.premiumBuyYearlyShort;
    return '<div class="plan-frame"><img alt="Snacklist Premium · Yearly 24,99 €, Lifetime 149,99 €" src="' +
      (life ? data.life : data.plans) + '">' +
      hit('free', life ? 'lifeBack' : 'offerBack', t('Back to my list', 'Zurück zur Liste')) +
      hit('switch', life ? 'annual' : 'lifetime', life ? 'Yearly' : 'Lifetime') +
      hit('buy', life ? 'buyLifetime' : 'buyYearly', t('Simulate ', 'Simulieren · ') + buy +
        (life ? ' · 149,99 €' : ' · 24,99 €')) + '</div>';
  }

  function header(title, action = 'back') {
    return '<header class="cap">' +
      (action ? tap(action, 'back', t('Back', 'Zurück')) : '') +
      '<strong>' + title + '</strong>' + picture(versions[palette][0], 'buddy') + '</header>';
  }
  const screen = (heading, body, footer = '') => heading + '<div class="scroll"><div class="inner">' +
    body + '</div></div>' + (footer ? '<footer>' + footer + '</footer>' : '');
  function setup() {
    const step = (n, title, copy) => '<li><span class="num">' + n + '</span><div><b>' + title +
      '</b><p>' + copy + '</p></div></li>';
    return screen(header('Snacklist Premium'),
      '<div class="hero">' + study.connection + '</div>' + status(active()) +
      '<h1>' + connectText() + '</h1><ol>' +
      step(1, copy('agentStartTitle'), copy('agentStartBody')) +
      step(2, copy('agentChooseTitle'), copy('agentChooseBody')) +
      '</ol>', primary('request', t('Open Example AI', 'Example AI öffnen') + icon('jump')) +
      link('manual', copy('agentOther')));
  }
  function manual() {
    return screen(header(t('Other assistants', 'Andere Assistenten')),
      '<h1>' + t('Start in your AI app', 'Öffne deine KI-App') + '</h1><p class="lead">' +
      t('Look for Snacklist in its apps or connectors. Choose Connect and sign in to Snacklist.',
        'Suche unter Apps oder Konnektoren nach Snacklist. Wähle „Verbinden“ und melde dich bei Snacklist an.') +
      '</p><details class="address"><summary>' + t('Need a server address?', 'Serveradresse benötigt?') +
      '</summary><p>' + t('If your assistant supports a custom MCP server, use this address.',
        'Unterstützt dein Assistent eigene MCP-Server? Verwende diese Adresse.') +
      '</p><code>https://mcp.snacklist.app</code></details>' +
      '<p class="lead">' +
      copy('agentDirectoryHelp') +
      '</p>', primary('request', t('Preview an access request', 'Freigabe ausprobieren')) +
      link('list', t('Back to my list', 'Zurück zu meiner Liste')));
  }
  function identity() {
    return '<div class="recipient"><strong class="issuer">Example AI</strong>' +
      '<p class="muted">https://assistant.example<br>' + t('Signed in as ', 'Angemeldet als ') +
      'mia@example.com</p></div>';
  }
  const accessLine = id => '<div class="access-name">' + icon(shared(id) ? 'people' : 'list') +
    '<span>' + listName(id) + (shared(id) ? ' · ' + audience(id) : '') + '</span></div>';
  function request() {
    const option = (action, label, on) => button(action, '<span>' + label + '</span><i></i>', 'permission mode',
      'role="radio" aria-checked="' + on + '" tabindex="' + (on ? 0 : -1) + '"');
    const box = (action, label, detail, on) => button(action,
      '<span>' + label + '<small>' + detail + '</small></span><i>' + icon('check') + '</i>', 'permission pick',
      'role="checkbox" aria-checked="' + on + '"');
    const lists = allIds().map(id => box('choose-' + id, listName(id), audience(id), state.selected.includes(id))).join('');
    const choices = '<div role="radiogroup" aria-label="' + copy('agentAccess') + '">' +
      option('selected-only', copy('agentChoose'), !state.all) + option('all', copy('agentAll'), state.all) + '</div>';
    const creation = '<div class="creation">' +
      box('create', copy('agentCreatePrivate'), copy('agentCreateHint'), state.create) + '</div>';
    const creationFirst = allIds().length > 3 || stage.clientHeight < 640 || phone.clientWidth < 330;
    const content = state.all ?
      '<p class="scope">' + copy('agentFuture') + '</p><h2>' + copy('agentAllNow') + '</h2>' +
      allIds().map(accessLine).join('') :
      (creationFirst ? creation : '') + '<small class="muted">' + copy('agentChooseHelp') + '</small>' + lists +
      (creationFirst ? '' : creation);
    return screen(header(copy('agentAccess'), null), identity() + choices +
      '<div class="scope-options">' + content + '</div>',
      link('deny', copy('consentDeny')) + primary('review', copy('agentReview'), chosen().length ? '' : 'disabled'));
  }
  function review() {
    const features = ['agentItems', 'agentManage', 'scopeOpenid', 'scopeEmail', 'scopeProfile', 'scopeOfflineAccess'];
    return screen(header(copy('consentTitle')), identity() + '<h2>' + permissionTitle(scope()) +
      '</h2><p class="scope">' + description(scope()) + '</p>' + chosen().map(accessLine).join('') +
      '<h2>' + copy('appCanTitle') + '</h2>' + features.map(key =>
        '<div class="right">' + icon('check') + '<span>' + copy(key) + '</span></div>').join('') +
      '<p class="privacy">' + copy('agentRecipient') + '</p><div class="decision">' +
      link('deny', copy('consentDeny')) + primary('allow', copy('consentAllow')) + '</div>');
  }

  function destination() {
    const ids = allowed();
    const list = state.connected;
    if (!ids.includes(list)) throw Error('This list has no grant.');
    return button('destinations', icon('list') + '<span>' + listName(list) + '</span>' + icon('down'),
      'destination', 'aria-label="' + t('Manage lists', 'Listen verwalten') + ' · ' + listName(list) + '"');
  }
  const newLabel = () => t('New private list', 'Neue private Liste');
  const renameLabel = () => t('Rename list', 'Liste umbenennen');
  function destinations(shopping = false) {
    const heading = shopping ? t('Your lists', 'Deine Listen') : t('Lists in Example AI', 'Listen in Example AI');
    const ids = shopping ? allIds() : allowed();
    const activeId = shopping ? state.list : state.connected;
    const choices = ids.map(id => button((shopping ? 'shop-' : 'target-') + id,
      icon(shared(id) ? 'people' : 'list') + '<span>' + listName(id) + '<small>' + audience(id) +
      ' · ' + count(state.rows[id].length) + '</small></span>' + (activeId === id ? icon('check') : ''), 'row',
      pressed(id === activeId))).join('');
    const manage = !shopping ? '<div class="manage">' +
      (canCreate() ? nextRow('new-list', 'plus', newLabel()) : '') +
      (activeId && !shared(activeId) ? nextRow('rename', 'edit', renameLabel(), listName(activeId)) : '') +
      nextRow('access','chain', accessText()) + '</div>' : '';
    const help = !shopping && state.needsTarget ? '<p class="lead">' +
      t('Which list should I use for dinner?', 'Welche Liste soll ich fürs Abendessen nehmen?') + '</p>' : '';
    return screen(header(heading), help + choices + manage);
  }

  function editTitle() {
    const making = view === 'new';
    const headline = making ? newLabel() : renameLabel();
    const hint = making ? t('Example AI can use this private list. Your usual shopping list stays the default.',
      'Example AI kann diese private Liste nutzen. Deine Einkaufsliste bleibt die Standardliste.') :
      t('Rename “' + listName(state.connected) + '” in Snacklist. The items and permissions will stay the same.',
        'Benenne „' + listName(state.connected) + '“ in Snacklist um. Artikel und Freigaben bleiben erhalten.');
    const form = '<form id="title-form"><label for="title-field">' + t('List name', 'Listenname') +
      '</label><input id="title-field" required maxlength="60" autocomplete="off" value="' + escape(state.draft) +
      '"></form>';
    const description = making ? '<div class="dish">' + ingredients().map(id => picture(id)).join('') + '</div>' +
      '<h2>' + (state.pizza ? 'Pizza Margherita' : t('Caprese salad', 'Caprese-Salat')) + '</h2>' : '';
    return screen(header(headline), description + form + '<p class="lead">' + hint + '</p>',
      primary('submit-name', making ? t('Review groceries', 'Artikel prüfen') : renameLabel(), validTitle() ? '' : 'disabled') +
      link('back', cancel()));
  }
  const validTitle = () => state.draft.trim() && (view === 'new' || state.draft.trim() !== titleOf(state.connected));
  function startName(making) {
    if (making ? !canCreate() : !state.connected || shared(state.connected)) return;
    state.making = making;
    state.draft = making ? state.pizza ? t('Pizza night', 'Pizzaabend') :
      t('Dinner with friends', 'Essen mit Freunden') : titleOf(state.connected);
    state.previous = view;
    show(making ? 'new' : 'rename');
  }
  function submitName() {
    if (!validTitle() || (view === 'rename' && !allowed().includes(state.connected))) return;
    state.draft = state.draft.trim();
    if (view === 'new' && canCreate()) {
      state.skip = [];
      return show('reply');
    }
    if (view === 'rename' && !shared(state.connected)) {
      state.titles[state.connected] = state.draft;
      state.renamed = true;
      show('chat');
    }
  }

  function chat(reply) {
    const name = state.making ? escape(state.draft) : listName(state.connected);
    const top = '<header class="cap chat-cap">' + tap('list', 'back', copy('agentBackToList')) +
      '<strong>' + icon('chat') + 'Example AI</strong><small>' + t('Demo', 'Beispiel') + '</small></header>';
    const scope = reply ?
      '<div class="connected">' + icon('list') + (state.making ? newLabel() : t('List', 'Liste')) +
        ' · <b>' + name + '</b></div>' :
      (state.renamed ? status(t('List renamed', 'Liste umbenannt')) : '') + destination();
    const question = state.making ?
      t('Create a private list called “' + name + '” for ' + (state.pizza ? 'a Margherita.' : 'a caprese salad.'),
        'Erstelle eine private Liste „' + name + '“ für ' + (state.pizza ? 'eine Margherita.' : 'einen Caprese-Salat.')) :
      state.pizza ?
        t('Pizza tonight. Check “' + name + '” and tell me what’s missing for a Margherita.',
          'Heute gibt’s Pizza. Was fehlt auf „' + name + '“ für eine Margherita?') :
        t('We have salt. Check “' + name + '” and tell me what’s missing for a caprese salad.',
          'Salz haben wir. Was fehlt auf „' + name + '“ für einen Caprese-Salat?');
    const message = '<p class="message">' + question + '</p>';
    if (!reply) {
      return screen(top, scope + '<div class="dish">' +
        ingredients().map(id => picture(id)).join('') + '</div><h1>' +
        t('What’s for dinner?', 'Was gibt’s heute?') + '</h1><div class="meals">' +
        button('caprese', t('Caprese salad', 'Caprese-Salat'), '', pressed(!state.pizza)) +
        button('pizza', 'Pizza Margherita', '', pressed(state.pizza)) + '</div>' +
        '<small class="muted">' + t('Try this message', 'Probier diese Nachricht') + '</small>' + message,
        primary('ask', t('Send example', 'Beispiel senden') + icon('arrow')) +
        (canCreate() ? link('new-list', icon('plus') + newLabel()) : link('access', accessText())));
    }
    const have = ingredients().filter(id => !missing().includes(id));
    const details = have.length ? '<p class="muted">' + t('Already on the list', 'Schon auf der Liste') + ' · ' + joined(have) + '.</p>' : '';
    const n = pending().length;
    const proposal = missing().map(id => button('ingredient-' + id,
      picture(id) + '<span>' + product(id) + '</span><i>' + icon('check') + '</i>', 'ingredient', pressed(pending().includes(id)))).join('');
    const heading = state.making ? t('For the new list', 'Für die neue Liste') : missing().length ?
      t('What’s missing', 'Das fehlt noch') : t('You have everything', 'Du hast schon alles');
    const action = state.making && !n ? t('Create empty list', 'Leere Liste erstellen') :
      state.making ? t('Create list · ' + count(n), 'Liste erstellen · ' + count(n)) :
      t('Add ' + count(n), n + ' Artikel hinzufügen');
    const change = state.making ? link('back', t('Edit name', 'Name ändern')) :
      link('chat', t('Change meal', 'Gericht ändern'));
    return screen(top, scope + message +
      '<div class="working" aria-hidden="true"><i></i><i></i><i></i></div><div class="response"><h2>' +
      heading + '</h2>' + details + proposal +
      (missing().length ? '<small class="muted">' + t('Deselect anything you have at home.', 'Was du zu Hause hast, kannst du abwählen.') + '</small>' : '') + '</div>',
      (n || state.making ? primary('add', action) : primary('list', copy('agentBackToList'))) + change);
  }

  function nav() {
    return '<nav>' + button('list', icon('list') + t('List', 'Liste'), '', pressed(view === 'list')) +
      button('more', icon('more') + moreText(), '', pressed(view === 'more')) + '</nav>';
  }
  function prompt() {
    if (!state.notice || state.list !== 'home') return '';
    const waiting = state.waiting;
    const linked = Boolean(state.connected);
    const title = waiting ? t('Checking your purchase', 'Kauf wird geprüft') :
      linked ? t('Example AI is connected', 'Example AI ist verbunden') : active();
    const text = waiting ? t('Keep shopping while we confirm your purchase.', 'Du kannst in der Zwischenzeit weiter einkaufen.') :
      linked ? t('Try planning dinner in your chat.', 'Plane dein Abendessen im Chat.') :
      t('Let your assistant add groceries from chat.', 'Lass deinen Assistenten im Chat Artikel hinzufügen.');
    return '<section class="invite">' + tap('dismiss', 'close', t('Dismiss', 'Schließen')) +
      '<h2>' + title + '</h2><p>' + text + '</p>' +
      (waiting ? '' : button('setup', (linked ? t('Try a message', 'Nachricht ausprobieren') :
        t('Connect an assistant', 'KI-Assistenten verbinden')) + icon('arrow'), 'inline')) + '</section>';
  }
  function shopping() {
    const list = state.list;
    const items = state.rows[list];
    const title = allIds().length > 1 ? button('switch-list', listName() + icon('down'), 'switch-list',
      'aria-label="' + t('Your lists', 'Deine Listen') + ' · ' + listName() + '"') : listName();
    const rows = items.map((id, i) => {
      const row = escape(product(id));
      return '<div class="grocery' + (state.added.includes(id) ? ' added' : '') + '" data-item="' + id + '" style="--order:' + i + '">' +
        button('tick-' + id, '<i></i>', 'checkbox', 'aria-label="' + t('Check off ', 'Abhaken · ') + row + '"') +
        picture(images[id] ? id : 'bag') + '<span>' + row + '</span></div>';
    }).join('');
    const notice = state.undo ? '<div class="notice"><span>' + escape(state.undo.label()) +
      '</span>' + button('undo', t('Undo', 'Rückgängig')) + '</div>' : '';
    const hint = t('What do you need?', 'Was brauchst du?');
    const input = '<form id="quick"><input maxlength="65" autocomplete="off" required aria-label="' + hint +
      '" placeholder="' + hint + '" value="' + escape(state.input) + '"><button aria-label="' +
      t('Add item', 'Artikel hinzufügen') + '" type="submit" ' + (state.input.trim() ? '' : 'hidden') + '>' + icon('arrow') + '</button></form>';
    const open = !state.folded[list];
    const section = items.length ? button('fold', '<b>' + t('No store', 'Ohne Laden') +
      '</b><span></span><small>' + count(items.length) + '</small>' + icon('down'),
      'category', 'aria-expanded="' + open + '"') : '<h2>' + t('Your list is empty', 'Deine Liste ist leer') + '</h2>';
    return screen(header(title, null), section + (open ? rows : '') + prompt(), notice + input + nav());
  }

  function more() {
    return screen(header(moreText(), null),
      '<h2>' + t('Your account', 'Dein Konto') + '</h2><div class="account">' +
      (state.paid ? status(active()) : state.waiting ? t('Checking your purchase', 'Kauf wird geprüft') : t('Free plan', 'Kostenlos')) +
      '<small class="muted">mia@example.com</small></div>' +
      nextRow('access','chain', accessText(), state.grant ? 'Example AI · ' + permissionTitle(state.grant.mode) :
        t('AI assistants', 'KI-Assistenten')), nav());
  }

  function access() {
    const connected = '<h2>' + t('Connected apps', 'Verbundene Apps') + '</h2>';
    const statusText = state.waiting ? t('We’re still checking your purchase. You can keep using your list.',
      'Wir prüfen deinen Kauf noch. Du kannst deine Liste weiter nutzen.') :
      t('Premium is required to connect your own AI assistant.', 'Für die Verbindung mit deiner eigenen KI brauchst du Premium.');
    if (!state.grant) {
      return screen(header(accessText()), connected +
        '<p class="lead">' + t('No assistant is connected.', 'Kein Assistent verbunden.') + '</p>' +
        (state.paid ? nextRow('setup', 'chat', connectText()) : '<p>' + statusText + '</p>'));
    }
    const mode = state.grant.mode;
    const grant = '<section class="grant"><strong>Example AI</strong><h2>' +
      permissionTitle(mode) + '</h2>' +
      allowed().map(accessLine).join('') + '<small>' + copy({ selected:'agentOnlyHelp', create:'agentCreateHelp', all:'agentAllHelp' }[mode]) +
      '</small></section>';
    return screen(header(accessText()), connected + grant +
      nextRow('setup', 'chat', t('Try a message', 'Nachricht ausprobieren')) +
      '<p class="privacy">' + copy('agentReconnect') + '</p>' +
      button('confirm-disconnect', t('Disconnect Example AI', 'Example AI trennen'), 'danger'));
  }
  function disconnect() {
    return screen(header(accessText()), '<h1>' + t('Disconnect Example AI?', 'Example AI trennen?') +
      '</h1><p class="lead">' + copy('agentDisconnectBody') + '</p>',
      button('disconnect', t('Disconnect', 'Trennen'), 'danger') + link('access', cancel()));
  }

  function denied() {
    return screen(header('Snacklist Premium'), '<div class="hero">' + study.connection + '</div>' +
      '<h1>' + t('Nothing was shared', 'Nichts freigegeben') + '</h1><p class="lead">' +
      t('Premium is active. You can connect later in More → Integrations & Access.',
        'Premium ist aktiv. Du kannst die Verbindung später unter Mehr → Integrationen & Zugänge einrichten.') +
      '</p>', primary('list', t('Back to my list', 'Zurück zur Liste')) +
      link('setup', t('Try again', 'Erneut versuchen')));
  }

  function instructions() {
    if (view === 'plans') return t(
      'Try Yearly or Lifetime. Each plan shows its price once. The purchase button simulates checkout. No charge.',
      'Das sind die neuen englischen Flutter-Ansichten. Wechsle den Tarif oder simuliere über den Kaufbutton einen Kauf.');
    if (state.waiting) return t('The store has replied. Snacklist has yet to confirm Premium. Try adding bread while you wait.',
      'Der Store hat geantwortet. Snacklist prüft den Kauf noch. Setze in der Zwischenzeit Brot auf die Liste.');
    if (!state.paid) return t('You left without buying. The two groceries stayed on the list.',
      'Du hast nichts gekauft. Deine Artikel bleiben auf der Liste.');
    if (view === 'request') return t(
      'Pick one or more lists. Turning off “Create private lists” keeps the assistant on just those lists. Selecting every row still excludes lists you join later.',
      'Wähle eine oder mehrere Listen. Deaktiviere „Private Listen erstellen“, um nur diese freizugeben. Auch alle Häkchen zusammen geben keine künftigen Listen frei.');
    if (view === 'review') return t('Check the names and the scope. Go back to change either. Only “Allow” connects the assistant.',
      'Prüfe die Namen und Rechte. Über den Pfeil kannst du beides ändern. Erst „Erlauben“ verbindet die KI.');
    if (view === 'new') return t('Name a private list for this meal. You’ll see all four groceries before creating it.',
      'Gib der privaten Liste einen Namen. Du kannst alle vier Zutaten vor dem Erstellen prüfen.');
    if (view === 'rename') return t('Rename the selected list. The assistant has no tool to delete the list or invite people.',
      'Benenne die gewählte Liste um. Die KI kann keine Liste löschen oder Leute einladen.');
    if (view === 'destinations' && state.needsTarget && !canCreate()) return t(
      'Only the lists you approved are here. Pick one to plan dinner. Creating new lists is off.',
      'Hier stehen nur die freigegebenen Listen. Wähle eine für das Essen. Neue Listen sind deaktiviert.');
    if (view === 'destinations' && state.needsTarget) return t(
      'Several lists are connected. Choose one before the assistant adds anything, or start a new one if you allowed creation.',
      'Mehrere Listen sind freigegeben. Wähle eine für das Essen oder erstelle eine neue, wenn du das erlaubt hast.');
    if (view === 'destinations') return t('Choose a list for dinner, or rename a list you manage. In this example you’re a member of the shared lists.',
      'Wähle eine Liste fürs Abendessen oder benenne eine Liste um, die du verwaltest. In den geteilten Listen bist du hier Mitglied.');
    if (view === 'lists') return t('You are in Snacklist. This includes your unshared lists, too.',
      'In Snacklist siehst du auch die Listen, die du nicht mit der KI teilst.');
    if (view === 'chat') return canCreate() ? t(
      'Plan dinner on a connected list or start a new private one. Tap the list name to change the destination or rename your list.',
      'Plane das Essen auf einer freigegebenen oder einer neuen privaten Liste. Tippe auf den Titel zum Wechseln oder Umbenennen.') :
      t('Tap the name to see just the approved lists. Try adding dinner to one of them. Creating lists is off.',
        'Tippe oben auf den Namen. Nur freigegebene Listen stehen zur Auswahl. Neue Listen sind deaktiviert.');
    if (view === 'reply') return state.making ? t('The assistant can create and fill a private list in one action. Uncheck anything you already have.',
      'Die KI kann eine private Liste in einem Schritt erstellen und befüllen. Wähle ab, was du schon hast.') :
      t('The assistant checked the chosen list. Only the missing ingredients are proposed.',
        'Die KI hat die gewählte Liste geprüft. Sie schlägt nur fehlende Zutaten vor.');
    if (view === 'denied') return t('Declining never removes Premium. Try connecting later from More.',
      'Du behältst Premium. Probiere die Verbindung später über „Mehr“.');
    if (view === 'manual') return t('Use the server address only if your assistant asks for it. In this example you can preview the next step.',
      'Nutze die Serveradresse, falls die KI danach fragt. Hier kannst du die nächste Ansicht ausprobieren.');
    if (view === 'disconnect') return t('Only the connection ends. Your lists and their items stay put.',
      'Nur die Verbindung endet. Alle Listen und Artikel bleiben erhalten.');
    if (view === 'access' && state.grant) return t('See what the assistant can use right now. To change the scope, disconnect and reconnect.',
      'Hier siehst du die aktuellen Rechte. Trenne und verbinde die KI erneut, um sie zu ändern.');
    if (state.grant) return view === 'list' && state.undo?.created ?
      t('The new list is private and the original stays your default. Undo removes just the groceries. See the updated grant under More.',
        'Die neue Liste ist privat, deine Standardliste bleibt gleich. Rückgängig entfernt nur die Artikel. Unter Mehr findest du die Freigabe.') :
      t('Use More → Integrations & Access to review this connection or return to chat.',
        'Unter Mehr → Integrationen & Zugänge kannst du die Verbindung prüfen oder zum Chat zurückkehren.');
    if (view === 'more' || view === 'access' || view === 'list' && !state.notice) return t(
      'You can come back to this from More → Integrations & Access. No need to see the offer again.',
      'Über Mehr → Integrationen & Zugänge findest du die Einrichtung wieder. Kein erneutes Angebot.');
    if (sample === 'waiting' && view === 'list') return t(
      'Confirmed. Your list stayed open. You can connect whenever you’re ready.',
      'Bestätigt. Deine Liste bleibt offen. Du kannst deinen Assistenten verbinden, wenn es dir passt.');
    return t('Premium is active. Try connecting your assistant and adding the missing ingredients for a caprese salad.',
      'Premium ist aktiv. Verbinde deine KI und füge die fehlenden Zutaten für einen Caprese-Salat hinzu.');
  }

  function experiment() {
    if (!state.grant || view === 'disconnect') return '';
    const joined = state.rows.later;
    const label = !joined ? t('Join a shared list', 'Geteilter Liste beitreten') :
      t('Check access', 'Zugriff prüfen');
    const explanation = !joined ? t('What if someone invites you tomorrow?', 'Was passiert bei einer Einladung morgen?') :
      allowed().includes('later') ? t('“Shared dinner” is now visible to Example AI.', 'Example AI sieht jetzt „Kochabend“.') :
        t('“Shared dinner” is in Snacklist. Example AI can’t see it.', '„Kochabend“ ist in Snacklist. Example AI sieht die Liste nicht.');
    const action = joined && view === 'access' ? '' : button(joined ? 'inspect' : 'join-later', label + icon('arrow'), 'confirm');
    return '<div class="experiment"><p>' + explanation + '</p>' + action + '</div>';
  }

  function studio() {
    document.documentElement.lang = de ? 'de' : 'en';
    const tabs = $('variants');
    tabs.setAttribute('aria-label', t('Start from', 'Starten mit'));
    tabs.innerHTML = button('route-a', icon('chat') + t('First setup', 'Einrichtung'), 'variant', pressed(sample === 'fresh')) +
      button('route-b', icon('list') + t('Several lists', 'Mehrere Listen'), 'variant', pressed(sample === 'several'));
    const stages = { plans: t('Before checkout', 'Vor dem Kauf'), setup: t('After checkout', 'Nach dem Kauf'),
      request: t('Who gets access?', 'Wer darf zugreifen?'), review: copy('agentReview'),
      destinations: t('Connected lists', 'Freigegebene Listen'), lists: t('All your lists', 'Alle deine Listen'),
      new: newLabel(), rename: renameLabel(), chat: t('First message', 'Erste Nachricht'),
      reply: t('Check the proposal', 'Vorschlag prüfen'), more: moreText(), access: accessText(),
      disconnect: t('Remove access', 'Zugriff beenden'), denied: t('Your choice', 'Deine Entscheidung'),
      manual: t('Another assistant', 'Andere Assistenten') };
    const title = stages[view] || (state.waiting ? t('While you wait', 'Beim Warten') :
      state.added.length ? t('Back on the list', 'Zurück auf der Liste') :
      state.grant ? t('Already connected', 'Schon verbunden') :
      !state.paid || !state.notice ? listName() : stages.setup);
    $('guide').innerHTML = '<strong>' + title + '</strong><p>' + instructions() + '</p>' +
      (state.waiting ? button('confirm', t('Simulate confirmation', 'Bestätigung simulieren') + icon('check'), 'confirm') : experiment());
    const captions = {
      fresh: t('First purchase', 'Erster Kauf'), several: t('Several lists', 'Mehrere Listen'),
      waiting: t('Slow confirmation', 'Späte Bestätigung'), linked: t('Already connected', 'Schon verbunden'),
    };
    if (sample === 'plans') captions.plans = t('View plans', 'Tarife ansehen');
    const options = Object.entries(captions).map(([id, label]) =>
      '<option value="' + id + '" ' + (id === sample ? 'selected' : '') + '>' + label + '</option>').join('');
    const themes = versions.map(([name, light], i) => '<option value="' + i + '" ' + (i === palette ? 'selected' : '') +
      '>' + name + ' · ' + (light === 'light' ? t('Light', 'Hell') : t('Dark', 'Dunkel')) + '</option>').join('');
    $('tools').innerHTML =
      '<div class="controls">' + button('plans', t('View plans', 'Tarife ansehen'), 'tool', pressed(view === 'plans')) +
      button('restart', icon('restart') + t('Restart', 'Neu starten'), 'tool') + '</div>' +
      '<label>' + t('Scenario', 'Situation') + '<select id="sample">' + options + '</select></label>' +
      '<label>' + t('List theme', 'Listendesign') + '<select id="palette">' + themes + '</select></label>' +
      '<div class="language" role="group" aria-label="' + t('Language', 'Sprache') + '">' +
      button('en', 'English', '', pressed(!de)) + button('de', 'Deutsch', '', pressed(de)) + '</div>';
    $('disclosure').textContent = t(
      'Offline prototype. Example AI is fictional. No purchase, account connection or message leaves this preview.',
      'Offline-Prototyp. Example AI ist erfunden. Kein echter Kauf, keine externe Verbindung und kein Versand.');
  }

  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rows = () => new Map([...stage.querySelectorAll('.grocery')].map(row =>
    [row.dataset.item, {row, rect:row.getBoundingClientRect()}]));

  // The message the shopper just sent is the same object on both screens.
  function deliver(before) {
    const bubble = stage.querySelector('.message');
    const offset = before.top - bubble.getBoundingClientRect().top;
    bubble.animate([{transform:'translateY(' + offset + 'px)'},{transform:'none'}],
      {duration:255, easing:'cubic-bezier(.22,.72,.24,1)'});
    const working = stage.querySelector('.working');
    const dots = working.animate([{opacity:0},{opacity:1,offset:.3},{opacity:1,offset:.76},{opacity:0}],
      {duration:270, delay:230, fill:'both'});
    dots.onfinish = () => working.remove();
    for (const el of stage.querySelectorAll('.response,footer')) {
      el.animate([{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'none'}],
        {duration:160, delay:480, easing:'ease-out',fill:'backwards'});
    }
  }

  // Undo must carry the groceries below the removed ones with it. The clones
  // are inert and stay over their previous position until the rows settle.
  function moveGroceries(before, strike) {
    const after = rows();
    const sheet = phone.getBoundingClientRect();
    const timing = {duration:235, delay:strike ? 165 : 30,
      easing:'cubic-bezier(.24,.65,.25,1)',fill:'backwards'};
    for (const [id, {row, rect}] of before) {
      const current = after.get(id);
      if (current) {
        const dy = rect.top - current.rect.top;
        if (dy) current.row.animate([{transform:'translateY(' + dy + 'px)'},{transform:'none'}], timing);
        continue;
      }
      const ghost = row.cloneNode(true);
      ghost.inert = true;
      ghost.setAttribute('aria-hidden','true');
      ghost.classList.remove('added');
      ghost.classList.add('ghost');
      Object.assign(ghost.style, {top: rect.top - sheet.top + 'px', left:rect.left - sheet.left + 'px', width:rect.width + 'px'});
      phone.append(ghost);
      if (strike) {
        ghost.querySelector('i').innerHTML = icon('check');
        ghost.classList.add('struck');
      }
      const out = ghost.animate([{opacity:1},{opacity:0,transform:'translateY(-8px)'}],
        {...timing, duration:135, fill:'both'});
      out.onfinish = () => ghost.remove();
    }
    for (const [id, {row}] of after) {
      if (!before.has(id)) row.animate([{opacity:0},{opacity:1}],{...timing,delay:125});
    }
  }

  function settle() {
    // Navigation always starts with the title in view, even if the reviewer
    // just changed a scenario from the controls underneath a compact phone.
    stage.scrollTop = 0;
    if (phone.getBoundingClientRect().top < 0) globalThis.scrollTo(0, 0);
  }

  function show(to, focus, strike = false) {
    const changed = view !== to;
    const animate = state.started && !still();
    const deliverFrom = animate && view === 'chat' && to === 'reply' ? stage.querySelector('.message').getBoundingClientRect() : null;
    const previous = animate && view === 'list' && to === 'list' && state.keepPosition ? rows() : null;
    state.keepPosition = false;
    for (const ghost of phone.querySelectorAll('.ghost')) ghost.remove();
    const scroll = stage.querySelector('.scroll')?.scrollTop || 0;
    view = to;
    const [theme, mode] = versions[palette];
    const colour = frames[theme + mode].colour;
    for (const role of ['selection', 'on-selection']) {
      $('variants').style.setProperty('--' + role, colour[role]);
    }
    phone.classList.toggle('enter', changed && Boolean(state.started));
    for (const [role, hex] of Object.entries(colour)) {
      phone.style.setProperty('--' + role, hex);
    }
    const views = { plans, setup, list: shopping, request, review, chat: () => chat(false), reply: () => chat(true),
      destinations: () => destinations(), lists: () => destinations(true), new: editTitle, rename: editTitle,
      manual, denied, more, access, disconnect };
    phone.dataset.mode = mode;
    phone.dataset.page = view;
    phone.setAttribute('aria-label', view === 'chat' || view === 'reply' ? 'Example AI' : 'Snacklist');
    stage.innerHTML = views[view]();
    if (changed || !state.started) {
      getSelection()?.removeAllRanges();
      settle();
    }
    studio();
    if (!changed && state.started && stage.querySelector('.scroll')) stage.querySelector('.scroll').scrollTop = scroll;
    const target = focus ? document.querySelector(focus) : null;
    if (target) target.focus({preventScroll: true});
    else if (changed) {
      const heading = stage.querySelector('h1,header strong') || phone;
      heading.tabIndex = -1;
      if (state.started) heading.focus({preventScroll: true});
    }
    if (deliverFrom) deliver(deliverFrom);
    else if (previous) moveGroceries(previous, strike);
    else if (animate && changed) {
      const body = stage.querySelector('.scroll');
      body?.animate([{opacity: .3, transform: 'translateY(5px)'}, {opacity: 1, transform: 'none'}],
        {duration: 180, easing: 'cubic-bezier(.2,0,0,1)'});
    }
    state.started = true;
  }

  function toList() {
    state.notice = false;
    state.making = false;
    state.renamed = false;
    state.added = [];
    show('list', '#quick input + button:not([hidden]), .checkbox, nav button');
  }
  function saveChange(items, label, added = [], created = false) {
    const id = state.list;
    state.keepPosition = true;
    const strike = items.length < state.rows[id].length;
    state.folded[id] = false;
    state.undo = { before: state.rows[id], label, created };
    state.rows[id] = items;
    state.notice = state.waiting && state.notice;
    state.added = added;
    show('list', null, strike);
    $('announce').textContent = label();
  }
  function goBack() {
    if (view === 'setup') return state.returnTo === 'access' ? show('access') : toList();
    if (view === 'request') return show(state.method);
    if (view === 'review') return show('request');
    if (view === 'lists') return show('list');
    if (view === 'destinations') return state.needsTarget ? toList() : show('chat');
    if (view === 'new' || view === 'rename') {
      state.making = false;
      return show(state.previous);
    }
    if (view === 'manual' || view === 'denied') return show('setup');
    if (view === 'reply') return show(state.making ? 'new' : 'chat');
    if (view === 'chat' || view === 'plans') return toList();
    if (view === 'access') return show('more');
    if (view === 'disconnect') return show('access');
    if (view === 'more') return show('list');
    if (view === 'list' && state.notice) toList();
  }
  function act(key) {
    const refocus = '[data-do="' + key + '"]';
    if (key.startsWith('route-')) {
      reset(key === 'route-a' ? 'fresh' : 'several');
      document.querySelector(refocus).focus({preventScroll: true});
      return;
    }
    if (key.startsWith('choose-')) {
      state.selected = toggle(state.selected, key.slice(7));
      return show('request', refocus);
    }
    if (key.startsWith('target-') && allowed().includes(key.slice(7))) {
      state.connected = key.slice(7);
      state.needsTarget = false;
      state.renamed = false;
      return show('chat');
    }
    if (key.startsWith('shop-') && allIds().includes(key.slice(5))) {
      if (state.list !== key.slice(5)) {
        state.list = key.slice(5);
        state.undo = null;
        state.input = '';
        state.added = [];
      }
      return show('list');
    }
    if (key.startsWith('ingredient-')) {
      const id = key.slice(11);
      state.skip = toggle(state.skip, id);
      return show('reply', refocus);
    }
    if (key.startsWith('tick-')) {
      const id = key.slice(5);
      const copy = () => t(product(id) + ' checked off', product(id) + ' abgehakt');
      return saveChange(state.rows[state.list].filter(item => item !== id), copy);
    }
    switch (key) {
      case 'en':
      case 'de': de = key === 'de'; return show(view, refocus);
      case 'restart': return reset(sample === 'plans' ? 'fresh' : sample);
      case 'plans': return reset('plans');
      case 'switch': state.lifetime = !state.lifetime; return show('plans', refocus);
      case 'buy':
        state.paid = true;
        sample = 'fresh';
        return show('setup');
      case 'confirm':
        state.waiting = false;
        state.paid = true;
        state.notice = true;
        return show(view);
      case 'free':
      case 'dismiss': return toList();
      case 'list':
        if (view === 'list') return;
        return view === 'more' ? show('list') : toList();
      case 'fold':
        state.folded[state.list] = !state.folded[state.list];
        return show('list', refocus);
      case 'more': return show('more');
      case 'inspect':
      case 'access':
        state.making = false;
        state.renamed = false;
        return show('access');
      case 'setup':
        state.returnTo = view === 'access' ? 'access' : 'list';
        state.undo = null;
        state.skip = [];
        return show(!state.grant ? 'setup' : state.needsTarget ? 'destinations' : 'chat');
      case 'manual': return show('manual');
      case 'request':
        if (!state.paid) return;
        state.method = view;
        freshGrant();
        return show('request');
      case 'selected-only':
      case 'all': {
        const all = key === 'all';
        if (all === state.all) return;
        state.all = all;
        show('request', refocus);
        if (!still()) {
          stage.querySelector('.scope-options').animate([{opacity: 0.25}, {opacity: 1}],
            {duration: 160, easing: 'cubic-bezier(.2,0,0,1)'});
        }
        return;
      }
      case 'create': state.create = !state.create; return show('request', refocus);
      case 'review':
        if (view === 'request' && chosen().length) return show('review');
        return;
      case 'allow':
        if (view !== 'review' || !chosen().length || !state.paid) return;
        state.grant = { ids: chosen(), mode: scope() };
        state.needsTarget = state.grant.ids.length > 1;
        state.connected = state.needsTarget ? null : state.grant.ids[0];
        state.notice = false;
        state.undo = null;
        return show(state.needsTarget ? 'destinations' : 'chat');
      case 'destinations': return show('destinations');
      case 'new-list': return startName(true);
      case 'rename': return startName(false);
      case 'submit-name': return submitName();
      case 'join-later':
        if (!state.grant || state.rows.later) return;
        state.rows.later = ['oil', 'milk'];
        return show(view);
      case 'deny': state.notice = false; return show('denied');
      case 'caprese':
      case 'pizza': state.pizza = key === 'pizza'; return show('chat', refocus);
      case 'ask': state.renamed = false; state.skip = []; return show('reply');
      case 'chat': return show('chat');
      case 'add': {
        if (view !== 'reply' || !state.grant || (!state.making && !allowed().includes(state.connected))) return;
        const ids = pending();
        const created = state.making;
        if (created) {
          if (!canCreate() || !state.draft.trim()) return;
          const id = 'new' + allIds().length;
          state.titles[id] = state.draft;
          state.rows[id] = [];
          state.grant.ids.push(id);
          state.connected = id;
          state.needsTarget = false;
          state.making = false;
        } else if (!ids.length) return;
        // An existing grant can point to a different list than the open one.
        if (state.list !== state.connected) state.input = '';
        state.list = state.connected;
        const n = ids.length;
        if (!n) {
          state.undo = null;
          return toList();
        }
        return saveChange([...ids, ...state.rows[state.connected]],
          () => t(count(n) + ' added by Example AI', count(n) + ' von Example AI hinzugefügt'), ids, created);
      }
      case 'switch-list': return show('lists');
      case 'undo':
        state.keepPosition = true;
        state.folded[state.list] = false;
        state.rows[state.list] = state.undo.before;
        state.undo = null;
        $('announce').textContent = t('Change undone', 'Änderung rückgängig gemacht');
        return toList();
      case 'confirm-disconnect': return show('disconnect');
      case 'disconnect':
        state.connected = null;
        state.grant = null;
        state.needsTarget = false;
        state.notice = false;
        state.added = [];
        state.undo = null;
        return show('access');
      case 'back': return goBack();
    }
  }

  // A second press aimed at a departing button must never activate the
  // next screen's action. Leave unrelated taps, Back and keyboard navigation free.
  let previousTap;
  document.addEventListener('click', event => {
    const hit = event.target.closest('button[data-do]');
    if (!hit || hit.disabled) return;
    const key = hit.dataset.do;
    const onPhone = stage.contains(hit);
    const now = performance.now();
    const decision = ['review','allow','add','submit-name','buy','disconnect'].includes(key);
    if (onPhone && previousTap && now < previousTap.until &&
        previousTap.key !== key && (decision || (event.detail > 0 &&
          Math.hypot(event.clientX - previousTap.x, event.clientY - previousTap.y) < 28))) {
      return;
    }
    const from = view;
    act(key);
    previousTap = null;
    if (onPhone && (view !== from || key.startsWith('tick-') || key === 'undo')) {
      const duration = key === 'ask' && !still() ? 640 : 370;
      previousTap = {key, x:event.clientX, y:event.clientY, until:now + duration};
      const current = previousTap;
      phone.dataset.settling = 'true';
      setTimeout(() => {
        if (current === previousTap) previousTap = null;
        if (!previousTap) delete phone.dataset.settling;
      }, duration);
    }
  });
  document.addEventListener('keydown', event => {
    if (event.repeat && ['Enter',' '].includes(event.key) && stage.contains(event.target)) {
      event.preventDefault();
      return;
    }
    if (event.key === 'Escape' && event.target.tagName !== 'SELECT') goBack();
    if (event.key.startsWith('Arrow') && event.target.matches('.mode')) {
      event.preventDefault();
      act(state.all ? 'selected-only' : 'all');
    }
  });
  document.addEventListener('change', event => {
    if (event.target.id === 'sample') {
      reset(event.target.value);
      $('sample').focus({preventScroll: true});
    }
    if (event.target.id === 'palette') {
      palette = Number(event.target.value);
      show(view, '#palette');
    }
  });
  stage.addEventListener('input', event => {
    if (event.target.id === 'title-field') {
      state.draft = event.target.value;
      stage.querySelector('[data-do="submit-name"]').disabled = !validTitle();
    }
    if (event.target.matches('#quick input')) {
      state.input = event.target.value;
      $('quick').querySelector('button').hidden = !state.input.trim();
    }
  });
  stage.addEventListener('submit', event => {
    event.preventDefault();
    if (event.target.id === 'title-form') return submitName();
    const text = state.input.trim();
    if (!text) return;
    const match = Object.keys(names).find(id => names[id].some(name => name.toLowerCase() === text.toLowerCase()));
    const id = match || 'own' + Object.keys(state.custom).length;
    if (!match) state.custom[id] = text;
    state.input = '';
    if (state.rows[state.list].some(item => product(item).toLowerCase() === product(id).toLowerCase())) {
      $('announce').textContent = t('Already on your list', 'Schon auf der Liste');
      return show('list', '#quick input');
    }
    saveChange([id, ...state.rows[state.list]], () => t(product(id) + ' added', product(id) + ' hinzugefügt'), [id]);
  });
  const initial = params.get('case');
  reset(['fresh', 'linked', 'waiting', 'plans'].includes(initial) ? initial : 'several');
})();
