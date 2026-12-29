import { owner, repoId, Refusal } from './github.mjs';
import { requireProtection } from './protection.mjs';

const path = '.github/workflows/production.yml';
const guard = 371076044;
const minute = 60000;
const one = rows => Array.isArray(rows) && rows.length === 1 ? rows[0] : null;
const sha = value => typeof value === 'string' && /^(?!0{40}$)[a-f0-9]{40}$/.test(value);
const time = value => typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(value) ?
  Date.parse(value) : NaN;
const insist = (ok, reason) => { if (!ok) throw new Refusal(409, reason); };

function verifyJobs(page, run, label, reserved, now) {
  const jobs = page?.jobs;
  insist(Array.isArray(jobs) && page.total_count === jobs.length &&
    jobs.every(j => Number.isSafeInteger(j?.id) && j.id > 0 && j.run_id === run.id &&
      j.head_sha === run.head_sha && j.run_attempt === 1) &&
    new Set(jobs.map(j => j.id)).size === jobs.length &&
    new Set(jobs.map(j => j.name)).size === jobs.length, 'Incomplete production job inventory');
  const health = jobs.find(j => j.name === 'health');
  const publisher = jobs.find(j => j.name === label);
  const completed = time(health?.completed_at);
  const started = time(publisher?.started_at);
  insist(health?.status === 'completed' && health.conclusion === 'success' &&
    publisher?.status === 'in_progress' && publisher.conclusion === null &&
    reserved <= completed && completed <= started && started <= now &&
    jobs.every(j => j === health || j === publisher ||
      ['review-quality', 'submit-review', 'approved-rollout'].includes(j.name) && j.status === 'completed' && j.conclusion === 'skipped'),
  'Unexpected production job or health check');
}

// who has passed requireWorkflow for production.yml and release. GitHub's
// review history has no attempt or timestamp. Bind it to one first attempt
// with a private reservation made by health before the owner can review.
export async function verifyOwnerReview(read, who, binding, now, recovery = false) {
  const { job, head, controller, label, at } = binding || {};
  insist(typeof job === 'string' && /^[1-9]\d{0,15}$/.test(job) && Number.isSafeInteger(Number(job)) &&
    sha(head) && sha(controller) && typeof label === 'string' &&
    (recovery ? label === 'reconcile' : /^Publish Snacklist \d+\.\d+\.\d+\+[1-9]\d{0,9} \([a-f0-9]{12}\)$/.test(label)) &&
    Number.isSafeInteger(at) && at > 0 && Number.isSafeInteger(now) && now >= at && now - at < 20 * minute &&
    who?.environment === 'release' && who.event_name === 'repository_dispatch' && who.actor_id === String(guard) &&
    who.run_id === job && who.run_attempt === '1' && who.sha === head, 'Invalid or expired rollout reservation');

  const root = '/actions/runs/' + job;
  const file = '/contents/' + path + '?ref=';
  const inspect = () => {
    const current = read(file + head);
    return Promise.all([
      read(root), read(root + '/approvals'), read(root + '/attempts/1/jobs?per_page=100'), read('/commits/main'),
      current, controller === head ? current : read(file + controller),
      read('/compare/' + controller + '...' + head + '?per_page=1'),
      read('/actions/workflows/393139098/runs?event=push&branch=main&head_sha=' + head + '&per_page=1'),
      requireProtection(read),
    ]);
  };
  const snapshot = await Promise.resolve().then(inspect).catch(() => {
    throw new Refusal(503, 'GitHub rollout checks unavailable');
  });
  const [run, history, page, main, workflow, trusted, comparison, pushes] = snapshot;
  // GitHub timestamps have second precision. The health job has five minutes.
  const reserved = Math.floor(at / 1000) * 1000;
  const created = time(run?.created_at);
  insist(run?.id === Number(job) && run.run_attempt === 1 && run.event === 'repository_dispatch' &&
    run.actor?.id === guard && run.triggering_actor?.id === guard && run.repository?.id === repoId &&
    run.head_repository?.id === repoId && run.path === path && run.workflow_id === 461050580 &&
    run.head_branch === 'main' && run.head_sha === head && run.status === 'in_progress' && run.conclusion === null &&
    created >= reserved - 5 * minute && created <= at, 'Unexpected production run');
  insist(main?.sha === head && comparison?.status === (controller === head ? 'identical' : 'ahead') &&
    workflow?.path === path && trusted?.path === path && workflow.type === 'file' && trusted.type === 'file' &&
    sha(workflow.sha) && workflow.sha === trusted.sha, 'Production workflow differs from the trusted controller');
  const ci = one(pushes?.workflow_runs);
  insist(ci?.workflow_id === 393139098 && ci.repository?.id === repoId && ci.head_repository?.id === repoId &&
    ci.event === 'push' && ci.head_branch === 'main' && ci.head_sha === head &&
    ci.status === 'completed' && ci.conclusion === 'success', 'Require successful main push CI');
  verifyJobs(page, run, label, reserved, now);
  const review = one(history);
  const env = one(review?.environments);
  insist(review?.state === 'approved' && review.user?.id === owner && env?.id === 25284647694 &&
    env.name === 'release', 'Require the owner’s approval for this release job');
  return true;
}
