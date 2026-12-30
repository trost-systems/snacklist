import { Buffer } from 'node:buffer';
import { hkdfSync } from 'node:crypto';
import { sendNotification } from 'web-push';
import { CompactEncrypt, compactDecrypt } from 'jose';
import { change, github, origin, Refusal } from './github.mjs';
import { keys, hash } from './http.mjs';
import { validNumber } from './policy.mjs';
import { reviewHash } from '../public/review-link.js';
import { playCheckNeeded } from './rollout.mjs';
import { legacyReadPause, readTicket } from './review-watch.mjs';
import { githubOnly, pendingPlay, retireFailures, rolloutReview, syncReviews, visibleReview } from './workflow-reviews.mjs';

export function subscription(value) {
  let url;
  try { url = new URL(value.endpoint); } catch { throw new Refusal(400, 'Invalid push endpoint'); }
  const allowed = ['web.push.apple.com', 'fcm.googleapis.com', 'updates.push.services.mozilla.com',
    'wns2-blu.notify.windows.com'];
  const b64 = (s, n) => typeof s === 'string' && /^[A-Za-z0-9_-]+$/.test(s) && Buffer.from(s, 'base64url').length === n;
  if (url.protocol !== 'https:' || !allowed.includes(url.hostname) || url.username || url.password ||
      url.port || url.href.length > 3000 || !b64(value.keys?.p256dh, 65) || !b64(value.keys?.auth, 16)) {
    throw new Refusal(400, 'Unsupported push endpoint');
  }
  return { endpoint: url.href, keys: { auth: value.keys.auth, p256dh: value.keys.p256dh } };
}
const key = () => Buffer.from(hkdfSync('sha256', Buffer.from(keys().key, 'base64url'), origin, 'device v1', 32));
export async function register(value, mac) {
  const sub = subscription(value);
  const id = hash(sub.endpoint);
  const data = await new CompactEncrypt(Buffer.from(JSON.stringify(sub)))
    .setProtectedHeader({ alg: 'dir', enc: 'A256GCM' }).encrypt(key());
  const device = { id, data, mac: mac === true };
  await push(device, { title: 'Snacklist release alerts enabled',
    body: 'This device will receive approval requests and release blockers.', tag: 'setup' });
  return change('Pair a notification device', s => {
    s.devices = [...s.devices.filter(d => d.id !== id).slice(-7), device];
    return { id };
  });
}
async function push(device, { expires, ...message }) {
  const { plaintext } = await compactDecrypt(device.data, key(), {
    keyManagementAlgorithms: ['dir'], contentEncryptionAlgorithms: ['A256GCM'],
  });
  const sub = subscription(JSON.parse(Buffer.from(plaintext)));
  const ttl = expires === undefined ? 1800 : Math.floor((expires - Date.now()) / 1000);
  if (ttl <= 0) return;
  await sendNotification(sub, JSON.stringify(message), {
    TTL: ttl, urgency: 'high', timeout: 5000,
    vapidDetails: { subject: origin, ...keys().push },
  });
}

export function nextNotice(row, now) {
  if (row.status !== 'pending' || row.seen || row.lease > now) return null;
  if (row.readFailure || legacyReadPause(row)) return row.pushed || row.fallback ? null : 'push';
  if (!row.pushed) return 'push';
  const age = now - (row.ownerReview?.at ?? row.firstSeen);
  if (!row.fallback && age >= 15 * 60000) return 'fallback';
  if (!row.reminded && age >= 2 * 3600000) return 'reminder';
  return null;
}
// Only validated identifiers and fixed phrases may appear on the lock screen.
const validBuild = n => validNumber(n) && n <= 2100000000;
const reviewed = value => validBuild(value?.build) && typeof value.source === 'string' &&
  /^[a-f0-9]{12}$/.test(value.source);

