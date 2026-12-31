import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { test } from 'node:test';
import { compose, directOperation, listingProof, publishDirect, verifyRecorded } from './production.mjs';
import { github, testedCandidate } from './candidate.mjs';
import { checkCandidateHealth, checkCrashes } from './health.mjs';
import listing from '../../app/fastlane/store-listing.json' with { type: 'json' };

test('a publisher validates the actual store files and the exact authorized target', () => {
  const { sha256, ...target } = listing;
  assert.deepEqual(listingProof({ ...target, listing: sha256 }), { listing: sha256 });
  assert.deepEqual(listingProof({ build: 1757 }), {});
  assert.deepEqual(listingProof(target), {});
  assert.throws(() => listingProof({ ...target, identity: 'already-qualified' }));
  assert.throws(() => listingProof({ ...target, listing: 'bad' }));
  assert.throws(() => listingProof({ ...target, listing: sha256, attempt: '3' }));
});

test('a held release reproduces its exact review while main retires a flag and opens another', t => {
  const cwd = process.cwd();
  const tmp = mkdtempSync(join(tmpdir(), 'held-release-'));
  t.after(() => {
    process.chdir(cwd);
    rmSync(tmp, { recursive: true, force: true });
  });
  const repo = join(tmp, 'repo');
  for (const dir of ['scripts/release', 'site', 'app/lib', 'releases/changelog']) {
    mkdirSync(join(repo, dir), { recursive: true });
  }
  for (const file of ['scripts/release/changelog.mjs', 'scripts/release/record.mjs',
    'scripts/release/loc.mjs', 'site/releases.mjs']) copyFileSync(join(cwd, file), join(repo, file));
  const record = JSON.parse(readFileSync('releases/releases.json', 'utf8'));
  process.chdir(repo);
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
  const commit = message => {
    git('add', '.');
    git('-c', 'user.name=Test', '-c', 'user.email=test@example.com', 'commit', '-qm', message);
    return git('rev-parse', 'HEAD');
  };
  git('init', '-q', '-b', 'main');
  const base = { ...record.releases[0], sha: commit('Baseline') };
  const save = (path, data) => writeFileSync('releases/' + path, JSON.stringify(data));
  save('releases.json', { ...record, releases: [base] });
  const off = { rollout: 'off', note: 'Hidden' };
  const full = { rollout: 'full', note: 'Visible' };
  const gates = flags => save('flags.json', { flags, holds: {} });
  gates({ retired: off, future: off, visible: full });
  const pending = 'changelog/pending.json';
  const old = { category: 'new', de: 'Alt.', en: 'Old.', flag: 'retired', hold: null, pr: 1, sha: base.sha };
  save(pending, { items: [old] });
  writeFileSync('app/lib/example.dart', 'void main() {}\n');
  const sha = commit('Feature (#2)\n\n## Changelog\n' +
    'new\nde: Entfernt.\nen: Retired.\nflag: retired\n\n' +
    'new\nde: Später.\nen: Later.\nflag: future\n\n' +
    'new\nde: Jetzt.\nen: Now.\nflag: visible');
  const candidate = { version: '2.0.0', build: base.build + 1, sha, recordDate: base.date };
  const reviewed = compose(candidate, tmp).evidence;
  const row = { ...candidate, ...reviewed, identity: 'a'.repeat(64) };
  const render = c => compose(c, tmp);
  // A queued build can first qualify with newer pending notes than its SHA.
  const added = { ...old, flag: 'future', de: 'Neu.', en: 'Added.' };
  save(pending, { items: [old, added] });
  commit('Carry notes from the preceding release');
  const later = compose(candidate, tmp).evidence;
  assert.notEqual(later.notes, reviewed.notes);
  assert.deepEqual(render(row).evidence, reviewed);
  gates({ future: off, visible: full });
  save(pending, { items: [added] });
  commit('Retire a feature and revise the queue');
  gates({ future: full, visible: full });
  commit('Open another feature for the next release');

  const { evidence, changes } = render(row);
  assert.deepEqual(evidence, reviewed);
  assert.deepEqual(render({ ...row, ...later }).evidence, later);
  assert.deepEqual(Object.keys(changes).sort(), ['releases/' + pending, 'releases/releases.json']);
  const entry = JSON.parse(changes['releases/releases.json']).releases.at(-1);
  assert.deepEqual(entry.changelog.store, reviewed.store);
  assert.deepEqual(entry.changelog.items.new.map(i => i.en), ['Now.']);
  assert.deepEqual(JSON.parse(changes['releases/' + pending]).items.map(i => i.en), ['Added.', 'Later.']);
  assert.throws(() => compose(candidate, tmp).evidence, /changelog validation failed/);
  assert.throws(() => render({ ...row, notes: '0'.repeat(64) }), /Cannot reproduce/);
  assert.throws(() => render({ ...row, store: {} }), /store texts changed/);
  gates({ future: full, visible: off });
  commit('Close a previously public gate');
  assert.throws(() => render(row), /record validation failed/);
});

