import { execFileSync } from 'node:child_process';
import process from 'node:process';
import { parseArgs } from 'node:util';

const product = [
  'docs/connectors/', 'marketing/', 'supabase/templates/', 'emails/', 'mcp-proxy/public/',
  'app/lib/', 'app/l10n/', 'site/content/', 'site/public/', 'app/web/',
  'app/fastlane/metadata/', 'releases/changelog/', '.cursor/skills/verify-snacklist/features/',
];
const internal = ['.github/workflows/', 'scripts/', 'docs/', 'ops/', 'app/test/'];
// Keep public text generators out of the internal tooling exemption.
const exceptions = new Set([
  'scripts/release/changelog.mjs', 'scripts/release/record.mjs',
  'scripts/hold-flip-draft.sh', 'scripts/store-screenshots.sh', 'scripts/waitlist/invite.ts',
  'scripts/iap/product.ts', 'scripts/iap/apple_product.ts', 'scripts/iap/google_product.ts',
  'docs/ACCOUNT_DELETION.md', 'docs/ALEXA.md', 'docs/ALEXA_CERTIFICATION.md', 'docs/API.md',
  'docs/EMAIL.md', 'docs/MCP.md', 'docs/SIRI_SHORTCUT.md', 'docs/STORE_SCREENSHOTS.md',
  'docs/WAITLIST.md', 'docs/PAYWALL_RELEASE.md', 'docs/PURCHASES.md', 'docs/PUSH.md',
  'docs/ANALYTICS.md', 'docs/PRIVACY_DATA_MAP.md', 'docs/CHANGELOG.md',
]);

function ruleFor(path, binary) {
  if (product.some(prefix => path.startsWith(prefix))) return 'product';
  if (/^docs\/screenshots\/.*\/CAPTIONS\.md$/i.test(path)) return 'product';
  if (/^app\/ios\/.*\.lproj\//.test(path) || /\.(xcstrings|strings|stringsdict)$/.test(path) ||
      /^app\/android\/(?:.*\/)?strings[^/]*\.xml$/.test(path)) return 'product';
  if (binary) return 'binary';
  if (exceptions.has(path) || /^docs\/(consent|legal|store|public|api|voice|guides?|emails?|listings?)\//.test(path) ||
      /^scripts\/.*(public[-_]?(text|copy|notes)|(?:write|generate)[-_]?(copy|changelog|release[-_]notes|store[-_]listing))/i.test(path)) {
    return 'publicOrLegal';
  }
  if (path.startsWith('app/test/') && /golden|\.png$/i.test(path) &&
      /consent|privacy|legal|terms|cookie|billing|refund|telemetry|onboarding|paywall|premium|purchase|subscription|settings|analytics|auth|login|permission|tracking|checkout|pricing/i.test(path)) {
    return 'sensitiveGolden';
  }
  return internal.some(prefix => path.startsWith(prefix)) ? 'internal' : 'unknown';
}

function git(...args) {
  const data = execFileSync('git', args, { stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 << 20 });
  return new TextDecoder('utf-8', { fatal: true }).decode(data);
}

function changes(base, head) {
  const resolve = ref => git('rev-parse', '--verify', '--end-of-options', ref + '^{commit}').trim();
  const tip = resolve(head);
  const start = git('merge-base', '--all', resolve(base), tip).trim();
  if (!start || start.includes('\n')) throw Error('ambiguous merge base');
  const diff = git('diff', '--numstat', '-z', '--no-relative', '--no-ext-diff', '--no-textconv',
    '--ignore-submodules=none', '--find-copies-harder', '-C', '-l0', start, tip, '--');
  const fields = diff.split('\0');
  if (fields.pop() !== '') throw Error('incomplete diff');
  const files = new Map();
  for (let i = 0; i < fields.length;) {
    const [, added, removed, name] = /^(\d+|-)\t(\d+|-)\t(.*)$/s.exec(fields[i++]);
    // With -z a rename or copy has an empty name followed by two NUL-delimited paths.
    for (const path of name ? [name] : [fields[i++], fields[i++]]) {
      if (!path) throw Error('missing path');
      files.set(path, files.get(path) || added === '-' || removed === '-');
    }
  }
  return files;
}

function report({ base, head }) {
  let reasons;
  try {
    reasons = Array.from(changes(base, head), ([path, binary]) => ({ path, rule: ruleFor(path, binary) }));
    if (!reasons.length) reasons.push({ path: null, rule: 'empty_diff' });
  } catch {
    reasons = [{ path: null, rule: 'diff_error' }];
  }
  const pm = reasons.some(r => r.rule === 'product') ? 'pm_required'
    : reasons.every(r => r.rule === 'internal') ? 'pm_not_required' : 'pm_uncertain';
  return { mode: 'report_only', pm, reasons, files: reasons.map(r => r.path).filter(Boolean) };
}

let options;
try {
  const ref = { type: 'string' };
  const { values } = parseArgs({ options: { base: ref, head: ref, pr: ref, json: { type: 'boolean' } } });
  if (!values.base || !values.head || !values.json ||
      (values.pr !== undefined && !/^[1-9]\d*$/.test(values.pr))) throw Error('invalid arguments');
  options = values;
} catch {
  console.error('Usage: node scripts/release/pm-check.mjs --base <ref> --head <sha> [--pr N] --json');
  process.exitCode = 1;
}
if (options) console.log(JSON.stringify(report(options)));
