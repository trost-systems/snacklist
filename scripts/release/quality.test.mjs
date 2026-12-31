import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { advisorGate, advisors, awaitCodeQL, denoGate, dependabotAlerts, dependencyGate, evidenceChanges, launchPricing, priceInputs, securityGate } from './quality.mjs';
import { edgeDigest, liveInventory, requireReceipt } from './edge-inventory.mjs';
import { healthRows } from './health.mjs';
import { budgets, checkTransfer } from './performance.mjs';
import { checkedSubmission, publicCheck } from './production.mjs';
import { productionJoinConfig, validDescriptor, publicDigest, smoke, startupDigest } from './web.mjs';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('a follow-up needs two new exact public builds and the same approval and notes', () => {
  const c = { identity: '1'.repeat(64), notes: '2'.repeat(64), build: 1717, version: '1.0.6' };
  const apple = { state: 'live', live: c.version, 'live_build': c.build };
  const play = { state: 'live', 'live_build': c.build };
  publicCheck(c, apple, play);
  for (const patch of [{ identity: null }, { notes: [c.notes] }, { build: 1718 }, { version: '1.0.7' }]) {
    assert.throws(() => publicCheck({ ...c, ...patch }, apple, play));
  }
  for (const patch of [{ state: 'reported' }, { state: 'processing' }, { 'live_build': 1716 }]) {
    assert.throws(() => publicCheck(c, { ...apple, ...patch }, play));
    assert.throws(() => publicCheck(c, apple, { ...play, ...patch }));
  }
});

test('a submission job refuses publication, changed identities and missing notes', () => {
  const c = { identity: '1'.repeat(64), build: 1717 };
  const notes = { de: 'Schneller', en: 'Faster' };
  const response = { step: 'submit-apple', identity: c.identity, store: { app_store: notes, play: notes } };
  assert.equal(checkedSubmission(c, { step: 'wait' }), null);
  assert.deepEqual(checkedSubmission(c, response), { ...c, store: response.store });
  assert.deepEqual(checkedSubmission({ build: 1717 }, { ...response, step: 'submit-play' }), { ...c, store: response.store });
  for (const change of [{ step: 'release-apple' }, { step: 'web' }, { step: 'record' }, { step: 'blocked' },
    { identity: '2'.repeat(64) }, { identity: '' }, { store: null },
    { store: { app_store: notes, play: { de: '', en: 'New' } } },
    { store: { app_store: notes, play: { de: 'x'.repeat(501), en: 'New' } } }]) {
    assert.throws(() => checkedSubmission(c, { ...response, ...change }));
  }
  assert.throws(() => checkedSubmission({}, { ...response, identity: [c.identity] }));
  assert.throws(() => checkedSubmission({ ...c, store: { app_store: notes, play: { ...notes, en: 'Other' } } }, response));
});

test('release health uses only the dedicated query key for the EU project', async () => {
  const flags = { POSTHOG_PERSONAL_API_KEY: 'flag-writer' };
  for (const key of [undefined, '', ' ']) {
    await assert.rejects(healthRows({ ...flags, POSTHOG_QUERY_API_KEY: key }, () => assert.fail('unexpected request')),
      /POSTHOG_QUERY_API_KEY/);
  }
  const rows = await healthRows({ ...flags, POSTHOG_QUERY_API_KEY: 'reader' }, (url, options) => {
    assert.equal(url, 'https://eu.posthog.com/api/projects/319492/query/');
    assert.equal(options.headers.Authorization, 'Bearer reader');
    assert.equal(options.redirect, 'error');
    assert.equal(options.method, 'POST');
    assert.equal(JSON.parse(options.body).query.kind, 'HogQLQuery');
    return Response.json({ results: [] });
  });
  assert.deepEqual(rows, []);
});
test('a denied, incomplete or truncated query cannot report a crash-free day', async () => {
  const env = { POSTHOG_QUERY_API_KEY: 'reader' };
  await assert.rejects(healthRows(env, () => new Response('private details', { status: 403 })),
    { message: 'Release health query unavailable (403)' });
  for (const body of [{}, { error: 'failed', results: [] }, { results: Array(51).fill([]) }]) {
    await assert.rejects(healthRows(env, () => Response.json(body)), /needs investigation/);
  }
});

