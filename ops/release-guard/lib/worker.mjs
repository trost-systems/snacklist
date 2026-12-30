import { Buffer } from 'node:buffer';
import { createPublicKey, verify } from 'node:crypto';
import { bot, owner, origin, Refusal } from './github.mjs';
import { claim } from './signals.mjs';
import { reviewNumbers } from './notify.mjs';
import { visibleReview } from './workflow-reviews.mjs';
import { sha, validNumber } from './policy.mjs';

const day = 86400000;
function publicKey(value) {
  try {
    if (typeof value !== 'string' || !/^[a-zA-Z0-9_-]{59}$/.test(value)) throw new Error();
    const key = createPublicKey({ key: Buffer.from(value, 'base64url'), format: 'der', type: 'spki' });
    if (key.asymmetricKeyType !== 'ed25519' ||
      key.export({ format: 'der', type: 'spki' }).toString('base64url') !== value) throw new Error();
    return key;
  } catch { throw new Refusal(400, 'Invalid worker public key'); }
}
export function pair(state, body, now) {
  publicKey(body.key);
  if (!['local', 'remote'].includes(body.agent)) throw new Refusal(400, 'Select an agent');
  const author = body.agent === 'remote' ? bot : owner;
  state.workers ||= {};
  if (state.workers[body.key] || Object.values(state.workers).some(w => w.author === author && w.expires > now)) {
    throw new Refusal(409, 'Remove the old worker first');
  }
  state.workers[body.key] = { author, expires: now + 90 * day };
  return { paired: true };
}

// Reuse the owner's signed worker response. Only the Mac knows which
// receipts have follow-up work or where the corresponding thread lives.
export function localNotice(state, author, now = Date.now()) {
  if (author !== owner) return {};
  const merges = Object.values(state.requests || {}).filter(r =>
    r.status === 'closed' && (r.previous === 'authorized' || r.previous === 'approved' && r.approvedBy === owner) &&
    validNumber(r.number) && typeof r.head === 'string' && sha(r.head) && typeof r.merged === 'string' && sha(r.merged) &&
    Number.isSafeInteger(r.mergedAt) && r.mergedAt <= now && r.mergedAt > now - 7 * day
  ).map(({ number, head, merged }) => ({ number, head, merged }));
  // A paired Mac browser already receives Web Push, but it doesn't run the local handoff.
  const paired = state.devices?.some(d => d.mac);
  const unseen = entries => paired ? [] : Object.values(entries || {}).filter(r => r.status === 'pending' && !r.seen);
  const stamp = row => row.reminded || row.firstSeen;
  const channel = rows => ({ count: rows.length, at: Math.max(0, ...rows.map(stamp)) });
  const requests = unseen(state.requests);
  const incidents = unseen(state.incidents).filter(r => r.kind !== 'failure' || visibleReview(state, r, now));
  const reviews = incidents.filter(r => r.kind === 'workflow').sort((a, b) => stamp(b) - stamp(a));
  const [latest] = reviews;
  const pulls = reviewNumbers(requests.map(r => ({ number: r.number, at: stamp(r) }))).slice(0, 3);
  return { alert: {
    ...channel([...requests, ...incidents.filter(r => r.kind !== 'workflow')]),
    ...(latest && { workflow: { ...channel(reviews), stage: latest.stage, sequence: latest.sequence,
      blocked: latest.blocked } }),
    ...(pulls.length && { pulls }),
    ...(merges.length && { merges }),
    publication: channel(unseen(state.releases)),
  } };
}

// Reject invalid proofs before any GitHub request. The state transition
// repeats this check with its own clock and checks the live registration.
export function verifyWorkerProof(body, now) {
  const key = publicKey(body.key);
  const message = body.payload ? origin + '/api/worker\nreply\n' + body.at + '\n' + JSON.stringify(body.payload) :
    origin + '/api/worker\nclaim\n' + body.at;
  if (!Number.isSafeInteger(body.at) || Math.abs(now - body.at) > 30000 ||
      typeof body.signature !== 'string' ||
      !/^[a-zA-Z0-9_-]{86}$/.test(body.signature) ||
      !verify(null, Buffer.from(message), key, Buffer.from(body.signature, 'base64url'))) {
    throw new Refusal(403, 'Unregistered or stale worker request');
  }
}

