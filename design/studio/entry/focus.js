// One working list. The guide and the manual controls drive the same form.
document.title = 'Snacklist · Quick Add';
const nav = $('nav');
const testCases = ['usual', 'long', 'duplicate'];
const steps = testCases.map((key) => $('[data-example=' + key + ']'));
const play = document.createElement('button');
play.id = 'play';
const heading = document.createElement('strong');
heading.id = 'study';
nav.prepend(heading, play);
nav.append(...steps, $('[data-example=empty]'), $('#restart'));
const oldTools = comparison.tools;
const oldPrepare = comparison.prepare;
// Open on the changed interaction. The guided run builds the same list
// from scratch, starting with no oat milk.
example = 'match';
examples.match = ['Oat milk', 'Hafermilch'];
descriptions.match = [
  'Edit the existing item or add a different variety.',
  'Bearbeite den Artikel oder füge eine andere Sorte hinzu.',
];
let playing = null;
// In the standalone study a phone's keyboard can consume more than the
// simulated inset. Keep both ends of the sheet in the visual viewport.
if (globalThis === globalThis.top && globalThis.visualViewport) {
  const viewport = globalThis.visualViewport;
  const fit = () => {
    const active = document.activeElement?.closest('.device');
    const phone = $('.device');
    if (!phone || viewport.scale !== 1) return;
    const constrained = active && viewport.width <= 600 && viewport.height < 605;
    $('main').classList.toggle('compactViewport', !!constrained && viewport.height < 478);
    if (!constrained) {
      phone.style.removeProperty('--room');
      return;
    }
    const cap = $('main').classList.contains('short') ? 376 : 586;
    phone.style.setProperty(
      '--room',
      Math.max(300, Math.min(cap, Math.floor(viewport.height) - 8)) + 'px',
    );
    const y = phone.getBoundingClientRect().bottom - viewport.offsetTop - viewport.height + 4;
    if (y > 0) globalThis.scrollBy(0, y);
    if (phone.querySelector('.composer')) markRows('Anna');
  };
  viewport.addEventListener('resize', fit);
  pair.addEventListener('focusin', () => requestAnimationFrame(fit));
  pair.addEventListener('focusout', () => requestAnimationFrame(fit));
}
const milkName = () => tr('Oat milk', 'Hafermilch');
const screen = () => hostFor('Anna');
const field = () => screen().querySelector('[name=entry]');
const type = (text) => {
  const input = field();
  input.value = text;
  input.dispatchEvent(new Event('input', { bubbles: true }));
};
const onList = () => {
  const v = views.Anna;
  return v.list.items.find((r) => r.id === (v.match ?? v.fresh.at(-1))) ??
    v.list.items.find((r) => itemTitle(r) === milkName()) ??
    v.list.items.find((r) => r.key === 'banana') ?? v.list.items[0];
};

function updatePlay() {
  play.textContent = playing ? tr('Stop demo', 'Stopp') : tr('Play demo', 'Abspielen');
  play.setAttribute('aria-pressed', String(!!playing));
}
function syncGuide(state) {
  const current = ['search', 'adjust', 'match'].indexOf(state);
  for (const [i, step] of steps.entries()) step.setAttribute('aria-pressed', String(i === current));
  $('[data-example=empty]').setAttribute('aria-pressed', String(state === 'list'));
  $('#guide').textContent = ({
    search: tr('Tap a suggestion to add it.', 'Tippe zum Hinzufügen auf einen Vorschlag.'),
    adjust: tr(
      'Change the quantity or start typing the next item.',
      'Ändere die Menge oder tippe den nächsten Artikel ein.',
    ),
    match: tr(
      'Tap the existing item to edit it, or add another.',
      'Tippe zum Bearbeiten auf den Artikel oder füge einen weiteren hinzu.',
    ),
    list: tr('Tap the field to start a new search.', 'Tippe ins Feld, um einen Artikel zu suchen.'),
  })[state] ?? '';
}