const now = Date.parse('2026-12-19T13:00:00Z');
const sha = 'a'.repeat(40);
const time = new Date(now - 3600000).toISOString();
const evidence = {
  analyses: ['actions', 'javascript-typescript', 'python', 'ruby'].map(language => ({
    tool: { name: 'CodeQL' }, category: '/language:' + language, 'created_at': time, 'commit_sha': sha,
  })),
  issues: [], alerts: [], dependabot: [], backend: sha,
  nightly: { 'workflow_id': 393139098, conclusion: 'success', 'created_at': time },
  deploy: { 'workflow_id': 393205042, event: 'push', 'head_branch': 'main',
    status: 'completed', conclusion: 'success', 'head_sha': sha },
};
test('missing, old or unrelated analyses, backend and nightly results block release', () => {
  securityGate(evidence, now);
  for (const change of [{ analyses: evidence.analyses.slice(1) }, { backend: 'other' },
    { deploy: { ...evidence.deploy, conclusion: 'failure' } },
    { nightly: { ...evidence.nightly, 'workflow_id': 55 } },
    { nightly: { ...evidence.nightly, conclusion: 'skipped' } }]) {
    assert.throws(() => securityGate({ ...evidence, ...change }, now));
  }
  assert.throws(() => securityGate(evidence, now + 37 * 3600000));
  for (const path of ['scripts/guard.py', 'app/fastlane/Fastfile', 'app/fastlane/a.rb',
    'scripts/ci/b.mjs', 'site/logic.ts', '.github/workflows/release.yml']) {
    assert.throws(() => securityGate(evidence, now, () => [path]));
  }
  securityGate(evidence, now, () => ['app/lib/hello.dart']);
});
test('a superseding main push can cover the backend commit only with identical deployment inputs', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'deploy-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
  git('init', '-q', '-b', 'main');
  mkdirSync(join(cwd, 'supabase/functions'), { recursive: true });
  const commit = (path, content = path) => {
    writeFileSync(join(cwd, path), content);
    git('add', path);
    git('-c', 'user.name=Test', '-c', 'user.email=test@example.org', 'commit', '-qm', path);
    return git('rev-parse', 'HEAD');
  };
  const fn = 'supabase/functions/index.ts';
  const older = commit(fn);
  commit(fn, 'temporary change');
  const backend = commit(fn); // Even identical inputs before this revert are too old.
  git('switch', '-qc', 'side');
  const unrelated = commit('README.md');
  git('switch', '-q', 'main');
  const later = commit('supabase/functions/index_test.ts');
  const changed = commit('supabase/config.toml');
  const check = patch => securityGate({ ...evidence, backend,
    deploy: { ...evidence.deploy, 'head_sha': later, ...patch } }, now, undefined, (_, args) => git(...args));
  check({});
  for (const patch of [{ 'head_sha': older }, { 'head_sha': changed }, { 'head_sha': unrelated }, { 'head_sha': '--help' },
    { event: 'workflow_dispatch' }, { 'head_branch': 'other' }, { 'workflow_id': 1 }, { status: 'queued' }]) {
    assert.throws(() => check(patch));
  }
});
test('a late CodeQL category can catch up in the same check, with fresh findings still enforced', async () => {
  const prior = 'b'.repeat(40);
  const lagging = evidence.analyses.map(a => a.category === '/language:javascript-typescript' ?
    { ...a, 'commit_sha': prior } : a);
  const changes = commit => commit === prior ? ['scripts/release/quality.mjs'] : [];
  const waits = [];
  const response = [lagging, lagging, evidence.analyses];
  const analyses = await awaitCodeQL(changes, path => {
    assert.equal(path, 'code-scanning/analyses?ref=refs/heads/main&per_page=100');
    return response.shift();
  }, ms => waits.push(ms), () => now);
  assert.deepEqual(waits, [10000, 20000]);
  assert.equal(analyses, evidence.analyses);
  assert.throws(() => securityGate({ ...evidence, analyses: lagging }, now, changes), /javascript-typescript/);
  securityGate({ ...evidence, analyses }, now, changes);
  const alerts = [{ rule: { 'security_severity_level': 'high' } }];
  assert.throws(() => securityGate({ ...evidence, analyses, alerts }, now, changes), /CodeQL findings/);
  await awaitCodeQL(() => ['app/lib/hello.dart'], () => lagging, () => assert.fail('unrelated change'), () => now);
});
test('CodeQL lag is bounded and a broken scan or different checkout never gets retried', async () => {
  const changes = () => ['.github/workflows/release.yml'];
  const waits = [];
  await assert.rejects(awaitCodeQL(changes, () => evidence.analyses, ms => waits.push(ms), () => now),
    /Timed out.*actions/);
  assert.deepEqual(waits, [10000, 20000, 30000, 30000]);
  const noWait = () => assert.fail('must stop immediately');
  // The pending Actions result cannot hide a later missing or failed category.
  for (const patch of [{ error: 'failed' }, { 'commit_sha': 'incorrect' }, { 'created_at': 'invalid' },
    { 'created_at': new Date(now - 9 * 86400000).toISOString() }, { category: 'unrelated' }]) {
    const invalid = evidence.analyses.map(a => a.category === '/language:ruby' ? { ...a, ...patch } : a);
    await assert.rejects(awaitCodeQL(changes, () => invalid, noWait, () => now), /failed CodeQL analysis for ruby/);
  }
  await assert.rejects(awaitCodeQL(changes, () => { throw new Error('unavailable'); }, noWait, () => now), /unavailable/);
  await assert.rejects(awaitCodeQL(() => { throw new Error('outside this checkout'); },
    () => evidence.analyses, noWait, () => now), /outside this checkout/);
});
test('Dependabot uses cursor pages and never follows a link with the workflow credential', async () => {
  const pages = [];
  const first = () => Response.json([{ number: 7 }], {
    headers: { link: '<https://other.invalid/example?after=abc%2F123%3D&state=closed>; rel="next"' },
  });
  const result = await dependabotAlerts(path => {
    pages.push(path);
    return pages.length === 1 ? first() : Response.json([{ number: 8 }]);
  });
  assert.deepEqual(result, [{ number: 7 }, { number: 8 }]);
  assert.deepEqual(pages, ['dependabot/alerts?state=open&per_page=100',
    'dependabot/alerts?state=open&per_page=100&after=abc%2F123%3D']);
  await assert.rejects(dependabotAlerts(first), /cursor/);
  await assert.rejects(dependabotAlerts(() => { throw new Error('unavailable'); }), /unavailable/);
  await assert.rejects(dependabotAlerts(() => Response.json({})), /unavailable/);
  await assert.rejects(dependabotAlerts(() => Response.json([], {
    headers: { link: '<https://api.github.com/alerts?page=2>; rel="next"' },
  })), /cursor/);
});

