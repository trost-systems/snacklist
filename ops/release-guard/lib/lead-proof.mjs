// Diagnostic only. Neither a check name nor a bot's success comment
// identifies a trusted reviewer. Guard must reconstruct the binding from
// fresh GitHub reads and its own private state. No decision is written here.
import { Buffer } from 'node:buffer';
import { createHash, createPublicKey, verify } from 'node:crypto';
import { installation, repoId, signedBody } from './github.mjs';
import { green } from './ci.mjs';
import { reserved } from './lead-reservation.mjs';

export const leadApp = 6461087;
export const leadInstallation = 199284785;
export const leadCheck = 'Snacklist Engineering Lead';
const slug = 'snacklist-engineering-lead';
const oid = value => typeof value === 'string' && /^(?!0{40}$)[a-f0-9]{40}$/.test(value);
const hashed = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const valid = n => Number.isSafeInteger(n) && n > 0;

// The installation on a signed webhook identifies Guard as recipient.
// Validate the issuer separately using the protected controller's
// authenticated App + installation lookup and GitHub's check read-back.
export function leadDelivery(raw, signature, secret) {
  if (!Buffer.isBuffer(raw) || !secret || !signedBody(raw, signature, secret)) return;
  let event;
  try { event = JSON.parse(raw); } catch { return; }
  const run = event?.check_run;
  if (event?.action !== 'completed' || event.repository?.id !== repoId ||
      event.installation?.id !== installation || run?.app?.id !== leadApp ||
      run.app.slug !== slug || run.name !== leadCheck || !valid(run.id) || !oid(run.head_sha) ||
      run.status !== 'completed' || run.conclusion !== 'success') return;
  return { id: run.id, head: run.head_sha, external: run.external_id };
}

export function checkIssuer(app, installed, access) {
  const permissions = { metadata: 'read', contents: 'read', 'pull_requests': 'read', checks: 'write' };
  const exact = p => p && Object.keys(p).length === 4 &&
    Object.entries(permissions).every(([key, value]) => p[key] === value);
  return Boolean(app?.id === leadApp && app.slug === slug && app.owner?.id === 267752722 &&
    app.client_id === 'Iv23lirgFnUD0LRTCciK' && exact(app.permissions) &&
    installed?.id === leadInstallation && installed.app_id === leadApp && installed.account?.id === 267752722 &&
    installed.target_type === 'Organization' && installed.repository_selection === 'selected' &&
    installed.suspended_at === null && exact(installed.permissions) &&
    access?.total_count === 1 && access.repositories?.length === 1 && access.repositories[0].id === repoId);
}

// Prefix-bound, per-layer challenge. An upper layer can't satisfy the
// challenge of any other PR. Keep raw nonces out of public check output.
export function proofBinding(layers, number, policy, challenge) {
  const index = layers.findIndex(row => row.number === number);
  if (index < 0 || !oid(policy) || !challenge || typeof challenge.nonce !== 'string' ||
      !/^[a-zA-Z0-9_-]{43}$/.test(challenge.nonce) || !valid(challenge.issued) ||
      !valid(challenge.expires) || challenge.expires <= challenge.issued ||
      challenge.expires - challenge.issued > 30 * 60000) return;
  return hashed(['snacklist/engineering-lead/v1', repoId, leadApp, leadInstallation, policy,
    number, layers.slice(0, index + 1).map(l => [l.number, l.base, l.head, l.digest, l.route, l.proofs]),
    challenge.direction, challenge.assignment, challenge.nonce, challenge.issued, challenge.expires]);
}

export function reviewMessage(binding, reviewedAt, proofs) {
  return JSON.stringify(['snacklist/independent-codex/v1', binding, reviewedAt,
    'scope-confirmed', 'no-must-fix', 'no-legal-conditions', proofs]);
}