function sheetState(box) {
  if (box.hidden) return 'list';
  if (box.querySelector('.adjust')) return 'adjust';
  return box.querySelector('.onList') ? 'match' : 'search';
}
function moveSheet(box, v, previous) {
  const state = sheetState(box);
  const device = box.closest('.device');
  const board = device.querySelector('.rows');
  const searching = state === 'search' || state === 'match';
  board.inert = searching;
  // Keep Undo beside the input so a check-off never moves the close button.
  const notice = device.querySelector('.notice');
  if (notice && searching && box.nextElementSibling !== notice) box.after(notice);
  if (notice && !searching && notice.parentElement !== device) box.parentElement.before(notice);
  if (state === 'adjust') showTarget(v);
  device.dataset.state = state;
  syncGuide(state);
  if (!previous || state === previous.state || reduced()) return;
  const timing = { duration: motion.medium, easing: 'cubic-bezier(.2,0,0,1)' };
  // Keep the frame still. Only the matching section and the rows it
  // displaces move when the last character is typed or erased.
  if (searching && previous.results) {
    const group = box.querySelector('.onList');
    if (group) {
      // Move the existing options down before the saved label fades in.
      const expand = group.animate([{ height: '0px' }, { height: group.offsetHeight + 'px' }], timing);
      expand.onfinish = () => {
        if (group.isConnected) showPosition(group.parentElement);
      };
      group.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: motion.release,
        delay: motion.press,
        fill: 'backwards',
      });
    } else if (previous.inset) {
      box.querySelector('[role=listbox]').animate([
        { transform: 'translateY(' + previous.inset + 'px)' },
        { transform: 'translateY(0)' },
      ], timing);
    }
    return;
  }
  for (const a of box.getAnimations()) a.cancel();
  const top = box.hidden
    ? box.nextElementSibling.getBoundingClientRect().top
    : box.getBoundingClientRect().top;
  const delta = previous.top - top;
  if (!delta) return;
  const move = (el, y) =>
    el.animate([
      { transform: 'translateY(' + y + 'px)' },
      { transform: 'translateY(0px)' },
    ], timing);
  if (!box.hidden) move(box, delta);
  // Carry the previous results down with the top edge until the controls
  // are in reach. Never leave a second selectable copy in the document.
  device.querySelector('.departing')?.remove();
  if (delta < 0 && previous.results && (state === 'adjust' || state === 'list')) {
    const outgoing = document.createElement('div');
    outgoing.className = 'departing';
    outgoing.inert = true;
    previous.results.className = 'formerOptions';
    outgoing.append(...previous.nodes);
    for (const el of outgoing.querySelectorAll('[data-act],[id]')) {
      el.removeAttribute('data-act');
      el.removeAttribute('id');
    }
    box.parentElement.append(outgoing);
    previous.results.style.height = previous.height + 'px';
    previous.results.scrollTop = previous.offset;
    const slide = move(outgoing, delta);
    // On dismissal keep an opaque surface between the two sets of rows.
    // When controls replace the picks, fade onto the solid control strip.
    const exit = state === 'list' ? slide : outgoing.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: motion.short / 2,
      fill: 'forwards',
    });
    exit.onfinish = () => outgoing.remove();
  }
  if (searching) {
    device.querySelector('header').animate([{ opacity: 1 }, { opacity: 0 }, { opacity: 0 }], timing);
  }
  if (state === 'adjust') {
    const target = board.querySelector('[data-row="' + v.adjusting + '"]');
    target?.animate([{ opacity: 0, transform: 'translateY(-8px)' }, {
      opacity: 1,
      transform: 'translateY(0)',
    }], timing);
    for (const controls of box.querySelectorAll('.grip,.adjust')) {
      controls.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: motion.release,
        delay: motion.short / 2,
        fill: 'backwards',
      });
    }
  }
}

