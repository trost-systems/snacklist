// Local review only. Never persist answers, notes or clipboard contents.
const get = id => document.getElementById(id);
const html = document.documentElement;
const text = (id, value) => (get(id).textContent = value);
const choices = study.languages.en.stories.map(() => ({
  first: null, reply: null, verdict: null, note: '', open: false, frame: 0,
}));
let topic = 0;
let size = study.sizes?.at(-1);
let language = 'en';
let mode = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
const copy = () => study.languages[language];
if (study.sizes) {
  // Put the actual answer buttons above the example on phones. A tap
  // inside a picture only opens the larger view.
  get('steps').after(get('blind'));
  get('blind').setAttribute('role', 'group');
  get('blind').setAttribute('aria-labelledby', 'question');
}

function group(id, names, select, active) {
  const parent = get(id);
  // Preserve focus on a topic, frame or verdict after it is activated.
  names.forEach((value, i) => {
    let button = parent.children[i];
    if (!button) {
      button = document.createElement('button');
      if (id === 'answers') button.className = 'market-btn';
      button.onclick = () => select(i);
      parent.append(button);
    }
    button.textContent = value;
    if (active !== undefined) button.setAttribute('aria-pressed', String(i === active));
  });
}

// The complete 358 × 733 frame remains available by opening a detail.
// Bound an excerpt between controls, away from scrolled text at an edge.
function supportDetail(topic, step) {
  if (topic === 0 && size === 200) {
    if (step === 1) return [0, 632];
    if (step === 2) return [language === 'de' ? 161 : 363, 733];
  }
  if (topic === 1 && step !== 1) {
    if (size === 100) return [step === 0 ? 290 : 320, 733];
    if (size === 150) return [step === 0 ? 184 : 254, 733];
    if (language === 'de') return [step === 0 ? 0 : 70, 733];
    if (step === 0) return [0, 709];
  }
  return [0, 733];
}

function screen() {
  const c = copy();
  const i = choices[topic].frame;
  // Bounds in logical pixels of the 358 × 733 capture. The dialog keeps it all.
  const [start, end] = study.sizes ? supportDetail(topic, i) : [
    [[184, 622], [184, 622], [0, 400]],
    [[76, 494], [0, 244], [76, 494]],
    [[language === 'en' ? 382 : 336, 715], [0, 352], [0, 146]],
  ][topic][i];
  const frame = get('inspect');
  frame.style.setProperty('--shot', '358 / ' + (end - start));
  frame.style.setProperty('--top', (-start / 733 * 100) + '%');
  frame.classList.toggle('trim', study.sizes ? end - start < 733 : i > 0 && end - start < 410);
  const shot = get('screen');
  shot.src = study.frames[language + '-' + (size ?? mode)][topic][i];
  shot.alt = c.stories[topic].alt[i];
  text('description', shot.alt);
  get('inspect').title = c.view;
  get('inspect').setAttribute('aria-label', c.view + ' · ' + c.name[topic]);
  get('enlarge').querySelector('span').textContent = c.zoom;
  if (study.sizes) {
    get('sizing').hidden = false;
    text('size-title', c.size);
    group('sizes', study.sizes.map(n => n + '%'), index => {
      size = study.sizes[index];
      screen();
      const s = choices[topic];
      group('verdict', c.ease, verdict, s.ratedSize === size ? s.verdict : null);
    }, study.sizes.indexOf(size));
    text('caption', c.scheme[Number(language === 'en')] + ' · 358 px');
  } else {
    text('caption', c.scheme[Number(mode === 'dark')]);
  }
}

function entries() {
  const c = copy();
  get('entries').replaceChildren(...choices.map((state, index) => {
    const field = document.createElement('label');
    field.textContent = c.name[index];
    const result = document.createElement('small');
    result.textContent = summary(index);
    const input = document.createElement('textarea');
    input.rows = 3;
    input.placeholder = c.hintNotes;
    input.value = state.note;
    input.oninput = () => (state.note = input.value);
    field.append(result, input);
    return field;
  }));
}

function summary(i) {
  const c = copy();
  const {first, firstSize, verdict, ratedSize} = choices[i];
  const at = n => n ? ' (' + n + '%)' : '';
  return c.initial + ' · ' + (c.stories[i].answers[first] ?? '—') +
    at(firstSize) + ' / ' + (c.ease[verdict] ?? c.empty) + at(ratedSize);
}

