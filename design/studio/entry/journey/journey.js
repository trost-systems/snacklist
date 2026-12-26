(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const phone = $('phone');
  const modal = $('dialog');
  const escape = (value) =>
    String(value).replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const art = (name, cls = '') => '<img draggable="false" alt="" class="' + cls + '" src="' + assets[name] + '">';
  const query = new URLSearchParams(location.search);
  let de = query.get('lang') === 'de';
  const t = (en, german) => de ? german : en;
  let flavour = ['Pickle', 'Lemon', 'Berry', 'Tomato'].find((f) => f === query.get('theme')) || 'Pickle';
  let dark = query.get('mode') === 'dark';
  const routeNames = ['first', 'dinner', 'invited'];
  let route;
  let scene;
  let state;
  let sequence = 0;
  let pendingFocus = null;
  const labels = {
    oil: ['Olive oil', 'Olivenöl'],
    milk: ['Milk', 'Milch'],
    salt: ['Salt', 'Salz'],
    paste: ['Toothpaste', 'Zahnpasta'],
    tomatoes: ['Tomatoes', 'Tomaten'],
    bread: ['Bread', 'Brot'],
    eggs: ['Eggs', 'Eier'],
    banana: ['Bananas', 'Bananen'],
    yogurt: ['Yogurt', 'Joghurt'],
    olives: ['Olives', 'Oliven'],
    cheese: ['Mozzarella', 'Mozzarella'],
    dough: ['Pizza dough', 'Pizzateig'],
    basil: ['Basil', 'Basilikum'],
    pasta: ['Spaghetti', 'Spaghetti'],
    flour: ['Flour', 'Mehl'],
  };
  const names = {
    toast: ['Eggs on toast', 'Eier auf Toast'],
    pizza: ['Pizza Margherita', 'Pizza Margherita'],
    pomodoro: ['Tomato pasta', 'Spaghetti mit Tomaten'],
    pancakes: ['Banana pancakes', 'Bananenpfannkuchen'],
  };
  const recipes = {
    toast: ['eggs', 'bread', 'tomatoes'],
    pizza: ['dough', 'tomatoes', 'cheese', 'basil'],
    pomodoro: ['pasta', 'tomatoes', 'oil', 'salt'],
    pancakes: ['banana', 'eggs', 'milk', 'flour'],
  };
  const paths = {
    back: 'm15 6-6 6 6 6',
    next: 'm9 6 6 6-6 6',
    down: 'm6 9 6 6 6-6',
    close: 'M6 6l12 12M6 18 18 6',
    tick: 'm4 12 5 5L20 6',
    moon: 'M20.5 13.8A9 9 0 0 1 10.2 3.5a9 9 0 1 0 10.3 10.3Z',
    sun:
      'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
    reset: 'M4 10a8 8 0 1 1 1.6 7M4 4v6h6',
    people: 'M14 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M3 20v-1a6 5 0 0 1 6-5h2a6 5 0 0 1 6 5v1M17 9h6m-3-3v6',
    voice: 'M3 10v4m4-8v12m5-15v18m5-15v12m4-8v4',
    chat: 'M7 17H5a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h14a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3h-7l-6 4ZM7 9h10M7 13h6',
    cart: 'M2 4h3l3 12h11l3-9H6m4 13h.1m7.9 0h.1',
    search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
    pen: 'M4 20l5-1 12-12-4-4L5 15Z M14 6l4 4',
    copy: 'M8 8h12v13H8z M15 5V3H4v13h1',
    list: 'M10 6h11M10 12h11M10 18h11M3 5l1.5 1.5L7 4M3 11l1.5 1.5L7 10M3 18h3',
    more: 'M5 12h.2M12 12h.2M19 12h.2',
    info: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 11v5m0-9v.4',
  };
  const icon = (id) => '<svg viewBox="0 0 24 24" class="i" aria-hidden="true"><path d="' + paths[id] + '"/></svg>';
  const meal = (r = state.recipe) => t(...names[r]);
  const img = (id) => art(assets[id] ? id : 'bag', 'food');
  const label = (id) => labels[id] ? t(...labels[id]) : state.custom[id];
  const stem = (id) => de ? label(id) : label(id).toLocaleLowerCase('en');
  const listTitle = () =>
    state.title || (route === 'invited' ? t('Saturday', 'Samstag') : t('Shopping list', 'Einkaufsliste'));
  const listed = (id) => state.items.includes(id) && !state.done.has(id);
  const needed = () => recipes[state.recipe].filter((id) => !listed(id) && !state.pantry.has(id));
  const price = (life = state.life) => t(life ? '€149.99' : '€24.99', life ? '149,99 €' : '24,99 €');
  const button = (action, text, cls = 'plain', attrs = '') =>
    '<button type="button" class="' + cls + '" data-action="' + action + '" ' + attrs + '>' + text + '</button>';
  const tap = (action, symbol, title) =>
    button(action, icon(symbol), 'icon', 'aria-label="' + escape(title) + '" title="' + escape(title) + '"');
  const next = (action, title) => button(action, title, 'primary');
  const muted = (action, title) => button(action, title, 'quiet');
  const go = (action, leading, title, sub = '') =>
    button(
      action,
      leading + '<span><b>' + title + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</span>' +
        icon('next'),
      'row',
    );
  const screen = (heading, back, body, foot = '', right = '') =>
    '<header class="cap">' + (back ? tap(back, 'back', t('Back', 'Zurück')) : '') +
    '<strong>' + heading + '</strong>' + (right || art(flavour.toLowerCase(), 'runner')) + '</header>' +
    '<div class="scroll"><div class="inside">' + body + '</div></div>' +
    (foot ? '<footer>' + foot + '</footer>' : '');
  const title = (heading, sub = '') => '<h1>' + heading + '</h1>' + (sub ? '<p class="sub">' + sub + '</p>' : '');
  const note = (s) => '<p class="note">' + s + '</p>';
  const firstItem = () => state.items.find(listed);
  const cta = {
    free: () => t('Continue free', 'Kostenlos weiter'),
    list: () => t('Go to my list', 'Zu meiner Liste'),
    check: () => t('Check compatibility', 'Passt mein Assistent?'),
    show: () => t('See Premium plans', 'Premium ansehen'),
    retry: () => t('Choose another meal', 'Anderes Gericht wählen'),
  };
  const joinWords = (arr) => new Intl.ListFormat(de ? 'de' : 'en').format(arr);
  const logo = () => art('sprig-full', 'wordmark');
  const count = (n) => n + (de ? ' Artikel' : n === 1 ? ' item' : ' items');

  function start(nextRoute, move = true) {
    route = nextRoute;
    sequence = 0;
    state = {
      items: route === 'invited' ? ['oil', 'eggs', 'bread'] : route === 'dinner' ? ['oil'] : [],
      done: new Set(),
      pantry: new Set(),
      custom: {},
      recipe: 'toast',
      life: false,
      title: '',
      speaker: true,
      shared: route === 'invited',
      accepted: [],
      notice: '',
      prompt: route === 'first',
      addedBy: '',
      history: [],
    };
    draw(route === 'first' ? 'welcome' : route === 'dinner' ? 'meal' : 'invite', move);
  }
  function forward(nextScene) {
    state.history.push(scene);
    draw(nextScene);
  }
  function back() {
    draw(state.history.pop() || 'list');
  }
  function finish(msg = '') {
    state.history = [];
    state.prompt = false;
    state.notice = msg;
    draw('list');
  }
  function add(id) {
    if (!state.items.includes(id)) state.items.push(id);
    state.done.delete(id);
  }
  function lookup(name) {
    const key = name.trim().replace(/\s+/gu, ' ').toLowerCase();
    return Object.keys(labels).find((id) => labels[id].some((word) => word.toLowerCase() === key)) ||
      Object.keys(state.custom).find((id) => state.custom[id].toLowerCase() === key);
  }
  function idFor(input) {
    const match = lookup(input);
    if (match) return match;
    const id = 'own' + (++sequence);
    state.custom[id] = input.trim().replace(/\s+/gu, ' ');
    return id;
  }

  function studio() {
    const choices = [
      ['first', 'oil', t('First list', 'Erste Liste')],
      ['dinner', 'eggs', t('Dinner tonight', 'Heute Abend')],
      ['invited', 'bag', t('An invitation', 'Einladung')],
    ];
    const routes = choices.map(([id, image, name]) =>
      button(
        'route:' + id,
        img(image) + '<span>' + name + '</span>',
        'route',
        'aria-pressed="' + (route === id) + '"',
      )
    ).join('');
    const themes = ['Pickle', 'Berry', 'Lemon', 'Tomato'].map((f) =>
      '<option' +
      (flavour === f ? ' selected' : '') + '>' + f + '</option>'
    ).join('');
    const pick = choices.map(([id, , name]) =>
      '<option value="' + id + '"' +
      (route === id ? ' selected' : '') + '>' + name + '</option>'
    ).join('');
    $('review').innerHTML = '<div class="topline"><b>' + t('Try a starting point', 'Einstieg wählen') + '</b>' +
      '<select aria-label="' + t('Starting point', 'Einstieg') + '" id="entry">' + pick + '</select>' +
      tap('reset', 'reset', t('Restart this example', 'Beispiel neu starten')) + '</div>' +
      '<div class="routes">' + routes + '</div>' +
      '<div class="tools"><select id="flavour" aria-label="' + t('Theme', 'Farbwelt') + '">' + themes +
      '</select>' +
      tap(
        'mode',
        dark ? 'sun' : 'moon',
        dark ? t('Light mode', 'Heller Modus') : t('Dark mode', 'Dunkler Modus'),
      ) +
      button('lang', de ? 'EN' : 'DE', 'icon', 'aria-label="' + t('Deutsch', 'English') + '"') + '</div>';
    const notes = {
      welcome: [
        t('Last drop of oil', 'Der letzte Tropfen'),
        t(
          'Start with something you actually need. See how far you get before the first question about Premium.',
          'Starte mit etwas, das dir gerade fehlt. Wann begegnet dir zum ersten Mal Premium?',
        ),
      ],
      pick: [
        t('Make it yours', 'Deine Liste'),
        t(
          'Pick olive oil, type your own item or continue with an empty list. Try the same path again with toothpaste.',
          'Wähle Olivenöl, tippe selbst oder lass die Liste leer. Probier es auch mit Zahnpasta.',
        ),
      ],
      list: state.prompt
        ? [
          t('The list is ready', 'Die Liste steht'),
          t(
            'Leave now if that was the whole job. Or see what changes if you want to share or plan dinner.',
            'Was du brauchst, ist schon drauf. Du kannst direkt loslegen, teilen oder das Abendessen planen.',
          ),
        ]
        : [
          t('Ready to shop', 'Bereit zum Einkauf'),
          t(
            'Try a checkbox, edit an item by tapping its name or add another. Start over to try a different path.',
            'Hake etwas ab, tippe zum Bearbeiten auf einen Namen oder ergänze etwas. Über Neustart kommst du zurück.',
          ),
        ],
      voice: [
        t('Hands full', 'Hände voll'),
        t(
          'Try switching devices. This is a free way to add to your list. No microphone, account or device is connected here.',
          'Probiere beide Geräte aus. Das Hinzufügen per Sprache ist kostenlos. Hier ist kein Mikrofon, Konto oder Gerät verbunden.',
        ),
      ],
      meal: [
        t('An example you shape', 'Ein eigenes Beispiel'),
        t(
          'Pick a dish you’d cook. Recipes that use something on your list come first.',
          'Wähle ein Gericht, das du kochen würdest. Rezepte mit Zutaten auf deiner Liste kommen zuerst.',
        ),
      ],
      pantry: [
        t('Check the kitchen', 'Ein Blick in die Küche'),
        t(
          'Try one ingredient, several or all of them. Watch what happens to items already on your list.',
          'Wähle eine, mehrere oder alle Zutaten. Was passiert mit Artikeln, die schon auf deiner Liste stehen?',
        ),
      ],
      proof: [
        t('Keep the useful part', 'Was dir hilft, bleibt'),
        t(
          'The chat is an example. You choose whether to keep the items, even if you stay free.',
          'Der Chat ist ein Beispiel. Du entscheidest, ob du die Zutaten übernimmst. Das geht auch kostenlos.',
        ),
      ],
      result: [
        t('What would you pay for?', 'Wofür würdest du zahlen?'),
        t(
          'This first recipe is a one-off example. For future recipes, Premium lets a compatible assistant update this list directly.',
          'Dieses Rezept ist ein einmaliges Beispiel. Mit Premium kann ein passender Assistent die Liste direkt aus dem Chat bearbeiten.',
        ),
      ],
      offer: [
        t('Your own result', 'Dein Ergebnis'),
        t(
          'Change plans or check your assistant first. The prices are examples. No purchase will be made.',
          'Wechsle die Laufzeit oder prüfe deinen Assistenten. Die Preise sind Beispiele. Kein Kauf möglich.',
        ),
      ],
      invite: [
        t('A list is waiting', 'Eine Liste wartet'),
        t(
          'Alex has invited you to a specific list. Join without setting up a new one or seeing a sales pitch.',
          'Alex lädt dich zu einer bestimmten Liste ein. Du kannst ohne Einrichtung oder Angebot beitreten.',
        ),
      ],
      share: [
        t('One list together', 'Zusammen einkaufen'),
        t(
          'Try an invitation and watch a second person add an item. No message goes out.',
          'Probiere eine Einladung aus und sieh, wie die andere Person etwas einträgt. Niemand erhält eine Nachricht.',
        ),
      ],
      link: [
        t('Before you pay', 'Vor dem Kauf'),
        t(
          'This is a question you can copy. It includes the public connection address and no shopping data.',
          'Kopiere die Frage, wenn du möchtest. Sie enthält nur die öffentliche Adresse und keine Einkaufsdaten.',
        ),
      ],
      handoff: [
        t('End of the preview', 'Ende der Vorschau'),
        t(
          'A real purchase needs store confirmation and activation. Connecting an assistant is a separate step.',
          'Ein echter Kauf braucht die Bestätigung im Store und die Freischaltung. Die Verbindung folgt separat.',
        ),
      ],
    };
    const [heading, note] = notes[scene];
    $('guide').innerHTML = '<strong>' + heading + '</strong><p>' + note + '</p><small>' +
      t(
        'Local prototype. Sign-in and usage preferences skipped. Changes reset on restart.',
        'Lokaler Entwurf ohne Anmeldung und Nutzungsabfrage. Ein Neustart löscht deine Auswahl.',
      ) + '</small>';
  }
  const cover = () => '<div class="cover">' + $('pan').innerHTML + logo() + '</div>';
  function welcome() {
    return '<div class="scroll welcome">' + cover() + '<div class="inside">' +
      title(
        t('Last drop of<br>olive oil?', 'Der letzte Tropfen<br>Olivenöl?'),
        t(
          'Put it on your shopping list while the pan’s still hot.',
          'Schreib es auf die Liste, solange die Pfanne noch heiß ist.',
        ),
      ) +
      next('open', t('Get started', 'Los geht’s')) +
      muted('route:invited', t('I have an invitation', 'Ich habe eine Einladung')) +
      note(t('Preview · No sign-in needed', 'Vorschau · Ohne Anmeldung')) + '</div></div>';
  }
  const field = () => button('search', icon('search') + t('What do you need?', 'Was brauchst du?'), 'field');
  function pick() {
    const n = state.items.length;
    const chips = ['oil', 'milk', 'salt', 'paste'].filter((id) => !listed(id)).map((id) =>
      button('add:' + id, img(id) + label(id), 'tile')
    ).join('');
    return screen(
      t('Your first list', 'Deine erste Liste'),
      'back',
      go('rename', icon('pen'), escape(listTitle()), t('List name', 'Listenname')) + '<div class="intro">' +
        (n
          ? '<h2>' + t('On your list', 'Auf deiner Liste') + ' (' + n + ')</h2>' + rows(state.items, 'first')
          : title(
            t('What’s running low?', 'Was geht zur Neige?'),
            t('Tap an item or type your own below.', 'Tippe auf einen Artikel oder gib unten etwas ein.'),
          )) +
        '</div><div class="picks">' + chips + '</div>' +
        note(t('Private until you invite someone.', 'Privat, bis du jemanden einlädst.')),
      field() + next(
        'save',
        n
          ? t('Continue with ' + count(n), 'Mit ' + count(n) + (n === 1 ? '' : 'n') + ' weiter')
          : t('Start with an empty list', 'Mit leerer Liste starten'),
      ),
    );
  }

  function rows(ids, kind = 'live') {
    return ids.map((id, i) => {
      const actual = kind === 'live';
      const checked = state.done.has(id);
      const name = escape(label(id));
      const item = img(id) + '<span class="item-name">' + name + '</span>';
      const preview = kind === 'sample' && !listed(id);
      const check = '<span class="box">' + icon('tick') + '</span>';
      const marker = preview
        ? '<small class="tag">' + t('New', 'Neu') + '</small>'
        : kind === 'sample'
        ? '<small>' + t('On list', 'Auf der Liste') + '</small>'
        : id === state.addedBy
        ? '<small>Alex</small>'
        : '';
      const row = actual
        ? button(
          'tick:' + id,
          check,
          'check',
          'aria-label="' + name + '" role="checkbox" aria-checked="' + checked + '"',
        ) +
          button('edit:' + id, item + marker, 'item')
        : (kind !== 'first' ? check : '') + item + marker +
          (kind === 'first' ? tap('delete:' + id, 'close', t('Remove ', 'Entfernen · ') + label(id)) : '');
      return '<div class="grocery ' + kind + (checked ? ' checked' : '') + (preview ? ' added' : '') +
        '" style="--delay:' + Math.min(i * 110, 520) + 'ms">' + row + '</div>';
    }).join('');
  }

  function list() {
    const active = state.items.filter(listed);
    const bought = state.items.filter((id) => state.done.has(id));
    const first = firstItem();
    const handsFree = go(
      'voice',
      icon('voice'),
      t('Add by voice', 'Per Sprache hinzufügen'),
      t('For when your hands are full', 'Wenn du die Hände voll hast'),
    );
    const dinner = go(
      'meal',
      icon('chat'),
      t('Plan dinner with AI', 'Rezept aus dem KI-Chat'),
      t('Try a recipe from your chat', 'An einem Beispiel testen'),
    );
    const together = go(
      'share',
      icon('people'),
      t('Invite someone', 'Jemanden einladen'),
      t('Shop from one list, for free', 'Eine kostenlose Liste für euch'),
    );
    const food = active.some((id) => Object.values(recipes).some((ids) => ids.includes(id)));
    const extras = state.prompt
      ? '<section class="choice"><div class="between"><h2>' + t('What would help next?', 'Was hilft dir jetzt?') +
        '</h2>' +
        tap('dismiss', 'close', t('Dismiss suggestions', 'Vorschläge schließen')) + '</div>' +
        (food ? dinner + together : active.length ? handsFree + together : together + dinner) +
        muted('dismiss', t('Just the list, thanks', 'Mir reicht die Liste')) + '</section>'
      : '';
    const subtitle = state.shared ? t('Shared with Alex', 'Mit Alex geteilt') : t('My list', 'Meine Liste');
    return screen(
      escape(listTitle()),
      '',
      '<div class="between divider"><b>' + subtitle + '</b><small>' +
        count(active.length) + '</small></div>' + rows(active) +
        (!first && !bought.length
          ? '<div class="empty">' + img('bag') + '<h2>' + t('What’s missing?', 'Was fehlt noch?') + '</h2></div>'
          : '') +
        (bought.length
          ? '<h3 class="checked-title">' + t('In the cart', 'Im Wagen') + '</h3>' + rows(bought)
          : '') +
        extras +
        (state.shared && !state.addedBy
          ? button('alex', icon('people') + t('See Alex add something', 'Beispiel von Alex ansehen'), 'try')
          : ''),
      (state.notice
        ? '<div class="notice" role="status">' + escape(state.notice) +
          (state.undo ? button('undo', t('Undo', 'Rückgängig')) : '') + '</div>'
        : '') +
        field(),
      art(flavour.toLowerCase(), 'runner') + tap('options', 'more', t('List options', 'Listenoptionen')),
    );
  }
  function invite(receiving) {
    return screen(
      receiving ? t('Invitation', 'Einladung') : t('Invite', 'Einladen'),
      receiving ? '' : 'back',
      '<div class="figure">' + art(receiving ? 'berry' : 'pickle') + art('lemon') + '</div>' +
        title(
          receiving
            ? t('Alex invited you to shop together.', 'Alex lädt dich zum gemeinsamen Einkauf ein.')
            : t('Shop from the same list.', 'Eine Liste für euch beide.'),
          receiving
            ? t('You can both add items and check them off.', 'Ihr könnt beide Artikel eintragen und abhaken.')
            : t(
              'When Alex accepts, you’ll both see the same changes.',
              'Sobald Alex annimmt, seht ihr beide die Änderungen.',
            ),
        ) +
        '<section class="receipt"><h2>' + escape(listTitle()) + '</h2>' +
        (receiving
          ? note(t('From Alex · One shared list', 'Von Alex · Eine geteilte Liste'))
          : rows(state.items.slice(0, 3), 'saved') +
            (state.items.length > 3 ? note('+' + count(state.items.length - 3)) : '')) +
        '</section>' +
        note(
          t(
            'Only this list is shared, including its history, photos and store order.',
            'Ihr teilt nur diese Liste samt Verlauf, Fotos und Ladenreihenfolge.',
          ),
        ),
      next(
        receiving ? 'join' : 'accept',
        receiving
          ? t('Join this list', 'Liste beitreten')
          : t('Preview Alex accepting', 'Annahme durch Alex ansehen'),
      ) +
        muted(
          receiving ? 'route:first' : 'back',
          receiving ? t('Start my own list', 'Eigene Liste starten') : t('Keep it private', 'Privat lassen'),
        ) +
        note(t('Example invitation · Nothing is sent', 'Beispieleinladung · Kein Versand')),
    );
  }
  function options() {
    return (state.shared
      ? note(t('You and Alex share this list.', 'Du und Alex teilen diese Liste.'))
      : go('share', icon('people'), t('Invite', 'Einladen'))) +
      go('rename', icon('pen'), t('Rename list', 'Liste umbenennen')) +
      go('voice', icon('voice'), t('Add by voice', 'Per Sprache hinzufügen')) +
      go('meal', icon('chat'), t('Try an AI recipe', 'KI-Rezept ausprobieren')) +
      muted('cancel', t('Close', 'Schließen'));
  }
  function voice() {
    // Phrase examples are from the built-in vocabulary, never arbitrary list text.
    const id = ['paste', 'milk', 'eggs', 'bread'].find(listed) || 'milk';
    const utterance = state.speaker
      ? t(
        '“Alexa, ask Snacklist to add ' + stem(id) + '.”',
        '„Alexa, sag Snacklist, füg ' + label(id) + ' hinzu.“',
      )
      : t('“Siri, add ' + stem(id) + ' to Snacklist.”', '„Siri, füge ' + label(id) + ' zu Snacklist hinzu.“');
    const setup = state.speaker
      ? t(
        'Enable the Snacklist skill in the Alexa app and link your Snacklist account. Then just ask.',
        'Aktiviere den Snacklist-Skill in der Alexa-App und verknüpfe dein Snacklist-Konto.',
      )
      : t(
        'Open Snacklist on your iPhone and sign in first. Then ask Siri.',
        'Öffne Snacklist auf deinem iPhone und melde dich an. Danach kannst du Siri fragen.',
      );
    return screen(
      t('Add by voice', 'Per Sprache'),
      'back',
      '<div class="voice-mark">' + img(id) + '</div>' +
        title(t('Next time, just say it.', 'Nächstes Mal einfach sagen.')) +
        '<div class="channels">' +
        button('speaker', 'Alexa', 'plain', 'aria-pressed="' + state.speaker + '"') +
        button('iphone', 'Siri', 'plain', 'aria-pressed="' + !state.speaker + '"') + '</div>' +
        '<p class="voice-phrase">' + utterance + '</p><p class="intro">' + setup + '</p>' +
        note(
          t(
            'Included for free. This example doesn’t listen or add anything.',
            'Kostenlos dabei. Hier hört niemand zu.',
          ),
        ),
      next('leave', cta.list()),
    );
  }
  function dinner() {
    const match = (key) => recipes[key].filter(listed);
    const order = Object.keys(recipes).sort((a, b) => match(b).length - match(a).length);
    const prompt = t('Pick a recipe you’d ask your AI assistant for.', 'Was würdest du mit deiner KI planen?');
    return screen(
      t('AI example', 'KI-Beispiel'),
      state.history.length ? 'back' : 'leave',
      art('dinner', 'chef') + title(t('What’s for dinner?', 'Was gibt’s heute?'), prompt) +
        '<div class="meals">' + order.map((k) => {
          const onList = match(k);
          const description = onList.length
            ? t('On your list · ', 'Schon auf der Liste · ') + onList.map(label).join(', ')
            : recipes[k].slice(0, 3).map((id, i) => i === 0 ? label(id) : stem(id)).join(', ');
          return go('recipe:' + k, img(recipes[k][0]), meal(k), description);
        }).join('') + '</div>',
      muted('leave', t('Back to my list', 'Zurück zur Liste')),
    );
  }
  function pantry() {
    const ingredients = recipes[state.recipe];
    const missing = needed();
    const choice = (id) => {
      const have = state.pantry.has(id);
      const name = '<b>' + label(id) + '</b>';
      if (listed(id)) {
        return '<div class="option existing">' + img(id) + name + '<small>' + t('On your list', 'Auf der Liste') +
          '</small></div>';
      }
      return button(
        'have:' + id,
        img(id) + name + '<span class="box">' + icon('tick') + '</span>',
        'option',
        'aria-pressed="' + have + '"',
      );
    };
    return screen(
      t('AI example', 'KI-Beispiel'),
      'back',
      '<p class="kicker">' + meal() + '</p>' +
        title(
          t('What’s already at home?', 'Was hast du schon da?'),
          t('Tap what you already have.', 'Tippe an, was du zu Hause hast.'),
        ) +
        '<div class="ingredients">' + ingredients.map(choice).join('') + '</div>' +
        (missing.length
          ? note(t('Still needed · ', 'Fehlt noch · ') + missing.map(label).join(', '))
          : '<div class="positive">' + icon('tick') + t('Everything’s covered.', 'Du hast an alles gedacht.') +
            '</div>'),
      next(
        missing.length ? 'preview' : 'leave',
        missing.length
          ? t('Preview ' + count(missing.length), 'Vorschau für ' + count(missing.length))
          : cta.list(),
      ) +
        muted('back', cta.retry()),
    );
  }
  function alsoOnList(ids) {
    if (!ids.length) return '';
    const extra = ids.length > 1 ? ' +' + (ids.length - 1) : '';
    return '<div class="aside-note">' + img(ids[0]) + '<span>' +
      t('Already on your list · ', 'Schon auf der Liste · ') + escape(label(ids[0])) + extra + '</span></div>';
  }
  function proof() {
    const toAdd = needed();
    const exists = recipes[state.recipe].filter(listed);
    const others = state.items.filter((id) => listed(id) && !exists.includes(id));
    const atHome = [...state.pantry].map(stem);
    const request = atHome.length
      ? t('We have ' + joinWords(atHome) + '. Add the rest.', joinWords(atHome) + ' haben wir. Ergänze den Rest.')
      : t('Add the missing ingredients to my list.', 'Setz die fehlenden Zutaten auf die Liste.');
    return screen(
      t('AI example', 'KI-Beispiel'),
      'back',
      '<p class="kicker">' + meal() + '</p>' + title(t('Just what’s missing.', 'Nur was noch fehlt.')) +
        '<div class="request">' + escape(request) + '</div>' +
        '<section class="receipt"><h2>' + escape(listTitle()) + '</h2>' + rows(toAdd, 'sample') +
        alsoOnList([...exists, ...others]) + '</section>' +
        note(
          t(
            'A preview. You can keep these items for free.',
            'Eine Vorschau. Du kannst diese Artikel kostenlos übernehmen.',
          ),
        ),
      next('keep', t('Add ' + count(toAdd.length) + ' to my list', count(toAdd.length) + ' übernehmen')) +
        muted('leave', t('Leave my list as it is', 'Liste unverändert lassen')),
    );
  }
  function result() {
    const n = state.accepted.length;
    const previous = state.items.filter((id) => listed(id) && !state.accepted.includes(id));
    return screen(
      t('Your list', 'Deine Liste'),
      '',
      '<section class="receipt"><p class="positive">' + icon('tick') +
        t(count(n) + ' added', count(n) + ' hinzugefügt') + '</p>' +
        '<div class="kept">' + state.accepted.map(img).join('') + '</div>' +
        '<p class="saved-names">' + joinWords(state.accepted.map((id, i) => i ? stem(id) : label(id))) + '</p>' +
        alsoOnList(previous) + '</section>' +
        title(
          t('Next time, just ask.', 'Nächstes Mal einfach fragen.'),
          t(
            'With Premium, your own compatible AI assistant can add what’s missing right from the chat.',
            'Mit Premium kann dein eigener KI-Assistent fehlende Zutaten direkt aus dem Chat eintragen.',
          ),
        ) +
        button('compat', cta.check() + icon('next'), 'link'),
      next('plans', cta.show()) + muted('leave', cta.free()),
    );
  }

  function connection() {
    const prompt = t(
      'Can you read and update my shopping list in Snacklist? Look for Snacklist in your app directory first. If it’s missing, can you use https://mcp.snacklist.app as an MCP server? How do I connect you? Say what you can’t verify about my plan.',
      'Kannst du meine Einkaufsliste in Snacklist lesen und bearbeiten? Such zuerst nach Snacklist im App-Verzeichnis. Kannst du sonst https://mcp.snacklist.app als MCP-Server nutzen? Wie verbinde ich dich? Sag mir, was du für meinen Tarif nicht prüfen kannst.',
    );
    return screen(
      t('Compatibility', 'Verbindung'),
      'back',
      title(
        t('Can my assistant do this?', 'Geht das mit meiner KI?'),
        t(
          'Ask in your usual AI chat. Your plan needs to allow list edits.',
          'Frag in deinem KI-Chat nach. Dein Tarif muss das Bearbeiten von Listen erlauben.',
        ),
      ) +
        button('copy', icon('copy') + t('Copy question', 'Frage kopieren'), 'outline') +
        '<p class="note" role="status" id="copy-state"></p>' +
        note(
          t(
            'A reply can be wrong. Check the connection options in your AI app too.',
            'Eine Antwort kann falsch sein. Prüfe auch die Verbindungen in deiner KI-App.',
          ),
        ) +
        '<div class="message" id="question" tabindex="0">' + escape(prompt) + '</div>',
      next(state.history.at(-1) === 'offer' ? 'back' : 'plans', cta.show()) +
        muted('leave', t('Not sure · Continue free', 'Unsicher · Kostenlos weiter')),
    );
  }
  const planLabel = (life) => life ? 'Lifetime' : t('Yearly', 'Jährlich');
  const renewal = () =>
    state.life ? t('Pay once, no subscription.', 'Einmal zahlen, kein Abo.') : t(
      'Auto-renews yearly. Cancel in your app store at least 24 hours before the end of the term.',
      'Verlängert sich jedes Jahr automatisch. Kündige im Store mindestens 24 Stunden vor Ablauf.',
    );
  const buyText = () =>
    (state.life ? t('Buy Lifetime', 'Lifetime kaufen') : t('Subscribe yearly', 'Jährlich abschließen')) + ' · ' +
    price();
  function offer() {
    const plan = (life) =>
      button(
        life ? 'lifetime' : 'yearly',
        '<span class="between"><b>' + planLabel(life) + '</b><span class="dot">' + icon('tick') +
          '</span></span>' +
          '<strong>' + price(life) + '</strong><small>' +
          (life
            ? t('once, incl. VAT', 'einmalig, inkl. MwSt.')
            : t('per year, incl. VAT', 'pro Jahr, inkl. MwSt.')) +
          '</small>',
        'plan',
        'aria-pressed="' + (state.life === life) + '"',
      );
    const proof = '<div class="recap">' + state.accepted.slice(0, 4).map(img).join('') +
      '<span><b>' + meal() + '</b><small>' +
      t(count(state.accepted.length) + ' on your list', count(state.accepted.length) + ' auf deiner Liste') +
      '</small></span></div>';
    return screen(
      'Snacklist Premium',
      'back',
      proof +
        title(
          t('From chat to shopping list', 'Vom Chat auf die Liste'),
          t(
            'Your own compatible AI assistant can add ingredients and adjust quantities. Assistant not included.',
            'Dein eigener KI-Assistent kann Zutaten ergänzen und Mengen ändern. Ein passender Assistent ist nicht enthalten.',
          ),
        ) +
        button('compat', cta.check() + icon('next'), 'link') +
        '<div class="plans">' + plan(false) + plan(true) + '</div>' +
        note(
          t(
            'Premium is for your account. Sharing stays free.',
            'Premium für dein Konto. Teilen bleibt kostenlos.',
          ),
        ) +
        next('buy', buyText()) + note(renewal()) +
        '<div class="links">' + (state.life ? '' : button('details', 'Details')) +
        button('restore', t('Restore', 'Wiederherstellen')) +
        button('terms', t('Terms of Use', 'AGB')) + button('privacy', t('Privacy', 'Datenschutz')) + '</div>',
      muted('leave', cta.free()) + note(t('Preview prices · No charge', 'Beispielpreise · Kein Kauf')),
    );
  }
  function storeHandoff() {
    return screen(
      t('Store preview', 'Store-Vorschau'),
      'back',
      '<div class="figure solo">' + art(flavour.toLowerCase()) + '</div>' +
        title(
          t('This is where the store takes over.', 'Hier übernimmt der Store.'),
          t(
            'Nothing was purchased. The app would ask you to confirm the price in the store.',
            'Du hast nichts gekauft. In der App bestätigst du den Preis im Store.',
          ),
        ) +
        '<section class="receipt"><h2>Snacklist Premium</h2><p class="sub">' + planLabel(state.life) + ' · ' +
        price() + '</p><p class="sub">' +
        renewal() + '</p></section>' +
        '<p class="sub">' +
        t(
          'After activation, you connect your own assistant. Your shopping list is already saved.',
          'Nach der Freischaltung verbindest du deinen eigenen Assistenten. Deine Liste ist bereits gespeichert.',
        ) + '</p>',
      next('leave', cta.list()) + muted('back', t('Review plans', 'Angebote ansehen')),
    );
  }
  const views = {
    welcome,
    pick,
    list,
    voice,
    invite: () => invite(true),
    share: () => invite(false),
    meal: dinner,
    pantry,
    proof,
    result,
    link: connection,
    offer,
    handoff: storeHandoff,
  };
  function draw(target, move = true, ref = '') {
    const old = scene;
    const scroll = $('view').querySelector('.scroll');
    const top = scroll?.scrollTop || 0;
    const x = globalThis.scrollX;
    const y = globalThis.scrollY;
    if (scene !== target) $('ann').textContent = '';
    scene = target;
    document.documentElement.lang = de ? 'de' : 'en';
    phone.dataset.flavour = flavour;
    phone.dataset.mode = dark ? 'dark' : 'light';
    phone.dataset.scene = scene;
    studio();
    $('view').innerHTML = views[scene]();
    if (old === scene && scroll) $('view').querySelector('.scroll').scrollTop = top;
    if (old && old !== scene) {
      const area = $('view').querySelector('.inside');
      if (area) area.classList.add('arrive');
    }
    const focus = ref &&
      Array.from(document.querySelectorAll('[data-action]')).find((el) => el.dataset.action === ref);
    if (move) {
      const node = focus || $('view').querySelector('h1,header strong,h2');
      if (node) {
        if (!focus) node.tabIndex = -1;
        node.focus({ preventScroll: true });
      }
      globalThis.scrollTo(x, y);
    }
  }
  function positionModal() {
    const r = phone.getBoundingClientRect();
    const rect = { sx: r.left + r.width / 2, sy: r.top + r.height / 2, sw: r.width, sh: r.height };
    for (const [k, v] of Object.entries(rect)) modal.style.setProperty('--' + k, v + 'px');
  }
  for (const event of ['scroll', 'resize']) {
    globalThis.addEventListener(event, () => {
      if (modal.open) positionModal();
    }, { passive: true });
  }
  function show(heading, content, field = false) {
    pendingFocus = document.activeElement;
    modal.innerHTML =
      (content.includes('id="matches"')
        ? '<header class="cap">' + tap('cancel', 'down', t('Close', 'Schließen')) +
          '<h2 id="modal-heading">' + t('Suggestions', 'Vorschläge') + '</h2>' +
          art(flavour.toLowerCase(), 'runner') + '</header>'
        : '<div class="between"><h2 id="modal-heading">' + heading + '</h2>' +
          tap('cancel', 'close', t('Close', 'Schließen')) + '</div>') + content;
    positionModal();
    if (!modal.open) modal.showModal();
    if (field) {
      const input = modal.querySelector('input');
      input.focus();
      input.select();
    }
  }
  function shut() {
    if (modal.open) modal.close();
    if (pendingFocus?.isConnected) pendingFocus.focus({ preventScroll: true });
    pendingFocus = null;
  }
  function newName(id = '') {
    const item = id === 'new' ? '' : id ? label(id) : listTitle();
    const adding = id === 'new';
    const title = adding
      ? t('What do you need?', 'Was brauchst du?')
      : id
      ? t('Edit item', 'Artikel bearbeiten')
      : t('List name', 'Listenname');
    show(
      title,
      '<form id="edit" data-kind="' + id + '"><input id="name" autocomplete="off" maxlength="60" aria-label="' +
        title + '" placeholder="' + title + '" value="' + escape(item) +
        '" required><div id="validation" role="status"></div>' +
        (adding
          ? '<div id="matches"></div>'
          : '<button class="primary" type="submit">' + t('Save', 'Speichern') + '</button>') +
        (id && !adding ? muted('delete:' + id, t('Remove item', 'Artikel löschen')) : '') + '</form>',
      true,
    );
    if (adding) suggest();
  }
  function suggest() {
    const input = $('name').value.trim().toLowerCase();
    const key = lookup(input);
    const matches = Object.keys(labels).filter((id) => label(id).toLowerCase().includes(input) && id !== key);
    const submit = input
      ? button(
        key && listed(key) ? 'existing:' + key : 'submit',
        img(key || 'bag') + '<span>' +
          escape($('name').value.trim()) + '<small>' + (key && listed(key)
            ? t('Already on the list', 'Schon auf der Liste')
            : t('Add as typed', 'Wie eingegeben')) +
          '</small></span>',
        'row typed',
      )
      : '';
    $('matches').innerHTML = submit +
      matches.slice(0, 5).map((id) =>
        go(
          listed(id) ? 'existing:' + id : 'add:' + id,
          img(id),
          label(id),
          listed(id) ? t('On the list', 'Auf der Liste') : '',
        )
      ).join('');
  }
  modal.addEventListener('input', () => {
    if ($('matches')) suggest();
    if ($('validation')) $('validation').textContent = '';
  });
  modal.addEventListener('submit', (e) => {
    e.preventDefault();
    const id = e.target.dataset.kind;
    const value = $('name').value.trim();
    if (!value) {
      $('validation').textContent = t('Enter a name.', 'Gib einen Namen ein.');
      return;
    }
    if (!id) state.title = value;
    else {
      const target = idFor(value);
      if (target !== id && listed(target)) {
        $('validation').textContent = t('Already on the list.', 'Schon auf der Liste.');
        return;
      }
      if (id === 'new') add(target);
      else {
        const checked = state.done.has(id);
        state.items = state.items.filter((k) => k === id || k !== target).map((k) => k === id ? target : k);
        state.done.delete(id);
        if (checked) state.done.add(target);
        else state.done.delete(target);
        if (state.addedBy === id) state.addedBy = target;
      }
    }
    shut();
    state.notice = '';
    state.undo = '';
    draw(scene);
  });

  function legal(key) {
    const descriptions = {
      details: [
        planLabel(false) + ' · ' + price(false),
        t(
          "Snacklist Premium yearly, 1 year. The plan renews automatically for another year unless you cancel it at least 24 hours before the end of the period. Your Apple or Google account is charged when you confirm the purchase and at every renewal. You can manage and cancel the plan in the App Store's or Google Play's subscription settings.",
          'Snacklist Premium jährlich, Laufzeit 1 Jahr. Das Abo verlängert sich automatisch um ein Jahr, wenn du es nicht mindestens 24 Stunden vor Ende der Laufzeit kündigst. Bezahlt wird über dein Apple- bzw. Google-Konto, bei der Bestätigung des Kaufs und bei jeder Verlängerung. Verwalten und kündigen kannst du das Abo in den Abo-Einstellungen des App Store bzw. von Google Play.',
        ),
      ],
      restore: [
        t('Restore purchase', 'Kauf wiederherstellen'),
        t(
          'In the app, the store checks for a previous purchase. This preview cannot access your store account.',
          'In der App prüft der Store frühere Käufe. Diese Vorschau hat keinen Zugriff auf dein Konto.',
        ),
      ],
      terms: [
        t('Terms of Use', 'AGB'),
        t(
          'This prototype stops before opening the terms of use. No purchase takes place.',
          'Diese Vorschau öffnet die Nutzungsbedingungen nicht. Es findet kein Kauf statt.',
        ),
      ],
      privacy: [
        t('Privacy', 'Datenschutz'),
        t(
          'Your example stays in this tab. The app opens its full privacy policy here.',
          'Das Beispiel bleibt in diesem Tab. In der App öffnet sich hier die Datenschutzerklärung.',
        ),
      ],
    };
    const [name, body] = descriptions[key];
    show(name, '<p class="sub">' + body + '</p>' + next('cancel', t('Done', 'Fertig')));
  }
  async function copyQuestion() {
    const el = $('question');
    const status = $('copy-state');
    try {
      await navigator.clipboard.writeText(el.textContent);
      status.textContent = t(
        'Copied. Paste into your usual AI chat.',
        'Kopiert. Füge die Frage in deinen KI-Chat ein.',
      );
    } catch {
      const selection = globalThis.getSelection();
      if (selection && el.isConnected) {
        const range = document.createRange();
        range.selectNodeContents(el);
        selection.removeAllRanges();
        selection.addRange(range);
      }
      status.textContent = t('Select and copy the question below.', 'Markiere und kopiere die Frage unten.');
    }
  }
  function toggle(id) {
    const before = new Map(
      Array.from(
        phone.querySelectorAll('.grocery.live .check'),
        (el) => [el.dataset.action, el.parentElement.getBoundingClientRect().top],
      ),
    );
    if (listed(id)) state.done.add(id);
    else state.done.delete(id);
    state.undo = state.done.has(id) ? id : '';
    state.notice = state.undo ? t('Checked off · ', 'Abgehakt · ') + label(id) : '';
    draw('list', true, 'tick:' + id);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timing = {
      duration: 250,
      delay: state.undo ? 190 : 20,
      easing: 'cubic-bezier(.22,.62,.18,1)',
      fill: 'backwards',
    };
    for (const el of phone.querySelectorAll('.grocery.live .check')) {
      const row = el.parentElement;
      const offset = before.get(el.dataset.action) - row.getBoundingClientRect().top;
      if (offset) row.animate([{ transform: 'translateY(' + offset + 'px)' }, { transform: 'none' }], timing);
    }
    const labelHeading = phone.querySelector('.checked-title');
    if (labelHeading && state.done.size === 1 && state.undo) {
      labelHeading.animate([{ opacity: 0 }, { opacity: 1 }], timing);
    }
  }
  document.addEventListener('click', (e) => {
    const el = e.target.closest('button[data-action]');
    if (!el || el.disabled) return;
    const action = el.dataset.action;
    const [key, id] = action.split(':');
    if (key === 'submit') return $('edit').requestSubmit();
    if (key === 'cancel') return shut();
    if (modal.open) shut();
    if (key !== 'undo' && key !== 'tick' && !['lang', 'mode'].includes(key)) {
      state.notice = '';
      state.undo = '';
    }
    switch (key) {
      case 'reset':
        start(route);
        break;
      case 'route':
        start(id);
        break;
      case 'mode':
        dark = !dark;
        draw(scene, true, key);
        break;
      case 'lang':
        de = !de;
        state.notice = '';
        draw(scene, true, key);
        break;
      case 'open':
        forward('pick');
        break;
      case 'back':
        back();
        break;
      case 'save':
        state.history = [];
        draw('list');
        break;
      case 'leave':
      case 'dismiss':
        finish();
        break;
      case 'options':
        show(t('List options', 'Listenoptionen'), options());
        break;
      case 'rename':
        newName();
        break;
      case 'edit':
        newName(id);
        break;
      case 'search':
        newName('new');
        break;
      case 'existing':
        if (scene === 'list') newName(id);
        else draw('pick', true, 'delete:' + id);
        break;
      case 'add':
        add(id);
        draw(scene);
        break;
      case 'delete':
        state.items = state.items.filter((k) => k !== id);
        if (state.addedBy === id) state.addedBy = '';
        state.done.delete(id);
        draw(scene);
        break;
      case 'tick':
        toggle(id);
        break;
      case 'undo':
        if (state.undo) toggle(state.undo);
        break;
      case 'share':
        forward('share');
        break;
      case 'join':
      case 'accept':
        state.shared = true;
        finish(t('You and Alex share this list.', 'Du und Alex teilen diese Liste.'));
        break;
      case 'alex': {
        const newId = ['tomatoes', 'bread', 'milk', 'oil', 'salt', 'banana', 'paste', 'eggs', 'olives', 'yogurt']
          .find((id) => !listed(id));
        if (newId) {
          add(newId);
          state.addedBy = newId;
          state.notice = t('1 item added by Alex', '1 Artikel von Alex hinzugefügt');
        } else {state.notice = t(
            'All example items are on the list.',
            'Alle Beispiele stehen schon auf der Liste.',
          );}
        draw('list');
        $('view').querySelector('.scroll').scrollTop = 100000;
        break;
      }
      case 'voice':
        forward('voice');
        break;
      case 'speaker':
      case 'iphone':
        state.speaker = key === 'speaker';
        draw('voice', true, key);
        break;
      case 'meal':
        forward('meal');
        break;
      case 'recipe':
        state.recipe = id;
        state.pantry.clear();
        forward('pantry');
        break;
      case 'have':
        if (listed(id)) break;
        if (state.pantry.has(id)) state.pantry.delete(id);
        else state.pantry.add(id);
        draw('pantry', true, action);
        $('ann').textContent = count(needed().length) + t(' remaining', ' übrig');
        break;
      case 'preview':
        if (needed().length) forward('proof');
        break;
      case 'keep':
        state.accepted = needed();
        state.accepted.forEach(add);
        state.prompt = false;
        state.history = [];
        draw('result');
        break;
      case 'compat':
        forward('link');
        break;
      case 'copy':
        void copyQuestion();
        break;
      case 'plans':
        forward('offer');
        break;
      case 'lifetime':
      case 'yearly':
        state.life = key === 'lifetime';
        draw(scene, true, key);
        $('ann').textContent = buyText() + '. ' + renewal();
        break;
      case 'details':
      case 'terms':
      case 'privacy':
      case 'restore':
        legal(key);
        break;
      case 'buy':
        forward('handoff');
        break;
    }
  });
  document.addEventListener('change', (e) => {
    if (e.target.id === 'entry') start(e.target.value);
    if (e.target.id === 'flavour') {
      flavour = e.target.value;
      draw(scene, false);
      $('flavour').focus({ preventScroll: true });
    }
  });
  start(routeNames.includes(query.get('start')) ? query.get('start') : 'first', false);
})();