const base = { version: '1.0.8', build: 1760, sha: 'a'.repeat(40) };
const build = { version: '1.0.9', build: 1770, sha: 'b'.repeat(40), run: '102', attempt: '2', purchases: true,
  ipa: '1'.repeat(64), aab: '2'.repeat(64), web: '3'.repeat(64), startup: '4'.repeat(64), artifact: '123' };
const archive = '5'.repeat(64);
const c = { ...build, archive, from: base.sha, identity: '6'.repeat(64), notes: '7'.repeat(64) };
const held = { state: 'ready', live: base.version, 'live_build': base.build };
const absent = { state: 'absent', 'live_build': base.build };
const live = { state: 'live', live: c.version, 'live_build': c.build };
const repo = { id: 1429864759 };
const main = { repository: repo, 'head_repository': repo, 'head_branch': 'main', 'head_sha': 'c'.repeat(40) };

function releaseFixture() {
  const run = { ...main, id: 102, 'workflow_id': 393725273, path: '.github/workflows/release.yml',
    'run_attempt': 2, status: 'completed', conclusion: 'success', event: 'workflow_run' };
  const ci = { ...run, 'head_sha': c.sha, event: 'push', 'workflow_id': 393139098 };
  const jobs = ['plan', 'ios', 'android-build', 'android', 'web', 'Uploaded ' + c.sha, 'Verify ' + c.sha + ' / ci-ok'].map(name =>
    ({ name, conclusion: 'success', run_id: 102, run_attempt: 2, head_sha: run.head_sha }));
  const artifacts = [{ name: 'candidate-2', id: 121, expired: false },
    { name: 'web-2', id: 123, digest: 'sha256:' + archive, expired: false }];
  const manifest = { ...build, identity: 'malicious', store: {}, phase: 'web' };
  const routes = {
    '/actions/runs/102': run, '/actions/runs/102/artifacts?per_page=100': { artifacts },
    '/actions/runs/102/attempts/2/jobs?per_page=100': { jobs },
    ['/compare/' + c.sha + '...' + run.head_sha + '?per_page=1']: { status: 'ahead' },
    ['/actions/workflows/393139098/runs?event=push&branch=main&head_sha=' + c.sha + '&per_page=1']: { workflow_runs: [ci] },
  };
  const api = path => routes[path] ?? assert.fail(path);
  const load = action => testedCandidate('102', '1770', api, (_, file, name) => {
    assert.equal(file.id, 121);
    assert.equal(name, 'candidate.json');
    return manifest;
  }, action);
  return { load, manifest, run, ci, jobs, artifacts };
}

test('direct dispatch accepts only the matched, purchase-enabled pair from a green main Release attempt', async () => {
  assert.deepEqual(await releaseFixture().load(), { ...build, archive });
  for (const change of [
    f => { f.run.head_repository = { id: 3 }; }, f => { f.run.event = 'pull_request'; },
    f => { f.run.path = '.github/workflows/ci.yml'; }, f => { f.run.workflow_id++; },
    f => { f.run.conclusion = 'failure'; }, f => { f.ci.conclusion = 'cancelled'; },
    f => { f.ci.head_sha = f.run.head_sha; }, f => { f.ci.event = 'workflow_dispatch'; },
    f => { f.jobs[0].run_attempt--; }, f => { f.jobs[1].conclusion = 'skipped'; },
    f => { f.jobs[2].head_sha = c.sha; }, f => { f.jobs.splice(5, 1); }, f => { f.jobs.push(f.jobs[3]); },
    f => { f.artifacts[1].expired = true; }, f => { f.artifacts[0].name = 'candidate-1'; },
    f => { f.artifacts[1].digest = 'bad'; }, f => { f.artifacts[1].id++; },
    f => { f.manifest.build++; }, f => { f.manifest.run = '101'; }, f => { f.manifest.attempt = '1'; },
    f => { f.manifest.purchases = false; }, f => { delete f.manifest.purchases; },
    ...['ipa', 'aab', 'startup', 'web'].map(key => f => { f.manifest[key] = 'bad'; }),
  ]) {
    const f = releaseFixture();
    change(f);
    await assert.rejects(f.load());
  }
  await assert.rejects(testedCandidate('../release', '1770', () => assert.fail()), /Supply/);
});

