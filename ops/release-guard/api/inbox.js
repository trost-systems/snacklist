import { bot, owner, change, github, readState, Refusal } from '../lib/github.mjs';
import { keys, requireOwner, nonce, restrict, logout } from '../lib/http.mjs';
import { register } from '../lib/notify.mjs';
import { pair, unpair } from '../lib/worker.mjs';
import { enroll, safeTarget } from '../lib/signals.mjs';
import { reviewSignal } from '../lib/attention.mjs';
import { progress, reviewProgress } from '../lib/progress.mjs';
import { dispatchWork } from '../lib/dispatch.mjs';
import { releaseDecision } from '../lib/publication.mjs';
import { requireProtection } from '../lib/protection.mjs';
import { freshGrant, liveSessions, revokeSession } from '../lib/policy.mjs';
import { refresh, enabled } from '../lib/pulls.mjs';

export const GET = restrict(async request => {
  await requireOwner(request);
  const { data } = await readState(await github('state'));
  const numbers = new URL(request.url).searchParams.getAll('review');
  if (numbers.length) return { reviews: reviewProgress(data, numbers.map(Number)) };
  const now = Date.now();
  const incidents = Object.values(data.incidents).filter(r => r.status === 'pending');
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
    releases: Object.values(data.releases).filter(r => r.status === 'pending'),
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
    return change('Owner retired a repair worker', s => unpair(s, body.key));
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
    const result = await change('Stop an owner session', s => revokeSession(s, body.id, Date.now()));
    if (result.pull) await refresh(result.pull, null, false);
    return result;
  }
  if (body.action === 'enroll') {
    return change('Owner authorized a bounded error signal', s => enroll(s, body, Date.now()));
  }
  if (body.action === 'unwatch') {
    return change('Owner removed incident authorization', s => {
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
    return change('Owner reviewed an incident', s => reviewSignal(s, body, Date.now()));
  }
  if (body.kind === 'release' && body.action === 'pause') {
    return change('Owner paused publication', state => releaseDecision(state, body, Date.now()));
  }
  if (['approve', 'reject', 'acknowledge'].includes(body.action)) {
    if (body.kind === 'release') {
      const rollout = body.action === 'approve' && (body.rollout !== undefined || body.resume !== undefined);
      if (rollout) await requireProtection(await github('inspect'));
      const decision = await change(rollout ? 'Owner authorized rollout of the held build' : 'Owner reviewed the release', state => {
        const result = releaseDecision(state, body, Date.now());
        return { result, state };
      });
      if (body.action === 'approve') {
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
