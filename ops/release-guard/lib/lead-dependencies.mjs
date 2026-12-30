// Conservative version-only diffs for Snacklist's two Dependabot ecosystems.
// Unknown formats are manual. Nothing below installs or executes a dependency.
import { createHash } from 'node:crypto';
import { isDeepStrictEqual as same } from 'node:util';

const pub = 'app/pubspec.yaml';
const lock = 'app/pubspec.lock';
const widget = 'app/widgetbook/pubspec.lock';
const npm = 'e2e/package.json';
const npmLock = 'e2e/package-lock.json';
export const manifest = path => [pub, lock, widget, npm, npmLock].includes(path);
const sensitive = /purchas|revenue.?cat|billing|payment|in.app|paywall|stripe|analytics|telemetry|posthog|firebase|flutterfire|supabase|gotrue|sentry|auth|oauth|openid|sign.?in|jwt|jose|pkce|credential|push|notification|messaging|resend|e?mail|speech|microphone|recording|camera|image.pick|location|geo(?:code|locator)|device.info|identifier|advertis|tracking|modelcontextprotocol|(?:^|[@/_.-])(?:ai|mcp|openai|llm|gemini|anthropic)(?:$|[/_.-])/i;
const numeric = /^(?:0|[1-9]\d{0,7})\.(?:0|[1-9]\d{0,7})\.(?:0|[1-9]\d{0,7})$/;
const check = ok => { if (!ok) throw new Error('Unsupported or ambiguous dependency delta'); };
const object = value => Boolean(value && typeof value === 'object' && !Array.isArray(value));

// Guard derives the expected value from the complete verified blobs. The
// independent reviewer derives its value from npm's actual output files.
export function npmDigest(manifestText, lockText) {
  return createHash('sha256').update(JSON.stringify([
    'snacklist/npm-reproduction/v1', manifestText, lockText,
  ])).digest('hex');
}

function version(notes, name, from, to) {
  check(numeric.test(from) && numeric.test(to));
  const left = from.split('.').map(Number);
  const right = to.split('.').map(Number);
  const first = left.findIndex((n, i) => n !== right[i]);
  check(first >= 0 && right[first] > left[first]);
  if (first === 0 || left[0] === 0 && first === 1) notes.targeted = true;
  if (sensitive.test(name)) notes.legal.add('sensitive-sdk');
  notes.updates.push({ name, from, to });
}

// Only the repository's exact canonical JSON format is accepted. This also
// refuses duplicate keys, escaped aliases and trailing unparsed input.
function json(value) {
  const data = JSON.parse(value);
  check(object(data) && JSON.stringify(data, null, 2) + '\n' === value);
  return data;
}

function npmPackage(name, row) {
  const leaf = name.split('/').at(-1);
  check(/^(?:@[\w.-]+\/)?[\w.-]+$/.test(name) && object(row) && row.dev === true &&
    !row.link && !row.hasInstallScript && !row.scripts && !row.inBundle && !row.name &&
    numeric.test(row.version) && typeof row.license === 'string' && row.license.trim() &&
    /^sha512-[A-Za-z0-9+/]{86}==$/.test(row.integrity) &&
    row.resolved === 'https://registry.npmjs.org/' + name + '/-/' + leaf + '-' + row.version + '.tgz');
}

// A changed edge must resolve to the corresponding public package in
// the same lock. Refuse aliases, new scripts, new sources, unaccounted
// flags, and changes to other package metadata.
function checkEdges(name, from, to, a, b) {
  const stable = row => Object.fromEntries(Object.entries(row)
    .filter(([key]) => !['version', 'integrity', 'resolved', 'dependencies', 'optionalDependencies'].includes(key)));
  check(same(stable(from), stable(to)));
  for (const kind of ['dependencies', 'optionalDependencies']) {
    const before = from[kind] ?? {};
    const after = to[kind] ?? {};
    check(object(before) && object(after));
    for (const dep of new Set([...Object.keys(before), ...Object.keys(after)])) {
      if (before[dep] === after[dep]) continue;
      if (!Object.hasOwn(before, dep) || !Object.hasOwn(after, dep)) {
        check(name === 'typescript' && kind === 'optionalDependencies' && /^@typescript\/typescript-[\w-]+$/.test(dep));
      }
      for (const [edges, nodes] of [[before, a], [after, b]]) {
        if (!Object.hasOwn(edges, dep)) continue;
        const row = nodes['node_modules/' + dep];
        npmPackage(dep, row);
        check(edges[dep] === row.version);
      }
    }
  }
}

