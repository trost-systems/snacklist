import { readReview, reviewHash } from './review-link.js';
import { preview } from './store-preview.js';

const get = id => document.getElementById(id);
const text = (tag, value, cls) => {
  const element = document.createElement(tag);
  element.textContent = value;
  if (cls) element.className = cls;
  return element;
};
let current;
let busy = false;
let revision = 0;
const following = new Map();
const selected = new Set();
let refreshTimer;
let lastReview;
// On reload, automatic scroll restoration can override our first scroll
// with the position of the sign-in page while the review fonts load.
if (readReview(location.hash)) history.scrollRestoration = 'manual';

// Fragments select a rendered row, never an action or an approval identity.
// The inbox arrives asynchronously, often after a round trip through GitHub.
function locateReview() {
  const wanted = readReview(location.hash);
  const hash = reviewHash(wanted);
  get('login').href = hash ? '/api/login?' + new URLSearchParams({ review: hash }) : '/api/login';
  const note = get('review-note');
  let match;
  for (const card of get('queue').querySelectorAll('[data-review]')) {
    if (hash && card.dataset.review === hash) {
      match = card;
      card.setAttribute('aria-current', 'location');
    } else card.removeAttribute('aria-current');
  }
  // Keep the requested decision ahead of the others. Centering it in a
  // long queue can put another PR's Approve button at the top of a phone.
  if (match?.previousElementSibling) get('queue').prepend(match);
  note.hidden = !current || !wanted || Boolean(match);
  note.replaceChildren();
  if (!note.hidden) {
    const updated = current.requests.find(row => row.number === wanted.number);
    note.textContent = 'PR #' + wanted.number + ' at ' + wanted.head.slice(0, 12) +
      (updated ? ' has changed. ' : ' is no longer waiting for review.');
    if (updated) {
      const link = text('a', 'Review the current commit ' + updated.head.slice(0, 12));
      link.href = reviewHash(updated);
      note.append(link);
    }
  }
  if (!current || lastReview === hash) return;
  lastReview = hash;
  // Focus the review itself, never a button. Refreshing the inbox should
  // keep the reader's place, including after returning from the GitHub diff.
  if (!hash) return;
  const target = match || note;
  requestAnimationFrame(() => {
    if (!target.isConnected || location.hash !== hash || get('decision').open) return;
    target.focus({ preventScroll: true });
    const rect = target.getBoundingClientRect();
    if (rect.top < 12 || rect.bottom > innerHeight - 12) {
      target.scrollIntoView({ block: rect.height > innerHeight - 24 ? 'start' : 'center' });
    }
  });
}

function identifyReview(node, row) {
  node.dataset.review = reviewHash(row);
  node.tabIndex = -1;
}

