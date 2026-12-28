import { createHash, randomBytes } from 'node:crypto';
import { bot, owner, Refusal } from './github.mjs';
import { freshGrant, isOrdinary } from './policy.mjs';

const id = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const issueId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const versionPattern = /^(\d{1,5}\.\d{1,5}\.\d{1,5})\+([1-9]\d{0,9})$/;
const count = n => Number.isSafeInteger(n) && n > 0;
const day = 86400000;
export function safeTarget(target) {
  return typeof target === 'string' && target.length < 160 &&
    /^(list|trip|tips|guides|log|review|design)\/(?:[a-z][a-z0-9_]*\/)*[a-z][a-z0-9_]*\.dart$/.test(target) &&
    isOrdinary('app/lib/' + target);
}
const categories = ['NullError', 'TypeError', '_TypeError', 'StateError', 'RangeError', 'AssertionError',
  'FormatException', 'FlutterError', 'NoSuchMethodError', 'Exception', 'Other'];
export function parseSignals(rows) {
  if (!Array.isArray(rows) || rows.length > 50) throw new Refusal(400, 'Invalid signal batch');
  return rows.map(row => {
    if (!Array.isArray(row) || ![5, 8, 9, 10].includes(row.length)) throw new Refusal(400, 'Invalid signal fields');
    const [issue, app, platform, events, affected, source = '', line = 0, category = 'Other', latest = 0, nonInternal = affected] = row;
    if (!Number.isSafeInteger(latest) || latest < 0 || latest > 9999999999 || (row.length >= 9 && latest === 0)) {
      throw new Refusal(400, 'Invalid occurrence time');
    }
    // The earlier formats came from a query over non-internal users only.
    if (!Number.isSafeInteger(nonInternal) || nonInternal < 0 || nonInternal > affected) {
      throw new Refusal(400, 'Invalid non-internal count');
    }
    if (typeof source !== 'string' || (source && !/^[a-z][a-z0-9_]{0,80}\.dart$/.test(source)) ||
        !Number.isSafeInteger(line) || line < 0 || line > 100000 || !categories.includes(category)) {
      throw new Refusal(400, 'Invalid source hint');
    }
    const match = typeof app === 'string' && versionPattern.exec(app);
    if (!match || typeof issue !== 'string' || !issueId.test(issue) ||
        !['ios', 'android', 'web'].includes(platform) || !count(events) || !count(affected) || affected > events) {
      throw new Refusal(400, 'Invalid signal data');
    }
    const identity = id([issue, app, platform]);
    return { kind: 'error', issue, identity, version: match[1], build: Number(match[2]),
      platform, count: events, affected, nonInternal, source, line, category, latest };
  });
}

// Enrollment is an independent owner decision for this exact issue, never a
// property of an analytics event. At most one job per issue and build.
export function enroll(s, body, now) {
  const row = s.incidents[body.identity];
  if (!row || row.status !== 'pending' || row.kind !== 'error') throw new Refusal(409, 'Review the current issue');
  const author = body.agent === 'remote' ? bot : owner;
  if (!safeTarget(body.target) || !['local', 'remote'].includes(body.agent)) {
    throw new Refusal(400, 'Choose a specific feature file and agent');
  }
  const feature = body.target.split('/')[0];
  freshGrant({ id: 'check', branch: 'incident/check', author, feature, origin: 'incident', now });
  s.watch ||= {};
  s.watch[row.issue] = { feature, author, target: body.target, issued: now, expires: now + 90 * day };
  return enqueue(s, row, now);
}

function enqueue(s, row, now) {
  const rule = s.watch?.[row.issue];
  if (!rule || rule.expires <= now || !(row.nonInternal >= 2)) return { queued: false };
  const key = id([row.issue, row.version, row.build]);
  s.jobs ||= {};
  if (s.jobs[key]) return { queued: false };
  if (Object.values(s.jobs).some(job => job.created + day > now && job.issue === row.issue)) return { queued: false };
  s.jobs[key] = { id: key, author: rule.author, feature: rule.feature, issue: row.issue, platform: row.platform,
    target: rule.target, line: rule.target.endsWith('/' + row.source) ? row.line : 0, category: row.category,
    build: row.build, version: row.version, created: now, status: 'queued' };
  return { queued: true };
}

export function receive(s, rows, now) {
  const data = parseSignals(rows);
  const known = [s.last, s.queued, s.releases[s.active]].filter(Boolean);
  s.health = { at: now, issues: data.length, checked: known.map(x => x.version + '+' + x.build) };
  for (const row of data) {
    const current = s.incidents[row.identity];
    // All matching client reports matter to publication. Only users outside
    // the test group can count towards a worker's repair threshold.
    const build = known.find(x => x.version === row.version && x.build === row.build);
    if (!build) continue;
    // A sliding 24-hour count can stay flat when an old exception ages out at the
    // same time as another one arrives. Never suppress the newer occurrence.
    if (current?.status === 'resolved' && current.count >= row.count && current.affected >= row.affected &&
        (current.nonInternal ?? current.affected) >= row.nonInternal && (current.latest || 0) >= row.latest) continue;
    if (current?.status === 'pending') Object.assign(current, row, { observedAt: now });
    else s.incidents[row.identity] = { ...row, status: 'pending', firstSeen: now, observedAt: now };
    enqueue(s, row, now);
  }
  return { received: true };
}
export function hasCrash(s, c) {
  return Object.values(s.incidents).some(row =>
    row.kind === 'error' && row.status === 'pending' && row.version === c.version && row.build === c.build);
}
export function healthy(s, c, now) {
  return s.health?.at <= now && s.health.at > now - 20 * 60000 &&
    s.health.checked?.includes(c.version + '+' + c.build) && !hasCrash(s, c);
}
export function claim(s, author, now) {
  if (![bot, owner].includes(author)) throw new Refusal(403, 'Unregistered worker');
  const job = Object.values(s.jobs || {}).find(j => j.status === 'queued' && j.author === author &&
    j.created + day > now && s.watch[j.issue]?.author === author && s.watch[j.issue].expires > now &&
    safeTarget(j.target) && s.watch[j.issue].target === j.target && s.watch[j.issue].feature === j.feature &&
    [s.last, s.queued, s.releases[s.active]].some(x => x?.version === j.version && x.build === j.build) &&
    Object.values(s.incidents).some(r => r.status === 'pending' && r.issue === j.issue &&
      r.build === j.build && r.version === j.version && r.platform === j.platform && r.nonInternal >= 2 &&
      r.observedAt === s.health?.at && r.observedAt <= now && r.observedAt > now - 60 * 60000));
  if (!job) return { job: null };
  const grantId = randomBytes(24).toString('hex');
  const branch = 'incident/' + job.feature + '-' + grantId.slice(0, 20);
  s.grants[grantId] = freshGrant({ id: grantId, author, branch, feature: job.feature, origin: 'incident', now });
  s.grants[grantId].target = job.target;
  Object.assign(job, { status: 'claimed', branch, claimedAt: now });
  return { job: { branch, target: job.target, line: job.line, category: job.category, feature: job.feature, platform: job.platform, version: job.version, build: job.build, issue: job.issue } };
}
