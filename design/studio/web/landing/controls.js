// The checkbox still owns Space, taps, form state and change events.
// Only a horizontal drag starting at the track moves the thumb directly.
function draggableSwitch(input) {
  const track = input.parentElement.querySelector('.market-indicator');
  const travel = 22;
  let drag;
  let skipClick = false;
  input.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || input.disabled) return;
    skipClick = false;
    const rect = track.getBoundingClientRect();
    drag = {
      id:event.pointerId, x:event.clientX, y:event.clientY, on:input.checked,
      track:event.clientX >= rect.left && event.clientX <= rect.right,
    };
    input.setPointerCapture(event.pointerId);
  });
  input.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!skipClick && Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
    if (!skipClick && Math.abs(dx) <= Math.abs(dy)) drag.track = false;
    skipClick = true;
    if (!drag.track) return;
    drag.position = Math.max(0, Math.min(travel, (drag.on ? travel : 0) + dx));
    track.setAttribute('data-dragging','');
    track.style.setProperty('--drag', drag.position + 'px');
  });
  function finish(event) {
    if (event.pointerId !== drag?.id) return;
    const { position, on } = drag;
    drag = undefined;
    track.removeAttribute('data-dragging');
    track.style.removeProperty('--drag');
    if (event.type === 'pointerup' && position !== undefined && on === input.checked &&
        (position >= travel / 2) !== on) input.click();
  }
  for (const type of ['pointerup','pointercancel','lostpointercapture']) input.addEventListener(type,finish);
  input.addEventListener('click', event => {
    // A real pointer release can also synthesize a click after the drag.
    if (skipClick && event.detail > 0) {
      event.preventDefault();
      skipClick = false;
    }
  });
}

const byId = id => document.getElementById(id);
const theme = byId('theme');
const mode = byId('mode');
const language = byId('language');
let locale = 0;
const text = key => words[key][locale];

function appearance() {
  document.body.dataset.theme = theme.value;
  document.body.dataset.mode = mode.value;
  byId('runner').src = art[theme.value];
  byId('logo').src = mode.value === 'dark' ? art.reverse : art.full;
}
theme.onchange = appearance;
mode.onchange = appearance;

const field = byId('note');
const saved = byId('saved');
const message = byId('message');
const check = byId('bought');
const done = byId('done');
const edit = byId('edit');
const row = edit.parentElement;
function report(label) {
  message.dataset.label = label;
  message.textContent = text(label);
}
function closeEditor(changed) {
  field.form.hidden = true;
  edit.setAttribute('aria-expanded','false');
  row.toggleAttribute('data-saved',changed);
  edit.focus();
}
edit.onclick = () => {
  field.form.hidden = false;
  edit.setAttribute('aria-expanded','true');
  row.removeAttribute('data-saved');
  report('empty');
  field.focus();
};
check.onclick = () => {
  row.removeAttribute('data-saved');
  const wasBought = check.getAttribute('aria-checked') === 'true';
  check.setAttribute('aria-checked', String(!wasBought));
  report(wasBought ? 'back' : 'bought');
};
field.oninput = () => {
  report('empty');
  done.disabled = field.value.trim() === saved.textContent;
};
field.form.onsubmit = event => {
  event.preventDefault();
  if (done.disabled) return;
  field.value = field.value.trim();
  saved.textContent = field.value;
  done.disabled = true;
  report(saved.textContent ? 'detailsSaved' : 'detailsRemoved');
  closeEditor(true);
};
field.form.onreset = event => {
  event.preventDefault();
  field.value = saved.textContent;
  done.disabled = true;
  report('cancelled');
  closeEditor(false);
};

