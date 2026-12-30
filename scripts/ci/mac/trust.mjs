// Installed on the Mac separately. No code, configuration or commands
// supplied by a workflow are evaluated on the host.
import { owner, repoId, sha, validId, workflow } from './receipt.mjs';
import { confirmedMissingMacs, retryOffer } from '../retry-native.mjs';

const trustedIds = [owner, 341616691];

export function protectedTrunk(trunk, rules) {
  return trunk?.protected === true && trunk.name === 'main' && sha(trunk.commit?.sha) &&
    Array.isArray(rules) && rules.some(r => r?.type === 'deletion') &&
    rules.some(r => r?.type === 'non_fast_forward') &&
    rules.some(r => r?.type === 'required_status_checks' && Array.isArray(r.parameters?.required_status_checks) &&
      r.parameters.required_status_checks.some(c => c?.context === 'ci-ok' && c.integration_id === 15368));
}

export function eligible(run) {
  const retry = run.run_attempt === 2 && run.event === 'pull_request' &&
    (run.triggering_actor?.id === owner || run.triggering_actor?.id === 41898282);
  if (!validId(run.id) || !(run.run_attempt === 1 || retry) || run.status !== 'in_progress' ||
      run.workflow_id !== workflow || run.path !== '.github/workflows/ci.yml' ||
      run.repository?.id !== repoId || run.head_repository?.id !== repoId || !sha(run.head_sha)) return false;
  if (run.event === 'pull_request') {
    const pr = run.pull_requests?.[0];
    return trustedIds.includes(run.actor?.id) && run.pull_requests?.length === 1 && validId(pr?.number) &&
      pr.head?.sha === run.head_sha && pr.head.ref === run.head_branch && pr.base?.ref === 'main';
  }
  return run.head_branch === 'main' && (['push', 'schedule'].includes(run.event) ||
    run.event === 'workflow_dispatch' && run.actor?.id === owner);
}

export function offered(run, page) {
  if (!eligible(run) || !Array.isArray(page.jobs) || page.total_count !== page.jobs.length) return;
  const jobs = page.jobs.filter(j => j.name === 'mac');
  const broker = jobs[0];
  if (jobs.length !== 1 || broker.run_id !== run.id || broker.run_attempt !== run.run_attempt ||
      broker.head_sha !== run.head_sha || broker.status !== 'in_progress' ||
      broker.labels?.length !== 1 || broker.labels[0] !== 'ubuntu-24.04') return;
  const offers = broker.steps?.filter(s => s.status === 'in_progress' && s.name.startsWith('Offer native CI '));
  const tip = offers?.[0]?.name.slice('Offer native CI '.length);
  if (offers?.length === 1 && sha(tip)) return { id: run.id, attempt: run.run_attempt, sha: tip, event: run.event };
}

const zero = '0'.repeat(40);
const trunkRef = 'refs/heads/main';

// Git author and committer fields cannot identify the account that pushed.
// Follow the repository's activity newest first, through every lifetime
// of the branch. A creation joins the preceding deletion at the null SHA.
async function trustedPushes(ref, head, base, commits, read) {
  const activity = await read('/activity?per_page=100', { paginate: true });
  if (!Array.isArray(activity) || activity.some(row => typeof row?.ref !== 'string' || !row.ref)) return false;
  // An expired or truncated feed could hide a previous push under any name.
  const first = activity.at(-1);
  if (first?.ref !== trunkRef || first.activity_type !== 'branch_creation' ||
      first.before !== zero || !sha(first.after) || first.after === zero) return false;
  // Copying a commit after the PR push cannot have introduced it.
  const live = activity.findIndex(row => row?.ref === ref);
  if (live < 0 || head === zero) return false;
  const expected = new Map([[ref, head]]);
  const untrusted = new Set();
  // Include main. Today's protections cannot rule out a past rewrite
  // that removed an untrusted push from the base's ancestry.
  for (const update of activity.slice(live)) {
    const { before, after, activity_type: type } = update;
    if (!sha(before) || !sha(after) || (before === zero) !== (type === 'branch_creation') ||
        (after === zero) !== (type === 'branch_deletion') ||
        expected.has(update.ref) && expected.get(update.ref) !== after) return false;
    expected.set(update.ref, before);
    if (update.ref === ref) {
      if (!trustedIds.includes(update.actor?.id) ||
          !['push', 'force_push', 'branch_creation', 'branch_deletion'].includes(type)) return false;
    } else if (after !== zero && after !== base && !trustedIds.includes(update.actor?.id)) {
      untrusted.add(after);
    }
  }
  for (const pending of expected.values()) if (pending !== zero) return false;

  // A trusted ref creation can point at an existing commit. A push to
  // another ref can also introduce a PR commit below that push's tip.
  for (const other of untrusted) {
    if (commits.has(other)) return false;
    const diff = await changes(base, other, read);
    if (!diff || !commits.isDisjointFrom(diff.commits)) return false;
  }
  return true;
}

