// One recovery for a hosted runner shortage. Nothing from the failed run
// is loaded as code. GitHub reruns the original workflow with its own gates.
import process from 'node:process';
import { pathToFileURL } from 'node:url';

const repo = 1429864759;
const ci = 393139098;
const release = 393725273;
const shortage = 'The job was not acquired by Runner of type hosted even after multiple attempts';
const validId = n => Number.isSafeInteger(n) && n > 0;
const sha = h => typeof h === 'string' && /^[a-f0-9]{40}$/.test(h);

function eligible(run, id, now) {
  const age = now - Date.parse(run?.updated_at);
  if (!validId(id) || run?.id !== id || run.repository?.id !== repo || run.head_repository?.id !== repo ||
      !sha(run.head_sha) || run.status !== 'completed' || run.conclusion !== 'failure' ||
      run.run_attempt !== 1 || !(age >= 0 && age < 15 * 60000)) return false;
  if (run.workflow_id === ci && run.path === '.github/workflows/ci.yml') {
    return run.event === 'pull_request' || run.head_branch === 'main' && ['push', 'schedule'].includes(run.event);
  }
  return run.workflow_id === release && run.path === '.github/workflows/release.yml' &&
    run.event === 'workflow_run' && run.head_branch === 'main';
}

async function current(read, run) {
  if (run.event !== 'pull_request') {
    const main = await read('/git/ref/heads/main');
    return main.object?.sha === run.head_sha;
  }
  const link = run.pull_requests?.[0];
  if (run.pull_requests?.length !== 1 || !validId(link?.number) || link.head?.sha !== run.head_sha) return false;
  const pr = await read('/pulls/' + link.number);
  return pr.number === link.number && pr.state === 'open' && pr.draft === false &&
    pr.head?.repo?.id === repo && pr.head.sha === run.head_sha && pr.head.ref === run.head_branch &&
    pr.base?.repo?.id === repo && pr.base.ref === link.base?.ref && pr.base.sha === link.base?.sha &&
    Array.isArray(pr.labels) && !pr.labels.some(l => l.name === 'do-not-merge');
}

function isolated(run, jobs) {
  if (!Array.isArray(jobs) || !jobs.length || new Set(jobs.map(j => j.name)).size !== jobs.length ||
      new Set(jobs.map(j => j.id)).size !== jobs.length ||
      !jobs.every(j => j.run_id === run.id && j.run_attempt === run.run_attempt && j.head_sha === run.head_sha &&
        j.status === 'completed' && validId(j.id))) return [];
  const automatic = run.workflow_id === release;
  const passed = name => jobs.some(j => j.name === name && j.conclusion === 'success');
  if (automatic) {
    // The Android build must pass, but its upload depends on TestFlight.
    // If Play started at all, this is not an isolated runner shortage.
    const play = jobs.find(j => j.name === 'android');
    const verification = 'Verify ' + run.head_sha + ' / ';
    const required = ['select', 'Internal ' + run.head_sha + ' both true', 'plan', 'android-build', 'web', 'report',
      ...['changes', 'lint', 'db', 'deno', 'site', 'emails', 'flutter (full)', 'web-prod',
        'e2e (1)', 'e2e (2)', 'e2e (3)', 'e2e (4)', 'fastlane', 'android', 'mac', 'ios', 'ios-storekit', 'ci-ok']
        .map(name => verification + name)];
    // The only other jobs are the unassigned signer and the two skipped uploads.
    if (!required.every(passed) || jobs.length !== required.length + 3 ||
        play?.conclusion !== 'skipped' || play.runner_id !== null || !Array.isArray(play.steps) || play.steps.length ||
        !jobs.some(j => j.name === 'Uploaded ' + run.head_sha && j.conclusion === 'skipped')) return [];
  } else if (!passed('changes') || !passed('lint') || !passed('android')) return [];
  const missing = [];
  for (const job of jobs) {
    if (['success', 'skipped'].includes(job.conclusion)) continue;
    if (!automatic && job.name === 'ci-ok' && job.conclusion === 'failure') continue;
    if (job.conclusion !== 'cancelled' || job.runner_id !== 0 || !Array.isArray(job.steps) || job.steps.length ||
        job.labels?.length !== 1 || job.labels[0] !== 'xcode-27' ||
        !(job.name === 'ios' || !automatic && job.name === 'ios-storekit')) return [];
    missing.push(job.id);
  }
  return missing;
}

// Both automatic recovery and the read-only queue check need GitHub's
// own diagnosis. Only recovery() is allowed to request a retry.
export async function confirmedMissingMacs(run, page, read) {
  if (page.total_count !== page.jobs?.length) return [];
  const missing = isolated(run, page.jobs);
  for (const job of missing) {
    const rows = await read('/check-runs/' + job + '/annotations?per_page=100');
    if (!Array.isArray(rows) || rows.length !== 1 || rows[0].annotation_level !== 'failure' ||
        rows[0].message !== shortage) return [];
  }
  return missing;
}

// Re-running the offer also re-runs BOTH of its dependents. It is safe
// only if neither of them started. Keep individual retries targeted.
export function retryOffer(run, page, missing, expected) {
  if (run.event !== 'pull_request' || run.run_attempt !== 1 || missing.length !== 2) return;
  const broker = page.jobs.find(j => j.name === 'mac');
  if (broker?.conclusion !== 'success' || broker.labels?.length !== 1 || broker.labels[0] !== 'ubuntu-24.04') return;
  const offers = broker.steps?.filter(s => s.name.startsWith('Offer native CI '));
  const tip = offers?.[0]?.name.slice('Offer native CI '.length);
  if (offers?.length === 1 && offers[0].conclusion === 'success' && sha(tip) &&
      (expected === undefined || expected === tip)) return broker.id;
}

export async function recovery(id, read, now) {
  if (!validId(id)) return;
  const path = '/actions/runs/' + id;
  const run = await read(path);
  if (!eligible(run, id, now)) return;
  const page = await read(path + '/attempts/1/jobs?per_page=100');
  const missing = await confirmedMissingMacs(run, page, read);
  if (!missing.length) return;
  if (!await current(read, run)) return;
  const latest = await read('/actions/workflows/' + run.workflow_id + '/runs?head_sha=' + run.head_sha +
    '&event=' + run.event + '&per_page=1');
  const currentRun = latest.workflow_runs?.[0];
  if (!eligible(currentRun, id, now) || currentRun.head_sha !== run.head_sha ||
      currentRun.event !== run.event || currentRun.workflow_id !== run.workflow_id) return;
  if (run.workflow_id === release) return path + '/rerun';
  const offer = retryOffer(run, page, missing);
  if (offer) return '/actions/jobs/' + offer + '/rerun';
  return missing.length === 1 ? '/actions/jobs/' + missing[0] + '/rerun' : path + '/rerun-failed-jobs';
}

async function api(path, method = 'GET') {
  const r = await fetch('https://api.github.com/repos/trost-systems/snacklist' + path, {
    method, redirect: 'error', signal: AbortSignal.timeout(12000),
    headers: { Authorization: 'Bearer ' + process.env.GH_TOKEN, Accept: 'application/vnd.github+json' },
  });
  if (!r.ok) throw new Error('GitHub runner recovery request failed (' + r.status + ')');
  if (method === 'GET') return r.json();
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const target = await recovery(Number(process.env.FAILED_RUN), api, Date.now());
  if (target) {
    await api(target, 'POST');
    console.log('Requested one fresh attempt after a hosted Apple runner was unavailable.');
  } else console.log('No eligible hosted runner shortage.');
}
