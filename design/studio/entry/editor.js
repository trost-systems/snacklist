// Each tap selects the next captured state. Bounds are exported by Flutter.
const find = (selector) => document.querySelector(selector);
const actions = {
  list: ['Four on the list.', 'Tap the name to edit. The box on the left is for checking them off.', 'Tap Bananas', 'row', 'open'],
  open: ['Six bananas, two ripe.', 'There are four on the list. Tap + twice to make it six. Cancel leaves the original four alone.', 'Tap + for five', 'quantity-plus', 'five'],
  five: ['One more.', 'You’re still editing. Tap + again or use − to go back to four.', 'Tap + for six', 'quantity-plus', 'six'],
  six: ['Which six?', 'Two are for banana bread today. Tap Details to add “Two ripe” so the person shopping knows what to pick.', 'Add “Two ripe”', 'properties', 'note'],
  note: ['Ready to share?', 'Done saves both changes together. Try Cancel to see the original list instead.', 'Tap Done', 'done', 'saved'],
  saved: ['Six bananas, two ripe.', 'The quantity and note are on the same row. The box is still empty for the person shopping.', 'Replay from four', null, 'list'],
};
const labels = { list: 'List', open: 'Edit', note: 'Details', saved: 'Saved' };
const alt = {
  list: 'Groceries with four bananas.',
  open: 'Editing Bananas. Quantity 4, empty Details and Brand.',
  five: 'Quantity 5, empty Details and Brand.',
  six: 'Quantity 6, empty Details and Brand.',
  note: 'Quantity 6, Details set to Two ripe.',
  saved: 'Groceries with six bananas and the note Two ripe.',
};
let theme = 'pickle';
let mode = 'light';
let current = 'open';
const screen = find('.screen');
const capture = document.createElement('div');
capture.id = 'capture';
capture.setAttribute('role', 'img');
find('#image').replaceWith(capture);
const next = find('#next');
const mainHit = find('#hit');
function extraHit() {
  const button = document.createElement('button');
  button.className = 'hit';
  screen.append(button);
  return button;
}
const minus = extraHit();
const cancel = extraHit();
function mark(name, value) {
  for (const button of document.querySelectorAll('[data-' + name + ']')) {
    button.setAttribute('aria-pressed', String(button.dataset[name] === value));
  }
}
function target(button, key, label, step) {
  button.hidden = !key;
  if (!key) return;
  const [x, y, w, h] = review.targets[theme + '-' + mode][key];
  button.dataset.action = key;
  button.setAttribute('aria-label', label + ' in the capture');
  button.style.cssText = 'left:' + x/358*100 + '%;top:' + y/699*100
    + '%;width:' + w/358*100 + '%;height:' + h/699*100 + '%';
  button.onclick = () => show(step);
}
function show(step) {
  const wasFocused = screen.contains(document.activeElement);
  current = step;
  const key = theme + '-' + mode;
  const swatch = find('[data-theme="' + theme + '"]');
  mark('theme', theme);
  mark('mode', mode);
  mark('step', labels[step] ? step : 'open');
  find('main').style.setProperty('--sign', swatch.style.getPropertyValue('--flavour'));
  find('main').style.setProperty('--ink', swatch.style.getPropertyValue('--on-flavour'));
  screen.style.setProperty('--focus', mode === 'dark' ? '#a7cfff' : '#243cd0');
  const [title, body, prompt, tap, to] = actions[step];
  find('h1').textContent = title;
  find('#note').textContent = body;
  find('#next span').textContent = prompt;
  next.onclick = () => show(to);
  capture.setAttribute('aria-label', swatch.textContent.trim() + ' in ' + mode + ' mode. ' + alt[step]);
  capture.replaceChildren(...review.frames[key][step].map(([height, id]) => {
    const strip = document.createElement('img');
    strip.alt = '';
    strip.src = review.parts[id];
    strip.style.height = height/699*100 + '%';
    return strip;
  }));
  target(mainHit, tap, prompt, to);
  target(minus, ['five', 'six'].includes(step) && 'quantity-minus', 'Decrease quantity', step === 'five' ? 'open' : 'five');
  target(cancel, !['list', 'saved'].includes(step) && 'cancel', 'Cancel the edit', 'list');
  if (wasFocused && !screen.contains(document.activeElement.closest('.hit:not([hidden])'))) {
    (mainHit.hidden ? next : mainHit).focus({ preventScroll: true });
  }
}
for (const [step, label] of Object.entries(labels)) {
  const button = document.createElement('button');
  button.dataset.step = step;
  button.textContent = label;
  button.onclick = () => show(step);
  find('.steps').append(button);
}
for (const button of document.querySelectorAll('[data-theme]')) {
  button.onclick = () => { theme = button.dataset.theme; show(current); };
}
for (const button of document.querySelectorAll('[data-mode]')) {
  button.onclick = () => { mode = button.dataset.mode; show(current); };
}
for (const panel of document.querySelectorAll('details')) {
  panel.ontoggle = () => { if (!panel.open) panel.querySelector('video')?.pause(); };
}
show(current);