test('the hosted dependency inventory also gates publication, independently of OSV', () => {
  const advisory = severity => ({ 'security_advisory': { severity } });
  securityGate({ ...evidence, dependabot: [advisory('low'), advisory('medium')] }, now);
  for (const dependabot of [undefined, {}, [advisory('high')], [advisory('critical')], [{}], [advisory('unknown')]]) {
    assert.throws(() => securityGate({ ...evidence, dependabot }, now), /Dependabot/);
  }
});
test('only known tooling alerts warn, including when a shipped alert also blocks', t => {
  const warnings = [];
  t.mock.method(console, 'warn', message => warnings.push(message));
  const alert = (path, severity) => ({ dependency: { 'manifest_path': path }, 'security_advisory': { severity } });
  const check = dependabot => securityGate({ ...evidence, dependabot }, now);
  const tools = ['marketing/social/package-lock.json', 'marketing/videos/package-lock.json',
    'site/checks/package-lock.json', 'app/Gemfile.lock', 'scripts/deno.lock', 'e2e/package-lock.json'];
  check(tools.map((path, i) => alert(path, ['high', 'critical', undefined][i % 3])));
  for (const path of tools) assert(warnings.some(message => message.includes(path)));
  for (const path of ['app/pubspec.lock', 'app/ios/Runner.xcworkspace/xcshareddata/swiftpm/Package.resolved',
    'app/android/app/build.gradle.kts', 'supabase/functions/deno.lock', 'site/package-lock.json',
    'mcp-proxy/vercel.json', 'ops/release-guard/package-lock.json', 'new/package-lock.json',
    'site/checks-other/package-lock.json', 'marketing/../app/pubspec.lock', null]) {
    for (const severity of ['high', 'critical', undefined]) {
      assert.throws(() => check([alert(path, severity)]), /Dependabot/);
    }
  }
  assert.throws(() => check([alert('app/pubspec.lock', 'high'), alert(tools[0], 'critical')]), /Dependabot/);
  assert.equal(warnings.length, tools.length + 1);
});
test('Deno audit warns only for confirmed tooling findings and fails closed on scanner errors', t => {
  const warnings = [];
  t.mock.method(console, 'warn', message => warnings.push(message));
  const tool = 'scripts/iap/deno.lock';
  const finding = (high, critical) => ({ status: 1, stderr: '',
    stdout: `Found \x1b[31m1\x1b[0m vulnerabilities\nSeverity: 0 low, 0 moderate, ${high} high, ${critical} critical\n` });
  denoGate(tool, { status: 0, stdout: 'No known vulnerabilities found\n', stderr: '' });
  for (const report of [finding(1, 0), finding(0, 1)]) {
    denoGate(tool, report);
    for (const path of ['supabase/functions/deno.lock', 'new/deno.lock']) {
      assert.throws(() => denoGate(path, report), /vulnerability/);
    }
  }
  for (const patch of [{ stdout: '', stderr: 'error: registry unavailable' }, { stdout: 'Found 1 vulnerabilities\n' },
    finding(0, 0), { stderr: 'error: incomplete scan' }, { status: 2 }, { status: null }]) {
    assert.throws(() => denoGate(tool, { ...finding(1, 0), ...patch }), /audit failed/);
  }
  assert.deepEqual(warnings, Array(2).fill('::warning::Deno audit alert in non-shipping manifest ' + tool));
});
test('OSV checks the same manifests and still requires complete scan coverage', t => {
  const warn = t.mock.method(console, 'warn', () => {});
  const results = ['app/Gemfile.lock', 'site/checks/package-lock.json', 'app/pubspec.lock'].map(path => ({
    source: { path }, packages: [{ groups: [{ 'max_severity': path === 'app/pubspec.lock' ? '5' : '9' }] }],
  }));
  assert.equal(dependencyGate({ results }), 3);
  assert.equal(warn.mock.callCount(), 2);
  assert.throws(() => dependencyGate({ results }, ['marketing/videos/package-lock.json']), /not scanned/);
  results[1].source.path = 'site/package-lock.json';
  assert.throws(() => dependencyGate({ results }), /dependency alerts/);
});
test('release blockers, high or critical findings stop publication, including unscored dependency groups', () => {
  for (const name of ['severity:high', 'severity:critical', 'P0', 'P1', 'release:blocker']) {
    assert.throws(() => securityGate({ ...evidence, issues: [{ labels: [{ name }] }] }, now));
  }
  for (const severity of ['high', 'critical']) {
    const alerts = [{ rule: { 'security_severity_level': severity } }];
    assert.throws(() => securityGate({ ...evidence, alerts }, now));
  }
  const packages = severity => ({ results: ['Gemfile.lock', 'package-lock.json', 'pubspec.lock'].map(path => ({
    source: { path }, packages: [{ groups: [{ 'max_severity': severity }] }],
  })) });
  assert.equal(dependencyGate(packages('6.9')), 3);
  assert.throws(() => dependencyGate(packages('5.9'), ['other/package-lock.json']));
  for (const severity of ['7.0', '9.9', '', null, 'unknown']) assert.throws(() => dependencyGate(packages(severity)));
  assert.throws(() => dependencyGate({ results: [] }));
});

