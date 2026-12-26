const play = element('play');
const scrub = element('position');
const end = 299;
const chapters = [...document.querySelectorAll('[data-frame]')];
const captions = [
  'An upturned bottle hovers above tomatoes and garlic. One drop of olive oil falls into the pan.',
  'Someone types oli and taps Olive oil in the suggestions.',
  'Olive oil is on the shared list. Pickle gets back to cooking spaghetti.',
  'Three lines meet and draw a check. A yellow apple grows around it and the name Snacklist appears.',
];
let time = 0;
let running = 0;
let cover = true;
function seek(f) {
  if (cover) {
    movie.querySelector('img')?.remove();
    cover = false;
  }
  time = Math.max(0, Math.min(end, f));
  globalThis.drawKitchen(time);
  scrub.value = String(Math.floor(time));
  const digits = (time >= end ? '10.0' : (time / 30).toFixed(1)) + ' s';
  element('seconds').textContent = digits;
  const part = time < 60 ? 0 : time < 116 ? 1 : time < 232 ? 2 : 3;
  scrub.setAttribute('aria-valuetext', digits + ' · ' + chapters[part].textContent.slice(3));
  movie.setAttribute('aria-label', captions[part]);
  for (const [i, b] of chapters.entries()) b.setAttribute('aria-current', String(i === part));
}
function pause() {
  cancelAnimationFrame(running);
  running = 0;
  play.textContent = time === end ? 'Replay' : time === 0 ? 'Play film' : 'Resume';
}
function jump(f) {
  seek(f);
  pause();
}
play.onclick = () => {
  if (running) return pause();
  const from = time === end ? 0 : time;
  const start = performance.now();
  function next(now) {
    seek(from + Math.max(0, now - start) * .03);
    if (time >= end) pause();
    else running = requestAnimationFrame(next);
  }
  play.textContent = 'Pause';
  next(start);
};
scrub.oninput = () => jump(Number(scrub.value));
for (const b of chapters) b.onclick = () => jump(Number(b.dataset.frame));
function show(changes) {
  Object.assign(choice, changes);
  globalThis.composeKitchen();
  if (cover) {
    const poster = new Image();
    poster.alt = '';
    poster.style.aspectRatio = choice.size === 'feed' ? '4/5' : '9/16';
    poster.src = draft.posters[choice.size + choice.lang];
    movie.append(poster);
    movie.setAttribute(
      'aria-label',
      'Snacklist. The last drop of oil falls toward a hot pan. Mia has added olive oil to the shared list.',
    );
  } else jump(time);
  for (const button of document.querySelectorAll('button[data-lang],button[data-size],button[data-name]')) {
    const field = Object.keys(button.dataset)[0];
    button.setAttribute('aria-pressed', String(choice[field] === button.dataset[field]));
    button.onclick = () => {
      show({ [field]: button.dataset[field] });
      if (field === 'name') jump(end);
    };
  }
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden && running) pause();
});
globalThis.scene = {
  seek(ms) {
    jump(ms * 30 / 1000);
  },
  show,
};
show({});
