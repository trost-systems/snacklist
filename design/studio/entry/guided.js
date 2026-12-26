// The only active parts of each frame are the targets measured in Flutter.
// Each viewer keeps their own colour and brightness across scenes.
const { chapters, scenes, viewers, start } = review.guide;
let current = start;
const find = (selector) => document.querySelector(selector);
const screen = find('.screen');
const capture = document.createElement('div');
capture.id = 'capture';
capture.setAttribute('role', 'img');
find('#image').replaceWith(capture);
const next = find('#next');
const second = document.createElement('button');
second.id = 'second';
next.after(second);
const alternate = document.createElement('button');
alternate.className = 'hit';
screen.append(alternate);

function show(step, navigate = false) {
  const focusInFrame = screen.contains(document.activeElement);
  const fromSecond = document.activeElement === second;
  current = step;
  const scene = scenes[step];
  const viewer = viewers[scene.viewer || 0];
  const { theme, mode } = viewer;
  const key = theme + '-' + mode;
  if (viewer.name || viewer.heading) {
    const heading = viewer.heading || viewer.name + '’s theme';
    find('.bar strong').textContent = heading;
    find('.themes').setAttribute('aria-label', heading);
  }
  const swatch = find('[data-theme="' + theme + '"]');
  for (const [name, value] of Object.entries({theme, mode, step: scene.chapter || step})) {
    for (const button of document.querySelectorAll('[data-' + name + ']')) {
      button.setAttribute('aria-pressed', String(button.dataset[name] === value));
    }
  }
  const main = find('main');
  main.style.setProperty('--sign', swatch.style.getPropertyValue('--flavour'));
  main.style.setProperty('--ink', swatch.style.getPropertyValue('--on-flavour'));
  main.style.setProperty('--focus', mode === 'dark' ? '#a7cfff' : '#243cd0');
  main.dataset.scene = step;
  main.dataset.viewer = viewer.name || '';
  find('h1').textContent = scene.title;
  find('#note').textContent = scene.note;
  const colour = theme[0].toUpperCase() + theme.slice(1);
  const prefix = viewer.heading ? 'Started with ' : '';
  capture.setAttribute('aria-label', prefix + colour + ' in ' + mode + ' mode. ' + scene.alt);
  // Some guides share strips, others use a full frame with bottom tabs.
  // Compute the exact height from the captured bands for both art and hits.
  const bands = review.frames[key][scene.frame || step];
  const frameHeight = bands.reduce((sum, [height]) => sum + height, 0);
  capture.style.aspectRatio = '358/' + frameHeight;
  capture.replaceChildren(...bands.map(([height, id]) => {
    const strip = document.createElement('img');
    strip.alt = '';
    strip.src = review.parts[id];
    strip.style.height = height / frameHeight * 100 + '%';
    return strip;
  }));
  function wire(button, hit, spec) {
    if (button) button.hidden = !spec;
    const [choice, to, target] = spec || [];
    hit.hidden = !target;
    if (!spec) return;
    const label = typeof choice === 'string' ? choice : choice[theme] ?? choice[mode];
    const choose = () => show(to, true);
    if (button) {
      (button.querySelector('span') || button).textContent = label;
      button.onclick = choose;
    }
    if (!target) {
      delete hit.dataset.action;
      hit.onclick = null;
      return;
    }
    const [x, y, width, height] = review.targets[key][target];
    hit.dataset.action = target;
    hit.setAttribute('aria-label', label + ' in the capture');
    hit.style.cssText = 'left:' + x/358*100 + '%;top:' + y/frameHeight*100
      + '%;width:' + width/358*100 + '%;height:' + height/frameHeight*100 + '%';
    hit.onclick = choose;
  }
  wire(next, find('#hit'), scene.next);
  wire(second, alternate, scene.other);
  for (const old of screen.querySelectorAll('.extra-hit')) old.remove();
  for (const action of scene.more || []) {
    const hit = document.createElement('button');
    hit.className = 'hit extra-hit';
    wire(null, hit, action);
    screen.append(hit);
  }
  if (focusInFrame && (!screen.contains(document.activeElement) || document.activeElement.hidden)) {
    (find('#hit').hidden ? next : find('#hit')).focus({ preventScroll: true });
  }
  if (fromSecond && second.hidden) next.focus({ preventScroll: true });
  // A tap on the bottom of a full phone capture can leave the task and
  // result above the viewport. Keep both available after each choice.
  if (navigate && review.guide.briefFirst && matchMedia('(max-width:654px)').matches) {
    const brief = find('#state');
    if (brief.getBoundingClientRect().top < 0) brief.scrollIntoView({ block: 'start' });
  }
}

for (const [id, label] of Object.entries(chapters)) {
  const button = document.createElement('button');
  button.dataset.step = id;
  button.textContent = label;
  button.onclick = () => show(id, true);
  find('.steps').append(button);
}
for (const button of document.querySelectorAll('[data-theme]')) {
  button.onclick = () => {
    const viewer = viewers[scenes[current].viewer || 0];
    viewer.theme = button.dataset.theme;
    if (review.pairs) viewer.mode = review.pairs[viewer.theme];
    show(current);
  };
}
for (const button of document.querySelectorAll('[data-mode]')) {
  button.onclick = () => {
    viewers[scenes[current].viewer || 0].mode = button.dataset.mode;
    show(current);
  };
}
for (const panel of document.querySelectorAll('details')) {
  panel.ontoggle = () => { if (!panel.open) panel.querySelector('video')?.pause(); };
}
for (const video of document.querySelectorAll('figure video')) {
  video.closest('figure').querySelector('a[download]').href = video.src;
}
show(current);