test('both browser paths have hard limits and a missing measurement fails', () => {
  checkTransfer(budgets);
  for (const asset of Object.keys(budgets)) {
    assert.throws(() => checkTransfer({ ...budgets, [asset]: budgets[asset] + 1 }));
    assert.throws(() => checkTransfer({ ...budgets, [asset]: undefined }));
  }
});
test('the public web descriptor requires a matching SHA, build and both digests', () => {
  const d = { version: '1.2.3', sha, build: 1723, web: 'b'.repeat(64), startup: 'd'.repeat(64) };
  assert(validDescriptor(d, sha));
  for (const patch of [{ sha: 'b'.repeat(40) }, { build: 0 }, { build: '1723' }, { version: ['1.2.3'] },
    { web: 'bad' }, { startup: undefined }, { web: [d.web] }, { download: 'https://example.com' }]) {
    assert(!validDescriptor({ ...d, ...patch }, sha));
  }
});

test('every served byte and path is bound before testing and survives map deletion', () => {
  const out = mkdtempSync(join(tmpdir(), 'public-assets-'));
  const asset = name => join(out, name);
  try {
    assert.throws(() => publicDigest(out));
    mkdirSync(asset('join'));
    writeFileSync(asset('join/config.js'), 'startup');
    const before = publicDigest(out);
    writeFileSync(asset('join/config.js.map'), 'debug only');
    writeFileSync(asset('release.json'), '{}');
    assert.equal(publicDigest(out), before);
    rmSync(asset('join/config.js.map'));
    assert.equal(publicDigest(out), before);
    writeFileSync(asset('join/config.js'), 'different');
    assert.notEqual(publicDigest(out), before);
    rmSync(asset('join/config.js'));
    writeFileSync(asset('config.js'), 'startup');
    assert.notEqual(publicDigest(out), before);
    symlinkSync(asset('config.js'), asset('join/config.js'));
    assert.throws(() => publicDigest(out));
  } finally { rmSync(out, { recursive: true, force: true }); }
});

