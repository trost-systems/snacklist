import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import test from 'node:test';
import {
  confirm, context, identity, message, offer, owner, publicKey, receipt, repoId, target, workflow,
} from './receipt.mjs';
import { authorize, eligible, protectedTrunk } from './trust.mjs';
import { deliver } from './service.mjs';

const main = 'a'.repeat(40);
const head = 'b'.repeat(40);
const tree = 'c'.repeat(40);
const merge = 'd'.repeat(40);
const bot = 341616691;
const dependabot = 49699333;
const number = 10;
const repo = { id: repoId };
const branch = 't3/work';
const activityPath = '/activity?per_page=100';
const zero = '0'.repeat(40);
const mergeRef = '/git/ref/pull/10/merge';
const comparePath = (base, tip, page = 1) => '/compare/' + base + '...' + tip + '?per_page=100&page=' + page;
const id = 100;
const job = { sha: merge, id, attempt: 1, event: 'pull_request' };

function comparison(base, revisions, common = base) {
  return {
    'base_commit': { sha: base }, 'merge_base_commit': { sha: common },
    status: common === base ? 'ahead' : 'diverged',
    'total_commits': revisions.length,
    commits: revisions.map(sha => ({ sha, commit: { tree: { sha: tree } } })),
  };
}

function fixture(event = 'pull_request') {
  const pull = event === 'pull_request';
  const sha = pull ? merge : main;
  const pr = { number, user: { id: owner, login: 'peter-trost' }, base: { repo, ref: 'main', sha: main },
    head: { repo, ref: branch, sha: head }, draft: false, state: 'open', labels: [], commits: 1, 'merge_commit_sha': merge };
  const run = { id, 'workflow_id': workflow, path: '.github/workflows/ci.yml', 'run_attempt': 1,
    actor: { id: owner }, 'head_sha': pull ? head : main, status: 'in_progress', event,
    'head_branch': pull ? branch : 'main', repository: repo, 'head_repository': repo,
    'pull_requests': pull ? [{ number, head: { ref: branch, sha: head }, base: { ref: 'main', sha: main } }] : [] };
  const broker = { 'run_id': id, 'run_attempt': 1, status: 'in_progress', name: 'mac', 'head_sha': run.head_sha,
    labels: ['ubuntu-24.04'], steps: [{ name: 'Offer native CI ' + sha, status: 'in_progress' }] };
  const jobs = { 'total_count': 1, jobs: [broker] };
  const checks = [{ context: 'ci-ok', 'integration_id': 15368 }];
  const trunk = { name: 'main', protected: true, commit: { sha: main } };
  const rules = [
    { type: 'required_status_checks', 'ruleset_id': 29980917, parameters: {
      'required_status_checks': checks, 'strict_required_status_checks_policy': false,
    } },
    { type: 'deletion', 'ruleset_id': 29973576 },
    { type: 'non_fast_forward', 'ruleset_id': 29973576 },
    { type: 'pull_request', 'ruleset_id': 29973576, parameters: { 'required_approving_review_count': 0 } },
  ];
  const tip = { sha, tree: { sha: tree }, parents: pull ? [{ sha: main }, { sha: head }] : [{ sha: 'e'.repeat(40) }] };
  const ref = { ref: 'refs/heads/' + branch, object: { sha: head, type: 'commit' } };
  const activity = [
    { ref: ref.ref, 'activity_type': 'branch_creation', before: zero, after: head, actor: { id: owner, login: 'peter-trost' } },
    { ref: 'refs/heads/main', 'activity_type': 'branch_creation', before: zero, after: main, actor: { id: owner } },
  ];
  const api = new Map([
    ['/actions/runs/100', run], ['/actions/runs/100/attempts/1/jobs?per_page=100', jobs],
    ['/branches/main', trunk], ['/rules/branches/main?per_page=100', rules], ['/git/commits/' + sha, tip],
  ]);
  if (pull) {
    api.set('/pulls/10', pr);
    api.set('/git/ref/heads/' + branch, ref);
    api.set(activityPath, activity);
    api.set('/git/commits/' + head, { sha: head, tree: { sha: tree }, parents: [{ sha: main }] });
    api.set(comparePath(main, head), comparison(main, [head]));
  }
  const inspect = () => authorize(id, (path, options) => {
    assert.ok(api.has(path), 'unexpected read ' + path);
    if (path === activityPath) assert.equal(options?.paginate, true);
    return api.get(path);
  });
  return { api, inspect, pr, run, broker, trunk, checks, rules, tip, ref, activity, jobs };
}

