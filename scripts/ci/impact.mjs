// Conservative shortcuts for edits that cannot change an interaction.
// This file never evaluates a changed program. Invalid Git input, a new
// app file, changed API, ICU message or unknown path retains the complete suite.
import { execFileSync, spawnSync } from 'node:child_process';
import { posix } from 'node:path';
import { pathToFileURL } from 'node:url';
import process from 'node:process';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024,
  stdio: ['ignore', 'pipe', 'pipe'] });
const plain = /^(?:hint(?:StoreOrder|AddStore|Dictation|Assistant|Siri|AddHousehold|OwnHousehold|SecondHousehold)|tip[A-Z][a-zA-Z0-9]*)Body$/;
const sensitive = /(?:purchase|premium|household|consent|legal|sharing|privacy|price|subscription|invite|access|account|terms|security|login|auth|token|payment|session|sync|repository|remote|membership|permission|entitlement)/i;
const copy = /^app\/l10n\/app_(?:de|en)\.arb$/;
const generated = /^app\/lib\/l10n\/app_localizations(?:_(?:de|en))?\.dart$/;
const safeDart = /^app\/lib\/(?:list|log|trip|tips|more|guides)\/[\w/-]+\.dart$/;
const text = v => typeof v === 'string' && v.trim().length > 8 && v.length <= 280 &&
  !/[<>{}\p{C}]/u.test(v) && !v.includes('://');

export function editorial(previous, current, referenced) {
  const values = [];
  const before = JSON.parse(previous);
  const after = JSON.parse(current);
  if (!before || !after || Object.keys(before).length !== Object.keys(after).length) return false;
  for (const k of Object.keys(before)) {
    if (!Object.hasOwn(after, k)) return false;
    const a = before[k];
    const b = after[k];
    if (JSON.stringify(a) === JSON.stringify(b)) continue;
    if (!plain.test(k) || sensitive.test(k) || !text(a) || !text(b) || sensitive.test(a) || sensitive.test(b) ||
        b.length > a.length * 1.2 + 5 || before['@' + k]?.placeholders) return false;
    values.push(a, b, k);
  }
  return values.length > 0 && values.length <= 18 && !referenced(values);
}

