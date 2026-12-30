import { repoId } from './github.mjs';

// A push to main may start a second ci-ok on the identical squash SHA.
// Read the queue workflow itself, never a green push check or an older run.
export async function groupCI(read, { sha, number, base }) {
  const page = await read('/actions/workflows/393139098/runs?event=merge_group&head_sha=' + sha + '&per_page=100');
  const runs = page.workflow_runs;
  if (!Array.isArray(runs) || page.total_count !== runs.length ||
      runs.some(r => !Number.isSafeInteger(r.run_number) || r.run_number <= 0)) return 'invalid';
  const [run, older] = runs.toSorted((a, b) => b.run_number - a.run_number);
  if (!run) return 'waiting';
  if (!Number.isSafeInteger(run.id) || run.id < 1 || run.run_number === older?.run_number ||
      run.repository?.id !== repoId || run.head_repository?.id !== repoId ||
      run.workflow_id !== 393139098 || run.path !== '.github/workflows/ci.yml' ||
      run.head_sha !== sha || run.event !== 'merge_group' ||
      run.head_branch !== 'gh-readonly-queue/main/pr-' + number + '-' + base) return 'invalid';
  if (run.status !== 'completed') return 'waiting';
  if (run.conclusion !== 'success') return 'invalid';
  const jobs = await read('/actions/runs/' + run.id + '/jobs?filter=latest&per_page=100');
  const matches = jobs.jobs?.filter(j => j.name === 'ci-ok');
  return jobs.total_count === jobs.jobs?.length && matches?.length === 1 &&
    matches[0].run_id === run.id && matches[0].head_sha === sha && matches[0].status === 'completed' &&
    matches[0].conclusion === 'success' ? 'success' : 'invalid';
}
