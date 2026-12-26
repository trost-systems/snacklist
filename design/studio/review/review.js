/*TRIP*/
const parts = [
  {
    label: 'Lettering',
    heading: 'Which lettering feels more like Snacklist?',
    items: ['Market', 'Sprig'],
    pick: 1,
    source: 'lettering',
    why:
      'B · Sprig. The slight lean makes the name feel quick, and the leaf on the i echoes the apple. A · Market has a steadier rhythm. Try both in the small header before deciding.',
  },
  {
    label: 'Theme',
    heading: 'How much should a theme change?',
    items: ['Sign only', 'Whole list'],
    pick: 1,
    source: 'colour',
    why:
      'B · Whole list. A hint of the sign colour on paper makes Berry and Pickle feel personal. Try dark mode and Error. Focus, errors and the apple should stay easy to recognise in every theme.',
  },
  {
    label: 'Controls',
    heading: 'How should a selection stand out?',
    items: ['Ink', 'Colour'],
    pick: 1,
    why:
      'B · Colour. The filled shapes pick up the list’s accent. The tick, dot and switch position still work in grayscale. I’d keep A · Ink if it’s faster to scan.',
  },
  {
    label: 'Story',
    heading: 'What should people see first?',
    items: ['Last drop', 'Back to dinner'],
    pick: 0,
    source: 'campaign',
    why:
      'A · Last drop. You know the bottle is empty before you read a word. The caption gives people a habit to try tonight. I’d bring Pickle back for a series about the meals that almost went wrong.',
  },
];
const tabs = parts.map((p) => p.label).concat('Kit');
const answers = parts.map((p) => p.pick);
const notes = parts.map(() => '');
const panels = parts.map(() => ({}));
const prefs = { theme: 'Pickle', mode: 'light', lang: 'en' };
let index = 0;
const byId = (id) => document.getElementById(id);
const answerButtons = Array.from(byId('answers').children);
const tabButtons = tabs.map((label, i) => {
  const button = document.createElement('button');
  button.setAttribute('role', 'tab');
  button.setAttribute('aria-controls', 'panel');
  button.id = 'step-' + i;
  button.textContent = label;
  button.addEventListener('click', () => show(i));
  byId('steps').append(button);
  return button;
});
const decision = (i) => answers[i] ?? parts[i].pick;
const wording = (i, answer) => (answer === 0 ? 'A' : 'B') + ' · ' + parts[i].items[answer];
const count = () => answers.filter((a) => a !== null).length;
const preference = (i) => parts[i].items[decision(i)];
const feedback = () =>
  parts.map(({ label }, i) => {
    const vote = answers[i] === null ? 'open' : wording(i, answers[i]);
    return label + ' — ' + vote + (notes[i].trim() ? '\n' + notes[i].trim() : '');
  }).join('\n');

let data;
let trip;
const seen = [...answers];
const preview = byId('preview');
const variants = [...byId('variants').children];
const quick = byId('quick-pick');
const purchased = [false, false, false];
const inKit = () => index === parts.length;
const extent = () => decision(1) === 0 ? 'sign' : 'whole';

function updatePreview() {
  preview.hidden = index === 0 || inKit();
  if (preview.hidden) return;
  preview.dataset.step = index;
  for (const [j, button] of variants.entries()) {
    const type = document.createElement('span');
    type.textContent = 'Preview ' + (j === 0 ? 'A' : 'B');
    const saved = answers[index] === j;
    button.dataset.saved = String(saved);
    button.setAttribute('aria-pressed', String(seen[index] === j));
    button.setAttribute(
      'aria-label',
      type.textContent + ' ' + parts[index].items[j] + (saved ? ', your pick' : ''),
    );
    button.replaceChildren(type, parts[index].items[j]);
  }
  const picked = answers[index] === seen[index];
  quick.setAttribute('aria-pressed', String(picked));
  quick.textContent = (picked ? 'Picked ' : 'Pick ') + (seen[index] === 0 ? 'A' : 'B');
}
function previewVariant(j) {
  if (!index || inKit()) return;
  seen[index] = j;
  updatePreview();
  if (index === 2) trip.preview(byId('examples'), j);
  else {
    const field = index === 1 ? 'variant' : 'choice';
    const value = (index === 1 ? ['sign', 'whole'] : ['a', 'b'])[j];
    panels[index][field] = value;
    byId('examples').querySelector('iframe').contentWindow.postMessage({
      kind: 'market-switch',
      field,
      value,
    }, '*');
  }
}
function choose(j) {
  answers[index] = answers[index] === j ? null : j;
  previewVariant(j);
  progress();
}
for (const [j, button] of variants.entries()) button.onclick = () => previewVariant(j);
quick.onclick = () => choose(seen[index]);

