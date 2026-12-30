import { bot, owner, change, github, readState, Refusal } from '../lib/github.mjs';
import { keys, requireOwner, nonce, restrict, logout, playForm, readPlayForm } from '../lib/http.mjs';
import { playCheckNeeded, playContext } from '../lib/rollout.mjs';
import { register } from '../lib/notify.mjs';
import { pair, unpair } from '../lib/worker.mjs';
import { enroll, safeTarget } from '../lib/signals.mjs';
import { deferred, reviewSignal } from '../lib/attention.mjs';
import { liveReviews, progress, reviewProgress } from '../lib/progress.mjs';
import { currentReview, githubOnly, visibleReview } from '../lib/workflow-reviews.mjs';
import { dispatchWork } from '../lib/dispatch.mjs';
import { releaseDecision } from '../lib/publication.mjs';
import { listingFor } from '../lib/listing.mjs';
import { readTicket, retryRead } from '../lib/review-watch.mjs';
import { requireProtection } from '../lib/protection.mjs';
import { controller, requireReviewProtection } from '../lib/submission.mjs';
import { freshGrant, liveSessions, revokeSession } from '../lib/policy.mjs';
import { approveBatch, refresh, enabled } from '../lib/pulls.mjs';
import { invalidateClaims, flushWithdrawals } from '../lib/withdraw.mjs';

async function updateAuthority(reason, apply) {
  const { result, withdraw } = await change(reason, state => ({
    result: apply(state), withdraw: invalidateClaims(state, Date.now()),
  }));
  if (withdraw) await flushWithdrawals();
  return result;
}

export async function inboxReleases(data, inspect, clock = Date.now) {
  let review;
  try { review = await currentReview(data, inspect, clock); }
  catch { /* Keep the evidence and stop action available without a review link. */ }
  return Promise.all(Object.values(data.releases).filter(r => r.status === 'pending').map(async row => {
    if (!githubOnly(row)) {
      if (row.run !== data.active) return row;
      const ticket = readTicket(data);
      if (ticket) return { ...row, readTicket: ticket };
      const now = clock();
      if (!playCheckNeeded(row, now)) return row;
      return { ...row, playForm: await playForm(playContext(row), now) };
    }
    // The rollout challenge and controller binding stay on the server.
    const { identity, run, version, build, sha, from, store, firstSeen, seen, phase, pausedAt } = row;
    const active = row === data.releases[data.active] && row.run === data.active;
    const recheck = active && !row.ownerReview && (pausedAt && row.rolloutRequest?.github === true || row.rollout?.github) &&
      typeof row.resume === 'string' && /^(?:[\w-]{32}|[\w-]{43})$/.test(row.resume);
    return { identity, run, version, build, sha, from, store, firstSeen, seen, phase,
      pausedAt: pausedAt || (recheck ? firstSeen : undefined),
      rolloutRequest: { github: true, ...(active && review && { job: review.job }) },
      ...(recheck && { resume: row.resume }) };
  }));
}

// A push may outlive its approval. Resolve its numeric ID again on tap
// and allow only this repository's current, still waiting GitHub job.
export async function reviewTarget(ids, load, inspect, clock = Date.now) {
  const [id] = ids;
  if (ids.length !== 1 || typeof id !== 'string' || !/^[1-9]\d{0,15}$/.test(id) || !Number.isSafeInteger(Number(id))) return '/';
  try {
    const data = await load();
    if (data.releases[data.active]?.ownerReview?.job !== id) return '/';
    const current = await currentReview(data, inspect, clock);
    if (current?.job === id) return 'https://github.com/trost-systems/snacklist/actions/runs/' + id;
  } catch { /* Signed out, expired or unavailable. Show the private inbox. */ }
  return '/';
}

export const GET = restrict(async request => {
  const jobs = new URL(request.url).searchParams.getAll('githubRollout');
  if (jobs.length) {
    const location = await reviewTarget(jobs, async () => {
      await requireOwner(request);
      return (await readState(await github('state'))).data;
    }, () => github('inspect'));
    return new Response(null, { status: 303, headers: { location, 'Referrer-Policy': 'no-referrer' } });
  }
  await requireOwner(request);
  const { data } = await readState(await github('state'));
  const numbers = new URL(request.url).searchParams.getAll('review');
  if (numbers.length) return { reviews: await liveReviews(data, numbers.map(Number)) };
  const now = Date.now();
  const incidents = Object.values(data.incidents).filter(r => r.status === 'pending' && visibleReview(data, r, now))
    .map(r => {
      const task = r.kind === 'failure' && r.run && deferred(data, r);
      return task ? { ...r, waitFor: task.waitFor, job: task.job } : r;
    });
  const targets = [];
  if (incidents.some(r => r.kind === 'error')) {
    try {
      const read = await github('inspect');
      const tree = await read('/git/trees/main?recursive=1');
      if (!tree.truncated) {
        for (const f of tree.tree) {
          if (f.mode !== '100644' || f.type !== 'blob' || !Number.isSafeInteger(f.size) ||
              f.size > 60000 || !f.path.startsWith('app/lib/')) continue;
          const path = f.path.slice(8);
          if (safeTarget(path)) targets.push(path);
        }
      }
    } catch { /* Missing scope options must not prevent the owner from seeing an incident. */ }
  }
  return {
    active: enabled(), push: keys().push.publicKey, devices: data.devices.map(d => d.id),
    requests: Object.values(data.requests).filter(r => r.status === 'pending'),
    reviews: reviewProgress(data),
    grants: liveSessions(data, now).map(({ id, branch, expires, pull }) => ({ id, branch, expires, pull })),
    releases: (await inboxReleases(data, () => github('inspect'))).map(row => ({
      ...row, listing: listingFor(data.releases[row.run]),
    })),
    workers: Object.entries(data.workers || {}).map(([key, r]) => ({
      key, agent: r.author === owner ? 'My Mac' : 'Remote agent', expires: r.expires,
    })),
    watch: Object.entries(data.watch || {}).filter(([, r]) => r.expires > now).map(([issue, r]) => ({ issue, feature: r.feature, target: r.target, expires: r.expires })),
    incidents, targets, progress: progress(data, now),
  };
}, ['GET']);