test('main needs the Actions ci-ok check and protection against deletion and force pushes', () => {
  const { trunk, rules } = fixture();
  assert.equal(protectedTrunk(trunk, rules), true);
  assert.equal(protectedTrunk(trunk, rules.slice(0, 3)), true);
  for (const type of ['required_status_checks', 'deletion', 'non_fast_forward']) {
    assert.equal(protectedTrunk(trunk, rules.filter(r => r.type !== type)), false, type);
  }
  for (const malformed of [undefined, {}, [null], [{ type: 'required_status_checks' }, ...rules.slice(1)]]) {
    assert.equal(protectedTrunk(trunk, malformed), false);
  }
});

function retry() {
  const f = fixture();
  const common = { 'run_id': id, 'run_attempt': 1, 'head_sha': head, status: 'completed', conclusion: 'success' };
  const jobs = ['changes', 'lint', 'android', 'ios', 'ios-storekit', 'ci-ok', 'mac']
    .map((name, i) => ({ ...common, name, id: i + 1 }));
  const message = 'The job was not acquired by Runner of type hosted even after multiple attempts';
  const annotation = { 'annotation_level': 'failure', message };
  for (const j of jobs.slice(3, 5)) {
    Object.assign(j, { conclusion: 'cancelled', labels: ['xcode-27'], 'runner_id': 0, steps: [] });
    f.api.set('/check-runs/' + j.id + '/annotations?per_page=100', [annotation]);
  }
  jobs[5].conclusion = 'failure';
  const step = { name: 'Offer native CI ' + merge, conclusion: 'success' };
  Object.assign(jobs[6], { labels: ['ubuntu-24.04'], steps: [step] });
  f.api.set('/actions/runs/100/attempts/1/jobs?per_page=100', { 'total_count': jobs.length, jobs });
  f.api.set('/actions/runs/100/attempts/2/jobs?per_page=100', f.jobs);
  f.run.triggering_actor = { id: 41898282 };
  f.run.run_attempt = f.broker.run_attempt = 2;
  return { ...f, prior: jobs, annotation, step };
}

test('a second PR offer needs fresh push evidence and two confirmed unassigned hosted jobs', async () => {
  const f = retry();
  assert.deepEqual(await f.inspect(), { ...job, attempt: 2, number, tree });
  f.run.triggering_actor.id = owner;
  assert.ok(await f.inspect());
  for (const change of [
    g => g.run.triggering_actor.id = 1, g => g.run.run_attempt++, g => g.broker.run_attempt--,
    g => g.prior[3].conclusion = 'success', g => g.prior[4].steps.push({ name: 'test' }),
    g => g.prior[3].runner_id++, g => g.prior[1].conclusion = 'failure', g => g.prior[2].head_sha = main,
    g => g.prior.pop(), g => g.annotation.message = 'cancelled', g => g.step.name = 'Offer native CI ' + main,
    g => g.step.conclusion = 'skipped', g => g.activity[0].actor.id = 1,
  ]) {
    const wrong = retry();
    change(wrong);
    assert.equal(await wrong.inspect(), undefined, String(change));
  }
});

for (const event of ['push', 'schedule', 'workflow_dispatch']) {
  test(event + ' trusts only the current protected main tree without looking up a PR', async () => {
    const f = fixture(event);
    if (event === 'push') f.run.actor.id = 123;
    assert.deepEqual(await f.inspect(), { ...job, event, tree, sha: main });
    for (const mutate of [
      g => g.trunk.commit.sha = head, g => g.trunk.protected = false,
      g => g.rules.splice(1, 1), g => g.run.head_branch = branch,
      g => g.run.head_sha = g.broker.head_sha = head,
      g => g.broker.steps[0].name = 'Offer native CI ' + head,
      g => g.tip.sha = head, g => delete g.tip.tree,
    ]) {
      const wrong = fixture(event);
      mutate(wrong);
      assert.equal(await wrong.inspect(), undefined, String(mutate));
    }
  });
}