function show(move = false) {
  const c = copy();
  const s = choices[topic];
  const story = c.stories[topic];
  const art = study.figures[mode];
  const dark = mode === 'dark';
  html.lang = language;
  html.dataset.theme = dark ? 'berry' : 'pickle';
  html.dataset.mode = mode;
  document.title = c.title;
  get('logo').querySelector('source').srcset = art.small;
  get('logo').querySelector('img').src = art.logo;
  get('runner').src = art.runner;
  get('theme').hidden = !!study.sizes;
  get('theme').querySelector('span').textContent = dark ? 'Pickle' : 'Berry';
  get('theme').setAttribute('aria-label', c.level + ' · ' + c.scheme[Number(!dark)]);
  const other = language === 'en' ? 'de' : 'en';
  text('lang', other);
  get('lang').lang = other;
  get('lang').setAttribute('aria-label', c.lang);
  get('topics').setAttribute('aria-label', c.aria);
  group('topics', c.name, choose, topic);
  get('blind').hidden = s.open;
  get('after').hidden = !s.open;
  const [headline, explanation] = story.result[s.frame];
  text('question', s.open ? headline : story.q);
  text('situation', s.open ? explanation : story.sub);
  get('steps').hidden = !s.open;
  const marker = !s.open ? c.pre
    : s.frame > 0 ? c.compare
    : s.reply === null ? c.prompt : c[s.reply === story.answer];
  text('counter', (topic + 1) + ' / ' + choices.length + '   ·   ' + marker);
  text('hint', c.hint);
  text('skip', c.skip);
  group('answers', story.answers, reveal);
  get('steps').setAttribute('aria-label', c.variants);
  get('steps').setAttribute('role', 'group');
  group('steps', story.steps, step, s.frame);
  text('ask', c.ask);
  get('verdict').setAttribute('role', 'group');
  get('verdict').setAttribute('aria-labelledby', 'ask');
  group('verdict', c.ease, verdict, s.ratedSize === size ? s.verdict : null);
  text('back', c.back);
  text('next', topic === choices.length - 1 ? c.notes : c.next);
  text('notes', c.notes);
  text('local', c.preview + ' · ' + c.local);
  text('licenses', c.license);
  text('download', c.download);
  text('exit', c.exit);
  get('large').setAttribute('aria-label', c.name[topic]);
  screen();
  entries();
  if (move) {
    get('question').focus({preventScroll: true});
    document.querySelector('main').scrollIntoView({block: 'start'});
  }
}

function choose(i) {
  topic = i;
  show(true);
}

function step(i) {
  choices[topic].frame = i;
  show();
  if (get('question').getBoundingClientRect().top < 0 ||
    get('steps').getBoundingClientRect().bottom > innerHeight) {
    get('question').scrollIntoView({block: 'start'});
    get('steps').children[i].scrollIntoView({block: 'nearest'});
  }
}

function reveal(i) {
  const s = choices[topic];
  if (s.first === null && i !== null) {
    s.first = i;
    s.firstSize = size;
  }
  s.reply = i;
  s.open = true;
  s.frame = 0;
  show(true);
}

function verdict(i) {
  const s = choices[topic];
  s.verdict = s.verdict === i && s.ratedSize === size ? null : i;
  s.ratedSize = s.verdict === null ? undefined : size;
  show();
}

get('skip').onclick = () => reveal(null);
get('back').onclick = () => {
  choices[topic].open = false;
  choices[topic].frame = 0;
  show(true);
};
get('next').onclick = () => {
  if (topic < choices.length - 1) return choose(topic + 1);
  get('notebook').open = true;
  get('notes').focus();
  get('notebook').scrollIntoView({block: 'start'});
};
get('lang').onclick = () => {
  language = language === 'en' ? 'de' : 'en';
  show();
};
get('theme').onclick = () => {
  mode = mode === 'light' ? 'dark' : 'light';
  show();
};
get('enlarge').onclick = get('inspect').onclick = () => {
  const large = get('large');
  const img = large.querySelector('img');
  img.src = get('screen').src;
  img.alt = copy().stories[topic].alt[choices[topic].frame];
  large.classList.remove('zoomed');
  text('zoom', copy().detail);
  large.showModal();
  large.scrollTo(0, 0);
};
get('zoom').onclick = () => {
  const large = get('large');
  const img = large.querySelector('img');
  const top = large.scrollTop / img.offsetHeight;
  const zoomed = large.classList.toggle('zoomed');
  text('zoom', zoomed ? copy().fit : copy().detail);
  large.scrollTo((img.offsetWidth - large.clientWidth) / 2, top * img.offsetHeight);
};
// Focus stays on the zoom button. Some browsers don't scroll its dialog
// when an arrow key is pressed there.
get('large').onkeydown = event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const delta = {ArrowLeft: [-48, 0], ArrowRight: [48, 0], ArrowUp: [0, -48], ArrowDown: [0, 48]};
  const direction = delta[event.key];
  if (!direction) return;
  event.preventDefault();
  get('large').scrollBy(...direction);
};
get('large').onclick = event => {
  if (event.target === get('large')) get('large').close();
};
get('download').onclick = () => {
  const c = copy();
  const lines = choices.map(({note}, i) =>
    [c.name[i], c.stories[i].q, summary(i), note.trim()].join('\n'));
  const content = [c.title, ...lines].join('\n\n') + '\n';
  const file = new Blob([content], {type:'text/plain;charset=utf-8'});
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = (study.sizes ? 'Snacklist-support-' : 'Snacklist-') + language + '.txt';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
};
show();
