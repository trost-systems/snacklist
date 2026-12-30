// Read-only triage. No result grants authority to merge, run code or ship.
// Always evaluate full merge-base changes. Never reuse the truncated inbox view.
import { createHash } from 'node:crypto';
import { bot, repoId } from './github.mjs';
import { unsafePath } from './repair.mjs';
import { inspectDependencies, manifest } from './lead-dependencies.mjs';
import { matchesLegalPath } from './lead-legal-paths.mjs';

const dependabot = 49699333;
const dependencies = 12821852054;
const stopLabel = 12892604149;
const issue = /^PostHog-Issue: https:\/\/eu\.posthog\.com\/project\/319492\/error_tracking\/([0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})\/?$/;
const sensitiveName = /consent|privac|datenschutz|legal|impressum|imprint|terms|nutzungsbedingungen|paywall|premium|purchase|revenuecat|subscription|billing|refund|cookie|analytics|telemetry|posthog|firebase|resend|e-?mail|retention|oauth|xcprivacy/i;
const protectedName = /(?:^|\/)(?:AGENTS\.md|CODEOWNERS|\.env[^/]*|vercel\.json|\.github|\.githooks|\.git(?:attributes|modules|config)|\.gitleaks[^/]*|\.agents|\.claude|\.cursor)(?:$|\/)|\.(?:p8|p12|pem|key|jks|keystore|mobileprovision)$|(?:workflow|deploy|signing|storekit|secret|ruleset|credential|vercel|access.?key|service.?account|controller|merge.?queue|hold.?flip)/i;
const internal = /^(?:docs\/[\w/-]+\.md|tool\/hotspots\/[\w/-]+\.(?:py|mjs|md|tsv)|scripts\/ci-timings\.sh)$/;
const dart = /^app\/lib\/(list|trip|tips|design|more|review|settings|guides|log)\/[\w/-]+\.dart$/;
const testFile = /^(?:app\/test\/[\w/-]+_test\.dart|e2e\/tests\/[\w/-]+\.spec\.ts)$/;
const exception = /(?:ignore_for_file|(?:ast-grep-|squawk-)?ignore\s*[:=]|(?:deno-lint|coverage|eslint|prettier|ts-)\s*[-:]?(?:ignore|disable)|no-hardcoded-ui-text|noqa|@ts-nocheck|dart format off)/i;
const copy = /consent|privac|datenschutz|einwillig|zustimm|legal|impressum|terms.?of|nutzungsbeding|paywall|premium|purchas|revenue.?cat|subscri|billing|refund|cookie|permission|entitlement|personal.?data|delete.?account|account.?delet|store.?availab|(?:price|free.?trial|pricing|kostenlos|preis|gratis|kaufen|kündig|abonnement|rückerstatt|widerruf|verfügbar)|(?:\b(?:free|trial|abo|konto|age|account|sharing|deletion|brand|apple|amazon|google|siri|alexa|anthropic|openai|chatgpt|gemini|copilot|chf|eur|usd)\b)|[€£]|\$\s*\d/iu;
const feature = /(?::::\s*(?:once|until)\b|\b(?:once|until|hold|flag)\s*[:=]|["']?released["']?\s*[:=]|app[_-]?switch|mcp[_-]lists|posthog|feature.?flag|remote.?config|dart-define|fromEnvironment|vercel|isFeatureEnabled)/i;
const personal = /analytics|telemetry|firebase|supabase|sentry|resend|e-?mail|retention|oauth|device.?id|tracking|log.?event|user.?id|access.?key|access.?token|grant.?access|revoke|delete.?user|remove.?user|session.?id|role.?policy|rls.?policy|row.?level|is.?admin|share.?list|(?:https?|wss?):|(?:^|[^\w])(?:debugPrint|print|log|logger\.\w+|console\.\w+|track|capture|requestPermissions?|fetch)\s*\(|(?:HttpClient|WebSocket|MethodChannel|launchUrl|SharedPreferences|setUser|identify|Geolocator|Microphone|Camera)/i;
const publicText = /(?:\b(?:Text(?:Span)?|Tooltip|SnackBar|Semantics|Dialog|AppBar|AlertDialog|Button|ListTile)\s*\(|\b(?:title|message|label|hintText|text|caption|tooltip|subtitle|semanticLabel)\s*:|(?:\bl10n|Localizations)\b|\b(?:l10n|strings)\.)/;
const dangerous = /(?:authenticat|authoriz|api.?key|password|credential|token|bypass|workflow|GITHUB_|runner\.|signing|entitlement|storage|migration|delete\s+from|drop\s+table|truncate\s+table|update\s+\w+\s+set|grant\s+\w+|allow.?list|security|encryption|\b(?:eval|Process|Socket|DynamicLibrary|Function\.apply|runZoned|setMockMethodCallHandler|goNamed|GoRoute|Navigator|export|external)\b|dart:(?:io|ffi|js|html|isolate)|\b(?:import|part)\s+["'])/i;
const weakening = /(?:\b(?:skip|x?fail|only|todo|fixme|slow|quarantine|overrideWithValue|takeException)\b|\.setTimeout\s*\(|\b(?:test|it|describe|expect)\.(?:skip|fixme|only)|@(?:Skip|Timeout)|\.catchError\s*\()/i;
const ambiguity = /[\p{Cf}\p{Cc}]/u;
const clean = value => value.normalize('NFKC').replaceAll('\r', '');
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');

function checkFile(file, legal, manual) {
  const { path, previous, status, added, removed } = file;
  for (const name of [path, previous].filter(Boolean)) {
    if (matchesLegalPath(name) || sensitiveName.test(name) || /(?:^|\/)COPY_NEEDED\.md$|^design\/studio\/.*\/copy\.json$/.test(name)) {
      legal.add('legal-path');
    }
    if (protectedName.test(name) || unsafePath.test(name) || name.includes('..') ||
      ![manifest(name), dart.test(name), internal.test(name), testFile.test(name)].some(Boolean)) manual.add('reserved-path');
  }
  if (previous || !['modified', 'added'].includes(status)) manual.add('moved-or-deleted');
  if (manifest(path) && !previous) return; // Evaluate the structured graph instead.
  const tests = testFile.test(path);
  const shipped = dart.test(path);
  if (shipped && status !== 'modified') manual.add('new-shipping-file');
  for (const lines of [added, removed]) {
    const text = clean(lines.join('\n'));
    if (ambiguity.test(text.replace(/[\n\t]/g, '')) || exception.test(text)) legal.add('ambiguous-or-suppressed');
    if (copy.test(text) || personal.test(text) || feature.test(text)) legal.add('public-copy-data-or-switch');
    if (shipped && (publicText.test(text) || /['"]/.test(text))) legal.add('possible-ui-copy');
    if (dangerous.test(text)) manual.add('sensitive-operation');
    if (tests && weakening.test(text)) manual.add('test-integrity');
  }
  if (tests && removed.some(line => /\b(?:expect\w*|assert\w*|fail|test\w*|group|verify\w*)\s*\(/i.test(line))) {
    manual.add('test-integrity');
  }
}

// Only evaluate text which could appear in public notes. Dependabot bodies
// contain untrusted upstream changelogs, commands and external links.
function notes(value, legal, manual) {
  const text = clean(value).replace(/<!--[\s\S]*?-->/g, ' ');
  const headings = [...text.matchAll(/^[ \t]*#{1,6}\s*\**changelog\b.*$/gim)];
  if (headings.length === 0) return;
  if (headings.length !== 1 || !/^## Changelog[ \t]*$/i.test(headings[0][0])) legal.add('ambiguous-notes');
  const body = text.slice(headings[0].index);
  if (copy.test(body) || personal.test(body) || feature.test(body) ||
      ambiguity.test(body.replace(/[\n\t]/g, ''))) legal.add('public-notes');
  if (/^[ \t*_-]*(?:new|neu)\b/im.test(body)) manual.add('new-feature');
}

function incidentInfo(pull, diff, manual) {
  const lines = pull.body.replaceAll('\r\n', '\n').split('\n').filter(line => /posthog[\s_-]*issue/i.test(line));
  const id = lines.length === 1 && issue.exec(lines[0])?.[1];
  if (!id || !pull.labels.some(l => l.name === 'posthog-bug')) manual.add('missing-incident');
  const sources = diff.files.filter(f => dart.test(f.path));
  const areas = new Set(sources.map(f => dart.exec(f.path)[1]));
  const area = areas.values().next().value;
  const cases = diff.files.filter(f => testFile.test(f.path) && f.path.startsWith('app/test/' + area + '/') &&
    f.added.some(line => /\btest(?:Widgets)?\s*\(/.test(line)));
  if (areas.size !== 1 || !cases.length || sources.length + cases.length !== diff.files.length ||
      diff.files.length > 10 || pull.additions + pull.deletions > 250) manual.add('incident-scope');
  return { issue: id || null, feature: area || null };
}

export function reviewScope(pull, diff) {
  const legal = new Set();
  const manual = new Set();
  const labels = pull.labels.map(l => [l.id, l.name]).sort();
  const names = labels.map(([, name]) => name);
  const hold = labels.some(([id, name]) => id === stopLabel || name.toLowerCase() === 'do-not-merge');
  if (hold) manual.add('hold');
  if (names.some(name => /legal|copy[- _]?review|privacy|consent|hold.flip/i.test(name)) ||
      /^(?:legal|hold-flip)\//i.test(pull.head.ref)) legal.add('legal-hold');
  if (names.some(name => /feature|blocked|external|do.not.merge/i.test(name))) manual.add('policy-label');
  if (pull.state !== 'open' || pull.draft !== false || pull.commits !== 1 ||
      pull.base.repo?.id !== repoId || pull.head.repo?.id !== repoId || pull.base.sha !== diff.base ||
      pull.head.sha !== diff.head || (pull.base.ref !== 'main' && !pull.stack) ||
      pull.head.ref === 'main' || pull.head.ref === 'release') manual.add('ineligible-origin');
  if (diff.files.length !== pull.changed_files || !diff.files.length || diff.files.length > 50 ||
      pull.additions + pull.deletions > 2000) manual.add('scope-limit');
  if (diff.mergeBase !== diff.base) manual.add('stale-base');
  if (typeof pull.body !== 'string' || typeof pull.title !== 'string' || !pull.title ||
      !labels.every(([id, name]) => Number.isSafeInteger(id) && id > 0 && name)) throw new Error('Incomplete PR');
  for (const file of diff.files) checkFile(file, legal, manual);
  for (const message of [pull.body, diff.message]) notes(message, legal, manual);
  if (copy.test(clean(pull.title))) legal.add('public-title');
  if (/^(?:feat(?:ure)?)(?:\(|:|!| )/i.test(pull.title)) manual.add('new-feature');

  const proofs = new Set(['revision-origin', 'green-ci', 'legal-clearance', 'independent-codex', 'lead-signoff']);
  const hasDependencies = diff.files.some(f => manifest(f.path) || manifest(f.previous));
  const dirtyIncident = names.some(n => /^posthog[- _]/i.test(n)) ||
    /posthog[\s_-]*issue|\/error_tracking\//i.test(pull.body) || /^(?:posthog|incident)[-/]/i.test(pull.head.ref);
  const isDependency = pull.user.id === dependabot || pull.head.ref.startsWith('dependabot/') ||
    names.includes('dependencies') || hasDependencies;
  let route = 'maintenance';
  let incident;
  let upgrades;
  if (isDependency) {
    route = 'dependabot';
    if (dirtyIncident || pull.user.id !== dependabot || pull.user.login !== 'dependabot[bot]' || pull.user.type !== 'Bot' ||
        !pull.head.ref.startsWith('dependabot/') ||
        !labels.some(([id, name]) => id === dependencies && name === 'dependencies')) manual.add('dependency-origin');
    const files = diff.files.filter(f => manifest(f.path));
    if (files.length !== diff.files.length || !files.length) manual.add('mixed-or-unsupported-dependencies');
    if (files.length) {
      upgrades = inspectDependencies(files);
      for (const flag of upgrades.legal) legal.add(flag);
      for (const proof of upgrades.proofs) proofs.add(proof);
      if (upgrades.targeted) proofs.add('targeted-review');
    }
  } else {
    if (pull.user.id !== bot || pull.user.login !== 'petertrost-bot' || pull.user.type !== 'User') manual.add('unknown-author');
    if (dirtyIncident) {
      route = 'posthog';
      incident = incidentInfo(pull, diff, manual);
      proofs.add('assigned-incident');
      proofs.add('regression-before-after');
    } else {
      proofs.add('reserved-maintenance-task');
    }
  }
  const paths = [...new Set(diff.files.flatMap(f => [f.path, f.previous].filter(Boolean)))].sort();
  const digest = hash({
    repo: repoId, number: pull.number, author: pull.user.id, ref: pull.head.ref, base: pull.base.ref,
    parent: diff.base, mergeBase: diff.mergeBase, head: diff.head, labels, title: pull.title, body: pull.body,
    message: diff.message, changes: diff.files.map(f => [f.path, f.previous, f.status, f.oldId, f.newId]),
    stack: pull.stack ? [pull.stack.id, pull.stack.number, pull.stack.position, pull.stack.size, pull.stack.base.sha] : null,
  });
  return { route, number: pull.number, head: diff.head, base: diff.base, digest, paths, hold,
    branch: pull.head.ref, author: pull.user.id, created: Date.parse(pull.created_at),
    layer: pull.stack ? { number: pull.stack.number, position: pull.stack.position, trunk: pull.stack.base.sha } : undefined,
    legal: [...legal].sort(), manual: [...manual].sort(), proofs: [...proofs].sort(), incident, upgrades };
}
