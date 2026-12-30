// Read-only evidence. Assemble a layer from the two immutable git trees.
// A PR's summarized paths, repository checkout and caller-provided patch
// are never substitutes for the files at its actual merge base and head.
import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';

const limit = 512 * 1024;
const sha = value => typeof value === 'string' && /^(?!0{40}$)[a-f0-9]{40}$/.test(value);
const pathOK = value => typeof value === 'string' && value.length <= 512 &&
  /^[a-zA-Z0-9@+._ /-]+$/.test(value) && value.split('/').every(p => p && p.trim() === p && p !== '.' && p !== '..');
const insist = ok => { if (!ok) throw new Error('Incomplete or ambiguous change evidence'); };
const blobId = text => createHash('sha1').update('blob ' + Buffer.byteLength(text) + '\0').update(text).digest('hex');

function leaves(tree, expected) {
  insist(sha(expected) && tree.sha === expected && tree.truncated === false && Array.isArray(tree.tree));
  const result = new Map();
  for (const entry of tree.tree) {
    if (entry.type === 'tree') continue;
    insist(entry.path && sha(entry.sha) && !result.has(entry.path));
    result.set(entry.path, entry);
  }
  return result;
}

function checkLeaf(entry) {
  insist(entry?.type === 'blob' && ['100644', '100755'].includes(entry.mode) &&
    Number.isSafeInteger(entry.size) && entry.size >= 0 && entry.size <= limit);
}

async function source(read, entry) {
  if (!entry) return '';
  const row = await read('/git/blobs/' + entry.sha);
  insist(row.sha === entry.sha && row.encoding === 'base64' && row.size === entry.size &&
    typeof row.content === 'string' && row.content.length <= 2 * limit);
  const bytes = Buffer.from(row.content, 'base64');
  const text = bytes.toString('utf8');
  insist(bytes.length === entry.size && bytes.equals(Buffer.from(text)) && !text.includes('\0') &&
    blobId(text) === entry.sha && (!text || text.endsWith('\n')));
  return text;
}

// Apply the complete GitHub hunk stream in memory. Verify context and
// offsets, counts and the resulting blob. Partial patches, binary files,
// ambiguous encodings and unsupported diff formats go to manual review.
function reconstruct(file, before, target) {
  insist(typeof file.patch === 'string' && file.patch && file.patch.length <= 2 * limit &&
    !file.patch.includes('\0') && !file.patch.includes('\r'));
  const input = before ? before.slice(0, -1).split('\n') : [];
  const output = [];
  const added = [];
  const removed = [];
  const lines = file.patch.split('\n');
  if (lines.at(-1) === '') lines.pop();
  let cursor = 0;
  let i = 0;
  while (i < lines.length) {
    const header = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@(?: .*)?$/.exec(lines[i++]);
    insist(header);
    const from = Number(header[1]) - (header[2] === '0' ? 0 : 1);
    const to = Number(header[3]) - (header[4] === '0' ? 0 : 1);
    insist(from >= cursor && from <= input.length);
    while (cursor < from) output.push(input[cursor++]);
    insist(output.length === to);
    while (i < lines.length && !lines[i].startsWith('@@ ')) {
      const row = lines[i++];
      const value = row.slice(1);
      insist(['+', '-', ' '].includes(row[0]));
      if (row[0] !== '+') insist(input[cursor++] === value);
      if (row[0] !== '-') output.push(value);
      if (row[0] === '+') added.push(value);
      if (row[0] === '-') removed.push(value);
    }
    insist(cursor - from === Number(header[2] ?? 1) && output.length - to === Number(header[4] ?? 1));
  }
  while (cursor < input.length) output.push(input[cursor++]);
  const after = output.length ? output.join('\n') + '\n' : '';
  insist(added.length === file.additions && removed.length === file.deletions &&
    added.length + removed.length > 0 && (target ?
      blobId(after) === target.sha && Buffer.byteLength(after) === target.size : after === ''));
  return { before, after, added, removed };
}

export async function collectDiff(read, pull) {
  const base = pull.base.sha;
  const head = pull.head.sha;
  insist(sha(base) && sha(head) && head !== base && pull.commits === 1 &&
    Number.isSafeInteger(pull.changed_files) && pull.changed_files > 0 && pull.changed_files <= 50);
  const comparison = await read('/compare/' + base + '...' + head + '?per_page=1');
  const { files, commits, 'merge_base_commit': parent } = comparison;
  insist(comparison.base_commit?.sha === base && sha(parent?.sha) && comparison.total_commits === 1 &&
    commits?.length === 1 && commits[0].sha === head && commits[0].parents?.length === 1 &&
    commits[0].parents[0].sha === parent.sha && typeof commits[0].commit.message === 'string' &&
    Array.isArray(files) && files.length === pull.changed_files && !comparison.truncated);
  const [left, right] = await Promise.all([parent, commits[0]].map(async commit => {
    const id = commit.commit.tree.sha;
    insist(sha(id));
    return leaves(await read('/git/trees/' + id + '?recursive=1'), id);
  }));
  const changed = new Set([...left.keys(), ...right.keys()]);
  for (const path of changed) {
    const a = left.get(path);
    const b = right.get(path);
    if (a?.sha === b?.sha && a?.mode === b?.mode && a?.type === b?.type) changed.delete(path);
  }
  let size = 0;
  const plan = files.map(file => {
    const { filename: path, 'previous_filename': previous, status } = file;
    const moved = ['copied', 'renamed'].includes(status);
    insist(!file.truncated && pathOK(path) && changed.delete(path) &&
      (moved ? pathOK(previous) && previous !== path : !previous && ['added', 'removed', 'modified'].includes(status)));
    if (status === 'renamed') insist(!right.has(previous) && changed.delete(previous));
    if (status === 'copied') insist(right.get(previous)?.sha === left.get(previous)?.sha);
    const a = left.get(previous || path);
    const b = right.get(path);
    insist(Boolean(a) === (status !== 'added') && Boolean(b) === (status !== 'removed') &&
      (!moved || !left.has(path)) && file.sha === (b || a).sha);
    if (a) checkLeaf(a);
    if (b) checkLeaf(b);
    if (b) insist(b.mode === (a?.mode || '100644'));
    size += (a?.size || 0) + (b?.size || 0);
    return { file, path, previous, status, a, b };
  });
  insist(!changed.size && size <= 2 * 1024 * 1024 &&
    files.reduce((n, f) => n + f.additions, 0) === pull.additions &&
    files.reduce((n, f) => n + f.deletions, 0) === pull.deletions);
  const inspected = [];
  for (let i = 0; i < plan.length; i += 4) {
    const page = await Promise.all(plan.slice(i, i + 4).map(async ({ file, path, previous, status, a, b }) => ({
      path, previous, status, oldId: a?.sha, newId: b?.sha,
      ...reconstruct(file, await source(read, a), b),
    })));
    inspected.push(...page);
  }
  return { base, head, mergeBase: parent.sha, message: commits[0].commit.message, files: inspected };
}
