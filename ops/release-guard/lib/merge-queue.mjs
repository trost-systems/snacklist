// GitHub merge queue support. Authorization on a merge_group commit covers
// every PR in that synthetic group, and only while each still has a valid
// owner decision for its current contribution.
import { appId, change, checkName, origin, Refusal, repoId } from './github.mjs';
import { digest, observe, sha, validNumber } from './policy.mjs';
import { cleared, readDiff, requireStack } from './stack.mjs';
import { green } from './ci.mjs';
import { reviewHash } from '../public/review-link.js';

const tipPattern = /^refs\/heads\/gh-readonly-queue\/main\/pr-([1-9]\d*)-([a-f0-9]{40})$/;

export function mergeQueueRule(rules) {
  return Array.isArray(rules) && rules.some(r => r.type === 'merge_queue');
}

export async function mergeQueueEnabled(read) {
  return mergeQueueRule(await read('/rules/branches/main?per_page=100'));
}

export function tipFromMergeGroup(group) {
  if (!group || group.base_ref !== 'refs/heads/main' || !sha(group.base_sha) || !sha(group.head_sha)) {
    return null;
  }
  const match = tipPattern.exec(group.head_ref || '');
  if (!match) return null;
  const number = Number(match[1]);
  // GitHub names the temporary ref gh-readonly-queue/<base>/pr-<n>-<sha>
  // with the queue entry's base commit, not the pull request head.
  const queueBase = match[2];
  return validNumber(number) && sha(queueBase) ?
    { number, queueBase, groupSha: group.head_sha, base: group.base_sha } : null;
}

const queueQuery = `query Queue($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) {
    mergeQueue(branch: "main") {
      entries(first: 100) {
        nodes {
          position
          pullRequest { number headRefOid }
          headCommit { oid parents(first: 2) { totalCount nodes { oid } } }
        }
      }
    }
  }
}`;

export async function queueMembers(graphql, tipNumber) {
  requireStack(validNumber(tipNumber), 'Missing merge queue tip');
  const result = await graphql(queueQuery, { owner: 'trost-systems', name: 'snacklist' });
  const nodes = result?.data?.repository?.mergeQueue?.entries?.nodes;
  if (!Array.isArray(nodes) || result?.errors) throw new Refusal(409, 'Merge queue membership unavailable');
  // Never filter away an unreadable lower entry. It could be part of the
  // candidate whose check we are about to sign.
  requireStack(nodes.every(n => Number.isSafeInteger(n?.position) && n.position >= 0 &&
    validNumber(n.pullRequest?.number) && sha(n.pullRequest.headRefOid)) &&
    new Set(nodes.map(n => n.pullRequest.number)).size === nodes.length &&
    new Set(nodes.map(n => n.position)).size === nodes.length, 'Ambiguous merge queue membership');
  const sorted = nodes.toSorted((a, b) => a.position - b.position);
  const index = sorted.findIndex(n => n.pullRequest.number === tipNumber);
  requireStack(index >= 0, 'Tip PR is not in the merge queue');
  const members = sorted.slice(0, index + 1);
  requireStack(members[0].position <= 1 && members.every((n, i) => n.position === members[0].position + i),
    'Incomplete merge queue prefix');
  // Only entries in this group need a built squash commit. Entries
  // further down the queue can still be waiting for GitHub to create one.
  return members.map((n, i) => {
    const parents = n.headCommit?.parents;
    const parent = parents?.nodes?.[0]?.oid;
    requireStack(sha(n.headCommit?.oid) && parents?.totalCount === 1 && parents.nodes?.length === 1 &&
      sha(parent) && (!i || parent === members[i - 1].headCommit.oid), 'Incomplete merge queue ancestry');
    return { number: n.pullRequest.number, head: n.pullRequest.headRefOid, position: n.position,
      commit: n.headCommit.oid, parent };
  });
}

export function groupCheckBody(groupSha, members, ok, reason) {
  const identity = digest({ group: groupSha, members: members.map(m => ({
    number: m.number, contentKey: m.contentKey, identity: m.identity,
  })) });
  const tip = members.at(-1);
  return {
    name: checkName, external_id: identity,
    details_url: origin + '/' + (tip ? reviewHash(tip) : ''),
    status: 'completed', conclusion: ok ? 'success' : 'failure',
    output: {
      title: ok ? 'Approved members cover this merge group' :
        (reason || 'Merge group needs a fresh owner decision'),
      summary: ok ?
        'Every pull request in this merge group still has a valid owner approval for its reviewed contribution.' :
        'The merge queue will not land this group until each member is reviewed again.',
    },
  };
}

