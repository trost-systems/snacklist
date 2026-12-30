#!/usr/bin/env node
// Run the classifier and its imported policy from a trusted, protected checkout.
import { matchesLegalPath } from '../../ops/release-guard/lib/lead-legal-paths.mjs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import process from 'node:process';
import { Buffer } from 'node:buffer';

const filename = /(consent|privac|datenschutz|legal|impressum|imprint|terms|nutzungsbedingungen|paywall|premium|purchase|revenuecat|subscription|billing|refund|cookie|analytics|telemetry|posthog|firebase|resend|e-?mail|retention|oauth|xcprivacy)/i;
const sensitive = /consent|einwillig|zustimm|privac|datenschutz|data.?shar|daten.?teil|\bage\b|alter|account|konto|delet|lösch|preis|price|kostenlos|free|trial|probeabo|subscription|abonnement|refund|erstattung|brand|marke|store.?availab|verfügbar|premium|permission|berechtigung/i;
const behavior = /premium|consent|einwillig|zustimm|privac|datenschutz|personal.?data|personenbezogen|retention|aufbewahr|delet|lösch|\brls\b|row.level.security|policy\s|oauth|scope|access.?key|api.?key|permission|berechtigung|analytics|telemetry|posthog|firebase|recipient|processor|empfänger|auftragsverarbeiter|app_switches|mcp_lists|host(?:ing)?|region|country|länder|log(?:ging)?|free.?text|freitext|\bai\b|\bllm\b/i;
const hold = /::: *(?:once|until)\b|\b(?:once|until)\s*=|\breleased\b|app_switches|mcp_lists/i;
const sdk = /gotrue|auth|e-?mail|push|openai|anthropic|gemini|purchases_flutter|revenuecat|posthog|firebase|supabase|google_sign_in|sign_in_with_apple|speech_to_text|resend|sentry|camera|location|speech|analytics|purchase|device.?id|\bai\b/i;
const manifest = /(?:^|\/)(?:package(?:-lock)?\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?|uv\.lock|Pipfile\.lock|pubspec\.(?:yaml|lock)|deno(?:\.jsonc?|\.lock)|Podfile(?:\.lock)?|Gemfile(?:\.lock)?|Cargo\.(?:toml|lock)|go\.(?:mod|sum)|requirements[^/]*\.txt|pyproject\.toml|poetry\.lock|build\.gradle(?:\.kts)?|gradle\.lockfile|Package\.resolved)$/i;
const code = /\.(?:py|dart|swift|kt|kts|tsx?|jsx?|mjs|cjs|html?|ya?ml|jsonc?|toml|xml|plist|sql|sh)$/i;

// Verify every hunk's declared line counts; an incomplete patch must never pass.
function completePatch(patch, emptyFileVerified) {
  if (!patch || !patch.startsWith('diff --git ')) return false;
  if (!patch.endsWith('\n') && !patch.endsWith('\n\\ No newline at end of file')) return false;
  if (/^(?:Binary files |GIT binary patch)/m.test(patch)) return false;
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
    for (const path of paths) {
      if (matchesLegalPath(path)) add(path, 'section 1 path');
      if (!path.startsWith('docs/') && filename.test(path)) add(path, 'section 4.1 filename');
    }
    const path = paths.at(-1);
    if (undecidable || typeof patch !== 'string' || !completePatch(patch, change.emptyFileVerified)) { add(path, undecidable || 'missing, empty or incomplete patch'); continue; }
    if (/^(?:Binary files |GIT binary patch)/m.test(patch)) { add(path, 'binary patch cannot be inspected'); continue; }
    const lines = patch.split('\n').filter(line => /^[+-]/.test(line) && !/^(?:\+\+\+|---)/.test(line)).map(line => line.slice(1));
    const changed = lines.join('\n');
    if (hold.test(changed)) add(path, 'section 4.4 hold or switch');
    if (paths.some(p => code.test(p))) {
      if (/no-hardcoded-ui-text|(?:lint|ignore|suppress|disable)[-_: ]/i.test(changed)) add(path, 'section 4.2 lint suppression');
      if (sensitive.test(changed) && /["'`]/.test(changed)) add(path, 'section 4.2 sensitive copy or localization');
      if (behavior.test(changed)) add(path, 'section 4.3/4.5/4.7 sensitive behavior');
      if (/\b(?:display_?name|full_?name|email|phone|device_?id|idfv|ip_?address|personal_?data)\b/i.test(changed)) add(path, 'section 4.7 personal data handling requires review');
      // Lexical analysis cannot prove arbitrary shipped code has no indirect effect.
      if (/^(?:app\/lib|app\/ios|app\/android|supabase|site|mcp-proxy|alexa)\//.test(path)) add(path, 'shipped code requires semantic review');
      // URLs can introduce external recipients even without a recognizable name.
      if (/https?:\/\/|\b(?:fetch|send|request|track|capture|log|print)\s*\(|\bconsole\.(?:info|debug|log|warn|error)\s*\(/i.test(changed)) add(path, 'section 4.7 external recipient or data flow requires review');
    }
    if (paths.some(p => manifest.test(p))) {
      if (sdk.test([changed, change.before, change.after].join('\n'))) add(path, 'section 4.6 sensitive dependency');
      if (/licen[cs]e/i.test(changed) || /(?:^|\/)licen[cs]e/i.test(path)) add(path, 'section 4.6 license');
      // Inspect both complete snapshots when available. Any manifest change is held: without
      // a format-specific dependency graph removals and license changes cannot be ruled out.
      add(path, 'section 4.6 dependency or license change requires review');
      // Without a format-specific dependency graph, additions cannot be proven non-runtime.
      if (patch.split('\n').some(line => /^\+(?!\+\+)/.test(line) && /[a-z]/i.test(line))) add(path, 'section 4.6 dependency addition or version requires review');
    }
    if (/(?:^|\/)(?:licen[cs]e|copying)(?:\.|$)/i.test(path)) add(path, 'section 4.6 license');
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
  const args = ['diff', '--no-ext-diff', '--no-textconv', '--find-renames', '--find-copies', '--find-copies-harder', ...range];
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
      if (change.paths.some(p => manifest.test(p))) {
        const status = change.status[0];
        change.before = status === 'A' || change.status === 'untracked' ? '' : text(run(['show', `${mergeBase}:${change.paths[0]}`]));
        change.after = status === 'D' ? '' : head ? text(run(['show', `${head}:${change.paths.at(-1)}`])) : text(readFileSync(change.paths.at(-1)));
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