function progress() {
  for (const [i, button] of tabButtons.entries()) {
    const valid = i < parts.length && answers[i] !== null;
    button.dataset.done = String(valid);
    button.setAttribute('aria-label', valid ? tabs[i] + ', picked ' + wording(i, answers[i]) : tabs[i]);
  }
  byId('progress').textContent = count() + ' of ' + parts.length + ' picked';
  if (!inKit()) {
    answerButtons.forEach((button, j) => {
      button.setAttribute('aria-pressed', String(answers[index] === j));
    });
    byId('next').textContent = index === parts.length - 1 ? 'See kit' : 'Next · ' + tabs[index + 1];
  }
}

function frame(holder, source, title, options, single = false) {
  const iframe = document.createElement('iframe');
  iframe.setAttribute('title', title);
  iframe.setAttribute('sandbox', 'allow-scripts');
  iframe.setAttribute(
    'height',
    String(single ? 400 : source === 'campaign' ? 690 : source === 'colour' ? 610 : 405),
  );
  const name = decision(0);
  const setup = { options, brand: data.logos[name], word: data.words[name] };
  if (single && source === 'colour') {
    setup.added = data.added[prefs.lang];
    setup.purchased = purchased;
    setup.fill = decision(2) === 0 ? 'ink' : 'colour';
  }
  const css = single ? data.single : data.comparison;
  const init = '<style>' + css + '</style><script>globalThis.marketExample=' +
    JSON.stringify(setup).replaceAll('<', '\\u003c') + ';<\/script>';
  iframe.srcdoc = data[source].replace('</head>', () => init + '</head>');
  holder.replaceChildren(iframe);
}

globalThis.addEventListener('message', (event) => {
  if (event.data?.kind !== 'market-preview') return;
  const live = [...byId('panel').querySelectorAll('iframe')].find((frame) =>
    frame.contentWindow === event.source
  );
  if (!live) return;
  const { height, options } = event.data;
  if (Number.isFinite(height) && height > 0 && height < 5000) {
    live.height = String(height + 2);
    live.dataset.ready = 'true';
  }
  if (inKit() && live.parentNode === byId('controls')) {
    const { row, checked } = event.data;
    if (Number.isInteger(row) && row >= 0 && row < purchased.length && typeof checked === 'boolean') {
      purchased[row] = checked;
    }
  }
  if (options && !inKit()) {
    const known = [
      'view',
      'lang',
      'modePick',
      'flavour',
      'variant',
      'example',
      'surface',
      'choice',
      'details',
    ];
    for (const key of known) {
      if (Object.hasOwn(options, key)) panels[index][key] = options[key];
    }
    if (['de', 'en'].includes(options.lang)) prefs.lang = options.lang;
    if (['light', 'dark'].includes(options.modePick)) prefs.mode = options.modePick;
    if (Object.hasOwn(data.covers, options.flavour)) prefs.theme = options.flavour;
  }
});

function showKit() {
  const original = parts.every((p, i) => p.pick === answers[i]);
  byId('explanation').textContent = original
    ? 'Selected on 20 December 2026. Change the shopper’s theme and watch what stays the same on the shared list.'
    : 'Local comparison. Open choices use the selected design in the picture. Reload to restore all four decisions.';
  byId('story-heading').textContent = preference(3) + ' · ' + preference(0);
  byId('app-heading').textContent = preference(1) + ' · ' + preference(2);
  const route = decision(3) === 0 ? 'a' : 'b';
  frame(byId('cover'), 'campaign', 'Selected campaign example', {
    choice: route,
    lang: prefs.lang,
    surface: 'feed',
  }, true);
  frame(byId('controls'), 'colour', 'Mia’s shared shopping list', {
    variant: extent(),
    flavour: prefs.theme,
    modePick: prefs.mode,
    lang: prefs.lang,
    example: 'added',
  }, true);
  trip.combined(byId('mix'), showKit);
  byId('result').value = feedback();
  byId('copied').textContent = '';
}