function showTarget(v) {
  const item = adjusted(v);
  const grip = screen().querySelector('.picks .grip');
  if (!item || !grip) return;
  const label = [itemTitle(item), item.brand, item.details].filter(Boolean).join(' · ');
  grip.innerHTML = '<b>' + esc(label) + '</b>' + icon('expand_more');
  grip.setAttribute('aria-label', tr('Close controls for ', 'Schließen · ') + label);
  grip.nextElementSibling.setAttribute('role', 'group');
  grip.nextElementSibling.setAttribute('aria-label', label);
}
pair.addEventListener('input', (e) => {
  if (e.target.matches('.inlineInput')) showTarget(views.Anna);
});

Object.assign(comparison, {
  people: ['Anna'],
  showAllMatches: true,
  previewing() {
    return !!playing;
  },
  label() {
    return tr('Weekly shop', 'Einkauf');
  },
  prepare(u, v) {
    oldPrepare.call(this, u, v);
    if (example === 'match') {
      const { details, sampleDetails } = v.list.history[1];
      const saved = { ...row('Oat milk', 'Hafermilch', 'milk', '3'), details, sampleDetails };
      v.list.items.unshift(saved);
      v.list.order.unshift(saved.id);
    }
    // Keep an empty query useful when the shopper enters from the list.
    v.list.history.push(
      row('Tomatoes', 'Tomaten', 'tomato'),
      row('Milk', 'Milch', 'milk'),
      row('Toothpaste', 'Zahnpasta', 'paste', '', '', 1),
      row('Bread', 'Brot', 'bread'),
    );
  },
  measure(box) {
    const state = box.closest('.device').dataset.state;
    if (!state) return null;
    const top = (box.hidden ? box.nextElementSibling : box).getBoundingClientRect().top;
    const results = box.querySelector('.options');
    return {
      top,
      state,
      results,
      inset: box.querySelector('.onList')?.offsetHeight ?? 0,
      height: results?.offsetHeight,
      offset: results?.scrollTop,
      nodes: [...box.children],
    };
  },
  resize: moveSheet,
  handle() {
    const label = tr('Suggestions', 'Vorschläge');
    return '<div class="pickerTop">' +
      btn('closePicks', icon('expand_more'), 'grip', tr('Close suggestions', 'Vorschläge schließen')) +
      '<strong>' + label + '</strong>' + character(colors.Anna) + '</div>';
  },
  existing(v) {
    const matches = matchingRows(v);
    if (!matches.length) return '';
    const label = tr('Already on your list', 'Schon auf der Liste');
    return '<div class="onList" role="group" aria-label="' + label + '"><strong>' + label + '</strong>' +
      matches.map(renderRow).join('') + '</div>';
  },
  showMatch(desc) {
    desc.innerHTML = '<span class="editHint">' + icon('edit') + tr('Edit', 'Bearbeiten') + '</span>';
  },
  tools() {
    oldTools.call(this);
    heading.textContent = tr('Quick Add', 'Schnelleingabe');
    updatePlay();
    const copy = de
      ? [
        ['Hafer', 'Vorschlag wählen', 'Suche „2 hafer“ und wähle Ungesüßt.'],
        ['Menge', 'Menge ändern', 'Mach aus zwei Packungen drei.'],
        ['Auf Liste', 'Noch einmal suchen', 'Tippe „Hafermilch“ und bearbeite den vorhandenen Eintrag.'],
      ]
      : [
        ['2 oat', 'Pick a suggestion', 'Try “2 oat” and choose Unsweetened.'],
        ['Adjust', 'Adjust the item', 'Change two cartons to three.'],
        ['On list', 'Find it again', 'Type “oat milk” to edit the item you already have.'],
      ];
    steps.forEach((step, i) => {
      const [compact, title, caption] = copy[i];
      step.innerHTML = '<span class="compact">' + compact + '</span><span class="stepNumber">' +
        (i + 1) + '</span><span class="explain"><b>' + title + '</b><small>' + caption +
        '</small></span>';
    });
    $('[data-example=empty]').textContent = tr('Start from the list', 'Mit der Liste starten');
    $('#shortPhone').textContent = tr('Short phone', 'Klein');
    setTitle('#restart', tr('Reset example', 'Beispiel zurücksetzen'));
    syncGuide(screen()?.querySelector('.device')?.dataset.state);
  },
});