test('only the owner can dispatch, and a merge group cannot be offered or signed', async () => {
  const manual = fixture('workflow_dispatch');
  manual.run.actor.id = bot;
  assert.equal(await manual.inspect(), undefined);
  const f = fixture('merge_group');
  for (const branch of ['gh-readonly-queue/main/pr-10-' + main, 'main']) {
    f.run.head_branch = branch;
    assert.equal(eligible(f.run), false);
    assert.equal(await f.inspect(), undefined);
  }
  assert.throws(() => message({ ...job, event: 'merge_group' }, 'pending'), /Invalid native CI identity/);
});

for (const [reason, change] of Object.entries({
  'foreign workflow': f => f.run.workflow_id++,
  'altered path': f => f.run.path = 'build.yml',
  'other repository': f => f.run.repository = { id: 1 },
  'fork run': f => f.run.head_repository = { id: 1 },
  'fork PR from a trusted account': f => f.pr.head.repo = { id: 1 },
  'wrong base repository': f => f.pr.base.repo = { id: 1 },
  'third-party actor': f => f.run.actor.id = 1,
  'Dependabot actor': f => f.run.actor.id = dependabot,
  'Dependabot PR': f => f.pr.user = { id: dependabot, login: 'dependabot[bot]' },
  'matching login with the wrong ID': f => f.pr.user.id = 1,
  'bot login with the wrong ID': f => f.pr.user = { id: 1, login: 'petertrost-bot' },
  'missing author ID': f => delete f.pr.user.id,
  'non-numeric identity': f => f.pr.user.id = String(owner),
  'PR target': f => f.run.event = 'pull_request_target',
  'manual rerun': f => f.run.run_attempt++,
  'cancelled': f => f.run.status = 'completed',
  'stale job': f => f.broker.run_id++,
  'truncated jobs': f => f.jobs.total_count++,
  'unknown runner': f => f.broker.labels = ['self-hosted'],
  'stale offer': f => f.broker.steps[0].status = 'completed',
  'malformed offer': f => f.broker.steps[0].name += ' unsafe',
  'multiple offers': f => f.broker.steps.push(f.broker.steps[0]),
  'unprotected trunk': f => f.trunk.protected = false,
  'wrong provider': f => f.checks[0].integration_id++,
  'missing ci-ok': f => f.checks.shift(),
  'incorrect status name': f => f.checks[0].context = 'other',
  'wrong protected branch': f => f.trunk.name = 'other',
  'invalid trunk revision': f => f.trunk.commit.sha = 'invalid',
  'retargeted PR': f => f.pr.base.ref = 'other',
  'stack layer': f => f.pr.stack = { number: 42 },
  'held': f => f.pr.labels.push({ name: 'do-not-merge' }),
  'draft': f => f.pr.draft = true,
  'closed': f => f.pr.state = 'closed',
  'moved branch': f => f.pr.head.sha = main,
  'additional parent': f => f.tip.parents.push({ sha: head }),
})) test('rejects ' + reason, async () => {
  const f = fixture();
  change(f);
  assert.equal(await f.inspect(), undefined);
});

test('a regenerated merge ref remains valid after main advances, but a moved branch does not', async () => {
  const f = fixture();
  const newer = 'f'.repeat(40);
  f.trunk.commit.sha = newer;
  f.pr.base.sha = newer;
  f.pr.merge_commit_sha = 'e'.repeat(40);
  f.api.set('/compare/' + main + '...' + newer, { status: 'ahead' });
  assert.deepEqual(await f.inspect(), { ...job, number, tree });
  f.pr.head.sha = newer;
  f.api.get('/git/ref/heads/' + branch).object.sha = newer;
  assert.equal(await f.inspect(), undefined);
});

test('a base already included in the PR head must produce exactly the head tree', async () => {
  const f = fixture();
  f.tip.tree.sha = '1'.repeat(40);
  assert.equal(await f.inspect(), undefined);
  f.pr.merge_commit_sha = '2'.repeat(40);
  assert.equal(await f.inspect(), undefined);
});

