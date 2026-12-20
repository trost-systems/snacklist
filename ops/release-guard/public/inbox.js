const get = id => document.getElementById(id);
const text = (tag, value, cls) => {
  const element = document.createElement(tag);
  element.textContent = value;
  if (cls) element.className = cls;
  return element;
};
let current;
let busy = false;
function notice(message) { get('notice').textContent = message; }
async function api(body) {
  const r = await fetch('/api/inbox', body ? {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Snacklist': 'approve' },
    body: JSON.stringify(body),
  } : { cache: 'no-store' });
  if (r.status === 401) {
    get('locked').hidden = false;
    get('desk').hidden = get('signout').hidden = true;
    for (const id of ['queue', 'progress', 'grants', 'workers']) get(id).replaceChildren();
    for (const id of ['device', 'delivery', 'subject', 'question', 'summary']) get(id).textContent = '';
    get('decision').close();
    get('confirm').onclick = null;
    get('pairWorker').reset();
    get('grant').reset();
    current = undefined;
    return;
  }
  if (r.status === 204) return;
  const data = await r.json();
  if (!r.ok) throw new Error(data.error || 'Could not load the inbox');
  return data;
}
async function run(action) {
  if (busy) return;
  busy = true;
  try { await action(); }
  catch (e) {
    notice(e.message || 'This action could not be completed. Refresh and try again.');
    get('notice').scrollIntoView({ block: 'center' });
  } finally { busy = false; }
}
const button = (label, action, cls) => {
  const b = text('button', label, cls);
  b.onclick = () => run(action);
  return b;
};
async function submit(body) {
  notice('Saving…');
  await api(body);
  await load();
}
function ask(row, action) {
  const approve = action === 'approve';
  get('question').textContent = approve ? (row.layer ? 'Approve this layer?' :
    'Approve and merge when CI passes?') : 'Request changes?';
  get('subject').textContent = 'PR #' + row.number + ' · ' + row.head.slice(0, 12) + '. ' +
    (approve ? 'This revision becomes eligible for production. A new revision needs a fresh review.' :
      'This revision stays blocked until a new change is pushed.');
  if (row.layer && approve) {
    get('subject').textContent += ' This approves only PR #' + row.number +
      '. Other layers can merge with it only after their own checks and authorization.';
  }
  get('confirm').textContent = approve ? 'Approve' : 'Request changes';
  get('confirm').onclick = () => {
    get('decision').close();
    run(() => submit({ action, number: row.number, identity: row.identity }));
  };
  get('decision').showModal();
  get('cancel').focus();
}
function watchForm(row) {
  const box = document.createElement('details');
  const feature = document.createElement('select');
  feature.setAttribute('aria-label', 'File to check');
  const blank = text('option', 'Select a source file');
  blank.value = '';
  feature.append(blank);
  for (const target of current.targets || []) {
    const option = text('option', target);
    option.selected = Boolean(row.source && target.endsWith('/' + row.source) &&
      current.targets.filter(t => t.endsWith('/' + row.source)).length === 1);
    feature.append(option);
  }
  const agent = document.createElement('select');
  agent.setAttribute('aria-label', 'Authorized agent');
  for (const [value, label] of [['local', 'My Mac'], ['remote', 'Remote agent']]) {
    const option = text('option', label);
    option.value = value;
    agent.append(option);
  }
  box.append(text('summary', 'Authorize automatic fixes'), text('p',
    'Only this issue for 90 days. At least two affected non-internal users, one attempt per build and day. ' +
    'The worker can edit this file and add one regression test. The fix can ship when checks pass.'),
    text('p', current.workers?.length ? 'Jobs wait for the selected worker to connect.' :
      'No worker is paired. Jobs will stay in the queue until you pair a worker.'),
    feature, agent, button('Authorize this issue', () =>
      submit({ action: 'enroll', identity: row.identity, target: feature.value, agent: agent.value })));
  return box;
}

