// GS2. This module and its inventory come from the protected controller.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const notes = ['docs/done/118-fix-ios-ci-timeout.md', 'docs/done/164-ios-gate-sim-retry.md'];
// SHA-256 of each reviewed test with only recognized assertions normalized.
const testContexts = {
  'app/test/design/hex_border_test.dart': '2eb83dc86cd7da96690ebfb769f73d8e90f856d689615fab5367a4cdf7f82b22',
  'app/test/list/add_field_autofocus_test.dart': 'e080281586c604c29ef4a523340056aaf8ccb9bce458e9b854392078efc3330a',
  'app/test/list/floating_field_focus_test.dart': '2600ad88680eb7ec29c915e06fc189208736bd87a79bf32fa7e69169542f2433',
};
const tests = Object.keys(testContexts);
const arbs = ['app/l10n/app_de.arb', 'app/l10n/app_en.arb'];
const outputs = ['', '_de', '_en'].map(suffix => 'app/lib/l10n/app_localizations' + suffix + '.dart');
const localization = [...arbs, ...outputs];

// Require an explicit CI subject and a complete timing or retry statement.
// A platform name alone never identifies the CI system.
function ciNote(line) {
  const match = /^(?:- )?(?:The )?(?:iOS )?CI (.+?)\.?$/i.exec(line);
  if (!match) return false;
  return /^(?:(?:job|gate|runner) )?timeout is (?:now )?[1-9]\d{0,2} (?:seconds?|minutes?)$/i.test(match[1]) ||
    /^(?:job|gate|runner) (?:took|timed out after) [1-9]\d{0,2} (?:seconds?|minutes?)$/i.test(match[1]) ||
    /^(?:retry|(?:job|gate|runner) (?:retries|retried)) (?:once|twice)$/i.test(match[1]);
}

// Replace whole, single-line expectations only. Neither a test wrapper nor
// arbitrary Dart expressions, comments, strings or control flow can change.
const assertions = [
  /^(bounds\.isFinite|field\.focusNode!\.hasFocus), is(?:True|False)$/,
  /^(bounds\.width|bounds\.height|checked|reverse), (?:\d+|(?:greaterThan|greaterThanOrEqual|equals)\(\d+\))$/,
  /^(softRadius)\(\d+\), HlSoft\.(?:xs|sm|md|lg)$/,
  /^(target\.hitTestable\(\)), finds(?:OneWidget|Nothing)$/,
];

function subject(line) {
  const match = /^ *expect\((.+)\);$/.exec(line);
  if (!match) return;
  for (const pattern of assertions) {
    const found = pattern.exec(match[1]);
    if (found) return found[1];
  }
}

function assertionEdits({ paths, before, after }) {
  // Keep the entire fixture, subject definitions and assertion positions.
  // NUL cannot collide with source text because exactCategory rejects it.
  return [before, after].every(source => {
    const structure = source.split('\n').map(line => {
      const target = subject(line);
      return target ? '\0' + target : line;
    }).join('\n');
    return createHash('sha256').update(structure).digest('hex') === testContexts[paths[0]];
  });
}

function noteEdits({ patch }) {
  const lines = patch.slice(patch.indexOf('\n@@ ')).split('\n');
  return lines.some(line => line.startsWith('+')) &&
    lines.every(line => !/^[+-]/.test(line) || ciNote(line.slice(1)));
}

// Display ends at the injected Trips heading, Feedback if Trips is hidden,
// or the end of the list. Pin the caller, slot, contents and heading renderer.
// Also pin unrelated cache references so they cannot mask another key use.
const placement = {
  'app/lib/more/more_screen.dart': '05a2baefc5cf5f6e18c2ade5db7e5bf83185062e',
  'app/lib/trip/detection.dart': 'de40d78a63685e9c9cd987a5e75afa0061c5c4d1',
  'app/lib/design/market_menu.dart': 'cfe00596be8bb790a187faf97f671943a83716c9',
  'app/lib/design/word_wrap.dart': 'a6438e89ec4c39ad902d2e0db6645850cc8cce62',
  'app/lib/settings/start_lists_collapsed.dart': 'ed308b186130a33addee842a5579fa19649331c5',
  'app/lib/settings/settings_screen.dart': '325cb7a0d57637e765f7abae500c0324971b1f3c',
  'app/lib/design/market_selection.dart': 'eed17c3b96418f8f58d402d710b0be73dcbe88a0',
  'app/lib/core/device_cache.dart': '858a9b83253bb382a131f6010e98b49298e54185',
  'app/test/core/device_cache_test.dart': '8803a201eca2ba2ff2bbab27591af6038de52880',
  'app/test/design/market_fixture.dart': 'e9fb4f2fe245307206cc33634686580054218ed5',
};