test('only cancellation can clear a pre-verification reservation, and only for the matching pair', async () => {
  const legacy = releaseFixture();
  legacy.jobs.pop();
  for (const action of ['health', 'submit', 'rollout', 'publish', 'reconcile']) {
    await assert.rejects(legacy.load(action), /Verify/);
  }
  assert.deepEqual(await legacy.load('cancel'), { sha: build.sha, build: build.build });
  legacy.ci.conclusion = 'failure';
  await assert.rejects(legacy.load('cancel'), /green push/);
  for (const change of [
    f => { f.jobs.at(-1).name = 'Verify ' + f.run.head_sha + ' / ci-ok'; },
    f => { f.jobs.at(-1).conclusion = 'skipped'; }, f => { f.jobs.at(-1).conclusion = 'failure'; },
    f => { f.jobs.at(-1).run_attempt--; }, f => { f.jobs.at(-1).run_id++; },
    f => { f.jobs.push(f.jobs.at(-1)); },
  ]) {
    const f = releaseFixture();
    change(f);
    await assert.rejects(f.load(), /Verify/);
  }
});

test('a matching tested candidate carries the listing digest into publication', async () => {
  const f = releaseFixture();
  const { sha256, ...target } = listing;
  Object.assign(f.manifest, target);
  f.run.id = Number(target.run);
  f.run.run_attempt = Number(target.attempt);
  f.artifacts[0].name = 'candidate-' + target.attempt;
  f.artifacts[1].name = 'web-' + target.attempt;
  f.ci.head_sha = target.sha;
  for (const job of f.jobs) {
    job.run_id = f.run.id;
    job.run_attempt = f.run.run_attempt;
    if (job.name.startsWith('Verify ')) job.name = 'Verify ' + target.sha + ' / ci-ok';
    if (job.name.startsWith('Uploaded ')) job.name = 'Uploaded ' + target.sha;
  }
  const api = path => {
    if (path === '/actions/runs/' + target.run) return f.run;
    if (path.endsWith('/artifacts?per_page=100')) return { artifacts: f.artifacts };
    if (path.endsWith('/jobs?per_page=100')) return { jobs: f.jobs };
    if (path.startsWith('/compare/')) return { status: 'ahead' };
    if (path.startsWith('/actions/workflows/')) return { workflow_runs: [f.ci] };
    assert.fail(path);
  };
  const candidate = await testedCandidate(target.run, String(target.build), api, () => f.manifest);
  assert.deepEqual(listingProof({ ...candidate, identity: 'qualified' }), { listing: sha256 });
});

test('direct health rejects malformed data and crashes on the selected build', () => {
  const row = ['issue', '1.0.9+1770', 'ios', 5, 1, '', 0, 'Other', 1790000000, 0];
  assert.throws(() => checkCrashes([row], c), /crashes/);
  assert.throws(() => checkCrashes([row.slice(1)], c), /Invalid/);
  checkCrashes([row], base);
  checkCrashes([], c);
});