function progressCard(row) {
  const box = document.createElement('section');
  const label = row.version + '+' + row.build;
  const phase = {
    queued: 'Checking release', qualified: 'Ready to submit', 'submit-apple': 'App Store submission',
    'submit-play': 'Google Play submission', 'release-apple': 'Releasing on the App Store',
    web: 'Publishing web', record: 'All platforms live', complete: 'Last release',
  };
  const title = row.status === 'paused' ? 'Paused' : row.status === 'pending' ? 'Needs review' : phase[row.phase];
  const duration = ms => Math.floor(ms / 60000) + 'm ' + Math.floor(ms / 1000 % 60) + 's';
  const review = row.observed;
  box.append(text('span', title + ' · ' + row.sha.slice(0, 12), 'muted'), text('h2', label));
  if (review) {
    box.append(text('p', 'Apple · ' + review.apple + '   /   Play · ' + review.play,
      'muted'));
  }
  box.append(text('p', duration(row.ownedMs) + (row.overBudget ? ' · Over 30 min' : ' of 30 min') +
    (row.verified ? ' to go live' : ' so far'), row.overBudget ? 'hint' : ''));
  box.append(text('p', duration(row.wallMs) + ' since main, including about ' + duration(row.reviewMs) +
    ' in store review.', 'muted'));
  if (row.pause) {
    box.append(button('Pause release', () => {
      get('question').textContent = 'Pause publication?';
      get('subject').textContent = label + ' · ' + row.sha.slice(0, 12) +
        '. Future actions will need your approval. An action already authorized can still finish.';
      get('confirm').textContent = 'Pause release';
      get('confirm').onclick = () => {
        get('decision').close();
        run(() => submit({ action: 'pause', kind: 'release', identity: row.pause }));
      };
      get('decision').showModal();
      get('cancel').focus();
    }));
  }
  return box;
}