test('divergent parents need an independent GitHub merge with the same parents and tree', async () => {
  const f = fixture();
  const generated = '1'.repeat(40);
  const old = '2'.repeat(40);
  const mergedTree = '3'.repeat(40);
  f.api.set(comparePath(main, head), comparison(main, [head], old));
  f.api.get('/git/commits/' + head).parents[0].sha = old;
  f.api.set(mergeRef, { ref: 'refs/pull/10/merge', object: { type: 'commit', sha: generated } });
  f.pr.merge_commit_sha = generated;
  f.tip.tree.sha = mergedTree;
  const canonical = { ...structuredClone(f.tip), sha: generated };
  f.api.set('/git/commits/' + generated, canonical);
  assert.deepEqual(await f.inspect(), { ...job, number, tree: mergedTree });
  f.tip.tree.sha = tree;
  assert.equal(await f.inspect(), undefined);
  f.tip.tree.sha = mergedTree;
  canonical.parents[0].sha = old;
  assert.equal(await f.inspect(), undefined);
  canonical.parents[0].sha = main;
  canonical.parents[1].sha = old;
  assert.equal(await f.inspect(), undefined);
  canonical.parents[1].sha = head;
  f.api.get(mergeRef).ref = 'refs/pull/11/merge';
  assert.equal(await f.inspect(), undefined);
  f.api.set(mergeRef, undefined);
  assert.equal(await f.inspect(), undefined);
});

test('missing refs deny authorization while transient API failures propagate', async () => {
  const newer = 'f'.repeat(40);
  const ancestry = '/compare/' + main + '...' + newer;
  for (const path of [activityPath, '/git/ref/heads/' + branch, ancestry, comparePath(main, head), mergeRef]) {
    const f = fixture();
    f.trunk.commit.sha = newer;
    f.api.set(ancestry, { status: 'ahead' });
    if (path === mergeRef) f.api.set(comparePath(main, head), comparison(main, [head], '2'.repeat(40)));
    const inspect = error => authorize(id, requested => {
      if (requested === path) throw error;
      assert.ok(f.api.has(requested), 'unexpected read ' + requested);
      return f.api.get(requested);
    });
    for (const error of [{ status: 404 }, { stderr: 'gh: Not Found (HTTP 404)\n' }]) {
      assert.equal(await inspect(error), undefined);
    }
    for (const error of [{ status: 503 }, { status: 403 }, new Error('network error')]) {
      await assert.rejects(inspect(error), rejected => rejected === error);
    }
  }
});

test('trusted authors and pushers can mix across pushes, including rebases and multi-commit pushes', async () => {
  for (const [id, login] of [[owner, 'peter-trost'], [bot, 'petertrost-bot']]) {
    const f = fixture();
    f.pr.user = { id, login };
    f.run.actor.id = id;
    const revisions = ['1', '2', '3', '4', '5', '6'].map(c => c.repeat(40)).concat(head);
    f.pr.commits = revisions.length;
    f.api.set(comparePath(main, head), comparison(main, revisions));
    f.activity[0].actor.id = id;
    assert.deepEqual(await f.inspect(), { ...job, number, tree });
    const first = '1'.repeat(40);
    f.activity[0].after = first;
    f.activity.unshift({ ref: f.ref.ref, 'activity_type': 'force_push', before: first, after: head, actor: { id: bot } });
    assert.deepEqual(await f.inspect(), { ...job, number, tree });
    f.activity[0].actor.id = 1;
    assert.equal(await f.inspect(), undefined);
  }
});

test('a long branch history must reach creation and check earlier activity beyond the first page', async () => {
  const f = fixture();
  const [creation, initial] = f.activity.splice(0);
  for (let i = 1; i <= 100; i++) {
    const before = i.toString(16).padStart(40, '0');
    f.activity.push({ ref: f.ref.ref, 'activity_type': 'push', before, after: creation.after, actor: { id: owner } });
    creation.after = before;
  }
  f.activity.push(creation, initial);
  assert.ok(await f.inspect());
  f.activity.splice(-1, 0, { ref: f.ref.ref, 'activity_type': 'branch_deletion', before: head,
    after: zero, actor: { id: owner } });
  assert.equal(await f.inspect(), undefined);
  f.activity.splice(-2, 1);
  creation.actor.id = 1;
  assert.equal(await f.inspect(), undefined);
  f.activity.length = 100;
  assert.equal(await f.inspect(), undefined);
});

test('restoring a deleted branch cannot erase the original pusher or a gap in its history', async () => {
  for (const offered of [head, merge]) {
    const f = fixture();
    f.broker.steps[0].name = 'Offer native CI ' + offered;
    const first = '1'.repeat(40);
    const previous = { ...f.activity[0], after: first, actor: { id: bot } };
    const push = { ref: f.ref.ref, 'activity_type': 'push', before: first, after: head, actor: { id: dependabot } };
    const deletion = { ref: f.ref.ref, 'activity_type': 'branch_deletion', before: head, after: zero, actor: { id: owner } };
    f.activity.splice(1, 0, deletion, push, previous);
    assert.equal(await f.inspect(), undefined);
    push.actor.id = owner;
    assert.ok(await f.inspect());
    deletion.before = first;
    assert.equal(await f.inspect(), undefined);
    deletion.before = head;
    f.activity.splice(3, 1);
    assert.equal(await f.inspect(), undefined);
  }
});

