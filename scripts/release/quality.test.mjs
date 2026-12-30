import { test } from 'node:test';
import process from 'node:process';
import { strict as assert } from 'node:assert';
import { advisorGate, advisors, awaitCodeQL, dependabotAlerts, dependencyGate, evidenceChanges, launchPricing, priceInputs, reportWait, securityGate } from './quality.mjs';
import { edgeDigest, liveInventory, requireReceipt } from './edge-inventory.mjs';
import { healthRows, watchMessage, watchPlan, watchResult } from './health.mjs';
import { budgets, checkTransfer } from './performance.mjs';
import { checkedSubmission, legacyEvidence, ownerRollout, plan, publicCheck, qualify } from './production.mjs';
import { productionJoinConfig, validDescriptor, publicDigest, smoke, startupDigest } from './web.mjs';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('automated rollout selection cannot overlap owner approval, monitoring or a different job', t => {
  const dir = mkdtempSync(join(tmpdir(), 'automatic-release-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const env = { RUNNER_TEMP: dir, GITHUB_OUTPUT: join(dir, 'output') };
  const offer = { received: true, requestReview: false, submission: true, delivery: true };
  for (const patch of [{ received: 1 }, { requestReview: true }, { submission: false }, { watch: {} },
    { rollout: 'test' }, { delivery: 'true' }]) assert.throws(() => watchPlan({ ...offer, ...patch }, env));
  watchPlan(offer, env);
  assert.equal(readFileSync(env.GITHUB_OUTPUT, 'utf8'), 'review=false\nobserve=false\nsubmission=true\ndelivery=true\n');
});

test('store watches cannot request release access or send untrusted details to the guard', t => {
  const dir = mkdtempSync(join(tmpdir(), 'review-check-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const env = { RUNNER_TEMP: dir, GITHUB_OUTPUT: join(dir, 'output'), REVIEW_OUTCOME: 'success' };
  const identity = '1'.repeat(64);
  const watch = { identity, version: '1.0.6', build: 1717, notes: { en: 'text\nreview=true' } };
  for (const requestReview of [true, undefined, 'true']) {
    assert.throws(() => watchPlan({ received: true, watch, requestReview }, env));
    assert.throws(() => watchPlan({ received: true, submission: true, requestReview }, env));
  }
  assert.throws(() => watchPlan({ received: true, watch, requestReview: false, submission: true }, env));
  watchPlan({ received: true, watch, requestReview: false }, env);
  assert.equal(readFileSync(env.GITHUB_OUTPUT, 'utf8'), 'review=false\nobserve=true\n');
  assert.throws(() => watchPlan({ received: true, watch, requestReview: false }, env));
  const failed = { action: 'observation', identity, unavailable: true };
  assert.deepEqual(watchResult(env), failed);
  const file = join(dir, 'review-snapshot.json');
  for (const failure of ['temporary', 'forbidden', 'access', 'quota', 'invalid']) {
    writeFileSync(file, JSON.stringify({ unavailable: true, failure, identity: 'other', message: 'private' }));
    assert.deepEqual(watchResult(env), { ...failed, failure });
    assert.deepEqual(watchResult({ ...env, REVIEW_OUTCOME: 'failure' }), failed);
  }
  for (const bad of [{ failure: 'permission denied' }, { failure: ['temporary'] }, { failure: 'toString' },
    { failure: 'access', apple: 'ready', play: 'managed' }, { failure: 'temporary', unavailable: false }]) {
    writeFileSync(file, JSON.stringify({ unavailable: true, ...bad }));
    assert.deepEqual(watchResult(env), failed);
  }
  for (const invalid of ['malformed', '{}', '{"apple":"ready","play":"live"}']) {
    writeFileSync(file, invalid);
    assert.deepEqual(watchResult(env), failed);
  }
  writeFileSync(file, JSON.stringify({ identity: 'other', action: 'advance', apple: 'review', play: 'managed', grant: true }));
  assert.deepEqual(watchResult(env), { action: 'observation', identity, apple: 'review', play: 'managed' });
  assert.deepEqual(watchResult({ ...env, REVIEW_OUTCOME: 'failure' }), failed);
  writeFileSync(file, JSON.stringify({ apple: 'ready', play: 'reported', awaitingPlay: true }));
  assert.deepEqual(watchResult(env), failed);
  writeFileSync(join(dir, 'review-target.json'), JSON.stringify({ ...watch, awaitingPlay: true }));
  assert.deepEqual(watchResult(env), { action: 'observation', identity, apple: 'ready', play: 'reported' });
  writeFileSync(file, JSON.stringify({ apple: 'reported', play: 'reported', awaitingApple: true }));
  assert.deepEqual(watchResult(env), failed);
  writeFileSync(join(dir, 'review-target.json'), JSON.stringify({ ...watch, awaitingPlay: true, awaitingApple: true }));
  assert.deepEqual(watchResult(env), { action: 'observation', identity, apple: 'reported', play: 'reported' });
  writeFileSync(file, JSON.stringify({ apple: 'processing', play: 'reported' }));
  assert.deepEqual(watchResult(env), { action: 'observation', identity, apple: 'processing', play: 'reported' });
  writeFileSync(file, JSON.stringify({ apple: 'live', play: 'reported' }));
  assert.deepEqual(watchResult(env), failed);
  writeFileSync(file, JSON.stringify({ apple: 'ready', play: 'live' }));
  assert.deepEqual(watchResult(env), failed);
  const deferred = { apple: 'review', play: 'deferred' };
  writeFileSync(file, JSON.stringify({ ...deferred, deferPlay: true }));
  for (const fields of [{}, { deferPlay: true, awaitingPlay: true }, { deferPlay: true, awaitingApple: true }]) {
    writeFileSync(join(dir, 'review-target.json'), JSON.stringify({ ...watch, ...fields }));
    assert.deepEqual(watchResult(env), failed);
  }
  writeFileSync(join(dir, 'review-target.json'), JSON.stringify({ ...watch, deferPlay: true }));
  assert.deepEqual(watchResult(env), { action: 'observation', identity, ...deferred });
  for (const apple of ['ready', 'blocked', 'reported', 'processing']) {
    writeFileSync(file, JSON.stringify({ ...deferred, apple }));
    assert.deepEqual(watchResult(env), failed);
  }
  writeFileSync(file, JSON.stringify({ apple: 'ready', play: 'absent' }));
  assert.deepEqual(watchResult(env), { action: 'observation', identity, apple: 'ready', play: 'absent' });
});

test('only an acknowledged scheduled read avoids a failed Actions job during an outage', () => {
  const now = 1798401892575;
  const result = { received: true, paused: false, retryAt: now + 5 * 60000 };
  for (const failure of ['temporary', 'forbidden']) {
    const snapshot = { unavailable: true, failure };
    const message = watchMessage(snapshot, result, now);
    assert.match(message, /^::notice::Store status unavailable/);
    assert(message.includes(new Date(result.retryAt).toISOString()));
    for (const change of [{ received: false }, { paused: true }, { retryAt: undefined }, { retryAt: 'injected' },
      { retryAt: now - 90000 }, { retryAt: now + 32 * 60000 }]) {
      assert.throws(() => watchMessage(snapshot, { ...result, ...change }, now));
    }
  }
  for (const failure of ['access', 'quota', 'invalid', undefined]) {
    assert.throws(() => watchMessage({ unavailable: true, failure }, result, now), /No publisher access/);
  }
});

const rollout = 'Publish Snacklist 1.0.6+1717 (070d924abd7c)';
const bot = { GITHUB_EVENT_NAME: 'repository_dispatch', GITHUB_ACTOR_ID: '371076044', GITHUB_RUN_ATTEMPT: '1' };

test('only an exclusive first Guard dispatch can name a rollout job', t => {
  const dir = mkdtempSync(join(tmpdir(), 'rollout-label-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const env = { ...bot, GITHUB_OUTPUT: join(dir, 'output') };
  const report = { received: true, requestReview: true, rollout };
  for (const patch of [{ requestReview: false }, { received: 1 }, { watch: {} }, { submission: true }]) {
    assert.throws(() => watchPlan({ ...report, ...patch }, env));
  }
  for (const patch of [{ GITHUB_EVENT_NAME: 'workflow_dispatch' }, { GITHUB_ACTOR_ID: '17020705' },
    { GITHUB_RUN_ATTEMPT: '2' }, { RELEASE_RUN: '987' }]) {
    assert.throws(() => watchPlan(report, { ...env, ...patch }));
  }
  for (const invalid of [null, '', true, [rollout], rollout + '\n', rollout + '\nsubmission=true',
    rollout.replace('1.0.6', '01.0.6'), rollout.replace('1717', '0'), rollout.replace('1717', '2100000001'),
    rollout.replace('abd', 'ABD'), rollout.replace('abd', 'ab'), rollout.replace('Snacklist', 'Another app')]) {
    assert.throws(() => watchPlan({ ...report, rollout: invalid }, env));
  }
  watchPlan(report, env);
  assert.equal(readFileSync(env.GITHUB_OUTPUT, 'utf8'), 'rollout=' + rollout + '\nreview=true\nobserve=false\n');
});

test('a delayed environment approval waits only for health on the same release and fails closed', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'refresh-'));
  const settings = { RELEASE_RUN: '', ROLLOUT_LABEL: '', RUNNER_TEMP: dir,
    GITHUB_OUTPUT: join(dir, 'output'), GITHUB_STEP_SUMMARY: join(dir, 'summary') };
  for (const [key, value] of Object.entries(settings)) {
    const saved = process.env[key];
    t.after(() => { if (saved === undefined) delete process.env[key]; else process.env[key] = saved; });
    process.env[key] = value;
  }
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const held = { waitForHealth: '987' };
  const candidate = { run: '987', sha: 'a'.repeat(40), version: '1.0.7', build: 1748, purchases: true, launchPrices: false };
  const ready = { candidate, publication: true };
  let waits = 0;
  const sleep = ms => { assert.equal(ms, 5000); waits++; };
  await assert.rejects(plan(() => held, sleep), /Timed out/);
  assert.equal(waits, 24);
  for (const response of [{ waitForHealth: '988' }, { ...ready, publication: false },
    { ...ready, candidate: { ...candidate, run: '988' } }, { ...ready, candidate: null }]) {
    await assert.rejects(plan(input => input.refreshHealth ? held : response, sleep), /changed/);
  }
  await assert.rejects(plan(() => ({ waitForHealth: 987 }), sleep), /Invalid health/);
  assert.throws(() => readFileSync(settings.GITHUB_OUTPUT), /ENOENT/);
  const calls = [];
  await plan(input => {
    calls.push(input);
    return calls.length < 3 ? held : ready;
  }, sleep);
  assert.deepEqual(calls, [{ action: 'plan', refreshHealth: true }, { action: 'plan', ...held }, { action: 'plan', ...held }]);
  assert.deepEqual(JSON.parse(readFileSync(join(dir, 'candidate.json'))), candidate);
  assert.equal(readFileSync(settings.GITHUB_OUTPUT, 'utf8'), 'active=true\nlaunch_prices=false\n');
  process.env.RELEASE_RUN = '988';
  writeFileSync(settings.GITHUB_OUTPUT, '');
  const unexpected = () => assert.fail('Unexpected health wait for another build');
  await plan(() => ready, unexpected);
  await plan(() => held, unexpected);
  assert.equal(readFileSync(settings.GITHUB_OUTPUT, 'utf8'), 'active=false\nactive=false\n');
});

test('one reviewed rollout checks both holds, waits, then accepts only one matching Apple action', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'rollout-'));
  const settings = { ...bot, RELEASE_RUN: '', ROLLOUT_LABEL: rollout, QUALITY: 'passed',
    RUNNER_TEMP: dir, GITHUB_OUTPUT: join(dir, 'output'), GITHUB_STEP_SUMMARY: join(dir, 'summary') };
  for (const [key, value] of Object.entries(settings)) {
    const saved = process.env[key];
    t.after(() => { if (saved === undefined) delete process.env[key]; else process.env[key] = saved; });
    process.env[key] = value;
  }
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const save = (file, value) => writeFileSync(join(dir, file + '.json'), JSON.stringify(value));
  const output = () => readFileSync(settings.GITHUB_OUTPUT, 'utf8');
  const identity = '1'.repeat(64);
  const notes = '2'.repeat(64);
  const texts = { de: 'Schneller', en: 'Faster' };
  const evidence = { from: '3'.repeat(40), notes, store: { app_store: texts, play: texts } };
  const candidate = { ...evidence, run: '987', sha: '070d924abd7c' + '4'.repeat(28), identity,
    version: '1.0.6', build: 1717, phase: 'submit-play', purchases: true, launchPrices: false };
  const response = { candidate, publication: true, rollout };
  for (const patch of [{ publication: false }, { rollout: undefined }, { rollout: rollout + ' ' }, { candidate: null }]) {
    await assert.rejects(plan(() => ({ ...response, ...patch })));
  }
  for (const patch of [{ phase: 'release-apple' }, { version: '1.0.7' }, { sha: 'a'.repeat(40) }, { build: 1718 }]) {
    await assert.rejects(plan(() => ({ ...response, candidate: { ...candidate, ...patch } })));
  }
  process.env.ROLLOUT_LABEL = '';
  await assert.rejects(plan(() => response));
  process.env.ROLLOUT_LABEL = rollout;
  await plan(input => {
    assert.deepEqual(input, { action: 'plan', rollout });
    return response;
  });
  const apple = { state: 'ready', live: '1.0.4', 'live_build': 1701 };
  const held = { state: 'managed', 'live_build': null };
  const play = { state: 'live', 'live_build': candidate.build };
  const render = () => ({ evidence, changes: { 'releases/releases.json': 'verified' } });
  const accepted = { accepted: true, identity };
  const noRequest = () => { throw new Error('Unexpected request'); };
  save('apple', apple);
  save('play', held);
  process.env.QUALITY = '';
  await assert.rejects(ownerRollout(noRequest, render), /still be held/);
  process.env.QUALITY = 'passed';
  for (const [ios, android] of [[apple, play], [apple, { ...held, live_build: 1700 }], [{ state: 'review' }, held]]) {
    save('apple', ios);
    save('play', android);
    await assert.rejects(ownerRollout(noRequest, render), /still be held/);
  }
  save('apple', apple);
  save('play', held);
  for (const patch of [{ from: 'a'.repeat(40) }, { notes: 'b'.repeat(64) }, { store: {} }]) {
    await assert.rejects(ownerRollout(noRequest, () => ({ evidence: { ...evidence, ...patch } })), /evidence changed/);
  }
  for (const patch of [{ accepted: 1 }, { identity: 'a'.repeat(64) }, { grant: true }]) {
    await assert.rejects(ownerRollout(() => ({ ...accepted, ...patch }), render), /not verified/);
  }
  await assert.rejects(ownerRollout(() => { throw new Error('stale health'); }, render), /stale health/);
  save('play-live', play);
  save('apple-ready', apple);
  save('play-wait', { state: 'reported' });
  await assert.rejects(qualify(noRequest), /rollout.json/);
  await ownerRollout(input => {
    assert.deepEqual(input, { action: 'owner-rollout', run: candidate.run, identity, rollout, evidence,
      quality: true, snapshot: { apple, play: held }, notes });
    return accepted;
  }, render);
  save('play-wait', { state: 'managed' });
  await assert.rejects(qualify(noRequest), /must match/);
  save('play-wait', { state: 'reported' });
  save('candidate', { ...candidate, notes: 'b'.repeat(64) });
  await assert.rejects(qualify(noRequest), /must match/);
  save('candidate', candidate);
  for (const [ios, android] of [[apple, held], [apple, { ...play, state: 'reported' }],
    [apple, { ...play, live_build: 1718 }], [{ ...apple, state: 'processing' }, play], [{ ...apple, live_build: 1700 }, play]]) {
    save('apple-ready', ios);
    save('play-live', android);
    await assert.rejects(qualify(noRequest), /must match/);
  }
  save('apple-ready', apple);
  save('play-live', play);
  for (const step of ['submit-apple', 'submit-play', 'web', 'record', 'wait']) {
    await assert.rejects(qualify(() => ({ step, identity })), /Unexpected Apple/);
  }
  await assert.rejects(qualify(() => ({ step: 'release-apple', identity: 'a'.repeat(64) })), /Unexpected Apple/);
  await assert.rejects(qualify(() => { throw new Error('stale health'); }), /stale health/);
  assert.equal(output(), 'active=true\nlaunch_prices=false\n');
  await qualify(input => {
    assert.deepEqual(input, { action: 'advance', identity, quality: true, snapshot: { apple, play },
      apple: 'ready', play: 'live', notes });
    return { step: 'release-apple', identity };
  });
  assert.equal(output(), 'active=true\nlaunch_prices=false\noperation=release-apple\ngrant=' + identity + '\n');
});