function actionCard(row, kind) {
  const article = document.createElement('article');
  if (row.kind === 'protection') {
    const link = text('a', 'Review GitHub settings ↗');
    const page = row.area === 'environments' ? 'environments' : 'rules';
    link.href = 'https://github.com/trost-systems/snacklist/settings/' + page;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    article.append(text('span', new Date(row.firstSeen).toLocaleString(), 'muted'),
      text('h2', 'Release protection changed'),
      text('p', 'Automatic merges and publication are paused. Check the ' + row.area +
        ' settings in GitHub. This alert clears when the required protections return.'), link);
    if (!row.seen) article.append(button('Mark seen', () => submit({ action: 'acknowledge', kind, identity: row.identity })));
    return article;
  }
  const release = kind === 'release';
  const failure = row.kind === 'failure';
  const version = row.check ? 'PR #' + row.number : row.version + (row.build ? '+' + row.build : '');
  const title = row.check ? (row.check === 'incident' ? 'Crash repair failed CI' : 'Release record failed CI') :
    release ? 'Release ' + version : failure ? 'Release checks failed' : 'Crash report';
  const subtitle = release ? row.sha.slice(0, 12) : version;
  const summary = row.check ? 'The change cannot merge until CI passes. Inspect the failed job and retry or correct it.' :
    release ? row.store.play.en : failure ?
    'Publishing is paused. The next check runs automatically. Review the failed job for details.' :
    row.count + ' unhandled exceptions on ' + row.platform + ' across ' + row.affected + ' users. ' +
      (row.nonInternal < row.affected ? 'Automatic repair counts ' + row.nonInternal +
        (row.nonInternal === 1 ? ' non-internal user. ' : ' non-internal users. ') + 'Check for test reports from More. ' : '') +
      (row.category || 'Exception') + (row.source ? ' · ' + row.source + ' line ' + row.line : '') +
      (row.manual ? '. The worker could not produce a safe fix. Review it manually.' :
        '. Verify the source before assigning work.');
  const link = text('a', release ? 'Build log ↗' : failure ? 'View failed check ↗' : 'Inspect error ↗');
  link.href = failure || release ? 'https://github.com/trost-systems/snacklist/actions/runs/' +
    (failure ? row.job : row.run) : 'https://eu.posthog.com/project/319492/error_tracking/' + row.issue;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  article.append(text('span', subtitle + ' · ' + new Date(row.firstSeen).toLocaleString(), 'muted'),
    text('h2', title), text('p', summary));
  if (release) {
    const notes = document.createElement('details');
    notes.append(text('summary', 'Review both store listings'));
    for (const [platform, label] of [['app_store', 'App Store'], ['play', 'Google Play']]) {
      for (const lang of ['en', 'de']) {
        notes.append(text('strong', label + ' · ' + lang.toUpperCase()), text('p', row.store[platform][lang]));
      }
    }
    article.append(notes);
    const diff = text('a', 'Full diff ↗');
    diff.href = 'https://github.com/trost-systems/snacklist/compare/' + row.from + '...' + row.sha;
    diff.target = '_blank';
    diff.rel = 'noopener noreferrer';
    article.append(text('p', row.attention.join('. ') + '.', 'hint'), diff, text('span', ' · '));
    if (row.pausedAt) article.append(text('p', 'Paused by you. Check both stores before resuming.', 'hint'));
  }
  article.append(link);
  const actions = text('div', '', 'actions');
  if (!release && !failure && !current.watch?.some(w => w.issue === row.issue)) article.append(watchForm(row));
  const decide = action => {
    const yes = action === 'approve';
    get('question').textContent = yes ? 'Publish this build?' : 'Stop this release?';
    get('subject').textContent = version + ' · ' + row.sha.slice(0, 12) + '. ' + (yes ?
      'Authorize this exact build and these notes for both stores and web. Quality checks still apply.' :
      'Pause all remaining actions. This cannot withdraw an existing store submission.');
    get('confirm').textContent = yes ? 'Approve release' : 'Stop release';
    get('confirm').onclick = () => {
      get('decision').close();
      run(() => submit({ action, kind, identity: row.identity }));
    };
    get('decision').showModal();
    get('cancel').focus();
  };
  if (release) {
    actions.append(button(row.pausedAt ? 'Resume release' : 'Approve release', () => decide('approve'), 'primary'));
    if (!row.pausedAt || row.phase === 'qualified') actions.append(button('Stop release', () => decide('reject')));
  }
  else if (!failure) actions.append(button('Resolve', () => {
    get('question').textContent = 'Clear this crash report?';
    get('subject').textContent = version + ' · ' + row.platform + '. This may unblock publication and stops ' +
      'automatic work on this report. New crashes reopen it. Any merged changes remain in place.';
    get('confirm').textContent = 'Resolve report';
    get('confirm').onclick = () => {
      get('decision').close();
      run(() => submit({ action: 'resolve', kind, identity: row.identity,
        count: row.count, affected: row.affected, nonInternal: row.nonInternal, latest: row.latest || 0 }));
    };
    get('decision').showModal();
    get('cancel').focus();
  }));
  if (!row.seen) actions.append(button('Mark seen', () => submit({ action: 'acknowledge', kind, identity: row.identity })));
  else actions.append(text('span', 'Seen · reminders paused', 'muted'));
  article.append(actions);
  return article;
}

function review(row) {
  const article = document.createElement('article');
  const link = text('a', 'View diff for #' + row.number + ' ↗');
  link.href = 'https://github.com/trost-systems/snacklist/pull/' + row.number + '/files/';
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  article.append(text('span', row.source + ' · ' + row.head.slice(0, 12), 'muted'),
    text('h2', row.title), text('p', row.files + ' files · +' + row.additions + ' −' + row.deletions +
      ' · ' + new Date(row.firstSeen).toLocaleString(), 'muted'),
    text('p', row.attention.join('. ') + '.', 'hint'));
  if (row.layer) {
    const below = row.layer.below.map(n => '#' + n).join(', ');
    article.append(text('p', 'Stack #' + row.layer.number + ' · layer ' + row.layer.position +
      ' of ' + row.layer.size + ' · ' + (below ? 'Depends on ' + below : 'Directly on main'), 'muted'));
  }
  const list = document.createElement('ul');
  const important = row.risky?.length ? row.risky : row.paths;
  for (const path of important.slice(0, 5)) list.append(text('li', path));
  if (row.files > 5) list.append(text('li', 'Review the complete diff on GitHub.'));
  article.append(list, link);
  const actions = text('div', '', 'actions');
  actions.append(button(row.layer ? 'Approve this layer' : 'Approve & merge', () => ask(row, 'approve'), 'primary'),
    button('Request changes', () => ask(row, 'reject')));
  if (!row.seen) actions.append(button('Mark seen', () =>
    submit({ action: 'acknowledge', number: row.number, identity: row.identity })));
  else actions.append(text('span', 'Seen · reminders paused', 'muted'));
  article.append(actions);
  return article;
}