export function workflowNotice(row) {
  const stage = { candidate: 'Review the internal candidate', plan: 'Plan the internal build', build: 'Build for internal testing',
    upload: 'Upload to Play internal', production: 'Review the production checks' };
  if (!validNumber(row.sequence) || !Object.hasOwn(stage, row.stage)) return;
  const name = row.stage === 'production' ? 'Production' : 'Release';
  return {
    title: name + ' #' + row.sequence + (row.blocked ? ' blocked' : ' needs review'),
    body: row.blocked ? 'GitHub prevents self-review. Check the run in the private inbox.' :
      stage[row.stage] + '. Open the private inbox for the GitHub link.',
    tag: 'snacklist-github-' + name,
  };
}

export function reviewNumbers(rows) {
  const recent = rows.filter(r => validNumber(r.number))
    .sort((a, b) => b.at - a.at || b.number - a.number);
  return [...new Set(recent.map(r => r.number))];
}

// Quote the numbers so a private reminder cannot cross-link an unrelated
// issue in the state repository. Do not copy any text from a public PR.
export function fallbackNotice(batch) {
  const due = batch.filter(x => x.type === 'fallback');
  const numbers = reviewNumbers(due.filter(x => !x.publication && !x.workflow)).slice(0, 3);
  const messages = [];
  const rollout = due.find(x => reviewed(x.github))?.github;
  const check = due.find(x => validBuild(x.playCheck));
  const reader = due.find(x => validBuild(x.reader));
  if (reader) messages.push('Store checks paused for Snacklist build ' + reader.reader + '. ' + readerAction(reader));
  else if (rollout) messages.push('Snacklist build ' + rollout.build + ' (' + rollout.source + ') needs one GitHub approval.');
  else if (check) messages.push('Snacklist build ' + check.playCheck +
    (check.appleSent ? ' reached Apple. Play review is waiting.' : ' needs a Play Console check before store review.'));
  else if (due.some(x => validBuild(x.stopped))) messages.push('Snacklist rollout paused. Check the private inbox.');
  else if (due.some(x => x.publication)) messages.push('A Snacklist release is waiting for approval.');
  for (const { workflow, queue } of due) {
    if (Number.isSafeInteger(queue)) messages.push('Check the merge queue for Snacklist PR `#' + queue + '`.');
    const alert = workflow && workflowNotice(workflow);
    if (alert) messages.push('GitHub `' + alert.title + '`.');
  }
  if (numbers.length) {
    const refs = numbers.map(n => '`#' + n + '`').join(', ');
    messages.push(numbers.length === 1 ? 'Snacklist PR ' + refs + ' needs approval.' :
      'Snacklist PRs ' + refs + ' need approval.');
  }
  return messages.join(' ') || 'Snacklist has an outstanding decision.';
}

// Never imply that one of several decisions is the only one to review.
export function singleReview(rows) {
  return rows.length === 1 && !rows[0].publication ? reviewHash(rows[0]) : '';
}

function readerAction(release) {
  const reason = release.denied ? 'Check reader permissions. ' :
    release.quota ? 'Check Play quota. ' : 'Store status is unavailable. ';
  return reason + (release.retryRead ? 'Retry store checks in the private inbox.' : 'Inspect both stores before resuming.');
}

