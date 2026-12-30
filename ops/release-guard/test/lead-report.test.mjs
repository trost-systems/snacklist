import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { readLeadReport } from '../lib/lead-report.mjs';

const oid = n => n.toString(16).padStart(40, '0');
const reference = (ref, n) => ({ ref, repo: { id: 1429864759 }, sha: oid(n) });
const branch = head => ({ ref: 'refs/heads/' + head.ref, object: { type: 'commit', sha: head.sha } });

function repository({ first = 'docs/one.md', second = 'docs/two.md', stack = true } = {}) {
  const values = new Map();
  const calls = [];
  const main = reference('main', 1);
  values.set('/git/ref/heads/main', branch(main));
  const rows = [];
  const ancestry = [];
  for (const [i, path] of (stack ? [first, second] : [first]).entries()) {
    const number = 101 + i;
    const base = i ? rows[0].head : main;
    const head = reference('lead/task-' + number, i + 2);
    const p = { number, base, head, user: { id: 341616691, login: 'petertrost-bot', type: 'User' },
      title: 'Explain test setup', body: '## Changelog\nnone', labels: [],
      state: 'open', draft: false, 'merged_at': null, commits: 1, 'changed_files': 1,
      'created_at': '2026-12-30T00:00:00Z', additions: 1, deletions: 0 };
    if (stack) p.stack = { id: 801, number: 31, position: i + 1, size: 2, base: main };
    values.set('/pulls/' + number, p);
    values.set('/issues/' + number + '/labels?per_page=100', p.labels);
    values.set('/git/ref/heads/' + head.ref, branch(head));
    rows.push(p);
    const text = 'Test notes ' + i;
    const size = Buffer.byteLength(text) + 1;
    const sha = createHash('sha1').update('blob ' + size + '\0' + text + '\n').digest('hex');
    const before = oid(10 + i);
    const after = oid(11 + i);
    values.set('/git/trees/' + before + '?recursive=1', { sha: before, truncated: false, tree: [...ancestry] });
    ancestry.push({ sha, size, path, mode: '100644', type: 'blob' });
    values.set('/git/trees/' + after + '?recursive=1', { sha: after, truncated: false, tree: [...ancestry] });
    const parent = { sha: base.sha, commit: { tree: { sha: before } } };
    values.set('/compare/' + base.sha + '...' + head.sha + '?per_page=1', {
      'merge_base_commit': parent, 'base_commit': parent, 'total_commits': 1, commits: [
        { sha: head.sha, parents: [{ sha: base.sha }], commit: { tree: { sha: after }, message: p.title } },
      ], files: [{ filename: path, status: 'added', additions: 1, deletions: 0, sha, patch: '@@ -0,0 +1 @@\n+' + text }],
    });
  }
  values.set('/stacks/31', { id: 801, number: 31, open: true, base: main, 'pull_requests': rows });
  const read = (...args) => {
    const [route] = args;
    calls.push(args);
    assert.equal(args.length, 1, 'read-only');
    assert(values.has(route), route);
    return structuredClone(values.get(route));
  };
  return { rows, values, calls, read };
}

test('standalone and stacked proposals stay read-only and never return an approval', async () => {
  for (const stack of [false, true]) {
    const { read, calls } = repository({ stack });
    const result = await readLeadReport(read, stack ? 102 : 101);
    assert.equal(result.outcome, 'needs-evidence');
    assert.equal(result.mode, 'report-only');
    assert.deepEqual(result.layers.map(x => x.number), stack ? [101, 102] : [101]);
    assert(calls.every(args => args.length === 1));
    for (const item of result.layers) assert(!('approvedBy' in item || 'status' in item));
  }
});

test('each layer remains independent and holds or exclusions below block the included prefix', async () => {
  const top = repository({ second: 'app/l10n/app_en.arb' });
  assert.equal((await readLeadReport(top.read, 101)).outcome, 'needs-evidence');
  assert.equal((await readLeadReport(top.read, 102)).outcome, 'legal-and-owner');
  const low = repository({ first: 'site/new.md' });
  const report = await readLeadReport(low.read, 102);
  assert.equal(report.outcome, 'legal-and-owner');
  assert.deepEqual(report.layers[0].legal, ['legal-path']);
  assert.deepEqual(report.layers[1].legal, []);
  low.rows[0].labels.push({ id: 12892604149, name: 'do-not-merge' });
  assert.equal((await readLeadReport(low.read, 102)).outcome, 'held');
});

test('drop the entire partial report on lost, truncated, moved or retargeted stack evidence', async () => {
  for (const edit of [
    f => { f.rows[0].body += '\nFollow-up'; },
    f => { f.rows[0].head.repo.id++; },
    f => { f.rows[0].labels.push({ id: 3, name: 'legal-go' }); },
    f => { f.rows[1].base = reference('main', 1); },
    f => { f.rows[0].state = 'closed'; },
    f => { f.rows[1].stack.position = 1; },
    f => { f.values.get('/git/ref/heads/main').object.sha = oid(99); },
    f => { f.values.get('/git/ref/heads/lead/task-101').object.sha = oid(99); },
    f => { f.values.set('/issues/101/labels?per_page=100', [{ id: 3, name: 'legal-go' }]); },
    f => { f.values.delete('/git/ref/heads/lead/task-102'); },
  ]) {
    const f = repository();
    const result = await readLeadReport(async path => {
      const row = await f.read(path);
      if (path === '/git/trees/' + oid(12) + '?recursive=1') edit(f);
      return row;
    }, 102);
    assert.deepEqual(result, { mode: 'report-only', outcome: 'legal-and-owner',
      reason: 'incomplete-evidence', layers: [] }, String(edit));
  }
  const value = await readLeadReport(() => { throw new Error('confidential response'); }, 101);
  assert.equal(value.outcome, 'legal-and-owner');
  assert(!JSON.stringify(value).includes('confidential'));
});
