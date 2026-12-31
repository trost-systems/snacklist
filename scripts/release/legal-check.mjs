#!/usr/bin/env node
// Run the classifier from a trusted, protected checkout.
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import process from 'node:process';
import { Buffer } from 'node:buffer';

// A. A name pattern cannot identify every section 4.6 SDK. Only admit known
// non-SDK registry identities. Unknown names, scopes, aliases and case variants
// require review, including when nested under another package.
const eligible = new Set(['npm:ws', 'npm:lodash', 'npm:semver', 'npm:parse5', 'jsr:@std/assert']);
function licensed(name, from, to) {
  return eligible.has(name) && typeof from.license === 'string' &&
    from.license.trim() !== '' && from.license === to.license;
}

const version = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
function bump(from, to) {
  const a = typeof from === 'string' && version.exec(from);
  const b = typeof to === 'string' && version.exec(to);
  if (!a || !b || a[1] !== b[1]) return false;
  return BigInt(a[2]) < BigInt(b[2]) || (a[2] === b[2] && BigInt(a[3]) < BigInt(b[3]));
}

function json(text) {
  const data = JSON.parse(text);
  // Reject duplicate keys and ambiguous spellings, allowing JSON whitespace.
  if (JSON.stringify(data) !== text.replace(/("(?:[^"\\]|\\.)*")|\s+/g, '$1')) throw new Error('ambiguous JSON');
  return data;
}

// Preserve key order, including package.json conditional exports.
function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }

