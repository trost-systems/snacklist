import { createHash } from 'node:crypto';
import { unsafePath } from './repair.mjs';
import { bot, owner, repoId, Refusal } from './github.mjs';
import { guardQueue, revokeQueue } from './queue-evidence.mjs';

export const sha = value => /^[a-f0-9]{40}$/.test(value || '');
export const validNumber = value => Number.isSafeInteger(value) && value > 0;
export const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
export const labelsKey = pull => digest((pull.labels || []).map(l => [l.id, l.name]).sort());

export function samePull(pull, item) {
  return pull?.number === item.number && pull.state === 'open' && !pull.stack && !pull.draft &&
    pull.base?.repo?.id === repoId && pull.base.ref === 'main' && pull.base.sha === item.base &&
    pull.head?.sha === item.head && pull.head.ref === item.branch && pull.user?.id === item.author &&
    digest(pull.title) === item.titleDigest && digest(pull.body || '') === item.description &&
    labelsKey(pull) === item.labelsKey;
}
const ordinary = /^(?:app\/(?:lib\/(?:list|trip|tips|design|more|review|settings|guides|log)\/[\w/-]+\.dart|lib\/l10n\/app_localizations(?:_(?:de|en))?\.dart|test\/[\w./-]+\.dart|l10n\/app_(?:de|en)\.arb)|docs\/[\w/-]+\.md|site\/content\/(?:guides|landing)\/[\w./-]+\.(?:md|yml)|e2e\/tests\/[\w/-]+\.spec\.ts|\.cursor\/skills\/verify-(?:snacklist|family-groceries)\/features\/[\w-]+\.md)$/;
export function isOrdinary(path) {
  return ordinary.test(path) && !unsafePath.test(path) && !path.includes('..');
}

// Like git patch-id: the contribution is the added and removed lines, not the
// incidental @@ line numbers that shift when main changes the same file.
export function normalizePatch(patch) {
  if (typeof patch !== 'string' || !patch) return null;
  return patch.split('\n').map(line => (/^@@/.test(line) ? '@@' : line)).join('\n');
}

// The owner's reviewed contribution, without head/base SHAs. An update that
// only brings the PR onto a newer main keeps this key when the patches match.
export function contentDigest(pull, files, layer) {
  const patches = files.map(f => {
    const patch = normalizePatch(f.patch);
    return {
      filename: f.filename, previous: f.previous_filename || null, status: f.status || null,
      // Prefer the normalized patch. The resulting blob SHA changes whenever
      // main rewrites the same file even if this PR's own lines are unchanged.
      ...(patch !== null ? { patch } : { sha: f.sha || null }),
      additions: f.additions ?? null, deletions: f.deletions ?? null,
    };
  }).sort((a, b) => (a.filename + '\0' + (a.previous || '')).localeCompare(b.filename + '\0' + (b.previous || '')));
  return digest({
    number: pull.number, branch: pull.head.ref, source: pull.head.repo?.id || 0, author: pull.user.id,
    title: pull.title, description: digest(pull.body || ''), patches,
    ...(layer && { layer: {
      id: layer.id, number: layer.number, position: layer.position, size: layer.size,
      parent: layer.parent, below: layer.below, lineage: layer.contentLineage,
    } }),
  });
}

