import process from 'node:process';
import { github, change, repoId, appId, origin, checkName, Refusal } from './github.mjs';
import { snapshot, revisionSender, rememberRevision, observe, decide, matchingCi, validCi, validNumber, sha } from './policy.mjs';
import { requireProtection } from './protection.mjs';
import { queue } from './publication.mjs';
import { ciAlert } from './attention.mjs';
import { notify } from './notify.mjs';

export const enabled = () => ['gate', 'ship'].includes(process.env.GUARD_MODE);

export async function inspectPull(number, client) {
  if (!validNumber(number)) throw new Refusal(400, 'Invalid pull request');
  client ||= await github('inspect');
  const path = '/pulls/' + number;
  const pull = await client(path);
  if (pull.base.ref !== 'main' || pull.base.repo.id !== repoId) throw new Refusal(409, 'Unexpected base');
  if (pull.changed_files > 3000) throw new Refusal(409, 'Please split this change for review');
  const files = [];
  for (let page = 1; page <= Math.ceil(pull.changed_files / 100); page++) {
    files.push(...await client(path + '/files?per_page=100&page=' + page));
  }
  return snapshot(pull, files);
}

export async function green(client, head, failed) {
  if (!sha(head)) throw new Refusal(409, 'Missing PR head');
  const page = await client('/actions/workflows/393139098/runs?event=pull_request&head_sha=' + head + '&per_page=100');
  // A draft push and ready_for_review can share a timestamp. The API can
  // return the draft first. Never search backwards for a passing run.
  const runs = page.workflow_runs;
  if (page.total_count > runs.length || !runs.every(r => validNumber(r.run_number))) return false;
  const [run, previous] = runs.toSorted((a, b) => b.run_number - a.run_number);
  if (previous && previous.run_number === run.run_number) return false;
  if (!run || !matchingCi(run, head)) return false;
  if (!validCi(run, head)) {
    if (failed && ['failure', 'timed_out', 'action_required'].includes(run.conclusion)) await failed(run.id);
    return false;
  }
  const jobs = await client('/actions/runs/' + run.id + '/jobs?filter=latest&per_page=100');
  return ['changes', 'ci-ok', 'lint'].every(name =>
    jobs.jobs.some(j => j.name === name && j.conclusion === 'success' && j.head_sha === head));
}

export function checkBody(item, verified = true) {
  const ok = ['authorized', 'approved'].includes(item.status);
  const pendingCi = ok && !verified;
  const title = pendingCi ? 'Waiting for trusted CI on this revision' : {
    approved: 'Approved by the owner for this revision',
    authorized: 'Authorized session within scope',
    pending: 'Waiting for the owner’s decision',
    rejected: 'Changes requested by the owner',
    closed: 'Pull request closed or converted to draft',
    held: 'Held by do-not-merge',
  }[item.status];
  return {
    name: checkName, external_id: item.identity, details_url: origin + '/',
    status: 'completed', conclusion: pendingCi ? 'action_required' :
      ok ? 'success' : item.status === 'pending' ? 'action_required' : 'failure',
    output: { title, summary: 'Decision bound to PR #' + item.number + ' at ' + item.head +
      '. Opening a notification never approves a change.' },
  };
}

async function publishCheck(item, client, verified) {
  const existing = await client('/commits/' + item.head + '/check-runs?check_name=' +
    encodeURIComponent(checkName) + '&filter=latest&per_page=100');
  const current = existing.check_runs.find(c => c.app?.id === appId && c.name === checkName);
  const body = checkBody(item, verified);
  if (current?.external_id === item.identity && current.conclusion === body.conclusion && current.output?.title === body.output.title) return;
  const write = await github('check');
  if (current) await write('/check-runs/' + current.id, 'PATCH', body);
  else await write('/check-runs', 'POST', { head_sha: item.head, ...body });
}

export async function refresh(number, decision, alert = true, delivery = undefined) {
  const reader = await github('inspect');
  const fresh = await inspectPull(number, reader);
  const sender = revisionSender(fresh, delivery);
  if (!fresh.open) {
    await change('Retire a closed review', s => {
      if (fresh.draft && sender) rememberRevision(s, fresh, Date.now(), sender);
      if (s.requests[number]) observe(s, fresh, Date.now());
      ciAlert(s, fresh, null, Date.now());
    });
    return;
  }
  const item = await change('Review PR #' + number + ' for its current revision', state =>
    decision ? decide(state, fresh, decision.action, decision.identity, Date.now()) : observe(state, fresh, Date.now(), sender));
  if (!enabled()) return item;
  const latest = await reader('/pulls/' + number);
  if (latest.head.sha !== item.head || latest.base.sha !== item.base || latest.state !== 'open' || latest.draft) {
    throw new Refusal(409, 'Revision changed, refresh the review');
  }
  // A queued repair or ledger PR has no live coding session watching CI.
  // Report its exact failed run once, and retire the alert after recovery.
  const unattended = ['incident', 'release-record'].includes(item.source);
  let reported = false;
  const verified = ['approved', 'authorized'].includes(item.status) && await green(reader, item.head, async run => {
    if (unattended) reported = await change('Review failed automated CI', s => ciAlert(s, item, run, Date.now()));
  });
  if (verified) {
    try {
      await requireProtection(reader);
    } catch (error) {
      // Remove any stale passing result while the settings are in doubt.
      await publishCheck(item, reader, false);
      throw error;
    }
  }
  if (unattended && verified) {
    await change('Retire a recovered CI alert', s => ciAlert(s, item, null, Date.now()));
  }
  await publishCheck(item, reader, verified);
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
    const merger = await github('publish');
    const merged = await merger('/pulls/' + number + '/merge', 'PUT', {
      sha: item.head, merge_method: item.commits === 1 ? 'rebase' : 'squash',
    });
    if (merged.merged) await change('Record the merged revision', s => {
      const row = s.requests[number];
      if (row?.identity === item.identity && row.head === item.head && sha(merged.sha) &&
          (row.status === item.status || row.status === 'closed' && row.previous === item.status)) {
        Object.assign(row, { merged: merged.sha, status: 'closed', previous: item.status });
      }
    });
  }
  return item;
}

export async function react(event, payload) {
  if (payload.repository?.id !== repoId) return;
  if (event === 'pull_request' && payload.pull_request?.base?.ref === 'main' &&
      ['opened', 'reopened', 'synchronize', 'ready_for_review', 'edited', 'closed', 'labeled', 'unlabeled',
        'converted_to_draft'].includes(payload.action)) {
    await refresh(payload.number, null, true, payload);
  }
  if (event === 'workflow_run' && payload.action === 'completed') {
    const run = payload.workflow_run;
    if (run?.workflow_id === 393725273 && run.head_branch === 'main' && run.conclusion === 'success') {
      // Retain a completed release even if another queued Actions run gets displaced.
      await queue(String(run.id));
      return;
    }
    if (!sha(run?.head_sha) || run.workflow_id !== 393139098 || run.event !== 'pull_request') return;
    const client = await github('inspect');
    const pulls = await client('/commits/' + run.head_sha + '/pulls?per_page=100');
    for (const p of pulls.filter(p => p.head.sha === run.head_sha && p.base.ref === 'main' && p.state === 'open')) {
      await refresh(p.number);
    }
  }
}
