(() => {
  const film = globalThis.squeeze;
  const get = id => document.getElementById(id);
  const all = key => Array.from(document.querySelectorAll(key));
  const { time } = film;
  const stops = [0,time.joke,time.enter,time.hold,time.end-1];
  const starts = [0,time.joke,time.enter,time.shift,time.orchard+4];
  const range = get('position');
  const cover = get('cover');
  const play = get('play');
  const night = matchMedia('(prefers-color-scheme: dark)');
  const theme = () => {document.body.dataset.mode = night.matches ? 'dark' : 'light';};
  night.addEventListener('change',theme);
  theme();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const params = new URLSearchParams(location.search);
  let size = Object.hasOwn(film.cuts,params.get('size')) ? params.get('size') : 'feed';
  let lang = params.get('lang') === 'de' ? 'de' : 'en';
  let request = 0;
  let base = 0;
  let poster = true;
  let frame = 0;
  let lastActive = -1;
  let language;
  const timecode = n => (n/time.fps).toFixed(1)+' s';
  const elapsed = n => '0:'+('0'+Math.floor(n/time.fps)).slice(-2);

  for (const [i,n] of stops.entries()) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.frame = String(n);
    button.innerHTML = '<b aria-hidden="true">'+elapsed(n)+'</b><span></span>';
    button.onclick = () => {
      pause();
      seek(stops[i]);
      reveal();
    };
    get('stops').append(button);
  }

  function showState() {
    const buttonText = request ? 'Pause' : frame === time.end-1 ? 'Replay' : poster || frame===0 ? 'Play film' : 'Resume';
    if (buttonText!==play.textContent) play.textContent=buttonText;
    cover.setAttribute('aria-pressed',String(poster));
    range.value = String(frame);
    const label = timecode(frame);
    range.setAttribute('aria-valuetext',poster ? 'Still image' : timecode(frame));
    get('stamp').textContent = label;
    const active = poster ? -1 : starts.findLastIndex(f=>f<=frame);
    if (active !== lastActive || language !== lang) {
      for (const [index,button] of all('[data-frame]').entries()) {
        button.setAttribute('aria-current',String(index === active));
      }
      const selected = story.copy[lang];
      get('screen').setAttribute('aria-label',poster ? selected.still : selected.description);
      lastActive = active;
      language = lang;
    }
  }

  function seek(n,still=false) {
    const changed = poster !== still;
    frame = Math.min(time.end-1,Math.max(0,Math.floor(n)));
    poster = still;
    if (changed) lastActive = -2;
    film.draw(frame,poster);
    showState();
  }
  function pause() {
    if (request) cancelAnimationFrame(request);
    request = 0;
    showState();
  }
  function step(now) {
    const n = Math.floor((now-base)*time.fps/1000);
    if (n>frame) seek(n);
    if (n>=time.end) pause();
    else request = requestAnimationFrame(step);
  }
  function reveal() {
    const screen = get('screen');
    const box = screen.getBoundingClientRect();
    if (box.top < 0 || box.bottom > innerHeight) {
      screen.scrollIntoView({block:'start',behavior:'instant'});
    }
  }
  function start() {
    if (request) {
      pause();
      return;
    }
    if (frame === time.end-1 || poster) seek(0);
    reveal();
    base = performance.now()-1000*frame/time.fps;
    request = requestAnimationFrame(step);
    showState();
  }
  function refresh() {
    pause();
    film.mount(size,lang);
    const copy = story.copy[lang];
    for (const button of all('button[data-size]')) button.setAttribute('aria-pressed',String(button.dataset.size===size));
    for (const button of all('button[data-lang]')) button.setAttribute('aria-pressed',String(button.dataset.lang===lang));
    for (const [i,span] of all('[data-frame] span').entries()) {
      span.lang=lang;
      span.textContent=copy.tags[i];
    }
    for (const [id,label] of [['name','title'],['description','description'],['still','still']]) {
      get(id).lang=lang;
      get(id).textContent=copy[label];
    }
    seek(frame,poster);
    if (!play.disabled) reveal();
  }
  for (const button of all('button[data-lang]')) button.onclick=()=>{
    lang=button.dataset.lang;
    refresh();
  };
  for (const button of all('button[data-size]')) button.onclick=()=>{
    size=button.dataset.size;
    refresh();
  };
  range.oninput=()=>{
    const n=range.valueAsNumber;
    pause();
    seek(n);
  };
  cover.onclick=()=>{
    pause();
    seek(0,!poster);
    reveal();
  };
  play.onclick=start;
  document.addEventListener('keydown',event=>{
    if (event.key==='Escape') pause();
    if (event.code==='Space' && event.target===document.body && !play.disabled) {
      event.preventDefault();
      start();
    }
  });
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden) pause();
  });
  reduced.addEventListener('change',()=>{if(reduced.matches) pause();});
  refresh();
  globalThis.scene = { seek: ms => {pause(); seek(Math.round(ms*time.fps/1000));} };
  globalThis.ready = film.decode().then(()=>{play.disabled=false;});
})();
