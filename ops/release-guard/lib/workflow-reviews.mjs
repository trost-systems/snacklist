// GitHub owns these decisions. The guard can only read the pending jobs
// and link Peter to a run. No deployment write permission is needed.
import { createHash } from 'node:crypto';
import { owner, repoId } from './github.mjs';
import { sha, validNumber } from './policy.mjs';

const release = 393725273;
const production = 461050580;
const environment = 25284647694;
const stages = new Map([
  ['plan', 'plan'], ['ios', 'build'], ['android-build', 'build'], ['web', 'build'], ['android', 'upload'],
]);

function trusted(run) {
  if (run.repository?.id !== repoId || run.head_repository?.id !== repoId || run.head_branch !== 'main' ||
      typeof run.head_sha !== 'string' || !sha(run.head_sha) || !validNumber(run.id) ||
      !validNumber(run.run_number) || !validNumber(run.run_attempt) ||
      !validNumber(run.actor?.id) || !validNumber(run.triggering_actor?.id)) return false;
  const internal = run.workflow_id === release && run.path === '.github/workflows/release.yml';
  const publicRun = run.workflow_id === production && run.path === '.github/workflows/production.yml';
  return (internal || publicRun) && (run.event === 'workflow_run' ||
    internal && run.event === 'schedule' ||
    publicRun && run.event === 'repository_dispatch' && run.actor.id === 371076044 ||
    run.event === 'workflow_dispatch' && run.actor.id === owner && run.triggering_actor.id === owner);
}

async function review(read, run, preventSelf) {
  const root = '/actions/runs/' + run.id;
  const waits = await read(root + '/pending_deployments');
  // current_user_can_approve refers to our GitHub App. Match Peter's
  // reviewer ID and the actual environment policy instead.
  if (!waits.some(w => w.environment?.id === environment && w.environment.name === 'release' &&
    w.reviewers.some(r => r.type === 'User' && r.reviewer?.id === owner))) return;
  const page = await read(root + '/attempts/' + run.run_attempt + '/jobs?per_page=100');
  if (page.jobs.length !== page.total_count) throw new Error('Incomplete review inventory');
  const jobs = page.jobs.filter(j => j.run_id === run.id && j.head_sha === run.head_sha && j.run_attempt === run.run_attempt);
  const pending = jobs.filter(j => j.status === 'waiting');
  if (!pending.length) return;
  const phases = new Set(pending.map(j => run.workflow_id === production ?
    j.name === 'reconcile' && 'production' : stages.get(j.name)));
  let [stage] = phases;
  let head = run.head_sha;
  let scope;
  // Wait for the full review group. The selected green revision can be
  // older than the workflow revision. Legacy runs still prompt by stage.
  if (run.workflow_id === release && jobs.some(j => j.name === 'select')) {
    const targets = jobs.filter(j => j.name.startsWith('Internal ') && j.conclusion === 'success');
    if (targets.length !== 1) return;
    const match = /^Internal ([a-f0-9]{40}) (both|ios|android) (true|false)$/.exec(targets[0].name);
    if (!match) return;
    const [, revision, platform, upload] = match;
    const expected = platform === 'both' ? [...stages.keys()] :
      platform === 'ios' ? ['plan', 'ios'] : ['plan', 'android-build', 'android'];
    // A queued job may still be joining the review. If the owner opened
    // GitHub directly, account for jobs that have already started.
    const accounted = jobs.filter(j => ['waiting', 'in_progress', 'completed'].includes(j.status));
    if (pending.some(j => !expected.includes(j.name)) ||
        !expected.every(name => accounted.some(j => j.name === name))) return;
    stage = 'candidate';
    head = revision;
    scope = upload === 'true' ? platform : 'validation';
  } else if (!stage || phases.size !== 1) return;
  const blocked = preventSelf && (run.actor.id === owner || run.triggering_actor.id === owner);
  // The parallel builds are one decision. A new stage or attempt must
  // notify again, even if the run never left Waiting between two probes.
  const key = [run.id, run.run_attempt, run.head_sha, head, scope, stage, blocked];
  return { kind: 'workflow', job: run.id, sequence: run.run_number, head, stage, blocked, ...(scope && { scope }),
    identity: createHash('sha256').update(JSON.stringify(key)).digest('hex') };
}

export async function pendingReviews(read) {
  // One platform can be waiting while another is still building. Don't
  // let a partial or unavailable inventory dismiss existing reminders.
  const pages = await Promise.all(['waiting', 'in_progress'].map(async status => {
    const page = await read('/actions/runs?branch=main&status=' + status + '&per_page=100');
    if (!Array.isArray(page.workflow_runs) || page.workflow_runs.length !== page.total_count) {
      throw new Error('Incomplete workflow inventory');
    }
    return page.workflow_runs.filter(r => r.status === status && trusted(r));
  }));
  const runs = new Map(pages.flat().map(r => [r.id, r]));
  if (!runs.size) return [];
  if (runs.size > 6) throw new Error('Unexpected release backlog');
  const env = await read('/environments/release');
  const rule = env.protection_rules.find(r => r.type === 'required_reviewers');
  if (env.id !== environment || env.name !== 'release' || typeof rule?.prevent_self_review !== 'boolean') {
    throw new Error('Unknown release review policy');
  }
  const rows = await Promise.all([...runs.values()].map(run => review(read, run, rule.prevent_self_review)));
  return rows.filter(Boolean);
}

export function syncReviews(state, entries, now) {
  const pending = new Set(entries.map(row => row.job));
  for (const row of Object.values(state.incidents)) {
    if (row.kind === 'workflow' && row.status === 'pending' && !pending.has(row.job)) row.status = 'resolved';
  }
  for (const item of entries) {
    const key = 'workflow-' + item.job;
    const previous = state.incidents[key];
    if (previous?.identity === item.identity) previous.status = 'pending';
    else state.incidents[key] = { ...item, status: 'pending', firstSeen: now };
  }
}

// Keep the failed job in the private history. An obsolete candidate has
// no next check. A current or paused store submission still needs attention.
export function retireFailures(state) {
  const current = [state.queued, state.releases[state.active]].filter(Boolean);
  const latest = current.sort((a, b) => b.build - a.build)[0];
  if (!latest) return;
  for (const [key, row] of Object.entries(state.incidents)) {
    if (row.kind !== 'failure' || row.status !== 'pending' || key !== 'blocked-' + row.run ||
        !Number.isSafeInteger(row.build) || !(latest.build > row.build) || current.some(c => c.run === row.run)) continue;
    row.status = 'superseded';
    row.supersededBy = latest.run;
  }
}
