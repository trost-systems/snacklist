const options = document.querySelectorAll('button[data-view]');
const play = document.getElementById('replay');
const samples = [...document.querySelectorAll('.logo svg')];
const apple = globalThis.makeApple(proof);
const { lettering } = globalThis.makeLift(proof);
const { end, fps } = proof.clock;
let playing = 0;
let position = end;
function seek(frame) {
  position = Math.min(end, Math.max(frame, 0));
  const symbol = apple(position);
  for (const sample of samples) {
    const key = sample.closest('article').getAttribute('aria-labelledby');
    sample.innerHTML = symbol + lettering(position, 'apple', key);
  }
}
function pause() {
  cancelAnimationFrame(playing);
  playing = 0;
  play.textContent = position < end ? 'Resume' : 'Play both';
  play.setAttribute('aria-label', position < end ? 'Resume both names' : 'Play both names');
}
function poster() {
  seek(end);
  pause();
}
play.onclick = () => {
  if (playing) {
    pause();
    return;
  }
  const from = position >= end ? 0 : position;
  const start = performance.now();
  play.textContent = 'Pause';
  play.setAttribute('aria-label', 'Pause both names');
  function draw(now) {
    seek(from + Math.max(0, now - start) * fps / 1000);
    if (position === end) pause();
    else playing = requestAnimationFrame(draw);
  }
  draw(start);
};
globalThis.scene = {
  seek(ms) {
    seek(ms * fps / 1000);
    pause();
  },
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden && playing) poster();
});
poster();
const captions = {
  close: document.querySelector('#caption').textContent,
  header:
    'Compare the name on a mobile site and on a small list header. The list title still gets the first glance.',
  detail: 'Compare the k, l and i. At 96 px, Sprig’s leaf becomes a rounder dot to keep the i clear.',
};
for (const choice of options) {
  choice.addEventListener('click', () => {
    const view = choice.dataset.view;
    play.hidden = view !== 'close';
    poster();
    for (const button of options) button.setAttribute('aria-pressed', String(button === choice));
    for (const sample of document.querySelectorAll('[data-sample]')) {
      sample.hidden = sample.dataset.sample !== view;
    }
    document.querySelector('#caption').textContent = captions[view];
    document.querySelector('#pair').classList.toggle('stack', view === 'header');
  });
}
