// The inbox row changes as the PR is edited. Keep the queue's original
// evidence separately, including when a later webhook restores the same text.
import { createHash } from 'node:crypto';
import { appId, checkName, owner, Refusal, repoId } from './github.mjs';
import { groupCI } from './queue-ci.mjs';

const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const sha = value => /^(?!0{40}$)[a-f0-9]{40}$/.test(value || '');
const allowed = r => r?.status === 'approved' ? r.approvedBy === owner && Number.isFinite(r.approvedAt) :
  r?.status === 'authorized' && (r.source === 'release-record' ||
    ['owner-session', 'incident'].includes(r.source) && Boolean(r.grantId));
const key = r => hash([r.number, r.head, r.identity, r.contentKey, r.labelsKey, r.status, r.source,
  r.approvedBy, r.approvedAt, r.grantId]);
const memberOf = (group, n) => group.members.find(m => m.number === n);

export function alertQueue(state, number, reason, now) {
  state.incidents ||= {};
  const name = 'queue-' + number + '-' + reason;
  const key = state.queueClaims?.[number]?.key ?? state.queueStops?.[number]?.key;
  if (state.incidents[name]?.status === 'pending' ||
      state.incidents[name]?.seen && state.incidents[name].key === key) return;
  state.incidents[name] = { kind: 'queue', number, reason, firstSeen: now,
    identity: hash([name, now]), key, status: 'pending' };
}

export function validClaim(state, row, now) {
  const claim = state.queueClaims?.[row?.number];
  if (!claim || claim.revokedAt || !row.open || row.hold || row.layer || !allowed(row) ||
      claim.key !== key(row) || !(claim.expires > now)) return false;
  const grant = claim.grantId && state.grants?.[claim.grantId];
  return !claim.grantId || Boolean(grant && !grant.revoked && grant.expires > now);
}

export function claimQueue(state, row, now) {
  const claims = state.queueClaims ||= {};
  const old = claims[row.number];
  if (old) {
    if (!validClaim(state, row, now)) throw new Refusal(409, 'Previous queue authorization changed');
    return old;
  }
  const grantId = row.status === 'authorized' ? row.grantId : undefined;
  const expires = row.status === 'approved' ? row.approvedAt + 72 * 3600000 :
    grantId ? state.grants?.[grantId]?.expires : now + 72 * 3600000;
  if (!allowed(row) || !row.open || row.hold || row.layer || !(expires > now) ||
      state.queueStops?.[row.number]?.head === row.head || !row.labelsKey) {
    throw new Refusal(409, 'Missing current queue authorization');
  }
  return claims[row.number] = { key: key(row), number: row.number, head: row.head,
    identity: row.identity, contentKey: row.contentKey, labelsKey: row.labelsKey,
    status: row.status, source: row.source, approvedBy: row.approvedBy, approvedAt: row.approvedAt,
    grantId, at: now, expires };
}

// Mark *every* affected synthetic commit before attempting any network I/O.
// A failed GitHub write leaves the withdrawal on the next maintenance pass.
export function revokeQueue(state, number, now) {
  const claim = state.queueClaims?.[number];
  if (!claim) return;
  claim.revokedAt ||= now;
  (state.queueStops ||= {})[number] = { at: claim.revokedAt, head: claim.head, key: claim.key };
  for (const group of Object.values(state.queueGroups || {})) {
    if (!group.retiredAt && memberOf(group, number)?.key === claim.key) group.revokedAt ||= now;
  }
  const row = state.requests[number];
  if (row) {
    delete row.queued;
    if (row.head === claim.head && ['authorized', 'approved'].includes(row.status)) {
      Object.assign(row, { status: 'pending', attention: ['Queue evidence changed'], firstSeen: now, checked: 0 });
      for (const k of ['approvedAt', 'approvedBy', 'seen', 'pushed', 'fallback', 'reminded', 'lease']) delete row[k];
    }
  }
}

export function guardQueue(state, row, now) {
  if (state.queueClaims?.[row.number] && !validClaim(state, row, now)) revokeQueue(state, row.number, now);
}