const delegates = 'app/lib/core/localizations.dart';
const shell = 'app/lib/shell/app.dart';
const annotator = 'app/lib/feedback/annotator.dart';
const parity = 'app/test/l10n/arb_parity_test.dart';
const runtimePins = {
  [delegates]: '2a4fc1d7a05c9ab110579f58cfaf99dee36d1c42',
  [parity]: 'ad9fd5a2d5b7873ae5cae31d2f26212514d849f2',
};

// Compare the actual import and installation sites, including any additional
// delegate declarations or shadowing. Unrelated shell lines can change.
function reviewedDelegates(head, run, text) {
  const pattern = '[Ll]ocalizationsDelegate|AppLocalizations(En|De)|\\bdelegates\\b|core/localizations\\.dart|MaterialApp\\.router|Localizations\\.override';
  const matches = text(run(['grep', '-azE', pattern, head, '--', 'app/lib/*.dart',
    ...[delegates, ...outputs].map(path => ':(exclude)' + path)]));
  const config = "import 'package:family_groceries/core/localizations.dart';";
  const install = 'localizationsDelegates: appLocalizationsDelegates,';
  const expected = [
    [annotator, config],
    [annotator, '      ' + install],
    [shell, config],
    [shell, '        builder: (context) => MaterialApp.router('],
    [shell, '          ' + install],
  ];
  return matches === expected.map(([path, line]) => head + ':' + path + '\0' + line + '\n').join('');
}

const entrypoints = ['*.dart', ':(exclude)app/test/**'];

// Bind the More route subtree (including paths and dynamic page bindings)
// and its callers without pinning unrelated redirects or other tabs.
function reviewedRoutes(head, run, text) {
  const router = text(run(['cat-file', 'blob', head + ':app/lib/shell/router.dart']));
  const subtree = /^List<RouteBase> moreTabRoutes\(\) => \[\n[\s\S]*?^\];\n/m.exec(router);
  const digest = source => createHash('sha256').update(source).digest('hex');
  if (!subtree || digest(subtree[0]) !== 'e4053afb7a334b1d1b67ff1a7cf90b77ed6b231772089bf6e36181b6455fca2a') return false;

  // Branch order is positional. Bind both stacks to the tab indices and
  // goBranch argument, leaving unrelated routes and shell styling free.
  const driver = text(run(['cat-file', 'blob', head + ':app/test_driver/paywall_review.dart']));
  const tabs = text(run(['cat-file', 'blob', head + ':app/lib/shell/shell.dart']));
  const pinned = (source, pattern, hash) => digest(pattern.exec(source)?.[0] ?? '') === hash;
  if (!pinned(router, /^ {2}StatefulShellRoute\.indexedStack\(\n[\s\S]*?^ {2}\),\n/m,
      '00c4beedeb5a9178bb98a1ebb8ae6d231f2b1a37f886adad358776ba0f36dd36')) return false;
  if (!pinned(driver, /^ {6}StatefulShellRoute\.indexedStack\(\n[\s\S]*?^ {6}\),\n/m,
      '98bf81bd1b0be0258eaf6e720155bf025738f4f5cd221654f97fec8e843f4688')) return false;
  if (!pinned(tabs, /^enum ShellTab\(\n[\s\S]*?^}\n/m,
      '37ea464c87a6652e0c76fbeec3023d6e178b4ec76a94a14709672ddf8e381c43')) return false;
  if (!pinned(tabs, /^ {4}widget\.shell\.goBranch\(\n[\s\S]*?^ {4}\);\n/m,
      'df391839f4736e62213e0d4366c0468c420a0dc517ed5288445d60947a7fb6cd')) return false;

  // Include executable drivers, benchmarks and widgetbook. Keep the path,
  // order and text of every matching line, dropping only the revision.
  const pattern = 'MoreScreen|MorePage|moreTabRoutes|appSettingsPath|/more/settings|morePath|appRoutes|buildRouter|StatefulShell|ShellTab|goBranch' +
    '|destination\\.branch|widget\\.shell\\.currentIndex|_select\\(shown';
  const uses = text(run(['grep', '-azE', pattern, head, '--', ...entrypoints]));
  const lines = uses.split('\n').map(line => line.slice(head.length + 1)).join('\n');
  return digest(lines) === '41a9ba0d39bdce90fb130e88b9b4e835fedda04a5b5d9994149b1873c98e4a71';
}

