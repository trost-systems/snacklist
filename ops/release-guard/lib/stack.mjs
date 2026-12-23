// Read GitHub's native stack. A branch name, PR body, CLI order or webhook
// is never evidence of membership. Every active pair must agree in both APIs.
import { appId, checkName, Refusal, repoId } from './github.mjs';
import { digest, sha, snapshot, validNumber } from './policy.mjs';

export const requireStack = (ok, reason) => { if (!ok) throw new Refusal(409, reason); };
const safeRef = ref => typeof ref === 'string' && ref.length > 0 && !ref.startsWith('-') &&
  !ref.includes('..') && !ref.includes('@{') && !/[\s~^:?*[\]\\]/.test(ref) &&
  ref.split('/').every(part => part && !part.startsWith('.') && !part.endsWith('.lock'));
const sameRef = (a, b) => a?.repo?.id === repoId && b?.repo?.id === repoId &&
  a.ref === b.ref && sha(a.sha) && a.sha === b.sha;
const sameStack = (s, stack, i) => s?.number === stack.number && s.id === stack.id &&
  s.position === i + 1 && s.size === stack.size && s.base?.ref === 'main' && s.base.sha === stack.base.sha;

export function layout(pull, info, trunk) {
  const s = pull.stack;
  requireStack(validNumber(s?.id) && validNumber(s.number) && validNumber(s.position) && validNumber(s.size) &&
    s.size <= 100 && s.position <= s.size && s.base?.ref === 'main' && sha(s.base.sha) &&
    trunk?.ref === 'refs/heads/main' && trunk.object?.type === 'commit' && trunk.object.sha === s.base.sha &&
    info?.id === s.id && info.number === s.number && info.open === true && info.base?.ref === 'main' &&
    Array.isArray(info.pull_requests) && info.pull_requests.length === s.size,
  'Missing or stale native stack on main');
  const numbers = new Set();
  const branches = new Set(['main', 'release']);
  const heads = new Set([s.base.sha]);
  const active = [];
  let previous = { ref: 'main', sha: s.base.sha, repo: { id: repoId } };
  for (const [index, row] of info.pull_requests.entries()) {
    requireStack(validNumber(row.number) && !numbers.has(row.number) && row.head?.repo?.id === repoId &&
      row.base?.repo?.id === repoId && safeRef(row.head.ref) && !branches.has(row.head.ref) &&
      sha(row.head.sha) && !heads.has(row.head.sha), 'Foreign, repeated or malformed stack member');
    numbers.add(row.number);
    branches.add(row.head.ref);
    heads.add(row.head.sha);
    // Merged entries keep their positions. Never step over a simply closed PR.
    if (row.state === 'closed') {
      requireStack(!active.length && Number.isFinite(Date.parse(row.merged_at)), 'Unmerged gap in stack');
      continue;
    }
    requireStack(row.state === 'open' && row.merged_at === null && sameRef(row.base, previous),
      'Stack parent changed. Rebase the stack before review');
    active.push({ index, row });
    previous = row.head;
  }
  const slot = active.find(({ index }) => index === s.position - 1);
  requireStack(slot?.row.number === pull.number && sameRef(slot.row.head, pull.head) &&
    sameRef(slot.row.base, pull.base), 'Wrong native stack position');
  return active;
}

export async function readLayout(read, pull) {
  requireStack(validNumber(pull.stack?.number), 'Missing stack number');
  const [info, trunk] = await Promise.all([read('/stacks/' + pull.stack.number), read('/git/ref/heads/main')]);
  return layout(pull, info, trunk);
}

export async function readDiff(read, pull, layer) {
  requireStack(validNumber(pull.number) && validNumber(pull.changed_files) && pull.changed_files <= 3000,
    'Missing files or a change too large for review');
  const files = [];
  for (let page = 1; page <= Math.ceil(pull.changed_files / 100); page++) {
    files.push(...await read('/pulls/' + pull.number + '/files?per_page=100&page=' + page));
  }
  return snapshot(pull, files, layer);
}

async function linear(read, pull) {
  // A stale child can still name the right base branch after a force-push.
  // Read immutable commit objects and prove the first-parent chain as well.
  const path = '/compare/' + pull.base.sha + '...' + pull.head.sha;
  let previous = pull.base.sha;
  let seen = 0;
  requireStack(validNumber(pull.commits), 'Empty stack layer');
  for (let page = 1; seen < pull.commits; page++) {
    const diff = await read(path + '?per_page=100&page=' + page);
    requireStack(diff.merge_base_commit?.sha === pull.base.sha && diff.status === 'ahead' &&
      diff.total_commits === pull.commits && Array.isArray(diff.commits) && diff.commits.length > 0,
    'Stack layer must be rebased on its current parent');
    for (const c of diff.commits) {
      requireStack(sha(c.sha) && c.parents?.length === 1 && c.parents[0].sha === previous,
        'Stack must be linear');
      previous = c.sha;
      seen++;
    }
  }
  requireStack(seen === pull.commits && previous === pull.head.sha, 'Incomplete stack diff');
}

export async function inspectPrefix(read, pull) {
  const s = pull.stack;
  const active = await readLayout(read, pull);
  const layers = [];
  const parents = [];
  for (const { index, row } of active.slice(0, active.findIndex(x => x.row.number === pull.number) + 1)) {
    const p = row.number === pull.number ? pull : await read('/pulls/' + row.number);
    requireStack(p.number === row.number && p.state === 'open' && p.draft === row.draft &&
      typeof p.draft === 'boolean' && Array.isArray(p.labels) && sameRef(p.head, row.head) &&
      sameRef(p.base, row.base) && sameStack(p.stack, s, index), 'Stack changed during inspection');
    const layer = {
      id: s.id, number: s.number, position: index + 1, size: s.size, trunk: s.base.sha,
      parent: p.base.ref, below: parents.map(r => r.number), lineage: digest(parents),
      contentLineage: digest(parents.map(r => r.contentKey)),
    };
    const [item, ref] = await Promise.all([readDiff(read, p, layer),
      read('/git/ref/heads/' + p.head.ref.split('/').map(encodeURIComponent).join('/')), linear(read, p)]);
    requireStack(ref.ref === 'refs/heads/' + item.branch && ref.object?.type === 'commit' &&
      ref.object.sha === item.head, 'Stack branch moved');
    layers.push(item);
    parents.push({ number: item.number, identity: item.identity, contentKey: item.contentKey });
  }
  return layers;
}

// The changes step records GitHub's event data. Run-to-PR associations on
// historical runs can disappear or change after a retarget.
export function basis(item) {
  const l = item.layer;
  return ['Stack', l.number, l.position, item.number, item.base, l.trunk].join(' ');
}

export const cleared = item => ['authorized', 'approved'].includes(item?.status);
export const samePrefix = (a, b) => a.length > 0 && a.length === b.length &&
  a.every((r, i) => r.identity === b[i].identity && r.open && b[i].open && !r.hold && !b[i].hold);

export async function checked(read, item) {
  const page = await read('/commits/' + item.head + '/check-runs?check_name=' +
    encodeURIComponent(checkName) + '&filter=latest&per_page=100');
  const runs = page.check_runs.filter(c => c.app?.id === appId && c.name === checkName);
  return runs.length === 1 && runs[0].head_sha === item.head && runs[0].external_id === item.identity &&
    runs[0].status === 'completed' && runs[0].conclusion === 'success';
}
