// Shared UI states and same-origin requests for email links and the prelaunch form.
// Visible messages come from the localized templates on each page.
export const show = (root, state) => {
  root.dataset.state = state;
  for (const el of root.querySelectorAll('[data-when]')) el.hidden = !el.dataset.when.split(' ').includes(state);
};

export const say = (root, target, key) => {
  const template = root.querySelector(`[data-message="${key}"]`);
  target.replaceChildren(...(template ? template.cloneNode(true).childNodes : []));
};

// The server's answer by status; a failed request throws, which the callers show as "network".
export const post = async (path, body) => {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    credentials: 'omit',
    cache: 'no-store',
  });
  const data = await response.json().catch(() => null);
  return { status: response.status, error: data?.error, result: data?.status };
};

export const failure = (status) => (status === 400 ? 'invalid_request' : 'unavailable');

// The link fragment stays in the browser until the visitor presses the button.
export function mailAction(name, { done, body, consent = () => ({}) }) {
  const root = document.querySelector(`[data-waitlist="${name}"]`);
  if (!root) return;
  const values = body(new URLSearchParams(location.hash.slice(1)));
  const languages = [...document.querySelectorAll('nav.lang a')];
  const heading = root.querySelector('#wl-heading');
  const status = root.querySelector('.wl-status');
  const finish = (state) => {
    history.replaceState(null, '', location.pathname);
    for (const a of languages) a.hash = '';
    show(root, state);
    heading.focus();
  };
  if (Object.values(values).some((v) => !v)) {
    show(root, 'invalid');
    return;
  }
  for (const a of languages) a.hash = location.hash;
  root.querySelector('.wl-action').addEventListener('click', async () => {
    if (root.dataset.state === 'sending') return;
    status.replaceChildren();
    show(root, 'sending');
    try {
      const answer = await post(`/api/waitlist/${name}`, { ...values, ...consent(root) });
      if (answer.status === 200 && [done, 'invalid'].includes(answer.result)) return finish(answer.result);
      show(root, 'failed');
      say(root, status, failure(answer.status));
    } catch {
      show(root, 'failed');
      say(root, status, 'network');
    }
  });
}
