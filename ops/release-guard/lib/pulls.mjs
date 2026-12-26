import process from 'node:process';
import { github, change, repoId, appId, origin, checkName, owner, Refusal } from './github.mjs';
import { revisionSender, rememberRevision, observe, decide, validNumber, sha } from './policy.mjs';
import { green } from './ci.mjs';
import { checked, cleared, inspectPrefix, readDiff, requireStack, samePrefix } from './stack.mjs';
import { submitStack } from './stack-merge.mjs';
import { authorizeMergeGroup, enqueueOutcome, mergeQueueEnabled, rejectMergeGroup,
  tipFromMergeGroup } from './merge-queue.mjs';
import { requireProtection } from './protection.mjs';
import { queue } from './publication.mjs';
import { ciAlert } from './attention.mjs';
import { notify } from './notify.mjs';
import { reviewHash } from '../public/review-link.js';

export const enabled = () => ['gate', 'ship'].includes(process.env.GUARD_MODE);

export { green } from './ci.mjs';
export async function inspectPull(number, client, current) {
  if (!validNumber(number)) throw new Refusal(400, 'Invalid pull request');
  client ||= await github('inspect');
  const pull = current || await client('/pulls/' + number);
  if (pull.number !== number) throw new Refusal(409, 'Wrong pull request');
  if (pull.stack) return (await inspectPrefix(client, pull)).at(-1);
  return readDiff(client, pull);
}

export function checkBody(item, verified, failure) {
  let title = {
    approved: 'Approved by the owner for this revision',
    authorized: 'Authorized session within scope',
    pending: 'Waiting for the owner’s decision',
    rejected: 'Changes requested by the owner',
    closed: 'Pull request closed or converted to draft',
    held: item.hold ? 'Held by do-not-merge' : 'Stack or target changed. Recheck this PR',
  }[item.status];
  let conclusion = item.status === 'pending' ? 'action_required' : 'failure';
  if (cleared(item)) {
    if (failure) {
      title = failure === 'ci' ? 'Trusted CI failed for this revision' :
        'Could not verify branch protection or merge requirements';
    } else if (verified === true) {
      conclusion = 'success';
    } else {
      conclusion = undefined;
      title = item.layer?.below.length ? 'Waiting for trusted CI and the lower layers' :
        'Waiting for trusted CI on this revision';
    }
  }
  // GitHub treats any conclusion as completion. Only a missing owner
  // decision should wake the reviewer while the guard waits for CI.
  return {
    name: checkName, external_id: item.identity, details_url: origin + '/' + reviewHash(item),
    ...(conclusion ? { status: 'completed', conclusion } : { status: 'in_progress' }),
    output: { title, summary: 'Decision bound to PR #' + item.number + ' at ' + item.head +
      '. Opening a notification never approves a change.' },
  };
}

export async function publishCheck(item, client, verified, { withdrawOnly = false, failure } = {}) {
  const existing = await client('/commits/' + item.head + '/check-runs?check_name=' +
    encodeURIComponent(checkName) + '&filter=latest&per_page=100');
  const current = existing.check_runs.find(c => c.app?.id === appId && c.name === checkName);
  if (withdrawOnly && (current?.external_id !== item.identity || current.conclusion !== 'success')) return;
  const body = checkBody(item, verified, failure);
  if (current?.external_id === item.identity && current.status === body.status &&
      (current.conclusion ?? undefined) === body.conclusion && current.output?.title === body.output.title) return;
  const write = await github('check');
  if (current && (body.status === 'completed' || current.status === 'in_progress')) {
    await write('/check-runs/' + current.id, 'PATCH', body);
    return;
  }
  // A finished check has a conclusion. Start a fresh run for a CI wait.
  // Withdraw a previous pass first, even if the second write fails.
  if (current?.conclusion === 'success') {
    await write('/check-runs/' + current.id, 'PATCH', { ...body, status: 'completed', conclusion: 'failure' });
  }
  await write('/check-runs', 'POST', { head_sha: item.head, ...body });
}

// Never carry an old success into a new chain, even if a retarget kept the
// head SHA. The upper checks are bound to their complete downstack prefix.
async function invalidate(read, number, closed = false) {
  const stale = await change('Retire obsolete stack decisions', state => {
    const items = [];
    for (const row of Object.values(state.requests)) {
      if (row.status === 'closed' || !(row.number === number || row.layer?.below.includes(number))) continue;
      if (row.number === number && closed) {
        row.previous = row.status;
        row.status = 'closed';
        continue;
      }
      if (closed && state.stackMerges?.[row.layer?.id]?.members.some(m => m.identity === row.identity)) continue;
      if (row.status !== 'rejected') row.status = 'held';
      row.checked = 0;
      items.push(row);
    }
    return items;
  });
  if (enabled()) for (const row of stale) await publishCheck(row, read, false);
}