function npmUpdates(files, result) {
  const packages = [];
  for (const side of ['before', 'after']) {
    const file = json(files.get(npm)[side]);
    const graph = json(files.get(npmLock)[side]);
    const root = graph.packages[''];
    check(graph.lockfileVersion === 3 && object(root) && object(file.devDependencies) &&
      same(root.devDependencies, file.devDependencies) && !file.dependencies);
    packages.push({ file, graph, root, nodes: graph.packages });
  }
  const [a, b] = packages;
  check(same({ ...a.graph, packages: null }, { ...b.graph, packages: null }) &&
    same({ ...a.root, devDependencies: null }, { ...b.root, devDependencies: null }) &&
    same({ ...a.file, devDependencies: null }, { ...b.file, devDependencies: null }) &&
    same(Object.keys(a.file.devDependencies), Object.keys(b.file.devDependencies)));
  const direct = new Set();
  for (const [name, old] of Object.entries(a.file.devDependencies)) {
    const value = b.file.devDependencies[name];
    if (value === old) continue;
    check(typeof old === 'string' && typeof value === 'string' &&
      old.startsWith('^') === value.startsWith('^') &&
      old.replace(/^\^/, '') === a.nodes['node_modules/' + name]?.version &&
      value.replace(/^\^/, '') === b.nodes['node_modules/' + name]?.version);
    direct.add(name);
  }
  check(direct.size);
  const typeScriptUpdate = direct.has('typescript');
  for (const key of new Set([...Object.keys(a.nodes), ...Object.keys(b.nodes)])) {
    const from = a.nodes[key];
    const to = b.nodes[key];
    if (!key || same(from, to)) continue;
    check(key.startsWith('node_modules/'));
    const name = key.slice('node_modules/'.length);
    if (sensitive.test(name)) result.legal.add('sensitive-sdk');
    if (!from || !to) {
      // TypeScript adds optional dev-only builds for new CPU/OS pairs.
      const pkg = from || to;
      const parent = (from ? a : b).nodes['node_modules/typescript'];
      npmPackage(name, pkg);
      check(typeScriptUpdate && /^@typescript\/typescript-[\w-]+$/.test(name) &&
        pkg.optional === true && parent?.optionalDependencies?.[name] === pkg.version &&
        parent.version === pkg.version && parent.license === pkg.license &&
        Object.keys(pkg).every(k => ['version', 'resolved', 'integrity', 'cpu', 'dev', 'license', 'optional', 'os', 'engines'].includes(k)));
      continue;
    }
    npmPackage(name, from);
    npmPackage(name, to);
    check(from.integrity !== to.integrity);
    checkEdges(name, from, to, a.nodes, b.nodes);
    version(result, name, from.version, to.version);
    if (Object.hasOwn(a.file.devDependencies, name)) check(direct.delete(name));
  }
  check(!direct.size);
  result.proofs.add('reproduced-npm-lock');
  if (!result.legal.size) result.npmDigest = npmDigest(files.get(npm).after, files.get(npmLock).after);
}

// The protected manifest supplies the structure. Permit replacements of
// single, unquoted version scalars only. All other bytes, section names,
// source fields, comments, overrides and SDK entries stay fixed.
function pubVersions(input, result) {
  const lines = input.before.split('\n');
  const next = input.after.split('\n');
  check(lines.length === next.length);
  const bumped = new Map();
  let section = '';
  for (const [i, line] of lines.entries()) {
    if (/^\S/.test(line) && !line.startsWith('#')) section = line;
    if (line === next[i]) continue;
    const pattern = /^ {2}([a-z0-9_]+): (\^?)([0-9.]+)$/;
    const a = pattern.exec(line);
    const b = pattern.exec(next[i]);
    check(a && b && a[1] === b[1] && a[2] === b[2] && !bumped.has(a[1]));
    if (section === 'environment:') {
      check(['sdk', 'flutter'].includes(a[1]));
      result.targeted = true;
      version(result, 'sdk:' + a[1], a[3], b[3]);
    } else {
      check(section === 'dependencies:' || section === 'dev_dependencies:');
      bumped.set(a[1], { direct: section === 'dependencies:' ? 'main' : 'dev', from: a[3], to: b[3] });
    }
  }
  return bumped;
}

