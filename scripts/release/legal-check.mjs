#!/usr/bin/env node
// Run the classifier and its imported policy from a trusted, protected checkout.
import { isActionFile, isCI, isInternalDoc, isSource, isTest, isTool, matchesLegalPath } from './legal-paths.mjs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readFileSync } from 'node:fs';
import { isBuiltin } from 'node:module';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual as same } from 'node:util';
import process from 'node:process';
import { Buffer } from 'node:buffer';

const filename = /(consent|privac|datenschutz|legal|impressum|imprint|terms|nutzungsbedingungen|paywall|premium|purchase|revenuecat|subscription|billing|refund|cookie|analytics|telemetry|posthog|firebase|resend|e-?mail|retention|oauth|xcprivacy)/i;
const sensitive = /consent|einwillig|zustimm|privac|datenschutz|data.?shar|daten.?teil|\bage\b|alter|account|konto|delet|lösch|preis|price|kostenlos|free|trial|probeabo|subscription|abonnement|refund|erstattung|brand|marke(?!ting|r)|store.?availab|verfügbar|premium|permission|berechtigung/i;
const behavior = /premium|consent|einwillig|zustimm|privac|datenschutz|personal.?data|personenbezogen|retention|aufbewahr|delet|lösch|\brls\b|row.level.security|policy\s|oauth|scope|access.?key|api.?key|permission|berechtigung|analytics|telemetry|posthog|firebase|recipient|processor|empfänger|auftragsverarbeiter|app_switches|mcp_lists|host(?:ing)?|region|country|länder|\blog(?:ging)?\b|free.?text|freitext|\bai\b|\bllm\b/i;
const publication = /listing|fastlane\/metadata|store[-_ ]?(?:text|copy|metadata|description)|release[-_ ]?(?:notes|upload)|changelog|what.?s[-_ ]?new|caption|tagline|headline|title|description|slogan|promotional|keywords|(?:copy|(?<!con)text|label|message|cta|\bde|\ben)\b\s*["']?\s*[:=(]|\btype\s*\(\s*["'`]|textContent|innerHTML|\.arb\b/i;
const offer = /paywall|purchas|revenuecat|billing|subscri|refund|pric(?:e|ing)|preis|[€£]|\$\d+[.,]\d|\b(?:eur|usd|buy|kaufen|gratis)\b/i;
const transport = /\b(?:pgssl\w*|sslmode|ssl|tls|node_tls_reject_unauthorized|rejectUnauthorized)\b/i;
const personal = /display_?name|full_?name|e-?mail|phone|device_?id|idfv|ip_?address|user_?id|user_?data|cookie|tracking|sentry|\busers?\b|(?:collect|send|log|track|capture)[_-]?(?:data|event)/i;
const attribution = /licen[cs]e|copying|third[-_ .]?party|copyright|attribution|(?:^|\/)(?:notices?(?![._-](?:test|spec)\.(?:dart|[cm]?[jt]sx?)$)|ofl|vendor|fonts)(?:[-_./]|$)/i;
const licenceHeader = /^[+-][ \t]*(?:\/\/|#|--|\/\*|\*)[ \t]*(?:SPDX-License-Identifier:|copyright\b)/im;
const hold = /::: *(?:once|until)\b|\b(?:once|until)\s*=|\breleased\b|app_switches|mcp_lists/i;
const mergeHold = /\b(?:do-not-merge|legal-go|legal-hold|copy-review|hold-flip)\b/i;
const manifest = /(?:^|\/)(?:package(?:-lock)?\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?|uv\.lock|Pipfile\.lock|pubspec\.(?:yaml|lock)|deno(?:\.jsonc?|\.lock)|Podfile(?:\.lock)?|Gemfile(?:\.lock)?|Cargo\.(?:toml|lock)|go\.(?:mod|sum)|requirements[^/]*\.txt|pyproject\.toml|poetry\.lock|build\.gradle(?:\.kts)?|gradle\.lockfile|Package\.resolved)$/i;
const code = /\.(?:py|dart|swift|kt|kts|tsx?|jsx?|mjs|cjs|html?|ya?ml|jsonc?|toml|xml|plist|sql|sh)$/i;

// Dependencies can also arrive through a workflow step or its helper, with
// no manifest diff. Restoring a locked tree (e.g. npm ci) is routine CI.
const packageManager = /^(?:npm|pnpm|yarn|bun|deno|pip[\d.]*|pipx|uv|gem|brew|apt(?:-get)?|apk|dnf|yum|cargo|go|dotnet|pub|docker|composer|poetry)$/;
const runners = new Set(['npx', 'bunx', 'uvx', 'npm exec', 'npm x', 'pnpm exec', 'pnpm dlx',
  'yarn exec', 'yarn dlx', 'bun x', 'bun exec', 'pipx run', 'uv tool run', 'go run', 'docker pull', 'docker run']);
const managerValues = new Set(['-C', '--prefix', '--cwd', '--dir', '--directory', '--cache', '--cache-dir',
  '--registry', '--workspace', '--filter', '--userconfig', '--loglevel', '--project', '--python', '--config',
  '--config-file', '--option', '--target-release', '--host-architecture', '--setopt', '--releasever', '--context']);
const managerSwitches = new Set(['-g', '--global', '-y', '--yes', '-q', '-qq', '--quiet', '-s', '--silent',
  '-v', '--verbose', '--offline', '--frozen', '--locked', '--no-cache', '--no-audit', '--no-fund',
  '--ignore-scripts', '--no-install-recommends', '--help', '--version']);
const runnerValues = new Set(['-C', '--prefix', '--cwd', '--dir', '--cache', '--registry', '--package', '-p',
  '--from', '--spec', '--with', '-tags', '-modfile', '-exec', '--name']);
const runnerSwitches = new Set(['-y', '--yes', '--no-install', '--rm', '-it', '-race', '--quiet']);
const download = /\b(?:curl|wget)\s+(?:[-$"']|https?:)|\b(?:git\s+clone|deno\s+(?:run|test|cache))\b.*(?:https?:\/\/|git@|ssh:\/\/)/i;
const workflowDependency = /\b(?:uses|image|container)["']?\s*:/i;
// Git can omit the command entirely. Treat edits on either side of a
// backslash-newline as possible changes to an image, download or package.
const continuedCommand = /\\\r?\n[+-]|^[+-].*\\\r?$/m;
const shellTrace = /\b(?:set|(?:ba|da|z|k)?sh)(?:[ \t]+-+\w+)*[ \t]+-[a-zA-Z]*x|\bxtrace\b/;
const secretOutput = /\b(?:echo|printf)\b[^\n]*(?:\bsecrets(?:\.|\[)|\b\w*_(?:KEY|TOKEN|PASSWORD|SECRET|IDENTITY)\b)|\bprintenv\b/i;
const copyCheck = /\bscripts\/(?:brand-names|store-brands|checks\/auth-templates-no-draft)\b/;

// Read each side independently. Context can start a command or a sentence,
// but separate hunks must never become one logical line.
function patchSide(hunks, sign) {
  return hunks.filter(line => line[0] === sign || line[0] === ' ' || line.startsWith('@@'))
    .map(line => line.startsWith('@@') ? '' : line);
}

const protectedTopic = /legal|screenshot|listing|pric(?:e|ing)|purchas|paywall|revenuecat|billing|paid launch|\b(?:data|LK1|iap|sales?)\b/i;

function changesLegalInstructions(side) {
  // Keep wrapped instructions together, without inheriting a completed
  // instruction from unchanged context above an unrelated runbook edit.
  let instruction = '';
  let changed = false;
  for (const [i, line] of side.entries()) {
    const text = line.slice(1).trim();
    instruction += ' ' + text;
    changed ||= /^[+-]/.test(line);
    if (i + 1 < side.length && text && !/[.!?|]$/.test(text)) continue;
    if (changed) {
      const prose = instruction.replace(/\blegal-go-merge\b/gi, '');
      if ([mergeHold, attribution, protectedTopic, behavior, personal, sensitive].some(rule => rule.test(prose))) return true;
    }
    instruction = '';
    changed = false;
  }
  return false;
}

// A manager option precedes the subcommand, a runner option precedes the
// target. Unknown arity means we must compare the entire invocation.
function afterOptions(words, start, command, part) {
  // The argv splitter separates --key="value" and quoted multi-word
  // arguments. Don't mistake a fragment for the command or its target.
  if (words[start]?.startsWith('-') && /=["'`]|(?:^|\s)--?[\w-]+\s+["'`][^"'`\s]*\s/.test(part)) return null;
  const runner = runners.has(command);
  const values = runner ? runnerValues : managerValues;
  const switches = runner ? runnerSwitches : managerSwitches;
  while (words[start]?.startsWith('-')) {
    const flag = words[start++];
    if (flag === '--') break;
    if (flag.includes('=') || switches.has(flag)) continue;
    if (command === 'go run' && ['-v', '-x', '-n'].includes(flag)) continue;
    if (values.has(flag) || (command === 'docker run' && flag === '-v') ||
      (['apt', 'apt-get'].includes(command) && ['-o', '-c', '-t', '-a'].includes(flag))) start++;
    else return null;
  }
  return start;
}

function* commandDependencies(line) {
  if (/^\s*(?:#|\/\/)/.test(line)) return;
  // An installer can itself run under npx, or take quoted SDK names with
  // semicolons. Compare the entire line before splitting it into commands.
  if (download.test(line) || /\b(?:sdkmanager|install|scripts\/ci\/download\.sh)\b/.test(line)) yield line;
  for (const [spec] of line.matchAll(/\b(?:npm|jsr):[^\s'"`;)]+/g)) yield spec;

  // Match consecutive command words, including argv arrays. Deno.test and
  // an unrelated "add" in a test name are not a package manager invocation.
  for (const part of line.split(/[;|&]/)) {
    const words = part.split(/[\s'",()[\]`]+/).filter(Boolean);
    for (const [i, word] of words.entries()) {
      let command = word.replace(/^.*\//, '');
      let start = i + 1;
      if (packageManager.test(command)) {
        start = afterOptions(words, start, command, part);
        if (start !== null && ['tool', 'global', 'mod'].includes(words[start])) {
          command += ' ' + words[start++];
          start = afterOptions(words, start, command, part);
        }
        if (start === null) { yield words.slice(i); continue; }
        const action = words[start++];
        command += ' ' + action;
        if (['install', 'add', 'activate', 'i', 'create'].includes(action) ||
          ['go get', 'go mod download', 'composer require'].includes(command) ||
          (command === 'uv run' && words.some(w => /^--with\b/.test(w)))) {
          // Installers can take several packages or a source in an option.
          yield words.slice(i);
          continue;
        }
      }
      if (!runners.has(command)) continue;
      // Include package selectors such as --package, --from and the exact
      // target (including its pin), but not arguments to the program it runs.
      start = afterOptions(words, start, command, part) ?? words.length;
      const target = words[start];
      if (command === 'go run' && /^(?:\.{1,2}(?:\/|$)|\/)|\.go$/.test(target)) continue;
      yield words.slice(i, start + 1);
    }
  }
}

// A shell command can begin arbitrarily far above a changed argument.
const shellFile = path => /\.(?:sh|bash|ya?ml)$/.test(path) || path === 'scripts/fg';

function toolDependencies(path, side, snapshot) {
  const dependencies = [];
  let prefix = '';
  const source = (snapshot ?? side.map(line => line.slice(1)).join('\n')).replaceAll('\\\n', ' ');
  for (const line of source.split('\n')) {
    dependencies.push(...commandDependencies(line), ...externalImports(path, prefix + line));
    prefix = /(?:\b(?:from|import|export)|\b(?:require|import)\s*\()\s*$/.test(line) ? line + ' ' : '';
  }
  // An unchanged runner can get a different package from an assignment
  // elsewhere in the script. Do not try to evaluate shell substitutions.
  if (dependencies.some(dep => (Array.isArray(dep) ? dep.join(' ') : dep).includes('$'))) return [source];
  return dependencies;
}

// Read declarations beside the protected policy, never from the proposed head.
// The nearest project owns the import. A dependency of another project doesn't count.
function knownModule(path, spec) {
  if (/^\.\.?\//.test(spec)) return true;
  if (path.endsWith('.rb')) {
    return /^(?:csv|date|digest|fileutils|json|net\/http|open3|optparse|ostruct|pathname|set|stringio|tempfile|time|tmpdir|uri|yaml)$/.test(spec)
      || /^(?:minitest\/\w+|google\/apis\/androidpublisher_v3|spaceship|xcodeproj)$/.test(spec);
  }
  const dart = path.endsWith('.dart');
  if (dart && !spec.startsWith('package:')) return spec.startsWith('dart:') || !spec.includes(':');
  if (!dart && isBuiltin(spec)) return true;
  const dirs = path.split('/').slice(0, -1);
  if (dirs.some(dir => !/^[\w.-]+$/.test(dir) || dir === '..')) return false;
  try {
    while (dirs.length) {
      const root = new URL('../../' + dirs.join('/') + '/', import.meta.url);
      for (const file of dart ? ['pubspec.yaml'] : ['package.json', 'deno.json']) {
        const url = new URL(file, root);
        if (!existsSync(url)) continue;
        const text = readFileSync(url, 'utf8');
        if (dart) {
          const name = spec.slice('package:'.length).split('/')[0];
          if (text.startsWith('name: ' + name + '\n')) return true;
          return readFileSync(new URL('pubspec.lock', root), 'utf8').split('\n').includes('  ' + name + ':');
        }
        const data = JSON.parse(text);
        const name = spec.split('/').slice(0, spec.startsWith('@') ? 2 : 1).join('/');
        return [data.dependencies, data.devDependencies, data.imports].some(group => group && Object.hasOwn(group, name));
      }
      dirs.pop();
    }
  } catch { /* Unknown or unreadable declarations need review. */ }
  return false;
}

// Keep this check offline and independent of the runner's installed Python packages.
const pythonStdlib = new Set(`__future__ abc argparse array ast asyncio atexit base64 binascii bisect builtins bz2
calendar cmath codecs collections concurrent configparser contextlib contextvars copy csv ctypes dataclasses
datetime decimal difflib dis doctest email enum errno fcntl filecmp fileinput fnmatch fractions functools gc
getopt getpass gettext glob grp gzip hashlib heapq hmac html http importlib inspect io ipaddress itertools json
locale logging lzma math mimetypes mmap multiprocessing numbers operator os pathlib pickle pkgutil platform
plistlib posixpath pprint pwd queue random re resource runpy secrets select selectors shlex shutil signal
socket sqlite3 ssl stat statistics string struct subprocess sys sysconfig tarfile tempfile textwrap threading
time timeit tomllib traceback types typing unicodedata unittest urllib uuid warnings wave weakref webbrowser
xml xmlrpc zipfile zlib zoneinfo`.split(/\s+/));

function* externalImports(path, line) {
  if (/^\s*(?:#|\/\/)/.test(line)) return;
  const native = /^\s*(?:@testable\s+)?import\s+([\w.]+)/.exec(line)?.[1];
  if (native && path.endsWith('.swift') && !/^(?:AppKit|Flutter|Foundation|Intents|ObjectiveC|Runner|StoreKit|StoreKitTest|SwiftUI|UIKit|UserNotifications|XCTest)$/.test(native)) yield native;
  if (native && path.endsWith('.kt') && !/^(?:android|java|javax|kotlin|org\.junit|com\.snacklist\.app)\./.test(native)) yield native;
  // Static imports and re-exports, side effects, dynamic imports and CommonJS.
  const moduleRef = /(?:\b(?:import|export)\b[^;'"`]*\bfrom|^\s*(?:}\s*)?from|(?:^|;|-e\s+['"])\s*(?:import|export)|(?<![\w.])(?:require|import)\s*\(|\brequire\s+)\s*['"`]([^'"`]+)['"`]/g;
  for (const [, spec] of line.matchAll(moduleRef)) {
    if (!knownModule(path, spec)) yield spec;
  }
  // Python also runs in shell snippets and workflow steps.
  if (!/\.(?:py|sh|bash|ya?ml)$/.test(path) && path !== 'scripts/fg') return;
  const pythonImport = /(?:^|;|:|-c\s+["'])\s*(?:from\s+([\w.]+)\s+import\b|import\s+([\w., \t]+))|\b(?:__import__|import_module)\(\s*['"]([\w.]+)/g;
  for (const [, from, imports, dynamic] of line.matchAll(pythonImport)) {
    if ((from ?? dynamic)?.startsWith('.')) continue;
    for (const item of (from ?? imports ?? dynamic).split(',')) {
      const name = item.trim().split(/[.\s]/)[0];
      if (pythonStdlib.has(name)) continue;
      if (name === 'numpy' && path.startsWith('marketing/social/')) continue;
      if (path.endsWith('.py') && !path.includes('..') && /^[\w./-]+$/.test(path)
        && existsSync(new URL('../../' + path.replace(/[^/]+$/, name + '.py'), import.meta.url))) continue;
      yield name;
    }
  }
}

function pubVersionBump(from, to) {
  const version = /^([~^]?\d+\.\d+\.\d+)(?:\+(\d+))?$/;
  const a = version.exec(from);
  const b = version.exec(to);
  if (!a || !b) return false;
  if (a[1] !== b[1]) return bump(a[1], b[1]);
  return b[2] !== undefined && (a[2] === undefined || BigInt(a[2]) < BigInt(b[2]));
}

function bump(from, to) {
  const version = /^([~^]?)(\d+\.\d+\.\d+)$/;
  const a = typeof from === 'string' && version.exec(from);
  const b = typeof to === 'string' && version.exec(to);
  return a && b && a[1] === b[1] && a[2].localeCompare(b[2], 'en', { numeric: true }) < 0;
}

// Apply only permitted substitutions to the old snapshot. Comparing the entire
// result catches new/removed transitive packages, licences, scripts and sources.
function npmBump(path, before, after) {
  const parse = text => {
    const data = JSON.parse(text);
    // Reject duplicate keys and ambiguous spellings, allowing JSON whitespace.
    if (JSON.stringify(data) !== text.replace(/("(?:[^"\\]|\\.)*")|\s+/g, '$1')) throw new Error('ambiguous JSON');
    return data;
  };
  const a = parse(before);
  const b = parse(after);
  const manifestOnly = path.endsWith('package.json');
  const packages = manifestOnly ? { '': a } : a.packages;
  let updated = false;
  for (const [key, from] of Object.entries(packages)) {
    const to = manifestOnly ? b : b.packages[key];
    if (same(from, to)) continue;
    if (key && from.version !== to.version) {
      const name = key.split('node_modules/').at(-1);
      if (!key.startsWith('node_modules/') || from.name || from.link || !bump(from.version, to.version)) return false;
      const tarball = version => 'https://registry.npmjs.org/' + name + '/-/' + name.split('/').at(-1) + '-' + version + '.tgz';
      if (from.resolved !== undefined) {
        if (from.resolved !== tarball(from.version)) return false;
        from.resolved = tarball(to.version);
      }
      if (from.integrity && typeof to.integrity === 'string' && /^sha(?:1|256|384|512)-[A-Za-z0-9+/]+=*$/.test(to.integrity)) {
        from.integrity = to.integrity;
      }
      from.version = to.version;
      updated = true;
    }
    for (const field of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies']) {
      for (const [name, old] of Object.entries(from[field] ?? {})) {
        const next = to[field]?.[name];
        if (old === next) continue;
        if (!bump(old, next)) return false;
        from[field][name] = next;
        updated = true;
      }
    }
  }
  return updated && same(a, b);
}

// Pub's simple dependency scalars, local app version and hosted packages. Keep the
// version and its archive hash together, leaving all other YAML untouched.
function pubBump(path, before, after) {
  const lines = before.split('\n');
  const next = after.split('\n');
  if (lines.length !== next.length) return false;
  let section;
  let updated = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line === next[i]) {
      if (/^\S/.test(line)) section = line;
      continue;
    }
    if (path.endsWith('.yaml') && ['dependencies:', 'dev_dependencies:'].includes(section)) {
      const [, name, old] = /^ {2}(\w+): (\S+)$/.exec(line) ?? [];
      if (!name || !next[i].startsWith('  ' + name + ': ') || !pubVersionBump(old, next[i].slice(name.length + 4))) return false;
    } else if (path === 'app/widgetbook/pubspec.lock' && section === 'packages:'
      && lines[i - 3] === '      path: ".."' && lines[i - 2] === '      relative: true' && lines[i - 1] === '    source: path') {
      // Widgetbook records the app's version without an archive or hash.
      const local = /^ {4}version: "(\d+\.\d+\.\d+)(\+\d+)?"$/;
      const from = local.exec(line);
      const to = local.exec(next[i]);
      if (!from || !to || from[2] !== to[2] || !bump(from[1], to[1])) return false;
    } else if (path.endsWith('.lock') && section === 'packages:') {
      const hosted = /^ {6}sha256: ("?)[a-f0-9]{64}\1\n {6}url: "https:\/\/pub\.dev"\n {4}source: hosted\n {4}version: "([\d.]+(?:\+\d+)?)"$/;
      const name = /^ {6}name: (\w+)$/.exec(lines[i - 1])?.[1];
      const version = rows => hosted.exec(rows.slice(i, i + 4).join('\n'))?.[2];
      if (!name || !pubVersionBump(version(lines), version(next))) return false;
      i += 3;
    } else return false;
    updated = true;
  }
  return updated;
}

function versionOnly({ paths: [path], before, after }) {
  if (!before || !after) return false;
  try {
    if (/(?:^|\/)(?:package(?:-lock)?|npm-shrinkwrap)\.json$/.test(path)) return npmBump(path, before, after);
    if (/pubspec\.(?:yaml|lock)$/.test(path)) return pubBump(path, before, after);
  } catch { /* Missing nodes or malformed snapshots require review. */ }
  return false;
}

// Keep context and hunk boundaries on both sides so that removing a step
// and adding it elsewhere cannot count as updating an existing pin.
function actionPinsOnly(hunks) {
  const pin = /^[+-]( *(?:- +)?uses: +[\w.-]+\/[\w.-]+(?:\/[\w.-]+)*@)([a-f0-9]{40})(?: +# v?\d+(?:\.\d+){0,2})?$/;
  const before = hunks.filter(line => !line.startsWith('+'));
  const after = hunks.filter(line => !line.startsWith('-'));
  if (before.length !== after.length) return false;
  let updated = false;
  for (const [i, line] of before.entries()) {
    if (line === after[i]) continue;
    const from = pin.exec(line);
    const to = pin.exec(after[i]);
    if (!from || !to || from[1] !== to[1] || from[2] === to[2]) return false;
    updated = true;
  }
  return updated;
}

// Verify every hunk's declared line counts; an incomplete patch must never pass.
function completePatch(patch, emptyFileVerified) {
  if (!patch || !patch.startsWith('diff --git ')) return false;
  if (!patch.endsWith('\n') && !patch.endsWith('\n\\ No newline at end of file')) return false;
  if (patch.includes('\0') || /^(?:Binary files |GIT binary patch|[+-]Subproject commit |(?:index .*|.*mode) 1[26]0000$)/m.test(patch)) return false;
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
  return hunks > 0 || emptyFileVerified === true;
}

const reminders = [
  'Section 4.8: check PR description, commits and changelog claims; review combined release notes before publication.',
  'Section 4.9: check labels, branch and unresolved Legal asks or reviews; recheck labels and description immediately before merge.',
  'Sections 4.4, 4.5 and 4.10: check manual switches, production SQL/configuration and external publication separately.',
];

// Conservative lexical checks: uncertain dependency changes go to Legal.
export function classify(changes) {
  const reasons = [];
  const add = (path, trigger) => reasons.push({ path, trigger });
  for (const change of changes) {
    const { paths, patch, undecidable } = change;
    if (!paths?.length || paths.some(p => !p)) { add(null, 'missing file path'); continue; }
    const path = paths.at(-1);
    if (undecidable || typeof patch !== 'string' || !completePatch(patch, change.emptyFileVerified)) {
      add(path, undecidable || 'missing, incomplete or uninspectable patch');
      continue;
    }
    if (paths.length !== 1 || (change.status && !/^(?:[AMD]|untracked)$/.test(change.status))) {
      for (const name of paths) add(name, 'rename, copy or unsupported file change');
      continue;
    }
    if (attribution.test(path) || licenceHeader.test(patch)) add(path, 'licence or third-party assets');
    if (manifest.test(path)) {
      if (!versionOnly(change)) add(path, 'section 4.6 dependency or licence change requires review');
      continue;
    }
    const hunks = patch.slice(patch.indexOf('\n@@')).split('\n');
    const workflow = isActionFile(path);
    if (workflow && !/^old mode /m.test(patch) && actionPinsOnly(hunks)) continue;
    const ci = isCI(path);
    const tooling = ci || isTool(path);
    const test = isTest(path);
    // Read both sides of every hunk, including lines beginning with ++ or --.
    const lines = hunks.filter(line => /^[+-]/.test(line)).map(line => line.slice(1));
    const changed = lines.filter(line => !ci || !/^\s*permissions:\s*$/.test(line)).join('\n');
    if (attribution.test(changed)) add(path, 'licence or third-party assets');
    // Test source can bring in dependencies. Fixture data can quote example imports.
    if (test && !isSource(path)) continue;
    const before = patchSide(hunks, '-');
    const after = patchSide(hunks, '+');
    if ((test || tooling || code.test(path)) &&
      (continuedCommand.test(patch) || (workflow && workflowDependency.test(changed)) ||
        !same(toolDependencies(path, before, change.before), toolDependencies(path, after, change.after)))) {
      add(path, 'section 4.6 unverified tool or action dependency');
    }
    if (test) continue;
    const internalDoc = isInternalDoc(path);
    if (!tooling && matchesLegalPath(path)) add(path, 'section 1 path');
    else if (!tooling && !internalDoc) add(path, 'shipped or unclassified file requires review');
    if (!ci && !internalDoc && filename.test(path)) add(path, 'section 4.1 filename');

    if (internalDoc && (changesLegalInstructions(before) || changesLegalInstructions(after))) {
      add(path, 'protected instructions in CI or deployment notes');
    }
    if (hold.test(changed)) add(path, 'section 4.4 hold or switch');
    if (tooling || code.test(path)) {
      // CI can read a hold to decide which jobs to run (#1010).
      if (mergeHold.test(changed) && (!ci || /legal-go|--remove-label|--add-label|gh pr merge/i.test(changed))) {
        add(path, 'section 4.9 Legal merge hold');
      }
      if (copyCheck.test(changed)) add(path, 'section 4.2 copy policy check');
      if (shellTrace.test(changed) || secretOutput.test(changed)) add(path, 'section 4.7 shell output can expose credentials');
      if (/no-hardcoded-ui-text|(?:lint|ast-grep|squawk)[-_: ](?:ignore|suppress|disable)|(?:#|\/\/)\s*(?:ignore|suppress|disable)/i.test(changed)) add(path, 'section 4.2 lint suppression');
      const prose = !ci && lines.some(line => {
        if (/^\s*(?:console\.\w+|print|echo)\b/.test(line)) return false;
        // Ignore a static diagnostic, keeping any strings in its guard.
        // A possessive in a comment (main's history) doesn't open a string.
        const words = /^\s*#/.test(line) ? line.replace(/(?<=\p{L})'(?=\p{L})/gu, '')
          : line.replace(/\bthrow new Error\((["'])[\w .!?,:()-]+\1\);?\s*$/g, '');
        return /["'`]\p{L}[’'!.,?\p{L}]* +\p{L}/u.test(words);
      });
      // Action and input descriptions are CI metadata. Still inspect the value
      // and leave fields in embedded scripts intact.
      const copy = ci && path.startsWith('.github/actions/') ? changed.replace(/^(?: {4})?description:/gm, '') : changed;
      if (prose || publication.test(copy) || offer.test(changed)) add(path, 'public copy, store metadata or paid offer');
      if (lines.some(line => sensitive.test(line) && /["'`]/.test(line))) add(path, 'section 4.2 sensitive copy or localization');
      // Static progress messages cannot log variables. Still check their text.
      const flow = changed.replace(/^\s*(?:console\.\w+|print)\((["'][\w .!-]+["'])\);?\s*$/gm, '$1')
        .replace(/^[ \t]*log[ \t]+(["'][\w .!-]+["'])[ \t]*$/gm, '$1');
      if (behavior.test(flow) || transport.test(flow)) add(path, 'section 4.3/4.5/4.7 sensitive behavior');
      // CI checks the PR author's GitHub identity when deciding which jobs may run.
      const data = ci ? changed.replace(/\b(?:github\.event\.pull_request|pr)\.user\??\.(?:id|login)\b/g, '') : changed;
      if (personal.test(data)) add(path, 'section 4.7 personal data handling requires review');
      // URLs can introduce external recipients even without a recognizable name.
      if (/https?:\/\/|\b(?:curl|wget)|\b(?:fetch|send|request|track|capture|log|print)\s*\(|\bconsole\.(?:info|debug|log|warn|error)\s*\(/i.test(flow)) add(path, 'section 4.7 external recipient or data flow requires review');
    }
  }
  return { decision: reasons.length ? 'ask_legal' : 'no_legal_review_needed', reasons, reminders };
}

function run(args, input) {
  const p = spawnSync('git', args, { input, maxBuffer: 64 * 1024 * 1024 });
  if (p.error || p.status !== 0) throw new Error(`git ${args[0]} failed: ${p.error?.message || p.stderr.toString().trim()}`);
  return p.stdout;
}
function text(buffer) { return new TextDecoder('utf-8', { fatal: true }).decode(buffer); }
function patchId(patch) {
  if (!patch.length) return null;
  return text(run(['patch-id', '--stable'], patch)).trim().split(/\s+/)[0] || null;
}
function collect(base, head) {
  const mergeBase = text(run(['merge-base', base, head || 'HEAD'])).trim();
  const range = head ? [mergeBase, head] : [mergeBase];
  const args = ['diff', '--unified=3', '--no-ext-diff', '--no-textconv', '--find-renames', '--find-copies', '--find-copies-harder', ...range];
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
        patch = run([...args, '--', ...change.paths]);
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
      if (change.paths.some(p => manifest.test(p) || shellFile(p))) {
        const status = change.status[0];
        change.before = status === 'A' || change.status === 'untracked' ? '' : text(run(['show', `${mergeBase}:${change.paths[0]}`]));
        change.after = status === 'D' ? '' : text(bytes);
      }
      // Git emits no hunks for a verified empty-file add/delete or pure rename/copy.
      if (!/^@@/m.test(change.patch) && change.status !== 'untracked') {
        const status = change.status[0];
        if ((status === 'A' || status === 'D') && bytes.length === 0 && /^(?:new file mode|deleted file mode)/m.test(change.patch)) {
          change.emptyFileVerified = true;
        } else if ((status === 'R' || status === 'C') && /^similarity index 100%$/m.test(change.patch)) {
          const original = run(['show', `${mergeBase}:${change.paths[0]}`]);
          change.emptyFileVerified = original.equals(bytes);
        }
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