async function refreshStack(read, pull, decision, alert, delivery) {
  let layers;
  try { layers = await inspectPrefix(read, pull); }
  catch (error) {
    await invalidate(read, pull.number);
    throw error;
  }
  const fresh = layers.at(-1);
  const sender = revisionSender(fresh, delivery);
  const review = await change('Review each native stack layer independently', state => {
    const rows = layers.map(layer => {
      if (layer.number !== fresh.number) return observe(state, layer, Date.now());
      if (layer.draft && sender) rememberRevision(state, layer, Date.now(), sender);
      return decision ? decide(state, layer, decision.action, decision.identity, Date.now()) :
        observe(state, layer, Date.now(), sender);
    });
    const higher = Object.values(state.requests).filter(r => cleared(r) && r.layer?.id === fresh.layer.id &&
      r.layer.below.includes(fresh.number)).sort((a, b) => a.layer.position - b.layer.position);
    return { rows, higher, busy: Boolean(state.stackMerges?.[fresh.layer.id]) };
  });
  const { rows, higher } = review;
  const item = rows.at(-1);
  const requested = rows.length;
  // Only the requested PR can get a new decision. Remove obsolete green
  // checks if this is the first event that saw a blocked dependency.
  async function blockFrom(index, failure) {
    const affected = [...rows.slice(index, requested), ...higher];
    for (const row of affected) await publishCheck(row, read, false, {
      withdrawOnly: row !== item, failure: row === rows[index] || failure === 'protection' ? failure : undefined,
    });
  }
  if (!enabled()) return item;
  if (alert && rows.some(r => r.status === 'pending')) await notify();
  if (!rows.every(cleared)) {
    await blockFrom(rows.findIndex(row => !cleared(row)));
    return item;
  }
  if (review.busy) return item;
  try {
    await requireProtection(read);
    for (const [index, row] of rows.entries()) {
      // An upper approval can never issue the lower authorization check.
      let failed = false;
      if (!await green(read, row.head, () => { failed = true; }, row) ||
          row.number !== fresh.number && !await checked(read, row)) {
        await blockFrom(index, failed ? 'ci' : undefined);
        return item;
      }
    }
    await publishCheck(item, read, true);
    // When the lower layer finishes last, include contiguous upper layers
    // only if each already has its own current, independent decision.
    for (const upper of higher) {
      if (upper.layer.position !== rows.at(-1).layer.position + 1) break;
      const current = await inspectPrefix(read, await read('/pulls/' + upper.number));
      if (!samePrefix([...rows, upper], current) || !await green(read, upper.head, undefined, upper)) break;
      const valid = await change('Check the existing upper decision', state =>
        cleared(observe(state, current.at(-1), Date.now())));
      if (!valid) break;
      await publishCheck(upper, read, true);
      rows.push(upper);
    }
    for (const upper of higher.slice(rows.length - requested)) await publishCheck(upper, read, false, { withdrawOnly: true });
    await submitStack(read, rows, publishCheck);
  } catch (error) {
    await blockFrom(0, 'protection');
    throw error;
  }
  return item;
}

async function settleQueue(number, item, current) {
  const reader = await github('inspect');
  const pull = await reader('/pulls/' + number);
  requireStack(pull.number === number && pull.base?.repo?.id === repoId &&
    pull.base.ref === 'main' && !pull.stack && pull.head?.sha === item.head &&
    pull.state === 'open' && !pull.draft, 'Revision changed, refresh the review');
  const merger = await github('enqueue');
  // GraphQL enqueue is synchronous: GitHub either returns the queue entry
  // or an error. A leftover merge-async UUID from the previous transport
  // is recovered here by enqueueing again or treating already-queued as done.
  const outcome = enqueueOutcome(await merger.enqueuePullRequest(pull.node_id, item.head));
  if (outcome.phase === 'enqueued') {
    const queuedAt = current?.queued?.identity === item.identity && current.queued.head === item.head &&
      Number.isFinite(current.queued.at) ? current.queued.at : Date.now();
    await change('Record merge queue entry for PR #' + number, s => {
      const row = s.requests[number];
      if (row?.identity === item.identity && row.head === item.head && cleared(row)) {
        row.queued = { at: queuedAt, head: item.head, identity: item.identity, phase: 'enqueued' };
      }
    });
    return;
  }
  console.warn('Merge queue enqueue failed for PR #' + number, outcome.message);
  await change('Clear a failed merge queue request for PR #' + number, s => {
    const row = s.requests[number];
    if (row?.identity === item.identity && row.head === item.head) delete row.queued;
  });
}