const encode = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)))
  .replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
const deviceID = async sub => encode(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sub.endpoint)));
async function devices() {
  const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  get('pair').hidden = !supported;
  get('delivery').textContent = 'Unseen requests get a private GitHub mention after 15 minutes and one reminder after 2 hours.';
  if (!supported) {
    get('device').textContent = 'On iPhone, use Share → Add to Home Screen in Safari, then open the installed app. On Mac, use Safari or Chrome.';
    return;
  }
  await navigator.serviceWorker.register('/sw.js');
  const registration = await navigator.serviceWorker.ready;
  const sub = await registration.pushManager.getSubscription();
  const paired = sub && current.devices.includes(await deviceID(sub));
  get('device').textContent = paired ? 'Push notifications are enabled. ' + current.devices.length + ' paired.' :
    'Receive a private alert when a decision is waiting.';
  get('pair').textContent = paired ? 'Disable notifications' : 'Enable notifications';
  get('pair').onclick = () => run(async () => {
    if (paired) {
      await api({ action: 'forget', id: await deviceID(sub) });
      await sub.unsubscribe();
    } else {
      const key = Uint8Array.from(atob(current.push.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
      const next = sub || await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      const mac = navigator.platform === 'MacIntel' && navigator.maxTouchPoints <= 1;
      await api({ action: 'register', subscription: next.toJSON(), mac });
    }
    await load();
  });
}

async function load() {
  current = await api();
  notice('');
  if (!current) return;
  get('locked').hidden = true;
  get('desk').hidden = get('signout').hidden = false;
  get('sessions').hidden = !current.active;
  const count = current.requests.length + current.releases.length + current.incidents.length;
  get('summary').textContent = count ? count + (count === 1 ? ' decision' : ' decisions') : 'All caught up';
  get('progress').replaceChildren(...(current.progress || []).map(progressCard));
  get('queue').replaceChildren(...current.releases.map(r => actionCard(r, 'release')),
    ...current.incidents.map(r => actionCard(r, 'incident')), ...current.requests.map(review));
  if (!current.active) notice('Setup in progress. You can already enable notifications on this device.');
  get('grants').replaceChildren(...current.grants.map(g => {
    const ref = g.pull ? ' · PR #' + g.pull : '';
    const row = text('p', g.branch + ref + ' · expires ' + new Date(g.expires).toLocaleString() + ' ');
    row.append(button(g.pull ? 'Stop automatic merge' : 'Revoke', () => submit({ action: 'revoke', id: g.id })));
    return row;
  }));
  for (const w of current.watch || []) {
    const row = text('p', (w.target || w.feature) + ' · issue ' + w.issue.slice(0, 8) +
      ' · expires ' + new Date(w.expires).toLocaleDateString() + ' ');
    row.append(button('Stop automatic fixes', () => submit({ action: 'unwatch', issue: w.issue })));
    get('grants').append(row);
  }
  get('workers').replaceChildren(...(current.workers || []).map(w => {
    const row = text('p', w.agent + ' · ' + w.key.slice(-10) + ' · expires ' + new Date(w.expires).toLocaleDateString() + ' ');
    row.append(button('Remove', () => submit({ action: 'unpair-worker', key: w.key })));
    return row;
  }));
  await devices();
}
get('pairWorker').onsubmit = event => {
  event.preventDefault();
  run(async () => {
    await submit({ action: 'pair-worker', key: get('publicKey').value.trim(), agent: get('workerAgent').value });
    get('publicKey').value = '';
  });
};
get('grant').onsubmit = event => {
  event.preventDefault();
  run(() => submit({ action: 'start', branch: get('branch').value.trim(), agent: get('agent').value }));
};
get('cancel').onclick = () => get('decision').close();
get('signout').onclick = () => run(() => submit({ action: 'logout' }));
get('refresh').onclick = () => run(load);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && !get('decision').open) run(load);
});
run(load);