test('the release checker and JavaScript agree about where a join config comment ends', () => {
  const config = readFileSync(new URL('../../app/web/join/config.js', import.meta.url), 'utf8');
  assert(productionJoinConfig(config.replaceAll('\n', '\r\n')));
  for (const end of ['\r', '\u2028', '\u2029']) {
    assert(!productionJoinConfig(config + '\n// comment' + end + 'extra()'));
  }
});

test('the public join page names only the exact production project and a publishable key', () => {
  const origin = 'https://jdwqrallbpdbshrdhenk.supabase.co';
  const lines = "export const supabaseUrl = '" + origin + "';\nexport const publishableKey = 'sb_publishable_fixture';";
  const off = '\nexport const marketPreview = false;';
  for (const config of [lines, lines + off]) {
    assert(productionJoinConfig('// public config\n' + config));
    assert(!productionJoinConfig(config.replace(origin, origin + '.example.org')));
    assert(!productionJoinConfig(config.replace('publishable', 'secret')));
    assert(!productionJoinConfig(config + '\nextra()'));
  }
  assert(!productionJoinConfig(lines + off + off));
  assert(!productionJoinConfig(lines + '\nexport const marketPreview = true;'));
  assert(!productionJoinConfig(lines + '\nexport const marketPreview = getPreview();'));
});

test('the checked-in join page requires no design switch', () => {
  const config = readFileSync(new URL('../../app/web/join/config.js', import.meta.url), 'utf8');
  assert(!config.includes('marketPreview'));
  assert(productionJoinConfig(config));
});

test('Supabase error-level or incomplete production assessments stop release without logging details', async () => {
  const warning = { level: 'WARN', name: 'auth_rls_initplan' };
  const clean = { lints: [] };
  assert.equal(advisorGate(clean, 'performance'), 0);
  assert.equal(advisorGate({ lints: [warning, { ...warning, level: 'INFO' }] }, 'performance'), 1);
  for (const entry of [null, {}, { ...warning, level: 'CRITICAL' }, { ...warning, level: 'ERROR' },
    { ...warning, name: 'advisor_check_unavailable' }]) {
    assert.throws(() => advisorGate({ lints: [entry] }, 'security'), /Supabase security/);
  }
  const env = { SUPABASE_PROJECT_REF: 'jdwqrallbpdbshrdhenk', SUPABASE_ACCESS_TOKEN: 'fixture' };
  const calls = [];
  const query = (url, opts) => {
    assert.equal(opts.redirect, 'error');
    assert.equal(opts.method, 'GET');
    assert.equal(opts.headers.Authorization, 'Bearer fixture');
    assert(url.startsWith('https://api.supabase.com/v1/projects/jdwqrallbpdbshrdhenk/advisors/'));
    calls.push(url.split('/').at(-1));
    return Response.json(clean);
  };
  await assert.rejects(advisors({ ...env, SUPABASE_PROJECT_REF: 'other' }, query), /protected/);
  assert.deepEqual(await advisors(env, query), [0, 0]);
  assert.deepEqual(calls, ['security', 'performance']);
  for (const status of [200, 403, 429]) {
    await assert.rejects(advisors(env, () => new Response('private text', { status })),
      e => e.message.includes('Supabase') && !e.message.includes('private text'));
  }
});

