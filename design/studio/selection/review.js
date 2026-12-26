const byId = (id) => document.getElementById(id);
const buttons = (group) => byId(group).querySelectorAll('button');
const label = (button, pressed) => button.setAttribute('aria-pressed', String(pressed));

let theme = 'Pickle';
let variant = 'colour';
let dark = false;
let german = false;

function compare() {
  const mode = dark ? 'dark' : 'light';
  const lang = german ? 'de' : 'en';
  const description = `${theme}, ${mode}, ${german ? 'German' : 'English'}`;
  label(byId('mode'), dark);
  label(byId('lang'), german);
  for (const button of buttons('flavours')) label(button, theme === button.textContent);
  byId('compare').dataset.active = variant;
  for (const button of buttons('options')) {
    const fill = button.dataset.fill;
    label(button, variant === fill);
    const image = byId(fill).querySelector('img');
    image.src = selection.shots[[theme.toLowerCase(), mode, fill, lang].join('-')];
    const colour = fill === 'ink' ? 'ink' : 'theme colour';
    image.alt =
      `${description}. Oat milk, Supermarket and notifications on. Selected controls use ${colour}.`;
  }
  byId('status').textContent = description;
}

for (const [name, cover] of Object.entries(selection.covers)) {
  const button = document.createElement('button');
  button.textContent = name;
  button.style.setProperty('--cover', cover);
  button.onclick = () => {
    theme = name;
    compare();
  };
  byId('flavours').append(button);
}
for (const button of buttons('options')) {
  button.onclick = () => {
    variant = button.dataset.fill;
    compare();
  };
}
byId('mode').onclick = () => {
  dark = !dark;
  compare();
};
byId('lang').onclick = () => {
  german = !german;
  compare();
};
compare();

const examples = {
  focus: 'A blue focus ring surrounds Oat milk.',
  hover: 'A faint tint sits behind Bananas.',
  press: 'A stronger tint shows that Bananas is pressed.',
  off: 'The switch thumb is on the left and notifications are off.',
  disabled: 'Muted controls still show the last selection.',
};
function inspect(choice) {
  for (const button of buttons('states')) label(button, button === choice);
  const state = choice.dataset.state;
  byId('state-name').textContent = choice.textContent;
  byId('sample').src = selection.shots[state];
  byId('sample').alt = examples[state];
}
for (const button of buttons('states')) button.onclick = () => inspect(button);
inspect(byId('states').firstElementChild);
byId('large').src = selection.shots.large;
