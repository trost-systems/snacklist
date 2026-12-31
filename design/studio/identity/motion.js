globalThis.makeMotion = function makeMotion(kit) {
  const { clock } = kit;
  const draw = globalThis.makeDewdrop(kit);
  const box = document.getElementById('screen');
  const audio = document.getElementById('chime');
  const play = document.getElementById('play');
  const seek = document.getElementById('seek');
  const sound = document.getElementById('sound');
  const note = document.getElementById('filmNote');
  const { fps, end } = clock;
  seek.max = end;
  let enabled = false;
  let position = end;
  let request = 0;
  let session = 0;
  let playing = false;
  function frame(n) {
    const f = Math.max(0, Math.min(end, n));
    position = f;
    seek.value = Math.round(f);
    seek.setAttribute('aria-valuetext', (f / fps).toFixed(2) + ' seconds');
    box.innerHTML = draw(f);
  }
  function label() {
    play.querySelector('span').textContent = playing ? 'Pause' : 'Play';
    play.setAttribute('aria-label', playing ? 'Pause' : 'Play');
    play.querySelector('path').setAttribute(
      'd',
      playing ? 'M5 4h5v16H5ZM14 4h5v16h-5Z' : 'M6 4Q6 1 9 3L21 11Q22 12 21 13L9 21Q6 23 6 20Z',
    );
    sound.setAttribute('aria-pressed', String(enabled));
    sound.innerHTML =
      '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9h4l5-4v14l-5-4H3Z"/>' +
      (enabled ? '<path d="M16 8Q20 12 16 16M19 5Q26 12 19 19"/>' : '<path d="M16 9l6 6M16 15l6-6"/>') +
      '</svg><span>' + (enabled ? 'On' : 'Off') + '</span>';
    note.textContent = enabled ? 'Dewdrop' : 'Turn sound on to hear Dewdrop.';
  }
  function stop() {
    session++;
    cancelAnimationFrame(request);
    audio.pause();
    playing = false;
    label();
  }
  async function start() {
    stop();
    const id = session;
    const from = position >= end - .02 ? 0 : position;
    playing = true;
    label();
    frame(from);
    if (enabled) {
      try {
        audio.currentTime = from / fps;
        await audio.play();
      } catch {
        if (id !== session) return;
        enabled = false;
        label();
        note.textContent = 'Sound unavailable here. Open the offline review to listen.';
      }
    }
    if (id !== session) return;
    const origin = performance.now();
    function advance(now) {
      if (session !== id) return;
      const next = enabled
        ? (audio.ended ? end : audio.currentTime * fps)
        : from + Math.max(0, now - origin) * fps / 1000;
      frame(next);
      if (next >= end) stop();
      else request = requestAnimationFrame(advance);
    }
    request = requestAnimationFrame(advance);
  }
  play.addEventListener('click', () => playing ? stop() : start());
  sound.addEventListener('click', () => {
    enabled = !enabled;
    label();
    if (playing) start();
  });
  // Release the playhead before dragging. Home on frame zero and End on the
  // final frame can leave the value unchanged, so no input event follows.
  seek.addEventListener('pointerdown', stop);
  seek.addEventListener('keydown', (event) => {
    if (/^(Home|End|Arrow(Left|Right|Up|Down)|Page(Up|Down))$/.test(event.key)) stop();
  });
  seek.addEventListener('input', () => {
    stop();
    frame(Number(seek.value));
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
  });
  globalThis.scene = {
    seek(ms) {
      stop();
      frame(ms * fps / 1000);
    },
  };
  return {
    stop,
    show() {
      stop();
      frame(end);
    },
  };
};