function record(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function sri(value) {
  if (typeof value !== 'string') return false;
  const match = /^sha(256|384|512)-([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) return false;
  const bytes = Buffer.from(match[2], 'base64');
  return bytes.length * 8 === Number(match[1]) && bytes.toString('base64') === match[2];
}

function validVersion(value) {
  return typeof value === 'string' && version.test(value);
}

function validDependencies(pkg) {
  for (const field of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies']) {
    if (!(field in pkg)) continue;
    if (!record(pkg[field])) return false;
    for (const spec of Object.values(pkg[field])) {
      if (typeof spec !== 'string' || !validVersion(spec.replace(/^(?:[~^]|[<>]=?)/, ''))) return false;
    }
  }
  return true;
}

const npmEntry = /^(?:node_modules\/(?:@[\w.-]+\/)?[\w.-]+\/)*node_modules\/((?:@[\w.-]+\/)?[\w.-]+)$/;
function validNpm(lock) {
  if (![2, 3].includes(lock.lockfileVersion) || !record(lock.packages) || !record(lock.packages[''])) return false;
  // A second legacy dependency tree could disagree with the packages map.
  if ('dependencies' in lock || 'integrity' in lock || ('version' in lock && !validVersion(lock.version))) return false;
  for (const [key, pkg] of Object.entries(lock.packages)) {
    if (!record(pkg) || (key && !npmEntry.test(key)) || !validDependencies(pkg)) return false;
    if ((key || 'version' in pkg) && !validVersion(pkg.version)) return false;
    if ('integrity' in pkg && !sri(pkg.integrity)) return false;
  }
  return true;
}

// Direct manifest edits require matching root specs and actual upgraded
// packages in the sibling lock. Never infer a licence from the manifest.
function directBump(a, b, oldLock, newLock) {
  if (!validDependencies(a) || !validDependencies(b)) return false;
  for (const field of ['dependencies', 'devDependencies', 'optionalDependencies']) {
    for (const [name, old] of Object.entries(a[field] ?? {})) {
      const next = b[field]?.[name];
      if (old === next) continue;
      const key = 'node_modules/' + name;
      const from = oldLock[key];
      const to = newLock[key];
      if (oldLock[''][field][name] !== old || newLock[''][field][name] !== next ||
          !licensed('npm:' + name, from, to) || !bump(from.version, to.version) ||
          !['', '^', '~'].some(prefix => old === prefix + from.version && next === prefix + to.version)) return false;
      a[field][name] = next;
    }
  }
  return same(a, b);
}

function npmBump(a, b) {
  if (!validNpm(a) || !validNpm(b)) return false;
  if (!directBump(a.packages[''], b.packages[''], a.packages, b.packages)) return false;
  let changed = false;
  for (const [key, from] of Object.entries(a.packages)) {
    const to = b.packages[key];
    if (!key || same(from, to)) continue;
    const name = npmEntry.exec(key)?.[1];
    if (!name ||
        'name' in from || 'link' in from || !licensed('npm:' + name, from, to) ||
        !bump(from.version, to.version)) return false;
    const tarball = version => 'https://registry.npmjs.org/' + name + '/-/' + name.split('/').at(-1) + '-' + version + '.tgz';
    if (from.resolved !== tarball(from.version) || to.resolved !== tarball(to.version)) return false;
    from.resolved = to.resolved;
    if ('integrity' in from && 'integrity' in to) from.integrity = to.integrity;
    from.version = to.version;
    changed = true;
  }
  return changed && same(a, b);
}

const denoPin = /^((?:@[\w.-]+\/)?[\w.-]+)@([\d.]+)$/;
function validDeno(lock) {
  if (lock.version !== '5' || !record(lock.specifiers)) return false;
  for (const [key, value] of Object.entries(lock.specifiers)) {
    const spec = /^(npm|jsr):((?:@[\w.-]+\/)?[\w.-]+)@[~^]?\d+(?:\.\d+){0,2}$/.exec(key);
    if (!spec || !validVersion(value) || !record(lock[spec[1]]?.[spec[2] + '@' + value])) return false;
  }
  const dependencies = pkg => !('dependencies' in pkg) ||
    (Array.isArray(pkg.dependencies) && pkg.dependencies.every(d => typeof d === 'string' && d.length > 0));
  if ('workspace' in lock && (!record(lock.workspace) || !dependencies(lock.workspace))) return false;
  for (const registry of ['npm', 'jsr']) {
    if (!(registry in lock)) continue;
    if (!record(lock[registry])) return false;
    for (const [key, pkg] of Object.entries(lock[registry])) {
      if (!validVersion(denoPin.exec(key)?.[2]) || !record(pkg) || !dependencies(pkg)) return false;
      if ('license' in pkg && typeof pkg.license !== 'string') return false;
      if (typeof pkg.integrity !== 'string' ||
          !(registry === 'npm' ? sri(pkg.integrity) : /^[a-f0-9]{64}$/.test(pkg.integrity))) return false;
    }
  }
  return true;
}

// Deno includes the version in the package key. Only rewrite exact
// references to the same upgraded package, never arbitrary strings.
function denoBump(a, b) {
  if (!validDeno(a) || !validDeno(b)) return false;
  const upgrade = (old, next) => {
    const from = denoPin.exec(old);
    const to = denoPin.exec(next);
    return from && to && from[1] === to[1] && bump(from[2], to[2]);
  };
  const replacements = new Map();
  for (const registry of ['npm', 'jsr']) {
    if (!a[registry]) continue;
    const keys = Object.keys(b[registry]);
    if (keys.length !== Object.keys(a[registry]).length) return false;
    a[registry] = Object.fromEntries(Object.entries(a[registry]).map(([key, pkg], i) => {
      const next = keys[i];
      if (key === next) return [key, pkg];
      if ('name' in pkg || !upgrade(key, next) || !licensed(registry + ':' + denoPin.exec(key)[1], pkg, b[registry][next])) throw new Error('unknown Deno pin');
      replacements.set(registry + ':' + key, registry + ':' + next);
      return [next, { ...pkg, integrity: b[registry][next].integrity }];
    }));
  }
  const replace = key => replacements.get(key) ?? key;
  if (a.specifiers) {
    if (Object.keys(a.specifiers).length !== Object.keys(b.specifiers).length) return false;
    a.specifiers = Object.fromEntries(Object.entries(a.specifiers).map(([key, value]) => {
      const name = key.slice(0, key.lastIndexOf('@') + 1);
      const next = replacements.get(name + value);
      return [replace(key), next ? next.slice(name.length) : value];
    }));
  }
  if (a.workspace?.dependencies) a.workspace.dependencies = a.workspace.dependencies.map(replace);
  return replacements.size > 0 && same(a, b);
}

// B. Only trust ancestry on a locally supplied ref for this action repository.
// Never fetch a URL or run code supplied by the workflow.
function forward(action, old, next) {
  const repo = action.split('/').slice(0, 2).join('/');
  const tip = text(run(['show-ref', '--verify', '--hash', 'refs/legal-actions/' + repo])).trim();
  for (const sha of [old, next]) {
    if (text(run(['cat-file', '-t', sha])).trim() !== 'commit') return false;
  }
  run(['merge-base', '--is-ancestor', old, next]);
  run(['merge-base', '--is-ancestor', next, tip]);
  return true;
}

function actionBump(before, after) {
  // js-yaml tolerates tabs and omitted flow entries. Reject even lookalikes
  // in scalar text rather than trying to infer YAML quoting or indentation.
  for (const source of [before, after]) {
    if (source.includes('\t') || /[\[{,](?:\s|#[^\n]*\n)*,/.test(source)) return false;
  }
  const yaml = createRequire(import.meta.url)('../../site/node_modules/js-yaml');
  const parse = source => yaml.safeLoad(source, {
    schema: yaml.FAILSAFE_SCHEMA,
    onWarning(error) { throw error; },
    listener(event, state) {
      if (event === 'close' && (state.anchor || state.tag === 'tag:yaml.org,2002:merge')) throw new Error('ambiguous workflow');
    },
  });
  const a = parse(before);
  const b = parse(after);
  if (!a.jobs || Array.isArray(a.jobs) || typeof a.jobs !== 'object') return false;
  const pin = /^([\w-]+\/[\w.-]+(?:\/[\w.-]+)*)@([a-fA-F0-9]{40})$/;
  let expected = before;
  for (const [job, value] of Object.entries(a.jobs)) {
    if (!Array.isArray(value.steps)) continue;
    for (const [i, step] of value.steps.entries()) {
      const replacement = b.jobs[job].steps[i].uses;
      if (step.uses === replacement) continue;
      if (typeof step.uses !== 'string' || typeof replacement !== 'string' || 'run' in step) return false;
      const from = pin.exec(step.uses);
      const to = pin.exec(replacement);
      if (!from || !to || from[1] !== to[1] || from[2].toLowerCase() === to[2].toLowerCase() ||
          !forward(from[1], from[2], to[2])) return false;
      expected = expected.replace(step.uses, replacement);
      step.uses = replacement;
    }
  }
  // Also compare the source to exclude hidden edits in comments or formatting.
  return expected === after && same(a, b);
}

function allowed(path, before, after, changes) {
  if (!before || !after || before === after || /[\0\r\u2028\u2029]/.test(before + after)) return false;
  if (/^\.github\/workflows\/[^/]+\.ya?ml$/.test(path)) return actionBump(before, after);
  const file = path.split('/').at(-1);
  if (!['package.json', 'package-lock.json', 'npm-shrinkwrap.json', 'deno.lock'].includes(file)) return false;
  const a = json(before);
  const b = json(after);
  if (same(a, b)) return false;
  if (file === 'deno.lock') return denoBump(a, b);
  if (file !== 'package.json') return npmBump(a, b);
  const sibling = path.slice(0, -file.length) + 'package-lock.json';
  const locks = changes.filter(change => change.paths?.[0] === sibling);
  if (locks.length !== 1) return false;
  return directBump(a, b, json(locks[0].before).packages, json(locks[0].after).packages);
}

// Verify every hunk's declared line counts; an incomplete patch must never pass.
function completePatch(patch) {
  if (!patch || !patch.startsWith('diff --git ')) return false;
  if (!patch.endsWith('\n') && !patch.endsWith('\n\\ No newline at end of file')) return false;
  if (patch.includes('\0') || /^(?:Binary files |GIT binary patch|old mode |new mode |new file mode |deleted file mode |[+-]Subproject commit |(?:index .*|.*mode) 1[26]0000$)/m.test(patch)) return false;
  const lines = patch.split('\n');
  let hunks = 0;
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i].startsWith('@@')) continue;
    const match = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(lines[i]);
    if (!match) return false;
    hunks++;
    let before = Number(match[2] ?? 1);
    let after = Number(match[4] ?? 1);
    while (i + 1 < lines.length && !lines[i + 1].startsWith('@@') && !lines[i + 1].startsWith('diff --git ')) {
      const line = lines[++i];
      if (line.startsWith('\\')) {
        if (line !== '\\ No newline at end of file' || !/^[ +\-]/.test(lines[i - 1])) return false;
        continue;
      }
      if (line.startsWith('-')) before--;
      else if (line.startsWith('+')) after--;
      else if (line.startsWith(' ')) { before--; after--; }
      else if (line === '' && i === lines.length - 1) break;
      else return false;
      if (before < 0 || after < 0) return false;
    }
    if (before !== 0 || after !== 0) return false;
  }
  return hunks > 0;
}

const reminders = [
  'Section 4.8: check PR description, commits and changelog claims; review combined release notes before publication.',
  'Section 4.9: check labels, branch and unresolved Legal asks or reviews; recheck labels and description immediately before merge.',
  'Sections 4.4, 4.5 and 4.10: check manual switches, production SQL/configuration and external publication separately.',
];

export function classify(changes) {
  try {
    return inspect(changes);
  } catch {
    return { decision: 'ask_legal', reasons: [{ path: null, trigger: 'invalid changes' }], reminders };
  }
}

function inspect(changes) {
  if (!Array.isArray(changes)) throw new Error('expected file list');
  const reasons = [];
  if (!changes.length) reasons.push({ path: null, trigger: 'no changes to inspect' });
  for (const { paths, status, patch, before, after, undecidable } of changes) {
    const path = paths?.at(-1);
    let trigger = undecidable;
    if (!trigger) {
      if (!path || paths.length !== 1 || status !== 'M') {
        trigger = 'only edits to existing files can qualify';
      } else if (typeof patch !== 'string' || !completePatch(patch) || typeof before !== 'string' || typeof after !== 'string') {
        trigger = 'missing, incomplete or uninspectable change';
      } else {
        try {
          if (allowed(path, before, after, changes)) continue;
          trigger = 'outside the dependency and action ref exceptions';
        } catch { trigger = 'cannot verify both file versions'; }
      }
    }
    reasons.push({ path, trigger });
  }
  return { decision: reasons.length ? 'ask_legal' : 'no_legal_review_needed', reasons, reminders };
}

function run(args, input) {
  const p = spawnSync('git', args, { input, maxBuffer: 64 * 1024 * 1024 });
  if (p.error || p.status !== 0) throw new Error(`git ${args[0]} failed: ${p.error?.message || p.stderr.toString().trim()}`);
  return p.stdout;
}
function text(buffer) { return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(buffer); }
function patchId(patch) {
  if (!patch.length) return null;
  return text(run(['patch-id', '--stable'], patch)).trim().split(/\s+/)[0] || null;
}
function collect(base, head) {
  const mergeBase = text(run(['merge-base', base, head || 'HEAD'])).trim();
  const range = head ? [mergeBase, head] : [mergeBase];
  const args = ['diff', '--unified=3', '--no-ext-diff', '--no-textconv', '--ignore-submodules=none', '--find-renames', '--find-copies', '--find-copies-harder', ...range];
  const entries = text(run([...args, '--name-status', '-z', '--'])).split('\0');
  const changes = [];
  for (let i = 0; i < entries.length - 1;) {
    const status = entries[i++];
    if (!/^[ACDMRTUXB]/.test(status)) throw new Error('unrecognized diff status');
    const paths = [entries[i++]];
    if (/^[RC]/.test(status)) paths.push(entries[i++]);
    if (paths.some(p => !p)) throw new Error('incomplete file list');
    changes.push({ paths, status });
  }
  if (!head) {
    for (const path of text(run(['ls-files', '--others', '--exclude-standard', '-z'])).split('\0').filter(Boolean)) changes.push({ paths: [path], status: 'untracked' });
  }
  const extraPatches = [];
  for (const change of changes) {
    try {
      let patch;
      let bytes;
      if (change.status === 'untracked') {
        if (!lstatSync(change.paths[0]).isFile()) throw new Error('not a regular file');
        bytes = readFileSync(change.paths[0]);
        if (bytes.includes(0)) throw new Error('binary file');
        const content = text(bytes);
        const contentLines = content === '' ? [] : content.replace(/\n$/, '').split('\n');
        patch = Buffer.from(`diff --git a/${change.paths[0]} b/${change.paths[0]}\n--- /dev/null\n+++ b/${change.paths[0]}\n@@ -0,0 +1,${contentLines.length} @@\n${contentLines.map(l => '+' + l).join('\n')}\n`);
        change.sha256 = createHash('sha256').update(bytes).digest('hex');
        extraPatches.push(patch);
      } else {
        patch = run(['--literal-pathspecs', ...args, '--', ...change.paths]);
        if (!patch.length) throw new Error('missing patch');
        const path = change.paths.at(-1);
        if (change.status.startsWith('D')) bytes = run(['show', `${mergeBase}:${change.paths[0]}`]);
        else if (head) bytes = run(['show', `${head}:${path}`]);
        else bytes = readFileSync(path);
        if (bytes.includes(0)) throw new Error('binary file');
        text(bytes);
        change.sha256 = createHash('sha256').update(bytes).digest('hex');
      }
      change.patch = text(patch);
      if (change.status === 'M') {
        change.before = text(run(['cat-file', 'blob', `${mergeBase}:${change.paths[0]}`]));
        change.after = text(bytes);
      }
      change.patch_id = patchId(patch);
      if (!change.patch_id && !/^(?:similarity index|rename from|rename to|old mode|new mode)/m.test(change.patch)) throw new Error('missing patch-id');
    } catch (error) { change.undecidable = `cannot inspect file: ${error.message}`; }
  }
  const allPatch = run([...args, '--']);
  return { changes, merge_base: mergeBase, patch_id: patchId(Buffer.concat([allPatch, ...extraPatches])) };
}
function main(argv) {
  let base = 'origin/main';
  let head;
  let json = false;
  let hashes = false;
  try {
    for (let i = 0; i < argv.length; i++) {
      if (argv[i] === '--json') json = true;
      else if (argv[i] === '--hash-table') hashes = true;
      else if (argv[i] === '--base' || argv[i] === '--head') {
        const flag = argv[i]; const value = argv[++i];
        if (!value || value.startsWith('--')) throw new Error(`missing value for ${flag}`);
        if (flag === '--base') base = value; else head = value;
      } else throw new Error(`unknown argument: ${argv[i]}`);
    }
    const data = collect(base, head);
    const result = { ...classify(data.changes), 'merge_base': data.merge_base, 'patch_id': data.patch_id };
    if (hashes || result.decision === 'ask_legal') result.files = data.changes.map(({ paths, status, sha256, patch_id, undecidable }) => ({ paths, status, sha256: sha256 || null, patch_id: patch_id || null, ...(undecidable ? { error: undecidable } : {}) }));
    console.log(json ? JSON.stringify(result, null, 2) : `${result.decision}\n${result.reasons.map(r => `${r.path}: ${r.trigger}`).join('\n')}\n${result.reminders.map(r => `Reminder: ${r}`).join('\n')}${result.files ? `\n${JSON.stringify(result.files, null, 2)}\nwhole patch-id: ${result.patch_id || 'unavailable'}` : ''}`);
    return result.decision === 'ask_legal' ? 2 : 0;
  } catch (error) {
    const result = { decision: 'ask_legal', reasons: [{ trigger: error.message }] };
    console.log(json ? JSON.stringify(result, null, 2) : `ask_legal\n${error.message}`);
    return 2;
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main(process.argv.slice(2));
