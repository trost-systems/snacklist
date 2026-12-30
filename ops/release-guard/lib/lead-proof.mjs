// Diagnostic only. Neither a check name nor a bot's success comment
// identifies a trusted reviewer. Guard must reconstruct the binding from
// fresh GitHub reads and its own private state. No decision is written here.
import { Buffer } from 'node:buffer';
import { createHash, createPublicKey, verify } from 'node:crypto';
import { installation, repoId, signedBody } from './github.mjs';
import { green } from './ci.mjs';
import { reserved } from './lead-reservation.mjs';
import { latestLeadCheck, leadApp, leadCheck, leadInstallation, slug } from './lead-check.mjs';

export { checkIssuer, leadApp, leadCheck, leadInstallation } from './lead-check.mjs';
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

export function reviewMessage(binding, reviewedAt, proofs, npmDigest, pub) {
  return JSON.stringify(['snacklist/independent-codex/v3', binding, reviewedAt,
    'scope-confirmed', 'no-must-fix', 'no-legal-conditions', proofs, npmDigest ?? null, pub ?? null]);
}

// Each pair contains the old and new archive digests derived independently
// from both lockfiles. The reviewer signs both observed license tree hashes.
function pubEvidence(row, receipt) {
  const expected = row.upgrades?.pubArchives;
  const digest = value => typeof value === 'string' && /^(?!0{64}$)[a-f0-9]{64}$/.test(value);
  if (row.route !== 'dependabot' || row.proofs.includes('reproduced-npm-lock') ||
      !row.proofs.includes('unchanged-pub-licenses') || !row.proofs.includes('reproduced-pub-lock') ||
      row.proofs.includes('reproduced-widgetbook-lock') !== Boolean(row.paths?.includes('app/widgetbook/pubspec.lock')) ||
      !digest(receipt?.digest) || receipt.digest !== row.upgrades?.pubDigest ||
      !Array.isArray(expected) || !expected.length || expected.length > 16 ||
      !Array.isArray(receipt.licenses) || expected.length !== receipt.licenses.length) return false;
  return expected.every((pair, i) => {
    const entry = receipt.licenses[i];
    return Array.isArray(pair) && pair.length === 5 && Array.isArray(entry) && entry.length === 7 &&
      pair.every((item, index) => entry[index] === item) && digest(entry[5]) && entry[5] === entry[6];
  });
}

function executed(row, review) {
  if (row.route === 'posthog' || row.proofs.includes('regression-before-after')) return false;
  if (row.proofs.some(name => ['reproduced-pub-lock', 'reproduced-widgetbook-lock', 'unchanged-pub-licenses'].includes(name))) {
    return pubEvidence(row, review?.pub);
  }
  return row.route !== 'dependabot' || row.proofs.includes('reproduced-npm-lock');
}

function cleanReview(row, challenge, key, now) {
  try {
    const { signature, reviewedAt, npmDigest, pub } = challenge.review;
    if (!row.proofs.includes('independent-codex')) return false;
    if (pub !== undefined && !row.proofs.includes('reproduced-pub-lock')) return false;
    if (row.proofs.includes('reproduced-npm-lock')) {
      if (row.route !== 'dependabot' || typeof npmDigest !== 'string' ||
          !/^[a-f0-9]{64}$/.test(npmDigest) || npmDigest !== row.upgrades?.npmDigest) return false;
    } else if (npmDigest !== undefined || row.upgrades?.npmDigest !== undefined) return false;
    if (!valid(reviewedAt) || reviewedAt < challenge.issued || reviewedAt > now ||
        typeof key !== 'string' || !/^[a-zA-Z0-9_-]{59}$/.test(key) ||
        typeof signature !== 'string' || !/^[a-zA-Z0-9_-]{86}$/.test(signature)) return false;
    const publicKey = createPublicKey({ key: Buffer.from(key, 'base64url'), format: 'der', type: 'spki' });
    return publicKey.asymmetricKeyType === 'ed25519' &&
      publicKey.export({ format: 'der', type: 'spki' }).toString('base64url') === key &&
      verify(null, Buffer.from(reviewMessage(challenge.binding, reviewedAt, row.proofs, npmDigest, pub)),
        publicKey, Buffer.from(signature, 'base64url'));
  } catch { return false; }
}

function currentCheck(read, row, challenge) {
  const event = challenge.delivery;
  if (!event || !valid(event.id) || event.head !== row.head || event.external !== challenge.binding ||
      challenge.issuer?.installation !== leadInstallation || challenge.issuer?.app !== leadApp ||
      challenge.issuer?.check !== event.id || challenge.issuer?.binding !== challenge.binding) return false;
  return latestLeadCheck(read, { id: event.id, head: row.head, name: leadCheck,
    external: challenge.binding, conclusion: 'success' });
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
    // A reviewer signing a list of requirements cannot substitute for
    // running the checks. Regression evidence still needs a trusted source.
    if (!executed(row, c.review)) gaps.add('missing-execution-evidence');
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