// Only localize the built-in samples. Leave a shopper's own notes alone.
const localize = $('#lang').onclick;
$('#lang').onclick = () => {
  const v = views.Anna;
  if (v.match) v.example = v.match;
  for (const item of [...v.list.items, ...v.list.recent]) {
    const pair = item.sampleDetails;
    if (pair && item.details === tr(...pair)) item.details = pair[de ? 0 : 1];
  }
  localize();
};

// The examples are shortcuts, including when a previous run finished in Edit.
function startAt(key) {
  example = key;
  reset();
}
function startOver() {
  stopDemo();
  startAt('usual');
}
function pickMilk() {
  const item = screen().querySelector('[data-act="pick:2"]');
  item.click();
}
steps[0].onclick = startOver;
steps[1].onclick = () => {
  stopDemo();
  startAt('usual');
  pickMilk();
};
steps[2].onclick = () => {
  stopDemo();
  if (!field() || !onList()) startAt('match');
  else type(itemTitle(onList()));
};
$('[data-example=empty]').onclick = () => {
  stopDemo();
  startAt('empty');
};
$('#restart').onclick = startOver;

// Preview without bringing up a software keyboard. Interrupt on any real interaction.
function stopDemo() {
  if (!playing) return;
  clearTimeout(playing.timer);
  playing = null;
  updatePlay();
  screen()?.querySelector('.previewTap')?.classList.remove('previewTap');
}
function demoPlan() {
  let time = 0;
  const events = [];
  function after(delay, action) {
    time += delay;
    events.push({ time, action });
  }
  function spell(text) {
    for (let i = 1; i <= text.length; i++) after(125, () => type(text.slice(0, i)));
  }
  function press(selector, action) {
    after(0, () => {
      const el = screen().querySelector(selector);
      const scroller = el.closest('.options');
      if (scroller && el.offsetTop + el.offsetHeight > scroller.clientHeight) {
        scroller.scrollTop = el.offsetTop + el.offsetHeight - scroller.clientHeight;
      }
      el.classList.add('previewTap');
    });
    after(230, () => {
      screen().querySelector(selector)?.classList.remove('previewTap');
      action();
    });
  }
  time += 750;
  press('[name=entry]', () => type(''));
  time += 700;
  spell(examples.usual[de ? 1 : 0]);
  time += 1350;
  press('[data-act="pick:2"]', pickMilk);
  time += 1550;
  press('[data-act=more]', () => screen().querySelector('[data-act=more]').click());
  time += 1300;
  spell(milkName());
  time += 2100;
  press('.pickerTop .grip', () => screen().querySelector('.pickerTop .grip').click());
  after(1300, stopDemo);
  return events;
}
function playDemo() {
  if (playing) return stopDemo();
  const run = playing = {};
  startAt('empty');
  updatePlay();
  const events = demoPlan();
  let index = 0;
  function nextEvent() {
    if (playing !== run || index >= events.length) return;
    const evt = events[index++];
    run.timer = setTimeout(() => {
      if (playing !== run) return;
      evt.action();
      nextEvent();
    }, evt.time - (events[index - 2]?.time ?? 0));
  }
  nextEvent();
}
play.onclick = playDemo;
for (const event of ['pointerdown', 'keydown', 'wheel', 'input']) {
  document.addEventListener(event, (e) => {
    if (e.isTrusted && !play.contains(e.target)) stopDemo();
  }, true);
}