// Read the decision and record the result in one state transaction. A lost
// response between two writes used to leave a closed PR invisible to tick.
export function retirePull(s, fresh, pull, now, sender) {
  if (fresh.draft && sender) rememberRevision(s, fresh, now, sender);
  ciAlert(s, fresh, null, now);
  const prior = s.requests[fresh.number];
  if (!prior || prior.merged && prior.head === fresh.head) return;
  observe(s, fresh, now);
  const row = s.requests[fresh.number];
  if (row.status !== 'closed' || fresh.draft || fresh.hold || pull.state !== 'closed' ||
      pull.head?.sha !== row.head || pull.number !== row.number || pull.stack ||
      pull.base?.repo?.id !== repoId || pull.base.ref !== 'main' ||
      !(row.previous === 'authorized' || row.previous === 'approved' && row.approvedBy === owner)) return;
  // GitHub can serve the closing event before the merge SHA is available.
  // Keep the original deadline even when the response keeps lagging.
  if (pull.merged !== true || !sha(pull.merge_commit_sha)) {
    if (pull.merged || pull.merged_at || prior.queued) row.receiptUntil ??= now + 10 * 60000;
    return;
  }
  const landed = Date.parse(pull.merged_at);
  if (!Number.isFinite(landed) || row.previous === 'approved' &&
      !(row.approvedAt <= landed + 999 && landed < row.approvedAt + 72 * 3600000)) return;
  delete row.receiptUntil;
  Object.assign(row, { merged: pull.merge_commit_sha, mergedAt: landed });
}

export async function refresh(number, decision, alert = true, delivery = undefined) {
  requireStack(validNumber(number), 'Missing PR number');
  const reader = await github('inspect');
  const pull = await reader('/pulls/' + number);
  requireStack(pull.number === number && pull.base?.repo?.id === repoId, 'Unexpected pull request');
  if (pull.stack && pull.state === 'closed') {
    // A fully merged stack no longer reports a trunk SHA. The async
    // reconciler, rather than a webhook, attributes each landed commit.
    await invalidate(reader, number, true);
    return;
  }
  if (pull.stack) return refreshStack(reader, pull, decision, alert, delivery);
  if (pull.base.ref !== 'main') {
    await invalidate(reader, number);
    throw new Refusal(409, 'Expected a direct PR or a native stack on main');
  }
  const fresh = await inspectPull(number, reader, pull);
  const sender = revisionSender(fresh, delivery);
  if (!fresh.open) {
    await change('Retire a review and record its merge', s => retirePull(s, fresh, pull, Date.now(), sender));
    return;
  }
  const item = await change('Review PR #' + number + ' for its current revision', state =>
    decision ? decide(state, fresh, decision.action, decision.identity, Date.now()) : observe(state, fresh, Date.now(), sender));
  if (!enabled()) return item;
  const latest = await reader('/pulls/' + number);
  if (latest.stack || latest.base.ref !== 'main' || latest.head.sha !== item.head ||
      latest.base.sha !== item.base || latest.state !== 'open' || latest.draft) {
    throw new Refusal(409, 'Revision changed, refresh the review');
  }
  // A queued repair or ledger PR has no live coding session watching CI.
  // Report its exact failed run once, and retire the alert after recovery.
  const unattended = ['incident', 'release-record'].includes(item.source);
  let reported = false;
  let failure;
  const verified = ['approved', 'authorized'].includes(item.status) && await green(reader, item.head, async run => {
    failure = 'ci';
    if (unattended) reported = await change('Review failed automated CI', s => ciAlert(s, item, run, Date.now()));
  });
  if (verified) {
    try {
      await requireProtection(reader);
    } catch (error) {
      // Remove any stale passing result while the settings are in doubt.
      await publishCheck(item, reader, false, { failure: 'protection' });
      throw error;
    }
  }
  if (unattended && verified) {
    await change('Retire a recovered CI alert', s => ciAlert(s, item, null, Date.now()));
  }
  await publishCheck(item, reader, verified, { failure });
  if (alert && (reported || item.status === 'pending')) await notify();
  if (verified) {
    // Every branch rule still applies. Never merge by branch name or bypass
    // a stale head, a conflict, an outstanding review or a hold.
    const final = await inspectPull(number, reader);
    if (!final.open || final.hold || final.identity !== item.identity) throw new Refusal(409, 'Revision changed');
    const current = await change('Confirm scope immediately before merging PR #' + number, s =>
      observe(s, final, Date.now()));
    if (current.status !== item.status) {
      await publishCheck(current, reader, false);
      throw new Refusal(409, 'The release authorization has changed');
    }
    const method = item.commits === 1 ? 'rebase' : 'squash';
    if (await mergeQueueEnabled(reader)) {
      // Prefer GitHub's merge queue once the ruleset enables it. The group
      // check on merge_group commits is what covers unrelated PRs together.
      await settleQueue(number, item, current);
    } else {
      const merger = await github('publish');
      // Until the merge queue is on, Guard itself brings an approved PR onto
      // current main when only the contribution key is unchanged. Strict
      // required checks refuse a behind head; update-branch then waits for CI.
      if (await bringUpToDate(merger, reader, final, item)) return item;
      const merged = await merger('/pulls/' + number + '/merge', 'PUT', {
        sha: item.head, merge_method: method,
      });
      if (merged.merged) await change('Record the merged revision', s => {
        const row = s.requests[number];
        if (row?.identity === item.identity && row.head === item.head && sha(merged.sha) &&
            (row.status === item.status || row.status === 'closed' && row.previous === item.status)) {
          Object.assign(row, { merged: merged.sha, mergedAt: Date.now(), status: 'closed', previous: item.status });
        }
      });
    }
  }
  return item;
}

