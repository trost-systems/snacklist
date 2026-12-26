// Demo videos on the landing page (landing.mjs renders them): the poster shows until a video plays.
// A video starts by itself only while at least half of it is in view and the visitor has not asked
// for reduced motion. It pauses out of view. A manual pause sticks until the next manual play.
// Without this file the videos keep the browser's controls.
const motionOk = matchMedia('(prefers-reduced-motion: no-preference)');

for (const demo of document.querySelectorAll('[data-demo]')) {
  const video = demo.querySelector('video');
  const button = demo.querySelector('.demo-toggle');
  let pausedByHand = false;

  video.removeAttribute('controls');
  button.hidden = false;

  // Keep the frame visible when someone pauses to read it.
  video.addEventListener('playing', () => demo.classList.add('is-playing'));
  const label = () => {
    demo.classList.toggle('is-on', !video.paused);
    button.setAttribute('aria-label', video.paused ? button.dataset.play : button.dataset.pause);
  };
  video.addEventListener('play', label);
  video.addEventListener('pause', () => {
    if (!pausedByHand) demo.classList.remove('is-playing');
    label();
  });

  // Unlike <picture>, a loaded video keeps its old source after rotation.
  // The cuts share a timeline. Switch files on play so rotating the device
  // doesn't fetch all four recordings, including the ones still folded away.
  const compact = matchMedia(video.querySelector('source[media]').media);
  let usingCompact = compact.matches;
  const play = () => {
    if (usingCompact !== compact.matches) {
      usingCompact = compact.matches;
      const time = video.currentTime;
      video.load();
      if (time > 0) video.currentTime = time;
    }
    video.play().catch(() => {});
  };
  compact.addEventListener('change', () => {
    demo.classList.remove('is-playing');
    if (!video.paused) play();
  });
  motionOk.addEventListener('change', () => {
    if (!motionOk.matches) video.pause();
  });

  button.addEventListener('click', () => {
    pausedByHand = !video.paused;
    if (video.paused) play();
    else video.pause();
  });

  new IntersectionObserver(
    ([entry]) => {
      if (entry.intersectionRatio < 0.5) video.pause();
      else if (motionOk.matches && !pausedByHand) play();
    },
    { threshold: 0.5 },
  ).observe(demo);
}