function show(next) {
  index = next;
  updatePreview();
  byId('panel').setAttribute('aria-labelledby', tabButtons[index].id);
  for (const [i, button] of tabButtons.entries()) {
    button.setAttribute('aria-selected', String(index === i));
    button.tabIndex = i === index ? 0 : -1;
  }
  byId('decision').hidden = inKit();
  byId('examples').hidden = inKit();
  byId('kit').hidden = !inKit();
  byId('cover').replaceChildren();
  byId('examples').replaceChildren();
  byId('controls').replaceChildren();
  progress();
  const part = parts[index];
  byId('question').textContent = part?.heading ?? 'From the kitchen to the list';
  if (inKit()) {
    showKit();
    return;
  }
  if (part.source) {
    frame(byId('examples'), part.source, part.heading, {
      variant: seen[1] ? 'whole' : 'sign',
      choice: 'a',
      ...panels[index],
      flavour: prefs.theme,
      modePick: prefs.mode,
      lang: prefs.lang,
    });
  } else {
    trip.compare(byId('examples'), extent());
    trip.preview(byId('examples'), seen[index]);
  }
  for (const [i, button] of answerButtons.entries()) {
    const box = document.createElement('i');
    box.setAttribute('aria-hidden', 'true');
    button.replaceChildren(box, wording(index, i));
  }
  byId('why').textContent = part.why;
  byId('reason').open = false;
  byId('note').value = notes[index];
  byId('comments').open = Boolean(notes[index]);
}
byId('steps').addEventListener('keydown', (event) => {
  const n = tabs.length;
  const dest =
    { ArrowLeft: (index + n - 1) % n, ArrowRight: (index + 1) % n, Home: 0, End: n - 1 }[event.key];
  if (!Number.isInteger(dest)) return;
  event.preventDefault();
  show(dest);
  tabButtons[dest].focus();
});
answerButtons.forEach((button, choice) => button.addEventListener('click', () => choose(choice)));
byId('note').oninput = (event) => {
  notes[index] = event.target.value;
};
byId('next').onclick = () => {
  show(index + 1);
  tabButtons[index].focus({ preventScroll: true });
  if (byId('steps').getBoundingClientRect().top < 0) byId('steps').scrollIntoView({ block: 'start' });
};
byId('copy').onclick = async () => {
  const text = byId('result');
  try {
    await navigator.clipboard.writeText(text.value);
    byId('copied').textContent = 'Copied. Paste this into the conversation.';
  } catch {
    text.focus();
    text.select();
    byId('copied').textContent = 'Your feedback is selected. Use Copy, then paste it into the conversation.';
  }
};
byId('result').onclick = (event) => event.target.select();

function reading() {
  const group = document.querySelector('.scales');
  const img = byId('type-proof');
  const buttons = ['100%', '200%', '310%'].map((label, i) => {
    const button = document.createElement('button');
    button.textContent = label;
    button.onclick = () => {
      buttons.forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
      img.src = data.sizes[i];
      img.style.maxWidth = i === 0 ? '358px' : '320px';
    };
    group.append(button);
    return button;
  });
  buttons[0].click();
}

async function start() {
  const blob = Uint8Array.from(atob(byId('samples').textContent), (c) => c.charCodeAt(0));
  const decoded = new Blob([blob]).stream().pipeThrough(new DecompressionStream('gzip'));
  const material = await new Response(decoded).text();
  data = JSON.parse(material);
  const fonts = Array.from(
    document.querySelector('style[data-market-fonts]').textContent.matchAll(/base64,([A-Za-z0-9+/=]+)/g),
    (m) => m[1],
  );
  if (fonts.length !== 2) throw Error('Missing study fonts');
  for (const key of ['lettering', 'colour', 'campaign']) {
    data[key] = data[key].replaceAll('@@TITLE@@', fonts[0]).replaceAll('@@BODY@@', fonts[1]);
  }
  trip = tripControls(data, prefs);
  reading();
  byId('loading').hidden = true;
  byId('panel').hidden = false;
  show(parts.length);
}
start().catch((e) => {
  byId('loading').textContent =
    'The samples could not load here. Open the review in a recent browser with JavaScript enabled.';
  console.error(e);
});