function cleanReview(row, challenge, key, now) {
  try {
    const { signature, reviewedAt } = challenge.review;
    if (!valid(reviewedAt) || reviewedAt < challenge.issued || reviewedAt > now ||
        typeof key !== 'string' || !/^[a-zA-Z0-9_-]{59}$/.test(key) ||
        typeof signature !== 'string' || !/^[a-zA-Z0-9_-]{86}$/.test(signature)) return false;
    const pub = createPublicKey({ key: Buffer.from(key, 'base64url'), format: 'der', type: 'spki' });
    return pub.asymmetricKeyType === 'ed25519' &&
      pub.export({ format: 'der', type: 'spki' }).toString('base64url') === key &&
      verify(null, Buffer.from(reviewMessage(challenge.binding, reviewedAt, row.proofs)),
        pub, Buffer.from(signature, 'base64url'));
  } catch { return false; }
}

async function currentCheck(read, row, challenge) {
  const event = challenge.delivery;
  if (!event || !valid(event.id) || event.head !== row.head || event.external !== challenge.binding ||
      challenge.issuer?.installation !== leadInstallation || challenge.issuer?.app !== leadApp ||
      challenge.issuer?.check !== event.id || challenge.issuer?.binding !== challenge.binding) return false;
  const path = '/commits/' + row.head + '/check-runs?check_name=' + encodeURIComponent(leadCheck) + '&filter=all&per_page=100';
  const [check, listing] = await Promise.all([read('/check-runs/' + event.id), read(path)]);
  const matches = c => c.id === event.id && c.head_sha === row.head && c.name === leadCheck &&
    c.app?.id === leadApp && c.app.slug === slug && c.status === 'completed' && c.conclusion === 'success' &&
    c.external_id === challenge.binding;
  if (!Array.isArray(listing?.check_runs) || listing.total_count !== listing.check_runs.length ||
      !matches(check)) return false;
  const runs = listing.check_runs.filter(c => c.app?.id === leadApp && c.name === leadCheck);
  // A cancelled, failed or newly requested later check wins over old success.
  return runs.every(c => valid(c.id) && c.id <= event.id) && runs.filter(matches).length === 1 &&
    runs.filter(c => c.external_id === challenge.binding).length === 1;
}

// All inputs except the authenticated direct reads come from Guard's own
// snapshot. Never accept these structures in a request body. Passing this
// diagnostic alone grants nothing, even when every proof is present.
export async function inspectProofs(report, state, read, now) {
  const lead = state.lead;
  const gaps = new Set();
  if (report?.mode !== 'report-only' || report.outcome !== 'needs-evidence' || !report.layers?.length) {
    return ['scope'];
  }
  if (!lead || !oid(lead.policy) || !lead.reviewer || !valid(now) || lead.paused || lead.adminWindow ||
      lead.isolated !== true || lead.legalCurrent !== true) return ['controller'];
  for (const row of report.layers) {
    const n = row.number;
    const c = lead.challenges?.[n];
    const expected = proofBinding(report.layers, n, lead.policy, c);
    const assigned = lead.revisions?.[n]?.assignment;
    if (!reserved(row, state, now)) gaps.add('reservation');
    if (!expected || c.binding !== expected || c.usedAt !== undefined || c.revoked || c.issued > now ||
        c.expires <= now || c.issued < row.created || c.issued < lead.revisions?.[n]?.at ||
        (row.route === 'dependabot' ? c.direction !== 'dependabot' || c.assignment !== undefined :
          !assigned || c.assignment !== assigned || c.direction !== lead.assignments?.[assigned]?.direction)) {
      gaps.add('stale-challenge');
      continue;
    }
    if (lead.holds?.[n] || lead.holds?.[row.head]) gaps.add('legal-hold');
    if (state.workers?.[lead.reviewer] || !cleanReview(row, c, lead.reviewer, now)) gaps.add('independent-review');
    try {
      if (!await green(read, row.head, undefined, row)) gaps.add('ci');
    } catch { gaps.add('ci'); }
    try {
      if (!await currentCheck(read, row, c)) gaps.add('lead-check');
    } catch { gaps.add('unreadable-check'); }
  }
  return [...gaps].sort();
}
