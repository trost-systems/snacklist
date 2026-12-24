// The only merge transport for native stacks. A successful HTTP exchange
// can mean pending, queued, failed, or merged. No synchronous fallback.
import { randomUUID } from 'node:crypto';
import { change, github, Refusal, repoId } from './github.mjs';
import { observe, sha, validNumber } from './policy.mjs';
import { checked, cleared, inspectPrefix, requireStack, samePrefix } from './stack.mjs';
import { requireProtection } from './protection.mjs';
import { green } from './ci.mjs';

const day = 86400000;
const uuid = value => /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value || '');
export const stackPath = n => {
  requireStack(validNumber(n), 'Invalid merge target');
  return '/pulls/' + n + '/merge-async';
};
export function mergeOptions(head) {
  requireStack(sha(head), 'Missing stack head');
  return { sha: head, 'merge_method': 'rebase', 'merge_action': 'default', 'bypass_rules': false };
}
export function mergeResult(response, head, expected) {
  const d = response?.details;
  if (response?.status === 'merged' && sha(d?.sha)) return { phase: 'merged', tip: d.sha };
  if (response?.status === 'failed') return { phase: 'failed' };
  if (response?.status === 'enqueued') return { phase: 'enqueued' };
  requireStack(response?.status === 'pending' && uuid(d?.uuid) && (!expected || expected === d.uuid) &&
    d.expected_head_sha === head && d.bypass_rules === false && d.merge_method === 'rebase' &&
    ['default', 'direct_merge'].includes(d.merge_action), 'Unexpected asynchronous merge request');
  return { phase: 'pending', uuid: d.uuid };
}

export function queueResult(response, head, expected) {
  const d = response?.details;
  if (response?.status === 'merged' && sha(d?.sha)) return { phase: 'merged', tip: d.sha };
  if (response?.status === 'failed') return { phase: 'failed' };
  if (response?.status === 'enqueued') return { phase: 'enqueued' };
  requireStack(response?.status === 'pending' && uuid(d?.uuid) && (!expected || expected === d.uuid) &&
    d.expected_head_sha === head &&
    d.bypass_rules === false && ['rebase', 'squash', 'merge', 'default'].includes(d.merge_method) &&
    d.merge_action === 'merge_queue', 'Unexpected merge queue request');
  return { phase: 'pending', uuid: d.uuid };
}

export function pendingEnqueue(row, identity, head) {
  return row?.queued?.phase === 'pending' && uuid(row.queued.uuid) &&
    row.queued.identity === identity && row.queued.head === head;
}

export async function confirmedPrefix(read, expected) {
  const target = expected.at(-1);
  await requireProtection(read);
  const current = await inspectPrefix(read, await read('/pulls/' + target.number));
  requireStack(samePrefix(expected, current), 'Stack changed or held before merge');
  for (const item of current) {
    requireStack(await green(read, item.head, undefined, item), 'Missing trusted ci-ok for #' + item.number);
    requireStack(await checked(read, item), 'Missing release authorization for #' + item.number);
  }
  // The checks are attached to a commit, not a PR. Re-read all PRs after
  // checking them so a new label, base or lower head invalidates the plan.
  const final = await inspectPrefix(read, await read('/pulls/' + target.number));
  requireStack(samePrefix(current, final), 'Stack changed while checking the merge');
  return final;
}

export function reservation(layers) {
  const top = layers.at(-1);
  return {
    key: randomUUID(), stack: top.layer.id, number: top.layer.number, created: Date.now(),
    phase: 'submitting', trunk: top.layer.trunk, target: top.number, head: top.head,
    members: layers.map(({ number, head, identity, status, branch, commits, layer }) =>
      ({ number, head, identity, status, branch, commits, parent: layer.parent })),
  };
}

// A closed webhook may arrive before the async response. Use GitHub's
// original head and individual merged OIDs, never credit the top OID to
// every member. A queue receipt alone is not evidence that any PR landed.
export async function receipts(read, job) {
  const landed = [];
  let previous = job.trunk;
  for (const m of job.members) {
    const p = await read('/pulls/' + m.number);
    if (!p.merged) return null;
    requireStack(p.number === m.number && p.state === 'closed' && p.merged === true &&
      p.head?.repo?.id === repoId && p.head.ref === m.branch && p.head.sha === m.head &&
      p.base?.repo?.id === repoId && p.base.ref === m.parent && p.stack?.id === job.stack &&
      p.stack.base?.ref === 'main' && sha(p.merge_commit_sha), 'Unconfirmed stack merge receipt');
    const oid = p.merge_commit_sha;
    const [source, actual] = await Promise.all([read('/commits/' + m.head), read('/commits/' + oid)]);
    requireStack(source.sha === m.head && actual.sha === oid && sha(source.commit?.tree?.sha) &&
      source.commit.tree.sha === actual.commit?.tree?.sha, 'Merged tree differs from reviewed layer');
    if (m.commits === 1) {
      requireStack(actual.parents?.length === 1 && actual.parents[0].sha === previous, 'Unexpected stack parent');
    } else {
      const diff = await read('/compare/' + previous + '...' + oid + '?per_page=1');
      requireStack(diff.merge_base_commit?.sha === previous && diff.status === 'ahead' &&
        diff.total_commits === m.commits, 'Unexpected rebased layer');
    }
    landed.push(oid);
    previous = oid;
  }
  requireStack(!job.tip || previous === job.tip, 'Unexpected async merge commit');
  const current = await read('/git/ref/heads/main');
  if (current.object?.sha !== previous) {
    requireStack(sha(current.object?.sha), 'Missing main revision');
    const diff = await read('/compare/' + previous + '...' + current.object.sha + '?per_page=1');
    requireStack(diff.merge_base_commit?.sha === previous && diff.status === 'ahead', 'Merge not reachable on main');
  }
  return landed;
}

