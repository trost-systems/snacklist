// Preview only. Launch builds omit this script and the sign-up form.
import { failure, mailAction, post, say, show } from './mail-form.js';

// The same rule the edge function applies (docs/WAITLIST.md, "Edge function waitlist").
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const CONTROL = /\p{Cc}/u;
const emailProblem = (value) => {
  if (value === '') return 'email-missing';
  if (value.length > 254 || CONTROL.test(value) || !EMAIL.test(value)) return 'email-invalid';
  return null;
};

function signup(root) {
  const form = root.querySelector('form');
  const loaded = performance.now();
  const status = form.querySelector('.wl-status');
  const email = form.elements.namedItem('email');
  const radios = [...form.querySelectorAll('input[name="platform"]')];
  const fields = {
    email: { inputs: [email], error: form.querySelector('#wl-email-error'), hint: email.getAttribute('aria-describedby') },
    platform: { inputs: radios, error: form.querySelector('#wl-platform-error'), hint: null },
  };

  const mark = (name, key) => {
    const { inputs, error, hint } = fields[name];
    error.hidden = key === null;
    if (key === null) error.replaceChildren();
    else say(root, error, key);
    for (const input of inputs) {
      input.setAttribute('aria-invalid', String(key !== null));
      const ids = [hint, key === null ? null : error.id].filter(Boolean).join(' ');
      if (ids) input.setAttribute('aria-describedby', ids);
      else input.removeAttribute('aria-describedby');
    }
  };
  const problems = () => ({
    email: emailProblem(email.value.trim()),
    platform: radios.some((r) => r.checked) ? null : 'platform-missing',
  });

  // Once an error shows, it follows the input, so it goes away as soon as the value is fine.
  email.addEventListener('input', () => {
    if (email.getAttribute('aria-invalid') === 'true') mark('email', problems().email);
  });
  for (const radio of radios) radio.addEventListener('change', () => mark('platform', null));

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (root.dataset.state === 'sending') return;
    status.replaceChildren();
    const found = problems();
    for (const name of Object.keys(fields)) mark(name, found[name]);
    const first = Object.keys(fields).find((name) => found[name] !== null);
    if (first) {
      fields[first].inputs[0].focus();
      return;
    }
    show(root, 'sending');
    try {
      const answer = await post('/api/waitlist', {
        email: email.value.trim(),
        platform: radios.find((r) => r.checked).value,
        locale: document.documentElement.lang,
        consent_version: form.querySelector('[data-legal]').dataset.legal,
        website: form.elements.namedItem('website').value,
        elapsed_ms: Math.round(performance.now() - loaded),
      });
      if (answer.status === 202) {
        show(root, 'done');
        root.querySelector('.wl-done').focus();
        return;
      }
      show(root, 'idle');
      const field = answer.status === 400 && { invalid_email: ['email', 'email-invalid'], invalid_platform: ['platform', 'platform-missing'] }[answer.error];
      if (field) {
        mark(...field);
        fields[field[0]].inputs[0].focus();
      } else say(root, status, failure(answer.status));
    } catch {
      show(root, 'idle');
      say(root, status, 'network');
    }
  });
}

for (const root of document.querySelectorAll('[data-waitlist="signup"]')) signup(root);

mailAction('confirm', {
  done: 'confirmed',
  body: (p) => ({ token: p.get('t') }),
  consent: (root) => ({
    confirm_version: root.querySelector('[data-legal]').dataset.legal,
    launch_news: root.querySelector('input[name="launch_news"]').checked,
  }),
});
