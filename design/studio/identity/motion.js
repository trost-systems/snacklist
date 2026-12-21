// Seek the original curves, including the acceleration in each Lottie segment.
// The study needs only path trim, scale, position, colour and opacity.
globalThis.makeMotion = function makeMotion(kit, compareApple) {
  const { clock, marks, ink } = kit;
  const apple = globalThis.makeApple(kit);
  const box = document.getElementById('screen');
  const audio = document.getElementById('chime');
  const play = document.getElementById('play');
  const seek = document.getElementById('seek');
  const sound = document.getElementById('sound');
  const note = document.getElementById('filmNote');
  const { fps, end, strokes, parts, check } = clock;
  seek.max = end;
  let mark;
  let type;
  let enabled = false;
  let position = end;
  let request = 0;
  let session = 0;
  let playing = false;
  let speed = 1;
  const { smooth, mix, sample, lettering } = globalThis.makeLift(kit);
  const inkRGB = ink.slice(1).match(/../g).map((hex) => Number.parseInt(hex, 16));
  function paint(layer, f) {
    const join = mark === 'tile' ? 0 : smooth(f - 17);
    const values = [0, 1, 2].map((k) => Math.round(mix(sample(layer.color, f, k) * 255, inkRGB[k], join)));
    return `rgb(${values.join(',')})`;
  }
  function transform(layer, f) {
    const x = sample(layer.position, f);
    const y = sample(layer.position, f, 1);
    return `translate(${x} ${y}) scale(${sample(layer.scale, f) / 100}) translate(-512 -512)`;
  }
  function line(path, color, width, from, to) {
    return `<path d="${path}" fill="none" stroke="${color}" stroke-width="${width}" pathLength="100" ` +
      `stroke-dasharray="${Math.max(to - from, 0.0001)} 101" stroke-dashoffset="${-from}" ` +
      'stroke-linecap="round" stroke-linejoin="round"/>';
  }
  function tile(f) {
    return parts.filter((l) => f >= l.start).map((l) =>
      `<path d="${l.path}" transform="${transform(l, f)}" fill="${paint(l, f)}" opacity="${
        sample(l.opacity, f) / 100
      }"/>`
    ).join('') + (f < check.start
      ? ''
      : `<g transform="${transform(check, f)}">${
        line(check.path, paint(check, f), check.width, 0, sample(check.finish, f))
      }</g>`);
  }
  function bag(f) {
    if (f < check.start) return '';
    const drawing = marks.bag.motion;
    // At the meeting point the new pen has exactly the incoming tip's position and width.
    const tip = check.path.match(/^M([\d.]+),([\d.]+)/);
    const first = drawing.line.match(/^M([\d.]+) ([\d.]+)/);
    const initial = sample(check.scale, check.start) / 100;
    const weight = initial * check.width / drawing.width;
    const join = (i) => 128 + (Number(tip[i]) - 512) * initial - Number(first[i]) * weight;
    const settle = smooth((f - 27) / 8);
    const bounce = smooth((f - 35) / 6);
    const scale = mix(weight, mix(.86, .79, bounce), settle);
    const x = mix(join(1), 128 - 60 * scale, settle);
    const y = mix(join(2), sample(check.position, f, 1) - 60 * scale, settle);
    const reveal = smooth((f - 28) / 6);
    const grow = mix(.76, 1, reveal);
    const drawn = line(drawing.line, ink, drawing.width, 0, sample(check.finish, f));
    return `<g transform="translate(${x} ${y}) scale(${scale})"><g opacity="${reveal}" transform="translate(54 78) scale(${grow}) translate(-54 -78)">${drawing.body}</g>${drawn}</g>`;
  }
  function frame(n) {
    const f = Math.max(0, Math.min(end, n));
    position = f;
    seek.value = Math.round(f);
    seek.setAttribute('aria-valuetext', (f / fps).toFixed(2) + ' seconds');
    if (mark === 'apple') {
      const word = lettering(f, mark, type);
      if (compareApple) compareApple(f, (palette) => apple(f, palette) + word);
      else box.innerHTML = apple(f) + word;
      return;
    }
    const trails = strokes.filter((s) => f >= s.start && f < s.end).map((s) => {
      const color = paint(s, f);
      return line(s.path, color, sample(s.width, f), sample(s.begin, f), sample(s.finish, f));
    }).join('');
    box.innerHTML = (mark === 'tile' ? tile(f) : bag(f)) + trails + lettering(f, mark, type);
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
    note.textContent = enabled ? 'On the taps · Marimba' : 'Turn sound on to hear the marimba.';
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
        audio.playbackRate = speed;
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
        : from + Math.max(0, now - origin) * speed * fps / 1000;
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
    get playing() {
      return playing;
    },
    setSpeed(rate) {
      speed = rate;
      if (playing) start();
    },
    redraw() {
      frame(position);
    },
    restart() {
      position = 0;
      return start();
    },
    show(key, face) {
      stop();
      mark = key;
      type = face;
      frame(end);
    },
  };
};