// The switch takes effect immediately. Time changes stay in the form until
// the simulated save succeeds. Nothing leaves this tab or survives a reload.
const reminder = byId('reminder');
const remind = byId('remind');
const schedule = byId('schedule');
const hour = byId('hour');
const minute = byId('minute');
const save = byId('save');
const discard = byId('discard');
const simulation = byId('simulation');
const values = () => ({ day:reminder.elements.when.value, hour:hour.value, minute:minute.value });
let committed = values();
let phase = 'idle';
draggableSwitch(remind);

function timing() {
  const draft = values();
  const dirty = Object.keys(draft).some(key => draft[key] !== committed[key]);
  const busy = phase === 'busy';
  const invalid = phase === 'invalid';
  const failed = phase === 'failed';
  const time = committed.hour + ':' + committed.minute;
  const summary = text(committed.day).replace('{time}',time);
  const current = dirty ? text('current') + ' ' + summary : summary;
  byId('summary').textContent = remind.checked ? current : text('off');
  reminder.setAttribute('aria-busy',String(busy));
  remind.disabled = busy;
  simulation.disabled = busy;
  schedule.disabled = busy || !remind.checked;
  discard.disabled = schedule.disabled || !dirty;
  // Retain keyboard focus while the pending submit button is guarded.
  save.disabled = !remind.checked || !dirty;
  save.setAttribute('aria-disabled',String(save.disabled || busy));
  save.textContent = text(busy ? 'saving' : failed ? 'retry' : 'save');
  if (invalid) {
    hour.setAttribute('aria-invalid','true');
    hour.setAttribute('aria-describedby','problem');
  } else {
    hour.removeAttribute('aria-invalid');
    hour.removeAttribute('aria-describedby');
  }
  byId('problem').textContent = invalid ? text('invalid') : failed ? text('failed') : '';
  byId('notice').textContent = phase === 'saved' ? text('saved') + ' ' + summary :
    phase === 'cancelled' ? text('cancelled') : '';
}
reminder.oninput = () => {
  if (phase === 'busy') return;
  if (phase !== 'invalid' || !remind.checked || hour.validity.valid) phase = 'idle';
  timing();
};
reminder.onreset = event => {
  event.preventDefault();
  if (discard.disabled) return;
  byId(committed.day).checked = true;
  hour.value = committed.hour;
  minute.value = committed.minute;
  phase = 'cancelled';
  timing();
  byId(committed.day).focus();
};
reminder.onsubmit = event => {
  event.preventDefault();
  if (phase === 'busy' || save.disabled) return;
  if (!hour.validity.valid) {
    phase = 'invalid';
    timing();
    hour.focus({preventScroll:true});
    hour.scrollIntoView({block:'center'});
    byId('problem').scrollIntoView({block:'nearest'});
    return;
  }
  const draft = values();
  draft.hour = draft.hour.padStart(2,'0');
  const interrupt = simulation.value === 'once';
  phase = 'busy';
  save.focus({preventScroll:true});
  timing();
  // Local preview only. A real integration awaits its own save operation.
  setTimeout(() => {
    if (interrupt) {
      phase = 'failed';
      simulation.value = 'normal';
    } else {
      committed = draft;
      hour.value = committed.hour;
      phase = 'saved';
    }
    const restore = document.activeElement === save;
    timing();
    if (restore) {
      if (!interrupt) remind.focus({preventScroll:true});
      (interrupt ? save : remind).scrollIntoView({block:'nearest'});
    }
  }, 650);
};

function translate() {
  document.documentElement.lang = locale ? 'de' : 'en';
  language.lang = locale ? 'en' : 'de';
  language.textContent = locale ? 'English' : 'Deutsch';
  for (const node of document.querySelectorAll('[data-label]')) {
    node.textContent = text(node.dataset.label);
  }
  check.setAttribute('aria-label',text('check'));
  edit.setAttribute('aria-label',text('edit'));
  field.placeholder = text('example');
  timing();
}
language.onclick = () => {
  locale = 1 - locale;
  translate();
};
byId('oat').src = art['oat-milk'];
appearance();
translate();
document.querySelector('main').hidden = false;