// A layer context comes only from the independently read, ordered stack.
// Leave ordinary identities byte-for-byte unchanged across the upgrade.
export function snapshot(pull, files, layer) {
  if (pull.base.repo.id !== repoId || !validNumber(pull.number) ||
      (layer ? pull.head.repo?.id !== repoId || layer.parent !== pull.base.ref ||
        layer.number !== pull.stack?.number || layer.id !== pull.stack.id ||
        layer.position !== pull.stack.position || layer.size !== pull.stack.size || layer.trunk !== pull.stack.base?.sha ||
        pull.stack.base.ref !== 'main' : pull.stack !== undefined && pull.stack !== null || pull.base.ref !== 'main') ||
      !sha(pull.head.sha) || !sha(pull.base.sha) || files.length !== pull.changed_files || !files.length ||
      files.length > 3000) throw new Refusal(409, 'Incomplete pull request');
  const paths = [...new Set(files.flatMap(f => [f.filename, f.previous_filename].filter(Boolean)))].sort();
  const copy = paths.some(path => /^app\/l10n\/app_(de|en)\.arb$/.test(path));
  const sensitiveCopy = files.some(f => /^app\/l10n\//.test(f.filename) && (!f.patch ||
    f.patch.split('\n').some(line => /^[+-]/.test(line) &&
      /(?:consent|privacy|membership|price|purchase|subscription|accessToken|paywall|billing|legal|security|invitation|invite|permission|share|termsOf|premium|household|entitlement|revok|account|updateRequired)/i.test(line))));
  const disallowed = path => !isOrdinary(path) ||
    (path.startsWith('app/lib/l10n/') && !copy) || (path.startsWith('app/l10n/') && sensitiveCopy);
  const raw = {
    number: pull.number, head: pull.head.sha, base: pull.base.sha, branch: pull.head.ref,
    source: pull.head.repo?.id || 0, author: pull.user.id, commits: pull.commits,
    title: pull.title, description: digest(pull.body || ''), paths, ...(layer && { layer }),
  };
  const contentKey = contentDigest(pull, files, layer);
  return {
    ...raw, identity: digest(raw), contentKey, titleDigest: digest(raw.title), title: raw.title.slice(0, 180),
    paths: paths.slice(0, 30),
    labelsKey: labelsKey(pull),
    // Group reminders when only the base tip moves under the same head.
    // Approvals use contentKey instead; a new head is a new reminder.
    noticeKey: digest({ ...raw, base: undefined, additions: pull.additions,
      deletions: pull.deletions, risky: paths.filter(disallowed) }),
    risky: paths.filter(disallowed).slice(0, 8),
    files: paths.length, additions: pull.additions, deletions: pull.deletions,
    created: Date.parse(pull.created_at), open: pull.state === 'open' && !pull.draft,
    draft: pull.state === 'open' && pull.draft === true,
    hold: pull.labels?.some(l => l.name === 'do-not-merge') || false,
  };
}

export function trustedSource(s, grant, now) {
  if (s.source !== repoId || ![owner, bot].includes(s.author)) return 'external';
  if (!grant || grant.branch !== s.branch || grant.author !== s.author ||
      !['owner-session', 'incident', 'release-record'].includes(grant.origin) ||
      !Number.isFinite(s.created) || grant.issued > s.created || grant.expires <= now || grant.revoked ||
      grant.pull && grant.pull !== s.number) return 'unverified';
  return grant.origin;
}
export function assess(s, grant, previous, now) {
  const source = trustedSource(s, grant, now);
  const attention = [];
  if (!s.open) return { status: 'closed', source };
  if (s.hold) return { status: 'held', source };
  if (source === 'external') attention.push('External contribution');
  if (source === 'unverified') attention.push('No independent session authorization');
  if (s.risky.length) attention.push('Sensitive or unclassified files');
  if (s.commits !== 1 || s.files > 50 || s.additions + s.deletions > 2000) attention.push('Large or multi-commit change');
  if (previous?.identity === s.identity && previous.mergeFailure) attention.push(previous.mergeFailure);
  if (source === 'incident' && (s.files > 10 || s.additions + s.deletions > 250 ||
      grant.target && !s.paths.includes('app/lib/' + grant.target) ||
      !s.paths.some(p => p.startsWith('app/test/') && p.endsWith('_test.dart')) ||
      !s.paths.every(p => p.startsWith('app/lib/' + grant.feature + '/') ||
        p.startsWith('app/test/' + grant.feature + '/')))) attention.push('Outside the incident scope');
  // Keep an owner approval across update-to-main when the reviewed contribution
  // is unchanged, including native stack layers whose own patches still match.
  // Rows stored before contentKey existed keep their decision when the identity
  // is unchanged and pick up the new key on write. Session authorization stays
  // identity-bound. A new title, description or file patch needs a fresh decision.
  const sameIdentity = previous?.identity === s.identity;
  const sameContent = previous?.contentKey === s.contentKey ||
    (sameIdentity && !previous?.contentKey);
  if (sameContent) {
    if (previous.status === 'rejected') return { status: 'rejected', source, attention };
    if (previous.status === 'approved' && previous.approvedBy === owner &&
        previous.approvedAt + 72 * 3600000 > now) {
      return { status: 'approved', source, attention };
    }
  }
  return { status: attention.length ? 'pending' : 'authorized', source, attention };
}