// Update a direct-on-main PR onto the tip of main when it is behind. Returns
// true once GitHub accepted the update so the caller skips merge and waits
// for the synchronize webhook + CI on the new head. Approval carries via
// contentKey when the PR's own patches are unchanged.
export async function bringUpToDate(write, read, fresh, item) {
  if (item.layer || fresh.layer) return false;
  requireStack(cleared(item) && item.contentKey === fresh.contentKey && item.head === fresh.head,
    'Missing release authorization before update');
  const main = await read('/git/ref/heads/main');
  const tip = main?.object?.sha;
  if (!sha(tip) || tip === item.base) return false;
  await write('/pulls/' + item.number + '/update-branch', 'PUT', {
    expected_head_sha: item.head,
  });
  return true;
}

export async function react(event, payload) {
  if (payload.repository?.id !== repoId) return;
  if (event === 'merge_group' && payload.action === 'checks_requested') {
    const group = payload.merge_group;
    if (!tipFromMergeGroup(group)) return;
    const reader = await github('inspect');
    const writer = await github('check');
    try {
      // merge_queues is requested only here. Missing App permission fails
      // closed for this group; ordinary inspect and PR merges keep working.
      const [queue] = await Promise.all([github('queue'), requireProtection(reader)]);
      await authorizeMergeGroup(reader, queue.graphql, writer, group);
    } catch (error) {
      await rejectMergeGroup(reader, writer, group, error instanceof Refusal ? error.message :
        'Could not verify merge group authorization');
      throw error;
    }
    return;
  }
  if (event === 'pull_request' && (payload.pull_request?.base?.ref === 'main' ||
      payload.pull_request?.stack?.base?.ref === 'main' || payload.changes?.base || payload.action === 'unstacked') &&
      ['opened', 'reopened', 'synchronize', 'ready_for_review', 'edited', 'closed', 'labeled', 'unlabeled',
        'converted_to_draft', 'stacked', 'unstacked', 'enqueued', 'dequeued'].includes(payload.action)) {
    await refresh(payload.number, null, true, payload);
  }
  if (event === 'workflow_run' && payload.action === 'completed') {
    const run = payload.workflow_run;
    if (run?.workflow_id === 393725273 && run.head_branch === 'main' && run.conclusion === 'success') {
      // Retain a completed release even if another queued Actions run gets displaced.
      await queue(String(run.id));
      return;
    }
    if (!sha(run?.head_sha) || run.workflow_id !== 393139098 ||
        !['pull_request', 'merge_group'].includes(run.event)) return;
    if (run.event === 'merge_group') return;
    const client = await github('inspect');
    const pulls = await client('/commits/' + run.head_sha + '/pulls?per_page=100');
    for (const p of pulls.filter(p => p.head.sha === run.head_sha && p.state === 'open' &&
      (p.base.ref === 'main' || p.stack?.base?.ref === 'main'))) {
      await refresh(p.number);
    }
  }
}

export async function approveBatch(reviews) {
  if (!Array.isArray(reviews) || reviews.length < 1 || reviews.length > 30) {
    throw new Refusal(400, 'Select between 1 and 30 pull requests');
  }
  const seen = new Set();
  const reader = await github('inspect');
  const prepared = [];
  for (const entry of reviews) {
    if (!validNumber(entry?.number) || typeof entry.identity !== 'string' || !entry.identity ||
        seen.has(entry.number)) {
      throw new Refusal(400, 'Each review needs its current identity');
    }
    seen.add(entry.number);
    const fresh = await inspectPull(entry.number, reader);
    if (!fresh.open || fresh.hold || fresh.identity !== entry.identity) {
      throw new Refusal(409, 'PR #' + entry.number + ' changed. Refresh and review again.');
    }
    prepared.push({ number: entry.number, identity: entry.identity, fresh });
  }
  await change('Owner approved a batch of revisions', state => {
    for (const entry of prepared) decide(state, entry.fresh, 'approve', entry.identity, Date.now());
    return true;
  });
  const approved = [];
  for (const entry of prepared) {
    await refresh(entry.number, null, true);
    approved.push(entry.number);
  }
  return { approved };
}