// A shorter queue can mean GitHub landed the first few PRs while the tip
// was testing. Each removed member needs its own verified squash receipt.
function landedMember(state, member) {
  const row = state.requests[member.number];
  const group = state.queueGroups?.[member.commit];
  return row?.status === 'closed' && !row.queueUnverified && !row.hold && row.number === member.number &&
    row.previous === member.status && row.source === member.source &&
    row.approvedBy === member.approvedBy && row.approvedAt === member.approvedAt &&
    row.head === member.head && row.merged === member.commit && row.contentKey === member.contentKey &&
    group?.admittedAt && group.retiredAt && !group.revokedAt && group.number === member.number &&
    group.sha === member.commit && group.base === member.parent && group.members?.length &&
    group.external === row.queueReceipt && hash(group.members) === row.queueReceipt &&
    hash(group.members.at(-1)) === hash(member);
}

function resumeSuffix(state, prior, members, now) {
  const removed = prior.members.length - members.length;
  if (removed <= 0 || hash(prior.members) !== prior.external ||
      hash(prior.members.slice(removed)) !== hash(members)) {
    throw new Refusal(409, 'This merge group was invalidated');
  }
  let waiting = false;
  for (const [i, member] of prior.members.slice(0, removed).entries()) {
    if (member.commit !== prior.members[i + 1].parent || !(member.expires > now)) {
      throw new Refusal(409, 'Invalid merge queue prefix');
    }
    if (landedMember(state, member)) continue;
    // The main ref can move before the closed webhook or its CI evidence.
    // Keep an unadmitted check pending for tick, never infer a landing.
    const row = state.requests[member.number];
    const claim = state.queueClaims?.[member.number];
    if (prior.admittedAt || claim?.key !== member.key || claim.revokedAt || row?.merged ||
        !(validClaim(state, row, now) || row?.queueUnverified && row.head === member.head &&
          row.receiptUntil > now)) throw new Refusal(409, 'Missing verified merge queue receipt');
    waiting = true;
  }
  if (waiting) {
    prior.prefixUntil ??= now + 10 * 60000;
    if (now >= prior.prefixUntil) throw new Refusal(409, 'Merge queue receipt timed out');
    return;
  }
  delete prior.prefixUntil;
  return prior;
}

export function rememberGroup(state, entries, rows, at) {
  const tip = entries.at(-1);
  const groups = state.queueGroups ||= {};
  const members = entries.map((entry, i) => {
    const claim = { ...claimQueue(state, rows[i], at) };
    delete claim.sendingUntil;
    return { ...claim, commit: entry.commit, parent: entry.parent };
  });
  const external = hash(members);
  const prior = groups[tip.commit];
  if (prior) {
    if (prior.revokedAt || prior.retiredAt || prior.sha !== tip.commit ||
        prior.number !== tip.number || prior.base !== tip.parent) {
      throw new Refusal(409, 'This merge group was invalidated');
    }
    return prior.external === external ? prior : resumeSuffix(state, prior, members, at);
  }
  return groups[tip.commit] = { number: tip.number, sha: tip.commit, base: tip.parent, members, external, at };
}

export function currentGroup(state, evidence, now) {
  const group = state.queueGroups?.[evidence.sha];
  return group && !group.revokedAt && !group.retiredAt && group.external === evidence.external &&
    group.members.every(m => {
      const row = state.requests[m.number];
      const claim = state.queueClaims?.[m.number];
      if (row?.merged) return landedMember(state, m);
      return claim?.key === m.key && !claim.revokedAt &&
        (validClaim(state, row, now) || row?.queueUnverified && row.head === m.head);
    });
}

export function queueIncidentResolved(state, number, reason) {
  const incident = state.incidents?.['queue-' + number + '-' + reason];
  if (incident) incident.status = 'resolved';
}

