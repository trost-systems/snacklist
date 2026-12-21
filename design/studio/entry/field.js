// The targets follow the 358 logical-pixel Flutter captures in this journey.
// A tap advances to the next recorded state. There is no live list.
const one = (selector) => document.querySelector(selector);
const keys = Object.keys(captures['pickle-light']);
const compact = !keys.includes('list');
const script = {
  list: ['List', 'The bottle is empty.', 'Catch the thought while you’re still in the kitchen. Tap the field to see the first three letters.', 'Type “oli”', [6, 630, 346, 68]],
  type: ['Type', 'The last drop.', 'You just poured the last of the oil. You’ve typed “oli”. Tap the extra virgin one you bought before.', 'Tap Olive oil', [8, 131, 342, 64]],
  add: ['Add', 'One tap later.', 'Is the oil already on your list? Before you put your phone away, make it two bottles.', 'Tap +', [110, 269, 49, 48]],
  adjust: ['Quantity', 'Two bottles, one row.', 'Now someone else asks for oil. Try entering the name again to see what happens.', 'Type “Olive oil”', [6, 386, 346, 67]],
  match: ['Match', 'Already there.', 'You can edit the saved item, tick it off or add a separate one. The chevron closes the sheet.', compact ? 'Start again' : 'Close suggestions', compact ? null : [4, 3, 48, 48]],
  shop: ['Shop', 'Now you’re at the shop.', 'Both bottles are in your basket. Tap the box beside the oil. The name opens the editor.', 'Tick off Olive oil', [0, 176, 48, 52]],
  tick: ['Tick', 'Wrong box?', 'There’s still time to undo a stray tap. Look for the notice above the input.', 'Tap Undo', [255, 566, 91, 52]],
  back: ['Undo', 'Back in its place.', 'The same two bottles are back, with the note and store intact.', 'Replay', null],
};
const image = one('#image');
const target = one('#hit');
const steps = one('.steps');
const next = one('#next');
let theme = 'pickle';
let mode = 'light';
let current = keys[0];
function select(selector, property, value) {
  for (const button of document.querySelectorAll(selector)) {
    button.setAttribute('aria-pressed', String(button.dataset[property] === value));
  }
}
function draw() {
  const [, title, description, prompt, bounds] = script[current];
  const tall = ['list', 'shop', 'tick', 'back'].includes(current);
  const height = tall ? 699 : 453;
  const swatch = one('[data-theme="' + theme + '"]');
  select('[data-theme]', 'theme', theme);
  select('[data-mode]', 'mode', mode);
  select('[data-step]', 'step', current);
  one('main').style.setProperty('--sign', swatch.style.getPropertyValue('--flavour'));
  one('main').style.setProperty('--ink', swatch.style.getPropertyValue('--on-flavour'));
  image.height = height;
  image.alt = swatch.innerText.trim() + ' in ' + mode + ' mode. ' + title + ' ' + description;
  image.src = captures[theme + '-' + mode][current];
  one('h1').textContent = title;
  one('#note').textContent = description;
  one('#next span').textContent = prompt;
  target.setAttribute('aria-label', prompt + ' in the capture');
  target.hidden = !bounds;
  if (bounds) {
    const [x, y, w, h] = bounds;
    const ring = mode === 'dark' && !['match', 'tick'].includes(current) ? '#a7cfff' : '#243cd0';
    target.style.cssText = 'left:' + x/358*100 + '%;top:' + y/height*100
      + '%;width:' + w/358*100 + '%;height:' + h/height*100 + '%;--focus:' + ring;
  }
}
function goTo(step) {
  const inside = document.activeElement === target;
  current = step;
  draw();
  if (inside && target.hidden) next.focus({ preventScroll: true });
}
for (const step of keys) {
  const button = document.createElement('button');
  button.dataset.step = step;
  button.textContent = script[step][0];
  button.addEventListener('click', () => goTo(step));
  steps.append(button);
}
steps.classList.toggle('long', !compact);
for (const button of document.querySelectorAll('[data-theme]')) {
  button.addEventListener('click', () => {
    theme = button.dataset.theme;
    draw();
  });
}
for (const button of document.querySelectorAll('[data-mode]')) {
  button.addEventListener('click', () => {
    mode = button.dataset.mode;
    draw();
  });
}
for (const action of [next, target]) {
  action.addEventListener('click', () => goTo(keys[(keys.indexOf(current) + 1) % keys.length]));
}
draw();