function placed(head, keys, run, text) {
  for (const [path, oid] of Object.entries({ ...placement, ...runtimePins })) {
    if (text(run(['ls-tree', '-z', head, '--', path])) !== '100644 blob ' + oid + '\t' + path + '\0') return false;
  }
  if (!reviewedDelegates(head, run, text) || !reviewedRoutes(head, run, text)) return false;
  // Generated getters are verified by regeneration. Every other occurrence,
  // including a subclass override already on main, needs a reviewed source.
  const headings = text(run(['grep', '-ialzF', '-e', 'settingsTrips', '-e', 'settingsFeedback', head, '--', '*.dart']));
  const reviewed = ['app/lib/trip/detection.dart', 'app/lib/settings/settings_screen.dart', parity, ...outputs];
  if (!headings.split('\0').slice(0, -1).every(entry => reviewed.includes(entry.slice(head.length + 1)))) return false;
  const uses = text(run(['grep', '-ialzF', ...keys.flatMap(key => ['-e', key]), head, '--', '*.dart'])) +
    text(run(['grep', '-ialzF', '-e', 'SettingsScreen', '-e', 'DetectTripsSettings', head, '--', ...entrypoints]));
  return uses.split('\0').slice(0, -1).every(entry => {
    const path = entry.slice(head.length + 1);
    return Object.hasOwn(placement, path) || outputs.includes(path);
  });
}

// A small phrase grammar, not a blacklist of possible claims.
const wording = {
  settingsDisplay: [/^(Anzeige|Darstellung|Ansicht|Anzeigeoptionen)$/, /^(Display|Appearance|View|Display settings|Display options)$/],
  startListsCollapsed: [/^Listen beim (App-)?Start (eingeklappt|einklappen|eingeklappt anzeigen)$/, /^(Start with lists collapsed|Collapse lists (at startup|on launch|on start)|Start with collapsed lists)$/],
  startListsCollapsedDetail: [/^Alle (Abschnitte|Bereiche) beim (App-)?Start einklappen\.?$/, /^(Fold|Collapse) all sections (when the app starts|at startup|on launch)\.?$/],
};

function changedKeys(before, after, locale, keys) {
  // Render the parsed object, never normalize the input. Duplicate keys at
  // any depth cannot survive the round trip. Only the German descriptions
  // introduced in #1030 have a single-line representation.
  const parse = source => {
    const data = JSON.parse(source);
    let expected = JSON.stringify(data, null, 2) + '\n';
    if (locale === 0) {
      expected = expected.replace(
        /^( {2}"@heardAbout(Title|Reason|X|Linkedin|Instagram|Youtube|Tiktok|Friend|Store|Google|Ai|Forum|Other)": )\{\n {4}("description": "Optional first-list referral question, \2\.")\n {2}\}/gm,
        '$1{$3}',
      );
    }
    if (expected !== source) throw Error('ambiguous ARB');
    return data;
  };
  const old = parse(before);
  const next = parse(after);
  if (next.settingsTrips !== ['Einkäufe', 'Shopping trips'][locale] || next.settingsFeedback !== 'Feedback') {
    throw Error('unverified Display boundary');
  }
  const changed = [];
  for (const key of keys) {
    if (old[key] === next[key]) continue;
    if (typeof old[key] !== 'string' || typeof next[key] !== 'string' ||
        !wording[key][locale].test(next[key])) throw Error('unverified wording');
    changed.push(key);
    old[key] = next[key];
    // These display strings have no parameters. Permit only a literal
    // description of the new wording and an empty placeholder map.
    const meta = '@' + key;
    if (JSON.stringify(old[meta]) !== JSON.stringify(next[meta])) {
      const value = next[meta];
      if (!value || value.description !== next[key] ||
          Object.keys(value).some(k => k !== 'description' && (k !== 'placeholders' ||
            JSON.stringify(value[k]) !== '{}'))) throw Error('unverified metadata');
      delete old[meta];
      delete next[meta];
    }
  }
  if (!changed.length || JSON.stringify(old) !== JSON.stringify(next)) throw Error('outside X7');
  return changed.join(',');
}