// Retain immutable proof until GitHub reports the actual merge. A failed
// check, a changed PR or a newer approval cannot explain an older commit.
export function queuedMerge(state, fresh, pull, now) {
  const claim = state.queueClaims?.[fresh.number];
  const group = state.queueGroups?.[pull.merge_commit_sha];
  const member = group && memberOf(group, fresh.number);
  const landed = Date.parse(pull.merged_at);
  if (!claim || !group || !member || group.number !== fresh.number || group.sha !== pull.merge_commit_sha ||
      group.revokedAt || !group.admittedAt || claim.revokedAt || member.key !== claim.key ||
      member.head !== fresh.head || member.commit !== group.sha || pull.number !== fresh.number ||
      pull.head?.sha !== fresh.head || pull.draft || pull.stack || pull.state !== 'closed' ||
      pull.base?.repo?.id !== repoId || pull.base.ref !== 'main' || !pull.merged || fresh.hold ||
      fresh.labelsKey !== claim.labelsKey || fresh.contentKey !== claim.contentKey ||
      !Number.isFinite(landed) || landed + 999 < group.at || landed > now + 60000 ||
      landed >= claim.expires || !allowed(claim) || !sha(member.parent) ||
      claim.grantId && (!state.grants?.[claim.grantId] || state.grants[claim.grantId].revoked) ||
      group.members.some(m => m.expires <= landed)) return;
  return { claim, group, landed };
}

export async function inspectLanding(read, evidence) {
  const { group } = evidence;
  const [commit, comparison, checks, ci] = await Promise.all([
    read('/git/commits/' + group.sha),
    read('/compare/' + group.sha + '...main?per_page=1'),
    read('/commits/' + group.sha + '/check-runs?check_name=' + encodeURIComponent(checkName) +
      '&filter=latest&per_page=100'),
    groupCI(read, group),
  ]);
  if (commit.sha !== group.sha || !sha(commit.tree?.sha) || commit.parents?.length !== 1 ||
      commit.parents[0].sha !== group.base || !['ahead', 'identical'].includes(comparison.status) ||
      comparison.merge_base_commit?.sha !== group.sha || checks.total_count !== checks.check_runs?.length) return false;
  const success = (name, id, expected) => {
    const rows = checks.check_runs.filter(c => c.name === name && c.app?.id === id);
    return rows.length === 1 && rows[0].head_sha === group.sha && rows[0].status === 'completed' &&
      rows[0].conclusion === 'success' && (!expected || rows[0].external_id === expected);
  };
  return success(checkName, appId, group.external) && ci === 'success';
}

export function finishLanding(state, fresh, pull, inspected, now) {
  const n = fresh.number;
  const row = state.requests[n];
  if (row?.merged || !row || row.status !== 'closed' || row.head !== fresh.head) return;
  const evidence = queuedMerge(state, fresh, pull, now);
  const claim = state.queueClaims?.[n];
  if (!evidence || inspected !== evidence.group.external) {
    row.queueUnverified = true;
    // The closed event can precede the commit, the checks or the main ref.
    // Retry for a bounded time. Never infer a receipt from the mutable row.
    row.receiptUntil ??= now + 10 * 60000;
    if ((pull.merged || pull.merged_at) && (claim?.revokedAt || row.receiptUntil <= now || inspected === false ||
        sha(pull.merge_commit_sha) && !evidence)) {
      alertQueue(state, n, 'receipt', now);
    }
    if (row.receiptUntil <= now && !claim?.revokedAt) {
      delete state.queueClaims?.[n];
      const group = state.queueGroups?.[pull.merge_commit_sha];
      if (group) group.retiredAt ||= now;
    }
    return;
  }
  const { landed, group } = evidence;
  Object.assign(row, { previous: claim.status, approvedBy: claim.approvedBy, approvedAt: claim.approvedAt,
    source: claim.source, queueReceipt: group.external,
    merged: group.sha, mergedAt: landed });
  group.retiredAt = now;
  delete row.queueUnverified;
  delete state.queueClaims[n];
  delete row.receiptUntil;
  queueIncidentResolved(state, n, 'receipt');
}
