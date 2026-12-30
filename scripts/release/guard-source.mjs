import process from 'node:process';
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';

const repo = 'trost-systems/snacklist';
const id = 1429864759;
const ci = 393139098;
const valid = n => Number.isSafeInteger(n) && n > 0;
const read = path => JSON.parse(execFileSync('gh', ['api', 'repos/' + repo + path],
  { maxBuffer: 8 * 1024 * 1024, encoding: 'utf8' }));

function complete(result, field) {
  const values = result[field];
  if (!Array.isArray(values) || result.total_count !== values.length) throw new Error('Incomplete GitHub evidence');
  return values;
}

export function mainCI(sha, get) {
  if (typeof sha !== 'string' || !/^[0-9a-f]{40}$/.test(sha)) throw new Error('Expected the full main revision');
  const runs = complete(get('/actions/workflows/' + ci + '/runs?event=push&branch=main&head_sha=' + sha +
    '&per_page=100'), 'workflow_runs');
  const [run, older] = runs.toSorted((a, b) => b.run_number - a.run_number);
  if (!run || !valid(run.id) || !valid(run.run_attempt) || runs.some(r => !valid(r.run_number)) ||
      run.run_number === older?.run_number || run.workflow_id !== ci || run.head_sha !== sha ||
      run.head_branch !== 'main' || run.event !== 'push' || run.path !== '.github/workflows/ci.yml' ||
      run.repository?.id !== id || run.head_repository?.id !== id ||
      run.status !== 'completed' || run.conclusion !== 'success') throw new Error('Require green main push CI');
  const jobs = complete(get('/actions/runs/' + run.id + '/jobs?filter=latest&per_page=100'), 'jobs');
  // A push reusing the queue's verified tree skips lint but still runs ci-ok.
  for (const name of ['changes', 'ci-ok']) {
    const matches = jobs.filter(j => j.name === name);
    const job = matches[0];
    if (matches.length !== 1 || job.run_id !== run.id || job.head_sha !== sha ||
        job.status !== 'completed' || job.conclusion !== 'success') throw new Error('Require the exact main ' + name);
  }
  const main = get('/branches/main');
  if (main.protected !== true || main.commit?.sha !== sha) throw new Error('Protected main moved');
  return run.id + '/' + run.run_attempt;
}

// GitHub normally replaces the pending member when another job enters
// a concurrency group. Don't displace a store job waiting for play-edits.
export function checkWriters(get) {
  const writers = ['production', 'release', 'play-promote', 'play-listing'];
  for (const status of ['pending', 'waiting', 'queued', 'in_progress']) {
    const runs = complete(get('/actions/runs?branch=main&status=' + status + '&per_page=100'), 'workflow_runs');
    for (const run of runs) {
      if (!writers.some(name => run.path === '.github/workflows/' + name + '.yml')) continue;
      const internal = run.path === '.github/workflows/release.yml';
      if (!valid(run.id) || run.repository?.id !== id ||
          (!internal && run.path !== '.github/workflows/production.yml')) {
        throw new Error('Release workflow busy. Retry when idle.');
      }
      // Production also does read-only store monitoring every few minutes.
      const jobs = complete(get('/actions/runs/' + run.id + '/jobs?filter=latest&per_page=100'), 'jobs');
      // Only the Android job in Release can acquire play-edits. A queued
      // dispatch with a verified empty jobs page (such as #705) hasn't
      // requested the slot. The group still serializes it if it starts.
      if (internal && status === 'queued' && run.status === 'queued' && !jobs.length) continue;
      // Reconcile can use a dynamic name that includes the build number.
      if (internal || !jobs.length || jobs.some(job => job.name !== 'health' && job.status !== 'completed')) {
        throw new Error('Publisher busy. Retry when idle.');
      }
    }
  }
}

if (import.meta.main) {
  const env = process.env;
  if (env.GITHUB_REPOSITORY !== repo || env.GITHUB_REF !== 'refs/heads/main' ||
      env.GITHUB_EVENT_NAME !== 'workflow_dispatch' || env.GITHUB_RUN_ATTEMPT !== '1' ||
      env.GITHUB_ACTOR_ID !== '17020705' || env.GITHUB_REF_PROTECTED !== 'true' ||
      env.GITHUB_WORKFLOW_REF !== repo + '/.github/workflows/deploy-guard.yml@refs/heads/main' ||
      env.GITHUB_SHA !== env.REVISION) throw new Error('Only a fresh owner dispatch on main can deploy Guard');
  const receipt = mainCI(env.GITHUB_SHA, read);
  checkWriters(read);
  console.log('Verified protected main and publisher availability');
  appendFileSync(env.GITHUB_OUTPUT, 'ci=' + receipt + '\n');
}