test('the origin must serve the approved JS, Wasm, link files and configuration even when its version is correct', async () => {
  const version = '1.2.3';
  const build = 1723;
  const bytes = name => new TextEncoder().encode(name === 'index.html' ? '<script src="flutter_bootstrap.js"></script>' :
    name === 'version.json' ? JSON.stringify({ version, 'build_number': String(build) }) : name);
  const startup = startupDigest(bytes);
  const origin = (stale, manifest = startup, mistyped = null) => url => {
    assert.equal(new URL(url).origin, 'https://app.snacklist.app');
    const name = new URL(url).pathname.slice(1) || 'index.html';
    if (name === 'release.json') return Response.json({ sha, version, build, startup: manifest });
    const type = name.endsWith('.html') ? 'text/html; charset=utf-8' :
      name.endsWith('.wasm') ? 'application/wasm' :
      name.endsWith('.js') ? 'application/javascript' : name.endsWith('.mjs') ? 'text/javascript' : 'application/json';
    return new Response(name === stale ? bytes('old') : bytes(name), {
      headers: { 'Content-Type': mistyped === name ? 'text/plain' : type },
    });
  };
  await smoke(sha, version, build, startup, origin());
  await assert.rejects(smoke(sha, version, build, startup, origin(null, 'f'.repeat(64))), /pending/);
  for (const stale of ['index.html', 'flutter_bootstrap.js', 'main.dart.js', 'main.dart.mjs', 'main.dart.wasm',
    'join/config.js', '.well-known/assetlinks.json']) {
    await assert.rejects(smoke(sha, version, build, startup, origin(stale)), /stale or mixed/);
    await assert.rejects(smoke(sha, version, build, startup, origin(null, startup, stale)), /response type/);
  }
});

const active = {
  slug: 'health', id: 'one', version: 3, status: 'ACTIVE',
  'ezbr_sha256': 'd'.repeat(64), 'verify_jwt': false,
};

test('a rollback or out-of-band edit invalidates even a successful deployment receipt', () => {
  const second = { ...active, slug: 'api', id: 'two' };
  const names = ['api', 'health'];
  const live = edgeDigest([active, second], names);
  assert.equal(edgeDigest([second, active], names), live);
  const proof = { name: 'Verified functions ' + live, 'head_sha': sha, conclusion: 'success' };
  requireReceipt(sha, live, [proof]);
  for (const jobs of [[], [{ ...proof, 'head_sha': 'b'.repeat(40) }], [{ ...proof, conclusion: 'skipped' }]]) {
    assert.throws(() => requireReceipt(sha, live, jobs), /smoke-tested/);
  }
  assert.throws(() => requireReceipt(sha, undefined, [proof]), /smoke-tested/);
  for (const fields of [{ version: 2 }, { 'verify_jwt': true }, { id: 'three' }, { 'ezbr_sha256': 'e'.repeat(64) }]) {
    const changed = edgeDigest([{ ...active, ...fields }, second], names);
    assert.throws(() => requireReceipt(sha, changed, [proof]), /smoke-tested/);
  }
  for (const invalid of [[], [second], [second, second], [null, second], [active, second, active],
    [{ ...active, status: 'REMOVED' }, second], [{ ...active, 'ezbr_sha256': null }, second]]) {
    assert.throws(() => edgeDigest(invalid, names), /Production function/);
  }
});

test('both sides of the smoke test require the fixed project and the same complete inventory', async () => {
  const env = { SUPABASE_PROJECT_REF: 'jdwqrallbpdbshrdhenk', SUPABASE_ACCESS_TOKEN: 'test' };
  const names = ['health'];
  const read = (url, options) => {
    assert.equal(url, 'https://api.supabase.com/v1/projects/jdwqrallbpdbshrdhenk/functions');
    assert.equal(options.redirect, 'error');
    return Response.json([active]);
  };
  const digest = await liveInventory(env, read, names);
  assert.equal(await liveInventory({ ...env, EXPECTED_EDGE: digest }, read, names), digest);
  for (const expected of ['', 'a'.repeat(64)]) {
    await assert.rejects(liveInventory({ ...env, EXPECTED_EDGE: expected }, read, names), /changed/);
  }
  await assert.rejects(liveInventory({ ...env, SUPABASE_PROJECT_REF: 'different' }, read, names), /protected/);
  await assert.rejects(liveInventory(env, () => new Response('private', { status: 401 }), names), /unavailable \(401\)$/);
  await assert.rejects(liveInventory(env, () => new Response('private'), names), /Invalid production inventory$/);
});