test('a new trusted branch cannot import an untrusted tip or an interior commit from another ref', async () => {
  const f = fixture();
  const shared = '1'.repeat(40);
  const other = '2'.repeat(40);
  const origin = { ...f.activity[0], ref: 'refs/heads/dependabot/update', after: head, actor: { id: dependabot } };
  f.activity.splice(1, 0, origin);
  assert.equal(await f.inspect(), undefined);
  f.pr.commits = 2;
  f.api.set(comparePath(main, head), comparison(main, [shared, head]));
  origin.after = shared;
  assert.equal(await f.inspect(), undefined);
  origin.after = other;
  f.api.set(comparePath(main, other), comparison(main, [shared, other]));
  assert.equal(await f.inspect(), undefined);
  f.api.set(comparePath(main, other), comparison(main, [other]));
  assert.ok(await f.inspect());
  f.api.set(comparePath(main, other), undefined);
  assert.equal(await f.inspect(), undefined);
  origin.actor.id = bot;
  origin.after = shared;
  assert.ok(await f.inspect());
});

for (const [kind, offered] of [['direct head', head], ['merge', merge]]) {
  for (const rewrite of ['force push', 'branch recreation']) {
    test(`a ${kind} offer cannot reuse untrusted commits removed from main by a ${rewrite}`, async () => {
      const shared = '1'.repeat(40);
      const other = '2'.repeat(40);
      // The old main tip can be the PR head, an earlier PR commit, or
      // a different tip with the same untrusted commit below both tips.
      for (const removed of [head, shared, other]) {
        const f = fixture();
        f.broker.steps[0].name = 'Offer native CI ' + offered;
        f.pr.commits = 2;
        f.api.set(comparePath(main, head), comparison(main, [shared, head]));
        f.api.set(comparePath(main, other), comparison(main, [shared, other]));
        const initial = f.activity[1];
        const push = { ...initial, 'activity_type': 'push', before: main, after: removed, actor: { id: dependabot } };
        const restore = rewrite === 'force push'
          ? [{ ...initial, 'activity_type': 'force_push', before: removed }]
          : [{ ...initial }, { ...initial, 'activity_type': 'branch_deletion', before: removed, after: zero }];
        f.activity.splice(1, 0, ...restore, push);
        assert.equal(await f.inspect(), undefined, removed);
        push.actor.id = bot;
        assert.deepEqual(await f.inspect(), { ...job, sha: offered, number, tree });
      }
    });
  }
}

test('ordinary fast-forward pushes to main preserve trust and require a continuous history', async () => {
  const f = fixture();
  const first = '1'.repeat(40);
  const next = '2'.repeat(40);
  const initial = f.activity[1];
  initial.after = first;
  f.activity.splice(1, 0,
    { ...initial, 'activity_type': 'push', before: next, after: main, actor: { id: bot } },
    { ...initial, 'activity_type': 'push', before: first, after: next },
  );
  assert.ok(await f.inspect());
  f.activity[2].actor = { id: dependabot };
  f.api.set(comparePath(main, next), { ...comparison(main, [], next), status: 'behind' });
  assert.ok(await f.inspect());
  f.activity.splice(2, 1);
  assert.equal(await f.inspect(), undefined);
});

test('a later copy and old protected main commits do not taint a trusted creation', async () => {
  const f = fixture();
  const old = '1'.repeat(40);
  const origin = { ...f.activity[0], ref: 'refs/heads/another', after: old, actor: { id: dependabot } };
  f.activity.splice(1, 0, origin);
  f.api.set(comparePath(main, old), { ...comparison(main, [], old), status: 'behind' });
  assert.ok(await f.inspect());
  f.activity.unshift({ ...origin, 'activity_type': 'push', before: old, after: head });
  assert.ok(await f.inspect());
  f.activity.splice(1, 1);
  assert.equal(await f.inspect(), undefined);
});

