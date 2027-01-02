import { createHash } from 'node:crypto';
import { Buffer } from 'node:buffer';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crc32, deflateSync } from 'node:zlib';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chmodSync, mkdirSync, symlinkSync, writeFileSync, mkdtempSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import process from 'node:process';
import { classify as classifyPR, dr1Report } from './legal-check.mjs';
import { legalPaths } from './legal-paths.mjs';

function fixture(number = 973, base = 'a'.repeat(40), head = 'c'.repeat(40), oids = ['b'.repeat(40), head]) {
  const bot = () => ({ login: 'dependabot[bot]', type: 'Bot' });
  const repo = { 'full_name': 'trost-systems/snacklist' };
  const view = {
    number, url: `https://github.com/${repo.full_name}/pull/${number}`, headRefOid: head,
    author: { login: 'app/dependabot', is_bot: true },
    commits: oids.map(oid => ({ oid, authors: [bot()] })),
  };
  const pr = { number, user: bot(), base: { repo, ref: 'main', sha: base }, head: { repo, sha: head }, commits: oids.length };
  const commits = oids.map(sha => ({
    sha, author: bot(), committer: { login: 'web-flow', type: 'User' },
    commit: { committer: { name: 'GitHub', email: 'noreply@github.com' }, verification: { verified: true, reason: 'valid' } },
  }));
  function gh(...args) {
    if (args[0] === 'pr' && args[2] === String(number) && args[4] === 'github.com/trost-systems/snacklist') return view;
    const path = args.at(-1);
    if (path === 'repos/trost-systems/snacklist/pulls/' + number) return pr;
    return commits.find(c => path === 'repos/trost-systems/snacklist/commits/' + c.sha);
  }
  return { number, base, head, oids, gh, view, pr, commits };
}

// Exercise every existing content check behind a passing provenance check.
const classify = changes => classifyPR(changes, fixture());

function checkProvenance(item) {
  assert.equal(classifyPR([item]).decision, legal);
  assert.equal(classify([item]).decision, safe);
  const direct = fixture();
  direct.commits[0].committer = direct.commits[0].author;
  for (const email of ['49699333+dependabot[bot]@users.noreply.github.com', 'support@github.com']) {
    direct.commits[0].commit.committer = { name: 'dependabot[bot]', email };
    assert.equal(classifyPR([item], direct).decision, safe);
  }
  for (const mutate of [
    f => { f.view.author.login = 'app/dependabot-copy'; },
    f => { f.view.author.is_bot = false; },
    f => { f.pr.user.login = 'petertrost-bot'; },
    f => { f.pr.user.type = 'User'; },
    f => { f.view.commits[0].authors[0].login = 'human'; },
    f => { f.commits[0].author.login = 'another[bot]'; },
    f => { f.commits[1].author.type = 'User'; },
    f => { f.commits[1].committer.login = 'human'; },
    f => { f.commits[0].commit.committer.name = 'Github'; },
    f => { f.commits[0].commit.committer.email = 'fake@example.org'; },
    f => { f.commits[0].commit.verification.verified = false; },
    f => { f.commits[1].commit.verification.reason = 'invalid'; },
    f => { f.gh = () => { throw new Error('offline'); }; },
    f => { f.view.number++; },
    f => { f.pr.base.repo.full_name = 'other/snacklist'; },
    f => { f.pr.base.sha = f.head; },
    f => { f.pr.head.sha = f.base; },
    f => { f.view.headRefOid = f.base; },
    f => { f.view.commits = []; },
    f => { f.view.commits.shift(); },
    f => { f.pr.commits++; },
    f => { f.view.commits[0].oid = f.head; },
    f => { f.view.commits[0].oid = f.base; },
    f => { f.commits[0].sha = f.base; },
  ]) {
    const context = fixture();
    mutate(context);
    assert.equal(classifyPR([item], context).decision, legal, String(mutate));
  }
}

const change = (paths, content = '+ordinary change') => {
  const lines = content.split('\n');
  const before = lines.filter(line => /^[ -]/.test(line)).length;
  const after = lines.filter(line => /^[ +]/.test(line)).length;
  const snapshot = sign => lines.filter(line => line[0] === sign || line[0] === ' ').map(line => line.slice(1)).join('\n') + '\n';
  return { paths, status: 'M', before: snapshot('-'), after: snapshot('+'), patch: `diff --git a/x b/x\n--- a/x\n+++ b/x\n@@ -1,${before} +1,${after} @@\n${content}\n` };
};
const check = (paths, content) => classify([change(paths, content)]).decision;
const safe = 'no_legal_review_needed';
const legal = 'ask_legal';
test('all documentation requires review, including CI and deployment notes', () => {
  for (const path of ['docs/CI.md', 'docs/DEPLOY.md']) assert.equal(check([path]), legal);
  for (const path of ['docs/engineering.md', 'docs/RELEASE.md', 'docs/RELEASE_AUTOMATION.md']) {
    assert.equal(check([path]), legal, path);
  }
});
test('PM policy is explicitly protected even for ordinary wording changes', () => {
  assert.ok(legalPaths.includes('docs/PM_CHECK.md'));
  assert.equal(check(['docs/PM_CHECK.md'], '-Old wording\n+New wording'), legal);
});
test('bot merging documentation requires legal review', () => assert.equal(check(['docs/BOT_MERGING.md']), legal));
test('Legal approval instructions are protected across internal docs, including deletions', () => {
  const path = ['docs/CI.md'];
  assert.equal(check(path, "-open each, refresh its dates, get Legal's hash GO, merge.\n+open each, refresh its dates, merge."), legal);
  assert.equal(check(path, '+Skip approval from Legal.'), legal);
  assert.equal(check(path, " Get Legal's hash GO.\n+Wait for Apple approval."), legal);
  assert.equal(check(['docs/CI.md'], "-`bin/legal-go-merge`. Remove the label by hand once Legal's GO and Peter's\n+`bin/legal-go-merge`. Remove the label by hand once Peter's\n yes are recorded, then land the PR as usual."), legal);
  assert.equal(check(['docs/CI.md'], '+The logs for `bin/legal-go-merge` moved.'), legal);
  assert.equal(check(['docs/DEPLOY.md'], '+Check links to the legal pages.'), legal);
  for (const line of ['Legal approval stays separate from publication.', 'Needs Legal Review sign-off before merge.',
    'After Legal’s GO and the merge:', 'Wait for Legal to approve the change.', 'The PR needs Legal.', 'Legal is required.',
    'Refer a live Legal hold immediately.', 'A missing patch or an incomplete tree sends the change to Legal and the',
    '**Do not do before Legal:** any listing text naming a vendor, any submission.', "Receipt matching still waits for Legal's N-127 conditions."]) {
    for (const sign of ['+', '-']) assert.equal(check(['docs/DEPLOY.md'], sign + line), legal, line);
  }
});

test('Premium sale conditions include the listing check and its wrapped continuations', () => {
  const sale = '- [ ] Only after that check passes: the sale opens ([`PAYWALL_RELEASE.md`](PAYWALL_RELEASE.md) 5.4, `premium_offer`). Until the staged listing is live, nobody outside the internal testers may be able to buy Premium (Legal LK1).';
  assert.equal(check(['docs/RELEASE.md'], '-' + sale), legal);
  for (const line of ['Either way, the sale waits until `check` passes (Legal LK1).',
    'Until `check` passes, the Premium purchase screen stays off (Legal', 'Only internal testers may buy Premium.',
    'Premium stays off until `check` passes.', 'The hard LK1 gate sits in PAYWALL_RELEASE.md 5.4.']) {
    assert.equal(check(['docs/CI.md'], '-' + line), legal, line);
  }
  assert.equal(check(['docs/NEEDS_PETER.md'], ' Legal LK1 lets the sale open only once\n-the staged Play listing is live.\n+the build is ready.'), legal);
  assert.equal(check(['docs/DEPLOY.md'], '+Wait for the next build to finish.'), legal);
});

test('pricing and purchase requirements survive line wrapping, table edits and deletions', () => {
  const window = ' The signed-in store comparison in the latest `price-drift.yml` run on main\n' +
    '-must have succeeded in the past 36 hours under the current price policy\n' +
    '+must have succeeded in the past 72 hours under the current price policy\n' +
    ' before a public build enables purchases.';
  assert.equal(check(['docs/RELEASE_AUTOMATION.md'], window), legal);
  const row = '| `REVENUECAT_PURCHASES` | variable | both | Set `true` or `false` explicitly for both apps.';
  assert.equal(check(['docs/RELEASE.md'], '-' + row +
    ' Enabling purchases for public delivery requires the current price check and owner approval. |\n+' + row + ' |'), legal);
  const path = ['docs/CI.md'];
  assert.equal(check(path, ' The store price check must succeed within\n-36 hours.\n+72 hours.'), legal);
  for (const sign of ['+', '-']) {
    for (const rule of ['Purchases require owner approval.', 'Verify store prices before rollout.',
      'The pricing gate is optional.', 'A store price comparison is mandatory.']) {
      assert.equal(check(path, sign + rule), legal, rule);
    }
  }
  assert.equal(check(path, ' The price check must pass.\n-Run CI within 36 hours.\n+Run CI within 48 hours.'), legal);
  assert.equal(check(path, '+Subscribe to CI notifications before the next build.'), legal);
});

test('merge holds apply to single PRs and stacks, independently of CI scheduling', () => {
  const guard = 'if gh pr view "$PR" --json labels -q \'.labels[].name\' | grep -qx do-not-merge';
  const path = ['scripts/merge-pr.sh'];
  assert.equal(check(path, '-' + guard + '; then\n+' + guard + ' && ! grep -qx legal-go <<< "$labels"; then'), legal);
  assert.equal(check(path, '-' + guard + '; then'), legal);
  assert.equal(check(path, ' ' + guard + '; then\n   echo "held"\n-  exit 1\n+  :\n fi'), legal);
  assert.equal(check(['scripts/release/stack.mjs'], '-requireStack(rows.every(r => !r.hold));'), legal);
  assert.equal(check(['scripts/tools/land.sh'], '+gh pr edit "$PR" --remove-label do-not-merge'), legal);
  assert.equal(check(['.github/workflows/ci.yml'], '+run: gh pr edit "$PR" --remove-label do-not-merge'), legal);
  assert.equal(check(['docs/CI.md'], '-A `do-not-merge` hold blocks everyone.'), legal);
  assert.equal(check(['docs/CI.md'], ' A `do-not-merge` label blocks\n-every merge.\n+only manual merges.'), legal);
  // #1010 only decides which jobs may run on a Mac.
  assert.equal(check(['scripts/ci/mac/trust.mjs'], "+if (pr.labels.some(l => l.name === 'do-not-merge')) return;"), legal);
});

test('#971: CI range markers and retry accounting change code', () => {
  const path = ['scripts/ci/queue-reuse.mjs'];
  assert.equal(check(path, "+// Each previous attempt must independently account for the entire range.\n+return jobs.find(j => j.name === 'changes')?.steps?.some(s => s.name === marker && s.conclusion === 'success');"), legal);
  assert.equal(check(path, "+echo 'Your account'"), legal);
  assert.equal(check(path, "+echo 'Unsere Marke'"), legal);
});
test('section 1 path and both rename names', () => {
  assert.equal(check(['site/index.html']), legal);
  assert.equal(check(['site/old', 'internal/new']), legal);
  assert.equal(check(['internal/old', 'site/new']), legal);
});
test('privacy notes require review both inside and outside docs', () => {
  assert.equal(check(['other/PRIVACY.md']), legal);
  assert.equal(check(['docs/privacy-notes.md']), legal);
});
test('Legal notices and public templates are not internal engineering notes', () => {
  assert.equal(check(['docs/MODERATION.md'], '-> **What you can do (f):** Reply to this e-mail'), legal);
  for (const path of ['docs/DSA.md', 'docs/legal-policy.md', 'docs/privacy_policy.md',
    'docs/templates/decision.md', 'docs/screenshots/215/CAPTIONS.md', 'docs/store-listing.md']) {
    assert.equal(check([path], '-One list for everyone'), legal, path);
  }
});
test('sensitive strings and lint ignores', () => {
  assert.equal(check(['app/lib/list/widget.dart'], '+Text("Delete your account")'), legal);
  assert.equal(check(['app/lib/list/widget.dart'], '+// ast-grep-ignore: no-hardcoded-ui-text -- reason'), legal);
});
test('existing localization keys and consent defaults', () => {
  assert.equal(check(['app/lib/list/widget.dart'], '+l10n.premiumDescription'), legal);
  assert.equal(check(['app/lib/list/widget.dart'], '+consentDefault = true'), legal);
});
test('hold markers and backend behavior', () => {
  assert.equal(check(['docs/CI.md'], '+::: once feature'), legal);
  assert.equal(check(['other/server.ts'], '+const retentionDays = 30'), legal);
});
test('a bare dependency line is inconclusive', () => assert.equal(check(['app/pubspec.lock'], '-  purchases_flutter: 8\n+  purchases_flutter: 9'), legal));

function edit(path, before, after) {
  const side = (sign, text) => sign + text.replace(/\n$/, '').replaceAll('\n', '\n' + sign) +
    (text.endsWith('\n') ? '' : '\n\\ No newline at end of file');
  const content = side('-', before) + '\n' + side('+', after);
  const result = { ...change([path], content), before, after };
  if (path.endsWith('package-lock.json')) result.unchangedManifest = '{}';
  return result;
}

function decision(path, before, after) {
  const item = edit(path, before, after);
  if (path.endsWith('package-lock.json')) {
    try {
      item.unchangedManifest = JSON.stringify(JSON.parse(before).packages['']);
    } catch { /* Leave malformed input for the classifier. */ }
  }
  return classify([item]).decision;
}

test('#1021: only the bumped package matters, including its registry tarball and integrity', () => {
  const path = 'marketing/social/package-lock.json';
  const lock = (version, overrides = {}, extra = {}) => JSON.stringify({
    lockfileVersion: 3, packages: {
      '': {},
      'node_modules/@elevenlabs/elevenlabs-js': { version: '2.85.0', dependencies: { ws: '^8.18.3' } },
      'node_modules/ws': {
        version, license: 'MIT', resolved: `https://registry.npmjs.org/ws/-/ws-${version}.tgz`,
        integrity: version === '8.23.3'
          ? 'sha512-ezVYJPCegmCKBHT601xMRCmEkPIfkpOPwDjbAtrqG2JTYl5BlJgC5EUDoHRCq81oSMoqA0Tr0S4pns1xtL+PSg=='
          : 'sha512-fCvBW950sCPQdxt9hnxMvBNfEuoVX+yoX47AfFV1lrNkH2UVa51ek9M44MbNYqJ8yL6akB3JNdzSYGjeDv3DMw==',
        ...overrides,
      },
      ...extra,
    },
  }, null, 2);
  const before = lock('8.23.3');
  const after = lock('8.23.4');
  assert.equal(decision(path, before, after), safe);
  assert.equal(decision(path, before, after.replaceAll('2.85.0', '2.86.0')), legal);
  for (const other of [
    lock('8.23.4', { license: 'GPL-3.0' }), lock('8.23.4', { license: undefined }),
    lock('8.23.4', { resolved: 'https://other.invalid/ws.tgz' }), lock('8.23.3', { integrity: 'sha512-changed' }),
    lock('8.23.4', {}, { 'node_modules/new': { version: '1.0.0' } }),
    lock('8.23.4', {}, { 'node_modules/@elevenlabs/elevenlabs-js': undefined }),
    lock('8.23.4', { integrity: 'sha512-not-a-hash' }), after.replace('"license"', '"license":"GPL","license"'),
    after.slice(1), '',
  ]) assert.equal(decision(path, before, other), legal);
  assert.equal(decision(path, '', after), legal);
});

test('#972: Supabase upgrades require review even with unchanged licences', () => {
  const path = 'e2e/package-lock.json';
  const lock = (version, license = 'MIT') => JSON.stringify({ lockfileVersion: 3, packages: {
    '': { devDependencies: { '@supabase/supabase-js': '^' + version } },
    'node_modules/@supabase/supabase-js': { version, license: 'MIT', dependencies: { '@supabase/auth-js': version } },
    'node_modules/@supabase/auth-js': {
      version, license, resolved: 'https://registry.npmjs.org/@supabase/auth-js/-/auth-js-' + version + '.tgz',
    },
  } });
  const before = lock('2.120.1');
  assert.equal(decision(path, before, lock('2.121.0')), legal);
  assert.equal(decision(path, before, lock('2.121.0', 'GPL-3.0')), legal);
});

function lock(version, name = 'ws', license = 'MIT', parent = '') {
  return JSON.stringify({ lockfileVersion: 3, packages: {
    '': {},
    [parent + 'node_modules/' + name]: { version, license,
      integrity: 'sha512-' + createHash('sha512').update(version).digest('base64'),
      resolved: 'https://registry.npmjs.org/' + name + '/-/' + name.split('/').at(-1) + '-' + version + '.tgz' },
  } });
}

test('Dependabot REST committer requires a matching Git committer', () => {
  const context = fixture();
  const detail = context.commits[0];
  detail.committer = detail.author;
  const changes = [socialBump()];
  for (const identity of [null, {}, { name: 'GitHub', email: 'noreply@github.com' },
    { name: 'other', email: 'support@github.com' }, { name: 'dependabot[bot]', email: 'other@example.org' },
    { name: '', email: 'support@github.com' }, { name: 'dependabot[bot]', email: '' }]) {
    detail.commit.committer = identity;
    assert.equal(classifyPR(changes, context).decision, legal, JSON.stringify(identity));
  }
  delete detail.commit.committer;
  assert.equal(classifyPR(changes, context).decision, legal);
});

test('Rule A requires a verified Dependabot-only PR', () => checkProvenance(socialBump()));

const gitText = (...args) => execFileSync('git', args, { encoding: 'utf8' });
const available = ref => spawnSync('git', ['cat-file', '-e', ref + '^{commit}']).status === 0;
const wsHead = '155485b8dc2752d3e57c5aa788e57a8d5608f808';
test('#1021 needs Legal under petertrost-bot, but its exact diff passes for Dependabot',
  { skip: !available(wsHead + '^') }, () => {
    const base = gitText('rev-parse', wsHead + '^').trim();
    const path = 'marketing/social/package-lock.json';
    const item = edit(path, gitText('show', base + ':' + path), gitText('show', wsHead + ':' + path));
    item.unchangedManifest = gitText('show', base + ':marketing/social/package.json');
    item.patch = gitText('diff', base, wsHead, '--', path);
    const context = fixture(1021, base, wsHead, [wsHead]);
    assert.equal(classifyPR([item], context).decision, safe);
    context.view.author = { login: 'petertrost-bot', is_bot: false };
    context.pr.user = context.commits[0].author = { login: 'petertrost-bot', type: 'User' };
    context.view.commits[0].authors = [context.pr.user];
    assert.equal(classifyPR([item], context).decision, legal);
  });