// Only an opened or synchronized revision can identify the session actor.
// A label change, a title edit or marking a draft ready supplies no such proof.
export function revisionSender(s, delivery) {
  const p = delivery?.pull_request;
  if (!p || !['opened', 'synchronize'].includes(delivery.action) ||
      p.number !== s.number || p.user?.id !== s.author || p.head?.repo?.id !== s.source ||
      p.head?.ref !== s.branch || p.head.sha !== s.head || p.base?.sha !== s.base ||
      p.base.ref !== (s.layer?.parent ?? 'main') || p.base.repo?.id !== repoId ||
      (s.layer ? p.stack?.number !== s.layer.number || p.stack.id !== s.layer.id ||
        p.stack.position !== s.layer.position || p.stack.size !== s.layer.size ||
        p.stack.base?.ref !== 'main' || p.stack.base.sha !== s.layer.trunk : p.stack !== undefined && p.stack !== null) ||
      typeof p.title !== 'string' || digest(p.title) !== s.titleDigest ||
      digest(p.body || '') !== s.description) return undefined;
  return delivery.sender?.id;
}

const grantFor = (state, s) => Object.values(state.grants).find(g => g.branch === s.branch && !g.revoked);
export function rememberRevision(state, s, now, sender) {
  const grant = grantFor(state, s);
  if ((s.open || s.draft) && s.author === sender && trustedSource(s, grant, now) === 'owner-session') {
    grant.revision = s.identity;
    grant.pull = s.number;
  }
  return grant;
}

export function observe(state, s, now, sender) {
  const previous = state.requests[s.number];
  const grant = rememberRevision(state, s, now, sender);
  const policy = assess(s, grant?.origin === 'owner-session' && grant.revision === s.identity ? grant : undefined, previous, now);
  if (!s.layer && grant?.origin === 'incident' && grant.worker && s.author === 371076044 && s.source === repoId &&
      grant.publishedHead === s.head && grant.publishedBase === s.base &&
      grant.publishedTitle === s.title && grant.publishedDescription === s.description && s.open && !s.hold && !grant.revoked) {
    const scope = assess({ ...s, author: grant.author }, grant, previous, now);
    if (scope.source === 'incident') Object.assign(policy, scope);
  }
  const record = state.releases?.[state.active];
  if (!s.layer && record?.phase === 'record' && record.recordHead === s.head && record.recordBase === s.base &&
      s.branch === 'release-record/' + record.build && s.author === 371076044 && s.source === repoId &&
      s.open && !s.hold) {
    Object.assign(policy, { status: 'authorized', source: 'release-record', attention: [] });
  }
  const same = previous?.identity === s.identity && previous.status !== 'closed';
  const sameContent = Boolean(previous && previous.status !== 'closed' && previous.contentKey === s.contentKey);
  const legacyUpgrade = Boolean(previous && previous.status !== 'closed' && same && !previous.contentKey);
  if (grant && policy.source === grant.origin && s.open) grant.pull = s.number;
  if (policy.status === 'authorized' && grant && policy.source === grant.origin) policy.grantId = grant.id;
  const stop = state.queueStops?.[s.number];
  if (stop?.head === s.head && ['authorized', 'approved'].includes(policy.status)) {
    Object.assign(policy, { status: 'pending', attention: ['Queue evidence changed'] });
  }
  const pending = policy.status === 'pending';
  const keepNotice = pending && previous?.status === 'pending' &&
    (same || s.noticeKey && previous.noticeKey === s.noticeKey);
  const keepApproval = !pending && (sameContent || legacyUpgrade) && previous.status === 'approved' &&
    policy.status === 'approved' && previous.approvedBy === owner;
  const item = {
    ...(same && !pending ? previous : keepApproval ? {
      approvedBy: previous.approvedBy, approvedAt: previous.approvedAt,
      seen: previous.seen, pushed: previous.pushed, fallback: previous.fallback,
      reminded: previous.reminded, lease: previous.lease, mergeFailure: previous.mergeFailure,
    } : {}), ...s, ...policy, checked: now,
    firstSeen: keepNotice || same && !pending || keepApproval ? previous.firstSeen : now,
  };
  if (keepNotice) {
    if ((same || keepApproval) && previous.mergeFailure) item.mergeFailure = previous.mergeFailure;
    for (const key of ['seen', 'pushed', 'fallback', 'reminded']) {
      if (previous[key]) item[key] = previous[key];
    }
    if ((same || keepApproval) && previous.lease) item.lease = previous.lease;
  }
  if (policy.status === 'closed') {
    // The closed webhook can arrive before GitHub returns the merge receipt.
    // Preserve the approved identity when the contribution itself is unchanged.
    const unchanged = previous?.head === s.head && !s.draft && !s.hold &&
      (previous.contentKey ? previous.contentKey === s.contentKey : previous.identity === s.identity);
    state.requests[s.number] = { number: s.number, head: s.head, status: 'closed',
      identity: unchanged ? previous.identity : s.identity, contentKey: s.contentKey,
      noticeKey: s.noticeKey, previous: unchanged ? previous.previous || previous.status : 'closed',
      ...(previous?.queueUnverified && { queueUnverified: true, receiptUntil: previous.receiptUntil }),
      ...(unchanged && { approvedBy: previous.approvedBy, approvedAt: previous.approvedAt,
        receiptUntil: previous.receiptUntil }),
      // Repeated close deliveries must not transplant a receipt to another revision.
      ...(unchanged && previous.merged &&
        { merged: previous.merged, mergedAt: previous.mergedAt }) };
    if (s.draft) revokeQueue(state, s.number, now);
  } else {
    state.requests[s.number] = item;
    guardQueue(state, item, now);
  }
  return item;
}

