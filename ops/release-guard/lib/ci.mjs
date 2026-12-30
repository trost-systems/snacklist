import { Refusal, repoId } from './github.mjs';
import { matchingCi, validCi, validNumber, sha } from './policy.mjs';
import { basis } from './stack.mjs';

export async function green(client, head, failed, item, inspectJobs) {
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
  inspectJobs?.(jobs.jobs);
  if (item?.layer && (run.head_repository?.id !== repoId || run.head_branch !== item.branch ||
      !jobs.jobs.some(job => job.name === 'changes' && job.head_sha === head && job.conclusion === 'success' &&
        job.steps?.some(step => step.name === basis(item) && step.conclusion === 'success')))) return false;
  return ['changes', 'ci-ok', 'lint'].every(name =>
    jobs.jobs.some(j => j.name === name && j.conclusion === 'success' && j.head_sha === head));
}