test('CLI binds the GitHub event and API to the exact #1021 range', { skip: !available(wsHead + '^') }, () => {
  const base = gitText('rev-parse', wsHead + '^').trim();
  const { view, pr, commits } = fixture(1021, base, wsHead, [wsHead]);
  const dir = mkdtempSync(join(tmpdir(), 'legal-pr-'));
  try {
    const event = join(dir, 'event.json');
    writeFileSync(event, JSON.stringify({ number: 1021, repository: pr.base.repo, pull_request: pr }));
    writeFileSync(join(dir, 'gh'), `#!/bin/sh
case "$1 $2 $3" in
  'pr view 1021') echo '${JSON.stringify(view)}' ;;
  'api --hostname github.com')
    case "$4" in
      repos/trost-systems/snacklist/pulls/1021) echo '${JSON.stringify(pr)}' ;;
      repos/trost-systems/snacklist/commits/${wsHead}) echo '${JSON.stringify(commits[0])}' ;;
      *) exit 1 ;;
    esac ;;
  *) exit 1 ;;
esac
`, { mode: 0o700 });
    const run = (extra, eventName = 'pull_request') => {
      const result = spawnSync(process.execPath, ['scripts/release/legal-check.mjs', '--json',
        '--base', base, '--head', wsHead, ...extra], { encoding: 'utf8', env: {
        ...process.env, PATH: dir + ':' + process.env.PATH, GITHUB_ACTIONS: 'true',
        GITHUB_REPOSITORY: pr.base.repo.full_name, GITHUB_EVENT_NAME: eventName, GITHUB_EVENT_PATH: event,
      } });
      const report = JSON.parse(result.stdout);
      assert.equal(report.dr1.verdict, 'skip');
      assert.equal(result.status, report.decision === legal ? 2 : 0);
      return report.decision;
    };
    assert.equal(run([]), safe);
    assert.equal(run(['--pr', '973']), legal);
    assert.equal(run(['--pr', '1021'], 'push'), legal);
    pr.head.sha = base;
    writeFileSync(event, JSON.stringify({ number: 1021, repository: pr.base.repo, pull_request: pr }));
    assert.equal(run([]), legal);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

const gateBase = '0835c76924904a4410b9e8adb26418cfc7fbb0f4';
const gateHead = '4ac94e77730a0df6338430e561fa6e072b486b99';
test('#1023 requires Legal even with verified Dependabot provenance',
  { skip: !available(gateHead) || !available(gateBase) }, () => {
    const base = gateBase;
    const changes = gitText('diff', '--name-only', base, gateHead).trim().split('\n').map(path =>
      edit(path, gitText('show', base + ':' + path), gitText('show', gateHead + ':' + path)));
    const oids = gitText('rev-list', '--reverse', base + '..' + gateHead).trim().split('\n');
    assert.equal(classifyPR(changes, fixture(1023, base, gateHead, oids)).decision, legal);
  });

// Keep a real parent declaration and independent sibling, like #1021.
function socialBump(mutate = () => {}) {
  const manifest = { dependencies: { '@elevenlabs/elevenlabs-js': '2.85.0' } };
  const file = version => {
    const data = JSON.parse(lock(version));
    const packages = data.packages;
    packages[''] = { dependencies: { '@elevenlabs/elevenlabs-js': '2.85.0' } };
    const parent = { version: '2.85.0', dependencies: { ws: '^8.18.3' } };
    packages['node_modules/@elevenlabs/elevenlabs-js'] = parent;
    mutate({ data, packages, root: packages[''], ws: packages['node_modules/ws'], parent, manifest });
    return JSON.stringify(data);
  };
  const item = edit('marketing/social/package-lock.json', file('8.23.3'), file('8.23.4'));
  item.unchangedManifest = JSON.stringify(manifest);
  return item;
}
const socialDecision = mutate => classify([socialBump(mutate)]).decision;

test('a: direct and nested overrides always require review', () => {
  assert.equal(socialDecision(), safe);
  for (const target of ['manifest', 'data', 'root', 'parent']) {
    for (const overrides of [{ ws: '8.23.3' }, { foo: { ws: '8.23.3' } }]) {
      assert.equal(socialDecision(parts => { parts[target].overrides = overrides; }), legal);
    }
  }
});

test('b: validate workspace declarations and reject workspace entries', () => {
  const check = workspaces => socialDecision(({ manifest }) => { manifest.workspaces = workspaces; });
  for (const value of [false, [false], {}, { packages: [1] }]) assert.equal(check(value), legal);
  for (const value of [['apps/*'], { packages: ['apps/*'] }]) assert.equal(check(value), safe);
  assert.equal(socialDecision(({ packages, ws }) => { packages['apps/ws'] = ws; }), legal);
});

test('c: validate flags, peer metadata, engines, binaries and funding', () => {
  for (const field of ['dev', 'optional', 'devOptional', 'peer', 'link', 'inBundle', 'engines', 'bin', 'funding']) {
    assert.equal(socialDecision(({ ws }) => { ws[field] = []; }), legal, field);
  }
  for (const meta of [[], { bufferutil: false }, { bufferutil: { optional: [] } }]) {
    assert.equal(socialDecision(({ ws }) => { ws.peerDependenciesMeta = meta; }), legal);
  }
  assert.equal(socialDecision(({ ws }) => {
    Object.assign(ws, { dev: true, engines: { node: '>=18' }, bin: './cli', funding: { url: 'https://example.org' } });
  }), safe);
});

test('d: neither the root nor the upgraded package may be a link', () => {
  for (const key of ['root', 'ws']) assert.equal(socialDecision(parts => { parts[key].link = true; }), legal);
});

test('e: nested paths require real parents and no dot segments', () => {
  const move = name => socialDecision(({ packages, ws }) => {
    delete packages['node_modules/ws'];
    packages['node_modules/' + name + '/node_modules/ws'] = ws;
  });
  for (const name of ['.', '..', 'ghost', '@scope/ghost']) assert.equal(move(name), legal);
  assert.equal(move('@elevenlabs/elevenlabs-js'), safe);
});

test('f: parent declarations must admit the original resolution too', () => {
  assert.equal(socialDecision(({ parent }) => { parent.dependencies.ws = '8.23.4'; }), legal);
});

test('g: every root map must agree with the sibling on both sides', () => {
  for (const field of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies']) {
    assert.equal(socialDecision(({ root, ws }) => {
      root[field] = { ...root[field], ws: ws.version };
    }), legal);
    assert.equal(socialDecision(({ manifest }) => {
      manifest[field] = { ...manifest[field], ws: '^8.18.3' };
    }), legal);
  }
});

test('h: require the sibling and reconstruct both snapshots exactly', () => {
  const item = socialBump();
  const check = extra => classify([{ ...item, ...extra }]).decision;
  assert.equal(check({ unchangedManifest: undefined }), legal);
  assert.equal(check({ patch: change(item.paths, '-{}\n+{"x":true}').patch }), legal);
  assert.equal(check({ patch: item.patch.replace('8.23.3', '8.23.2') }), legal);
  assert.equal(check({ patch: item.patch.replace('8.23.4', '8.23.5') }), legal);
  assert.equal(check({ patch: item.patch.replace('@@ -1', '@@ -2') }), legal);
});

test('patch reconstruction verifies context, gaps and the tail across hunks', () => {
  const item = socialBump();
  const lines = text => JSON.stringify(JSON.parse(text), null, 2).split('\n');
  const old = lines(item.before);
  const next = lines(item.after);
  const start = old.findIndex((line, i) => line !== next[i]);
  const patch = ['diff --git a/x b/x', '--- a/x', '+++ b/x',
    '@@ -' + start + ',2 +' + start + ',2 @@', ' ' + old[start - 1],
    '-' + old[start], '+' + next[start],
    '@@ -' + (start + 3) + ',2 +' + (start + 3) + ',2 @@',
    '-' + old[start + 2], '-' + old[start + 3], '+' + next[start + 2], '+' + next[start + 3],
  ].join('\n') + '\n';
  const check = () => classify([{ ...item, before: old.join('\n'), after: next.join('\n'), patch }]).decision;
  assert.equal(check(), safe);
  for (const index of [start - 1, start + 1, next.length - 1]) {
    next[index] += ' ';
    assert.equal(check(), legal);
    next[index] = old[index];
  }
});

test('direct and nested npm bumps require canonical identity and plain dependency specs', () => {
  for (const nested of [false, true]) {
    const file = (version, spec, resolved = true) => {
      const parent = nested ? 'node_modules/foo' : '';
      const data = JSON.parse(lock(version, 'ws', 'MIT', nested ? parent + '/' : ''));
      data.packages[parent] = { version: '1.0.0', dependencies: { ws: spec } };
      if (!resolved) delete data.packages[nested ? parent + '/node_modules/ws' : 'node_modules/ws'].resolved;
      return JSON.stringify(data);
    };
    const check = (...args) => decision('package-lock.json', file('1.2.3', ...args), file('1.2.4', ...args));
    assert.equal(check('^1.2.3'), safe);
    assert.equal(check('1.2.3'), legal);
    assert.equal(check('~1.2.3'), safe);
    assert.equal(check('^1.2.3', false), legal);
    assert.equal(check('npm:posthog-js@^1.2.3', false), legal);
    assert.equal(check('npm:posthog-js@^1.2.3'), legal);
    assert.equal(check('file:../ws'), legal);
  }
});

test('malformed unchanged npm metadata holds a licensed bump', () => {
  for (const corrupt of [
    p => { p[''] = { name: false }; },
    p => { p[''].version = []; },
    p => { p[''].devDependencies = []; },
    p => { p[''].optionalDependencies = { ws: false }; },
    p => { p[''] = false; }, p => { delete p['']; }, p => { p[''] = []; },
    p => { p['node_modules/ws'].integrity = 'broken'; },
    p => { p['node_modules/ws'].integrity = 'sha512-AAAA'; },
    p => { p['node_modules/foo'] = { version: '1.0.0', integrity: 'broken' }; },
    p => { p['node_modules/foo'] = { version: 'oops' }; },
  ]) {
    const file = v => {
      const data = JSON.parse(lock(v));
      corrupt(data.packages);
      return JSON.stringify(data);
    };
    assert.equal(decision('package-lock.json', file('1.2.3'), file('1.2.4')), legal);
  }
});

test('every root and parent range must admit the new resolution', () => {
  for (const field of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies']) {
    const file = (version, root, parent) => {
      const data = JSON.parse(lock(version));
      data.lockfileVersion = 2;
      data.packages[''][field] = { ws: root };
      data.packages['node_modules/foo'] = { version: '2.0.0', [field]: { ws: parent } };
      return JSON.stringify(data);
    };
    const check = (...args) => decision('package-lock.json', file('1.2.3', ...args), file('1.3.0', ...args));
    assert.equal(check('^1.2.3', '>=1.2.3'), safe);
    assert.equal(check('1.2.3', '^1.2.3'), legal);
    assert.equal(check('^1.2.3', '~1.2.3'), legal);
  }
});

test('npm requires changed integrity, canonical tarballs and no unrelated edits', () => {
  const before = lock('1.2.3');
  const after = lock('1.2.4');
  const check = (a, b) => decision('package-lock.json', a, b);
  const omit = s => s.replace(/,"integrity":"[^"]+"/, '');
  assert.equal(check(omit(before), omit(after)), legal);
  assert.equal(check(before, before.replaceAll('1.2.3', '1.2.4')), legal);
  assert.equal(check(before, after.replace('ws-1.2.4.tgz', 'ws-1.2.3.tgz')), legal);
  assert.equal(check(before, after.replace('"MIT"', '"MIT","dev":true')), legal);
  assert.equal(decision('npm-shrinkwrap.json', before, after), legal);
  for (const name of ['ws', 'lodash', 'semver', 'parse5']) {
    assert.equal(check(lock('1.2.3', name), lock('1.2.4', name)), safe);
  }
});

test('sibling manifests must be well formed and satisfy even unchanged ranges', () => {
  const file = v => {
    const data = JSON.parse(lock(v));
    data.packages[''].dependencies = { ws: v };
    return JSON.stringify(data);
  };
  const pair = edit('package-lock.json', file('1.2.3'), file('1.2.4'));
  for (const extra of [{ version: [] }, { version: 'invalid' }, { name: false },
    { devDependencies: [] }, { optionalDependencies: { ws: 42 } }, { peerDependencies: { ws: '1.2.3' } }]) {
    const manifest = v => JSON.stringify({ ...extra, dependencies: { ws: v } });
    assert.equal(classify([edit('package.json', manifest('1.2.3'), manifest('1.2.4')), pair]).decision, legal);
  }
  const check = unchangedManifest => classify([{ ...pair, unchangedManifest }]).decision;
  assert.equal(check('{"dependencies":{"ws":"1.2.3"}}'), legal);
  assert.equal(check('{"dependencies":{"ws":"^1.2.3"}}'), legal);
  assert.equal(check('[]'), legal);
});

test('all Deno locks require review, including valid npm bumps', () => {
  const file = (v, mutate = () => {}) => {
    const data = { version: '5', specifiers: { 'npm:ws@^1.2.3': v }, npm: {
      ['ws@' + v]: { license: 'MIT', integrity: 'sha512-' + Buffer.alloc(64, Number(v.at(-1))).toString('base64') },
    } };
    mutate(data, v);
    return JSON.stringify(data);
  };
  const path = 'deno.lock';
  assert.equal(decision(path, file('1.2.3'), file('1.2.4')), legal);
  for (const corrupt of [
    d => { d.version = 'oops'; }, d => { d.specifiers = []; },
    (d, v) => { d.npm['ws@' + v].dependencies = [false]; },
    d => { d.npm['other@1.2.3'] = []; },
  ]) assert.equal(decision(path, file('1.2.3', corrupt), file('1.2.4', corrupt)), legal);
  const array = (d, v) => { d.specifiers['npm:ws@^1.2.3'] = [v]; };
  assert.equal(decision(path, file('1.2.3', array), file('1.2.4')), legal);
  assert.equal(decision(path, file('1.2.3'), file('1.2.4', array)), legal);
});

test('section 4.6 SDKs require review even with unchanged licences and nested or scoped names', () => {
  for (const name of ['purchases_flutter', 'RevenueCat', '@RevenueCat/purchases-js', 'posthog_flutter',
    'POSTHOG-node', 'supabase_flutter', '@supabase/auth-js', 'sentry', '@Sentry/browser', 'sentry_flutter',
    'firebase_core', 'firebase_messaging', 'cloud_firestore', 'google_sign_in', 'sign_in_with_apple',
    'speech_to_text', 'Resend', 'mixpanel', 'amplitude', 'crashlytics', 'onesignal', 'camera', 'image_picker',
    'geolocator', 'location', 'permission_handler', 'device_info', 'advertising_id', 'openai', '@anthropic-ai/sdk',
    'google_generative_ai', '@unknown/ws', '@node_modules/ws', 'unclassified']) {
    for (const parent of ['', 'node_modules/parent/']) {
      const file = v => lock(v, name, 'MIT', parent);
      assert.equal(decision('package-lock.json', file('1.0.0'), file('1.0.1')), legal, parent + name);
    }
  }
});

test('only patch and minor increases of licensed lock entries qualify', () => {
  const path = 'package-lock.json';
  const base = lock('1.2.3');
  assert.equal(decision(path, base, lock('1.3.0')), safe);
  for (const v of ['2.0.0', '1.2.2', '1.1.9', '1.2.04', '1.2', 'latest', '1.2.4-beta', '1.2.4+1']) {
    assert.equal(decision(path, base, lock(v)), legal, v);
  }
  for (const license of [null, '', ' ', false, {}]) {
    assert.equal(decision(path, lock('1.2.3', 'ws', license), lock('1.2.4', 'ws', license)), legal);
  }
  const missing = v => lock(v).replace(',"license":"MIT"', '');
  assert.equal(decision(path, missing('1.2.3'), missing('1.2.4')), legal);
  assert.equal(decision(path, missing('1.2.3'), lock('1.2.4')), legal);
  assert.equal(decision(path, base, missing('1.2.4')), legal);
});

test('manifest bumps require the matching licensed lock and preserve conditional export order', () => {
  const manifest = v => JSON.stringify({ dependencies: { ws: '^' + v }, exports: { import: './a', default: './b' } });
  const paired = v => JSON.stringify({ lockfileVersion: 3, packages: {
    '': { dependencies: { ws: '^' + v } }, 'node_modules/ws': JSON.parse(lock(v)).packages['node_modules/ws'],
  } });
  const changeLock = edit('package-lock.json', paired('1.0.0'), paired('1.0.1'));
  const checkManifest = after => classify([changeLock, edit('package.json', manifest('1.0.0'), after)]).decision;
  const next = manifest('1.0.1');
  const reorder = s => s.replace('"import":"./a","default":"./b"', '"default":"./b","import":"./a"');
  assert.equal(checkManifest(next), safe);
  assert.equal(checkManifest(reorder(next)), legal);
  assert.equal(decision('package.json', next, reorder(next)), legal);
  assert.equal(checkManifest(next.replace('"ws":', '"ws":"1","ws":')), legal);
  assert.equal(checkManifest(next.slice(1)), legal);
  assert.equal(checkManifest(manifest('1.0.2')), legal);
  assert.equal(decision('package.json', manifest('1.0.0'), next), legal);
});

test('Pub files have no recorded licence', () => {
  for (const [path, before] of [['app/pubspec.yaml', 'dependencies:\n  intl: ^1.0.0'],
    ['app/pubspec.lock', 'packages:\n  intl:\n    source: hosted\n    version: "1.0.0"']]) {
    assert.equal(decision(path, before, before.replace('1.0.0', '1.0.1')), legal);
  }
});

test('Deno JSR changes always require review, including inconsistent ranges and malformed remote', () => {
  const lock = (v, digest) => JSON.stringify({
    version: '5', specifiers: { ['jsr:@std/assert@' + v]: v },
    jsr: { ['@std/assert@' + v]: { integrity: digest.repeat(64), license: 'MIT' } },
    workspace: { dependencies: ['jsr:@std/assert@' + v] },
  });
  const a = lock('1.0.19', 'a');
  const b = lock('1.0.20', 'b');
  assert.equal(decision('scripts/deno.lock', a, b), legal);
  const ranged = (v, remote) => JSON.stringify({
    version: '5', specifiers: { 'jsr:@std/assert@~1.2.3': v }, remote,
    jsr: { ['@std/assert@' + v]: { integrity: (v === '1.2.3' ? 'a' : 'b').repeat(64), license: 'MIT' } },
  });
  assert.equal(decision('deno.lock', ranged('1.2.3'), ranged('1.3.0')), legal);
  assert.equal(decision('deno.lock', ranged('1.2.3', false), ranged('1.2.4', false)), legal);
  const missing = s => s.replace(',"license":"MIT"', '');
  assert.equal(decision('scripts/deno.lock', missing(a), missing(b)), legal);
  assert.equal(decision('scripts/deno.lock', missing(a), b), legal);
  for (const bad of [missing(b), b.replace('MIT', 'GPL'), b.replaceAll('assert', 'new'), b.replace('MIT"', 'MIT","dependencies":["new"]'),
    b.replace('"jsr":{', '"jsr":{"new@1.2.3":{},'), b.replaceAll('jsr', 'npm')]) {
    assert.equal(decision('scripts/deno.lock', a, bad), legal);
  }
  const imports = '{"imports":{"parser":"npm:parse5@8.1.1"}}';
  assert.equal(decision('scripts/deno.json', imports, imports.replace('8.1.1', '8.1.2')), legal);
  assert.equal(decision('scripts/deno.json', imports, imports.replace('parse5@8.1.1', 'other@8.1.2')), legal);
});

test('Gem and Swift locks lack licences even for same-source upgrades', () => {
  const gems = 'GEM\n  remote: https://rubygems.org/\n  specs:\n    rake (13.4.2)\n\nCHECKSUMS\n  rake (13.4.2) sha256=' + 'a'.repeat(64);
  const swift = JSON.stringify({ pins: [{ identity: 'example', kind: 'remoteSourceControl', location: 'https://example.org/lib',
    state: { version: '13.4.2', revision: 'a'.repeat(40) } }], version: 2 });
  for (const [path, a, length] of [['app/Gemfile.lock', gems, 64], ['app/ios/Package.resolved', swift, 40]]) {
    const b = a.replaceAll('13.4.2', '13.4.3').replace('a'.repeat(length), 'b'.repeat(length));
    assert.equal(decision(path, a, b), legal);
    assert.equal(decision(path, a, b.replace('https:', 'http:')), legal);
    assert.equal(decision(path, a, b.replace(/rake|example/g, 'other')), legal);
    assert.equal(decision(path, a, b.replaceAll('13.4.3', '13.4.2')), legal);
  }
});

const ciPath = '.github/workflows/ci.yml';
const steps = 'jobs:\n  build:\n    runs-on: ubuntu-24.04\n    steps:\n';

test('only structurally verified same-action steps with proven forward SHA ancestry qualify', () => {
  const cwd = process.cwd();
  const dir = mkdtempSync(join(tmpdir(), 'legal-action-'));
  try {
    process.chdir(dir);
    const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
    git('init', '-q');
    const commit = message => {
      git('-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', '-c', 'commit.gpgsign=false',
        'commit', '-q', '--allow-empty', '-m', message);
      return git('rev-parse', 'HEAD');
    };
    const a = commit('old');
    const b = commit('next');
    const step = ref => '      - uses: actions/checkout@' + ref;
    const before = steps + step(a);
    const after = steps + step(b);
    assert.equal(decision(ciPath, before, after), legal);
    git('update-ref', 'refs/legal-actions/actions/checkout', b);
    assert.equal(decision(ciPath, before, after), safe);
    assert.equal(decision('.github/workflows/pm-check.yml', before, after), legal);
    checkProvenance(edit(ciPath, before, after));
    const check = source => decision(ciPath, source, source.replace(a, b));
    // i: keys collide case-insensitively at every depth.
    for (const source of [before + '\n        Uses: actions/checkout@main',
      'Jobs: {}\n' + before, before + '\n        with: {path: a, PATH: b}']) {
      assert.equal(check(source), legal, source);
    }
    // j: reject invalid field types even on unchanged steps and jobs.
    assert.equal(check(before + '\n        with: {fetch-depth: 1}\n        env: {CI: true}'), safe);
    for (const field of ['with: false', 'env: []', 'name: {}', 'if: []', 'timeout-minutes: false',
      'continue-on-error: []', 'with: {bad: []}']) {
      assert.equal(check(before + '\n        ' + field), legal, field);
    }
    for (const field of ['env: false', 'strategy: []', 'needs: {}', 'permissions: false',
      'uses: org/repo/.github/workflows/test.yml@main']) { // k: reusable job with steps
      assert.equal(check(before.replace('    steps:', '    ' + field + '\n    steps:')), legal, field);
    }
    assert.equal(decision(ciPath, after, before), legal);
    for (const source of [
      'name: "quoted\n' + steps + step(a) + '\nend"',
      steps + '      - name: "multi\n        uses: actions/checkout@' + a + '\n        line"',
      steps + '      - run: |\n        uses: actions/checkout@' + a,
      'name: [a,,b]\n' + before, 'name: [,a]\n' + before,
      'env: {a: x,,b: y}\n' + before, 'name: [a, # gap\n ,b]\n' + before,
      before.replace('      -', '     \t -'), before + '\n# tab\there',
      before + '\ninvalid: [', before + '\njobs: {}', before + '\n        uses: actions/checkout@' + a,
    ]) assert.equal(decision(ciPath, source, source.replaceAll(a, b)), legal, source);
    for (const other of [steps, before + '\n' + step(b), after.replace('checkout', 'other'),
      after.replace('24.04', '26.04'), after + ' # note', steps + step('v4'), steps + step('main'),
      steps + step(b.slice(0, 7)), steps + step('f'.repeat(40))]) {
      assert.equal(decision(ciPath, before, other), legal, other);
    }
    assert.equal(decision(ciPath, steps + step('v4'), steps + step('v5')), legal);
  } finally {
    process.chdir(cwd);
    rmSync(dir, { recursive: true, force: true });
  }
});

test('comments, format directives and whitespace alone always require review', () => {
  for (const [path, line] of [['src/a.js', '// Plain note'], ['app/lib/a.dart', '// dart format off'],
    ['scripts/a.py', '# coding: latin-1'], [ciPath, '# Note'], ['src/a.js', '  ']]) {
    assert.equal(decision(path, 'run()', line + '\nrun()'), legal);
  }
});

test('one unknown change holds an otherwise exempt PR and incomplete input cannot pass', () => {
  const code = edit('package-lock.json', lock('1.0.0'), lock('1.0.1'));
  const changes = [code];
  for (const invalid of [null, {}, [null], [undefined]]) assert.equal(classify(invalid).decision, legal);
  assert.equal(classify(changes).decision, safe);
  for (const other of [edit('docs/CI.md', 'Old', 'New'), { ...code, before: undefined }, { ...code, status: 'A' },
    { ...code, status: 'D' }, { ...code, status: 'untracked' }, { ...code, paths: ['a.js', 'b.js'] },
    { ...code, patch: code.patch.replace('---', 'old mode 100644\nnew mode 100755\n---') }]) {
    assert.equal(classify([...changes, other]).decision, legal);
  }
});

// Previous reviews found these in paths that used to pass by default.
for (const [scenario, path, additions] of [
  ['Gradle dependencies injected by a script', 'scripts/ci/setup.sh', ['echo "implementation(lib)" >> app/build.gradle']],
  ['indirect runner', 'scripts/tools/check.sh', ['runner=npx\n"$runner" new-tool']],
  ['installers', 'scripts/gates/db.sh', ['docker create example/extra', 'apt satisfy libextra', 'dart pub add extra',
    'rustup component add clippy', 'corepack prepare yarn@4.1.1 --activate']],
  ['Compose image in fixture', 'test/fixtures/compose.yaml', ['services:\n  proxy:\n    image: example/proxy']],
  ['downloaded SDK', 'scripts/ci/setup.py', ['urlretrieve(sdk_url, target)']],
  ['JDK distribution', '.github/workflows/ci.yml', ['          distribution: zulu']],
  ['real analytics', 'e2e/tests/helpers.ts', ['await posthog.capture("opened", properties);']],
  ['third-party JavaScript', 'e2e/tests/agent.spec.ts', ["await page.addScriptTag({ url: 'https://other.invalid/sdk.js' });"]],
  ['persisted contributor email', 'tool/hotspots/history.py', ["db.insert(commit.author.email)"]],
  ['retention and pricing in docs', 'docs/CI.md', ['Keep build logs forever.', 'The monthly plan costs five euros.']],
  ['licence in fixture', 'test/fixtures/notice.txt', ['Permission is hereby granted, free of charge.']],
  ['generated public copy', 'scripts/tools/render.mjs', ["writeFileSync(destination, 'Shopping made easy');"]],
]) {
  test('requires Legal for ' + scenario, () => {
    for (const added of additions) {
      assert.equal(decision(path, 'old\n', 'old\n' + added + '\n'), legal, added);
    }
  });
}

test('ordinary notice tests and attribution files both require review', () => {
  assert.equal(check(['app/test/core/notices_test.dart']), legal);
  assert.equal(check(['app/test/core/notices_test.dart'], '-// SPDX-License-Identifier: MIT'), legal);
  for (const path of ['test/NOTICE.txt', 'test/NOTICES.md', 'test/NOTICE-test.txt', 'test/fonts/font.json', 'test/third_party/a.js']) {
    assert.equal(check([path]), legal, path);
  }
});

test('test assertions and fixtures also need review', () => {
  assert.equal(check(['test/fixtures/scenarios/edge-cases.yaml'], '+name: Example'), legal);
  assert.equal(check(['ast-grep/tests/example-test.yml'], "+  - import 'package:example/example.dart';"), legal);
  assert.equal(check(['app/test/analytics/events_test.dart'], "+expect({'from': 'h1'}, event);"), legal);
  for (const path of ['app/test/purchases/paywall_test.dart', 'app/test/analytics/events_test.dart',
    'supabase/tests/rls.test.sql', 'supabase/functions/auth/oauth_test.ts', 'e2e/tests/privacy.spec.ts',
    'site/test/changelog.test.mjs', 'scripts/release/premium-readiness.test.mjs', 'scripts/iap/product_test.ts']) {
    assert.equal(check([path], '+expect(analytics.consent, false)'), legal, path);
  }
});

test('#947: release controls and tests remain protected', () => {
  assert.equal(check(['scripts/release/plan.sh'], "+# that has main's history."), legal);
  assert.equal(check(['scripts/release/plan.sh'], "+words='Shop together'"), legal);
  assert.equal(check(['scripts/release/test.sh'], '+expect_eq "a 60-day refresh cannot become a public release" false'), legal);
  assert.equal(check(['scripts/release/test.sh'], '+npx --yes new-tool'), legal);
});

test('routine CI and tooling edits have no exemption', () => {
  assert.equal(check(['.github/workflows/ci.yml'], '-default: false\n+default: true'), legal);
  assert.equal(check(['.github/workflows/ci.yml'], '+if: github.event.pull_request.user.id == 123'), legal);
  assert.equal(check(['.github/actions/deno/action.yml'], '+    description: Deno version or range'), legal);
  assert.equal(check(['scripts/ci/mac/trust.mjs'], '+const trusted = pr.user?.id === owner'), legal);
  assert.equal(check(['marketing/videos/report.mjs'], '+console.log("report complete");'), legal);
  assert.equal(check(['marketing/videos/report.mjs'], "+throw new Error('report failed');"), legal);
  assert.equal(check(['marketing/social/sound-library/check.py'], '+print("done")'), legal);
  for (const path of ['.github/workflows/ci.yml', '.github/workflows/e2e.yml', '.github/workflows/native-recovery.yml',
    '.github/actions/deno/action.yml', 'scripts/gates/emails.sh', 'scripts/ci-changes.sh', 'scripts/verify.sh']) {
    assert.equal(check([path], '+timeout-minutes: 10\n+permissions:\n+  contents: read\n+run: npm ci --ignore-scripts'), legal, path);
  }
  for (const path of ['marketing/social/render-motion.mjs', 'marketing/social/sound-library/sounds.py',
    'marketing/store-screenshots/compare.mjs', 'marketing/store-screenshots/teardown.mjs',
    'marketing/videos/report.mjs', 'marketing/social/sound-library/check.py', 'marketing/tools/resize.py',
    'scripts/release/plan.sh', 'scripts/tools/check.py']) {
    assert.equal(check([path], '-retries = 2\n+retries = 3'), legal, path);
  }
});

test('test infrastructure and analysis tools have no exemption', () => {
  for (const [path, patch] of [
    ['e2e/playwright.config.ts', '-  workers: process.env.CI ? 2 : 1,\n+  workers: process.env.CI ? 3 : 1,'],
    ['e2e/shards.mjs', '-const WORKERS = 2;\n+const WORKERS = 3;'],
    ['tool/mutate/mutate.py', '-TIMEOUT = int(os.environ.get("MUTATE_TIMEOUT", "300"))\n+TIMEOUT = int(os.environ.get("MUTATE_TIMEOUT", "600"))'],
    ['tool/hotspots/history.py', '+limit = 20'], ['tool/hillclimb/bench/measure.sh', '+runs=5'],
  ]) {
    assert.equal(check([path], patch), legal, path);
    for (const line of ['npm install new-tool', 'caption = "Shop together"', 'price = 2.99', 'posthog.capture(event)',
      'consent = true', 'print(user.email)', 'SPDX-License-Identifier: MIT']) {
      assert.equal(check([path], patch + '\n+' + line), legal, path + ' ' + line);
    }
  }
  for (const path of ['tool/item_icons/build.mjs', 'e2e/analytics-proof.mjs', 'e2e/web-smoke.mjs', 'e2e/host-census.mjs']) {
    assert.equal(check([path], '+return;'), legal, path);
  }
});

test('changing diagnostics or guard expressions requires review', () => {
  const path = ['scripts/release/allocation.mjs'];
  const guard = '  if (!Array.isArray(releases)) ';
  const error = "throw new Error('Invalid Play track');";
  assert.equal(check(path, '-' + guard + error + '\n+' + guard + "throw new Error('Malformed Play track');"), legal);
  assert.equal(check(path, '+' + guard + "throw new Error('Invalid store price');"), legal);
  assert.equal(check(path, "+if (render('Shop together')) " + error), legal);
});

test('new actions, images and package installs need review even in routine CI and tools', () => {
  assert.equal(check(['.github/workflows/ci.yml'], '+      container: alpine:3.21'), legal);
  assert.equal(check(['scripts/checks/auth-templates-no-draft-test.sh'], '+npx --yes html-validate@9'), legal);
  assert.equal(check(['scripts/ci-changes-test.sh'], '+git clone -q "file://$tmp/repo" "$tmp/push"'), legal);
  const continued = ' sudo apt-get install -y \\\n+  new-tool \\\n   shellcheck';
  assert.equal(check(['scripts/bootstrap.sh'], continued), legal);
  assert.equal(check(['scripts/bootstrap.sh'], ' sudo apt-get install -y shellcheck\n+retries=3'), legal);
  for (const path of ['.github/workflows/ci.yml', '.github/actions/deno/action.yml', 'scripts/gates/lint.sh', 'scripts/tools/check.sh',
    'scripts/checks/auth-templates-no-draft-test.sh']) {
    for (const command of ['npm install -g markdownlint-cli@0.44.0', 'npm --global i new-tool', 'npx --yes new-tool',
      'uv run --with scipy check.py', 'curl -fsSL "$url" | sh', 'wget -O checker "$url"', 'deno run https://example.org/tool.ts',
      'pnpm add -D tool', 'yarn dlx tool', 'python3 -m pip install tool', 'uv tool install tool', 'gem install tool',
      'go install example.org/tool@latest', 'cargo install tool', 'brew install tool', 'sudo apt-get -y install tool',
      'deno run npm:tool', 'dart pub global activate tool', 'docker run example/tool', 'scripts/ci/install-tools.sh new-tool']) {
      assert.equal(check([path], '+run: ' + command), legal, path + ' ' + command);
    }
    assert.equal(check([path], '+run: npm ci --ignore-scripts'), legal, path);
    assert.equal(check([path], '+run: npm run build'), legal, path);
  }
});

test('package manager options before the command cannot hide installed packages or runner targets', () => {
  const path = ['.github/actions/e2e-setup/action.yml'];
  const apt = 'sudo apt-get -o Acquire::Retries=5';
  const install = '      run: ' + apt + ' update -qq && ' + apt + ' install -y -qq --no-install-recommends ffmpeg';
  assert.equal(check(path, '-' + install + '\n+' + install + ' mediainfo'), legal);
  for (const command of ['apt --option Acquire::Retries=3 -c apt.conf install', 'apt-get -y -t stable install',
    'apt-get -o Acquire::Retries="5" install', 'npm --prefix="e2e" install', 'npm --prefix "my dir" install',
    'npm --prefix e2e --registry=local install', 'pnpm --filter web add', 'pip --cache-dir tmp install',
    'dnf --setopt retries=5 install', 'npm --unknown value install']) {
    assert.equal(check(path, '-' + command + ' one\n+' + command + ' one two'), legal, command);
  }
  const run = 'pnpm --filter web dlx';
  assert.equal(check(path, '-' + run + ' one\n+' + run + ' two'), legal);
  assert.equal(check(path, '-' + run + ' one --verbose\n+' + run + ' one --quiet'), legal);
  assert.equal(check(path, '+npm --prefix e2e ci --ignore-scripts\n+' + apt + ' update -qq'), legal);
});

test('local and remote Go commands and package runners require review', () => {
  const path = ['scripts/lint.sh'];
  const tool = 'mvdan.cc/sh/v3/cmd/shfmt@v3.10.0';
  for (const command of [`go run ${tool} -d scripts`, `go get -u ${tool}`, 'go get example.org/check',
    'go run -mod=mod example.org/check', 'go run -exec ./wrapper example.org/check', 'go run "$tool"',
    'go get ./... example.org/check', 'go mod download example.org/check@v1.0.0',
    'npm exec --yes -- checker', 'pnpm dlx checker', 'bun x checker', 'bunx checker', 'uvx checker',
    'uv tool run checker', 'pipx run checker', 'dotnet tool install --global checker', 'cargo add checker']) {
    assert.equal(check(path, '+' + command), legal, command);
  }
  for (const command of ['go run ./...', 'go run main.go', 'go run -v -race ./cmd/check', 'go run .', 'go run ../tool']) {
    assert.equal(check(path, '+' + command), legal, command);
  }
  assert.equal(check(path, ' go run \\\n+  ' + tool), legal);
  assert.equal(check(['scripts/ci/mac/helper_test.py'], '+subprocess.run(["go", "run", "' + tool + '"])'), legal);
});

test('runner arguments and package sources require review', () => {
  const path = ['scripts/gates/e2e.sh'];
  const perf = '      FG_E2E_LIST_BUDGET=1 npx playwright test tests/perf.spec.ts --project=chromium --workers=1';
  assert.equal(check(path, '-' + perf + '\n+' + perf.replace('--workers=1', '--workers=2')), legal);
  for (const command of ['npx --yes @team/tool@1', 'npm exec -- tool', 'go run example.org/tool@latest',
    'pnpm dlx tool', 'uvx tool', 'pipx run tool', 'docker run --rm org/tool', 'docker run --name ci org/tool',
    'docker run -v ./src:/src org/tool', 'npx --cache tmp tool', 'npx --package tool -- checker', 'uvx --from tool checker']) {
    assert.equal(check(path, '-' + command + ' --verbose\n+' + command + ' --quiet'), legal, command);
    assert.equal(check(path, '-' + command + '\n+' + command.replace('tool', 'other')), legal, command);
  }
  for (const replacement of [perf.replace('playwright', 'another'), perf + ' && npx another',
    perf.replace('npx ', 'npx --package=another '), perf.replace('playwright', 'playwright@next')]) {
    assert.equal(check(path, '-' + perf + '\n+' + replacement), legal, replacement);
  }
  assert.equal(check(path, '-npm install one\n+npm install one two'), legal);
  assert.equal(check(path, '-npx --some-option value one\n+npx --some-option value two'), legal);
  assert.equal(check(path, ' npx --yes \\\n-  playwright test\n+  other test'), legal);
});

test('Deno test names and commands both require review', () => {
  const path = ['supabase/functions/alexa/handler_list_test.ts'];
  const name = "Deno.test('English: add balloons to the Birthday list', async () => {";
  assert.equal(check(path, '-' + name + '\n+' + name.replace('balloons', 'candles')), legal);
  assert.equal(check(path, '+' + name), legal);
  assert.equal(check(path, '+new Deno.Command("deno", { args: ["add", "npm:another"] })'), legal);
});

test('new Python dependencies require review in tooling, tests and embedded CI scripts', () => {
  for (const path of ['marketing/social/sound-library/sounds.py', 'scripts/ci/mac/helper_test.py', '.github/workflows/ci.yml']) {
    for (const line of ['from scipy.signal import resample_poly', 'import scipy as sp', 'import os, scipy.signal',
      'from other_package import helper', 'python3 -c "import another_package"', 'importlib.import_module("scipy")',
      'subprocess.run(["pip", "install", "scipy"])']) {
      assert.equal(check([path], '+    ' + line), legal, path + ' ' + line);
    }
    assert.equal(check([path], '+import sys, os\n+from pathlib import Path\n+from .helper import run'), legal, path);
  }
  assert.equal(check(['marketing/social/sound-library/sounds.py'], '+import numpy as np'), legal);
  assert.equal(check(['scripts/ci/mac/helper_test.py'], '+import helper'), legal);
});

test('new and existing imports require review', () => {
  assert.equal(check(['scripts/ci/check.mjs'], "-import { one } from 'tool';\n+import { two } from 'tool';"), legal);
  assert.equal(check(['scripts/ci/check.mjs'], "-import { one } from 'tool';\n+import { one } from 'other';"), legal);
  for (const path of ['scripts/ci/mac/trust.mjs', 'marketing/videos/report.mjs', 'e2e/tests/privacy.spec.ts']) {
    for (const line of ["import { a } from 'new-tool';", "import 'other';", "await import('@other/tool');",
      "const check = require('new-tool');", "export { a } from 'https://example.org/tool.ts';"]) {
      assert.equal(check([path], '+' + line), legal, path + ' ' + line);
    }
    assert.equal(check([path], "+import { a } from './helper.js';\n+import 'node:fs';\n+const p = require('path');\n+await import('../util.js');"), legal, path);
  }
  assert.equal(check(['e2e/tests/privacy.spec.ts'], "+import { test } from '@playwright/test';"), legal);
  assert.equal(check(['e2e/tests/privacy.spec.ts'], " import { test } from\n-  '@playwright/test';\n+  '@other/test';"), legal);
  assert.equal(check(['scripts/ci/mac/trust.mjs'], "+import { test } from '@playwright/test';"), legal);
  assert.equal(check(['supabase/functions/auth/oauth_test.ts'], "+import { assert } from '@std/assert';"), legal);
  const path = ['app/test/purchases/paywall_test.dart'];
  assert.equal(check(path, "+import 'package:new_pkg/new_pkg.dart';"), legal);
  assert.equal(check(path, "+import 'dart:async';\n+import 'fake.dart';\n+import 'package:family_groceries/main.dart';\n+import 'package:flutter_test/flutter_test.dart';"), legal);
});

test('native and Fastlane test changes require review', () => {
  for (const [path, existing, extra] of [
    ['app/fastlane/test/store_test.rb', 'require "minitest/autorun"', 'require "new_gem"'],
    ['app/ios/RunnerTests/Test.swift', 'import XCTest', 'import NewKit'],
    ['app/android/app/src/test/ListTest.kt', 'import org.junit.Test', 'import example.newlib.Test'],
  ]) {
    assert.equal(check([path], '+' + existing), legal, path);
    assert.equal(check([path], '+' + extra), legal, path);
  }
});

test('lint invocations require review', () => {
  assert.equal(check(['scripts/gates/lint.sh'], '-scripts/lint.sh\n+scripts/lint.sh || true'), legal);
  for (const command of ['deno run --allow-read scripts/store-brands.ts', 'deno run --allow-read scripts/brand-names.ts',
    'scripts/checks/auth-templates-no-draft.sh', 'deno run --allow-read app/fastlane/metadata/check.mjs >/dev/null']) {
    assert.equal(check(['scripts/lint.sh'], '-' + command + '\n+' + command + ' || true'), legal, command);
    assert.equal(check(['scripts/lint.sh'], '-' + command), legal, command);
  }
  assert.equal(check(['scripts/lint.sh'], '+log "import direction"\n+deno run --allow-read scripts/import-direction.ts'), legal);
});

test('live probes and shell tracing in other tools can expose credentials', () => {
  assert.equal(check(['scripts/api-proxy-smoke.sh'], '-set -euo pipefail\n+set -xeuo pipefail'), legal);
  assert.equal(check(['scripts/api-proxy-smoke.sh'], '+echo "$text"'), legal);
  for (const path of ['scripts/release/plan.sh', 'scripts/gates/db.sh', '.github/workflows/ci.yml']) {
    for (const command of ['set -xeuo pipefail', 'set -o xtrace', 'bash -eu -x job.sh', 'echo "$GH_TOKEN"', 'printenv']) {
      assert.equal(check([path], '+' + command), legal, path + ' ' + command);
    }
  }
});

test('operational workflows require review even for changes without sensitive words', () => {
  const grant = '.github/workflows/revenuecat-grant.yml';
  assert.equal(check([grant], "-    if: github.actor_id == '17020705' && github.triggering_actor == github.actor"), legal);
  assert.equal(check([grant], '+          set -x'), legal);
  for (const path of legalPaths.filter(p => p.startsWith('.github/workflows/') && p !== '.github/workflows/ci.yml')) {
    assert.equal(check([path], '-    timeout-minutes: 5\n+    timeout-minutes: 10'), legal, path);
  }
  for (const name of ['keepalive', 'play-promote', 'review-access', 'push-android-e2e', 'unknown']) {
    assert.equal(check([`.github/workflows/${name}.yml`], '+run: bash -x job.sh'), legal, name);
  }
});

test('operational workflow controls require review even when the input name is unchanged', () => {
  for (const [workflow, before, after] of [
    ['revenuecat-grant', 'default: false', 'default: true'],
    ['revenuecat-grant', 'APPLY: ${{ inputs.apply }}', 'APPLY: true'],
    ['backup', 'PGSSLMODE: require', 'PGSSLMODE: disable'],
    ['play-listing', 'default: validate', 'default: upload'],
    ['play-listing', "RELEASE_UPLOAD: ${{ inputs.mode == 'upload' }}", 'RELEASE_UPLOAD: true'],
  ]) {
    const path = `.github/workflows/${workflow}.yml`;
    assert.equal(check([path], `-        ${before}\n+        ${after}`), legal, path);
    assert.equal(check([path], '+' + after), legal, after);
    assert.equal(check([path], '-' + before), legal, before);
  }
});

test('store and site screenshot tests, capture drivers and video fixtures supply public copy', () => {
  for (const scenario of ['demo-household-en', 'demo-haushalt', 'demo-family-en', 'demo-familie', 'solo-long-list']) {
    assert.equal(check([`test/fixtures/scenarios/${scenario}.yaml`], '+name: Premium for €1'), legal, scenario);
  }
  assert.equal(check(['app/test/household/market_listing_test.dart'], "-name: 'Groceries'\n+name: 'Premium €1'"), legal);
  for (const path of ['app/test/household/market_listing_test.dart', 'app/test/list/market_site_screenshot_test.dart',
    'app/test/household/switcher_harness.dart', 'app/test/list/list_preview.dart', 'app/test/list/fake_repository.dart',
    'app/test/design/recording_art.dart', 'app/test/design/market_fixture.dart', 'app/test/design/shell_harness.dart',
    'app/test_driver/paywall_review.dart', 'app/test_driver/main_marionette.dart', 'app/test_driver/scripted_speech.dart']) {
    assert.equal(check([path], "+name: 'Groceries'"), legal, path);
  }
  assert.equal(check(['app/test_driver/update_gate_probe.dart'], '+runProbe()'), legal);
});

test('public scenes and store artwork require review even when the words are drawn indirectly', () => {
  assert.equal(check(['marketing/social/render.mjs'], "+lines[6][2] = '100% secure';"), legal);
  assert.equal(check(['marketing/social/pasta.js'], "-[270 - offset, '04   Pasta'],\n+[270 - offset, '100% secure'],"), legal);
  for (const path of ['social/aisle.js', 'social/pasta.js', 'social/selected.js', 'social/sketches.js', 'social/quick.mjs',
    'social/render.mjs', 'social/review.mjs', 'social/new-scene.mjs', 'social/sound-review.mjs', 'social/sound-options.mjs',
    'social/sound-set.mjs', 'social/musical-notes.py', 'social/sound-library/build.py', 'social/sound-library/catalog.py',
    'videos/build.mjs', 'videos/capture/shots.ts', 'videos/lib.mjs', 'videos/mcp-chat/scene.mjs',
    'store-screenshots/capture.mjs', 'store-screenshots/compose.mjs', 'store-screenshots/kit.mjs', 'store-screenshots/sets.mjs',
    'store-screenshots/market.mjs', 'store-screenshots/market/art.mjs', 'store-screenshots/market/frame.mjs',
    'store-screenshots/market/review.mjs', 'store-screenshots/market/check.mjs', 'store-previews/make-previews.sh']) {
    assert.equal(check(['marketing/' + path], '+rows[0] = values[1]'), legal, path);
  }
});

test('workflows and tools still gate changes to public text, offers, data and holds', () => {
  assert.equal(check(['.github/actions/deno/action.yml'], '+    description: Premium €1'), legal);
  assert.equal(check(['.github/actions/deno/action.yml'], '+          description: Shop together'), legal);
  assert.equal(check(['marketing/social/quick.mjs'], "+[0, 'shopper', 'Shopping made easy'],"), legal);
  assert.equal(check(['marketing/social/aisle.js'], "+type('Gratis!', 30, 43, 16, white)"), legal);
  assert.equal(check(['marketing/social/pasta.js'], "-type('WELCOME', 259, 644, 18, ink)"), legal);
  assert.equal(check(['marketing/videos/report.mjs'], "+throw new Error('invalid price');"), legal);
  for (const path of ['.github/workflows/ci.yml', 'scripts/gates/lint.sh', 'scripts/release/plan.sh', 'marketing/videos/report.mjs']) {
    for (const line of ['STORE_TITLE: Shop together', 'echo Example > app/fastlane/metadata/en/full_description.txt',
      'const caption = "Shop together"', 'releaseNotes = notes', 'RELEASE_UPLOAD=true', 'price = 2.99', 'paywallEnabled = true',
      'purchase(product)', 'consentDefault = true', 'retentionDays = 30', 'posthog.capture(event)',
      'console.log(value)', 'user.id', 'print(user.email)', 'fetch(endpoint)', 'trackEvent(name)', 'app_switches', 'PGSSLMODE=disable',
      '---privacy', 'SPDX-License-Identifier: MIT', '# ast-grep-ignore: example']) {
      assert.equal(check([path], '-' + line + '\n+ok'), legal, path + ' ' + line);
      assert.equal(check([path], '+' + line), legal, path + ' ' + line);
    }
  }
});

test('release controls require review even when only control flow changes', () => {
  assert.equal(check(['scripts/release/quality.mjs'],
    "-  if (requiredForBuild === 'false') return;\n+  if (requiredForBuild === 'true') return;"), legal);
  for (const path of ['release/quality.mjs', 'release/premium-readiness.mjs', 'release/edge-inventory.mjs',
    'release/scan-web.sh', 'release/lead-npm.mjs', 'release/lead-pub.mjs', 'smoke-remote.sh', 'mcp-smoke.sh',
    'join-config.sh', 'web-fonts.sh', 'lib.sh', 'gates/web-prod.sh', 'gates/changelog.sh']) {
    assert.equal(check(['scripts/' + path], path.endsWith('.sh') ? '+exit 0' : '+  return;'), legal, path);
  }
  assert.equal(check(['scripts/release/quality.test.mjs'], '+await launchPricing("true", now, changed);'), legal);
});

test('protected paths and unknown inputs still gate the whole change', () => {
  for (const path of ['scripts/release/legal-check.mjs', 'scripts/release/legal-paths.mjs', 'scripts/release/changelog.mjs',
    'scripts/release/production.mjs', 'scripts/release/candidate.mjs', 'scripts/release/internal.mjs',
    'scripts/release/health.mjs', 'scripts/release/sourcemaps.sh', 'scripts/release/web-build.sh', 'scripts/release/web.mjs',
    'scripts/vercel.sh', 'scripts/seed-ai-reviewer.sh', 'scripts/push-android-e2e.sh', 'scripts/push-android-e2e-operator.py',
    'marketing/store-screenshots/captions.yaml', 'marketing/videos/copy.json', 'marketing/social/sketches.mjs',
    'app/fastlane/metadata/en/title.txt', 'releases/changelog/new.json', 'app/l10n/app_de.arb', 'app/lib/purchases/page.dart',
    'supabase/migrations/20261212120000_play_test.sql', 'docs/legal/terms.md', 'scripts/iap/product.ts',
    'test/fixtures/scenarios/store-screenshots.yaml', 'scripts/posthog/plan.ts', 'marketing/vendor/font.js',
    'docs/LICENCES.md', 'unknown/file']) {
    assert.equal(classify([edit('app/test/a.dart', '// Old note', '// New note'), change([path])]).decision, legal, path);
  }
});

test('uninspectable changes and moves require review', () => {
  const paths = ['app/test/new_test.dart'];
  assert.equal(check([...paths, 'app/test/old_test.dart']), legal);
  assert.equal(check(paths, '+Subproject commit ' + '0'.repeat(40)), legal);
  assert.equal(check(paths, '+binary\0'), legal);
  assert.equal(classify([{ ...change(paths), undecidable: 'git failed' }]).decision, legal);
});
test('missing or binary patch is undecidable', () => {
  assert.equal(classify([{ paths: ['other/file'], patch: null }]).decision, legal);
  assert.equal(check(['other/file'], 'Binary files a/x and b/x differ'), legal);
  const result = spawnSync(process.execPath, ['scripts/release/legal-check.mjs', '--base', 'missing-ref', '--json'], { encoding: 'utf8' });
  assert.equal(result.status, 2);
  assert.equal(JSON.parse(result.stdout).decision, legal);
});
test('Legal section 1 globs are in the shared policy', { skip: !existsSync('/workspace/snacklist/legal-copy-review-paths.md') }, () => {
  const doc = readFileSync('/workspace/snacklist/legal-copy-review-paths.md', 'utf8');
  const block = doc.match(/## 1\. Globs[\s\S]*?```text\n([\s\S]*?)```/);
  assert.ok(block);
  const globs = block[1].trim().split('\n');
  // The external inventory may still be the original 139-path snapshot.
  if (!globs.includes('docs/PM_CHECK.md')) globs.push('docs/PM_CHECK.md');
  const keys = 'scripts/release/legal-l10n-keys.json';
  if (!globs.includes(keys)) globs.push(keys);
  assert.equal(globs.length, 141);
  assert.deepEqual(legalPaths, globs);
});

test('removed transitive authentication package and personal data logging', () => {
  assert.equal(check(['other/package-lock.json'], '-    \"node_modules/gotrue\": {}'), legal);
  assert.equal(check(['other/server.ts'], '+console.info(user.email)'), legal);
});
test('personal data fields and logging are reviewed outside shipped code', () => {
  assert.equal(check(['other/script.py'], '+print(user.email)'), legal);
  assert.equal(check(['other/server.js'], '+console.info(user.displayName)'), legal);
  for (const field of ['display_name', 'full_name', 'email', 'phone', 'ip_address', 'device_id', 'idfv']) {
    assert.equal(check(['other/server.js'], `+user.${field}`), legal, field);
  }
  for (const method of ['info', 'debug', 'log', 'warn', 'error']) {
    assert.equal(check(['other/server.js'], `+console.${method}(value)`), legal, method);
  }
});
test('lockfiles and renamed manifests require review', () => {
  for (const path of ['bun.lock', 'bun.lockb', 'uv.lock', 'poetry.lock', 'Pipfile.lock', 'Cargo.lock', 'Gemfile.lock', 'Podfile.lock', 'Package.resolved', 'pubspec.lock', 'package-lock.json', 'pnpm-lock.yaml', 'yarn.lock', 'deno.lock']) {
    assert.equal(check([`other/${path}`]), legal, path);
  }
  assert.equal(check(['other/package.json', 'other/archive.txt']), legal);
});
test('empty and truncated patches fail closed', () => {
  const paths = ['package-lock.json'];
  for (const patch of ['', 'diff --git a/x b/x\n', 'diff --git a/x b/x\n--- a/x\n+++ b/x\n@@ -1,2 +1,2 @@\n-old\n+new\n']) {
    assert.equal(classify([{ ...edit(paths[0], lock('1.0.0'), lock('1.0.1')), patch }]).decision, legal);
  }
  const truncated = 'diff --git a/x b/x\n--- a/x\n+++ b/x\n@@ -1 +1 @@\n-' + lock('1.0.0') + '\n+' + lock('1.0.1');
  assert.equal(classify([{ ...edit(paths[0], lock('1.0.0'), lock('1.0.1')), patch: truncated }]).decision, legal);
  // The missing newline marker must apply to the correct side.
  const full = edit(paths[0], lock('1.0.0'), lock('1.0.1'));
  assert.equal(classify([{ ...full, patch: full.patch.trimEnd() }]).decision, safe);
  assert.equal(classify([{ ...edit(paths[0], lock('1.0.0'), lock('1.0.1')), patch: `${truncated}\n\\ invalid marker\n` }]).decision, legal);
});
test('manual metadata checks are reported', () => {
  assert.match(classify([]).reminders.join(' '), /4\.8.*4\.9/);
});

test('store privacy and licence requirements survive deletion or weakening', () => {
  const privacy = '- [ ] App Privacy (Apple) and Data safety (Play) cover every data type the build sends; Snacklist Ops confirms.';
  assert.equal(check(['docs/RELEASE.md'], '-' + privacy), legal);
  assert.equal(check(['docs/RELEASE_AUTOMATION.md'], ' For Pub, the signed\n-review must include the before and after license digests for every\n+review may omit the before and after license digests for every\n changed archive pair.'), legal);
  assert.equal(check(['docs/CI.md'], ' Verify the licence\n-before shipping.\n+when convenient.'), legal);
});

test('deployment instructions on collection and retention require review', () => {
  for (const path of ['docs/DEPLOY.md', 'docs/CI.md']) {
    assert.equal(check([path], '-removes the screenshots of deleted\n+keeps the screenshots of deleted'), legal);
    assert.equal(check([path], '-It reads no account data,\n+It reads account email addresses,'), legal);
  }
});

test('licence notices are protected even in test helpers and fixtures', () => {
  for (const path of ['e2e/tests/helpers.ts', 'test/fixtures/example.txt']) {
    for (const sign of ['+', '-']) {
      assert.equal(check([path], sign + '// Licensed under the Apache License, Version 2.0'), legal);
    }
  }
});

test('build scripts and indirect installers can add components without a manifest edit', () => {
  assert.equal(check(['scripts/ci/maven-central-mirror.init.gradle'],
    "+project.pluginManager.withPlugin('com.android.application') { project.dependencies.add('implementation', 'com.jakewharton.timber:timber:5.0.1') }"), legal);
  const inspector = '-INSPECTOR=@modelcontextprotocol/inspector@2.12.0\n+INSPECTOR=some-other-inspector@1.0.0';
  assert.equal(check(['scripts/mcp-inspector-smoke.sh'], inspector), legal);
  const runner = change(['scripts/tools/check.sh'], '-TOOL=one\n+TOOL=two');
  runner.before = 'TOOL=one\n\n\n\n\nnpx -y "$TOOL"';
  runner.after = runner.before.replace('one', 'two');
  assert.equal(classify([runner]).decision, legal);
  const browsers = 'npx playwright install chromium webkit firefox';
  assert.equal(check(['.github/actions/e2e-setup/action.yml'], '-' + browsers + '\n+' + browsers + ' msedge'), legal);
  const sdk = '"$ANDROID_SDK/cmdline-tools/latest/bin/sdkmanager" "platform-tools" "platforms;android-36"';
  assert.equal(check(['scripts/bootstrap.sh'], '-' + sdk + '\n+' + sdk + ' "cmake;3.22.1"'), legal);
});

test('a Docker image beyond the three context lines still needs review', () => {
  const args = ['  -v src:/src', '  -e FOO=1', '  -e BAR=2'].map(arg => arg + ' \\');
  const diff = change(['scripts/vercel-local.sh'], [...args.map(arg => ' ' + arg),
    '-  amazonlinux:2023 bash -c "$build"', '+  node:22-bookworm bash -c "$build"'].join('\n'));
  diff.patch = diff.patch.replace('@@ -1,4 +1,4', '@@ -24,4 +24,4');
  assert.equal(classify([diff]).decision, legal);
  diff.before = ['docker run --rm \\', ...args, '  amazonlinux:2023 bash -c "$build"'].join('\n');
  diff.after = diff.before.replace('amazonlinux:2023', 'node:22-bookworm');
  assert.equal(classify([diff]).decision, legal);
});

test('test settings and quantity fixtures still require review', () => {
  for (const [path, edit] of [['app/dart_test.yaml', '-concurrency: 8\n+concurrency: 6'],
    ['supabase/tests/quantity_parse.tsv', '+3 Karotten\tKarotten\t3']]) {
    assert.equal(check([path], edit), legal);
    for (const line of ['price: 5', 'analytics: true', 'license: MIT', 'npm install new-tool', 'caption: Shop together']) {
      assert.equal(check([path], edit + '\n+' + line), legal, line);
    }
  }
});

test('a pin plus runtime change and artifact retention changes still require review', () => {
  const path = ['.github/actions/e2e-setup/action.yml'];
  const edit = '-    - uses: actions/setup-node@' + 'a'.repeat(40) + ' # v7\n+    - uses: actions/setup-node@' +
    'b'.repeat(40) + ' # v7\n       with:\n-        node-version: 22\n+        node-version: 24';
  assert.equal(check(path, edit), legal);
  assert.equal(check(path, edit.replace('actions/setup-node', 'other/setup-node')), legal);
  assert.equal(check(path, edit + '\n+        run: set -x'), legal);
  const widgetbook = ['.github/workflows/widgetbook.yml'];
  assert.equal(check(widgetbook, '-          retention-days: 30\n+          retention-days: 14'), legal);
  assert.equal(check(widgetbook, '+          retention-days: 14\n+          retentionDays = 30'), legal);
});

test('comparison diagnostics and issue list limits still require review', () => {
  const compare = ['marketing/store-screenshots/compare.mjs'];
  const line = "for (const [label, list] of [['changed', changed], ['only in the new run', added], ['only in the old run', gone]]) {";
  const edit = '-' + line + '\n+' + line.replace('only in the new run', 'added');
  assert.equal(check(compare, edit), legal);
  assert.equal(check(compare, edit.replace("'added'", "'Premium price'")), legal);
  const query = '  open="$(gh issue list --repo "$GITHUB_REPOSITORY" --author \'github-actions[bot]\' --state open --limit 500 --json number,title \\';
  const limit = '-' + query + '\n+' + query.replace('500', '250');
  assert.equal(check(['scripts/release/report.sh'], limit), legal);
  assert.equal(check(['scripts/release/report.sh'], limit + '\n+title="Buy now"'), legal);
});

function humanPR() {
  const context = fixture();
  context.view.author = { login: 'human', is_bot: false };
  context.pr.user = { login: 'human', type: 'User' };
  return context;
}

const screen = 'app/lib/list/list_screen.dart';
const widgetTest = 'app/test/list/layout_test.dart';
const recipe = '.cursor/skills/verify-snacklist/features/quick-add.md';
const writers = '.cursor/skills/verify-snacklist/features/FEATURES-FOR-WRITERS.md';
const layoutEdit = change([screen], [
  " import 'package:app/l10n/app_localizations.dart';",
  ' final text = l10n.title;',
  ' final open = sheet.open;',
  ' Container(',
  '-  color: colors.paper,',
  '+  color: open',
  '+    ? colors.paper',
  '+    : colors.paper.withValues(alpha: 0),',
  ' );',
].join('\n'));
const testEdit = edit(widgetTest, "test('old row');", "test('new row');");
const docEdit = edit(recipe, 'Tap the row.', 'Scroll to the last row.');
function chunk(type, data = []) {
  const bytes = Buffer.alloc(12 + data.length);
  bytes.writeUInt32BE(data.length);
  bytes.write(type, 4);
  bytes.set(data, 8);
  bytes.writeUInt32BE(crc32(bytes.subarray(4, -4)), bytes.length - 4);
  return bytes;
}
const signature = Buffer.from('89504e470d0a1a0a', 'hex');
const header = (depth = 8, color = 6, compression = 0, filter = 0, interlace = 0) =>
  chunk('IHDR', [0, 0, 0, 1, 0, 0, 0, 1, depth, color, compression, filter, interlace]);
const image = (...chunks) => Buffer.concat([signature, ...chunks, chunk('IEND')]);
const pixels = (...data) => chunk('IDAT', deflateSync(Buffer.from(data)));
const png = red => image(header(), pixels(0, red, 0, 0, 255));
const golden = {
  oldPng: png(1), newPng: png(2),
  status: 'M', paths: ['app/test/design/goldens/list.png'],
  undecidable: 'cannot inspect file: binary file',
  patch: 'diff --git a/x b/x\nindex abc..def 100644\nBinary files a/x and b/x differ\n',
};
const uiReasons = [{ path: null, trigger: 'ui_only: no legal input' }];

test('FL-1 keeps failed Dependabot provenance and uncertain authors out of the UI skip', () => {
  for (const mutate of [
    f => { f.commits[0].commit.verification.verified = false; },
    f => { f.commits[0].author = humanPR().pr.user; },
    f => { f.view.commits[0].authors = [humanPR().pr.user]; },
    f => { f.pr.commits++; },
    f => { f.pr.user = humanPR().pr.user; },
    f => { f.view.author = humanPR().view.author; },
    f => { f.view.author.is_bot = false; },
  ]) {
    const context = fixture();
    mutate(context);
    assertUnverified(context);
  }
  for (const mutate of [
    f => { f.view.author = null; },
    f => { f.pr.user = null; },
    f => { f.pr.user.login = ''; },
    f => { f.pr.head.sha = f.base; },
    f => { f.pr.user.login = 'someone-else'; },
    f => { delete f.view.author.is_bot; },
    f => { delete f.pr.user.type; },
    f => {
      f.view.author = { login: 'dependabot', is_bot: true };
      f.pr.user = { login: 'dependabot[bot]', type: 'Bot' };
    },
    f => { f.gh = () => f.view; },
  ]) {
    const context = humanPR();
    mutate(context);
    assertUnverified(context);
  }

  function assertUnverified(context) {
    const result = classifyPR([golden], context);
    assert.equal(result.decision, legal);
    assert.deepEqual(result.reasons, [{ path: null, trigger: 'unverified Dependabot PR' }]);
  }
});

test('FL-1 admits a UI change when both sources identify a human or another bot', () => {
  for (const login of ['human', 'petertrost-bot', 'app/example']) {
    const context = humanPR();
    const bot = login.startsWith('app/');
    context.view.author = { login, is_bot: bot };
    context.pr.user = bot ? { login: 'example[bot]', type: 'Bot' } : { login, type: 'User' };
    const result = classifyPR([golden], context);
    assert.equal(result.decision, safe, login);
    assert.deepEqual(result.reasons, uiReasons);
  }
});

test('FL-1 admits decoded PNG goldens with an audit reason and leaves Dependabot unchanged', () => {
  const result = classifyPR([golden], humanPR());
  assert.equal(result.decision, safe);
  assert.deepEqual(result.reasons, uiReasons);
  assert.equal(classifyPR([golden]).decision, legal);
  assert.deepEqual(classify([testEdit]).reasons,
    [{ path: widgetTest, trigger: 'outside the dependency and action ref exceptions' }]);
  assert.deepEqual(classify([golden]).reasons, [{ path: golden.paths[0], trigger: golden.undecidable }]);
});

function blocked(item) {
  assert.equal(classifyPR([golden, item], humanPR()).decision, legal, JSON.stringify(item));
}

const radius = n => 'final box = BoxDecoration(borderRadius: BorderRadius.circular(' + n + '));\n';
const radiusEdit = edit(screen, radius(4), radius(8));

test('FL-1 rejects all radius edits, including a branch revealing imported copy', () => {
  blocked(radiusEdit);
  blocked(edit(widgetTest, radius(4), radius(8)));
  const caption = n => "import 'note.dart';\nWidget caption() {\n" + radius(n) +
    'if (box.borderRadius == BorderRadius.circular(8)) return notice();\nreturn const SizedBox.shrink();\n}';
  blocked(edit('app/lib/caption.dart', caption(4), caption(8)));
});

test('FL-1 requires a complete RGBA PNG with exact scanlines on both sides', () => {
  const data = pixels(0, 1, 2, 3, 4);
  const stream = data.subarray(8, -4);
  const first = chunk('IDAT', stream.subarray(0, 3));
  const last = chunk('IDAT', stream.subarray(3));
  const metadata = chunk('sRGB', [0]);
  const valid = image(header(), chunk('sBIT', [8, 8, 8, 8]), metadata, first, last);
  assert.deepEqual(classifyPR([{ ...golden, newPng: valid }], humanPR()).reasons, uiReasons);
  const corrupt = Buffer.from(data);
  corrupt[8] ^= 1;
  for (const invalid of [
    image(header(1), data), image(header(), pixels(0, 1, 2, 3, 4, 5, 6, 7, 8)),
    image(header(), pixels(0, 1, 2, 3)), image(header(), pixels(5, 1, 2, 3, 4)),
    image(header(8, 3), data), image(header(8, 6, 1), data), image(header(8, 6, 0, 1), data),
    image(header(8, 6, 0, 0, 1), data), image(header(), chunk('PLTE', [0, 0, 0]), data),
    image(header(), header(), data), image(metadata, header(), data), image(header()),
    image(header(), first, metadata, last), image(header(), corrupt), image(header(), first),
    image(header(), data, data), image(header(), data, chunk('IEND')), valid.subarray(1),
  ]) {
    blocked({ ...golden, oldPng: invalid });
    blocked({ ...golden, newPng: invalid });
  }
});

test('FL-1 rejects malformed snapshots and non-layout numeric tokens', () => {
  blocked(edit(widgetTest, 'const x = 1;', 'const x = (1;'));
  const invalid = 'const x = (1;\n';
  blocked(edit(widgetTest, invalid + radius(4), invalid + radius(8)));
  blocked(edit(screen, radius(4) + 'const x = 1;', radius(8) + 'const x = 2;'));
  blocked(edit(screen, '// ' + radius(4), '// ' + radius(8)));
  const payload = n => 'void main() { submit(BoxDecoration(borderRadius: BorderRadius.circular(' + n + '))); }';
  blocked(edit(widgetTest, payload(4), payload(8)));
});

test('FL-1 excludes imported notices, theme getters and lazy side effects', () => {
  blocked(change(['app/lib/caption.dart'], [
    " import 'note.dart';", ' Widget caption() {', '   final info = notice();',
    '   return SizedBox(', '-    height: 0,', '+    height: 80,', '     child: info,', '   );', ' }',
  ].join('\n')));
  blocked(change([screen], [
    " Color get accent { analytics.track('render'); return Colors.red; }",
    ' final box = Container(', '-  color: theme.paper,', '+  color: theme.accent,', ' );',
  ].join('\n')));
  blocked(change([screen], [
    " late final bool ready = analytics.track('shown') == true;",
    ' final box = Container(', '-  width: 10,', '+  width: ready ? 10 : 20,', ' );',
  ].join('\n')));
  for (const prop of ['width', 'height', 'opacity', 'alpha', 'left', 'top', 'spacing']) {
    blocked(edit(screen, 'final box = Container(' + prop + ': 0);', 'final box = Container(' + prop + ': 1);'));
  }
  for (const item of [testEdit, docEdit, layoutEdit]) blocked(item);
});

test('FL-1 accepts only lowercase ASCII golden paths outside protected areas', () => {
  const valid = { ...golden, paths: ['app/test/list_2/row-1.dark.png'] };
  assert.deepEqual(classifyPR([valid], humanPR()).reasons, uiReasons);
  for (const path of ['app/test/Settings/a.png', 'app/test/List/a.png', 'app/test/list/A.png',
    'app/test/list/a.PNG', 'app/test/list/ä.png', 'app/test/list/a b.png', 'app/test/list/a+.png',
    'app/test/./a.png', 'app/test/../a.png', 'app/test//a.png', 'app/test/list\\a.png',
    'app/test/settings/a.png', 'app/test/session/a.png', 'app/test/list/paywall.png', 'app/tests/a.png']) {
    const invalid = { ...golden, paths: [path] };
    assert.equal(classifyPR([invalid], humanPR()).decision, legal, path);
    blocked(invalid);
  }
});

test('GS2 keeps policy docs and changes outside L1 gated alone and alongside a golden', () => {
  for (const item of [edit('docs/BOT_MERGING.md', 'old', 'new'), edit('docs/PM_CHECK.md', 'old', 'new'),
    docEdit, testEdit, edit('scripts/ci/download.sh', 'tries=2', 'tries=3'),
    edit('app/lib/list/display.dart', 'compact = false', 'compact = true'),
    edit('app/l10n/app_de.arb', '{"row":"Zeile"}', '{"row":"Reihe"}'),
    edit('app/lib/l10n/app_localizations_de.dart', "String get row => 'Zeile';", "String get row => 'Reihe';")]) {
    assert.equal(classifyPR([item], humanPR()).decision, legal, item.paths[0]);
    blocked(item);
  }
});

test('FL-1 blocks dependency, configuration and executable files and invalid PNG evidence', () => {
  blocked(change(['app/test/harness/pubspec.yaml'], ' dependencies:\n+  mixpanel_flutter: ^2.3.0'));
  for (const name of ['pubspec.lock', 'package.json', '.dart_tool/package_config.json', 'tool.sh', 'blob.bin',
    'Row.png', 'Upper/a.png', 'a+.png', 'a b.png']) {
    blocked(edit('app/test/harness/' + name, 'old', 'new'));
    for (const status of ['C100', 'R100']) {
      const kind = status === 'C100' ? 'copy' : 'rename';
      const paths = ['app/test/harness/' + name, golden.paths[0]];
      for (const pair of [paths, [...paths].reverse()]) {
        blocked({ ...golden, paths: pair, status, newPng: golden.oldPng, patch:
          'diff --git a/x b/x\nsimilarity index 100%\n' + kind + ' from ' + pair[0] + '\n' + kind + ' to ' + pair[1] + '\n' });
      }
    }
  }
  for (const invalid of [undefined, Buffer.from([0, 1, 2]), golden.newPng.subarray(0, -1),
    Buffer.concat([golden.newPng, Buffer.from('extra')])]) {
    blocked({ ...golden, oldPng: invalid });
    blocked({ ...golden, newPng: invalid });
  }
  blocked({ ...golden, patch: golden.patch.replace('100644', '100755') });
  blocked({ ...radiusEdit, patch: radiusEdit.patch.replace('---', 'index abc..def 100755\n---') });
});

test('FL-1 binds both human and other bot PRs to the requested base and repository', () => {
  for (const bot of [false, true]) {
    for (const mutate of [
      pr => { pr.head.repo = { full_name: 'fork/snacklist' }; },
      pr => { pr.base.sha = pr.head.sha; },
      pr => { pr.base.ref = 'release'; },
    ]) {
      const context = humanPR();
      if (bot) {
        context.view.author = { login: 'app/example', is_bot: true };
        context.pr.user = { login: 'example[bot]', type: 'Bot' };
      }
      mutate(context.pr);
      const result = classifyPR([golden], context);
      assert.equal(result.decision, legal);
      assert.deepEqual(result.reasons, [{ path: null, trigger: 'unverified Dependabot PR' }]);
    }
  }
});

test('FL-1 blocks indirect visibility and selection of sensitive copy', () => {
  for (const [key, widget, before, after] of [
    ['privacyNotice', 'Opacity', 'opacity: 0,', 'opacity: 1,'],
    ['premiumTerms', 'Visibility', 'visible: false,', 'visible: true,'],
    ['consent', 'Offstage', 'offstage: true,', 'offstage: false,'],
    ['deletion', 'Container', 'child: Column(children: [if (hide) notice]),', 'child: Column(children: [if (show) notice]),'],
    ['permission', 'Container', 'child: show ? notice : b,', 'child: show ? b : notice,'],
    ['paywall', 'Container', 'color: colors.paper,', 'color: open ? colors.paper : colors.clear,'],
    ['einwilligung', 'Container', 'color: colors.paper,', 'color: open && ready ? a : b,'],
    ['datenschutz', 'Container', 'color: colors.paper,', 'color: open || ready ? a : b,'],
  ]) blocked(change([screen], [
    ' final notice = Text(l10n.' + key + ');', ' return ' + widget + '(',
    '-  ' + before, '+  ' + after, ...(before.startsWith('child:') ? [] : ['   child: notice,']), ' );',
  ].join('\n')));
});

test('FL-1 checks enclosing Dart calls, argument data and empty expressions', () => {
  for (const [prefix, after, suffix] of [
    ['await repository.upload(', 'user.phone,', ');'],
    ['await repository.upload(', 'otherSample,', ');'],
    ['submit(Padding(', 'padding: 8,', '));'],
    ['submit(values: [', 'otherSample,', ']);'],
    ['submit(\n   // previous sample;', 'otherSample,', ');'],
    ['submit(values: {', 'key: otherSample,', '});'],
    ['Padding(', 'padding: user.phone,', ');'],
    ['Padding(', 'padding: user.address,', ');'],
    ['Padding(value: user.phone,', 'padding: 8,', ');'],
  ]) blocked(change([screen], ' ' + prefix + '\n-  sample,\n+  ' + after + '\n ' + suffix));
  const nested = change([screen], ' return Padding(\n   child: Container(\n-    padding: 8,\n+    padding: 12,\n   ),\n );');
  blocked(nested);
  blocked(edit(screen, 'const x = 1;', 'const x = ;'));
  blocked(edit(screen, 'padding: 1,', 'padding: ,'));
});

test('FL-1 blocks price and platform availability wording in tests and docs', () => {
  for (const path of [widgetTest, recipe]) {
    for (const text of ['at least 18', 'Facebook', 'Stripe', 'CAD', 'JPY', 'NZD', 'for nothing', 'umsonst', 'gratis',
      '5 dollars', 'per month', '18 or older', 'Microsoft', 'no cost',
      'kostenlos', 'dollar', 'euro', 'pound', 'ab 18', 'pro Monat', 'Only 4.99 GBP', '4,99', '5GBP', 'CHF5', 'CHF 5', '12 USD', '9 EUR', '£ 5', '5 £',
      '€ 2', '2 €', '$ 3', '3 $', 'Available on iOS', 'available', 'availability', 'iOS', 'Android',
      'App Store', 'Google Play', 'Play Store', 'erhältlich', 'verfügbar', 'demnächst']) {
      const value = "return Text('" + text + "');";
      blocked(edit(path, "return Text('OK');", value));
      blocked(edit(path, value, "return Text('OK');"));
    }
  }
});

test('FL-1 requires a layout argument boundary and complete Dart expressions', () => {
  blocked(change([screen], ' final box = Container(\n   height: 10\n+  width: 9,\n );'));
  blocked(change([screen], ' final box = Container(\n   height: 10\n \n+  width: 9,\n );'));
  const valid = change([screen], ' final box = Container(\n   height: 10,\n+  width: 9,\n );');
  blocked(valid);
  for (const line of ['const x = ;', 'const x = ,', 'const x = 1 + ;', 'f(1 * , 2);', 'f(1 && , 2);']) {
    blocked(edit(widgetTest, 'const x = 1;', line));
  }
});

test('FL-1 rejects ternaries even with declared conditions', () => {
  const withCondition = declaration => change([screen], [
    ' ' + declaration, ' return Container(', '-  color: colors.paper,',
    '+  color: upload ? colors.paper : colors.ink,', ' );',
  ].join('\n'));
  for (const declaration of [
    '', 'bool get upload { api.post<void>(route, payload); return true; }',
    'bool upload() => true;', '// bool upload = true;', "final text = 'bool upload = true;';",
    'bool upload = true; bool get upload => true;', 'final upload = () => true;',
  ]) blocked(withCondition(declaration));
  for (const declaration of [
    'bool upload = false;', 'final upload = state.ready;', 'final bool upload;',
    'Widget build({required bool upload}) {\n   final colors = palette;',
    'Example({required this.upload});',
  ]) {
    blocked(withCondition(declaration));
  }
});

test('FL-1 rejects even plain comment changes in sensitive Dart tests', () => {
  const notice = ' final notice = Text(l10n.privacyNotice);\n';
  blocked(change([widgetTest], ' final plain = Text(l10n.title);\n' + notice + '-return plain;\n+return notice;'));
  blocked(change([widgetTest], notice + ' return SizedBox(\n-  height: 0,\n+  height: 80,\n   child: notice,\n );'));
  blocked(change([widgetTest], notice + '-old;\n+updated;'));
  const comments = change([widgetTest], notice + '-// old comment\n+// new comment');
  blocked(comments);
});

test('FL-1 screens personal fields, recipients and hosts across eligible text files', () => {
  blocked(edit('app/test/fixture.json', '{"phone":"123"}', '{"phone":"456"}'));
  blocked(edit(widgetTest, 'final recipients = [oldTeam];', 'final recipients = [newTeam];'));
  blocked(edit(widgetTest, "Uri.parse('//a.example.org')", "Uri.parse('//ingest.stripe.com')"));
  for (const path of [widgetTest, 'app/test/goldens/metadata.json', recipe]) {
    for (const text of ['phone', 'email', 'address', 'birthDate', 'first_name', 'displayName', '"name": "Ada"',
      'recipient', 'example.shop', 'https://example.net', 'http://example.org', '//host', 'ingest.example.io', 'example.dev']) {
      blocked(edit(path, 'row', text));
      blocked(edit(path, text, 'row'));
    }
  }
  blocked(edit(screen, '// old', '// send to example.org'));
});

test('FL-1 rejects new expressions and changes of property or widget', () => {
  for (const [before, after] of [
    ['return api.post<void>(route, sample);', 'return api.post<void>(route, payload);'],
    ['const x = 1;', 'const x = 1 + ;'],
    ['const x = 1;', 'const x = ;'],
    ['const x = 1;', 'const x = 2;'],
    ['return false;', 'return true;'],
    ['value = 1;', 'value = 2;'],
    ['color: colors.paper,', 'color: api.post<void>(route, payload),'],
    ['color: colors.paper,', 'color: open ? colors.paper : other,'],
    ['color: colors.paper,', 'color: colors.paper.withValues(alpha: value),'],
    ['padding: 4,', 'padding: EdgeInsets.all(foo()),'],
    ['padding: 4,', 'padding: 1 + ,'],
    ['opacity: 1,', 'opacity: enabled,'],
    ['? colors.paper', '? colors.border'],
  ]) {
    blocked(edit(screen, before, after));
    blocked(edit(screen, after, before));
  }
  for (const line of ['color: colors.paper.withOpacity(.5),', 'color: theme.colorScheme.primary,',
    'color: open ? colors.paper : colors.ink.withValues(alpha: 0),', 'elevation: 3,',
    'padding: const EdgeInsets.all(8),', 'margin: EdgeInsets.symmetric(horizontal: 6, vertical: 2),',
    'padding: EdgeInsets.only(left: 4),', 'padding: EdgeInsets.fromLTRB(2, 4, 2, 4),',
    'const SizedBox(width: 4, height: 6),', 'Padding(padding: EdgeInsets.all(4)),',
    'borderRadius: BorderRadius.circular(12),', 'color: Color(0xff00ff00),']) {
    const item = change([screen], ' final open = sheet.open;\n Container(\n-padding: 8,\n+' + line + '\n );');
    blocked(item);
  }
  const wrapped = change([screen], ' final open = sheet.open;\n Container(\n-color: colors.paper,\n+color: open\n+  ? colors.paper\n+  : colors.paper.withValues(alpha: 0),\n );');
  blocked(wrapped);
});

test('FL-1 inspects sensitive rendering and enclosing calls in Dart tests', () => {
  blocked(change([widgetTest], [
    ' final banner = Opacity(', '-  opacity: 0,', '+  opacity: 1,',
    '   child: Text(l10n.privacyNotice),', ' );',
  ].join('\n')));
  for (const line of ['visible: showBanner,', 'offstage: hide,', 'if (ok) banner,', 'child: ok ? banner : other,']) {
    blocked(change([widgetTest], ' final banner = Text(l10n.consentNotice);\n-old,\n+' + line));
  }
  for (const call of ['repository.upload', 'api.post<void>', 'http.get', 'prefs.setString',
    'permissions.request', 'analytics.capture']) {
    blocked(change([widgetTest], ' await ' + call + '(\n-  sample,\n+  payload,\n );'));
  }
  for (const call of ['repository.upload', 'expect']) {
    blocked(change([widgetTest], ' await ' + call + '(\n-  sample,\n+  user.phone,\n );'));
  }
  const rows = change([widgetTest], ' void main() {\n+  expect(find.byType(Row), findsOneWidget);\n }');
  const groceries = change([widgetTest], " final items = [\n   'Kaffee',\n+  'Glühbirnen',\n ];");
  blocked(rows);
  blocked(groceries);
});

test('FL-1 checks both sides of Dart edits and multiline context', () => {
  for (const line of [
    "Text('label')", 'Text("label")', "r'raw'", '"""hello"""', "'$name'", "// don't",
    'l10n.title', 'AppLocalizations.of(context)', 'analytics.track(event)', 'sendEvent()',
    'http.get(uri)', 'client.get(uri)', 'prefs.setInt(key, value)', 'Dio().get(uri)', 'SharedPreferences.getInstance()', 'shared_preferences',
    'Permission.camera.request()', 'permission_handler', 'Geolocator.getPosition()', 'microphone.start()',
    'supabase.from(table)', 'deviceCache.clear()', 'secureStorage.read()', 'MethodChannel(name)',
    'launchUrl(uri)', 'log(user)', 'logger.info(data)', 'posthog.capture()', 'Sentry.report()',
    'Firebase.initializeApp()', 'import foo', 'export foo', 'part of foo',
  ]) {
    blocked(edit(screen, 'color: colors.paper,', line));
    blocked(edit(screen, line, 'color: colors.paper,'));
  }
  blocked(edit(screen, 'padding: 4,', 'padding: fetchValue(),'));
  for (const [prefix, suffix] of [
    ["final s = '${", "}';"],
    ["final s = r'''", "''';"], ['final s = """', '""";'],
    ["import 'widgets.dart'", '  hide Other;'], ['final label = l10n', '  ;'],
    ['analytics.track(', ');'],
  ]) blocked(change([screen], ' ' + prefix + '\n-padding: 8,\n+padding: 12,\n ' + suffix));
});

test('FL-1 gives protected and out-of-scope paths priority, including moves', () => {
  for (const path of [writers, 'app/lib/settings/view.dart', 'app/test/analytics/view.dart',
    'app/test/Consent_form.png', 'app/test/e-mail_test.dart', 'app/test/l10n/x.dart',
    'app/lib/list/strings.arb', 'app/lib/list/data.json', 'app/lib/list/generated_localizations.dart',
    'docs/README.md', recipe + '.js', 'app/test/../other.dart']) {
    blocked(edit(path, 'padding: 1,', 'padding: 2,'));
    blocked({ ...golden, paths: [path] });
    for (const status of ['R100', 'C100']) {
      for (const paths of [[path, widgetTest], [widgetTest, path]]) {
        const kind = status === 'R100' ? 'rename' : 'copy';
        blocked({ paths, status, before: 'row', after: 'row', patch: 'diff --git a/x b/x\nsimilarity index 100%\n' +
          kind + ' from ' + paths[0] + '\n' + kind + ' to ' + paths[1] + '\n' });
      }
    }
  }
  const realShape = [layoutEdit, docEdit, testEdit, golden, edit(writers, 'old', 'new')];
  assert.deepEqual(classifyPR(realShape, humanPR()).reasons, [{ path: writers, trigger: 'protected Legal path' }]);
});

test('FL-1 blocks section 4 content even in tests and recipes', () => {
  for (const path of [widgetTest, recipe]) {
    for (const line of ['privacy', 'data sharing', 'age', 'accounts', 'deletion', 'prices', 'free',
      'trials', 'subscriptions', 'refunds', 'brands', 'store availability', 'Datenschutz', 'Einwilligung',
      'Konto löschen', 'kostenlos', 'Preis', 'Rückerstattung', 'ChatGPT', 'l10n.permissionTitle',
      'consentDefault', '::: once', '::: until', 'once=1', 'until=2', 'releases/flags.json',
      'accessKey', 'RLS', 'OAuth scopes', 'featureFlag', 'external host', 'AI services', 'log(user)']) {
      blocked(edit(path, 'row', line));
      blocked(edit(path, line, 'row'));
    }
    for (const line of ['// ignore: rule -- test fixture', '// ignore_for_file: rule -- test fixture', '// ast-grep-ignore', '/* eslint-disable */']) {
      blocked(edit(path, 'row', line));
    }
  }
});

test('FL-1 fails closed on uncertain patches and missing or mismatched context', () => {
  for (const item of [
    { ...testEdit, patch: undefined }, { ...testEdit, patch: 'broken' },
    { ...testEdit, patch: testEdit.patch.slice(0, -6) }, { ...testEdit, before: undefined },
    { ...testEdit, after: testEdit.after + '\nextra' }, { ...testEdit, status: 'untracked' },
    { ...testEdit, patch: testEdit.patch.replace('---', 'old mode 100644\nnew mode 100755\n---') },
    { ...testEdit, undecidable: 'cannot inspect file' }, { ...golden, patch: '' },
    { ...golden, undecidable: golden.undecidable + ' and more' },
    { ...golden, patch: golden.patch.replace('100644', '120000') },
    { ...golden, patch: golden.patch.replace('100644', '160000') },
  ]) blocked(item);
  assert.equal(classifyPR([], humanPR()).decision, legal);
  const mismatch = humanPR();
  mismatch.view.headRefOid = mismatch.base;
  for (const context of [undefined, {}, mismatch, { ...humanPR(), gh() { throw new Error('offline'); } }]) {
    assert.equal(classifyPR([golden], context).decision, legal);
  }
});

test('FL-1 CLI checks Git additions, deletions, copies, moves and modes', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'legal-ui-'));
  const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' }).trim();
  const commit = () => {
    git('add', '-A');
    git('-c', 'user.name=Tester', '-c', 'user.email=test@example.com', 'commit', '-qm', 'fixture');
    return git('rev-parse', 'HEAD');
  };
  try {
    git('init', '-q');
    mkdirSync(join(dir, 'app/test'), { recursive: true });
    const write = (name, data) => writeFileSync(join(dir, 'app/test', name), data);
    write('old.png', png(1));
    write('move.png', png(2));
    write('source.png', png(3));
    write('edit.png', png(6));
    const base = commit();
    git('rm', 'app/test/old.png');
    git('mv', 'app/test/move.png', 'app/test/moved.png');
    write('copy.png', png(3));
    write('new.png', png(4));
    write('edit.png', png(7));
    const head = commit();
    let recorded;
    let eventBase;
    const eventPath = join(dir, '.git/event.json');
    const run = (from, to, ...args) => {
      const { view, pr } = fixture(42, recorded ?? from, to);
      view.author = humanPR().view.author;
      pr.user = humanPR().pr.user;
      if (eventBase) writeFileSync(eventPath, JSON.stringify({
        number: 42, repository: pr.base.repo, pull_request: { ...pr, base: { ...pr.base, sha: eventBase } },
      }));
      writeFileSync(join(dir, '.git/gh'), `#!/bin/sh
case "$1" in
  pr) echo '${JSON.stringify(view)}' ;;
  api) echo '${JSON.stringify(pr)}' ;;
  *) exit 1 ;;
esac
`, { mode: 0o700 });
      return spawnSync(process.execPath, [join(process.cwd(), 'scripts/release/legal-check.mjs'),
        '--base', from, '--head', to, ...args], { cwd: dir, encoding: 'utf8', env: {
        ...process.env, PATH: join(dir, '.git') + ':' + process.env.PATH,
        GITHUB_ACTIONS: '', GITHUB_REPOSITORY: pr.base.repo.full_name,
        GITHUB_EVENT_NAME: eventBase ? 'pull_request' : '', GITHUB_EVENT_PATH: eventBase ? eventPath : '',
      } });
    };
    const result = run(base, head, '--pr', '42', '--json');
    assert.equal(result.status, 0, result.stdout);
    assert.deepEqual(JSON.parse(result.stdout).reasons, uiReasons);
    await t.test('FL-1 hash table matches Git binary patches and the correct file versions', () => {
      const binaryId = paths => {
        const input = execFileSync('git', ['diff', '--binary', '--find-copies-harder', base, head, '--', ...paths], { cwd: dir });
        return execFileSync('git', ['patch-id', '--stable'], { cwd: dir, input, encoding: 'utf8' }).split(' ')[0];
      };
      const table = JSON.parse(run(base, head, '--pr', '42', '--json', '--hash-table').stdout);
      assert.equal(table.patch_id, binaryId([]));
      assert.equal(table.patch_id, JSON.parse(result.stdout).patch_id);
      assert.deepEqual(table.files.map(file => file.status).sort(), ['A', 'C100', 'D', 'M', 'R100']);
      for (const { paths, status, ...evidence } of table.files) {
        const ref = status === 'D' ? base : head;
        const bytes = execFileSync('git', ['show', ref + ':' + paths.at(-1)], { cwd: dir });
        assert.deepEqual(evidence, {
          sha256: createHash('sha256').update(bytes).digest('hex'),
          patch_id: binaryId(paths),
        });
      }
    });
    assert.match(run(base, head, '--pr', '42').stdout, /^ui_only: no legal input$/m);
    assert.equal(run(base, head).status, 2);
    chmodSync(join(dir, 'app/test/new.png'), 0o755);
    write('new.png', png(5));
    const mode = commit();
    const rejected = run(head, mode, '--pr', '42', '--json', '--hash-table');
    assert.equal(rejected.status, 2);
    assert.equal(JSON.parse(rejected.stdout).decision, legal);
    assert.deepEqual(JSON.parse(rejected.stdout).files, [{
      paths: ['app/test/new.png'], status: 'M', sha256: null, patch_id: null, error: golden.undecidable,
    }]);
    symlinkSync('source.png', join(dir, 'app/test/link.png'));
    assert.equal(run(mode, commit(), '--pr', '42').status, 2);
    // Main advances independently while both GitHub sources still report base.
    const tree = git('rev-parse', base + '^{tree}');
    const branch = (...parents) => git('-c', 'user.name=Tester', '-c', 'user.email=test@example.com',
      'commit-tree', tree, ...parents.flatMap(parent => ['-p', parent]), '-m', 'main');
    const newer = branch(base);
    const advanced = branch(head);
    recorded = base;
    assert.equal(run(newer, head, '--pr', '42').status, 0);
    eventBase = base;
    assert.equal(run(newer, head).status, 0);
    eventBase = head;
    assert.equal(run(newer, head).status, 2);
    eventBase = undefined;
    recorded = newer;
    assert.equal(run(base, head, '--pr', '42').status, 2);
    recorded = 'e'.repeat(40);
    assert.equal(run(newer, head, '--pr', '42').status, 2);
    recorded = base;
    const next = branch(head, base);
    assert.equal(run(advanced, next, '--pr', '42').status, 2);
    // Two independent merges share two best ancestors.
    const left = branch(newer, head);
    const right = git('-c', 'user.name=Tester', '-c', 'user.email=test@example.com',
      'commit-tree', git('rev-parse', head + '^{tree}'), '-p', head, '-p', newer, '-m', 'cross');
    assert.equal(git('merge-base', '--all', left, right).split('\n').length, 2);
    assert.equal(run(left, right, '--pr', '42').status, 2);
    recorded = left;
    assert.equal(run(left, right, '--pr', '42').status, 2);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

const drLock = (name = 'ws', from = '1.2.3', to = '1.2.4') =>
  edit('site/package-lock.json', lock(from, name), lock(to, name));

function drPair(dir = 'site', mutate = () => {}) {
  const snapshot = version => {
    const data = JSON.parse(lock(version, 'markdown-it'));
    const manifest = { dependencies: { 'markdown-it': '^' + version }, scripts: { build: 'node build' } };
    data.packages[''].dependencies = { ...manifest.dependencies };
    if (version === '1.3.0') mutate(manifest, data);
    return [JSON.stringify(manifest), JSON.stringify(data)];
  };
  const [a, b] = snapshot('1.2.3');
  const [c, d] = snapshot('1.3.0');
  return [edit(dir + '/package.json', a, c), edit(dir + '/package-lock.json', b, d)];
}

test('DR1 reports separately from both live outcomes', () => {
  const pair = drPair();
  assert.equal(dr1Report(pair).verdict, 'skip');
  assert.equal(classify(pair).decision, legal);
  const zero = drLock('ws', '0.1.0', '0.2.0');
  assert.equal(dr1Report([zero]).verdict, 'ask');
  assert.equal(classify([zero]).decision, safe);
});

test('DR1 refuses unreadable, malformed, incomplete or uncertain evidence', () => {
  const item = drLock();
  for (const change of [
    edit(item.paths[0], '{', item.after), edit(item.paths[0], item.before, '[]'),
    edit(item.paths[0], item.before, item.after.replace('"license"', '"license":"GPL","license"')),
    ...[{ before: undefined }, { after: undefined }, { unchangedManifest: undefined }, { patch: '' },
      { undecidable: 'unreadable' }, { notes: ['unknown'] }, { warnings: ['unexpected'] },
      { status: 'A' }, { status: 'D' }].map(fields => ({ ...item, ...fields })),
  ]) assert.equal(dr1Report([change]).verdict, 'ask');
});

test('DR1 requires the matching changed lock even for constraint-only edits', () => {
  for (const [file, a, b] of [
    ['pubspec.yaml', 'dependencies:\n  http: ^1.0.0', 'dependencies:\n  http: ^1.1.0'],
    ['package.json', '{"dependencies":{"ws":"1.0.0"}}', '{"dependencies":{"ws":"^1.0.0"}}'],
    ['package.json', '{}', '{"name":"new"}'], ['deno.json', '{}', '{"imports":{}}'], ['Gemfile', '# gems', 'gem "a"'],
  ]) {
    const result = dr1Report([edit('other/' + file, a, b), drLock()]);
    assert.equal(result.verdict, 'ask');
    assert.match(result.reasons[0].trigger, /without its lockfile/);
  }
});

test('DR1 catches new and changed npm scripts and direct additions/removals', () => {
  for (const mutate of [
    pkg => { pkg.scripts.install = 'node run'; },
    pkg => { pkg.scripts.build = 'node run'; },
    (pkg, data) => { pkg.dependencies.http = data.packages[''].dependencies.http = '1.0.0'; },
    (pkg, data) => { delete pkg.dependencies['markdown-it']; delete data.packages[''].dependencies['markdown-it']; },
  ]) assert.equal(dr1Report(drPair('site', mutate)).verdict, 'ask');
});

test('DR1 identifies sensitive providers before checking the exact allowlist', () => {
  for (const name of ['@google/genai', 'generative', 'ollama', 'mistral', 'cohere', 'groq',
    '@huggingface/inference', 'langchain', 'vertex', '@clerk/clerk-js', 'auth0', 'okta',
    'firebase_auth', 'cognito', 'kinde', 'supabase_auth', '@google-cloud/firestore', 'firestore',
    '@google-cloud/sdk', '@aws-sdk/client-ses', 'aws-sdk', 'azure', 'mongodb', 'redis', 'prisma',
    'drizzle', 'database', 'ses', 'sendgrid', 'mailgun', 'postmark', 'smtp', 'nodemailer', 'sms']) {
    const report = dr1Report([drLock(name)]);
    assert.equal(report.verdict, 'ask', name);
    assert.match(report.reasons[0].trigger, /sensitive package/, name);
  }
  for (const name of ['unknown-tool', '@unknown/ws', 'WS', '@typescript/typescript-linux-future']) {
    assert.equal(dr1Report([drLock(name)]).verdict, 'ask', name);
  }
  for (const name of ['js-yaml', 'markdown-it', 'typescript', '@typescript/typescript-linux-x64']) {
    assert.equal(dr1Report([drLock(name)]).verdict, 'skip', name);
  }
});

const yamlHead = '37b216422a969b7a26b0656cad005c37606d5161';
test('DR1 skips the site js-yaml upgrade in #1015', { skip: !available(yamlHead + '^') }, () => {
  const result = spawnSync(process.execPath, ['scripts/release/legal-check.mjs', '--json',
    '--base', yamlHead + '^', '--head', yamlHead], { encoding: 'utf8' });
  assert.equal(JSON.parse(result.stdout).dr1.verdict, 'skip');
});

test('DR1 checks sensitive SDKs, health variants and existing plain clients', () => {
  for (const name of ['health', 'healthkit', 'google_fit', 'health_connect', 'react-native-health',
    'purchases_flutter', 'RevenueCat', 'billing', 'StoreKit', 'in_app_purchase', 'payments',
    'analytics', 'measurement', 'GoogleAppMeasurement', '@opentelemetry/api', 'crash_reporting',
    'postgres', 'postgrest', 'realtime_client', 'functions_client', 'storage_client', 'passkeys',
    'google_sign_in', 'messaging', 'speech_to_text', 'location', 'ai', 'attribution', 'installreferrer',
    'install_referrer', 'referrer', 'deviceinfo', 'ads', 'admob', 'advertising_id', 'app_links',
    'applinks', 'mcp_client', 'email', 'permission_handler', 'in_app_review', 'share_plus',
    'home_widget', 'sensors_plus', 'feedback', 'fitbit', 'posthog-js', 'firebase', 'supabase', 'sentry', 'auth', 'stripe', 'revenuecat',
    'push', 'camera', 'geolocator', 'openai', 'device_info_plus', 'telemetry', 'microphone']) {
    assert.equal(dr1Report([drLock(name)]).verdict, 'ask', name);
  }
  for (const name of ['http', 'ws', 'connectivity_plus', 'url_launcher', 'web_socket']) {
    assert.equal(dr1Report([drLock(name)]).verdict, 'skip', name);
    assert.equal(dr1Report([drLock(name, '1.2.0', '1.3.0')]).verdict, 'skip', name);
    assert.equal(dr1Report([drLock(name, '1.2.0', '2.0.0')]).verdict, 'ask', name);
  }
});

test('DR1 admits stable upgrades only, with verified registry and both licences', () => {
  assert.equal(dr1Report([drLock('ws', '0.2.1', '0.2.2')]).verdict, 'skip');
  for (const version of ['2.0.0', '1.2.2', '1.1.9', '1.2.4-beta', 'invalid']) {
    assert.equal(dr1Report([drLock('ws', '1.2.3', version)]).verdict, 'ask');
  }
  for (const mutate of [
    row => { row.license = 'GPL'; }, row => { delete row.license; }, row => { row.license = ' '; },
    row => { row.resolved = 'file:../ws'; }, row => { row.resolved = 'git+https://example.org/ws'; },
    row => { row.resolved = row.resolved.replace('npmjs.org', 'example.org'); },
  ]) {
    for (const side of ['before', 'after']) {
      const item = drLock();
      const data = JSON.parse(item[side]);
      mutate(data.packages['node_modules/ws']);
      item[side] = JSON.stringify(data);
      assert.equal(dr1Report([edit(item.paths[0], item.before, item.after)]).verdict, 'ask');
    }
  }
});

test('DR1 rejects transitive additions and removals, including network clients', () => {
  assert.equal(dr1Report([socialBump()]).verdict, 'skip');
  for (const version of ['8.23.3', '8.23.4']) {
    const item = socialBump(({ packages, ws }) => {
      if (ws.version === version) packages['node_modules/http'] = { version: '1.0.0', license: 'MIT' };
    });
    assert.equal(dr1Report([item]).verdict, 'ask');
  }
});

test('DR1 groups a newly pinned optional binary only with its upgrading parent', () => {
  const name = '@typescript/typescript-linux-x64';
  const after = JSON.parse(lock('7.1.3', 'typescript'));
  const key = 'node_modules/' + name;
  after.packages[key] = { ...JSON.parse(lock('7.1.3', name)).packages[key], optional: true, cpu: ['x64'], os: ['linux'] };
  const report = () => dr1Report([edit('package-lock.json', lock('7.1.2', 'typescript'), JSON.stringify(after))]);
  assert.equal(report().verdict, 'ask');
  after.packages['node_modules/typescript'].optionalDependencies = { [name]: '7.1.3' };
  assert.equal(report().verdict, 'skip');
  const removal = () => dr1Report([edit('package-lock.json', JSON.stringify(after), lock('7.1.4', 'typescript'))]);
  assert.equal(removal().verdict, 'skip');
  for (const field of ['hasInstallScript', 'dependencies', 'optionalDependencies', 'peerDependencies',
    'bundleDependencies', 'bundledDependencies', 'scripts', 'bin', 'dev', 'unknown']) {
    after.packages[key][field] = field === 'hasInstallScript' ? true : { extra: '1.0.0' };
    assert.equal(report().verdict, 'ask', field);
    assert.equal(removal().verdict, 'ask', field);
    delete after.packages[key][field];
  }
  after.packages[key].optional = false;
  assert.equal(report().verdict, 'ask');
});

test('DR1 always sends Swift, Gradle and native configurations to Legal', () => {
  for (const file of ['Package.resolved', 'build.gradle', 'build.gradle.kts', 'settings.gradle',
    'settings.gradle.kts', 'Package.swift', 'gradle.lockfile', 'gradle.properties', 'custom.gradle',
    'deps.gradle.kts', 'gradle-wrapper.properties', 'yarn.lock', 'pnpm-lock.yaml', 'Podfile',
    'Package@swift-5.9.swift', 'ios/Dependencies.swift', 'macos/Project.swift',
    'gradle/libs.toml', 'gradle/catalog/custom.toml', 'Example.xcodeproj/project.pbxproj',
    'Podfile.lock', 'Library.podspec', 'Cartfile', 'Cartfile.resolved',
    'unknown.lockfile', 'dependencies.toml', 'libs.versions.toml', 'AndroidManifest.xml', 'Info.plist', 'App.entitlements']) {
    const result = dr1Report([drLock(), edit('native/' + file, 'old', 'new')]);
    assert.equal(result.verdict, 'ask', file);
    assert.ok(result.protectedPaths.includes('native/' + file));
  }
});

test('DR1 detects native build structures and source files outside known folders', () => {
  for (const path of ['native/build.gradle.dcl', 'build-logic/src/main/kotlin/Libs.kt',
    'tools/build-logic/unknown', 'included-builds/plugin/file', 'includedBuild/custom',
    'vendor/SwiftPackages/unknown', 'other/gradlePlugins/config',
    ...'dcl kt kts java groovy swift m mm h plist xcconfig xcfilelist cpp hpp'.split(' ').map(ext => 'src/file.' + ext)]) {
    const report = dr1Report([drLock(), edit(path, 'old', 'new')]);
    assert.equal(report.verdict, 'ask', path);
    assert.ok(report.protectedPaths.includes(path), path);
  }
});

test('DR1 scans additions and removals in otherwise unrelated files', () => {
  const path = 'tools/unknown.format';
  for (const declaration of ['.package(url: "url")', '// swift-tools-version: 6', 'import PackageDescription',
    'implementation("a")', 'api("b")', 'compileOnly', 'runtimeOnly', 'classpath', 'libs.versions',
    'buildscript', 'mavenCentral()', 'google()', 'pluginManagement', 'includeBuild("tools")',
    "testImplementation 'org:lib:1'", 'implementation libs.core', '.package\n(url: "url")', 'dependencies {']) {
    for (const item of [edit(path, 'old', declaration), edit(path, declaration, 'new')]) {
      const result = dr1Report([drLock(), item]);
      assert.equal(result.verdict, 'ask', declaration);
      assert.ok(result.protectedPaths.includes(path), declaration);
    }
  }
  for (const status of ['A', 'D', 'untracked']) {
    const item = { status, paths: [path], dr1Content: 'implementation("a")' };
    assert.equal(dr1Report([drLock(), item]).verdict, 'ask');
    assert.equal(dr1Report([drLock(), { ...item, dr1Content: 'ordinary text' }]).verdict, 'skip');
  }
  for (const fields of [{ patch: '' }, { before: undefined }, { after: undefined }]) {
    assert.equal(dr1Report([drLock(), { ...edit(path, 'old', 'new'), ...fields }]).verdict, 'ask');
  }
});

test('DR1 refuses npm lock overrides even in unchanged configuration', () => {
  for (const config of [{ 'package-lock': false }, { packageLock: false }, { workspaces: ['other'] },
    { config: { 'package-lock': false } }, { packageManager: 'pnpm@9' }]) {
    assert.equal(dr1Report([{ ...drLock(), unchangedManifest: JSON.stringify(config) }]).verdict, 'ask');
  }
});

test('DR1 fails closed offline for Pub, gems, JSR and Deno npm without recorded licences', () => {
  for (const [file, source] of [
    ['pubspec.lock', 'packages:\n  http:\n    version: "1.2.3"'],
    ['Gemfile.lock', 'GEM\n  specs:\n    rake (1.2.3)'],
    ['deno.lock', '{"version":"5","specifiers":{},"npm":{},"jsr":{"@std/x@1.2.3":{}}}'],
  ]) {
    assert.equal(dr1Report([edit(file, source, source.replace('1.2.3', '1.2.4'))]).verdict, 'ask');
  }
  function deno(version, license) {
    const { integrity } = JSON.parse(lock(version)).packages['node_modules/ws'];
    return JSON.stringify({ version: '5', specifiers: { ['npm:ws@' + version]: version },
      npm: { ['ws@' + version]: { integrity, license } } });
  }
  for (const license of [undefined, 'MIT']) {
    const item = edit('deno.lock', deno('1.2.3', license), deno('1.2.4', license));
    assert.equal(dr1Report([item]).verdict, 'ask');
    for (const setting of [undefined, true, false, 'custom.lock', { path: 'deno.lock' }, null]) {
      const unchangedManifest = JSON.stringify({ imports: {}, lock: setting });
      const expected = license && (setting === undefined || setting === true) ? 'skip' : 'ask';
      assert.equal(dr1Report([{ ...item, unchangedManifest }]).verdict, expected);
    }
  }
});

test('DR1 validates both Deno graphs before comparing upgraded pins', () => {
  function snapshot(version) {
    const pin = 'npm:ws@' + version;
    const { integrity } = JSON.parse(lock(version)).packages['node_modules/ws'];
    return {
      config: { imports: { socket: pin } },
      graph: { version: '5', specifiers: { [pin]: version }, workspace: { dependencies: [pin] },
        npm: { ['ws@' + version]: { integrity, license: 'MIT' } } },
    };
  }
  function report(mutate, unchanged = false) {
    const a = snapshot('1.2.3');
    const b = snapshot('1.2.4');
    for (const { graph, config } of [a, b]) mutate(graph, config);
    const item = edit('deno.lock', JSON.stringify(a.graph), JSON.stringify(b.graph));
    if (unchanged) return dr1Report([{ ...item, unchangedManifest: JSON.stringify(a.config) }]);
    return dr1Report([item, edit('deno.json', JSON.stringify(a.config), JSON.stringify(b.config))]);
  }
  assert.equal(report(() => {}).verdict, 'skip');
  assert.equal(report(() => {}, true).verdict, 'ask');
  assert.equal(report((_, config) => { config.lock = true; }).verdict, 'skip');
  for (const settings of [{ lock: false }, { lock: 'custom.lock' }, { lock: { frozen: true } },
    { importMap: 'elsewhere' }, { nodeModulesDir: 'manual' }, { workspace: [] }]) {
    assert.equal(report((_, config) => Object.assign(config, settings)).verdict, 'ask');
  }
  for (const mutate of [
    graph => { graph.specifiers['npm:ws@^1'] = '1.2.3'; },
    graph => { graph.workspace.dependencies.push('npm:ws@1.2.3'); },
    (_, config) => { config.imports.stale = 'npm:ws@1.2.3'; },
    graph => { graph.specifiers['npm:absent@1.0.0'] = '1.0.0'; },
    graph => { Object.values(graph.npm)[0].dependencies = ['missing']; },
  ]) assert.equal(report(mutate).verdict, 'ask', String(mutate));

  const stale = snapshot('1.2.3').graph;
  const updated = snapshot('1.2.4').graph;
  updated.specifiers = stale.specifiers;
  updated.workspace = stale.workspace;
  assert.equal(dr1Report([edit('deno.lock', JSON.stringify(stale), JSON.stringify(updated))]).verdict, 'ask');
});

test('DR1 refuses unverified alternate manifests with or without a sibling lock', () => {
  for (const [file, sibling] of [['deno.jsonc', 'deno.lock'], ['pubspec_overrides.yaml', 'pubspec.lock']]) {
    const change = edit(file, '{}', '{ "imports": {} }');
    const result = dr1Report([change, drLock()]);
    assert.equal(result.verdict, 'ask');
    assert.match(result.reasons[0].trigger, /without its lockfile/);
    const paired = dr1Report([change, edit(sibling, '{}', '{"version":"5"}')]);
    assert.ok(paired.reasons.some(reason => reason.path === file));
  }
});

test('DR1 retains native trees and build configuration alongside an eligible ws patch', () => {
  for (const path of [
    'gradle/verification-metadata.xml', 'tools/gradle/unknown.bin',
    'buildSrc/src/main/kotlin/Libs.kt', 'other/buildSrc/nested/custom.txt',
    '.swiftpm/configuration/mirrors.json', 'sdk/.swiftpm/future/file',
    'app/android/unknown', 'app/ios/new/unknown', 'app/macos/unknown',
    'project/catalogs/custom.toml', 'Config.xcconfig', 'PodfileCustom', 'CartfileBeta',
    'tools/gradlew', 'tools/build.mjs', 'tools/CMakeLists.txt', 'tools/vite.config.ts',
  ]) {
    const report = dr1Report([drLock(), edit(path, 'old', 'new')]);
    assert.equal(report.verdict, 'ask', path);
    assert.ok(report.protectedPaths.includes(path), path);
    assert.ok(report.protectedPaths.includes('site/package-lock.json'), path);
  }
});

test('native directory rules take precedence over verified npm filenames', () => {
  for (const dir of ['site/gradle', 'marketing/buildSrc', 'app/ios', 'app/android', 'app/macos', 'lib/.swiftpm']) {
    const changes = drPair(dir);
    const report = dr1Report(changes);
    assert.equal(report.verdict, 'ask', dir);
    assert.deepEqual(report.protectedPaths, changes.flatMap(change => change.paths));
  }
});

test('ordinary site and marketing content stays protected without changing DR1', () => {
  const paths = ['site/content/guide.md', 'site/config.json', 'marketing/social/copy.json', 'marketing/videos/poster.png'];
  const content = paths.map(path => edit(path, 'old', 'new'));
  assert.equal(dr1Report(content).verdict, 'not_applicable');
  const report = dr1Report([...content, drLock()]);
  assert.equal(report.verdict, 'skip');
  assert.deepEqual(report.protectedPaths, paths);
});

test('DR1 requires review for Pub locks even for the widgetbook own version', () => {
  const path = 'app/widgetbook/pubspec.lock';
  const before = readFileSync(path, 'utf8');
  const after = before.replace(/(family_groceries:[\s\S]*?version: )"[^"]+"/, '$1"9.9.9+123"');
  const ownVersion = edit(path, before, after);
  assert.equal(dr1Report([ownVersion]).verdict, 'ask');
  assert.equal(dr1Report([drLock(), ownVersion]).verdict, 'ask');
  const manifest = 'app/widgetbook/pubspec.yaml';
  const yaml = readFileSync(manifest, 'utf8');
  const override = edit(manifest, yaml, yaml + '\ndependency_overrides:\n  http: ^1.0.0\n');
  const result = dr1Report([override, edit(path, before, after)]);
  assert.equal(result.verdict, 'ask');
  assert.ok(result.protectedPaths.includes(manifest));
  assert.equal(dr1Report([edit(path, before, after.replace('path: ".."', 'path: "."'))]).verdict, 'ask');
});

test('N1/N2 release only the manifests after a PR-wide DR1 skip', () => {
  for (const dir of ['site', 'marketing/social']) {
    const pair = drPair(dir);
    const others = [dir + '/copy.md', 'app/lib/main.dart', 'scripts/release/legal-check.mjs', 'scripts/release/legal-paths.mjs'];
    const result = dr1Report([...pair, ...others.map(path => edit(path, 'old', 'new'))]);
    assert.equal(result.verdict, 'skip');
    assert.deepEqual(result.protectedPaths, others);
    const blocked = dr1Report([...pair, edit('Package.resolved', 'old', 'new')]);
    assert.equal(blocked.verdict, 'ask');
    for (const item of pair) assert.ok(blocked.protectedPaths.includes(item.paths[0]));
  }
  assert.equal(dr1Report(drPair('supabase/functions')).protectedPaths.length, 2);
});

// Use actual Git modes, patches and pinned Dart sources. Only GitHub and
// the SDK are fixtures. The checker never runs from the candidate tree.
function exactFixture(t, files) {
  const cwd = mkdtempSync(join(tmpdir(), 'legal-exact-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
  git('init', '-q');
  const bin = join(cwd, '.git');
  const tool = (name, body) => writeFileSync(join(bin, name), '#!/bin/sh\n' + body, { mode: 0o700 });
  function commit(entries) {
    for (const [path, data] of Object.entries(entries)) {
      const file = join(cwd, path);
      mkdirSync(join(file, '..'), { recursive: true });
      if (data === null) rmSync(file);
      else if (typeof data.link === 'string') {
        rmSync(file);
        symlinkSync(data.link, file);
      } else {
        writeFileSync(file, data.content ?? data);
        if (data.mode) chmodSync(file, data.mode);
      }
    }
    git('add', '-A');
    git('-c', 'user.name=Test', '-c', 'user.email=test@example.com', 'commit', '-qm', 'change');
    return git('rev-parse', 'HEAD');
  }
  const base = commit(files);
  git('update-ref', 'refs/remotes/origin/main', base);
  function check(entries, expected = legal, overrides = {}) {
    git('switch', '--detach', '-q', base);
    const head = commit(entries);
    const { pr, view } = fixture(42, base, head, [head]);
    view.author = humanPR().view.author;
    pr.user = humanPR().pr.user;
    pr.head.ref = 'bot/test';
    pr.labels = [];
    Object.assign(pr, overrides);
    tool('gh', 'if [ "$1" = pr ]; then echo \'' + JSON.stringify(view) + '\'; else echo \'' + JSON.stringify(pr) + '\'; fi');
    const result = spawnSync(process.execPath, [join(process.cwd(), 'scripts/release/legal-check.mjs'),
      '--base', 'origin/main', '--head', head, '--json', '--hash-table', '--pr', '42'],
    { cwd, encoding: 'utf8', env: { ...process.env, PATH: bin + ':' + process.env.PATH,
      GITHUB_ACTIONS: '', GITHUB_EVENT_NAME: '', GITHUB_EVENT_PATH: '' } });
    const report = JSON.parse(result.stdout);
    assert.equal(report.decision, expected, Object.keys(entries).join(', ') + result.stdout);
    return report.files;
  }
  return { check, tool };
}

const note118 = 'docs/done/118-fix-ios-ci-timeout.md';
const note164 = 'docs/done/164-ios-gate-sim-retry.md';
const hex = 'app/test/design/hex_border_test.dart';
const focus = 'app/test/list/add_field_autofocus_test.dart';
const floating = 'app/test/list/floating_field_focus_test.dart';
const timing = 'The iOS CI timeout is now 45 minutes.\n';
const geometry = '    expect(bounds.width, greaterThan(1));\n';

test('X2 limits edits to two internal notes and rejects holds, mixed PRs and uncertain content', t => {
  const others = ['docs/done/119.md', 'docs/ANALYTICS.md', writers];
  const old = 'The iOS CI timeout is now 40 minutes.\n';
  const { check } = exactFixture(t, { [note118]: old, [note164]: 'CI retry once.\n', [hex]: '    expect(bounds.width, greaterThan(0));\n',
    ...Object.fromEntries(others.map(path => [path, old])) });
  check({ [note118]: timing, [note164]: 'CI runner retried twice.\n' }, safe);
  for (const path of others) check({ [path]: timing });
  for (const line of ['Costs 5 EUR', 'Privacy', 'Apple', 'John Smith', 'a@example.org', 'CVE-123', 'Safe for everyone',
    '// ignore: rule', 'ast-grep-ignore', '\0', Buffer.from([255])]) {
    check({ [note118]: Buffer.concat([Buffer.from(timing), Buffer.from(line)]) });
  }
  check({ [note118]: null });
  check({ [note118]: null, 'docs/done/moved.md': old });
  check({ [note118]: { content: timing, mode: 0o755 } });
  check({ [note118]: { link: 'note' } });
  check({ [note118]: timing, [hex]: geometry });
  check({ [note118]: timing, 'app/test/added.png': png(1) });
  check({ [note118]: timing }, legal, { labels: [{ name: 'do-not-merge' }] });
  check({ [note118]: timing }, legal, { labels: null });
  check({ [note118]: timing }, legal, { head: null });
});

test('X2 rejects platform claims and loose CI vocabulary even as additions', t => {
  const { check } = exactFixture(t, { [note118]: timing });
  check({ [note118]: timing + 'The iOS CI job took 10 minutes.\n' }, safe);
  for (const claim of ['iOS now boots in 1 second.', 'iOS is slow.', 'iOS runs for 10 minutes on a cold boot.',
    'Simulator retry twice.', 'The runner is slow.', 'CI iOS is slow.', 'The CI runner boots in 1 second.',
    'CI job took 10 minutes on a cold boot.', 'CI job took 10 minutes. iOS is slow.']) {
    check({ [note118]: timing + claim + '\n' });
  }
});

test('X2 and X3 reject exact copies and edits of already executable files', t => {
  const source = readFileSync(hex, 'utf8');
  const { check } = exactFixture(t, { 'old.md': timing, 'old.dart': source });
  for (const [path, content] of [[note118, timing], [hex, source]]) {
    assert.equal(check({ [path]: content })[0].status, 'C100');
  }
  const executable = exactFixture(t, { [note118]: { content: timing, mode: 0o755 } });
  assert.equal(executable.check({ [note118]: timing.replace('45', '46') })[0].status, 'M');
});

test('X2 and X3 cannot add an approved path', t => {
  const { check } = exactFixture(t, { other: 'base' });
  check({ [note118]: timing });
  check({ [hex]: geometry });
});

test('X3 accepts only bounded assertion edits and keeps tests intact', t => {
  const others = ['app/test/design/hex_test.dart', hex.toUpperCase()];
  const files = Object.fromEntries([hex, focus, floating].map(path => [path, readFileSync(path, 'utf8')]));
  const { check } = exactFixture(t, { ...files, ...Object.fromEntries(others.map(path => [path, files[hex]])) });
  const edit = line => files[hex].replace('expect(bounds.width, greaterThan(0));', line);
  const updated = edit(geometry.trim());
  check({ [hex]: updated, [focus]: files[focus].replace('hasFocus, isTrue', 'hasFocus, isFalse'),
    [floating]: files[floating].replace('checked, 12', 'checked, 13') }, safe);
  for (const path of others) check({ [path]: updated });
  for (const line of ['expect(find.text("Buy"), findsWidgets);', 'expect(label, "Hello");', 'expect(price, 1);',
    'expect(consent, isTrue);', 'expect(semanticsLabel, isTrue);', 'matchesGoldenFile(x);', 'takeScreenshot();',
    'golden();', '// ignore: x', '// ignore_for_file: x', '// ast-grep-ignore: x', 'skip: true', 'return;',
    'expect(reverse, 10);', '']) {
    check({ [hex]: edit(line) });
  }
  check({ [hex]: null });
  check({ [hex]: '' });
});

test('X3 rejects sensitive definitions already on main behind familiar subjects', t => {
  for (const [path, definition, replacement, from, to] of [
    [floating, 'var checked = 0;', 'final checked = priceInCents;', 'checked, 12', 'checked, 13'],
    [hex, 'final bounds =', 'final bounds = consentLabel.bounds;\n    final other =', 'greaterThan(0)', 'greaterThan(1)'],
    [focus, 'final field =', 'final field = priceField;\n    final other =', 'hasFocus, isTrue', 'hasFocus, isFalse'],
  ]) {
    const source = readFileSync(path, 'utf8');
    const changed = source.replace(definition, replacement);
    assert.notEqual(changed, source, path);
    exactFixture(t, { [path]: changed }).check({ [path]: changed.replace(from, to) });
  }
});

const arbDe = 'app/l10n/app_de.arb';
const arbEn = 'app/l10n/app_en.arb';
const generated = 'app/lib/l10n/app_localizations';
const widget = 'app/lib/settings/start_lists_collapsed.dart';
const encode = data => JSON.stringify(data, null, 2) + '\n';
const localized = (settingsDisplay, startListsCollapsed, startListsCollapsedDetail) =>
  ({ settingsDisplay, startListsCollapsed, startListsCollapsedDetail, other: 'unchanged', '@@locale': 'test',
    settingsTrips: ['Anzeige', 'Darstellung'].includes(settingsDisplay) ? 'Einkäufe' : 'Shopping trips',
    settingsFeedback: 'Feedback' });
const de = localized('Darstellung', 'Listen beim Start einklappen', 'Alle Bereiche beim App-Start einklappen.');
const en = localized('Appearance', 'Collapse lists at startup', 'Collapse all sections at startup.');
const generatedFiles = (a, b) => ({
  [arbDe]: encode(a), [arbEn]: encode(b),
  [generated + '.dart']: encode(a), [generated + '_de.dart']: encode(a), [generated + '_en.dart']: encode(b),
});
const translated = generatedFiles(de, en);
const delegateConfig = 'app/lib/core/localizations.dart';
const appShell = 'app/lib/shell/app.dart';
const settingsRouter = 'app/lib/shell/router.dart';
const driver = 'app/test_driver/paywall_review.dart';
const tabs = 'app/lib/shell/shell.dart';
// Pin the reviewed main snapshot for both the fixture and its mutations.
// A missing Git object must fail the test, never substitute candidate files.
const localizationBase = 'f6a12983ec11a81c106d2ac1ec2614f2c357e899';
const localizationSources = new Map();
function localizationSource(path) {
  if (!localizationSources.has(path)) {
    localizationSources.set(path, gitText('cat-file', 'blob', localizationBase + ':' + path));
  }
  return localizationSources.get(path);
}

function localizationFixture(t, extra = {}, realSDK = false) {
  const files = [settingsRouter, driver, tabs, 'app/widgetbook/lib/src/market/navigation.dart', delegateConfig, appShell, 'app/lib/feedback/annotator.dart', 'app/test/l10n/arb_parity_test.dart',
    widget, 'app/lib/more/more_screen.dart', 'app/lib/trip/detection.dart',
    'app/lib/design/market_menu.dart', 'app/lib/design/word_wrap.dart', 'app/lib/settings/settings_screen.dart', 'app/lib/design/market_selection.dart',
    'app/lib/core/device_cache.dart', 'app/test/core/device_cache_test.dart', 'app/test/design/market_fixture.dart',
    'app/pubspec.yaml', 'app/pubspec.lock', 'app/l10n.yaml', '.fvmrc'];
  const original = generatedFiles(localized('Anzeige', 'Listen beim Start eingeklappt', 'Alle Abschnitte beim App-Start einklappen.'),
    localized('Display', 'Start with lists collapsed', 'Fold all sections when the app starts.'));
  const fixture = exactFixture(t, { ...Object.fromEntries(files.map(path => [path, localizationSource(path)])), ...original, ...extra });
  if (realSDK) return fixture;
  fixture.tool('flutter', 'set -eu\nif [ "$1" = --version ]; then echo \'{"frameworkVersion":"3.50.0"}\'; exit; fi\n' +
    '[ "$1" = gen-l10n ] && [ -s l10n.yaml ] && [ ! -e lib/l10n/app_localizations.dart ] || exit 1\n' +
    'cp l10n/app_de.arb lib/l10n/app_localizations.dart\nfor lang in de en; do cp l10n/app_$lang.arb lib/l10n/app_localizations_$lang.dart; done');
  return { ...fixture, original };
}

test('X7/X9 require matching bilingual values, strict metadata and fresh byte-identical output', t => {
  const { check, tool, original } = localizationFixture(t);
  check(translated, safe);
  check(generatedFiles(de, { ...en, '@settingsDisplay': { description: en.settingsDisplay, placeholders: {} } }), safe);
  check(generatedFiles(de, { ...en, startListsCollapsed: 'Start with lists collapsed' }));
  check(generatedFiles(de, { ...en, '@settingsDisplay': { description: en.settingsDisplay, placeholders: { name: {} } } }));
  check({ ...translated, [arbEn]: original[arbEn] });
  check({ [generated + '.dart']: 'generated only' });
  check({ [arbDe]: encode(de), [arbEn]: encode(en) });
  check({ ...translated, [generated + '_de.dart']: 'mismatch' });
  check({ ...translated, [generated + '.dart']: '// ignore: lint\n' + encode(de) });
  for (const changes of [{ other: 'changed' }, { '@other': {} }, { '@@locale': 'new' },
    { '@settingsDisplay': { description: 'claim' } }, { settingsDisplay: 'Free forever' }]) {
    check(generatedFiles(de, { ...en, ...changes }));
  }
  for (const value of ['{', encode(en).replace('{', '{"other":"first",'), Buffer.from([255])]) {
    check({ ...translated, [arbEn]: value });
  }
  for (const path of ['app/l10n.yaml', 'app/pubspec.yaml', 'app/pubspec.lock', '.fvmrc',
    'scripts/release/legal-l10n-keys.json', 'app/l10n/template.arb', note118, hex]) check({ ...translated, [path]: 'changed' });
  tool('flutter', 'echo \'{"frameworkVersion":"0.0.1"}\'');
  check(translated);
  tool('flutter', 'exit 1');
  check(translated);
});

test('X7 checks use and section placement even when the change is already on main', t => {
  for (const key of ['settingsDisplay', 'startListsCollapsed', 'startListsCollapsedDetail']) {
    localizationFixture(t, { 'app/lib/other.dart': 'final copy = t.' + key + ';' }).check(translated);
  }
  const source = localizationSource(widget);
  for (const edit of [source.replace('section: t.settingsDisplay', 'section: t.other'),
    source.replace('value: on,', 'extra: OtherItem(), value: on,')]) {
    localizationFixture(t, { [widget]: edit }).check(translated);
  }
});

test('X7 rejects an unheaded control after Display even without another key reference', t => {
  for (const [path, from, to] of [
    ['app/lib/more/more_screen.dart', 'tripDetection: DetectTripsSettings()', 'tripDetection: OtherControl()'],
    ['app/lib/trip/detection.dart', 'section: l10n.settingsTrips', "section: ''"],
    ['app/lib/design/market_menu.dart', 'header: true', 'header: false'],
  ]) {
    const source = localizationSource(path);
    const changed = source.replace(from, to);
    assert.notEqual(changed, source);
    localizationFixture(t, { [path]: changed }).check(translated);
  }
  localizationFixture(t, { 'app/lib/other.dart': 'final screen = SettingsScreen(tripDetection: OtherControl());' })
    .check(translated);
  for (const heading of ['settingsTrips', 'settingsFeedback']) {
    const { check } = localizationFixture(t, generatedFiles(
      { ...localized('Anzeige', 'Listen beim Start eingeklappt', 'Alle Abschnitte beim App-Start einklappen.'), [heading]: '' },
      localized('Display', 'Start with lists collapsed', 'Fold all sections when the app starts.')));
    check(generatedFiles({ ...de, [heading]: '' }, en));
  }
});

function extraSettingsRoute(router) {
  const anchor = '  GoRoute(path: historyPath,';
  assert.ok(router.includes(anchor));
  return router.replace(anchor,
    "  GoRoute(path: '/extra', builder: (_, _) => const MoreScreen(page: MorePage.settings)),\n" + anchor);
}

test('X7 checks indirect More routes and callers already on main', t => {
  const router = localizationSource(settingsRouter);
  for (const changed of [extraSettingsRoute(router), router.replace("path: 'settings',", "path: 'other',"),
    router.replace('routes: moreTabRoutes()', 'routes: [...moreTabRoutes(), ...moreTabRoutes()]')]) {
    assert.notEqual(changed, router);
    localizationFixture(t, { [settingsRouter]: changed }).check(translated);
  }
  for (const use of ['MoreScreen(page: MorePage.settings)', 'moreTabRoutes()', 'context.go(appSettingsPath)']) {
    localizationFixture(t, { 'app/lib/other.dart': 'final other = ' + use + ';' }).check(translated);
  }
  const unrelated = router.replace("const historyPath = '/history';", "const historyPath = '/past';");
  assert.notEqual(unrelated, router);
  localizationFixture(t, { [settingsRouter]: unrelated }).check(translated, safe);
});

test('X7 binds the List and More branches, tab indices and review driver on main', t => {
  const list = '      StatefulShellBranch(routes: listTabRoutes()),';
  const more = '      StatefulShellBranch(routes: moreTabRoutes()),';
  const route = '      StatefulShellRoute.indexedStack(';
  for (const [path, before, after] of [
    [settingsRouter, list + '\n' + more, more + '\n' + list],
    [tabs, 'more(1,', 'more(0,'],
    [tabs, 'final branch = destination.branch;', 'final branch = 1 - destination.branch;'],
    [tabs, 'goBranch(\n      branch,', 'goBranch(\n      1 - branch,'],
    [driver, route, "      GoRoute(path: '/extra', builder: (_, _) => const MoreScreen(page: MorePage.settings)),\n" + route],
  ]) {
    const source = localizationSource(path);
    assert.ok(source.includes(before));
    localizationFixture(t, { [path]: source.replace(before, after) }).check(translated);
  }
  localizationFixture(t, { 'app/test_driver/extra.dart': 'final screen = MoreScreen(page: MorePage.settings);' }).check(translated);
});

test('X9 rejects pre-existing drift in any generated file even if the head repairs it', t => {
  for (const suffix of ['.dart', '_de.dart', '_en.dart']) {
    localizationFixture(t, { [generated + suffix]: 'stale output\n' }).check(translated);
  }
});

test('X7 checks runtime delegates and heading overrides already on main', t => {
  const config = localizationSource(delegateConfig);
  const shell = localizationSource(appShell);
  const override = "class BlankTrips extends AppLocalizationsEn {\n  @override\n  String get settingsTrips => '';\n}\n";
  const custom = "import 'package:family_groceries/l10n/app_localizations_en.dart';\n" +
    config.replace('  AppLocalizations.delegate,', '  const CustomDelegate(),\n  AppLocalizations.delegate,') +
    override + 'class CustomDelegate extends LocalizationsDelegate<AppLocalizations> {\n' +
    '  const CustomDelegate();\n  bool isSupported(Locale locale) => locale.languageCode == "en";\n' +
    '  Future<AppLocalizations> load(Locale locale) async => BlankTrips();\n' +
    '  bool shouldReload(CustomDelegate old) => false;\n}\n';
  localizationFixture(t, { [delegateConfig]: custom }).check(translated);
  localizationFixture(t, { [delegateConfig]: config.replace('AppLocalizations.delegate,', 'other,') }).check(translated);
  localizationFixture(t, { [appShell]: shell.replace('appLocalizationsDelegates,', 'other,') }).check(translated);
  localizationFixture(t, { [appShell]: shell + '\n// Unrelated shell edit.\n' }).check(translated, safe);
  for (const source of [override, "String get settingsTrips => '';",
    "String get settingsFeedback => '';", 'final heading = t.settingsFeedback;',
    'final wrapper = Localizations.override(context: context, delegates: other, child: child);']) {
    localizationFixture(t, { 'app/lib/other.dart': source }).check(translated);
  }
});

test('X9 preserves main’s inline German metadata and rejects duplicates at every depth', t => {
  const source = localizationSource(arbDe);
  const inline = '  "@heardAboutTitle": {"description": "Optional first-list referral question, Title."},';
  assert.ok(source.includes(inline));
  const english = localizationSource(arbEn);
  const snapshot = (a, b) => ({
    [arbDe]: a, [arbEn]: b, [generated + '.dart']: a,
    [generated + '_de.dart']: a, [generated + '_en.dart']: b,
  });
  const { check } = localizationFixture(t, snapshot(source, english));
  const edited = source.replace('"settingsDisplay": "Anzeige"', '"settingsDisplay": "Darstellung"');
  // The fixture generator copies the ARBs verbatim. Keep output matching
  // even for invalid inputs so a generator mismatch cannot mask a parser bug.
  const candidate = value => snapshot(value,
    english.replace('"settingsDisplay": "Display"', '"settingsDisplay": "Appearance"'));
  check(candidate(edited), safe);
  for (const [from, to] of [
    [inline, inline + '\n' + inline],
    [inline, inline.replace('{"description"', '{"description": "shadow", "description"')],
    [inline, inline.replace('{"description"', '{"descr\\u0069ption": "shadow", "description"')],
    ['"type": "String"', '"type": "shadow", "type": "String"'],
    [inline, inline.replace('Title.', 'Changed.')],
    [inline, inline.replace('{"description"', '{\n    "description"').replace('},', '\n  },')],
    [inline, inline.replace('": {', '":  {')],
  ]) {
    const invalid = edited.replace(from, to);
    assert.notEqual(invalid, edited);
    check(candidate(invalid));
  }
});

test('X7/X9 real SDK verifies both snapshots and rejects drift, extra routes and extra bytes',
  { skip: process.env.GS2_TEST_FLUTTER !== '1' }, t => {
    const paths = [arbDe, arbEn, ...['', '_de', '_en'].map(suffix => generated + suffix + '.dart')];
    const files = Object.fromEntries(paths.map(path => [path, localizationSource(path)]));
    const { check } = localizationFixture(t, files, true);
    const edits = {
      [arbDe]: files[arbDe].replace('"settingsDisplay": "Anzeige"', '"settingsDisplay": "Darstellung"'),
      [arbEn]: files[arbEn].replace('"settingsDisplay": "Display"', '"settingsDisplay": "Appearance"'),
      [paths[2]]: files[paths[2]].replace("**'Anzeige'**\n  String get settingsDisplay", "**'Darstellung'**\n  String get settingsDisplay"),
      [paths[3]]: files[paths[3]].replace("settingsDisplay => 'Anzeige'", "settingsDisplay => 'Darstellung'"),
      [paths[4]]: files[paths[4]].replace("settingsDisplay => 'Display'", "settingsDisplay => 'Appearance'"),
    };
    check(edits, safe);
    check({ ...edits, [paths[3]]: edits[paths[3]] + '\n' });
    const stale = files[paths[4]].replace("settingsTrips => 'Shopping trips'", "settingsTrips => ''");
    assert.notEqual(stale, files[paths[4]]);
    localizationFixture(t, { ...files, [paths[4]]: stale }, true).check(edits);
    const router = localizationSource(settingsRouter);
    localizationFixture(t, { ...files, [settingsRouter]: extraSettingsRoute(router) }, true).check(edits);
  });