export function reserve(state, layers, job, now) {
  state.stackMerges ||= {};
  if (state.stackMerges[job.stack]) return false;
  for (const [index, layer] of layers.entries()) {
    const old = state.requests[layer.number];
    const member = job.members[index];
    requireStack(cleared(old) && old.identity === layer.identity && member.identity === old.identity &&
      old.status === member.status && layer.open && !layer.hold &&
      observe(state, layer, now).status === member.status, 'A stack decision expired or changed');
  }
  state.stackMerges[job.stack] = job;
  return true;
}

export function settle(state, job, landed, now) {
  const withdraw = [];
  if (state.stackMerges?.[job.stack]?.key !== job.key) return withdraw;
  if (!landed && job.phase !== 'failed') {
    state.stackMerges[job.stack] = job;
    return withdraw;
  }
  delete state.stackMerges[job.stack];
  for (const [i, m] of job.members.entries()) {
    const row = state.requests[m.number];
    if (row?.identity !== m.identity || row.head !== m.head || !cleared(m)) continue;
    if (landed) {
      if (row.status !== m.status && !(row.status === 'closed' && row.previous === m.status)) continue;
      Object.assign(row, { status: 'closed', previous: m.status, merged: landed[i], mergedAt: now });
    } else if (cleared(row)) {
      // The next webhook must not retry a refused group, even when this
      // branch has an unexpired session grant. Each decision is independent.
      row.mergeFailure = 'Stack merge failed or expired. Inspect GitHub before retrying.';
      Object.assign(row, { status: 'pending', checked: 0, firstSeen: now, attention: [row.mergeFailure] });
      for (const key of ['approvedAt', 'approvedBy', 'seen', 'pushed', 'fallback', 'reminded', 'lease']) delete row[key];
      withdraw.push(row);
    }
  }
  return withdraw;
}

async function commitResult(job, read, publish) {
  let landed;
  const expired = Date.now() - job.created >= day;
  if (['merged', 'enqueued', 'unknown'].includes(job.phase)) {
    try { landed = await receipts(read, job); }
    catch (error) {
      // Allow for delayed GitHub replication, but never let inconsistent
      // evidence block reconciliation forever or count as a landed change.
      if (!expired) throw error;
    }
  }
  if (!landed && expired) job.phase = 'failed';
  const withdraw = await change('Record native stack merge progress', s => settle(s, job, landed, Date.now()));
  // Only withdraw the exact revisions still covered by this reservation.
  // checked=0 makes the maintenance pass retry a failed check update.
  for (const row of withdraw) await publish(row, read, false);
}

export async function submitStack(read, rows, publish) {
  const layers = await confirmedPrefix(read, rows);
  const job = reservation(rows);
  const write = await github('publish');
  const acquired = await change('Reserve the reviewed native stack prefix', s =>
    reserve(s, layers, job, Date.now()));
  if (!acquired) return;
  try {
    const response = await write(stackPath(job.target), 'PUT', mergeOptions(job.head));
    Object.assign(job, mergeResult(response, job.head));
  } catch (e) {
    // A lost response might have landed. Never send a second PUT blindly.
    job.phase = [400, 403, 404, 422].includes(e.status) ? 'failed' : 'unknown';
  }
  await commitResult(job, read, publish);
}

// Called by the existing maintenance pass. One observation per operation
// per pass. Never swim backwards through old CI results or replay a PUT.
export async function reconcileStack(job, read, publish) {
  const current = { ...job };
  if (current.phase === 'pending') {
    try {
      requireStack(uuid(job.uuid), 'Invalid merge receipt');
      // GitHub requires Contents: write even for this one GET. Do not
      // broaden the token used for the other repository reads.
      const poll = await github('publish');
      const result = await poll(stackPath(job.target) + '/' + job.uuid);
      Object.assign(current, mergeResult(result, job.head, job.uuid));
    } catch (e) {
      if (!(e instanceof Refusal && [404, 409].includes(e.status)) && Date.now() - job.created < day) throw e;
      current.phase = 'unknown';
    }
  } else if (current.phase === 'submitting') {
    if (Date.now() - current.created < 120000) return;
    current.phase = 'unknown';
  }
  await commitResult(current, read, publish);
}
