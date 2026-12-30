import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { collectDiff } from '../lib/lead-diff.mjs';

const base = '1'.repeat(40);
const head = '2'.repeat(40);
const left = '3'.repeat(40);
const right = '4'.repeat(40);
const mergeBase = '5'.repeat(40);
const previous = 'site/.hidden.md';
const path = 'docs/example.md';

function fixture(status = 'modified') {
  const routes = new Map();
  function leaf(name, text) {
    const size = Buffer.byteLength(text);
    const sha = createHash('sha1').update('blob ' + size + '\0' + text).digest('hex');
    routes.set('/git/blobs/' + sha, { sha, size, encoding: 'base64', content: Buffer.from(text).toString('base64') });
    return { type: 'blob', mode: '100644', path: name, sha, size };
  }
  const moving = status === 'renamed' || status === 'copied';
  const adding = status === 'added';
  const deleting = status === 'removed';
  const old = leaf(moving ? previous : path, 'A\nB\nz\nü\nC\n');
  const next = leaf(path, 'A\nBB\nz\nü\nD\n');
  const src = { sha: left, truncated: false, tree: adding ? [] : [old] };
  const dst = { sha: right, truncated: false, tree: deleting ? [] : status === 'copied' ? [old, next] : [next] };
  const pull = { base: { sha: base }, head: { sha: head }, commits: 1, 'changed_files': 1,
    additions: adding ? 5 : deleting ? 0 : 2, deletions: deleting ? 5 : adding ? 0 : 2 };
  const patch = adding ? '@@ -0,0 +1,5 @@\n+A\n+BB\n+z\n+ü\n+D' :
    deleting ? '@@ -1,5 +0,0 @@\n-A\n-B\n-z\n-ü\n-C' :
    '@@ -1,2 +1,2 @@\n A\n-B\n+BB\n@@ -5 +5 @@ note\n-C\n+D\n';
  const file = { filename: path, status, sha: deleting ? old.sha : next.sha,
    'previous_filename': moving ? previous : undefined, additions: pull.additions, deletions: pull.deletions, patch };
  const diff = { 'merge_base_commit': { sha: mergeBase, commit: { tree: { sha: left } } },
    'base_commit': { sha: base }, 'total_commits': 1, files: [file], commits: [{ sha: head,
      parents: [{ sha: mergeBase }], commit: { tree: { sha: right }, message: 'Small change' } }] };
  routes.set('/compare/' + base + '...' + head + '?per_page=1', diff);
  routes.set('/git/trees/' + left + '?recursive=1', src);
  routes.set('/git/trees/' + right + '?recursive=1', dst);
  return { src, dst, pull, file, diff, old, next, blob: routes.get('/git/blobs/' + old.sha),
    run: () => collectDiff(route => { assert(routes.has(route)); return structuredClone(routes.get(route)); }, pull) };
}

test('reconstruct a complete change against the actual merge base, including adds, deletes and both names', async () => {
  for (const status of ['modified', 'renamed', 'copied', 'added', 'removed']) {
    const value = await fixture(status).run();
    const [file] = value.files;
    assert.equal(value.mergeBase, mergeBase);
    assert.equal(value.base, base);
    assert.equal(value.head, head);
    assert.equal(file.path, path);
    assert.equal(file.previous, ['renamed', 'copied'].includes(status) ? previous : undefined);
    assert.equal(file.before, status === 'added' ? '' : 'A\nB\nz\nü\nC\n');
    assert.equal(file.after, status === 'removed' ? '' : 'A\nBB\nz\nü\nD\n');
    if (status === 'modified') {
      assert.deepEqual(file.added, ['BB', 'D']);
      assert.deepEqual(file.removed, ['B', 'C']);
    }
  }
});

test('reject incomplete trees, unreported changes, altered blobs, malformed and truncated patches', async () => {
  for (const change of [
    f => { f.pull.commits = 2; },
    f => { f.pull.changed_files = 51; },
    f => { f.pull.additions++; },
    f => { f.diff.total_commits++; },
    f => { f.diff.commits[0].parents[0].sha = base; },
    f => { f.diff.commits[0].parents.push({ sha: base }); },
    f => { f.diff.truncated = true; },
    f => { f.src.truncated = true; },
    f => { delete f.dst.truncated; },
    f => { f.dst.tree.push({ ...f.next, path: 'site/new.md' }); },
    f => { f.src.tree.push({ ...f.old, path: 'site/removed.md' }); },
    f => { f.src.tree.push({ ...f.old }); },
    f => { f.next.mode = '120000'; },
    f => { f.next.mode = '100755'; },
    f => { f.next.size++; },
    f => { f.next.type = 'commit'; },
    f => { f.old.size = 9999999; },
    f => { f.blob.content = Buffer.from('Z\nB\nz\nü\nC\n').toString('base64'); },
    f => { f.file.previous_filename = previous; },
    f => { f.file.truncated = true; },
    f => { f.file.sha = head; },
    f => { delete f.file.patch; },
    f => { f.file.patch = f.file.patch.split('@@ -5')[0]; },
    f => { f.file.patch = f.file.patch.replace(' A', ' X'); },
    f => { f.file.patch = f.file.patch.replace('+5', '+4'); },
    f => { f.file.patch = f.file.patch.replace('+BB', '+BC'); },
    f => { f.file.patch += '+SECRET\n'; },
  ]) {
    const f = fixture();
    change(f);
    await assert.rejects(f.run(), undefined, String(change));
  }
});

test('reject a moved file whose source, destination or status cannot be reconciled', async () => {
  const f = fixture('renamed');
  f.file.previous_filename = 'docs/not-the-source.md';
  await assert.rejects(f.run());
  const copy = fixture('copied');
  copy.dst.tree.shift();
  await assert.rejects(copy.run());
  const unsafe = fixture('added');
  unsafe.file.filename = unsafe.next.path = 'docs/../other.md';
  await assert.rejects(unsafe.run());
});