export function onlyDocumentation(a, b) {
  if ([a, b].some(value => /"""|'''|\/\*|\*\/|^\s*\/\/[^\n]*(?:@dart|ignore:|ignore_for_file|coverage:|dart format|ast-grep)/m.test(value))) return false;
  const code = src => src.split('\n').filter(l => !/^\s*(?:\/\/.*)?$/.test(l)).join('\n');
  return code(a).length > 0 && code(a) === code(b);
}

// Only a single, fresh local name in a straight-line block. Check the
// complete old and new sources. A field, method, label, pattern, string,
// shadowed name, changed expression or another changed file disqualifies it.
export function localRename(a, b) {
  if ([a, b].some(v => !v || v.length > 128000 || /"{3}|'{3}|\/\*|\*\/|^\s*\/\/[^\n]*@dart/m.test(v))) return false;
  const before = a.split('\n');
  const after = b.split('\n');
  if (before.length !== after.length) return false;
  const first = before.findIndex((line, i) => line !== after[i]);
  if (first < 1 || !/\) (?:async )?\{$/.test(before[first - 1])) return false;
  const declaration = /^ {2,}final ([a-z][A-Za-z0-9]*) = .+;$/;
  const from = declaration.exec(before[first])?.[1];
  const to = declaration.exec(after[first])?.[1];
  if (!from || !to || from === to || sensitive.test(from) || sensitive.test(to)) return false;
  const word = /[a-zA-Z_$][a-zA-Z0-9_$]*/g;
  const has = (lines, name) => lines.some(l => !/^\s*\/\//.test(l) && l.match(word)?.includes(name));
  if (has(before, to) || has(after, from)) return false;
  const last = before.findLastIndex((line, i) => line !== after[i]);
  if (first === last || last - first > 10) return false;
  const section = before.slice(first, last + 1).join('\n');
  if (/[{}'"`:#$\\]|\/\/|[^\x20-\x7e\n]/.test(section)) return false;
  for (const match of section.matchAll(word)) {
    if (match[0] === from && section.slice(0, match.index).trimEnd().endsWith('.')) return false;
  }
  return section.replace(word, name => name === from ? to : name) === after.slice(first, last + 1).join('\n');
}

export function select(files, read, referenced) {
  if (!files.length || files.length > 12) return 'full';
  if (files.some(p => copy.test(p)) && files.every(p => generated.test(p) || copy.test(p))) {
    const safe = files.filter(p => copy.test(p)).every(p => editorial(read('before', p), read('after', p), referenced));
    if (safe) return 'copy';
  }
  if (files.length === 1 && safeDart.test(files[0]) && !sensitive.test(files[0]) &&
      localRename(read('before', files[0]), read('after', files[0]))) return 'local-rename';
  if (files.every(p => safeDart.test(p) && !sensitive.test(p) && onlyDocumentation(read('before', p), read('after', p)))) {
    return 'documentation';
  }
  return 'full';
}

// Show which packages import a changed file before using this graph to
// reduce coverage. Dynamic route and backend edges are not inferred.
export function affected(graph, changed) {
  const incoming = new Map();
  for (const [file, deps] of graph) {
    for (const dep of deps) {
      if (!incoming.has(dep)) incoming.set(dep, new Set());
      incoming.get(dep).add(file);
    }
  }
  const seen = new Set(changed);
  for (const path of seen) {
    for (const parent of incoming.get(path) || []) seen.add(parent);
  }
  return [...seen].sort();
}

function report(head, paths) {
  const graph = new Map();
  const lines = git('grep', '-H', '--no-heading', '-E', '^(import|export|part) ', head,
    '--', 'app/lib/*.dart', 'app/test/*.dart').split('\n');
  for (const line of lines) {
    const match = /^(?:[a-f0-9]{40}:)?(app\/[\w/.-]+\.dart):(?:import|export|part) ['"]([^'"]+)['"]/.exec(line);
    if (!match) continue;
    const [, file, spec] = match;
    const target = spec.startsWith('package:family_groceries/') ? 'app/lib/' + spec.split('/').slice(1).join('/') :
      !spec.includes(':') ? posix.normalize(posix.join(posix.dirname(file), spec)) : null;
    if (!target) continue;
    if (!graph.has(file)) graph.set(file, new Set());
    graph.get(file).add(target);
  }
  const found = affected(graph, paths);
  return found.filter(path => path.startsWith('app/test/') && path.endsWith('_test.dart')).length;
}
const ledger = 'releases/releases.json';
const pending = 'releases/changelog/pending.json';

// The site, lint and Deno jobs check this data. Authorizing the release
// and matching it to the live stores remain separate guard decisions.
async function publicRecord(before, after, files, read) {
  if (!files.every(p => p === ledger || p === pending ||
      /^releases\/changelog\/\d+\.\d+\.\d+\.(json|override\.md)$/.test(p))) return false;
  // Only load the schema for a data-only diff. A changed validator itself
  // must never decide whether to skip tests.
  const { parseRecord, parsePending } = await import('../../site/releases.mjs');
  const base = parseRecord(read('before', ledger));
  const next = parseRecord(read('after', ledger));
  const extra = next.releases.slice(base.releases.length);
  if (!extra.length || extra.length > 2 || extra.some(r => r.channel !== 'public' ||
      !r.stores.app_store || !r.stores.play || !r.stores.web)) return false;
  const prefix = { ...next, releases: next.releases.slice(0, base.releases.length) };
  if (JSON.stringify(prefix) !== JSON.stringify(base)) return false;
  const retired = extra.flatMap(r => ['.json', '.override.md'].map(s => 'releases/changelog/' + r.version + s));
  const rows = git('diff', '--raw', '--no-renames', before, after).trimEnd().split('\n');
  return rows.length === files.length && rows.every(row => {
    const [meta, path] = row.split('\t');
    const [old, mode, , , status] = meta.slice(1).split(' ');
    const modified = status === 'M' && old === '100644' && mode === '100644';
    if (path === ledger) return modified;
    if (path === pending) {
      if (!modified && !(status === 'A' && mode === '100644')) return false;
      parsePending(read('after', pending));
      return true;
    }
    return retired.includes(path) && old === '100644' && status === 'D';
  });
}

// The feature map is prose. The recipes, CLI, helpers and other skills
// are executable inputs. Admit only edits to existing regular text files
// directly in this directory, inspecting both commits and no working files.
const featureRoot = '.cursor/skills/verify-snacklist/features/';
function featureNotes(before, after, files, read) {
  const paths = files.filter(p => p.startsWith(featureRoot));
  if (!paths.length || files.length > 12 || files.includes(ledger)) return false;
  const raw = git('diff', '--raw', '--no-renames', '-z', before, after, '--', featureRoot).split('\0');
  if (raw.length !== 2 * paths.length + 1 || raw.at(-1) !== '') return false;
  return paths.every((path, i) => {
    if (!/^(?:FEATURES-FOR-WRITERS|[a-z][a-z0-9-]*)\.md$/.test(path.slice(featureRoot.length)) ||
        raw[2 * i + 1] !== path || !/^:100644 100644 [0-9a-f]+ [0-9a-f]+ M$/.test(raw[2 * i])) return false;
    return ['before', 'after'].every(side => {
      const text = read(side, path);
      return text.length <= 512 * 1024 && text.trim().length > 0 &&
        !/[\p{Cc}\p{Cf}\uFFFD]/u.test(text.replace(/[\n\r\t]/g, ''));
    });
  });
}

export async function impact(base, head, notesOnly = false) {
  const ref = value => git('rev-parse', '--verify', '--end-of-options', value + '^{commit}').trim();
  const before = ref(base);
  const after = ref(head);
  const files = git('diff', '--name-only', '--no-renames', '-z', before, after).split('\0').filter(Boolean);
  const read = (side, path) => git('show', (side === 'before' ? before : after) + ':' + path);
  const notes = featureNotes(before, after, files, read);
  if (notesOnly) return notes ? 'feature-notes' : 'full';
  if (files.includes(ledger)) return await publicRecord(before, after, files, read) ? 'public-record' : 'full';
  const referenced = values => {
    const result = spawnSync('git', ['grep', '-q', '-F', ...values.flatMap(v => ['-e', v]), after, '--', 'e2e/tests']);
    return result.status !== 1;
  };
  const decision = select(notes ? files.filter(p => !p.startsWith(featureRoot)) : files, read, referenced);
  if (decision === 'full' && files.some(p => safeDart.test(p))) {
    const count = report(after, files);
    console.error('Dart import graph identifies ' + count + ' dependent tests. Full coverage retained.');
  }
  return decision;
}
// Node resolves linked checkout paths (including /var on macOS) when
// assigning import.meta.url. Keep the URL fallback for older Node versions.
if (import.meta.main || (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)) {
  try { console.log(await impact(process.argv[2], process.argv[3], process.argv[4] === '--feature-notes')); }
  catch { console.log('full'); }
}
