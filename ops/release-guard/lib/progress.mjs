import { github, owner, repoId } from './github.mjs';
import { sha, validNumber } from './policy.mjs';
import { rolloutAllowed } from './rollout.mjs';

export function awaitingReceipt(row, now) {
  return row.status === 'closed' && !row.merged && row.receiptUntil > now;
}

// A closed webhook can arrive before the synchronous or per-layer merge
// receipt. Only the guard's recorded GitHub commit confirms a merge.
export function reviewProgress(data, numbers) {
  const selected = numbers && new Set(numbers.filter(validNumber));
  const rows = [];
  for (const row of Object.values(data.requests)) {
    const { number, head, identity } = row;
    if (!validNumber(number) || !sha(head) || !identity) continue;
    const approved = row.approvedBy === owner && row.status === 'approved';
    const closed = row.approvedBy === owner && row.status === 'closed' && row.previous === 'approved';
    const stacked = (approved || closed) && data.stackMerges?.[row.layer?.id]?.members
      ?.some(m => m.number === number && m.identity === identity && m.head === head);
    const queued = approved && row.queued?.identity === identity && row.queued.head === head;
    const merging = stacked || queued || selected && closed && awaitingReceipt(row, Date.now());
    if (selected ? !selected.has(number) : !approved && !merging) continue;
    const status = closed && typeof row.merged === 'string' && sha(row.merged) ? 'merged' :
      merging ? 'merging' : approved ? 'approved' : closed ? 'closed' : 'review';
    rows.push({ number, head, identity, status, ...(!selected && { title: row.title }) });
  }
  return rows;
}

// Queue positions and job times explain a delay. They never authorize a
// merge or replace the recorded receipt, even when every job looks green.
const queueQuery = `query QueueProgress($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) {
    mergeQueue(branch: "main") {
      entries(first: 100) {
        nodes { position enqueuedAt pullRequest { number headRefOid } headCommit { oid } }
      }
    }
  }
}`;

const labels = new Map(Object.entries({ ios: 'iOS', 'ios-storekit': 'StoreKit', android: 'Android',
  'flutter (full)': 'Flutter', db: 'Database', 'web-prod': 'Web', deno: 'Deno',
  fastlane: 'Fastlane', 'ci-ok': 'Final check', emails: 'Emails', lint: 'Lint', site: 'Site' }));
const label = name => labels.get(name) ||
  (/^e2e \([1-9]\d?\)$/.test(name) ? 'E2E ' + name.slice(5, -1) : 'CI');

async function checkDetails(read, row, entry) {
  const event = entry ? 'merge_group' : 'pull_request';
  const head = entry ? entry.headCommit?.oid : row.head;
  if (!sha(head)) return;
  const page = await read('/actions/workflows/393139098/runs?event=' + event + '&head_sha=' + head + '&per_page=100');
  const runs = page.workflow_runs;
  if (!runs?.length || page.total_count !== runs.length || !runs.every(r => validNumber(r.run_number))) return;
  const run = runs.toSorted((a, b) => b.run_number - a.run_number)[0];
  if (!validNumber(run.id) || run.workflow_id !== 393139098 || run.repository?.id !== repoId ||
      run.path !== '.github/workflows/ci.yml' || run.head_sha !== head || run.event !== event ||
      (entry ? run.head_repository?.id !== repoId ||
        !run.head_branch?.startsWith('gh-readonly-queue/main/pr-' + row.number + '-') :
        !run.pull_requests?.some(p => p.number === row.number && p.head?.sha === head))) return;
  const result = { run: run.id };
  if (run.status === 'completed' && run.conclusion === 'success') return { ...result, passed: true };
  const { jobs, total_count: total } = await read('/actions/runs/' + run.id + '/jobs?filter=latest&per_page=100');
  if (!jobs?.length || jobs.length !== total || !jobs.every(j => j.run_id === run.id && j.head_sha === head)) return result;
  const failed = jobs.filter(j => j.status === 'completed' && !['success', 'skipped'].includes(j.conclusion) && j.name !== 'ci-ok');
  const open = jobs.filter(j => j.status !== 'completed');
  const macs = open.filter(j => ['ios', 'ios-storekit'].includes(j.name) && !j.runner_id && !j.steps?.length);
  if (!failed.length && run.status === 'completed' && run.conclusion !== 'success') return { ...result, failed: ['CI'] };
  return { ...result, failed: failed.map(j => label(j.name)), waiting: macs.map(j => label(j.name)),
    running: open.filter(j => !macs.includes(j)).map(j => label(j.name)) };
}

