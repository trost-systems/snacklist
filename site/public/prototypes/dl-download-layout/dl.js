// Round DL. No inline script: the site preview's CSP is default-src 'self'.
const IOS = 'https://apps.apple.com/app/id6832756448';
const PLAY = 'https://play.google.com/store/apps/details?id=com.snacklist.app';
const root = document.documentElement;

function detect() {
  const ua = navigator.userAgent;
  const ipadAsMac = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
  if (/iPhone|iPad|iPod/.test(ua) || ipadAsMac) return 'ios';
  if (/Android/.test(ua)) return 'android';
  return 'desktop';
}

function langOf() {
  return root.lang === 'en' ? 'en' : 'de';
}

function textOf(el, lang) {
  return el.getAttribute(lang === 'de' ? 'data-de' : 'data-en');
}

function applyLang(lang) {
  root.lang = lang;
  for (const el of document.querySelectorAll('[data-de]')) {
    const value = textOf(el, lang);
    if (value !== null) el.textContent = value;
  }
  for (const el of document.querySelectorAll('[data-alt-de]')) {
    el.alt = el.getAttribute(lang === 'de' ? 'data-alt-de' : 'data-alt-en');
    if (el.hasAttribute('data-src-de')) el.src = el.getAttribute(lang === 'de' ? 'data-src-de' : 'data-src-en');
  }
  for (const el of document.querySelectorAll('[data-label-de]')) {
    el.setAttribute('aria-label', el.getAttribute(lang === 'de' ? 'data-label-de' : 'data-label-en'));
  }
  for (const button of document.querySelectorAll('[data-set-lang]')) {
    button.setAttribute('aria-pressed', button.getAttribute('data-set-lang') === lang ? 'true' : 'false');
  }
  refreshOthers();
}

function otherOf(platform) {
  return platform === 'ios' ? 'android' : 'ios';
}

function labelFor(el, platform, lang) {
  return el.getAttribute(`data-${lang}-${otherOf(platform)}`);
}

function refreshOthers() {
  const lang = langOf();
  for (const block of document.querySelectorAll('[data-detect]')) {
    const platform = block.getAttribute('data-platform') || 'ios';
    const link = block.querySelector('[data-role="phone-link"]');
    const swap = block.querySelector('[data-role="desktop-swap"]');
    const other = otherOf(platform);
    if (link) {
      link.href = other === 'ios' ? IOS : PLAY;
      const label = labelFor(link, platform, lang);
      if (label) link.textContent = label;
    }
    if (swap) {
      const label = labelFor(swap, platform, lang);
      if (label) swap.textContent = label;
    }
  }
}

function showPlatform(block, platform) {
  block.setAttribute('data-platform', platform);
  for (const tab of block.querySelectorAll('[role="tab"]')) {
    const on = tab.getAttribute('data-platform') === platform;
    tab.setAttribute('aria-selected', on ? 'true' : 'false');
  }
  for (const panel of block.querySelectorAll('[data-panel]')) {
    panel.hidden = panel.getAttribute('data-platform') !== platform;
  }
  refreshOthers();
}

function initialPlatform() {
  return detect() === 'android' ? 'android' : 'ios';
}

for (const button of document.querySelectorAll('[data-set-lang]')) {
  button.addEventListener('click', () => applyLang(button.getAttribute('data-set-lang')));
}

for (const button of document.querySelectorAll('[data-set-scheme]')) {
  button.addEventListener('click', () => {
    const scheme = button.getAttribute('data-set-scheme');
    root.dataset.scheme = scheme;
    for (const peer of document.querySelectorAll('[data-set-scheme]')) {
      peer.setAttribute('aria-pressed', peer === button ? 'true' : 'false');
    }
  });
}

for (const button of document.querySelectorAll('[data-set-text]')) {
  button.addEventListener('click', () => {
    const size = button.getAttribute('data-set-text');
    if (size === '200') root.dataset.text = '200';
    else delete root.dataset.text;
    for (const peer of document.querySelectorAll('[data-set-text]')) {
      peer.setAttribute('aria-pressed', peer === button ? 'true' : 'false');
    }
  });
}

for (const block of document.querySelectorAll('[data-switch], [data-detect]')) {
  showPlatform(block, initialPlatform());
  for (const tab of block.querySelectorAll('[role="tab"]')) {
    tab.addEventListener('click', () => showPlatform(block, tab.getAttribute('data-platform')));
  }
  const swap = block.querySelector('[data-role="desktop-swap"]');
  if (swap) {
    swap.addEventListener('click', () => showPlatform(block, otherOf(block.getAttribute('data-platform') || 'ios')));
  }
}

for (const button of document.querySelectorAll('.dl-qr-btn')) {
  button.addEventListener('click', () => {
    const slot = button.closest('.dl2-slot');
    const open = slot.classList.toggle('is-open');
    button.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
}

applyLang(langOf());
root.dataset.ready = 'true';
