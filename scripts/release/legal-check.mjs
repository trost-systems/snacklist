#!/usr/bin/env node
// Run the classifier and its imported policy from a trusted, protected checkout.
import { matchesLegalPath } from './legal-paths.mjs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual as same } from 'node:util';
import process from 'node:process';
import { Buffer } from 'node:buffer';

// A. Change only known version fields in a copy of the base. The entire result
// must match the head, including package identities, sources and licences.
function bump(from, to, { range = false, pub = false } = {}) {
  const version = /^([~^]?)(\d+)\.(\d+)\.(\d+)(?:\+(\d+))?$/;
  const a = typeof from === 'string' && version.exec(from);
  const b = typeof to === 'string' && version.exec(to);
  if (!a || !b || a[1] !== b[1] || (!range && a[1]) || (!pub && (a[5] || b[5]))) return false;
  for (let i = 2; i <= 5; i++) {
    const old = BigInt(a[i] ?? -1);
    const next = BigInt(b[i] ?? -1);
    if (old !== next) return old < next;
  }
  return false;
}

function json(text) {
  const data = JSON.parse(text);
  // Reject duplicate keys and ambiguous spellings, allowing JSON whitespace.
  if (JSON.stringify(data) !== text.replace(/("(?:[^"\\]|\\.)*")|\s+/g, '$1')) throw new Error('ambiguous JSON');
  return data;
}

function integrity(old, next) {
  const digest = /^(?:sha512-[A-Za-z0-9+/]{86}==|sha256-[A-Za-z0-9+/]{43}=|[a-f0-9]{64})$/;
  return typeof old === 'string' && typeof next === 'string' && old.length === next.length &&
    digest.test(old) && digest.test(next);
}

function npmBump(file, a, b) {
  const manifest = file === 'package.json';
  for (const [key, from] of Object.entries(manifest ? { '': a } : a.packages)) {
    const to = manifest ? b : b.packages[key];
    if (same(from, to)) continue;
    if (key && from.version !== to.version) {
      const name = key.split('node_modules/').at(-1);
      if (!key.startsWith('node_modules/') || from.name || from.link || !bump(from.version, to.version)) return false;
      const tarball = version => 'https://registry.npmjs.org/' + name + '/-/' + name.split('/').at(-1) + '-' + version + '.tgz';
      if (from.resolved !== undefined) {
        if (from.resolved !== tarball(from.version)) return false;
        from.resolved = tarball(to.version);
      }
      if (integrity(from.integrity, to.integrity)) from.integrity = to.integrity;
      from.version = to.version;
    }
    for (const field of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies']) {
      for (const [name, old] of Object.entries(from[field] ?? {})) {
        const next = to[field]?.[name];
        if (bump(old, next, { range: true })) from[field][name] = next;
      }
    }
  }
  return same(a, b);
}

function swiftBump(a, b) {
  for (const [i, pin] of a.pins.entries()) {
    const next = b.pins[i].state;
    if (pin.kind !== 'remoteSourceControl' || !pin.identity || !pin.location ||
        !bump(pin.state.version, next.version)) continue;
    if ([pin.state.revision, next.revision].every(s => typeof s === 'string' && /^[a-f0-9]{40}$/.test(s))) {
      pin.state.revision = next.revision;
    }
    pin.state.version = next.version;
  }
  return same(a, b);
}

// Deno includes the version in the package key. Only rewrite exact
// references to the same upgraded package, never arbitrary strings.
function denoBump(file, a, b) {
  const spec = /^((?:npm:|jsr:)?(?:@[\w.-]+\/)?[\w.-]+)@([\d.]+)$/;
  const upgrade = (old, next) => {
    const from = spec.exec(old);
    const to = spec.exec(next);
    return from && to && from[1] === to[1] && bump(from[2], to[2]);
  };
  if (file === 'deno.json') {
    for (const [name, old] of Object.entries(a.imports)) {
      const next = b.imports[name];
      if (typeof old === 'string' && typeof next === 'string' && /^(npm|jsr):/.test(old) && upgrade(old, next)) a.imports[name] = next;
    }
    return same(a, b);
  }
  const replacements = new Map();
  for (const registry of ['npm', 'jsr']) {
    if (!a[registry]) continue;
    const keys = Object.keys(b[registry]);
    if (keys.length !== Object.keys(a[registry]).length) return false;
    a[registry] = Object.fromEntries(Object.entries(a[registry]).map(([key, pkg], i) => {
      const next = keys[i];
      if (key === next) return [key, pkg];
      if (!upgrade(key, next) || !integrity(pkg.integrity, b[registry][next].integrity)) throw new Error('unknown Deno pin');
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

function pubBump(file, lines, next) {
  let section;
  for (const [i, line] of lines.entries()) {
    if (/^\S/.test(line)) section = line;
    if (line === next[i]) continue;
    if (file === 'pubspec.yaml' && ['dependencies:', 'dev_dependencies:'].includes(section)) {
      const [, name, old] = /^ {2}(\w+): (\S+)$/.exec(line) ?? [];
      if (!name || !next[i].startsWith('  ' + name + ': ') ||
          !bump(old, next[i].slice(name.length + 4), { range: true, pub: true })) return false;
    } else if (file === 'pubspec.lock' && section === 'packages:') {
      const version = row => /^ {4}version: "([\d.]+(?:\+\d+)?)"$/.exec(row)?.[1];
      if (/^ {6}sha256: /.test(line)) {
        const hash = /^ {6}sha256: ("?)[a-f0-9]{64}\1$/;
        if (!hash.test(line) || !hash.test(next[i]) || !bump(version(lines[i + 3]), version(next[i + 3]), { pub: true })) return false;
      } else {
        const hosted = lines[i - 1] === '    source: hosted' && lines[i - 2] === '      url: "https://pub.dev"';
        const local = lines[i - 1] === '    source: path' && lines[i - 2] === '      relative: true' && lines[i - 3] === '      path: ".."';
        if ((!hosted && !local) || !bump(version(line), version(next[i]), { pub: true })) return false;
      }
    } else return false;
  }
  return true;
}

function gemBump(lines, next) {
  let section;
  const pins = new Map();
  for (const [i, line] of lines.entries()) {
    if (/^\S/.test(line)) section = line;
    if (line === next[i]) continue;
    if (section === 'GEM') {
      const pin = /^ {4}([\w.-]+) \(([\d.]+)\)$/;
      const a = pin.exec(line);
      const b = pin.exec(next[i]);
      if (!a || !b || a[1] !== b[1] || !bump(a[2], b[2])) return false;
      pins.set(line.slice(2), next[i].slice(2));
    } else if (section === 'CHECKSUMS') {
      const checksum = /^( {2}[\w.-]+ \([\d.]+\)) sha256=[a-f0-9]{64}$/;
      const a = checksum.exec(line);
      const b = checksum.exec(next[i]);
      if (!a || !b || pins.get(a[1]) !== b[1]) return false;
    } else return false;
  }
  return pins.size > 0;
}

// B. Recognise an existing step at its original position under jobs.*.steps.
// A line resembling a pin in a run block or an input is still script or data.
const workflow = /^\.github\/workflows\/[^/]+\.yml$/;
function actionBump(lines, i, replacement) {
  const pin = /^( {6}- uses: | {8}uses: )([A-Za-z0-9][\w-]*\/[\w.-]+(?:\/[\w.-]+)*)@([a-f0-9]{40}|v\d+(?:\.\d+){0,2})(?: +# v?\d+(?:\.\d+){0,2})?$/;
  const from = pin.exec(lines[i]);
  const to = pin.exec(replacement);
  if (!from || !to || from[1] !== to[1] || from[2] !== to[2] || from[3] === to[3]) return false;
  function parent(indent) {
    while (--i >= 0) {
      const row = lines[i];
      if (!/^ *(?:#|$)/.test(row) && !row.startsWith(' '.repeat(indent))) return row;
    }
    return '';
  }
  if (!from[1].includes('-') && !/^ {6}- (?:name|id|if): [\w(]/.test(parent(8))) return false;
  return parent(6) === '    steps:' && /^ {2}[\w-]+:$/.test(parent(4)) && parent(2) === 'jobs:';
}

// C. Only plain, standalone prose. The alphabet excludes addresses, links,
// currency symbols, numbers, directives and hidden line terminators.
const currencies = new Set(Intl.supportedValuesOf('currency'));
function plainComment(line, marker) {
  const [, prefix, body] = /^[ \t]*(\/\/|#) +([A-Za-z][A-Za-z ,'-]*\.?)$/.exec(line) ?? [];
  return prefix === marker &&
    // A public-domain dedication can span lines and omit the word "licence".
    !/licen|copyright|\b(?:rights|domain|unencumbered|permission|warranty)\b/i.test(body) &&
    !/privacy|pric(?:e|ing)|currency|dollar|euro|pound|yen|franc|cent|preis|ignore|disable|suppress/i.test(body) &&
    !body.toUpperCase().split(/[^A-Z]+/).some(word => currencies.has(word));
}

const publication = /docs?|copy|l10n|i18n|locali[sz]|store|listing|legal|privacy|policy|policies|release[-_]?notes|changelog|licen|copyright|notice|third[-_]?party|vendor/i;
function codeLines(path, text) {
  const lines = text.split('\n');
  const ci = /^\.github\/(?:workflows\/[^/]+|actions\/.+\/action)\.ya?ml$/.test(path);
  const slash = /\.(?:[cm]?[jt]s|dart|kt)$/.test(path);
  if (publication.test(path) || (!ci && matchesLegalPath(path)) ||
      !(ci || slash || /\.(?:sh|bash|py|rb)$/.test(path))) return lines;
  const kept = [];
  for (const [i, line] of lines.entries()) {
    // Don't infer comments inside heredocs, YAML scalars, templates or
    // multiline strings. For indentation-sensitive languages use headers only.
    if (i === 0 && line.startsWith('#!')) { kept.push(line); continue; }
    if (!/^[ \t]*$/.test(line) && !plainComment(line, slash ? '//' : '#')) {
      if (!slash || /[`]|\/\*|'''|"""|\\$/.test(line)) return kept.concat(lines.slice(i));
      kept.push(line.includes('//') ? line : line.replace(/^[ \t]+|[ \t]+$/g, ''));
    }
  }
  return kept;
}

function allowed(path, before, after) {
  if (!before || !after || before === after || /[\0\r\u2028\u2029]/.test(before + after)) return false;
  if (before.startsWith('#!') !== after.startsWith('#!')) return false;
  const file = path.split('/').at(-1);
  switch (file) {
    case 'package.json': case 'package-lock.json': case 'npm-shrinkwrap.json':
    case 'deno.json': case 'deno.lock': case 'Package.resolved': {
      const a = json(before);
      const b = json(after);
      if (same(a, b)) return false;
      if (file === 'Package.resolved') return swiftBump(a, b);
      if (file.startsWith('deno.')) return denoBump(file, a, b);
      return npmBump(file, a, b);
    }
    case 'Gemfile.lock': case 'pubspec.yaml': case 'pubspec.lock': {
      const a = before.split('\n');
      const b = after.split('\n');
      return a.length === b.length && (file === 'Gemfile.lock' ? gemBump(a, b) : pubBump(file, a, b));
    }
    default: {
      const a = codeLines(path, before);
      const b = codeLines(path, after);
      return a.length === b.length && a.every((line, i) => line === b[i] ||
        (workflow.test(path) && actionBump(a, i, b[i])));
    }
  }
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
          if (allowed(path, before, after)) continue;
          trigger = 'outside the dependency, action ref and comment or whitespace exceptions';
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