export function liveSessions(state, now) {
  return Object.values(state.grants).filter(g => g.origin === 'owner-session' && !g.revoked && g.expires > now &&
    (!g.pull || !state.requests[g.pull]?.merged));
}

export function revokeSession(state, id, now) {
  const grant = liveSessions(state, now).find(g => g.id === id);
  if (!grant) throw new Refusal(409, 'Session closed or already merged');
  grant.revoked = true;
  revokeQueue(state, grant.pull, now);
  const item = state.requests[grant.pull];
  if (item && ['approved', 'authorized'].includes(item.status)) {
    // The operator who stopped the session has already seen this revision.
    // Future revisions still need their own alert and explicit decision.
    Object.assign(item, { status: 'pending', source: 'unverified', firstSeen: now, seen: now,
      attention: ['Session revoked'] });
    delete item.approvedAt;
    delete item.approvedBy;
  }
  return { revoked: true, pull: grant.pull };
}

export function decide(state, fresh, decision, identity, now) {
  const row = state.requests[fresh.number];
  if (!row || row.status !== 'pending' || !fresh.open || fresh.hold ||
      row.identity !== identity || identity !== fresh.identity || row.labelsKey !== fresh.labelsKey) {
    throw new Refusal(409, 'The change or decision has moved. Refresh and review the current revision.');
  }
  if (decision === 'acknowledge') row.seen = now;
  else if (decision === 'approve') {
    if (state.queueClaims?.[fresh.number]?.revokedAt) throw new Refusal(409, 'Wait for queue withdrawal');
    delete state.queueStops?.[fresh.number];
    delete row.mergeFailure;
    row.status = 'approved';
    row.approvedBy = owner;
    row.approvedAt = now;
  } else if (decision === 'reject') row.status = 'rejected';
  else throw new Refusal(400, 'Unknown decision');
  return row;
}

export function matchingCi(run, head) {
  return run.repository?.id === repoId && run.workflow_id === 393139098 && run.path === '.github/workflows/ci.yml' &&
    run.head_sha === head && run.event === 'pull_request' && run.status === 'completed';
}
export function validCi(run, head) {
  return matchingCi(run, head) && run.conclusion === 'success';
}

export function freshGrant({ id, branch, author, origin, now, feature }) {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,40}\/[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/.test(branch) ||
      ![owner, bot].includes(author) || !['owner-session', 'incident'].includes(origin) ||
      origin === 'incident' && !/^(?:list|trip|tips|guides|log|review|design)$/.test(feature || '')) {
    throw new Refusal(400, 'Invalid session or feature scope');
  }
  return { id, branch, author, origin, feature, issued: now, expires: now + 48 * 3600000 };
}