test('only protected main refreshes store evidence when a comparison input changes', () => {
  const workflow = readFileSync(new URL('../../.github/workflows/price-drift.yml', import.meta.url), 'utf8');
  const paths = /^ {2}push:\n {4}branches: \[main\]\n {4}paths:\n((?: {6}- .+\n)+)/m.exec(workflow);
  assert(paths);
  assert.deepEqual(paths[1].trimEnd().split('\n').map(line => line.slice(8)).sort(), [...priceInputs].sort());
  assert.match(workflow, /github\.ref == 'refs\/heads\/main' && github\.ref_protected && github\.repository_id == '1429864759'/);
  assert.match(workflow, /github\.event_name == 'push'/);
  assert.doesNotMatch(workflow, /^ {2}pull_request(?:_target)?:/m);
});

test('only enabling purchases needs fresh evidence from the current protected price policy', async () => {
  const never = () => { throw new Error('No price API dependency on ordinary builds'); };
  await launchPricing('false', now, never, never);
  await assert.rejects(launchPricing(undefined, now, never, never), /Missing purchase/);
  const run = { 'workflow_id': 403382823, path: '.github/workflows/price-drift.yml',
    repository: { id: 1429864759 }, 'head_repository': { id: 1429864759 }, 'head_branch': 'main',
    event: 'schedule', status: 'completed', conclusion: 'success', 'created_at': time,
    'head_sha': sha, id: 700, 'run_attempt': 2 };
  const job = { name: 'drift', 'head_sha': sha, conclusion: 'success',
    steps: [{ name: "Compare the stores' prices with product.ts", conclusion: 'success' }] };
  const check = (diff = {}, change = {}, paths = []) => launchPricing('true', now, head => {
    assert.equal(head, sha);
    return paths;
  }, path => {
    if (path === 'actions/workflows/403382823/runs?branch=main&per_page=1') return { 'workflow_runs': [{ ...run, ...diff }] };
    assert.equal(path, 'actions/runs/700/attempts/2/jobs?per_page=100');
    return { jobs: [{ ...job, ...change }] };
  });
  await check();
  await check({ event: 'push' }, {}, ['scripts/iap/price_drift_test.ts']);
  await check({ event: 'workflow_dispatch', actor: { id: 17020705 } }, {}, ['app/lib/hello.dart']);
  await check({ event: 'workflow_dispatch', actor: { id: 341616691 } });
  for (const diff of [{ conclusion: 'failure' }, { status: 'in_progress' }, { 'head_branch': 'test' },
    { 'workflow_id': 800 }, { 'head_repository': { id: 2 } }, { event: 'pull_request' },
    { event: 'push', 'head_branch': 'other' }, { event: 'push', 'head_repository': { id: 2 } },
    { event: 'push', repository: { id: 2 } }, { event: 'push', path: '.github/workflows/ci.yml' },
    { event: 'workflow_dispatch', actor: { id: 123456789 } }, { 'created_at': 'invalid' },
    { 'created_at': new Date(now - 37 * 3600000).toISOString() }]) {
    await assert.rejects(check(diff), /recent green/);
  }
  for (const path of priceInputs) {
    await assert.rejects(check({ event: 'push' }, {}, [path]), /policy changed/);
  }
  for (const change of [{ conclusion: 'skipped' }, { 'head_sha': 'f'.repeat(40) }, { steps: [] },
    { steps: [{ ...job.steps[0], conclusion: 'skipped' }] }]) {
    await assert.rejects(check({}, change), /comparison did not pass/);
  }
});

test('an unrelated scan fails closed and only ancestor changes count', () => {
  const unknown = () => { throw new Error('untrusted provider error'); };
  assert.throws(() => evidenceChanges(sha, unknown), /outside this checkout/);
  assert.deepEqual(evidenceChanges(sha, (_, args) => args[0] === 'diff' ? 'first\0second\0' : ''), ['first', 'second']);
});