// Compare immutable revisions. GitHub paginates the commits independently
// of the file diff. Require every commit, including the requested tip.
async function changes(base, head, read) {
  const commits = new Set();
  let total, common, tree;
  for (let page = 1; ; page++) {
    const diff = await read('/compare/' + base + '...' + head + '?per_page=100&page=' + page);
    if (diff?.base_commit?.sha !== base || !sha(diff.merge_base_commit?.sha) || !Array.isArray(diff.commits)) return;
    if (page === 1 && diff.status === 'behind' && diff.merge_base_commit.sha === head &&
        diff.total_commits === 0 && !diff.commits.length) return { commits };
    if (!validId(diff.total_commits) || !diff.commits.length) return;
    if (page === 1) {
      total = diff.total_commits;
      common = diff.merge_base_commit.sha;
    }
    if (diff.total_commits !== total || diff.merge_base_commit.sha !== common ||
        diff.status !== (common === base ? 'ahead' : 'diverged')) return;
    for (const c of diff.commits) {
      if (!sha(c?.sha) || c.sha === zero || commits.has(c.sha)) return;
      commits.add(c.sha);
      if (c.sha === head) tree = c.commit?.tree?.sha;
    }
    if (commits.size >= total) break;
  }
  if (commits.size === total && sha(tree)) return { commits, tree, fastForward: common === base };
}

function mergeOf(commit, base, head) {
  return Array.isArray(commit?.parents) && commit.parents.length === 2 &&
    commit.parents[0]?.sha === base && commit.parents[1]?.sha === head;
}

async function verifiedMerge(number, tip, base, head, diff, read) {
  // When the base is already in the head, merging cannot change its tree.
  // This proof survives GitHub regenerating the merge ref after main moves.
  if (diff.fastForward) return tip.tree.sha === diff.tree;
  // Only GitHub writes refs/pull/<number>/merge. Never take the expected
  // result from the workflow, or compare trees for different parent pairs.
  const ref = await read('/git/ref/pull/' + number + '/merge');
  if (ref?.ref !== 'refs/pull/' + number + '/merge' || ref.object?.type !== 'commit' ||
      !sha(ref.object.sha)) return false;
  const generated = await read('/git/commits/' + ref.object.sha);
  return generated?.sha === ref.object.sha && mergeOf(generated, base, head) && generated.tree?.sha === tip.tree.sha;
}

// The offered SHA is the Actions checkout, not necessarily the PR head.
async function openPull(run, tip, main, read) {
  const number = run.pull_requests[0].number;
  const pr = await read('/pulls/' + number);
  if (!trustedIds.includes(pr.user?.id) || pr.number !== number || pr.state !== 'open' || pr.draft !== false || pr.stack ||
      pr.base?.repo?.id !== repoId || pr.base.ref !== 'main' || pr.head?.repo?.id !== repoId ||
      !sha(pr.head.sha) || typeof pr.head.ref !== 'string' || !pr.head.ref ||
      pr.head.sha !== run.head_sha || pr.head.ref !== run.head_branch ||
      !Array.isArray(pr.labels) || pr.labels.some(l => l.name === 'do-not-merge')) return;
  const branch = pr.head.ref.split('/').map(encodeURIComponent).join('/');
  const ref = await read('/git/ref/heads/' + branch);
  if (!ref || ref.ref !== 'refs/heads/' + pr.head.ref || ref.object?.sha !== pr.head.sha ||
      ref.object?.type !== 'commit') return;
  const head = pr.head.sha;
  const direct = tip.sha === head;
  const base = direct ? main : tip.parents?.[0]?.sha;
  if (!sha(base) || !direct && !mergeOf(tip, base, head)) return;
  if (base !== main) {
    const comparison = await read('/compare/' + base + '...' + main);
    if (!comparison || comparison.status !== 'ahead' && comparison.status !== 'identical') return;
  }
  const diff = await changes(base, head, read);
  if (!diff?.commits.has(head) || base === pr.base.sha && diff.commits.size !== pr.commits) return;
  if (!await trustedPushes(ref.ref, head, base, diff.commits, read)) return;
  if (direct ? tip.tree.sha === diff.tree : await verifiedMerge(number, tip, base, head, diff, read)) return number;
}

async function authorizeRun(id, read) {
  if (!validId(id)) return;
  const path = '/actions/runs/' + id;
  const run = await read(path);
  if (run.id !== id || !eligible(run)) return;
  const jobs = attempt => read(path + '/attempts/' + attempt + '/jobs?per_page=100');
  const job = offered(run, await jobs(run.run_attempt));
  if (!job) return;
  if (job.attempt === 2) {
    const first = { ...run, 'run_attempt': 1 };
    const page = await jobs(1);
    const missing = await confirmedMissingMacs(first, page, read);
    if (!retryOffer(first, page, missing, job.sha)) return;
  }
  const [trunk, rules] = await Promise.all([read('/branches/main'), read('/rules/branches/main?per_page=100')]);
  if (!protectedTrunk(trunk, rules)) return;
  const main = trunk.commit.sha;
  // A main run covers only the current protected tip, even on a recheck.
  if (job.event !== 'pull_request' && (job.sha !== main || run.head_sha !== main)) return;
  const tip = await read('/git/commits/' + job.sha);
  if (tip.sha !== job.sha || !sha(tip.tree?.sha)) return;
  if (job.event !== 'pull_request') return { ...job, tree: tip.tree.sha };
  const number = await openPull(run, tip, main, read);
  if (number) return { ...job, number, tree: tip.tree.sha };
}

export async function authorize(id, read) {
  const missing = Symbol('missing GitHub object');
  const readLive = async (path, options) => {
    try {
      return await read(path, options);
    } catch (error) {
      // gh api reports HTTP errors on stderr. A missing object is a denial;
      // connectivity, rate limits and server errors are not decisions.
      if (error?.status === 404 || /^gh: .*\(HTTP 404\)\s*$/m.test(error?.stderr ?? '')) throw missing;
      throw error;
    }
  };
  try {
    return await authorizeRun(id, readLive);
  } catch (error) {
    if (error === missing) return;
    throw error;
  }
}