function notice(message) { get('notice').textContent = message; }
async function api(body, query = '') {
  const r = await fetch('/api/inbox' + query, body ? {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Snacklist': 'approve' },
    body: JSON.stringify(body),
  } : { cache: 'no-store' });
  if (r.status === 401) {
    revision++;
    following.clear();
    selected.clear();
    clearTimeout(refreshTimer);
    notice('');
    get('locked').hidden = false;
    get('desk').hidden = get('signout').hidden = true;
    for (const id of ['queue', 'progress', 'grants', 'workers']) get(id).replaceChildren();
    for (const id of ['device', 'delivery', 'subject', 'question', 'summary']) get(id).textContent = '';
    get('decision').close();
    get('confirm').onclick = null;
    get('pairWorker').reset();
    get('grant').reset();
    current = undefined;
    lastReview = undefined;
    locateReview();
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
  revision++;
  try { await action(); }
  catch (e) {
    notice(e.message || 'This action could not be completed. Refresh and try again.');
    get('notice').scrollIntoView({ block: 'center' });
  } finally { busy = false; scheduleReviews(); }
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
function ask(row, action, article) {
  const approve = action === 'approve';
  get('question').textContent = approve ? (row.layer ? 'Approve this layer?' :
    'Approve and merge when CI passes?') : 'Request changes?';
  get('subject').replaceChildren(reviewReference(row, 'strong'),
    approve ? 'This revision becomes eligible for production. Updating onto main keeps the approval when the reviewed diff is unchanged. A changed contribution needs a fresh review.' :
      'This revision stays blocked until a new change is pushed.');
  if (row.layer && approve) {
    get('subject').append(' This approves only PR #' + row.number +
      '. Other layers can merge with it only after their own checks and authorization.');
  }
  get('confirm').textContent = approve ? 'Approve' : 'Request changes';
  get('confirm').onclick = () => {
    get('decision').close();
    const body = { action, number: row.number, identity: row.identity };
    run(() => approve ? approveReview(row, article, body) : submit(body));
  };
  get('decision').showModal();
  get('cancel').focus();
}

function askBatch(rows) {
  get('question').textContent = 'Approve ' + rows.length + ' pull requests?';
  get('subject').replaceChildren();
  get('subject').append('Each selected revision becomes eligible to merge. The merge queue updates them onto main and lands them in order. An approval stays valid when only the base moves and the reviewed diff is unchanged.');
  const list = document.createElement('ul');
  for (const row of rows) {
    const item = document.createElement('li');
    item.append(reviewReference(row, 'strong'), ' ', text('bdi', row.title));
    list.append(item);
  }
  get('subject').append(list);
  get('confirm').textContent = 'Approve selected';
  get('confirm').onclick = () => {
    get('decision').close();
    run(async () => {
      notice('Saving…');
      await api({ action: 'approve-batch', reviews: rows.map(r => ({ number: r.number, identity: r.identity })) });
      selected.clear();
      await load();
    });
  };
  get('decision').showModal();
  get('cancel').focus();
}

function syncBatchBar() {
  const bar = get('batch-bar');
  const requests = current?.requests || [];
  const batchable = requests.filter(r => !r.layer);
  bar.hidden = batchable.length < 2;
  if (bar.hidden) {
    selected.clear();
    return;
  }
  for (const number of [...selected]) {
    if (!batchable.some(r => r.number === number)) selected.delete(number);
  }
  const all = get('batch-all');
  all.checked = batchable.length > 0 && batchable.every(r => selected.has(r.number));
  all.indeterminate = selected.size > 0 && !all.checked;
  const button = get('batch-approve');
  button.disabled = selected.size === 0;
  button.textContent = selected.size ? 'Approve selected (' + selected.size + ')' : 'Approve selected';
}

function summary() {
  const count = current.requests.length + current.releases.length + current.incidents.length;
  get('summary').textContent = count ? count + (count === 1 ? ' decision' : ' decisions') :
    current.progress?.some(r => r.publishOnPlay) ? 'Play Console action needed' :
    following.size ? following.size + ' in progress' : 'All caught up';
}

function reviewLabel({ status, queue, checks }) {
  if (!queue && !checks) return status === 'merging' ? 'Merging…' : 'Approved. Waiting for PR checks.';
  const parts = [queue ? queue.position === 1 ? 'First in queue' : 'Queue position ' + queue.position : 'PR checks'];
  if (queue?.since && Date.now() >= queue.since) {
    const minutes = Math.floor((Date.now() - queue.since) / 60000);
    if (minutes) parts.push(minutes + ' min');
  }
  const jobs = list => list.length > 3 ? list.length + ' jobs' : list.join(', ');
  if (checks?.failed?.length) parts.push(jobs(checks.failed) + ' failed');
  if (checks?.waiting?.length) parts.push('Waiting for a Mac (' + jobs(checks.waiting) + ')');
  if (checks?.running?.length) parts.push(jobs(checks.running) + ' in progress');
  if (checks?.passed) parts.push(queue ? 'Checks passed. Waiting for merge.' : 'Passed. Waiting for the queue.');
  else if (!checks?.failed?.length && !checks?.waiting?.length && !checks?.running?.length) parts.push('Waiting for checks');
  return parts.join(' · ');
}

function resultLine(row, message, done, run) {
  const line = text('div', '', done ? 'review-result success' : 'review-result');
  identifyReview(line, row);
  const link = done ? text('a', '#' + row.number) : reviewReference(row, 'a');
  link.href = 'https://github.com/trost-systems/snacklist/pull/' + row.number;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  line.setAttribute('role', 'status');
  line.append(link, ' ', text('bdi', row.title), ' ', text('span', message));
  if (!done && Number.isSafeInteger(run) && run > 0) {
    const ci = text('a', 'View CI');
    ci.href = 'https://github.com/trost-systems/snacklist/actions/runs/' + run;
    ci.target = '_blank';
    ci.rel = 'noopener noreferrer';
    line.lastElementChild.append(' ', ci);
  }
  return line;
}

async function showResult(entry, message, done, run) {
  const old = entry.node;
  if (!old.isConnected || entry.message === message && entry.run === run) return;
  const line = resultLine(entry.row, message, done, run);
  if (!done && old.classList.contains('review-result')) {
    // Keep the CI link focused when only the elapsed time changes.
    const label = old.lastElementChild;
    if (entry.run === run) label.firstChild.textContent = message;
    else label.replaceWith(line.lastElementChild);
    entry.message = message;
    entry.run = run;
    return;
  }
  const animate = !matchMedia('(prefers-reduced-motion: reduce)').matches && !document.hidden;
  const { top, bottom, height } = old.getBoundingClientRect();
  const style = getComputedStyle(document.documentElement);
  const duration = name => parseFloat(style.getPropertyValue('--hl-motion-duration-' + name)) || 0;
  if (animate) {
    await old.animate([{ opacity: 1 }, { opacity: 0 }], duration('release')).finished.catch(() => {});
  }
  if (!old.isConnected || entry.node !== old) return;
  old.replaceWith(line);
  if (old.hasAttribute('aria-current')) line.setAttribute('aria-current', 'location');
  entry.node = line;
  entry.message = message;
  entry.run = run;
  if (animate) {
    await line.animate([{ height: height + 'px', opacity: 0 },
      { height: line.getBoundingClientRect().height + 'px', opacity: 1 }], {
      duration: duration('medium'), easing: style.getPropertyValue('--hl-motion-easing-standard').trim() || 'ease',
    }).finished.catch(() => {});
  }
  // On a long queue the button can be on screen while the top of its
  // card is above the viewport. Keep the replacement visible in that case.
  if (line.isConnected && top < 0 && bottom > 0 && line.getBoundingClientRect().bottom < 0) {
    line.scrollIntoView({ block: 'nearest' });
  }
}

// Follow the exact decision, including stack context. Disappearing from
// the approval queue, a successful POST and a closed webhook are not receipts.
async function checkReviews(problem) {
  const entries = [...following.values()];
  if (!entries.length) return;
  const token = revision;
  const query = new URLSearchParams(entries.map(e => ['review', String(e.row.number)]));
  let result;
  try { result = await api(null, '?' + query); }
  catch {
    for (const entry of entries) {
      if (token === revision && following.get(entry.row.number) === entry) {
        await showResult(entry, 'Checking status when reconnected…');
      }
    }
    return;
  }
  if (!result) return;
  let refresh;
  const confirmed = [];
  for (const entry of entries) {
    const { row } = entry;
    if (token !== revision || following.get(row.number) !== entry) continue;
    const review = result.reviews?.find(r => r.number === row.number &&
      r.head === row.head && r.identity === row.identity);
    const status = review?.status;
    if (status === 'merged') {
      await showResult(entry, 'merged successfully.', true);
      confirmed.push(entry.node);
    } else if (status === 'approved' || status === 'merging') {
      await showResult(entry, reviewLabel(review), false, review.checks?.run);
      continue;
    } else if (status === 'closed') {
      entry.closedAt ??= Date.now();
      if (Date.now() - entry.closedAt < 120000) {
        await showResult(entry, 'Closed. Confirming merge…');
        continue;
      }
      await showResult(entry, 'Closed. Merge unconfirmed.');
    } else {
      refresh = problem || 'PR #' + row.number + ' changed. Review the current revision.';
    }
    if (following.get(row.number) === entry) following.delete(row.number);
  }
  if (token !== revision) return;
  if (refresh) {
    // A landing can also change the base of another approval in this batch.
    // Preserve its confirmation when rendering the revisions to review.
    await load(confirmed);
    if (token === revision && current) notice(refresh);
  } else if (current) summary();
}

function scheduleReviews() {
  clearTimeout(refreshTimer);
  if (!following.size || document.hidden) return;
  const recent = [...following.values()].some(e => Date.now() - e.started < 30000);
  refreshTimer = setTimeout(async () => {
    if (document.hidden) return;
    if (busy || get('decision').open) return scheduleReviews();
    // A read in the background must not swallow a tap on another PR.
    try { await checkReviews(); }
    catch { if (current) notice('Could not confirm merge status. Refresh the inbox.'); }
    finally { scheduleReviews(); }
  }, recent ? 3000 : 30000);
}

async function approveReview(row, article, body) {
  for (const control of article.querySelectorAll('button')) control.disabled = true;
  const primary = article.querySelector('.primary');
  primary.setAttribute('aria-busy', 'true');
  primary.textContent = row.layer ? 'Approving layer…' : 'Merging…';
  notice('');
  following.set(row.number, { row, node: article, started: Date.now() });
  let problem;
  try { await api(body); }
  catch (error) { problem = error.message || 'Check the latest revision before trying again.'; }
  if (!current) return;
  current.requests = current.requests.filter(r => r.identity !== row.identity);
  // The approval can be durable even if the HTTP response was lost.
  await checkReviews(problem);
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

const duration = ms => Math.floor(ms / 60000) + 'm ' + Math.floor(ms / 1000 % 60) + 's';
function heldForConsent(row, timing) {
  return (row.rolloutRequest || row.playForm || row.appleFirst) && row.run === timing.run &&
    row.build === timing.build && row.sha === timing.sha;
}
function reviewStage(row) {
  const { apple, play } = row.observed || {};
  if (row.appleFirst) {
    if (row.phase === 'submit-apple' && apple === 'review') return 'Waiting for Apple review';
    if (row.phase === 'submit-apple' && apple === 'ready') return 'Verifying Apple approval';
    if (row.phase === 'release-apple' && apple === 'reported') return 'Checking both public builds';
  }
  if (!['review', 'ready'].includes(apple)) return;
  if (row.phase === 'submit-apple' && play === 'absent') return 'Waiting for Play submission';
  if (row.phase !== 'submit-play') return;
  if (play === 'reported') return 'Checking the full Play rollout';
  if (apple === 'ready' && play === 'managed') return 'Google Play is holding this build';
  if (play === 'absent') return 'Awaiting Play confirmation';
  if (apple === 'review' && play === 'review') return 'Both stores in review';
  if (play === 'review') return 'Waiting for Play review';
  if (apple === 'review' && play === 'managed') return 'Waiting for Apple review';
}
function progressCard(row) {
  const box = document.createElement('section');
  const label = row.version + '+' + row.build;
  const phase = {
    queued: 'Checking release', qualified: 'Ready to submit', 'submit-apple': 'App Store submission',
    'submit-play': 'Google Play submission', 'release-apple': 'Releasing on the App Store',
    web: 'Publishing web', record: 'All platforms live', complete: 'Last release',
  };
  const review = row.observed;
  const stale = reviewStage(row) && Number.isSafeInteger(review.at) && Date.now() - review.at > 8 * 60000;
  const title = row.nextRead ? 'Checking both stores' : row.publishOnPlay ? 'Waiting for Play publication' :
    row.status === 'paused' ? 'Paused' : row.status === 'pending' ? 'Needs review' :
      stale ? 'Store status out of date' : row.phase === 'submit-play' && review?.play === 'live' ?
        'Verifying Apple and Play' : reviewStage(row) || phase[row.phase];
  box.append(text('span', title + ' · ' + row.sha.slice(0, 12), 'muted'), text('h2', label));
  if (row.nextRead) {
    box.append(text('p', row.nextRead > Date.now() ?
      'Next read-only check after ' + new Date(row.nextRead).toLocaleTimeString() + '. No action needed.' :
      'Waiting for a fresh read of both stores. No action needed.', 'hint'));
  } else if (row.publishOnPlay) {
    const play = text('a', 'Open Play Console ↗');
    play.href = 'https://play.google.com/console/';
    play.target = '_blank';
    play.rel = 'noopener noreferrer';
    box.append(text('p', 'Apple and web are waiting for Google Play. Publish only build ' + row.build +
      (row.listing ? ' and its reviewed English and German listing changes, including the Play icon,' : '') +
      ' in Play Console. In Publishing overview, check that the batch contains only the reviewed changes. Pause if anything else is queued.', 'hint'), play);
    if (row.listing) preview(box, row.listing);
  } else if (review) {
    const play = review.play === 'deferred' ? 'waiting for Apple' : review.play;
    box.append(text('p', 'Apple · ' + review.apple + '   /   Play · ' + play,
      'muted'));
    if (stale) box.append(text('p', 'Last checked ' + new Date(review.at).toLocaleString() +
      '. Waiting for a successful store check.', 'hint'));
    if (row.appleFirst && row.pause) {
      box.append(text('p', row.phase === 'submit-apple' ?
        'Once Apple approves, Guard submits to Play. Google publishes automatically.' :
        'Guard releases Apple after Google Play is live, then web after both stores are live.', 'muted'));
    } else if (!row.appleFirst && reviewStage(row)) {
      box.append(text('p', 'Keep both stores on hold until rollout is approved here.', 'muted'));
    }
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

function playChecklist(article, ticket, approve, appleSent) {
  const checks = document.createElement('fieldset');
  checks.className = 'play-check';
  checks.append(text('legend', appleSent ? 'Apple has this build. Play is waiting.' : 'Before either store gets this build'));
  const link = text('a', 'Open Play Console ↗');
  link.href = 'https://play.google.com/console/';
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  checks.append(link, text('p', 'In Snacklist → Publishing overview, check both items now. Leave publishing on hold.'));
  const confirm = description => {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.autocomplete = 'off';
    label.append(input, description);
    checks.append(label);
    return input;
  };
  const managed = confirm('Managed publishing is on.');
  const empty = confirm('No changes are waiting to be sent, in review or ready to publish.');
  const ready = () => managed.checked && empty.checked;
  approve.disabled = true;
  checks.onchange = () => { approve.disabled = !ready(); };
  article.append(checks);
  return () => {
    if (!ready()) throw new Error('Check both items in Play Console before continuing.');
    return { ticket, managed: true, empty: true };
  };
}

function actionCard(row, kind) {
  const article = document.createElement('article');
  if (row.kind === 'queue') {
    const link = text('a', 'View PR #' + row.number + ' ↗');
    link.href = 'https://github.com/trost-systems/snacklist/pull/' + row.number;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    const withdrawing = row.reason === 'withdraw';
    article.append(text('h2', 'PR #' + row.number + (withdrawing ? ' · Check the queue' : ' · Unverified merge')),
      text('p', withdrawing ? 'Guard withdrew authorization but could not confirm removal. Check the queue now.' :
        'GitHub reported a merge that Guard could not match to the approved revision and checks. Inspect the commit on main.'),
      link, button('Mark seen', () => submit({ action: 'acknowledge', kind, identity: row.identity })));
    return article;
  }
  if (row.kind === 'workflow') {
    const scope = {
      both: 'One review covers TestFlight, Play internal and staged web. Public release stays separate.',
      ios: 'This run covers TestFlight only.',
      android: 'This run covers Play internal only.',
      validation: 'This run builds and validates without uploading to the stores.',
    }[row.scope];
    const [title, detail, step] = {
      candidate: ['Review the internal candidate', scope, 'Internal build'],
      plan: ['Plan an internal release', 'Check signing, read both stores and choose one version for all three builds.', 'Planning'],
      build: ['Build the internal candidate', 'Check the selected jobs for TestFlight, Android and staged web.', 'Build'],
      upload: ['Upload to Play internal', 'Verify the signed Android bundle and send it to internal testers.', 'Play upload'],
      production: ['Check production access', 'This job can submit to the stores or publish the web app if the release gates allow it.', 'Store checks'],
    }[row.stage];
    const name = row.stage === 'production' ? 'Production' : 'Release';
    const ref = text('div', '', 'review-reference');
    const revision = text('code', row.head.slice(0, 12));
    revision.title = row.head;
    ref.append(text('span', name + ' #' + row.sequence), revision);
    if (row.blocked) ref.append(text('span', step, 'muted'));
    article.append(ref, text('h2', row.blocked ? 'GitHub blocks self-review' : title),
      text('p', row.blocked ? 'You started this run. Review one started by Release Guard.' : detail));
    const actions = text('div', '', 'actions');
    const link = text('a', row.blocked ? 'View blocked run ↗' : 'Review in GitHub ↗', row.blocked ? '' : 'primary');
    link.href = 'https://github.com/trost-systems/snacklist/actions/runs/' + row.job;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    actions.append(link);
    if (!row.seen) actions.append(button('Mark seen', () => submit({ action: 'acknowledge', kind, identity: row.identity })));
    article.append(actions);
    return article;
  }
  if (row.kind === 'protection') {
    const controller = row.area === 'controller';
    const automatic = row.area === 'automatic';
    const link = text('a', controller ? 'Review workflow changes ↗' : 'Review GitHub settings ↗');
    const page = row.area === 'environments' || automatic ? 'environments' : 'rules';
    link.href = 'https://github.com/trost-systems/snacklist/' +
      (controller ? 'commits/main/.github/workflows/production.yml' : 'settings/' + page);
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    article.append(text('span', new Date(row.firstSeen).toLocaleString(), 'muted'),
      text('h2', automatic ? 'Automatic release paused' : controller ? 'Store submissions paused' : 'Release protection changed'),
      text('p', automatic ?
        'Verify the approved publishing mode, both protected environments and the controller revisions. Apple-first publishing also requires the separate Play listing workflow to be disabled.' : controller ?
        'The production workflow changed. Review it and update the approved revision in both GitHub and Release Guard. PRs can still merge.' :
        'Automatic merges and publication are paused. Check the ' + row.area +
        ' settings in GitHub. This alert clears when the required protections return.'), link);
    if (!row.seen) article.append(button('Mark seen', () => submit({ action: 'acknowledge', kind, identity: row.identity })));
    return article;
  }
  const release = kind === 'release';
  const automatic = release && row.appleFirst;
  const github = release && row.rolloutRequest?.github === true;
  const job = github && row.rolloutRequest.job;
  const linked = !row.pausedAt && typeof job === 'string' && /^[1-9]\d{0,15}$/.test(job) && Number.isSafeInteger(Number(job));
  const rollout = release && !github && row.rolloutRequest?.challenge;
  const afterPlay = rollout && row.rolloutRequest.afterPlay;
  const resume = release && (!github || row.pausedAt) && row.resume;
  const recheck = github && resume;
  const review = release && !automatic && !github && row.reviewOnly && !rollout && !resume;
  const retryPlay = review && row.phase === 'submit-play' && row.retryRequired;
  const recheckReview = review && row.phase === 'submit-play' && !row.retryRequired;
  const retryRead = recheckReview && row.readTicket;
  const appleSent = review && (row.phase === 'submit-apple' && !row.retryRequired || retryPlay) &&
    ['ready', 'review'].includes(row.observed?.apple) && row.observed.play === 'absent';
  const approve = automatic ? (row.pausedAt ? 'Resume automatic release' : 'Approve review and release') :
    recheck ? 'Recheck held builds' : afterPlay ? 'Approve Apple and web' : rollout ? 'Approve rollout' : resume ? 'Resume rollout' : review ?
    (retryPlay ? 'Retry Play review' : retryRead ? 'Retry store checks' : recheckReview ? 'Recheck stores' :
      row.retryRequired ? 'Retry submission' : appleSent ? 'Continue to Play review' :
      row.pausedAt ? 'Resume review' : 'Approve for review') :
    row.pausedAt ? 'Resume release' : 'Approve release';
  const failure = row.kind === 'failure';
  const version = row.check ? 'PR #' + row.number : row.version + (row.build ? '+' + row.build : '');
  const title = row.check ? (row.check === 'incident' ? 'Crash repair failed CI' : 'Release record failed CI') :
    release ? (github || rollout ? 'Rollout ' : 'Release ') + version : failure ? 'Release checks failed' : 'Crash report';
  const subtitle = release ? row.sha.slice(0, 12) : version;
  const summary = row.check ? 'The change cannot merge until CI passes. Inspect the failed job and retry or correct it.' :
    release ? row.store.play.en :
    failure && row.waitFor === 'nightly' ? 'Waiting for the full nightly test suite on main to pass. Release checks will resume automatically.' :
    failure && row.waitFor === 'backend' ? 'Waiting for a verified backend deployment from a push to main. A manual deployment cannot provide this receipt.' :
    failure ?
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
  if (release) {
    article.dataset.release = '';
    const when = new Date(row.firstSeen).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
    article.append(text('h2', title), text('code', subtitle), text('span', ' · ' + when, 'muted'));
  } else {
    article.append(text('span', subtitle + ' · ' + new Date(row.firstSeen).toLocaleString(), 'muted'), text('h2', title));
  }
  article.append(text('p', summary, row.playForm ? 'review-summary' : ''));
  const listingReady = release && row.listing ? preview(article, row.listing) : null;
  if (release) {
    const notes = document.createElement('details');
    notes.append(text('summary', row.listing || automatic ? 'Release notes for both stores' : 'Review both store listings'));
    for (const [platform, label] of [['app_store', 'App Store'], ['play', 'Google Play']]) {
      for (const lang of ['en', 'de']) {
        notes.append(text('strong', label + ' · ' + lang.toUpperCase()), text('p', row.store[platform][lang]));
      }
    }
    article.append(notes);
    if (automatic) {
      if (!row.listing) article.append(text('p', 'No listing changes. Only the build and release notes will change.', 'muted'));
      article.append(text('p', 'Apple reviews first. Google Play publishes automatically after its review. ' +
        'Guard then releases Apple and verifies both stores before publishing web.', 'hint'));
    }
    const diff = text('a', 'Full diff ↗');
    diff.href = 'https://github.com/trost-systems/snacklist/compare/' + row.from + '...' + row.sha;
    diff.target = '_blank';
    diff.rel = 'noopener noreferrer';
    const hint = !github ? row.attention.filter(s => !(row.playForm && s.startsWith('Verify Managed publishing')))
      .map(s => s.replace(/\.$/, '') + '.').join(' ') :
      row.pausedAt ? 'Rollout paused. A fresh GitHub approval is required.' :
      linked ? 'One GitHub approval covers this rollout. Check that the Play batch contains only the reviewed changes for build ' + row.build + '.' :
      'Waiting for the matching GitHub review. Refresh to check again.';
    if (hint) article.append(text('p', hint, 'hint'));
    article.append(diff, text('span', ' · '));
    if (row.pausedAt && !github && !automatic) article.append(text('p', 'Paused by you. Check both stores before resuming.', 'hint'));
  }
  article.append(link);
  const actions = text('div', '', 'actions');
  let readPlay;
  if (!release && !failure && !current.watch?.some(w => w.issue === row.issue)) article.append(watchForm(row));
  const decide = async action => {
    const yes = action === 'approve';
    const listing = yes && !retryRead && row.listing;
    if (listing && !await listingReady) throw new Error('Refresh to check the listing files before approving.');
    const question = automatic ? (row.pausedAt ? 'Resume automatic publication?' : 'Approve all three platforms?') :
      recheck ? 'Recheck held builds?' : afterPlay ? 'Release on Apple and web?' : rollout ? 'Approve this rollout?' :
      recheckReview ? 'Check both stores again?' : retryPlay ? 'Retry Play submission?' :
      appleSent ? 'Submit to Play for review?' : review ? 'Submit for review?' :
      resume ? 'Resume this rollout?' : 'Publish this build?';
    const detail = automatic ? (row.pausedAt ?
      'Check both stores and continue the remaining steps automatically. Guard will not repeat a previous store request.' :
      'Submit this build and these notes to Apple. Once approved, submit to Google Play for automatic publication. ' +
      'Release Apple after Play goes live, then web after both stores are live. No further approval is required.') :
      recheck ? 'Check both stores again and request a new GitHub review. The build stays on hold.' :
      afterPlay ? 'Google Play is already live. Recheck both stores, release this build on the App Store, then publish its matching web build.' :
      rollout ? 'After approval, publish the matching batch in Play Console. GitHub will ask for publisher access once Play is live. Apple and web wait until then.' :
      resume ? 'Continue the approved rollout of this exact build to the stores and web. Quality checks still apply.' :
      retryRead ? 'Read both stores once. This cannot submit or publish anything. Monitoring resumes if the held builds match.' :
      recheckReview ? 'Check the current store status. This cannot retry a submission or publish the build.' :
      retryPlay ? 'Retry only if Play still has no submission for this build. Publishing requires a separate rollout approval.' :
      appleSent ? 'Recheck both stores and submit the matching Play build. Publishing requires a separate rollout approval.' :
      review ? 'Allow submission to both stores for review. Publishing requires a separate rollout approval.' :
      'Authorize this exact build and these notes for both stores and web. Quality checks still apply.';
    get('question').textContent = yes ? question : 'Stop this release?';
    const ref = text('strong', '', 'review-reference');
    ref.append(text('span', version), text('code', row.sha.slice(0, 12)));
    get('subject').replaceChildren(ref, yes ? detail + (listing ?
      ' Includes German and English listing text, screenshots, app previews, Play graphics and the Market icon.' : '') :
      'Pause all remaining actions. This cannot withdraw an existing store submission.');
    get('confirm').textContent = yes ? approve : 'Stop release';
    get('confirm').onclick = () => {
      get('decision').close();
      run(async () => {
        await submit({ action, kind, identity: row.identity, ...(yes && retryRead && { action: 'retry-read', ticket: retryRead }),
          ...(listing && { listing }),
          ...(yes && automatic && { appleFirst: automatic.challenge }),
          ...(yes && afterPlay && { afterPlay: true }),
          ...(yes && rollout && { rollout }), ...(yes && resume && { resume }),
          ...(yes && readPlay && { play: readPlay() }) });
        if (yes && current && !current.releases.some(r => r.identity === row.identity)) {
          if (automatic) notice('Automatic release approved for ' + version + '.');
          else if (recheck) notice('Rechecking held builds for ' + version + '.');
          else if (rollout) {
            const held = !afterPlay && current.progress?.some(r => heldForConsent(row, r) && r.publishOnPlay);
            notice('Rollout approved for ' + version + '.' + (held ? ' Next, check the batch in Play Console.' : ''));
          }
          else if (recheckReview) notice('Rechecking both stores for ' + version + '.');
          else if (appleSent) notice('Play review authorized for ' + version + '. Waiting for Google to confirm.');
          else if (review) notice('Store review authorized for ' + version + '.');
          else if (resume) notice('Rollout resumed for ' + version + '.');
        }
      });
    };
    get('decision').showModal();
    get('cancel').focus();
  };
  if (release) {
    if (linked) {
      const run = text('a', 'Review in GitHub ↗', 'primary');
      run.href = 'https://github.com/trost-systems/snacklist/actions/runs/' + job;
      run.target = '_blank';
      run.rel = 'noopener noreferrer';
      actions.append(run);
    } else if (!github || recheck) {
      const approveButton = button(approve, () => decide('approve'), 'primary');
      if (review && row.playForm) readPlay = playChecklist(article, row.playForm, approveButton, appleSent);
      actions.append(approveButton);
    }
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
  if (!github || linked) {
    if (!row.seen) actions.append(button('Mark seen', () => submit({ action: 'acknowledge', kind, identity: row.identity })));
    else actions.append(text('span', 'Seen · reminders paused', 'muted'));
  }
  article.append(actions);
  const timing = (rollout || linked || readPlay || automatic) && current.progress?.find(r => heldForConsent(row, r));
  if (timing) article.append(text('p', 'Awaiting your approval · ' + duration(timing.ownedMs) +
    (timing.overBudget ? ' · Over 30 min' : ' of 30 min') + ' so far, excluding ' + duration(timing.reviewMs) +
    ' in store review.', timing.overBudget ? 'hint' : 'muted'));
  return article;
}

function reviewReference(row, tag) {
  const ref = text(tag, '', 'review-reference');
  const sha = text('code', row.head.slice(0, 12));
  sha.title = row.head;
  ref.append(text('span', 'PR #' + row.number), sha);
  return ref;
}

function review(row) {
  const article = document.createElement('article');
  identifyReview(article, row);
  const ref = reviewReference(row, 'a');
  ref.href = article.dataset.review;
  ref.title = 'Link to this review';
  const title = text('h2', row.title);
  title.id = 'title-' + row.number;
  ref.id = 'revision-' + row.number;
  article.setAttribute('aria-labelledby', title.id + ' ' + ref.id);
  const heading = text('div', '', 'review-heading');
  if (!row.layer && (current?.requests || []).filter(r => !r.layer).length > 1) {
    const pick = text('label', '', 'batch-pick');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.checked = selected.has(row.number);
    box.setAttribute('aria-label', 'Select PR #' + row.number + ' for batch approval');
    box.onchange = () => {
      if (box.checked) selected.add(row.number);
      else selected.delete(row.number);
      syncBatchBar();
    };
    pick.append(box);
    heading.append(pick);
  }
  heading.append(title);
  const link = text('a', 'View diff for #' + row.number + ' ↗');
  link.href = 'https://github.com/trost-systems/snacklist/pull/' + row.number + '/files/';
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  const meta = text('p', row.source + ' · ' + row.files + (row.files === 1 ? ' file' : ' files') +
    ' · +' + row.additions + ' −' + row.deletions, 'muted review-meta');
  const date = text('time', new Date(row.firstSeen).toLocaleString());
  date.dateTime = new Date(row.firstSeen).toISOString();
  meta.append(date);
  article.append(heading, ref, meta,
    text('p', row.attention.join('. ') + '.', 'hint'));
  if (row.layer) {
    const below = row.layer.below.map(n => '#' + n).join(', ');
    article.append(text('p', 'Stack #' + row.layer.number + ' · layer ' + row.layer.position +
      ' of ' + row.layer.size + ' · ' + (below ? 'Depends on ' + below : 'Directly on main'), 'muted'));
  }
  const list = document.createElement('ul');
  const important = row.risky?.length ? row.risky : row.paths;
  for (const path of important.slice(0, 5)) {
    // Let long paths wrap at directories or after a migration timestamp
    // without adding invisible characters to the copied filename.
    const item = text('li', '');
    for (const part of path.split(/(?<=\/)|(?<=\d{14}_)/)) {
      if (item.lastChild) item.append(document.createElement('wbr'));
      item.append(part);
    }
    list.append(item);
  }
  if (row.files > 5) list.append(text('li', 'Review the complete diff on GitHub.'));
  article.append(list, link);
  const actions = text('div', '', 'actions');
  actions.append(button(row.layer ? 'Approve this layer' : 'Approve & merge', () => ask(row, 'approve', article), 'primary merge-button'),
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

async function load(confirmed = []) {
  const token = revision;
  const next = await api();
  if (token !== revision) return;
  current = next;
  notice('');
  if (!current) return;
  get('locked').hidden = true;
  get('desk').hidden = get('signout').hidden = false;
  get('sessions').hidden = !current.active;
  for (const row of current.requests) following.delete(row.number);
  for (const row of current.reviews || []) {
    if (following.get(row.number)?.row.identity === row.identity) continue;
    const message = reviewLabel(row);
    const run = row.checks?.run;
    const node = resultLine(row, message, false, run);
    following.set(row.number, { row, node, message, run, started: Date.now() });
  }
  summary();
  get('progress').replaceChildren(...(current.progress || [])
    .filter(p => !current.releases.some(r => heldForConsent(r, p))).map(progressCard));
  // Keep the rollout above the fold even when the previous build and the
  // in-flight build both have timing reports. A PR deep link still wins.
  const queue = get('queue');
  if (current.releases.some(r => r.rolloutRequest || r.playForm || r.appleFirst)) get('progress').before(queue);
  else get('progress').after(queue);
  queue.replaceChildren(...current.releases.map(r => actionCard(r, 'release')),
    ...current.incidents.filter(r => r.kind === 'workflow').map(r => actionCard(r, 'incident')),
    ...current.incidents.filter(r => r.kind !== 'workflow').map(r => actionCard(r, 'incident')), ...current.requests.map(review),
    ...[...following.values()].map(e => e.node), ...confirmed);
  syncBatchBar();
  if (!current.active) notice('Setup in progress. You can already enable notifications on this device.');
  locateReview();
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
get('batch-all').onchange = () => {
  const batchable = (current?.requests || []).filter(r => !r.layer);
  if (get('batch-all').checked) for (const row of batchable) selected.add(row.number);
  else selected.clear();
  for (const row of batchable) {
    const input = get('queue').querySelector(
      'input[aria-label="Select PR #' + row.number + ' for batch approval"]');
    if (input) input.checked = selected.has(row.number);
  }
  syncBatchBar();
};
get('batch-approve').onclick = () => {
  const rows = (current?.requests || []).filter(r => !r.layer && selected.has(r.number));
  if (rows.length) askBatch(rows);
};
globalThis.addEventListener('hashchange', () => {
  if (get('decision').open) {
    get('decision').close();
    get('confirm').onclick = null;
  }
  // An installed app or an existing tab can receive a new link without
  // reloading. Read the queue again in case the PR has just arrived.
  if (current && !busy && readReview(location.hash)) run(load);
  else locateReview();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden || get('decision').open) scheduleReviews();
  else run(load);
});
run(load);