export const POST = restrict(async request => {
  await requireOwner(request);
  const body = await request.json();
  if (body.action === 'logout') return logout();
  if (body.action === 'register') return register(body.subscription, body.mac);
  if (body.action === 'forget') {
    return change('Remove a paired device', s => {
      s.devices = s.devices.filter(d => d.id !== body.id);
      return { removed: true };
    });
  }
  if (!enabled()) throw new Refusal(409, 'Approval checks are still being commissioned');
  if (body.action === 'pair-worker') {
    return change('Owner paired a repair worker', s => pair(s, body, Date.now()));
  }
  if (body.action === 'unpair-worker') {
    return updateAuthority('Owner retired a repair worker', s => unpair(s, body.key));
  }
  if (body.action === 'start') {
    const id = nonce();
    const grant = freshGrant({ id, branch: body.branch, author: body.agent === 'remote' ? bot : owner,
      now: Date.now(), origin: 'owner-session' });
    const read = await github('inspect');
    try {
      await read('/git/ref/heads/' + grant.branch);
      throw new Refusal(409, 'Use a new branch for this session');
    } catch (e) { if (e.status !== 404) throw e; }
    return change('Authorize a new owner-initiated session', s => {
      if (Object.values(s.grants).some(g => g.branch === grant.branch)) throw new Refusal(409, 'Use a new branch');
      s.grants[id] = grant;
      return grant;
    });
  }
  if (body.action === 'revoke') {
    const result = await updateAuthority('Stop an owner session', s => revokeSession(s, body.id, Date.now()));
    if (result.pull) await refresh(result.pull, null, false);
    return result;
  }
  if (body.action === 'enroll') {
    return change('Owner authorized a bounded error signal', s => enroll(s, body, Date.now()));
  }
  if (body.action === 'unwatch') {
    return updateAuthority('Owner removed incident authorization', s => {
      if (s.watch?.[body.issue]) delete s.watch[body.issue];
      for (const job of Object.values(s.jobs || {})) {
        if (job.issue !== body.issue) continue;
        if (job.status === 'queued') job.status = 'canceled';
        for (const grant of Object.values(s.grants)) {
          if (job.branch && job.branch === grant.branch) grant.revoked = true;
        }
      }
      return { removed: true };
    });
  }
  if (body.kind === 'incident') {
    return updateAuthority('Owner reviewed an incident', s => reviewSignal(s, body, Date.now()));
  }
  if (body.kind === 'release' && body.action === 'pause') {
    return change('Owner paused publication', state => releaseDecision(state, body, Date.now()));
  }
  if (body.action === 'approve-batch') {
    return approveBatch(body.reviews);
  }
  if (['approve', 'reject', 'acknowledge'].includes(body.action) ||
      body.kind === 'release' && body.action === 'retry-read') {
    if (body.kind === 'release') {
      const rollout = body.action === 'approve' && (body.rollout !== undefined || body.resume !== undefined);
      if (body.play !== undefined && (body.action !== 'approve' || rollout)) {
        throw new Refusal(409, 'A Play check is only for store review');
      }
      const observation = body.play !== undefined ? await readPlayForm(body.play) : undefined;
      if (rollout) await requireProtection(await github('inspect'));
      if (body.action === 'approve' && body.appleFirst !== undefined) {
        const pin = controller();
        if (!pin) throw new Refusal(409, 'Automatic publishing is disabled');
        await requireReviewProtection(await github('inspect'), pin);
      }
      const read = body.action === 'retry-read';
      const decision = await change(read ? 'Request one read-only store check' :
        rollout ? 'Owner reviewed the held build' : 'Owner reviewed the release', state => {
        const result = read ? retryRead(state, body, Date.now()) : releaseDecision(state, body, Date.now(), observation);
        return { result, state };
      });
      if (body.action === 'approve' || read) {
        // The decision is durable. A GitHub outage must not prompt the
        // owner to submit it twice. The cron uses the same reservation.
        try { await dispatchWork(decision.state); } catch { console.warn('Pending release check'); }
      }
      return decision.result;
    }
    const updated = await refresh(body.number, body);
    if (!updated) throw new Refusal(409, 'This request is no longer open');
    return { status: updated.status };
  }
  throw new Refusal(400, 'Unknown operation');
}, ['POST']);
