// The decision is revoked in private state first. Delivery to GitHub is
// idempotent and can be retried after a network error, including from tick.
import { appId, change, checkName, github, readState, Refusal } from './github.mjs';
import { alertQueue, queueIncidentResolved, revokeQueue, validClaim } from './queue-evidence.mjs';

const membership = `query Membership($owner: String!, $name: String!, $number: Int!) {
  repository(owner: $owner, name: $name) {
    pullRequest(number: $number) { id number headRefOid mergeQueueEntry { id } }
  }
}`;

export async function leaveQueue(claim, query, remove) {
  const entry = async () => {
    const result = await query(membership, { owner: 'trost-systems', name: 'snacklist', number: claim.number });
    const pull = result?.data?.repository?.pullRequest;
    if (result?.errors || pull?.number !== claim.number || !pull.id || !pull.headRefOid ||
        !(pull.mergeQueueEntry === null || pull.mergeQueueEntry?.id)) {
      throw new Refusal(409, 'Cannot confirm merge queue membership');
    }
    // A replacement revision must get an independent decision. GitHub's
    // dequeue mutation takes a PR id and has no expected-head input.
    if (pull.headRefOid === claim.head && pull.mergeQueueEntry) return pull;
  };
  const pull = await entry();
  if (!pull) return;
  await remove(pull.id);
  if (await entry()) throw new Refusal(409, 'Cannot confirm merge queue withdrawal');
}

async function withdrawChecks(read, write, sha, identity) {
  const page = await read('/commits/' + sha + '/check-runs?check_name=' +
    encodeURIComponent(checkName) + '&filter=latest&per_page=100');
  if (page.total_count > page.check_runs?.length) throw new Refusal(409, 'Incomplete queue checks');
  for (const check of page.check_runs) {
    if (check.app?.id !== appId || check.name !== checkName || check.external_id !== identity ||
        check.conclusion && check.conclusion !== 'success') continue;
    await write('/check-runs/' + check.id, 'PATCH', {
      status: 'completed', conclusion: 'failure', output: {
        title: 'Merge queue authorization withdrawn',
        summary: 'A hold, revocation or change invalidated the evidence for this revision.',
      },
    });
  }
}

export async function withdraw(claim, groups, read, write, query, remove) {
  // Always try both. A failed check update must not suppress the dequeue.
  const results = await Promise.allSettled([
    leaveQueue(claim, query, remove),
    withdrawChecks(read, write, claim.head, claim.identity),
    ...groups.map(g => withdrawChecks(read, write, g.sha, g.external)),
  ]);
  return results.every(r => r.status === 'fulfilled');
}

export function invalidateClaims(state, now, protectionFailed = false) {
  for (const claim of Object.values(state.queueClaims || {})) {
    const row = state.requests[claim.number];
    if (claim.revokedAt || row?.status === 'closed') continue;
    if (protectionFailed || !validClaim(state, row, now)) revokeQueue(state, claim.number, now);
  }
  return Object.values(state.queueClaims || {}).some(c => c.revokedAt);
}

export async function flushWithdrawals(number) {
  const { data } = await readState(await github('readState'));
  const claims = Object.values(data.queueClaims || {}).filter(c =>
    c.revokedAt && (!number || c.number === number)).slice(0, 5);
  for (const claim of claims) {
    const groups = Object.values(data.queueGroups || {}).filter(g => !g.retiredAt && g.revokedAt &&
      g.members.some(m => m.number === claim.number && m.key === claim.key));
    let ok = false;
    try {
      const [read, write, queue] = await Promise.all([github('inspect'), github('check'), github('queue')]);
      ok = await withdraw(claim, groups, read, write, queue.graphql, async id =>
        (await github('enqueue')).dequeuePullRequest(id));
    } catch { /* Leave a durable retry and an owner alert below. */ }
    await change('Reconcile withdrawal of PR #' + claim.number, s => {
      const saved = s.queueClaims?.[claim.number];
      if (!saved?.revokedAt || saved.key !== claim.key) return;
      if (!ok) {
        alertQueue(s, claim.number, 'withdraw', Date.now());
        return;
      }
      queueIncidentResolved(s, claim.number, 'withdraw');
      if (saved.sendingUntil > Date.now()) return;
      for (const g of groups) {
        const current = s.queueGroups?.[g.sha];
        if (current?.revokedAt && current.external === g.external) current.retiredAt = Date.now();
      }
      delete s.queueClaims[claim.number];
    });
  }
}