// The registered key only authorizes taking one already-approved job.
// Never let the worker nominate an issue, branch, project, operation or author.
export function claimWorker(state, body, now) {
  verifyWorkerProof(body, now);
  const worker = state.workers?.[body.key];
  if (!worker || worker.expires <= now || body.at <= (worker.lastClaim || 0)) {
    throw new Refusal(403, 'Unregistered or stale worker request');
  }
  if (body.payload?.ping === true && Object.keys(body.payload).length === 1) {
    return { paired: true, ...localNotice(state, worker.author, now) };
  }
  if (body.payload) {
    const { row } = activeJob(state, body.key, body.payload.branch, now);
    if (row.status !== 'claimed') throw new Refusal(409, 'Job already handled');
    worker.lastClaim = body.at;
    if (body.payload.answer?.outcome === 'propose') {
      row.status = 'publishing';
      return { proposal: row };
    }
    return markManual(state, row.branch, now);
  }
  const result = claim(state, worker.author, now);
  if (result.job) {
    worker.lastClaim = body.at;
    const grant = Object.values(state.grants).find(g => g.branch === result.job.branch);
    grant.worker = body.key;
  }
  return { ...result, ...localNotice(state, worker.author, now) };
}

export function activeJob(state, key, branch, now) {
  const grant = Object.values(state.grants).find(g => g.branch === branch && g.worker === key);
  const row = Object.values(state.jobs || {}).find(j => j.branch === branch);
  const rule = state.watch?.[row?.issue];
  const pending = row && Object.values(state.incidents).some(r => r.status === 'pending' &&
    r.issue === row.issue && r.version === row.version && r.build === row.build && r.platform === row.platform);
  if (!row || !grant || !rule || !pending || grant.revoked || grant.expires <= now ||
      grant.target !== row.target || rule.target !== row.target || rule.expires <= now || rule.author !== row.author ||
      !state.workers?.[key] || state.workers[key].expires <= now || row.claimedAt + 30 * 60000 < now) {
    throw new Refusal(409, 'Repair no longer authorized');
  }
  return { grant, row };
}

export function markManual(s, branch, now) {
  const job = Object.values(s.jobs || {}).find(j => j.branch === branch);
  const grant = Object.values(s.grants).find(g => g.branch === branch);
  if (!job || !grant || grant.pull) return { manual: true };
  grant.revoked = true;
  return manualIssue(s, job, now);
}

export function overdue(job, now) {
  return job.status === 'queued' ? job.created + 86400000 <= now :
    ['claimed', 'publishing'].includes(job.status) && job.claimedAt + 30 * 60000 < now;
}

export function expireRepairs(s, now) {
  for (const job of Object.values(s.jobs || {})) {
    if (!overdue(job, now)) continue;
    if (job.status === 'queued') manualIssue(s, job, now);
    else markManual(s, job.branch, now);
  }
}

function manualIssue(s, job, now) {
  job.status = 'manual';
  const issue = Object.values(s.incidents).find(r => r.issue === job.issue && r.build === job.build && r.version === job.version &&
    r.status === 'pending' && r.platform === job.platform);
  if (issue && !issue.manual) {
    issue.manual = true;
    issue.firstSeen = now;
    for (const key of ['pushed', 'seen', 'fallback', 'reminded']) delete issue[key];
  }
  return { manual: true };
}
export function unpair(state, key) {
  if (!state.workers?.[key]) throw new Refusal(409, 'Worker no longer registered');
  delete state.workers[key];
  for (const grant of Object.values(state.grants)) {
    if (grant.worker === key) grant.revoked = true;
  }
  return { removed: true };
}