function regenerate(base, revision, run, text) {
  const blob = (ref, path) => run(['cat-file', 'blob', ref + ':' + path]);
  const dir = mkdtempSync(join(tmpdir(), 'legal-l10n-'));
  try {
    const cwd = join(dir, 'app');
    for (const sub of ['l10n', 'lib/l10n', '.dart_tool']) mkdirSync(join(cwd, sub), { recursive: true });
    for (const path of ['app/pubspec.yaml', 'app/pubspec.lock', 'app/l10n.yaml', ...arbs]) {
      writeFileSync(join(dir, path), blob(arbs.includes(path) ? revision : base, path));
    }
    const flutter = (...args) => execFileSync('flutter', args, { cwd, timeout: 90000, stdio: ['ignore', 'pipe', 'pipe'] });
    const pin = JSON.parse(text(blob(base, '.fvmrc'))).flutter;
    if (!/^\d+\.\d+\.\d+$/.test(pin) || JSON.parse(text(flutter('--version', '--machine'))).frameworkVersion !== pin) return false;
    flutter('gen-l10n');
    return outputs.every(path => readFileSync(join(dir, path)).equals(blob(revision, path)));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export function exactCategory(changes, { base, head, mergeBases }, pr, { run, text, completePatch }) {
  if (!changes.length) return;
  const category = [notes, tests, localization].find(list =>
    changes.every(c => c.paths.length === 1 && list.includes(c.paths[0])));
  if (!category) return;
  if (mergeBases !== base || pr.base.sha !== base ||
      text(run(['rev-parse', '--verify', 'refs/remotes/origin/main'])).trim() !== base ||
      typeof pr.head.ref !== 'string' || !pr.head.ref.trim() ||
      /^(legal|hold-flip)\//i.test(pr.head.ref) || !Array.isArray(pr.labels) ||
      pr.labels.some(label => typeof label.name !== 'string' || !label.name.trim() ||
        /do-not-merge|legal|copy[- ]?review/i.test(label.name))) return false;
  for (const change of changes) {
    const { status, patch, before, after, undecidable } = change;
    if (status !== 'M' || undecidable || !before || !after || before === after ||
        /[\0\r\u2028\u2029]/.test(before + after) ||
        /^[+-].*(?:\/\/\s*ignore|ast-grep-ignore)/im.test(patch) ||
        !/^diff --git .+\nindex [a-f0-9]+\.\.[a-f0-9]+ 100644\n/.test(patch) ||
        !completePatch(patch, before, after)) return false;
  }
  if (category === notes) return changes.every(noteEdits) && 'X2';
  if (category === tests) return changes.every(assertionEdits) && 'X3';

  const keys = JSON.parse(readFileSync(new URL('./legal-l10n-keys.json', import.meta.url), 'utf8'));
  const paths = changes.map(c => c.paths[0]);
  if (!arbs.every(path => paths.includes(path)) || !outputs.some(path => paths.includes(path))) return false;
  const [de, en] = arbs.map((path, locale) => {
    const { before, after } = changes.find(c => c.paths[0] === path);
    return changedKeys(before, after, locale, keys);
  });
  // Identical protected generator inputs, except for the verified X7 edits.
  // A stale base output must never be repaired under this exception.
  return de === en && placed(head, keys, run, text) &&
    regenerate(base, base, run, text) && regenerate(base, head, run, text) && 'X7/X9';
}