// Keep a real publication request visible even if a public PR arrives immediately afterwards.
export function notices(batch) {
  const reviews = batch.filter(x => !x.publication && !x.workflow && !x.queue && x.type !== 'fallback');
  const count = reviews.length;
  const numbers = reviewNumbers(reviews);
  const label = numbers.slice(0, 3).map(n => '#' + n).join(', ');
  const review = singleReview(reviews);
  const messages = [];
  if (count) messages.push({
    title: numbers.length === 0 ? 'Snacklist needs your attention' :
      numbers.length === 1 ? 'PR ' + label + ' needs approval' :
        'PRs ' + label + (numbers.length > 3 ? ' +' + (numbers.length - 3) : ''),
    body: count === 1 ? 'One decision is waiting. Open the private inbox to review it.' :
      count + ' decisions are waiting in your private inbox.',
    tag: 'snacklist-review',
    ...(review && { review }),
  });
  const release = batch.find(x => x.publication && x.type !== 'fallback');
  if (release?.type === 'play') {
    if (validBuild(release.build)) messages.push({
      title: 'Build ' + release.build + ' · Check Play',
      body: 'Open Publishing overview. Publish only if the batch contains just the reviewed changes for this build.',
      tag: 'snacklist-publication',
    });
  } else if (validBuild(release?.afterPlay)) {
    messages.push({
      title: 'Build ' + release.afterPlay + ' · Apple and web',
      body: 'Google Play is live. Review the matching App Store and web release in your private inbox.',
      tag: 'snacklist-publication',
    });
  } else if (validBuild(release?.reader)) {
    messages.push({
      title: 'Build ' + release.reader + ' · Store checks paused',
      body: readerAction(release),
      tag: 'snacklist-publication',
    });
  } else if (validBuild(release?.automatic)) {
    messages.push({
      title: 'Build ' + release.automatic + (release.paused ? ' · Publication paused' : ' · Review and release'),
      body: release.paused ? 'Inspect both stores before resuming automatic publication.' :
        'Review the exact build, notes and listing. One approval covers both stores and web.',
      tag: 'snacklist-publication',
    });
  } else if (validBuild(release?.playCheck)) {
    messages.push({
      title: 'Build ' + release.playCheck + (release.appleSent ? ' · Play review waiting' : ' · Check Play before review'),
      body: (release.appleSent ? 'Apple has this build. ' : '') +
        'Confirm Managed publishing is on and the batch is empty. Nothing will publish.',
      tag: 'snacklist-publication',
    });
  } else if (validBuild(release?.stopped)) {
    messages.push({ title: 'Build ' + release.stopped + ' · Rollout paused',
      body: 'Check the stores and the latest run in the private inbox before resuming.',
      tag: 'snacklist-publication' });
  } else if (release?.github) {
    if (reviewed(release.github)) messages.push({
      title: 'Build ' + release.github.build + ' · ' + release.github.source,
      body: 'One GitHub approval for rollout. Check the build and the complete Play batch first.',
      rolloutJob: release.github.job,
      expires: release.github.expires,
      tag: 'snacklist-publication',
    });
  } else if (release) messages.push(validBuild(release.rollout) ? {
    title: 'Build ' + release.rollout + ' ready for rollout',
    body: 'Both stores approved. Review the build in your private Snacklist inbox.',
    tag: 'snacklist-publication',
  } : {
    title: 'Snacklist release approval needed',
    body: 'A release is waiting. Review the build and store notes in your private inbox.',
    tag: 'snacklist-publication',
  });
  for (const { workflow, type, queue, withdrawal } of batch) {
    if (type !== 'fallback' && Number.isSafeInteger(queue)) messages.push({
      title: 'PR #' + queue + (withdrawal ? ' · Check the queue' : ' · Unverified merge'),
      body: withdrawal ? 'Guard could not confirm removal from the merge queue. Check GitHub now.' :
        'Guard could not match the landed commit to the approved revision and checks.',
      tag: 'snacklist-queue-' + queue,
    });
    const alert = type !== 'fallback' && workflow && workflowNotice(workflow);
    if (alert) messages.push(alert);
  }
  return messages;
}
export function reserveNotices(s, reviews, now) {
  if (reviews) syncReviews(s, reviews, now);
  retireFailures(s);
  const pulls = new Set(Object.values(s.requests));
  const github = rolloutReview(s, reviews, now);
  const publications = new Set(Object.values(s.releases).filter(r =>
    !githubOnly(r) || (r === s.releases[s.active] && (github ||
      r.pausedAt && r.resume && !r.ownerReview && r.attention?.length))));
  const rows = [...pulls, ...Object.values(s.incidents).filter(r => visibleReview(s, r, now)), ...publications];
  const pending = rows.filter(row => nextNotice(row, now));
  const batch = pending.map(row => ({
    id: row.identity, type: nextNotice(row, now), publication: publications.has(row),
    ...(publications.has(row) && row.appleFirst && { automatic: row.build, paused: Boolean(row.pausedAt) }),
    ...(publications.has(row) && row === s.releases[s.active] && (row.readFailure || legacyReadPause(row)) && {
      reader: row.build, denied: row.readFailure?.kind === 'access', quota: row.readFailure?.kind === 'quota',
      retryRead: Boolean(readTicket(s)),
    }),
    ...(publications.has(row) && row === s.releases[s.active] && playCheckNeeded(row, now) && {
      playCheck: row.build, appleSent: ['review', 'ready'].includes(row.observed?.apple) && row.observed.play === 'absent',
    }),
    ...(publications.has(row) && githubOnly(row) && row.pausedAt && { stopped: row.build }),
    ...(publications.has(row) && row.rolloutRequest?.afterPlay && row.observed?.play === 'live' &&
      !row.pausedAt && { afterPlay: row.build }),
    ...(publications.has(row) && (!row.pausedAt || !githubOnly(row)) && row.rolloutRequest && row.observed?.apple === 'ready' &&
      row.observed.play === 'managed' && (row.rolloutRequest.github === true ? { github } : { rollout: row.build })),
    ...(row.kind === 'workflow' && { workflow: row }),
    ...(row.kind === 'queue' && { queue: row.number, withdrawal: row.reason === 'withdraw' }),
    ...(pulls.has(row) && { number: row.number, head: row.head, at: row.firstSeen }),
  }));
  // Prompt once per managed rollout. For an inbox decision, wait for
  // a new observation so an old held card cannot prompt a Play write.
  const play = pendingPlay(s, now);
  const handoff = play && (play.rollout.github ??
    (play.observed.at >= play.approvedAt && 'guard-' + play.rollout.at));
  if (handoff && !(play.lease > now) && play.playNotified !== handoff) {
    batch.push({ id: play.identity, type: 'play', publication: true, build: play.build, job: handoff });
    pending.push(play);
  }
  if (!batch.length) return null;
  pending.forEach(row => row.lease = now + 60000);
  return { batch, devices: s.devices };
}
export function recordNotices(s, batch, failed, now) {
  for (const row of [...Object.values(s.requests), ...Object.values(s.incidents), ...Object.values(s.releases)]) {
    const job = batch.find(b => b.id === row.identity);
    if (!job || row.lease !== now + 60000) continue;
    delete row.lease;
    if (job.type === 'play') row.playNotified = job.job;
    else row[{ push: 'pushed', fallback: 'fallback', reminder: 'reminded' }[job.type]] = now;
  }
  s.devices = s.devices.filter(d => !failed.includes(d.id));
}
export async function deliverPush(batch, devices, send = push) {
  const failed = [];
  for (const message of notices(batch)) {
    let delivered = false;
    await Promise.all(devices.map(async d => {
      try {
        await send(d, message);
        delivered = true;
      } catch (e) {
        if ([404, 410].includes(e.statusCode)) failed.push(d.id);
      }
    }));
    // A reader outage has no reminders. Use the private fallback once if
    // no device accepted this particular alert.
    if (!delivered && message.tag === 'snacklist-publication') {
      const reader = batch.find(x => x.type === 'push' && validBuild(x.reader));
      if (reader) reader.type = 'fallback';
    }
  }
  return failed;
}
export async function notify(reviews) {
  const now = Date.now();
  const work = await change('Reserve pending approval alerts', s => reserveNotices(s, reviews, now));
  if (!work) return;
  const { batch, devices } = work;
  const failed = await deliverPush(batch, devices);
  const fallback = batch.filter(x => x.type === 'fallback');
  if (fallback.length) {
    // The state repository is private with an audience of one. No PR text,
    // error report, or subscription material enters a GitHub notification.
    const client = await github('state');
    const target = await client('/git/ref/heads/main');
    await client('/commits/' + target.object.sha + '/comments', 'POST', {
      body: '@peter-trost ' + fallbackNotice(batch) +
        ' [Review the private inbox](' + origin + '/' + singleReview(fallback) + ').',
    });
  }
  await change('Record delivery attempts', s => recordNotices(s, batch, failed, now));
}
