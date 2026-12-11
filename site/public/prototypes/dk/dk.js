// Round DK. No inline script: the preview CSP is default-src 'self'.
// Language and text size only. No analytics and no cookies.
const root = document.documentElement;

function langOf() {
  return root.lang === 'en' ? 'en' : 'de';
}

function applyLang(lang) {
  root.lang = lang;
  for (const el of document.querySelectorAll('[data-de]')) {
    const value = el.getAttribute(lang === 'de' ? 'data-de' : 'data-en');
    if (value !== null) el.textContent = value;
  }
  for (const el of document.querySelectorAll('[data-alt-de]')) {
    el.alt = el.getAttribute(lang === 'de' ? 'data-alt-de' : 'data-alt-en');
    if (el.hasAttribute('data-src-de')) el.src = el.getAttribute(lang === 'de' ? 'data-src-de' : 'data-src-en');
  }
  for (const el of document.querySelectorAll('[data-label-de]')) {
    el.setAttribute('aria-label', el.getAttribute(lang === 'de' ? 'data-label-de' : 'data-label-en'));
  }
  for (const el of document.querySelectorAll('[data-href-de]')) {
    el.href = el.getAttribute(lang === 'de' ? 'data-href-de' : 'data-href-en');
  }
  for (const el of document.querySelectorAll('[data-lang]')) {
    el.hidden = el.getAttribute('data-lang') !== lang;
  }
  for (const button of document.querySelectorAll('[data-set-lang]')) {
    button.setAttribute('aria-pressed', button.getAttribute('data-set-lang') === lang ? 'true' : 'false');
  }
}

for (const button of document.querySelectorAll('[data-set-lang]')) {
  button.addEventListener('click', () => applyLang(button.getAttribute('data-set-lang')));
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

applyLang(langOf());
root.dataset.ready = 'true';