test('submit is review-only, health never writes and rollout resumes in Play, Apple, web order', () => {
  const step = (action, apple, play) => directOperation(action, c, base, apple, play);
  const draft = { ...held, state: 'draft' };
  assert.equal(step('submit', draft, absent), 'submit-apple');
  assert.equal(step('submit', held, absent), 'submit-play');
  assert.equal(step('submit', held, live), 'wait');
  assert.equal(step('submit', live, live), 'verify');
  for (const action of ['rollout', 'publish', 'reconcile']) {
    assert.equal(step(action, draft, absent), action === 'reconcile' ? 'clear-reservation' : 'wait');
    assert.equal(step(action, { ...held, state: 'review' }, absent), 'wait');
    assert.equal(step(action, held, absent), 'submit-play');
    for (const state of ['managed', 'review']) assert.equal(step(action, held, { state, live_build: null }), 'wait');
    assert.equal(step(action, held, live), 'release-apple');
    assert.equal(step(action, { ...held, state: 'processing' }, live), 'wait');
    assert.equal(step(action, live, live), 'web');
    for (const [apple, play] of [[live, absent], [live, { ...live, state: 'reported' }],
      [held, { ...live, live_build: base.build }], [held, { state: 'blocked' }],
      [{ ...held, state: 'blocked' }, absent], [{ ...live, live: base.version }, live]]) {
      assert.throws(() => step(action, apple, play));
    }
  }
  for (const [apple, play] of [[draft, absent], [held, absent], [held, live], [live, live]]) {
    assert(['wait', 'verify'].includes(step('health', apple, play)));
  }
  assert.throws(() => step('arbitrary', held, live));
  assert.throws(() => directOperation('submit', { ...c, purchases: false }, base, draft, absent));
  assert.throws(() => directOperation('submit', c, { ...base, sha: c.sha }, draft, absent));
});

test('only reconcile can clear a withdrawn Apple submission with no Play submission', () => {
  for (const reason of ['DEVELOPER_REJECTED', 'REJECTED', 'superseded']) {
    const withdrawn = { ...held, state: 'blocked', reason };
    assert.equal(directOperation('reconcile', c, base, withdrawn, absent), 'clear-reservation');
    assert.throws(() => directOperation('health', c, base, withdrawn, absent));
    for (const play of [live, { state: 'review' }, { state: 'managed' }, { state: 'blocked' }]) {
      assert.throws(() => directOperation('reconcile', c, base, withdrawn, play));
    }
  }
  assert.throws(() => directOperation('reconcile', c, base, { ...held, state: 'blocked', reason: 'busy' }, absent));
});