test('branch creation alone and incomplete commit comparisons cannot establish provenance', async () => {
  const f = fixture();
  const initial = f.activity.pop();
  assert.equal(await f.inspect(), undefined);
  f.activity.push(initial);
  f.pr.commits = 2;
  assert.equal(await f.inspect(), undefined);
  const first = '1'.repeat(40);
  const page = comparison(main, [first]);
  page.total_commits = 2;
  f.api.set(comparePath(main, head), page);
  f.api.set(comparePath(main, head, 2), undefined);
  assert.equal(await f.inspect(), undefined);
  f.api.set(comparePath(main, head, 2), page);
  assert.equal(await f.inspect(), undefined);
  const last = comparison(main, [head]);
  last.total_commits = 2;
  f.api.set(comparePath(main, head, 2), last);
  assert.ok(await f.inspect());
  last.total_commits++;
  assert.equal(await f.inspect(), undefined);
});

test('each push to the live PR branch needs a trusted numeric actor and a complete ref history', async () => {
  const f = fixture();
  const first = '1'.repeat(40);
  const second = '2'.repeat(40);
  f.activity[0].after = first;
  f.activity.unshift(
    { ref: f.ref.ref, 'activity_type': 'push', before: second, after: head, actor: { id: owner } },
    { ref: f.ref.ref, 'activity_type': 'push', before: first, after: second, actor: { id: bot } },
  );
  assert.ok(await f.inspect());
  for (const change of [
    rows => rows[0].actor.id = 1, rows => rows[1].actor.id = dependabot,
    rows => rows[2].actor.id = 1, rows => rows[1].actor = null,
    rows => rows[1].actor = { login: 'peter-trost' }, rows => rows[2].before = main,
    rows => rows[0].after = main, rows => rows[1].ref = 'refs/heads/another',
    rows => rows[1].activity_type = 'branch_deletion', rows => rows[1].before = 'malformed',
    rows => rows.splice(1, 1), rows => rows.pop(), rows => rows.length = 0,
  ]) {
    const rows = structuredClone(f.activity);
    change(rows);
    f.api.set(activityPath, rows);
    assert.equal(await f.inspect(), undefined, String(change));
  }
  f.api.set(activityPath, undefined);
  assert.equal(await f.inspect(), undefined);
});

test('merge base must be an ancestor of live main and head must match the live branch', async () => {
  const base = 'e'.repeat(40);
  const path = '/compare/' + base + '...' + main;
  const f = fixture();
  f.tip.parents[0].sha = base;
  f.pr.base.sha = base;
  f.api.set(path, { status: 'ahead' });
  f.api.set(comparePath(base, head), comparison(base, [head]));
  assert.ok(await f.inspect());
  for (const status of ['behind', 'diverged']) {
    f.api.set(path, { status });
    assert.equal(await f.inspect(), undefined);
  }
  for (const change of [
    g => g.tip.parents[1].sha = main,
    g => g.api.set('/git/ref/heads/' + branch, undefined),
    g => g.api.get('/git/ref/heads/' + branch).object.sha = main,
    g => g.api.get('/git/ref/heads/' + branch).ref = 'refs/heads/other',
    g => delete g.api.get('/git/ref/heads/' + branch).object.type,
    g => g.pr.head.repo = null,
  ]) {
    const wrong = fixture();
    change(wrong);
    assert.equal(await wrong.inspect(), undefined);
  }
});

test('accepts an offered direct PR head and binds its tree', async () => {
  const f = fixture();
  f.broker.steps[0].name = 'Offer native CI ' + head;
  assert.deepEqual(await f.inspect(), { ...job, sha: head, number, tree });
  f.activity[0].actor.id = dependabot;
  assert.equal(await f.inspect(), undefined);
});

const keys = generateKeyPairSync('ed25519');
const key = publicKey(keys.publicKey.export({ type: 'spki', format: 'der' }).toString('base64url'));
const signed = (state, signer = keys.privateKey) => {
  const signature = sign(null, message(job, state), signer).toString('base64url');
  return { creator: { id: owner }, context: context(job), state, 'target_url': target(job) + signature };
};