async function inspectMember(read, number) {
  const pull = await read('/pulls/' + number);
  requireStack(pull.number === number && pull.base?.repo?.id === repoId, 'Unexpected queue member');
  requireStack(!pull.stack && pull.base.ref === 'main', 'Queue member must target main outside a native stack');
  return readDiff(read, pull);
}

export async function authorizeMergeGroup(read, graphql, write, group, commit = change) {
  const tip = tipFromMergeGroup(group);
  if (!tip) throw new Refusal(409, 'Unrecognized merge group');
  requireStack(tip.queueBase === tip.base, 'Merge group base moved');
  const queued = await queueMembers(graphql, tip.number);
  requireStack(queued.at(-1).commit === tip.groupSha && queued.at(-1).parent === tip.queueBase,
    'Merge group commit changed');
  const snapshots = [];
  for (const entry of queued) {
    const fresh = await inspectMember(read, entry.number);
    requireStack(fresh.head === entry.head && fresh.open && !fresh.hold, 'Queue member changed');
    snapshots.push(fresh);
  }
  for (const fresh of snapshots) {
    requireStack(await green(read, fresh.head), 'Missing trusted ci-ok for #' + fresh.number);
  }
  const [existing, main, latest] = await Promise.all([
    read('/commits/' + tip.groupSha + '/check-runs?check_name=' +
      encodeURIComponent(checkName) + '&filter=latest&per_page=100'),
    read('/git/ref/heads/main'), queueMembers(graphql, tip.number),
  ]);
  requireStack(main.object?.sha === queued[0].parent, 'Merge queue no longer starts on main');
  requireStack(digest(queued) === digest(latest), 'Merge queue changed');
  // Confirm all decisions against one state revision. A lower approval may
  // have been revoked while inspecting a later entry.
  const members = await commit('Confirm merge group through #' + tip.number, state => {
    const now = Date.now();
    return snapshots.map(fresh => {
      const row = observe(state, fresh, now);
      requireStack(cleared(row) && row.contentKey === fresh.contentKey && row.head === fresh.head,
        'Missing release authorization for #' + fresh.number);
      return row;
    });
  });
  const body = groupCheckBody(tip.groupSha, members, true);
  const current = existing.check_runs?.find(c => c.app?.id === appId && c.name === checkName);
  if (current?.external_id === body.external_id && current.conclusion === 'success') return members;
  if (current && (current.status === 'in_progress' || current.conclusion)) {
    await write('/check-runs/' + current.id, 'PATCH', body);
  } else {
    await write('/check-runs', 'POST', { head_sha: tip.groupSha, ...body });
  }
  return members;
}

export async function rejectMergeGroup(read, write, group, reason) {
  const tip = tipFromMergeGroup(group);
  if (!tip) return;
  const body = groupCheckBody(tip.groupSha, [{ number: tip.number,
    identity: digest({ number: tip.number, queueBase: tip.queueBase }), contentKey: 'rejected' }], false, reason);
  const existing = await read('/commits/' + tip.groupSha + '/check-runs?check_name=' +
    encodeURIComponent(checkName) + '&filter=latest&per_page=100');
  const current = existing.check_runs?.find(c => c.app?.id === appId && c.name === checkName);
  if (current) await write('/check-runs/' + current.id, 'PATCH', body);
  else await write('/check-runs', 'POST', { head_sha: tip.groupSha, ...body });
}

export function enqueueMessages(result) {
  return Array.isArray(result?.errors) ? result.errors.map(e => e?.message).filter(Boolean) : [];
}

export function alreadyQueued(result) {
  return enqueueMessages(result).some(message =>
    /already in the (?:merge )?queue|already queued/i.test(message));
}

export function enqueueOutcome(result) {
  const entry = result?.data?.enqueuePullRequest?.mergeQueueEntry;
  if (typeof entry?.id === 'string' && entry.id && !result?.errors?.length) {
    return { phase: 'enqueued', entry };
  }
  if (alreadyQueued(result)) return { phase: 'enqueued' };
  const message = enqueueMessages(result).join('; ') || 'Merge queue enqueue failed';
  return { phase: 'failed', message };
}