test('branch promotion rechecks both live builds, smoke precedes the ledger PR and retries never force or duplicate', async () => {
  const candidate = { ...c, checkedAt: Date.now(), store: { play: {}, app_store: {} } };
  const entry = { ...build, 'previous_sha': base.sha, channel: 'public', changelog: { store: candidate.store },
    stores: { app_store: true, play: true, web: true } };
  const files = { 'releases/releases.json': JSON.stringify({ releases: [base, entry] }) };
  let release = base.sha;
  const reservations = [{ ref: 'refs/tags/play-internal-hold/1770', object: { type: 'commit', sha: c.sha } }];
  const prs = [];
  let branchHead = null;
  let rejectStatus = 0;
  const writes = [];
  const api = (path, method, body) => {
    if (method) writes.push(path);
    if (path === '/git/ref/heads/release') return { object: { sha: release } };
    if (path === '/git/refs/heads/release') {
      assert.equal(method, 'PATCH');
      assert.deepEqual(body, { sha: c.sha, force: false });
      if (rejectStatus) throw Object.assign(new Error('rejected'), { status: rejectStatus });
      release = body.sha;
      return {};
    }
    if (path.startsWith('/pulls?')) return prs;
    if (path === '/git/matching-refs/tags/play-internal-hold') return reservations;
    if (path === '/git/refs/tags/play-internal-hold/1770') {
      assert.equal(method, 'DELETE');
      reservations.pop();
      return;
    }
    if (path.startsWith('/git/matching-refs/')) return branchHead
      ? [{ ref: 'refs/heads/release-record/1.0.9-1770', object: { sha: branchHead } }] : [];
    if (path === '/git/commits/' + main.head_sha) return { tree: { sha: 'root' } };
    if (path === '/git/trees') {
      assert.equal(body.base_tree, 'root');
      assert.equal(body.tree[0].content, files['releases/releases.json']);
      return { sha: 'tree' };
    }
    if (path === '/git/commits/commit') return { tree: { sha: 'tree' }, parents: [{ sha: main.head_sha }] };
    if (path === '/git/commits/bad') return { tree: { sha: 'wrong' }, parents: [{ sha: main.head_sha }] };
    if (path === '/git/commits') return { sha: 'commit' };
    if (path === '/git/refs') {
      assert.equal(body.ref, 'refs/heads/release-record/1.0.9-1770');
      branchHead = body.sha;
      return {};
    }
    assert.fail('Unexpected API request: ' + path);
  };
  const stage = (target, client) => {
    assert.equal(target, candidate);
    assert.equal(client, api);
    writes.push('assets');
  };
  const publish = (apple, play, verify, target = candidate) =>
    publishDirect(target, apple, play, files, main.head_sha, api, verify, stage);
  for (const bad of [held, absent, { ...live, live_build: base.build }, { ...live, state: 'reported' }]) {
    await assert.rejects(publish(live, bad, assert.fail), /Both stores/);
    await assert.rejects(publish(bad, live, assert.fail), /Both stores/);
  }
  await assert.rejects(publish(live, live, assert.fail, { ...candidate, checkedAt: 1 }), /stale/);
  await assert.rejects(publishDirect(candidate, live, live, files, main.head_sha, api, assert.fail,
    () => { throw new Error('asset mismatch'); }), /asset mismatch/);
  assert.deepEqual(writes, []);
  for (const status of [403, 422]) {
    rejectStatus = status;
    await assert.rejects(publish(live, live, assert.fail), error => {
      assert.match(error.message, /ruleset 29983356/);
      assert.ok(error.message.includes('gh api -X PATCH repos/trost-systems/snacklist/git/refs/heads/release -f sha=' + c.sha + ' -F force=false'));
      assert.match(error.message, /trigger a fresh publish workflow_dispatch; workflow reruns are rejected/);
      return true;
    });
    assert.equal(reservations.length, 1);
  }
  rejectStatus = 0;
  await assert.rejects(publish(live, live, () => { throw new Error('stale web'); }), /stale web/);
  assert.equal(reservations.length, 1);
  const verify = () => { assert.equal(release, c.sha); writes.push('smoke'); };
  const result = await publish(live, live, verify);
  assert.equal(result.pr, null);
  assert.equal(result.branch, 'release-record/1.0.9-1770');
  assert.ok(result.branch.startsWith('release-record/'));
  assert.ok(!result.branch.startsWith('release/'));
  assert.equal(result.sha, 'commit');
  assert.match(result.body, /## Changelog\n\nnone/);
  assert.equal(reservations.length, 0);
  assert.deepEqual(await publish(live, live, verify), result);
  prs.push({ number: 12, head: { repo, sha: 'commit' } });
  assert.equal((await publish(live, live, verify)).pr, 12);
  prs[0].head.sha = 'bad';
  await assert.rejects(publish(live, live, verify), /PR already contains different changes/);
  prs.pop();
  branchHead = 'bad';
  await assert.rejects(publish(live, live, verify), /branch already contains different changes/);
  assert.ok(!writes.includes('/pulls'));

});

test('a GitHub artifact redirect cannot send credentials to an untrusted host', async t => {
  t.mock.method(globalThis, 'fetch', (url, options) => {
    assert.equal(options.redirect, 'manual');
    assert.equal(options.headers.Authorization, 'Bearer github-only');
    assert.equal(url, 'https://api.github.com/repos/trost-systems/snacklist/actions/artifacts/123/zip');
    return Response.redirect('https://githubusercontent.com.example.org/test');
  });
  await assert.rejects(github('github-only')('/actions/artifacts/123/zip'), /origin/);
});

test('a recorded release clears its matching reservation even when smoke fails', async () => {
  const candidate = { build: 1770, sha: 'a'.repeat(40), version: '1.0.9' };
  let held = true;
  const api = (path, method) => {
    if (path === '/git/matching-refs/tags/play-internal-hold') return held
      ? [{ ref: 'refs/tags/play-internal-hold/1770', object: { type: 'commit', sha: candidate.sha } }] : [];
    assert.equal(method, 'DELETE');
    held = false;
  };
  await assert.rejects(verifyRecorded(candidate, api, () => Promise.reject(new Error('smoke failed'))));
  assert.equal(held, false);
  await verifyRecorded(candidate, api, async () => {});
});

test('recorded release health verifies web without deleting the Play reservation', async () => {
  const candidate = { build: 1770, sha: 'a'.repeat(40), version: '1.0.9' };
  let verified = false;
  await verifyRecorded(candidate, () => assert.fail('health must not access reservations'), () => {
    verified = true;
  }, 'health');
  assert.equal(verified, true);
});

test('cancellation bypasses crash checks while promotion still requires them', async () => {
  const unavailable = () => Promise.reject(new Error('crash data unavailable'));
  await checkCandidateHealth('cancel', {}, unavailable);
  await assert.rejects(checkCandidateHealth('submit', {}, unavailable), /crash data unavailable/);
});