test('a lost status response reads back the matching receipt, without replacing a conflicting result', async () => {
  const offline = () => Promise.reject(new Error('timeout'));
  for (const state of ['pending', 'success', 'failure', 'error']) {
    const result = signed(state);
    let writes = 0;
    await deliver(job, key, state, () => { writes++; return offline(); }, () => [result]);
    assert.equal(writes, 1);
    writes = 0;
    await deliver(job, key, state, () => ++writes === 1 ? offline() : Promise.resolve(result),
      () => state === 'pending' ? [] : [signed('pending')]);
    assert.equal(writes, 2);
  }
  let writes = 0;
  await assert.rejects(deliver(job, key, 'success', () => { writes++; return offline(); },
    () => [signed('failure'), signed('pending')]), /Missing receipt/);
  assert.equal(writes, 1);
  await assert.rejects(deliver(job, key, 'success', offline, () => [signed('pending')]), /Missing receipt/);
  await assert.rejects(deliver(job, key, 'success', offline, () => [{ ...signed('success'), creator: { id: 1 } }]));
});

test('each result is bound to the signer, gates, event, exact SHA, run, state and attempt', () => {
  const success = signed('success');
  const { signature } = receipt([success], job, key);
  confirm(job, key, signature);
  for (const changed of [{ id: 2 }, { event: 'schedule' }, { sha: main }, { attempt: 2 }]) {
    assert.throws(() => confirm({ ...job, ...changed }, key, signature));
  }
  for (const wrong of [signed('success', generateKeyPairSync('ed25519').privateKey),
    { ...success, creator: { id: 1 } }, { ...success, context: 'ci-ok' }, { ...signed('pending'), state: 'success' },
    { ...success, 'target_url': success.target_url + 'x' }]) assert.equal(receipt([wrong], job, key), undefined);
  assert.throws(() => publicKey(''));
  assert.throws(() => identity({ GITHUB_REPOSITORY: 'some/fork' }));
});

test('a fresh second attempt cannot claim or finish using a first attempt status', async () => {
  const env = { GITHUB_REPOSITORY: 'trost-systems/snacklist', GITHUB_REPOSITORY_ID: String(repoId),
    GITHUB_SHA: merge, GITHUB_EVENT_NAME: 'pull_request', GITHUB_RUN_ID: String(id), GITHUB_RUN_ATTEMPT: '2' };
  const next = identity(env);
  assert.deepEqual(next, { ...job, attempt: 2 });
  assert.throws(() => identity({ ...env, GITHUB_RUN_ATTEMPT: '3' }));
  assert.throws(() => identity({ ...env, GITHUB_EVENT_NAME: 'push' }));
  let ms = 0;
  const old = signed('success');
  assert.equal(await offer(next, key, () => Promise.resolve([old]), () => ms, n => { ms += n; }), undefined);
  assert.equal(ms, 2 * 60000);
  const proof = sign(null, message(next, 'success'), keys.privateKey).toString('base64url');
  const row = { ...old, context: context(next), 'target_url': target(next) + proof };
  assert.equal(receipt([row], job, key), undefined);
  confirm(next, key, receipt([old, row], next, key).signature);
  assert.throws(() => confirm(job, key, proof));
});

test('no signed claim or an unavailable Mac selects hosted, a real failure stays red', async () => {
  const run = read => {
    let ms = 0;
    return offer(job, key, read, () => ms, n => { ms += n; });
  };
  assert.equal(await run(() => Promise.resolve([])), undefined);
  assert.equal(await run(() => Promise.reject(new Error('offline'))), undefined);
  assert.equal(await run(() => Promise.resolve([signed('error')])), undefined);
  await assert.rejects(run(() => Promise.resolve([signed('failure')])), /failed/);
  await assert.rejects(run(() => Promise.resolve([signed('pending')])), /Missing final/);
  const responses = [[signed('pending')], [signed('success')]];
  confirm(job, key, await run(() => Promise.resolve(responses.shift())));
});

test('a late Mac claim still gets the full test window', async () => {
  let ms = 0;
  const result = await offer(job, key, () => {
    if (ms < 9 * 60000) return Promise.resolve([]);
    return Promise.resolve([signed(ms < 64 * 60000 ? 'pending' : 'success')]);
  }, () => ms, n => { ms += n; });
  confirm(job, key, result);
  assert.equal(ms, 64 * 60000);
  for (const [event, minutes] of [['pull_request', 10], ['push', 2]]) {
    ms = 0;
    assert.equal(await offer({ ...job, event }, key, () => Promise.resolve([]), () => ms, n => { ms += n; }), undefined);
    assert.equal(ms, minutes * 60000);
  }
});