function pubLock(text) {
  const parts = text.split(/^packages:\n/m);
  check(parts.length === 2);
  const [body, sdks, ...other] = parts[1].split(/^sdks:\n/m);
  check(!other.length && sdks);
  const blocks = new Map();
  for (const value of body.split(/(?=^ {2}[a-z0-9_]+:\n)/m)) {
    const name = /^ {2}([a-z0-9_]+):\n/.exec(value)?.[1];
    check(name && !blocks.has(name));
    blocks.set(name, value);
  }
  return { header: parts[0], sdks, blocks };
}

function hosted(name, block) {
  const match = /^ {2}([a-z0-9_]+):\n {4}dependency: (transitive|"direct (?:main|dev)")\n {4}description:\n {6}name: ([a-z0-9_]+)\n {6}sha256: ("?)([a-f0-9]{64})\4\n {6}url: "https:\/\/pub\.dev"\n {4}source: hosted\n {4}version: "([0-9.]+)"\n$/.exec(block);
  check(match && match[1] === name && match[3] === name);
  return { dependency: match[2], hash: match[5], version: match[6] };
}

function pubUpdates(files, result) {
  const direct = pubVersions(files.get(pub), result);
  const archives = new Map();
  check(direct.size > 0 || result.targeted);
  for (const path of [lock, widget]) {
    const input = files.get(path);
    if (!input && path === widget) continue;
    const a = pubLock(input.before);
    const b = pubLock(input.after);
    check(a.header === b.header && a.sdks === b.sdks && same([...a.blocks.keys()], [...b.blocks.keys()]));
    for (const [name, value] of a.blocks) {
      const replacement = b.blocks.get(name);
      if (value === replacement) continue;
      const from = hosted(name, value);
      const to = hosted(name, replacement);
      check(from.dependency === to.dependency && from.hash !== to.hash);
      if (path === lock && from.dependency !== 'transitive') {
        const change = direct.get(name);
        check(change && from.dependency === '"direct ' + change.direct + '"' &&
          change.from === from.version && change.to === to.version);
        direct.delete(name);
      }
      version(result, name, from.version, to.version);
      const pair = [name, from.version, to.version, from.hash, to.hash];
      archives.set(JSON.stringify(pair), pair);
      result.proofs.add('unchanged-pub-licenses');
    }
    result.proofs.add(path === widget ? 'reproduced-widgetbook-lock' : 'reproduced-pub-lock');
  }
  check(!direct.size && archives.size && archives.size <= 16);
  if (!result.legal.size) {
    result.pubArchives = [...archives.values()];
    result.pubDigest = pubDigest(files.get(pub).after, files.get(lock).after, files.get(widget)?.after);
  }
}

// An omitted Widgetbook lock must be reproduced unchanged against the
// protected base. A changed one contributes its complete proposed bytes.
export function pubDigest(manifestText, lockText, widgetText) {
  return createHash('sha256').update(JSON.stringify([
    'snacklist/pub-reproduction/v1', manifestText, lockText, widgetText ?? null,
  ])).digest('hex');
}

export function inspectDependencies(changes) {
  const result = { updates: [], legal: new Set(), proofs: new Set(), targeted: false };
  try {
    const files = new Map(changes.map(f => [f.path, f]));
    check(files.size === changes.length && changes.every(f => f.status === 'modified' && !f.previous && manifest(f.path)));
    if (files.has(npm) && files.has(npmLock) && files.size === 2) npmUpdates(files, result);
    else {
      check(files.has(pub) && files.has(lock) && !files.has(npm) && !files.has(npmLock));
      pubUpdates(files, result);
    }
    check(result.updates.length);
  } catch {
    // Includes new runtime packages, changed licenses or sources, and
    // invalid or incomplete lock graphs. Do not rely on the PR title.
    result.legal.add('unverified-dependencies');
  }
  return { ...result, legal: [...result.legal], proofs: [...result.proofs] };
}
