#!/usr/bin/env node
// Run the classifier from a trusted, protected checkout.
import { isDeepStrictEqual } from 'node:util';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync } from 'node:fs';
import { crc32, inflateSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';
import process from 'node:process';
import { Buffer } from 'node:buffer';
import { exactCategory } from './legal-exact.mjs';
import { dependencyPath, dr1ProtectedPaths, dr1VerifiablePath, matchesLegalPath } from './legal-paths.mjs';

// A. A name pattern cannot identify every section 4.6 SDK. Only admit known
// non-SDK registry identities. Unknown names, scopes, aliases and case variants
// require review, including when nested under another package.
const eligible = new Set(['npm:ws', 'npm:lodash', 'npm:semver', 'npm:parse5']);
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

// Load only for rule A. A missing parser is caught by inspect and requires review.
let parser;
function semver() {
  parser ??= createRequire(import.meta.url)('../../site/node_modules/semver');
  return parser;
}

function validVersion(value) {
  return typeof value === 'string' && version.test(value) && semver().valid(value) === value;
}

const directFields = ['dependencies', 'devDependencies', 'optionalDependencies'];
const dependencyFields = [...directFields, 'peerDependencies'];

const strings = value => Array.isArray(value) && value.every(item => typeof item === 'string');
const stringMap = value => record(value) && Object.values(value).every(item => typeof item === 'string');
const fundingSource = value => typeof value === 'string' || (stringMap(value) && typeof value.url === 'string');

function validPackage(pkg) {
  if (!record(pkg) || ('name' in pkg && typeof pkg.name !== 'string') ||
      ('version' in pkg && !validVersion(pkg.version)) ||
      ('license' in pkg && typeof pkg.license !== 'string') ||
      ('resolved' in pkg && typeof pkg.resolved !== 'string')) return false;
  if ('overrides' in pkg || pkg.link === true) return false;
  for (const field of ['dev', 'optional', 'devOptional', 'peer', 'link', 'inBundle']) {
    if (field in pkg && typeof pkg[field] !== 'boolean') return false;
  }
  if ('workspaces' in pkg && !strings(pkg.workspaces) &&
      !(record(pkg.workspaces) && strings(pkg.workspaces.packages))) return false;
  if ('peerDependenciesMeta' in pkg && (!record(pkg.peerDependenciesMeta) ||
      !Object.values(pkg.peerDependenciesMeta).every(meta => record(meta) &&
        (!('optional' in meta) || typeof meta.optional === 'boolean')))) return false;
  if ('engines' in pkg && !stringMap(pkg.engines)) return false;
  if ('bin' in pkg && typeof pkg.bin !== 'string' && !stringMap(pkg.bin)) return false;
  if ('funding' in pkg && !fundingSource(pkg.funding) &&
      !(Array.isArray(pkg.funding) && pkg.funding.length && pkg.funding.every(fundingSource))) return false;
  for (const field of dependencyFields) {
    if (!(field in pkg)) continue;
    if (!record(pkg[field])) return false;
    for (const spec of Object.values(pkg[field])) {
      if (typeof spec !== 'string' || !validVersion(spec.replace(/^(?:[~^]|[<>]=?)/, ''))) return false;
    }
  }
  return true;
}

const npmEntry = /^(?:node_modules\/(?:@[\w.-]+\/)?[\w.-]+\/)*node_modules\/((?:@[\w.-]+\/)?[\w.-]+)$/;
function validNpm(lock, manifest) {
  if (!validPackage(manifest)) return false;
  if (!validPackage(lock) || ![2, 3].includes(lock.lockfileVersion) || !record(lock.packages) || !record(lock.packages[''])) return false;
  if (!dependencyFields.every(field => isDeepStrictEqual(lock.packages[''][field], manifest[field]))) return false;
  // A second legacy dependency tree could disagree with the packages map.
  if (dependencyFields.some(field => field in lock) || 'integrity' in lock ||
      ('requires' in lock && typeof lock.requires !== 'boolean')) return false;
  for (const [key, pkg] of Object.entries(lock.packages)) {
    if (!validPackage(pkg) || (key && (!npmEntry.test(key) || !('version' in pkg)))) return false;
    if (key.split('/').some(part => part === '.' || part === '..')) return false;
    const nested = key.lastIndexOf('/node_modules/');
    if (nested !== -1 && !Object.hasOwn(lock.packages, key.slice(0, nested))) return false;
    if ('integrity' in pkg && !sri(pkg.integrity)) return false;
  }
  return true;
}

// Direct manifest edits require matching root specs and actual upgraded
// packages in the sibling lock. Never infer a licence from the manifest.
function directBump(a, b, oldLock, newLock) {
  for (const field of directFields) {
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

function satisfiesAll(packages, name, resolved) {
  return packages.every(pkg => dependencyFields.every(field => {
    const range = pkg[field]?.[name];
    return range === undefined || semver().satisfies(resolved, range);
  }));
}

function npmBump(a, b, manifest) {
  if (!manifest || typeof manifest.before !== 'string' || typeof manifest.after !== 'string') return false;
  const oldManifest = json(manifest.before);
  const newManifest = json(manifest.after);
  if (!validNpm(a, oldManifest) || !validNpm(b, newManifest)) return false;
  // The root mirrors the manifest. Check both snapshots before normalizing any ranges.
  const oldDeclarations = Object.values(a.packages);
  const newDeclarations = Object.values(b.packages);
  const upgrades = [];
  for (const [key, from] of Object.entries(a.packages)) {
    const to = b.packages[key];
    if (!key || same(from, to)) continue;
    const name = npmEntry.exec(key)?.[1];
    if (!name || !to ||
        'name' in from || !licensed('npm:' + name, from, to) ||
        !bump(from.version, to.version)) return false;
    const tarball = version => 'https://registry.npmjs.org/' + name + '/-/' + name.split('/').at(-1) + '-' + version + '.tgz';
    if (from.resolved !== tarball(from.version) || to.resolved !== tarball(to.version)) return false;
    if (!from.integrity || !to.integrity || from.integrity === to.integrity ||
        !satisfiesAll(oldDeclarations, name, from.version) ||
        !satisfiesAll(newDeclarations, name, to.version)) return false;
    upgrades.push([from, to]);
  }
  if (!upgrades.length || !directBump(oldManifest, newManifest, a.packages, b.packages) ||
      !directBump(a.packages[''], b.packages[''], a.packages, b.packages)) return false;
  for (const [from, to] of upgrades) {
    from.resolved = to.resolved;
    from.integrity = to.integrity;
    from.version = to.version;
  }
  return same(a, b);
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

function uniqueKeys(node) {
  if (Array.isArray(node)) return node.every(uniqueKeys);
  if (!record(node)) return true;
  const keys = Object.keys(node);
  return new Set(keys.map(key => key.toLowerCase())).size === keys.length &&
    Object.values(node).every(uniqueKeys);
}

// FAILSAFE_SCHEMA reads all scalar values as strings, including booleans.
const scalar = value => typeof value === 'string';
const expression = value => scalar(value) && /^\$\{\{.+\}\}$/.test(value);
const stepFields = {
  id: scalar, name: scalar, if: scalar, uses: scalar, run: scalar,
  shell: scalar, 'working-directory': scalar, with: stringMap, env: stringMap,
  'continue-on-error': value => expression(value) || ['true', 'false'].includes(value),
  'timeout-minutes': value => expression(value) || (scalar(value) && /^[1-9]\d*$/.test(value)),
};
const jobFields = {
  name: scalar, if: scalar, uses: scalar, with: stringMap, env: stringMap,
  'continue-on-error': stepFields['continue-on-error'],
  'timeout-minutes': stepFields['timeout-minutes'],
  needs: value => scalar(value) || strings(value),
  'runs-on': value => scalar(value) || strings(value) || record(value),
  permissions: value => stringMap(value) || ['read-all', 'write-all'].includes(value),
  secrets: value => stringMap(value) || value === 'inherit',
  outputs: stringMap, defaults: record, strategy: record, services: record,
  environment: value => scalar(value) || record(value),
  concurrency: value => scalar(value) || record(value),
  container: value => scalar(value) || record(value),
  steps: Array.isArray,
};

function validFields(value, fields) {
  return record(value) && Object.entries(value).every(([key, item]) =>
    Object.hasOwn(fields, key) && fields[key](item));
}

function validWorkflow(workflow) {
  if (!record(workflow) || !uniqueKeys(workflow) || !record(workflow.jobs) ||
      ('env' in workflow && !stringMap(workflow.env))) return false;
  return Object.values(workflow.jobs).every(job => {
    if (!validFields(job, jobFields)) return false;
    if ('uses' in job) return !('steps' in job) && !('runs-on' in job);
    return 'runs-on' in job && !('with' in job) && !('secrets' in job) &&
      job.steps?.length > 0 && job.steps.every(step =>
        validFields(step, stepFields) && ('uses' in step
          ? !('run' in step || 'shell' in step || 'working-directory' in step)
          : 'run' in step && !('with' in step)));
  });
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
  if (!validWorkflow(a) || !validWorkflow(b)) return false;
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

function allowed(path, before, after, changes, unchangedManifest) {
  if (!before || !after || before === after || /[\0\r\u2028\u2029]/.test(before + after)) return false;
  if (path === '.github/workflows/pm-check.yml') return false;
  if (/^\.github\/workflows\/[^/]+\.ya?ml$/.test(path)) return actionBump(before, after);
  const file = path.split('/').at(-1);
  if (file !== 'package.json' && file !== 'package-lock.json') return false;
  const dir = path.slice(0, -file.length);
  const siblings = name => changes.filter(change => change.paths?.[0] === dir + name);
  // Validate both files together when visiting the lock, regardless of diff order.
  if (file === 'package.json') {
    return siblings('package-lock.json').length === 1 && !same(json(before), json(after));
  }
  const manifests = siblings('package.json');
  if (manifests.length > 1 || siblings(file).length !== 1) return false;
  const manifest = manifests[0] ?? (unchangedManifest === undefined ? null :
    { before: unchangedManifest, after: unchangedManifest });
  return npmBump(json(before), json(after), manifest);
}

// Walk both snapshots in lockstep. Outside hunks every byte must be identical.
function completePatch(patch, before, after) {
  if (!patch.startsWith('diff --git ') || patch.includes('\0') ||
      (!patch.endsWith('\n') && !patch.endsWith('\n\\ No newline at end of file'))) return false;
  const lines = patch.replace(/\n$/, '').split('\n');
  let i = 1;
  if (/^index [a-f0-9]+\.\.[a-f0-9]+(?: 100(?:644|755))?$/.test(lines[i])) i++;
  if (!lines[i++]?.startsWith('--- ') || !lines[i++]?.startsWith('+++ ')) return false;
  const oldLines = before.match(/[^\n]*\n|[^\n]+$/g) ?? [];
  const newLines = after.match(/[^\n]*\n|[^\n]+$/g) ?? [];
  let old = 0;
  let next = 0;
  while (i < lines.length) {
    const match = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@(?: |$)/.exec(lines[i++]);
    if (!match) return false;
    const removed = Number(match[2] ?? 1);
    const added = Number(match[4] ?? 1);
    const start = Number(match[1]) - (removed ? 1 : 0);
    const target = Number(match[3]) - (added ? 1 : 0);
    if (start < old || start > oldLines.length || start - old !== target - next) return false;
    while (old < start) {
      if (oldLines[old++] !== newLines[next++]) return false;
    }
    while (i < lines.length && !lines[i].startsWith('@@')) {
      const line = lines[i++];
      if (!/^[ +\-]/.test(line) || /^[+-]Subproject commit /.test(line)) return false;
      const noNewline = lines[i] === '\\ No newline at end of file';
      if (noNewline) i++;
      const content = line.slice(1) + (noNewline ? '' : '\n');
      if (line[0] !== '+' && oldLines[old++] !== content) return false;
      if (line[0] !== '-' && newLines[next++] !== content) return false;
    }
    if (old !== start + removed || next !== target + added) return false;
  }
  return oldLines.slice(old).join('') === newLines.slice(next).join('');
}

const reminders = [
  'Section 4.8: check PR description, commits and changelog claims; review combined release notes before publication.',
  'Section 4.9: check labels, branch and unresolved Legal asks or reviews; recheck labels and description immediately before merge.',
  'Sections 4.4, 4.5 and 4.10: check manual switches, production SQL/configuration and external publication separately.',
];

const repository = 'trost-systems/snacklist';
const sha = value => typeof value === 'string' && /^[0-9a-f]{40}$/.test(value);
const dependabot = user => user?.login === 'dependabot[bot]' && user.type === 'Bot';

function github(...args) {
  const result = spawnSync('gh', args, { timeout: 30000, maxBuffer: 16 * 1024 * 1024 });
  if (result.error || result.status !== 0) throw new Error('GitHub lookup failed');
  return JSON.parse(text(result.stdout));
}

function prContext(base, head, number) {
  if (!sha(head)) return;
  let eventPR;
  const env = process.env;
  if (env.GITHUB_ACTIONS || env.GITHUB_EVENT_NAME || env.GITHUB_EVENT_PATH) {
    if (env.GITHUB_EVENT_NAME !== 'pull_request' || env.GITHUB_REPOSITORY !== repository) return;
    const event = JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, 'utf8'));
    const pr = event.pull_request;
    eventPR = pr;
    if (event.repository.full_name !== repository || pr.number !== event.number ||
        pr.base.repo.full_name !== repository || pr.head.sha !== head ||
        (number !== undefined && number !== event.number)) return;
    number = event.number;
  }
  if (!Number.isSafeInteger(number) || number < 1) return;
  const oids = text(run(['rev-list', base + '..' + head])).trim().split('\n');
  const mergeBases = text(run(['merge-base', '--all', base, head])).trim();
  return { number, base, head, oids, eventPR, mergeBases, gh: github };
}

// gh presents GitHub Apps as app/name and REST uses name[bot].
// Only matching, positively identified non-Dependabot authors qualify for FL-1.
function otherAuthor(author, user) {
  if (typeof author?.login !== 'string' || typeof user?.login !== 'string') return false;
  const name = author.login.replace(/^app\//i, '').replace(/\[bot\]$/i, '');
  if (!/^[\w-]+$/.test(name) || /^dependabot$/i.test(name)) return false;
  if (author.is_bot === true) return user.type === 'Bot' && user.login === name + '[bot]';
  return author.is_bot === false && user.type === 'User' && author.login === name && user.login === name;
}

// A newer main is equivalent only if it yields the same unambiguous diff.
function uiBase(recorded, base, head, mergeBases) {
  if (recorded.ref !== 'main' || !sha(recorded.sha)) return false;
  if (mergeBases !== undefined && !sha(mergeBases)) return false;
  if (recorded.sha === base) return true;
  if (text(run(['rev-parse', '--is-shallow-repository'])).trim() !== 'false') return false;
  run(['merge-base', '--is-ancestor', recorded.sha, base]);
  const common = ref => text(run(['merge-base', '--all', ref, head])).trim();
  const current = mergeBases ?? common(base);
  return sha(current) && current === common(recorded.sha);
}

function provenance({ number, base, head, oids, eventPR, mergeBases, gh }) {
  if (!Number.isSafeInteger(number) || number < 1 || !sha(base) || !sha(head) ||
      !Array.isArray(oids) || !oids.length || !oids.every(sha) || !oids.includes(head)) throw new Error('invalid context');
  const view = gh('pr', 'view', String(number), '--repo', 'github.com/' + repository,
    '--json', 'author,commits,number,url,headRefOid');
  if (view.number !== number || view.url !== `https://github.com/${repository}/pull/${number}` ||
      view.headRefOid !== head || !view.author.login) throw new Error('invalid PR');

  const api = path => gh('api', '--hostname', 'github.com', 'repos/' + repository + '/' + path);
  const pr = api('pulls/' + number);
  if (pr.number !== number || pr.base.repo.full_name !== repository || pr.head.repo.full_name !== repository ||
      pr.head.sha !== head) return;
  if (otherAuthor(view.author, pr.user)) {
    if (eventPR && (eventPR.head.repo.full_name !== repository || !uiBase(eventPR.base, base, head, mergeBases))) return;
    return uiBase(pr.base, base, head, mergeBases) ? { pr } : undefined;
  }
  if (pr.base.sha !== base || (eventPR && eventPR.base.sha !== base)) return;
  if (view.author.is_bot !== true || view.author.login !== 'app/dependabot' || !dependabot(pr.user)) return;
  if (verifiedCommits(view, pr, oids, head, api)) return 'dependabot';
}

function verifiedCommits(view, pr, oids, head, api) {
  // gh can truncate commits. Require the REST count and the exact local range.
  const remaining = new Set(oids);
  if (remaining.size !== oids.length || pr.commits !== oids.length || !Array.isArray(view.commits) ||
      view.commits.length !== pr.commits || view.commits.at(-1).oid !== head) return false;
  for (const { oid, authors } of view.commits) {
    if (!remaining.delete(oid) || !Array.isArray(authors) || authors.length !== 1 ||
        authors[0].login !== 'dependabot[bot]') return false;
    const detail = api('commits/' + oid);
    const { verification, committer } = detail.commit;
    if (!record(committer)) return false;
    const direct = dependabot(detail.committer) && committer.name === 'dependabot[bot]' &&
      (committer.email === '49699333+dependabot[bot]@users.noreply.github.com' || committer.email === 'support@github.com');
    // GitHub signs Dependabot updates with its own web-flow committer.
    const webFlow = detail.committer.login === 'web-flow' && detail.committer.type === 'User' &&
      committer.name === 'GitHub' && committer.email === 'noreply@github.com';
    if (detail.sha !== oid || !dependabot(detail.author) || verification.verified !== true ||
        verification.reason !== 'valid' || !(direct || webFlow)) return false;
  }
  return remaining.size === 0;
}

// FL-1. Path vetoes apply even to binary test fixtures and old names.
const sensitivePath = /consent|privac|datenschutz|legal|impressum|imprint|terms|nutzungsbedingungen|paywall|premium|purchase|revenuecat|subscription|billing|refund|cookie|analytics|telemetry|posthog|firebase|resend|e-?mail|retention|oauth|xcprivacy/i;
const goldenPath = path => /^app\/test\/[a-z0-9_./-]+\.png$/.test(path);
const signature = Buffer.from('89504e470d0a1a0a', 'hex');

// Flutter goldens use non-interlaced 8-bit RGBA. Accept only this chunk
// sequence, with optional significant bits and sRGB intent, and no palette.
function validGolden(bytes) {
  if (!Buffer.isBuffer(bytes) || !bytes.subarray(0, 8).equals(signature)) return false;
  let offset = 8;
  function next(type) {
    return bytes.toString('latin1', offset + 4, offset + 8) === type;
  }
  function chunk(type) {
    if (!next(type)) throw new Error('unexpected PNG chunk');
    const start = offset + 8;
    const end = start + bytes.readUInt32BE(offset);
    if (end + 4 > bytes.length || crc32(bytes.subarray(offset + 4, end)) !== bytes.readUInt32BE(end)) {
      throw new Error('invalid PNG chunk');
    }
    offset = end + 4;
    return bytes.subarray(start, end);
  }

  try {
    const header = chunk('IHDR');
    if (header.length !== 13 || !header.subarray(8).equals(Buffer.from([8, 6, 0, 0, 0]))) return false;
    const width = header.readUInt32BE(0);
    const height = header.readUInt32BE(4);
    if (!width || !height || width * height > 16_777_216) return false;
    if (next('sBIT') && !chunk('sBIT').equals(Buffer.from([8, 8, 8, 8]))) return false;
    if (next('sRGB')) {
      const intent = chunk('sRGB');
      if (intent.length !== 1 || intent[0] > 3) return false;
    }
    const parts = [];
    do { parts.push(chunk('IDAT')); } while (next('IDAT'));
    if (chunk('IEND').length || offset !== bytes.length) return false;

    const compressed = Buffer.concat(parts);
    const stride = 1 + width * 4;
    const expected = stride * height;
    const { buffer, engine } = inflateSync(compressed, { info: true, maxOutputLength: expected });
    if (engine.bytesWritten !== compressed.length || buffer.length !== expected) return false;
    for (let i = 0; i < expected; i += stride) {
      if (buffer[i] > 4) return false;
    }
    return true;
  } catch {
    return false;
  }
}

function goldenChange({ status, paths, patch, undecidable, oldPng, newPng }) {
  if (undecidable !== 'cannot inspect file: binary file' || !/^diff --git .+\n/.test(patch)) return false;
  const move = /^[RC](?:100|0\d\d)$/.test(status);
  if (paths.length !== (move ? 2 : 1)) return false;
  let body = patch.slice(patch.indexOf('\n') + 1);
  if (move) {
    const kind = status[0] === 'R' ? 'rename' : 'copy';
    const header = 'similarity index ' + Number(status.slice(1)) + '%\n' +
      kind + ' from ' + paths[0] + '\n' + kind + ' to ' + paths[1] + '\n';
    if (!body.startsWith(header)) return false;
    body = body.slice(header.length);
  } else if (status === 'A' || status === 'D') {
    const mode = status === 'A' ? 'new file' : 'deleted file';
    if (!body.startsWith(mode + ' mode 100644\n')) return false;
    body = body.slice(body.indexOf('\n') + 1);
  } else if (status !== 'M') return false;
  if (status !== 'A' && !validGolden(oldPng)) return false;
  if (status !== 'D' && !validGolden(newPng)) return false;
  if (move && status.endsWith('100')) return body === '' && oldPng.equals(newPng);
  return /^index [a-f0-9]+\.\.[a-f0-9]+(?: 100644)?\nBinary files .+ and .+ differ\n$/.test(body);
}

function inspectUI(changes) {
  if (!Array.isArray(changes) || !changes.length) {
    return { decision: 'ask_legal', reasons: [{ path: null, trigger: 'no changes to inspect' }], reminders };
  }
  for (const { paths } of changes) {
    if (!Array.isArray(paths)) throw new Error('missing paths');
    for (const path of paths) {
      if (typeof path !== 'string' || /[\0\r\n\\]|(?:^|\/)\.{0,2}(?:\/|$)/.test(path)) throw new Error('invalid path');
      if (matchesLegalPath(path) || sensitivePath.test(path)) {
        return { decision: 'ask_legal', reasons: [{ path, trigger: 'protected Legal path' }], reminders };
      }
    }
  }
  for (const change of changes) {
    if (change.uiError || !change.paths.every(goldenPath) || !goldenChange(change)) {
      const path = change.paths.at(-1);
      return { decision: 'ask_legal', reasons: [{ path, trigger: 'outside verified PNG goldens' }], reminders };
    }
  }
  return { decision: 'no_legal_review_needed', reasons: [{ path: null, trigger: 'ui_only: no legal input' }], reminders };
}

// DR1 is advisory only. Keep the category inventory in the protected
// controller. Plain network clients still have to pass every bump check.
const sensitivePackages = [
  /purchas|revenue.?cat|billing|payment|store.?kit|in.?app|paywall|stripe|paypal|subscription/,
  /analytics|measurement|telemetry|posthog|mixpanel|amplitude|segment|firebase|flutterfire|sentry|crash|bugsnag/,
  /supabase|gotrue|postgres|postgrest|realtime|functions?|storage|backend|(?:^|[/_.-])pg(?:$|[/_.-])/,
  /firestore|google.?cloud|aws.?sdk|azure|mongodb|redis|prisma|drizzle|database/,
  /clerk|okta|cognito|kinde|auth|openid|sign.?in|pass.?key|jwt|jose|pkce|credential|secure.storage|keychain|biometric/,
  /push|notification|messaging|resend|mail|onesignal|twilio|ses|sendgrid|postmark|smtp|sms/,
  /speech|microphone|recording|camera|image.pick|location|geo(?:code|locator)|contacts|permission|consent|cookies?|fingerprint|bluetooth/,
  /attribution|referr?er|appsflyer|adjust|device.?info|identifier|advertis|tracking|admob|ads|idfa|gaid/,
  /app.?links?|deep.?links?|review|shar(?:e|ing)|widget|sensor|feedback/,
  /health|google.?fit|fitness|fitbit|workout|pedometer|heart.?rate/,
  /model.?context.?protocol|mcp|elevenlabs|openai|llm|gemini|anthropic|generative|genai|ollama|mistral|cohere|groq|hugging.?face|langchain|vertex|(?:^|[@/_.-])ai(?:$|[/_.-])/,
];

function requireDiff(ok, reason) {
  if (!ok) throw new Error(reason);
}

// Exact registry identities only. New names (including new binary targets)
// require review even when no sensitive category matches.
const dr1Allowed = new Set([
  'http', 'ws', 'connectivity_plus', 'url_launcher', 'web_socket',
  'js-yaml', 'markdown-it', 'semver', 'parse5', 'lodash', 'typescript',
  ...[
    'aix-ppc64', 'android-arm64', 'darwin-arm64', 'darwin-x64', 'freebsd-arm64', 'freebsd-x64',
    'linux-arm', 'linux-arm64', 'linux-loong64', 'linux-mips64el', 'linux-ppc64', 'linux-riscv64',
    'linux-s390x', 'linux-x64', 'netbsd-arm64', 'netbsd-x64', 'openbsd-arm64', 'openbsd-x64',
    'sunos-x64', 'win32-arm64', 'win32-x64',
  ].map(target => '@typescript/typescript-' + target),
]);

function checkPackageName(name) {
  requireDiff(!sensitivePackages.some(pattern => pattern.test(name.toLowerCase())), 'sensitive package ' + name);
  requireDiff(dr1Allowed.has(name), 'package outside the DR1 allowlist: ' + name);
}

function checkUpgrade(name, from, to) {
  checkPackageName(name);
  requireDiff(typeof from.license === 'string' && from.license.trim() &&
    !/^(?:unknown|unlicensed|noassertion|see licen[cs]e.*)$/i.test(from.license.trim()) &&
    from.license === to.license, 'missing or changed licence for ' + name);
  requireDiff(validVersion(from.version) && validVersion(to.version) && bump(from.version, to.version) &&
    (!from.version.startsWith('0.') || from.version.split('.')[1] === to.version.split('.')[1]),
  'not a stable patch or minor upgrade of ' + name);
}

function registryPackage(name, pkg) {
  const leaf = name.split('/').at(-1);
  requireDiff(!pkg.link && (!('name' in pkg) || pkg.name === name) &&
    pkg.resolved === 'https://registry.npmjs.org/' + name + '/-/' + leaf + '-' + pkg.version + '.tgz',
  'unverified package source for ' + name);
}

// A platform binary must be explicitly pinned by its upgraded parent
// in the same graph. A similar name alone never exempts a new package.
const binaryFields = new Set(['version', 'resolved', 'integrity', 'license', 'optional', 'os', 'cpu', 'libc']);
function binaryOf(parent, name, pkg, owner) {
  if (!Object.keys(pkg).every(field => binaryFields.has(field)) || !sri(pkg.integrity) ||
      pkg.optional !== true || !strings(pkg.os) || !strings(pkg.cpu) ||
      pkg.os.length !== 1 || pkg.cpu.length !== 1 || ('libc' in pkg && !strings(pkg.libc))) return false;
  const leaf = parent.split('/').at(-1);
  const scope = parent.startsWith('@') ? parent.split('/')[0] : '@' + parent;
  const [os] = pkg.os;
  const [cpu] = pkg.cpu;
  if (!/^(linux|darwin|win32|freebsd|openbsd|netbsd|android|aix|sunos)$/.test(os) ||
      !/^(x64|ia32|arm|arm64|ppc64|riscv64|s390x|loong64|mips64el)$/.test(cpu)) return false;
  const platform = os + '-' + cpu;
  return (name === scope + '/' + leaf + '-' + platform || name === scope + '/' + platform) &&
    owner.optionalDependencies?.[name] === owner.version &&
    pkg.version === owner.version && pkg.license === owner.license;
}

// Unrecognized project configuration could select another package manager,
// workspace, registry or lock. Admit only fields understood by DR1.
const npmFields = new Set(['name', 'version', 'description', 'private', 'type', 'license',
  'main', 'scripts', 'engines', ...dependencyFields]);

function dr1Npm(change, manifest) {
  const a = json(change.before);
  const b = json(change.after);
  const old = json(manifest?.before ?? change.unchangedManifest);
  const next = json(manifest?.after ?? change.unchangedManifest);
  requireDiff(record(old) && record(next), 'invalid npm manifest');
  requireDiff(same(old.scripts, next.scripts) && (!('scripts' in old) || stringMap(old.scripts)), 'npm scripts changed or invalid');
  for (const [lock, pkg] of [[a, old], [b, next]]) {
    requireDiff(record(lock) && [2, 3].includes(lock.lockfileVersion) && record(lock.packages) &&
      record(lock.packages['']) && !('dependencies' in lock) && Object.keys(pkg).every(key => npmFields.has(key)),
    'unsupported npm lock or manifest');
    for (const field of dependencyFields) {
      requireDiff((!(field in pkg) || stringMap(pkg[field])) &&
        isDeepStrictEqual(pkg[field], lock.packages[''][field]), 'manifest and lock disagree');
    }
    for (const [key, row] of Object.entries(lock.packages)) {
      const nested = key.lastIndexOf('/node_modules/');
      requireDiff(record(row) && (!key || (npmEntry.test(key) && typeof row.version === 'string')) &&
        !key.split('/').some(part => part === '.' || part === '..') &&
        (nested < 0 || Object.hasOwn(lock.packages, key.slice(0, nested))) &&
        dependencyFields.every(field => !(field in row) || stringMap(row[field])) &&
        (!('integrity' in row) || sri(row.integrity)), 'invalid npm package entry');
    }
  }

  const before = a.packages;
  const after = b.packages;
  const upgrades = new Map();
  for (const [key, from] of Object.entries(before)) {
    const to = after[key];
    if (!key || !to || same(from, to)) continue;
    const name = npmEntry.exec(key)[1];
    checkUpgrade(name, from, to);
    registryPackage(name, from);
    registryPackage(name, to);
    requireDiff(('integrity' in from) === ('integrity' in to), 'missing integrity for ' + name);
    upgrades.set(key, name);
  }
  requireDiff(upgrades.size, 'no verified npm upgrade');

  // Account for added/removed binaries on both sides before comparing
  // the complete graphs. Leave all unrelated fields intact for comparison.
  for (const [graph, other] of [[before, after], [after, before]]) {
    for (const [key, pkg] of Object.entries(graph)) {
      if (Object.hasOwn(other, key)) continue;
      const name = npmEntry.exec(key)[1];
      const parent = [...upgrades].find(([id, owner]) =>
        (key === 'node_modules/' + name || key === id + '/node_modules/' + name) &&
        binaryOf(owner, name, pkg, graph[id]));
      requireDiff(parent, 'added or removed ' + name);
      checkPackageName(name);
      registryPackage(name, pkg);
      const owner = graph[parent[0]];
      delete owner.optionalDependencies[name];
      if (!Object.keys(owner.optionalDependencies).length && !other[parent[0]].optionalDependencies) delete owner.optionalDependencies;
      delete graph[key];
    }
  }

  function declarations(from, to) {
    for (const field of dependencyFields) {
      for (const [name, spec] of Object.entries(from[field] ?? {})) {
        const updated = to[field]?.[name];
        if (spec === updated) continue;
        const id = 'node_modules/' + name;
        requireDiff(upgrades.has(id) && ['', '^', '~'].some(prefix =>
          spec === prefix + before[id].version && updated === prefix + after[id].version),
        'unverified declaration for ' + name);
        from[field][name] = updated;
      }
    }
  }
  for (const [key, name] of upgrades) {
    for (const graph of [before, after]) {
      requireDiff(satisfiesAll(Object.values(graph), name, graph[key].version), 'inconsistent resolution for ' + name);
    }
  }
  declarations(old, next);
  declarations(before[''], after['']);
  for (const key of upgrades.keys()) declarations(before[key], after[key]);
  for (const key of upgrades.keys()) {
    for (const field of ['version', 'resolved', 'integrity']) {
      if (field in after[key]) before[key][field] = after[key][field];
    }
  }
  requireDiff(isDeepStrictEqual(a, b) && same(old, next), 'additional npm manifest or lock changes');
}

// Check references independently in both snapshots. Comparing just the
// changed keys would miss a stale pin shared by both sides of the diff.
// Admit only npm-only v5 graphs with exact pins and one version per name.
function denoPackages(lock, manifest) {
  requireDiff(validFields(lock, {
    version: value => value === '5', npm: record, specifiers: stringMap,
    workspace: value => validFields(value, { dependencies: strings }),
  }) && lock.version === '5' && record(lock.npm) && stringMap(lock.specifiers), 'unsupported Deno lock');
  const packages = new Map();
  for (const [key, pkg] of Object.entries(lock.npm)) {
    const match = /^((?:@[\w.-]+\/)?[\w.-]+)@([^@]+)$/.exec(key);
    requireDiff(match && validVersion(match[2]) && !packages.has(match[1]) &&
      validFields(pkg, { integrity: sri, license: scalar, dependencies: strings, bin: value => typeof value === 'boolean' }) &&
      sri(pkg.integrity), 'ambiguous Deno dependency');
    packages.set(match[1], { key, version: match[2], pkg });
  }
  const pending = [];
  for (const [pin, version] of Object.entries(lock.specifiers)) {
    const key = pin.slice(4);
    requireDiff(pin.startsWith('npm:') && Object.hasOwn(lock.npm, key) &&
      key.endsWith('@' + version) && validVersion(version), 'inconsistent Deno specifier');
    pending.push(key);
  }
  const workspace = lock.workspace?.dependencies;
  if (lock.workspace) {
    requireDiff(strings(workspace) && new Set(workspace).size === workspace.length &&
      workspace.every(pin => Object.hasOwn(lock.specifiers, pin)), 'inconsistent Deno workspace');
  }
  requireDiff(validFields(manifest, { imports: stringMap, lock: value => value === true }) &&
    stringMap(manifest.imports), 'missing Deno manifest or unsupported lock configuration');
  requireDiff(Object.values(manifest.imports).every(pin => Object.hasOwn(lock.specifiers, pin) &&
    (!workspace || workspace.includes(pin))), 'inconsistent Deno imports');
  const reached = new Set();
  while (pending.length) {
    const key = pending.pop();
    if (reached.has(key)) continue;
    reached.add(key);
    for (const dep of lock.npm[key].dependencies ?? []) {
      const resolved = packages.get(dep)?.key ?? dep;
      requireDiff(Object.hasOwn(lock.npm, resolved), 'unresolved Deno dependency');
      pending.push(resolved);
    }
  }
  requireDiff(reached.size === packages.size, 'unreferenced Deno dependency');
  return packages;
}

// For a lock-only edit inspect the unchanged sibling from the same Git
// snapshot. Keep this extra read inside DR1 so failures cannot affect live evidence.
function denoManifest(change, dir, base) {
  if (change.unchangedManifest !== undefined) return change.unchangedManifest;
  if (!base) return;
  const entry = text(run(['--literal-pathspecs', 'ls-tree', '-z', base, '--', dir + 'deno.json']));
  requireDiff(entry.startsWith('100644 blob '), 'missing or unsupported Deno manifest');
  return text(run(['cat-file', 'blob', base + ':' + dir + 'deno.json']));
}

function dr1Deno(change, manifest, dir, base) {
  const a = json(change.before);
  const b = json(change.after);
  const unchanged = manifest ? undefined : denoManifest(change, dir, base);
  const source = manifest ? manifest.before : unchanged;
  requireDiff(typeof source === 'string', 'missing Deno manifest');
  const old = json(source);
  const next = manifest ? json(manifest.after) : old;
  const before = denoPackages(a, old);
  const after = denoPackages(b, next);
  let count = 0;
  for (const [name, from] of before) {
    const to = after.get(name);
    requireDiff(to, 'removed Deno package ' + name);
    if (from.key === to.key) continue;
    checkUpgrade(name, { ...from.pkg, version: from.version }, { ...to.pkg, version: to.version });
    requireDiff(sri(from.pkg.integrity) && sri(to.pkg.integrity), 'invalid Deno integrity');
    delete a.npm[from.key];
    a.npm[to.key] = { ...from.pkg, integrity: to.pkg.integrity };
    const pin = 'npm:' + from.key;
    const updated = 'npm:' + to.key;
    if (Object.hasOwn(a.specifiers, pin)) {
      requireDiff(a.specifiers[pin] === from.version && !Object.hasOwn(a.specifiers, updated), 'invalid Deno pin');
      delete a.specifiers[pin];
      a.specifiers[updated] = to.version;
      if (a.workspace?.dependencies) a.workspace.dependencies = a.workspace.dependencies.map(dep => dep === pin ? updated : dep);
      for (const [alias, spec] of Object.entries(old?.imports ?? {})) {
        if (spec === pin) old.imports[alias] = updated;
      }
    }
    count++;
  }
  requireDiff(count && isDeepStrictEqual(a, b) && same(old, next), 'unverified Deno change or missing licence');
}

// Path checks cannot identify arbitrary included build scripts. Verify the
// patch against both snapshots before trusting its added and removed lines.
const nativeDeclarations = [
  /\.\s*(?:package|product|target|binaryTarget)\s*\(|swift-tools-version|PackageDescription/i,
  /(?:implementation|api|compileOnly|runtimeOnly|annotationProcessor|classpath|kapt|ksp)\s*(?:\(|["']|libs\.|project\b|platform\b)/i,
  /\b(?:compileOnly|runtimeOnly|classpath|buildscript|mavenCentral|pluginManagement|includeBuild|dependencyResolutionManagement|versionCatalogs)\b/i,
  /\blibs\s*\.\s*versions|\b(?:google|maven|dependencies|repositories|plugins)\s*[({]/i,
];

function declaresNativeDependency(change) {
  const { status, before, after, patch } = change;
  const matches = line => nativeDeclarations.some(pattern => pattern.test(line));
  if (status === 'M') {
    requireDiff(typeof before === 'string' && typeof after === 'string' && typeof patch === 'string' &&
      completePatch(patch, before, after), 'cannot inspect changed lines');
    const lines = patch.slice(patch.indexOf('\n@@')).split('\n');
    return ['+', '-'].some(sign => matches(lines.filter(line => line.startsWith(sign))
      .map(line => line.slice(1)).join('\n')));
  }
  // Every line changes in an addition or deletion. Other statuses such
  // as copies and renames lack independently verified snapshots here.
  requireDiff(['A', 'D', 'untracked'].includes(status) && typeof change.dr1Content === 'string',
    'cannot inspect file content');
  return matches(change.dr1Content);
}

// An unchanged sibling can still override the default lock or registry.
// Changed siblings already require review through dependencyPath.
function checkLockContext(base, dir, lock) {
  if (!base) return;
  const conflicts = lock === 'deno.lock' ? ['deno.jsonc', 'package.json'] : ['npm-shrinkwrap.json', '.npmrc'];
  const paths = conflicts.map(name => dir + name);
  if (dir && lock === 'package-lock.json') paths.push('.npmrc');
  requireDiff(!run(['--literal-pathspecs', 'ls-tree', '-z', base, '--', ...paths]).length,
    'conflicting dependency configuration');
}

const lockFor = new Map([['package.json', 'package-lock.json'], ['pubspec.yaml', 'pubspec.lock'],
  ['pubspec_overrides.yaml', 'pubspec.lock'], ['deno.jsonc', 'deno.lock'],
  ['deno.json', 'deno.lock'], ['Gemfile', 'Gemfile.lock']]);

// No registry lookups. Pub and Bundler locks here lack licence records.
// Native files cannot be cleared as manifests, even alongside a safe bump.
export function dr1Report(changes, base) {
  const reasons = [];
  let paths = [];
  let path = null;
  try {
    paths = changes.flatMap(change => change.paths);
    const files = new Map();
    const nativeContent = new Set();
    for (const change of changes) {
      requireDiff(Array.isArray(change.paths) && change.paths.length && change.paths.every(p =>
        typeof p === 'string' && !/[\\\0\r\n]|(?:^|\/)\.{0,2}(?:\/|$)/.test(p)), 'invalid change path');
      path = change.paths[0];
      for (const key of ['notes', 'warnings', 'note', 'warning', 'undecidable', 'error']) {
        const value = change[key];
        requireDiff(!value || (Array.isArray(value) && !value.length), 'inspection reported ' + key);
      }
      if (!change.paths.some(dependencyPath)) {
        if (declaresNativeDependency(change)) {
          nativeContent.add(path);
          reasons.push({ path, trigger: 'native dependency declaration' });
        }
        continue;
      }
      requireDiff(change.status === 'M' && change.paths.length === 1 && !files.has(path) &&
        typeof change.before === 'string' && typeof change.after === 'string' && change.before !== change.after &&
        typeof change.patch === 'string' && completePatch(change.patch, change.before, change.after),
      'missing, unreadable or incomplete dependency edit');
      files.set(path, change);
    }
    for (const [file, change] of files) {
      path = file;
      const name = file.split('/').at(-1);
      const dir = file.slice(0, -name.length);
      try {
        const lock = lockFor.get(name);
        if (lock) requireDiff(files.has(dir + lock), 'manifest changed without its lockfile');
        requireDiff(dr1VerifiablePath(file), 'native or unsupported dependency file requires Legal');
        // Validate manifests with their sibling lock, independent of diff order.
        if (lock) continue;
        checkLockContext(base, dir, name);
        if (name === 'package-lock.json') {
          dr1Npm(change, files.get(dir + 'package.json'));
        } else if (name === 'deno.lock') {
          dr1Deno(change, files.get(dir + 'deno.json'), dir, base);
        } else {
          throw new Error('missing dependency validator');
        }
      } catch (error) {
        reasons.push({ path, trigger: error instanceof SyntaxError ? 'cannot parse dependency file' : error.message });
      }
    }
    const verdict = reasons.length ? 'ask' : files.size ? 'skip' : 'not_applicable';
    return { verdict, reasons, protectedPaths: dr1ProtectedPaths(paths, verdict, nativeContent) };
  } catch (error) {
    return { verdict: 'ask', reasons: [{ path, trigger: error.message }], protectedPaths: paths };
  }
}

// Loose snapshots have no provenance. Tests supply a PR context with mocked gh responses.
export function classify(changes, context) {
  try {
    const author = context && provenance(context);
    if (author?.pr) {
      try {
        const category = exactCategory(changes, context, author.pr, { run, text, completePatch });
        if (category === undefined) return inspectUI(changes);
        if (category) return { decision: 'no_legal_review_needed', reasons: [{ path: null, trigger: category }], reminders };
      } catch {
        // Missing evidence, parser or generator failure. Never retry under another exception.
      }
      return { decision: 'ask_legal', reasons: [{ path: null, trigger: 'unverified exact-list conditions' }], reminders };
    }
    if (author !== 'dependabot') throw new Error('unverified');
  } catch {
    return { decision: 'ask_legal', reasons: [{ path: null, trigger: 'unverified Dependabot PR' }], reminders };
  }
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
  for (const { paths, status, patch, before, after, undecidable, unchangedManifest } of changes) {
    const path = paths?.at(-1);
    let trigger = undecidable;
    if (!trigger) {
      if (!path || paths.length !== 1 || status !== 'M') {
        trigger = 'only edits to existing files can qualify';
      } else if (typeof patch !== 'string' || typeof before !== 'string' || typeof after !== 'string' || !completePatch(patch, before, after)) {
        trigger = 'missing, incomplete or uninspectable change';
      } else {
        try {
          if (allowed(path, before, after, changes, unchangedManifest)) continue;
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
// Supplement the original evidence without changing Dependabot's errors,
// hashes or decisions. A pure rename has no mode header in its patch.
function collectUI(change, base, head, bytes, patch) {
  const { status, paths } = change;
  if (/^[RC]/.test(status)) {
    for (const [ref, name] of [[base, paths[0]], [head, paths[1]]]) {
      const entry = text(run(['--literal-pathspecs', 'ls-tree', '-z', ref, '--', name]));
      if (!entry.startsWith('100644 blob ')) throw new Error('unexpected mode');
    }
  }
  if (status !== 'A') change.oldPng = status === 'D' ? bytes : run(['cat-file', 'blob', base + ':' + paths[0]]);
  if (status !== 'D') change.newPng = bytes;
  change.patch = text(patch);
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
        if (head && bytes.includes(0) && change.paths.every(goldenPath)) {
          try { collectUI(change, mergeBase, head, bytes, patch); }
          catch { change.uiError = true; }
        }
        if (bytes.includes(0)) throw new Error('binary file');
        text(bytes);
        change.sha256 = createHash('sha256').update(bytes).digest('hex');
      }
      change.patch = text(patch);
      if (['A', 'D', 'untracked'].includes(change.status)) change.dr1Content = text(bytes);
      if (change.status === 'M') {
        change.before = text(run(['cat-file', 'blob', `${mergeBase}:${change.paths[0]}`]));
        change.after = text(bytes);
        if (change.paths[0].split('/').at(-1) === 'package-lock.json') {
          const sibling = change.paths[0].slice(0, -'package-lock.json'.length) + 'package.json';
          if (!changes.some(c => c.paths[0] === sibling)) {
            change.unchangedManifest = text(run(['cat-file', 'blob', mergeBase + ':' + sibling]));
          }
        }
      }
      change.patch_id = patchId(patch);
      if (!change.patch_id && !/^(?:similarity index|rename from|rename to|old mode|new mode)/m.test(change.patch)) throw new Error('missing patch-id');
    } catch (error) { change.undecidable = `cannot inspect file: ${error.message}`; }
  }
  const allPatch = run([...args, '--']);
  return { changes, args, merge_base: mergeBase, patch_id: patchId(Buffer.concat([allPatch, ...extraPatches])) };
}

// Only after FL-1 passes. Split the same binary diff for both levels of
// evidence so Git sees the same rename and copy candidates throughout.
function goldenEvidence({ changes, args }) {
  const diff = text(run([...args, '--binary', '--src-prefix=a/', '--dst-prefix=b/', '--']));
  const patches = diff.split(/(?=^diff --git )/m);
  if (patches.length !== changes.length) throw new Error('incomplete PNG diff');
  function requiredId(patch) {
    const id = patchId(patch);
    if (!id) throw new Error('missing PNG patch-id');
    return id;
  }
  const files = changes.map(({ paths, status, oldPng, newPng }, i) => {
    const patch = patches[i];
    if (!patch.startsWith(`diff --git a/${paths[0]} b/${paths.at(-1)}\n`)) throw new Error('unexpected PNG diff');
    const sha256 = createHash('sha256').update(status === 'D' ? oldPng : newPng).digest('hex');
    return { paths, status, sha256, patch_id: requiredId(patch) };
  });
  return { files, patch_id: requiredId(diff) };
}

function main(argv) {
  let base = 'origin/main';
  let head;
  let number;
  let json = false;
  let hashes = false;
  try {
    for (let i = 0; i < argv.length; i++) {
      if (argv[i] === '--json') json = true;
      else if (argv[i] === '--hash-table') hashes = true;
      else if (argv[i] === '--pr') {
        if (number !== undefined || !/^[1-9]\d*$/.test(argv[++i])) throw new Error('invalid PR number');
        number = Number(argv[i]);
      } else if (argv[i] === '--base' || argv[i] === '--head') {
        const flag = argv[i]; const value = argv[++i];
        if (!value || value.startsWith('--')) throw new Error(`missing value for ${flag}`);
        if (flag === '--base') base = value; else head = value;
      } else throw new Error(`unknown argument: ${argv[i]}`);
    }
    // Freeze both revisions before collecting the diff or checking GitHub.
    const resolve = ref => text(run(['rev-parse', '--verify', '--end-of-options', ref + '^{commit}'])).trim();
    base = resolve(base);
    if (head) head = resolve(head);
    const data = collect(base, head);
    let context;
    try { context = prContext(base, head, number); } catch { /* Keep hashes for the Legal request. */ }
    const result = { ...classify(data.changes, context), 'merge_base': data.merge_base, 'patch_id': data.patch_id };
    if (result.decision === 'no_legal_review_needed' && data.changes.every(c => c.oldPng || c.newPng)) {
      const evidence = goldenEvidence(data);
      result.patch_id = evidence.patch_id;
      if (hashes) result.files = evidence.files;
    } else if (hashes || result.decision === 'ask_legal') result.files = data.changes.map(({ paths, status, sha256, patch_id, undecidable }) => ({ paths, status, sha256: sha256 || null, patch_id: patch_id || null, ...(undecidable ? { error: undecidable } : {}) }));
    if (json) result.dr1 = dr1Report(data.changes, data.merge_base);
    const reasons = result.reasons.map(r => result.decision === 'no_legal_review_needed' ? r.trigger : `${r.path}: ${r.trigger}`);
    console.log(json ? JSON.stringify(result, null, 2) : `${result.decision}\n${reasons.join('\n')}\n${result.reminders.map(r => `Reminder: ${r}`).join('\n')}${result.files ? `\n${JSON.stringify(result.files, null, 2)}\nwhole patch-id: ${result.patch_id || 'unavailable'}` : ''}`);
    return result.decision === 'ask_legal' ? 2 : 0;
  } catch (error) {
    const result = { decision: 'ask_legal', reasons: [{ trigger: error.message }] };
    if (json) result.dr1 = { verdict: 'ask', reasons: result.reasons };
    console.log(json ? JSON.stringify(result, null, 2) : `ask_legal\n${error.message}`);
    return 2;
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main(process.argv.slice(2));
