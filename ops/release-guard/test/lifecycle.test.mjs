// Exercise the real HTTP entry points and claims checks with transient test
// keys. No network, stored secrets, store accounts or timers are needed.
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { Buffer } from 'node:buffer';
import { createHash, generateKeyPairSync } from 'node:crypto';
import process from 'node:process';
import { SignJWT } from 'jose';
import { zipSync } from 'fflate';
import { appId, change, installation, origin, owner, repo, repoId, stateRepo } from '../lib/github.mjs';
import { settings } from './github-settings.mjs';
import { releaseDecision } from '../lib/publication.mjs';

const media = 'https://store.blob.core.windows.net/download';
const issuer = 'https://token.actions.githubusercontent.com';
const version = '1.0.5';
const build = 1702;
const sha = 'e'.repeat(40);
const from = 'b946f978ca7eac4d389c3318515b0d26a15a2d28';
const checksum = '1'.repeat(64);
const manifest = { version, build, sha, purchases: false, run: '912301', attempt: '1', artifact: '67',
  aab: checksum, ipa: checksum, startup: checksum, web: checksum };
const store = { en: 'Sync after reconnecting.', de: 'Nach dem Verbinden abgleichen.' };
const evidence = { from, commits: [sha], notes: checksum, store: { 'app_store': store, play: store } };
const archive = zipSync({ 'candidate.json': Buffer.from(JSON.stringify(manifest)) });
const base64 = value => Buffer.from(JSON.stringify(value)).toString('base64');
const json = (v, status = 200) => Response.json(v, { status });

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
for (const inline of [false, true]) test('signed main → review → store pair → one web move → one record PR (' +
  (inline ? 'same approved run' : 'separate observation') + ')', async t => {
  process.env.GUARD_GITHUB = JSON.stringify({ id: appId, pem: privateKey.export({ type: 'pkcs8', format: 'pem' }) });
  process.env.GUARD_MODE = 'gate';
  let data = { schema: 1, requests: {}, grants: {}, releases: {}, devices: [], incidents: {} };
  let seq = 0;
  let attempt = 1;
  let head = from;
  let site = from;
  const records = 'releases/releases.json';
  let ledger = { releases: [{ build: 1701, version: '1.0.4', sha: from }] };
  let pending;
  let branch;
  let pull;
  const publishes = [];
  const unknown = [];
  const log = [];
  const tree = 'd'.repeat(40);
  let commit = 'c'.repeat(40);
  let main = sha;
  let failure;
  const other = '9'.repeat(40);
  const moves = [];
  const run = { 'workflow_id': 393725273, id: Number(manifest.run), path: '.github/workflows/release.yml',
    'run_attempt': 1, 'head_sha': sha, 'head_repository': { id: repoId }, repository: { id: repoId },
    'head_branch': 'main', event: 'workflow_run', status: 'completed', conclusion: 'success' };
  const git = '/repos/' + repo;
  const policy = settings();
  const storage = { id: 1503200288, private: true, 'default_branch': 'main' };
  t.mock.method(globalThis, 'fetch', (input, options = {}) => Promise.resolve(handle(input, options)));
  function handle(input, options) {
    const url = new URL(input instanceof Request ? input.url : input);
    const method = options.method || 'GET';
    const body = options.body && JSON.parse(options.body);
    const p = url.pathname;
    if (url.href === issuer + '/.well-known/jwks' || url.href === 'https://oidc.vercel.com/peter-trost/.well-known/jwks') {
      return json({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'local', alg: 'RS256', use: 'sig' }] });
    }
    if (url.href === media) return new Response(archive);
    if (url.origin === 'https://app.snacklist.app' && p === '/release.json') return json({ sha: site, version, build, startup: checksum });
    assert.equal(url.origin, 'https://api.github.com');
    if (p === '/app/installations/' + installation + '/access_tokens') {
      assert.equal(body.repository_ids.length, 1);
      return json({ token: 'test-' + body.repository_ids[0], 'expires_at': new Date(Date.now() + 3600000).toISOString() });
    }
    if (p === '/repos/' + stateRepo) {
      assert.equal(options.headers.Authorization, 'Bearer test-1503200288');
      return json(storage);
    }
    if (p === '/repos/' + stateRepo + '/contents/guard.json') {
      assert.equal(options.headers.Authorization, 'Bearer test-1503200288');
      if (method === 'PUT') {
        if (body.sha !== String(seq)) return json({}, 409);
        ++seq;
        data = JSON.parse(Buffer.from(body.content, 'base64'));
        return json({});
      }
      return json({ content: base64(data), sha: String(seq), encoding: 'base64' });
    }
    assert.equal(options.headers.Authorization, 'Bearer test-' + repoId);
    if (p === '/graphql') {
      assert.equal(method, 'POST');
      assert.match(body.query, /updateRefs\(input: \$input\)/);
      const { input } = body.variables;
      const before = input.refUpdates[0].beforeOid;
      assert.deepEqual(input, { repositoryId: 'R_kgDOVToBNw', clientMutationId: commit, refUpdates: [{
        name: 'refs/heads/release-record/' + build, beforeOid: before, afterOid: commit, force: true,
      }] });
      moves.push(before);
      const data = { updateRefs: { clientMutationId: commit } };
      if (failure === 'before') return json({}, 503);
      if (failure === 'race') branch = other;
      if (failure === 'malformed') return json({ data: { updateRefs: {} } });
      if (before !== branch || failure === 'error') return json({ errors: [{}], data });
      branch = commit;
      pull.head.sha = commit;
      return failure === 'after' ? json({}, 503) : json({ data });
    }
    const route = p.slice(git.length);
    if (method === 'GET' && Object.hasOwn(policy, route || '/')) return json(policy[route || '/']);
    if (method !== 'GET') log.push(method + ' ' + route);
    if (route === '/actions/runs/912301') return json(run);
    if (route === '/actions/runs/912301/jobs') return json({
      jobs: ['plan', 'ios', 'android-build', 'android', 'web', 'Uploaded ' + sha].map(name => ({ name,
        'run_id': run.id, 'run_attempt': run.run_attempt, 'head_sha': run.head_sha, conclusion: 'success' })),
    });
    if (route === '/actions/runs/912301/artifacts') return json({ artifacts: [
      { id: 66, name: 'candidate-1', 'size_in_bytes': archive.length,
        digest: 'sha256:' + createHash('sha256').update(archive).digest('hex') },
      { id: 67, name: 'web-1', digest: 'sha256:' + checksum },
    ] });
    if (/^\/actions\/artifacts\/6[67]\/zip$/.test(route)) return Response.redirect(media, 302);
    if (route === '/compare/' + sha + '...' + sha) return json({ status: 'identical' });
    if (route === '/commits/main') return json({ sha: main, commit: { tree: { sha: tree } } });
    if (route === '/actions/workflows/393139098/runs' && url.searchParams.get('event') === 'push') return json({
      'workflow_runs': [{ ...run, 'workflow_id': 393139098, 'created_at': new Date(Date.now() - 15000).toISOString() }],
    });
    if (route === '/git/ref/heads/release') return json({ object: { sha: head } });
    if (route === '/git/refs/heads/release' && method === 'PATCH') {
      assert.deepEqual(body, { sha, force: false });
      publishes.push(body.sha);
      head = body.sha;
      return json({});
    }
    if (route === '/contents/' + records) return json({ content: base64(ledger) });
    if (route === '/git/trees') {
      assert.equal(body.base_tree, tree);
      assert.equal(body.tree[0].path, records);
      pending = JSON.parse(body.tree[0].content);
      return json({ sha: tree });
    }
    if (route === '/git/commits') return json({ sha: commit });
    if (route === '/git/ref/heads/release-record/' + build) return branch ? json({ object: { sha: branch } }) : json({}, 404);
    if (route === '/git/refs') {
      assert.equal(body.ref, 'refs/heads/release-record/' + build);
      branch = body.sha;
      return json({});
    }
    if (route === '/pulls' && method === 'POST') {
      pull = { ...body, user: { id: 371076044 }, base: { ref: 'main', sha, repo: { id: repoId } },
        head: { ref: body.head, sha: branch, repo: { id: repoId } }, 'changed_files': 1,
        number: 9, state: 'open', commits: 1, 'created_at': new Date().toISOString(), additions: 1, deletions: 0 };
      return json(pull);
    }
    if (route === '/pulls') return json(pull ? [pull] : []);
    if (route === '/pulls/9') return json(pull);
    if (route === '/pulls/9/files') return json([{ filename: records }]);
    if (route === '/actions/workflows/393139098/runs') return json({ 'workflow_runs': [] });
    if (route === '/commits/' + commit + '/check-runs') return json({ 'check_runs': [] });
    if (route === '/check-runs') return json({});
    unknown.push(method + ' ' + route);
    return json({}, 404);
  }
  const api = await import('../api/publication.js');
  const signals = await import('../api/signals.js');
  const web = await import('../api/web.js');
  async function send(input, expected = 200, environment = 'release', changes = {}) {
    const token = await new SignJWT({
      repository: repo, 'repository_id': String(repoId), 'repository_owner_id': '267752722',
      ref: 'refs/heads/main', 'ref_protected': 'true', 'runner_environment': 'github-hosted',
      environment, 'workflow_ref': repo + '/.github/workflows/production.yml@refs/heads/main', sha, 'workflow_sha': sha,
      'event_name': 'workflow_dispatch', 'actor_id': String(owner), 'run_id': '1042', 'run_attempt': String(attempt), ...changes,
    }).setProtectedHeader({ alg: 'RS256', kid: 'local' }).setIssuer(issuer).setAudience(origin)
      .setSubject('repo:trost-systems@267752722/snacklist@1429864759:environment:' + environment)
      .setJti(String(attempt)).setIssuedAt().setExpirationTime('1m').sign(privateKey);
    const endpoint = environment === 'ops' && input.action !== 'confirm-public' ? 'signals' : 'publication';
    const call = endpoint === 'signals' ? signals.POST : api.POST;
    const r = await call(new Request(origin + '/api/' + endpoint, { method: 'POST',
      headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
      body: JSON.stringify(input) }));
    const response = await r.json();
    assert.equal(r.status, expected, JSON.stringify({ action: input.action, response, unknown }));
    return response;
  }
  const plan = { action: 'plan', run: manifest.run };
  await send(plan, 403, 'release', { ref: 'refs/heads/feature' });
  assert.equal(seq, 0);
  await send({ rows: [], run: manifest.run }, 403, 'ops');
  const internal = await send({ rows: [], run: manifest.run }, 200, 'ops', { 'event_name': 'workflow_run' });
  assert.equal(internal.requestReview, false);
  assert.equal(data.queued.sha, sha);
  assert.deepEqual(data.health.checked, ['1.0.5+1702']);
  const selected = (await send(plan)).candidate;
  assert.equal(selected.sha, sha);
  assert.equal(selected.purchases, false);
  assert.equal(selected.launchPrices, false);
  const snapshot = (apple, play) => ({
    apple: { state: apple, live: apple === 'live' ? version : '1.0.4', 'live_build': apple === 'live' ? build : 1701 },
    play: { state: play, 'live_build': play === 'live' ? build : 1701 },
  });
  const offer = { action: 'offer', run: manifest.run, evidence, quality: true, snapshot: snapshot('draft', 'absent') };
  await send({ ...offer, quality: false }, 409);
  await send({ ...offer, snapshot: snapshot('ready', 'absent') }, 409);
  const mismatch = snapshot('draft', 'absent');
  mismatch.play.live_build = 1700;
  await send({ ...offer, snapshot: mismatch }, 409);
  const { ready, identity } = await send(offer);
  assert.equal(ready, false);
  assert.equal(data.releases[data.active].status, 'pending');
  assert.deepEqual(log, []);
  const probe = (apple, play) => ({ action: 'advance', apple, play, notes: checksum, quality: true, identity, snapshot: snapshot(apple, play) });
  const draft = probe('draft', 'absent');
  await send(draft, 403);
  process.env.GUARD_MODE = 'ship';
  await send(draft, 409);
  assert.equal((await send({ rows: [] }, 200, 'ops')).requestReview, false);
  assert.equal((await send({ rows: [] }, 200, 'ops',
    { 'event_name': 'repository_dispatch', 'actor_id': '371076044' })).requestReview, true);
  await send(draft, 409);
  await change('Review the exact release', s => releaseDecision(s, { action: 'approve', identity }, Date.now()));
  assert.equal((await send(offer)).ready, true);
  assert.equal(data.firstRelease, undefined);
  // A prior owner decision cannot authorize a transition if a setting changes.
  const before = seq;
  const checks = policy['/rules/branches/main'][3].parameters.required_status_checks;
  checks[1].integration_id = 15368;
  await send(draft, 409);
  checks[1].integration_id = appId;
  policy['/environments/release'].can_admins_bypass = true;
  await send(draft, 409);
  policy['/environments/release'].can_admins_bypass = false;
  storage.private = false;
  await send(draft, 503);
  storage.private = true;
  assert.equal(seq, before);
  assert.equal(data.releases[data.active].phase, 'qualified');
  await send({ ...draft, snapshot: mismatch }, 409);
  assert.equal((await send(draft)).step, 'submit-apple');
  await send(draft, 409);
  const endpoint = origin + '/api/web?sha=' + sha;
  assert.equal((await web.GET(new Request(endpoint))).status, 403);
  async function descriptor(changes) {
    const token = await new SignJWT({
      environment: 'production', 'owner_id': 'team_IudIeLeFCx8U5zncDHnUOczr',
      'project_id': 'prj_dTZbqt1ncLhaw33BrPpA2iyCPjDr', ...changes,
    }).setProtectedHeader({ alg: 'RS256', kid: 'local' }).setIssuer('https://oidc.vercel.com/peter-trost')
      .setAudience('https://vercel.com/peter-trost').setIssuedAt().setExpirationTime('1h')
      .setSubject('owner:peter-trost:project:family-groceries:environment:production').sign(privateKey);
    return web.GET(new Request(endpoint, { headers: { authorization: 'Bearer ' + token } }));
  }
  assert.equal((await descriptor({ environment: 'preview' })).status, 403);
  assert.equal((await descriptor({ 'project_id': 'other' })).status, 403);
  assert.equal((await descriptor()).status, 404);
  t.after(() => { delete process.env.MANAGED_PLAY_REVIEW; });
  process.env.MANAGED_PLAY_REVIEW = identity + ':' + Date.now();
  const wrongBase = probe('review', 'absent');
  wrongBase.snapshot.play.live_build = 1700;
  ++attempt;
  await send(wrongBase, 409);
  for (const [apple, play, step] of [['review', 'absent', 'submit-play'], ['review', 'review', 'wait'],
    ['review', 'managed', 'wait'], ['ready', 'managed', 'wait'], ['ready', 'live', 'release-apple'], ['processing', 'live', 'wait'],
    ['live', 'live', 'web'], ['live', 'live', 'web']]) {
    if (inline && apple === 'processing') continue;
    ++attempt;
    if (data.releases[data.active]?.phase === 'submit-play' && !data.releases[data.active].probe) {
      process.env.STORE_REVIEW_WATCH = 'enabled';
      const bot = { 'event_name': 'repository_dispatch', 'actor_id': '371076044' };
      const result = await send({ rows: [], protocol: 'watch-v1' }, 200, 'ops', bot);
      assert.equal(result.requestReview, false);
      assert.deepEqual(result.watch, { identity, version, build, notes: store });
      const observation = { action: 'observation', identity, apple: 'ready', play: 'review' };
      await send(observation, 409, 'ops', { ...bot, 'run_id': '1043' });
      await send(observation, 409, 'ops', { ...bot, 'event_name': 'schedule' });
      assert.deepEqual(await send(observation, 200, 'ops', bot), { received: true, paused: false });
      await send(observation, 409, 'ops', bot);
      assert.equal(data.releases[data.active].phase, 'submit-play');
      assert.equal(publishes.length, 0);
      delete process.env.STORE_REVIEW_WATCH;
    }
    const current = (await send({ action: 'plan' })).candidate;
    assert.equal(current.identity, identity);
    assert.deepEqual(current.store, evidence.store);
    assert.equal((await send(offer)).ready, true);
    const reading = probe(apple, play);
    if (play === 'managed') {
      reading.snapshot.play.live_build = 1700;
      await send(reading, 409);
      reading.snapshot.play.live_build = null;
    }
    assert.equal((await send(reading)).step, step);
    if (inline && step === 'release-apple') {
      const confirm = (a, p) => ({ ...probe(a, p), action: 'confirm-public' });
      const live = confirm('live', 'live');
      await send(confirm('processing', 'live'), 409);
      await send(confirm('live', 'managed'), 409);
      await send({ ...live, identity: '0'.repeat(64) }, 409);
      await send({ ...live, snapshot: mismatch }, 409);
      await send(live, 403, 'ops');
      await send(live, 403, 'store-review');
      await send(live, 409, 'release', { 'run_id': '2233' });
      await send(live, 409, 'release', { 'run_attempt': String(attempt + 1) });
      await send(live, 409, 'release', { sha: from, 'workflow_sha': from });
      const original = structuredClone(data);
      for (const drift of [
        row => row.approvedAt++, row => row.rollout.at++, row => delete row.rollout,
        row => row.pausedAt = Date.now(), row => { row.publicCheck.at -= 600000; row.attemptedAt = row.publicCheck.at; },
        () => data.health.checked = [],
      ]) {
        drift(data.releases[data.active]);
        await send(live, 409);
        data = structuredClone(original);
      }
      assert.equal(publishes.length, 0);
      assert.equal((await send(live)).step, 'web');
      assert.deepEqual(publishes, [sha]);
      await send(live, 409);
      await send(probe('live', 'live'), 409);
      assert.equal(data.releases[data.active].publicCheck, undefined);
    }
    if (step === 'submit-play') delete process.env.MANAGED_PLAY_REVIEW;
    if (play === 'managed' && apple === 'ready') {
      const current = data.releases[data.active];
      assert.equal(current.status, 'pending');
      assert.equal((await send({ action: 'plan' })).candidate, null);
      assert.equal((await descriptor()).status, 404);
      assert.throws(() => releaseDecision(data, { action: 'approve', identity }, Date.now()));
      await change('Review both held builds', s =>
        releaseDecision(s, { action: 'approve', identity, rollout: current.rolloutRequest.challenge }, Date.now()));
    }
  }
  assert.deepEqual(publishes, [sha]);
  assert.equal((await descriptor({ 'owner_id': 'other' })).status, 403);
  policy['/rules/branches/release'].splice(2, 1);
  assert.equal((await descriptor()).status, 409);
  policy['/rules/branches/release'] = settings()['/rules/branches/release'];
  assert.equal((await (await descriptor()).json()).download, media);
  const consent = data.releases[data.active].rollout;
  delete data.releases[data.active].rollout;
  assert.equal((await descriptor()).status, 404);
  data.releases[data.active].rollout = consent;
  const record = { action: 'record', identity, files: { [records]: JSON.stringify({
    releases: [...ledger.releases, { version, build, sha, date: '2026-12-21', channel: 'public', 'previous_sha': from,
      changelog: { store: evidence.store }, stores: { 'app_store': true, play: true, web: true } }],
  }) } };
  await send(record, 409);
  site = sha;
  assert.equal((await send(record)).number, 9);
  assert.equal(data.requests[9].status, 'authorized');
  assert.equal(data.releases[data.active].phase, 'record');
  assert.equal((await send(record)).number, 9);
  assert.equal(log.filter(v => v === 'POST /pulls').length, 1);
  assert.equal((await send({ action: 'plan' })).candidate.recordDate, '2026-12-21');
  // Retry before and after the write, with and without another move of main.
  let revision = 0;
  const moveMain = () => {
    main = (++revision).toString(16).padStart(40, '1');
    pull.base.sha = main;
    commit = main.replace(/^1/, '2');
  };
  const altered = { ...pending, releases: [...pending.releases.slice(0, -1), { ...pending.releases.at(-1), day: 999 }] };
  for (const point of ['before', 'after']) for (const again of [false, true]) {
    const previous = branch;
    moveMain();
    const conflict = async () => {
      const expected = branch;
      const attempts = moves.length;
      branch = other;
      await send(record, 409);
      assert.equal(branch, other);
      assert.equal(moves.length, attempts);
      branch = expected;
    };
    await conflict();
    await send({ ...record, files: { [records]: JSON.stringify(altered) } }, 409);
    await send({ ...record, files: { ...record.files, 'releases/changelog/pending.json': '{}' } }, 409);
    failure = 'before';
    await send(record, 503);
    await send(record, 503);
    await conflict();
    failure = 'race';
    await send(record, 409);
    assert.equal(branch, other);
    branch = previous;
    failure = 'malformed';
    await send(record, 409);
    failure = 'error';
    await send(record, 409);
    assert.equal(branch, previous);
    if (point === 'after') {
      failure = 'after';
      await send(record, 503);
      assert.equal(branch, commit);
      await conflict();
    }
    const actual = branch;
    if (again) moveMain();
    const attempts = moves.length;
    failure = undefined;
    assert.equal((await send(record)).number, 9);
    assert.deepEqual(moves.slice(attempts), actual === commit ? [] : [actual]);
    assert.equal(branch, commit);
    assert.equal(data.releases[data.active].recordUpdatingFrom, undefined);
    assert.equal(data.requests[9].status, 'authorized');
    branch = previous;
    await send(record, 409);
    branch = commit;
  }
  assert.equal(log.filter(v => v === 'POST /pulls').length, 1);
  ledger = altered;
  await send({ ...record, files: {} }, 409);
  ledger = pending;
  assert.equal((await send({ ...record, files: {} })).step, 'complete');
  assert.equal((await send({ action: 'plan' })).candidate, null);
  assert.equal(data.last.sha, sha);
  assert.equal(data.last.purchases, false);
  assert(data.firstRelease);
  assert.equal(data.active, undefined);
  assert.deepEqual(unknown, []);
});
