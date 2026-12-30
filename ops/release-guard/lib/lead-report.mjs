// Deliberately separate from the authorization / enqueue paths. Call with
// a read-only GitHub client. Never post a check or write private state here.
import { isDeepStrictEqual as same } from 'node:util';
import { repoId } from './github.mjs';
import { collectDiff } from './lead-diff.mjs';
import { reviewScope } from './lead-scope.mjs';
import { readLayout } from './stack.mjs';

const requireEvidence = ok => { if (!ok) throw new Error('Review evidence incomplete'); };
const number = n => Number.isSafeInteger(n) && n > 0;
const ref = p => [p.repo?.id, p.ref, p.sha];
const labels = list => list.map(l => [l.id, l.name]).sort();
const identity = p => [p.number, p.user.id, p.user.login, p.user.type, p.state, p.draft, p.title, p.body,
  ref(p.base), ref(p.head), p.created_at, p.commits, p.additions, p.deletions, p.changed_files,
  labels(p.labels), p.stack ? [p.stack.id, p.stack.number, p.stack.position, p.stack.size,
    p.stack.base.ref, p.stack.base.sha] : null];

async function prefix(read, target) {
  const top = await read('/pulls/' + target);
  requireEvidence(top.number === target);
  if (!top.stack) return [top];
  const active = await readLayout(read, top);
  const position = active.findIndex(({ row }) => row.number === target);
  requireEvidence(position >= 0);
  const pulls = [];
  for (const { index, row } of active.slice(0, position + 1)) {
    const p = row.number === target ? top : await read('/pulls/' + row.number);
    requireEvidence(p.number === row.number && p.state === 'open' && p.draft === row.draft &&
      same(ref(p.base), ref(row.base)) && same(ref(p.head), ref(row.head)) &&
      p.stack.id === top.stack.id && p.stack.number === top.stack.number &&
      p.stack.position === index + 1 && p.stack.size === top.stack.size &&
      p.stack.base.ref === 'main' && p.stack.base.sha === top.stack.base.sha);
    pulls.push(p);
  }
  return pulls;
}

async function current(read, pull) {
  requireEvidence(pull.head.repo?.id === repoId && pull.base.repo?.id === repoId &&
    typeof pull.head.ref === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_.\/-]{0,240}$/.test(pull.head.ref) &&
    !pull.head.ref.includes('..') && !pull.head.ref.includes('//'));
  const [branch, applied] = await Promise.all([read('/git/ref/heads/' + pull.head.ref),
    read('/issues/' + pull.number + '/labels?per_page=100')]);
  requireEvidence(branch.ref === 'refs/heads/' + pull.head.ref && branch.object?.type === 'commit' &&
    branch.object.sha === pull.head.sha && applied.length < 100 && same(labels(applied), labels(pull.labels)));
}

export async function readLeadReport(read, target) {
  const mode = 'report-only';
  try {
    requireEvidence(number(target));
    const pulls = await prefix(read, target);
    const layers = [];
    for (const p of pulls) {
      requireEvidence(number(p.number) && p.base.repo?.id === repoId && p.head.repo?.id === repoId);
      const diff = await collectDiff(read, p);
      layers.push(reviewScope(p, diff));
    }
    const fresh = await prefix(read, target);
    requireEvidence(same(pulls.map(identity), fresh.map(identity)));
    for (const p of fresh) await current(read, p);
    const main = await read('/git/ref/heads/main');
    requireEvidence(main.ref === 'refs/heads/main' && main.object?.type === 'commit' &&
      main.object.sha === pulls[0].base.sha && pulls[0].base.ref === 'main');
    const outcome = layers.some(x => x.hold) ? 'held' :
      layers.some(x => x.legal.length) ? 'legal-and-owner' :
      layers.some(x => x.manual.length) ? 'owner' : 'needs-evidence';
    return { mode, outcome, layers };
  } catch {
    // Includes exhausted rate limits and stacks changing during a read.
    // Don't retain a partially evaluated prefix or disclose GitHub errors.
    return { mode, outcome: 'legal-and-owner', reason: 'incomplete-evidence', layers: [] };
  }
}