test('a follow-up needs two new exact public builds and the same approval and notes', () => {
  const c = { identity: '1'.repeat(64), notes: '2'.repeat(64), build: 1717, version: '1.0.6' };
  const apple = { state: 'live', live: c.version, 'live_build': c.build };
  const play = { state: 'live', 'live_build': c.build };
  assert.deepEqual(publicCheck(c, apple, play), {
    action: 'confirm-public', identity: c.identity, notes: c.notes, quality: true,
    snapshot: { apple, play }, apple: 'live', play: 'live',
  });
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
  deploy: { 'workflow_id': 393205042, conclusion: 'success', 'head_sha': sha },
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
test('the 1.0.4 bridge requires both stores on build 1701', () => {
  const apple = { live: '1.0.4', 'live_build': 1701 };
  assert(legacyEvidence(apple, apple));
  assert(!legacyEvidence(apple, { 'live_build': 1700 }));
  assert(!legacyEvidence({ ...apple, live: '1.0.5' }, apple));
});
test('never consume a web archive for a different build or non-GitHub origin', () => {
  const d = { version: '1.2.3', sha, build: 1723, web: 'b'.repeat(64), startup: 'd'.repeat(64), archive: 'c'.repeat(64),
    download: 'https://results.blob.core.windows.net/signed-artifact' };
  assert(validDescriptor(d, sha));
  for (const patch of [{ sha: 'b'.repeat(40) }, { build: 0 }, { archive: undefined }, { startup: undefined },
    { download: 'http://example.com' }, { download: 'https://app.githubusercontent.com.fake.example/' }]) {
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

test('an unrelated scan always fails and only a first ordinary reconciliation requests a fresh checkout', t => {
  const dir = mkdtempSync(join(tmpdir(), 'checkout-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const env = { GITHUB_JOB: 'reconcile', GITHUB_EVENT_NAME: 'repository_dispatch', GITHUB_RUN_ATTEMPT: '1',
    GITHUB_ENV: join(dir, 'environment') };
  const sha = '8'.repeat(40);
  const unknown = () => { throw new Error('untrusted provider error'); };
  for (const patch of [{ GITHUB_RUN_ATTEMPT: '2' }, { GITHUB_JOB: 'review-quality' }, { ROLLOUT_LABEL: 'owner' },
    { GITHUB_EVENT_NAME: 'workflow_dispatch' }]) {
    assert.throws(() => evidenceChanges(sha, { ...env, ...patch }, unknown), /outside this checkout/);
  }
  assert.deepEqual(evidenceChanges(sha, env, (_, args) => args[0] === 'diff' ? 'first\0second\0' : ''), ['first', 'second']);
  assert.throws(() => readFileSync(env.GITHUB_ENV), /ENOENT/);
  assert.throws(() => evidenceChanges(sha, env, unknown), /outside this checkout/);
  assert.equal(readFileSync(env.GITHUB_ENV, 'utf8'), 'SNACKLIST_SUPERSEDED_CHECKOUT=true\n');
});

test('only the protected review preflight can report a missing dependency and it still fails', async () => {
  const calls = [];
  const send = (...args) => calls.push(args);
  const env = { GITHUB_JOB: 'review-quality', GITHUB_EVENT_NAME: 'repository_dispatch' };
  for (const [kind, changes] of [['nightly', { nightly: undefined }], ['backend', { deploy: undefined }]]) {
    let reason;
    try { securityGate({ ...evidence, ...changes }, now); } catch (error) { reason = error; }
    assert(reason instanceof Error);
    await assert.rejects(reportWait(reason, env, send), error => error === reason);
    assert.deepEqual(calls.pop(), [{ action: 'review-defer', kind }, 'signals']);
    await assert.rejects(reportWait(reason, { ...env, GITHUB_JOB: 'reconcile' }, send));
    await assert.rejects(reportWait(reason, { ...env, GITHUB_EVENT_NAME: 'pull_request' }, send));
  }
  await assert.rejects(reportWait(new Error('private data'), env, send), /private data/);
  assert.deepEqual(calls, []);
});
