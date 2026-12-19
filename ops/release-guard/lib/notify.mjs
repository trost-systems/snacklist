import { Buffer } from 'node:buffer';
import { hkdfSync } from 'node:crypto';
import { sendNotification } from 'web-push';
import { CompactEncrypt, compactDecrypt } from 'jose';
import { change, github, origin, Refusal } from './github.mjs';
import { keys, hash } from './http.mjs';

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
async function push(device, message) {
  const { plaintext } = await compactDecrypt(device.data, key(), {
    keyManagementAlgorithms: ['dir'], contentEncryptionAlgorithms: ['A256GCM'],
  });
  const sub = subscription(JSON.parse(Buffer.from(plaintext)));
  await sendNotification(sub, JSON.stringify(message), {
    TTL: 1800, urgency: 'high', timeout: 5000,
    vapidDetails: { subject: origin, ...keys().push },
  });
}

export function nextNotice(row, now) {
  if (row.status !== 'pending' || row.seen || row.lease > now) return null;
  if (!row.pushed) return 'push';
  if (!row.fallback && now - row.firstSeen >= 15 * 60000) return 'fallback';
  if (!row.reminded && now - row.firstSeen >= 2 * 3600000) return 'reminder';
  return null;
}
// Keep a real publication request visible even if a public PR arrives
// immediately afterwards. No titles, change reports or user text travel in a push.
export function notices(batch) {
  const count = batch.filter(x => !x.publication && x.type !== 'fallback').length;
  const messages = [];
  if (count) messages.push({
    title: 'Snacklist needs your attention',
    body: count === 1 ? 'One decision is waiting. Open the private inbox to review it.' :
      count + ' decisions are waiting in your private inbox.',
    tag: 'snacklist-review',
  });
  if (batch.some(x => x.publication && x.type !== 'fallback')) messages.push({
    title: 'Snacklist release approval needed',
    body: 'A release is waiting. Review the build and store notes in your private inbox.',
    tag: 'snacklist-publication',
  });
  return messages;
}
export async function notify() {
  const now = Date.now();
  const work = await change('Reserve pending approval alerts', s => {
    const rows = [...Object.values(s.requests), ...Object.values(s.incidents), ...Object.values(s.releases)];
    const pending = rows.filter(row => nextNotice(row, now));
    if (!pending.length) return null;
    const publications = new Set(Object.values(s.releases));
    const batch = pending.map(row => ({ id: row.identity, type: nextNotice(row, now), publication: publications.has(row) }));
    pending.forEach(row => row.lease = now + 60000);
    return { batch, devices: s.devices };
  });
  if (!work) return;
  const { batch, devices } = work;
  const failed = [];
  for (const message of notices(batch)) {
    await Promise.all(devices.map(async d => {
      try { await push(d, message); } catch (e) {
        if ([404, 410].includes(e.statusCode)) failed.push(d.id);
      }
    }));
  }
  const fallback = batch.some(x => x.type === 'fallback');
  if (fallback) {
    // The state repository is private with an audience of one. No PR text,
    // error report, or subscription material enters a GitHub notification.
    const client = await github('state');
    const target = await client('/git/ref/heads/main');
    await client('/commits/' + target.object.sha + '/comments', 'POST', {
      body: '@peter-trost ' + (batch.some(x => x.publication && x.type === 'fallback') ?
        'A Snacklist release is waiting for approval.' : 'Snacklist has an outstanding decision.') +
        ' [Review the private inbox](' + origin + '/).',
    });
  }
  await change('Record delivery attempts', s => {
    for (const row of [...Object.values(s.requests), ...Object.values(s.incidents), ...Object.values(s.releases)]) {
      const job = batch.find(b => b.id === row.identity);
      if (!job || row.lease !== now + 60000) continue;
      delete row.lease;
      row[{ push: 'pushed', fallback: 'fallback', reminder: 'reminded' }[job.type]] = now;
    }
    s.devices = s.devices.filter(d => !failed.includes(d.id));
  });
}