// The inbox follows a new decision every three seconds. Cache only the
// display text and run link, never a queue position, approval or receipt.
const recentChecks = new Map();
export async function liveReviews(data, numbers, client = github, cache = recentChecks) {
  const rows = reviewProgress(data, numbers);
  const active = rows.filter(r => ['approved', 'merging'].includes(r.status) &&
    data.requests[r.number].status === 'approved' && !data.requests[r.number].layer).slice(0, 5);
  if (!active.length) return rows;
  let entries;
  let read;
  try {
    read = await client('inspect');
    if (active.some(r => r.status === 'merging')) {
      const queue = await client('queue');
      const response = await queue.graphql(queueQuery, { owner: 'trost-systems', name: 'snacklist' });
      if (!response.errors) entries = response.data?.repository?.mergeQueue?.entries?.nodes;
    }
  } catch { /* The stored decision is still valid without a live queue view. */ }
  await Promise.all(active.map(async row => {
    try {
      const entry = entries?.find(n => n?.pullRequest?.number === row.number && n.pullRequest.headRefOid === row.head);
      if (row.status === 'merging') {
        if (!entry || !validNumber(entry.position)) return;
        row.queue = { position: entry.position, since: Date.parse(entry.enqueuedAt) };
      }
      const key = [row.number, row.identity, row.head, row.status, entry?.headCommit?.oid].join('/');
      const saved = cache.get(key);
      if (saved?.until > Date.now()) {
        row.checks = saved.checks;
        return;
      }
      const checks = read && await checkDetails(read, row, row.queue ? entry : undefined);
      if (!checks) return;
      row.checks = checks;
      if (cache.size >= 20) cache.delete(cache.keys().next().value);
      cache.set(key, { until: Date.now() + 15000, checks });
    } catch { /* A missing job or queue view must never hide an approval. */ }
  }));
  return rows;
}

// The interval starts at GitHub's main CI event and ends when both stores
// and the production origin have been observed on the exact build.
// A missing probe is not evidence that the store was still reviewing.
const minute = 60000;
// Waiting for Apple alone counts as review only when Google must wait.
const reviewing = (reading, first) => reading?.apple === 'review' &&
    (['review', 'managed'].includes(reading.play) || first && reading.play === 'absent') ||
  reading?.apple === 'ready' && reading.play === 'review';
export function observeStores(row, input, now) {
  const previous = row.observed;
  const elapsed = now - (previous?.at || now);
  if (reviewing(previous, row.appleFirst) && elapsed > 0 && elapsed <= 8 * minute) {
    row.reviewMs = (row.reviewMs || 0) + elapsed;
  }
  row.observed = { apple: input.apple, play: input.play, at: now };
}
export function webVerified(row, now) {
  row.verifiedWebAt ||= now;
  row.ownedMs = Math.max(0, row.verifiedWebAt - row.started - (row.reviewMs || 0));
}
export function progress(data, now) {
  const rows = [];
  const active = data.releases[data.active];
  const last = data.releases[data.last?.run];
  for (const row of [active || data.queued, last]) {
    if (!row || !Number.isSafeInteger(row.started)) continue;
    const wallMs = Math.max(0, (row.verifiedWebAt || now) - row.started);
    const reviewMs = Math.min(row.reviewMs || 0, wallMs);
    const ownedMs = wallMs - reviewMs;
    const canPause = ['approved', 'authorized', 'checking'].includes(row.status) &&
      !['record', 'complete'].includes(row.phase);
    rows.push({ version: row.version, build: row.build, sha: row.sha, run: row.run,
      ...(row.appleFirst && { appleFirst: true }),
      ...(!row.appleFirst && row.phase === 'submit-play' && row.observed?.play === 'managed' && rolloutAllowed(row) &&
        { publishOnPlay: true, ...(row.listing && { listing: row.listing }) }),
      phase: row.phase || 'queued', observed: row.observed, verified: Boolean(row.verifiedWebAt),
      ...(row.status === 'checking' && { nextRead: row.reader.due }),
      status: row.pausedAt ? 'paused' : row.status, wallMs, reviewMs, ownedMs,
      overBudget: ownedMs > 30 * minute, ...(canPause ? { pause: row.identity } : {}) });
  }
  return rows;
}
