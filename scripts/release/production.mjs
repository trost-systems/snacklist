// Production is a reconciler. Each invocation verifies an independently
// recorded candidate, reads both stores and may take ONE store action.
import process from 'node:process';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, cpSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { isDeepStrictEqual } from 'node:util';
import { gateOf, loadGates, loadPending } from './changelog.mjs';
import { smoke } from './web.mjs';
import { github, publishWeb } from './candidate.mjs';
import { setPlayReservation } from './play-reservation.mjs';

const json = file => JSON.parse(readFileSync(file, 'utf8'));
const write = (file, value) => writeFileSync(file, JSON.stringify(value), { mode: 0o600 });
const env = process.env;
const dir = name => join(env.RUNNER_TEMP, name);
const assert = (ok, explanation) => { if (!ok) throw new Error(explanation); };
const note = message => {
  console.log(message);
  if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, message + '\n\n');
};
const output = (key, value) => appendFileSync(env.GITHUB_OUTPUT, key + '=' + value + '\n');

function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8' }).trim();
}
function run(file, ...args) {
  // Commit messages and changelog notes are data. Never print them as workflow commands.
  try { execFileSync(process.execPath, ['scripts/release/' + file + '.mjs', ...args], { stdio: 'pipe' }); }
  catch { throw new Error('Public ' + file + ' validation failed. Run the same command locally to inspect the draft.'); }
}
const draftDigest = draft => createHash('sha256').update(JSON.stringify(draft)).digest('hex');

// A store review can outlive a change to flags or the pending queue. Replay
// only those two data files, never old code, a public ledger or a manual
// override. Require the exact digest of the previously qualified draft.
function releaseDraft(c, root, tmp, draftFile) {
  if (existsSync(draftFile)) return json(draftFile);
  const generate = (source, out) => {
    run('changelog', 'draft', '--version', c.version, '--sha', c.sha,
      '--record', join(source, 'releases.json'), '--out', out);
    return json(out);
  };
  if (!c.identity) return generate(root, draftFile);
  try {
    const current = generate(root, draftFile);
    if (draftDigest(current) === c.notes) return current;
  } catch {
    // A retired flag can prevent the current checkout from drafting at all.
  }
  const paths = ['releases/flags.json', 'releases/changelog/pending.json'];
  // A queued build may first qualify *after* its predecessor's record lands.
  const revisions = git('log', '--first-parent', '--format=%P', c.sha + '..HEAD', '--', ...paths)
    .split('\n').filter(Boolean).map(parents => parents.split(' ')[0]);
  for (const rev of revisions) {
    const source = mkdtempSync(join(tmp, 'reviewed-'));
    cpSync(root, source, { recursive: true });
    writeFileSync(join(source, 'flags.json'), git('show', rev + ':' + paths[0]));
    const queue = git('ls-tree', '--name-only', rev, '--', paths[1]);
    writeFileSync(join(source, 'changelog/pending.json'), queue ? git('show', rev + ':' + paths[1]) : '{"items":[]}');
    let reviewed;
    try { reviewed = generate(source, join(source, 'replay.json')); }
    catch { continue; }
    if (draftDigest(reviewed) !== c.notes) continue;

    // Only the pending queue may differ in the scratch copy for record add.
    // Keep edits on main, drop retired flags and carry newly held notes
    // forward even if their gates are now open. record add independently
    // checks every public word and every existing pending item against main.
    const gates = loadGates(join(root, 'flags.json'));
    const previous = loadPending(join(source, 'changelog')).items;
    const pending = loadPending(join(root, 'changelog')).items;
    const sentence = item => JSON.stringify([item.de, item.en]);
    const published = new Set(Object.values(reviewed.items).flat().map(sentence));
    const seen = new Set([...previous, ...pending].map(sentence));
    const held = pending.filter(item => !published.has(sentence(item)));
    for (const item of reviewed.held) {
      if (seen.has(sentence(item)) || (item.flag && !Object.hasOwn(gates.flags, item.flag))) continue;
      gateOf(item, gates);
      held.push(item);
    }
    write(draftFile, { ...reviewed, held });
    return reviewed;
  }
  throw new Error('Cannot reproduce the qualified release notes. Check the original draft and store texts.');
}

export function compose(c, tmp) {
  assert(/^\d+\.\d+\.\d+$/.test(c.version) && Number.isSafeInteger(c.build) && /^[a-f0-9]{40}$/.test(c.sha),
    'Invalid release manifest');
  const root = mkdtempSync(join(tmp, 'record-'));
  cpSync('releases', root, { recursive: true });
  const file = join(root, 'releases.json');
  const base = json(file).releases.at(-1);
  git('merge-base', '--is-ancestor', base.sha, c.sha);
  git('merge-base', '--is-ancestor', c.sha, 'HEAD');
  const commits = git('rev-list', '--first-parent', '--reverse', base.sha + '..' + c.sha).split('\n');
  const draftFile = join(root, 'changelog', c.version + '.json');
  const draft = releaseDraft(c, root, tmp, draftFile);
  assert(draft.generated_from.sha === c.sha && draft.generated_from.previous_sha === base.sha,
    'The store text was prepared for another revision');
  const notes = draftDigest(draft);
  if (c.identity) assert(c.from === base.sha && notes === c.notes && isDeepStrictEqual(draft.store, c.store),
    'The qualified baseline, notes or store texts changed');
  // A protected retry after Berlin midnight must reproduce the bound ledger.
  run('record', 'add', '--file', file, '--main', 'HEAD', '--version', c.version,
    '--sha', c.sha, '--build', String(c.build), ...(c.recordDate ? ['--date', c.recordDate] : []));
  const changes = {};
  for (const name of ['releases.json', 'changelog/pending.json',
    'changelog/' + c.version + '.json', 'changelog/' + c.version + '.override.md']) {
    const read = path => existsSync(path) ? readFileSync(path, 'utf8') : null;
    const updated = read(join(root, name));
    if (updated !== read(join('releases', name))) changes['releases/' + name] = updated;
  }
  return { evidence: { from: base.sha, commits, notes, store: draft.store }, changes };
}

// Direct dispatch always runs the protected main controller. The dispatch
// selects a tested build, never code to execute.
const actions = ['health', 'submit', 'rollout', 'publish', 'reconcile'];
function directPlan() {
  const c = JSON.parse(env.DIRECT_CANDIDATE);
  assert(actions.includes(env.DIRECT_ACTION) && c.purchases === true && /^[a-f0-9]{40}$/.test(c.sha),
    'Invalid direct release selection');
  const base = json('releases/releases.json').releases.at(-1);
  const recorded = base.sha === c.sha && base.build === c.build && base.version === c.version;
  let store;
  let notes;
  if (recorded) {
    store = base.changelog.store;
    notes = draftDigest(base.changelog);
  } else {
    // The branch will run the install script at the candidate SHA.
    assert(git('show', c.sha + ':scripts/release/web.mjs').includes('async function asset(sha, name, timeout) {'),
      'This build predates direct web installation. Use a fresh matched Release.');
    const { evidence, changes } = compose(c, env.RUNNER_TEMP);
    assert(evidence.from === base.sha && evidence.commits.at(-1) === c.sha, 'Invalid public release range');
    ({ store, notes } = evidence);
    write(dir('changes.json'), changes);
  }
  const { checkedAt, ...build } = c;
  const identity = draftDigest({ build, from: base.sha, notes });
  // Fastlane compares this local digest again on every write.
  checkedSubmission({}, { step: 'submit-apple', store, identity });
  write(dir('candidate.json'), { ...build, checkedAt, store, notes, identity, recorded, from: base.sha });
  output('launch_prices', true);
  note('Checking ' + c.version + '+' + c.build + ' from Release ' + c.run + ', attempt ' + c.attempt + '.');
}

function freshHealth(c) {
  const age = Date.now() - c.checkedAt;
  assert(c.purchases === true && Number.isSafeInteger(c.checkedAt) && age >= 0 && age < 20 * 60000,
    'Missing or stale release health. Dispatch a fresh check.');
}

// A Play production edit may publish automatically after review. Submit it
// only while the matching Apple build is approved and held for manual release.
export function directOperation(action, c, base, apple, play) {
  assert(actions.includes(action) && c.purchases === true && c.from === base.sha &&
    (c.recorded || c.build > base.build), 'Invalid release baseline');
  // Only an explicit reconciliation can retire a withdrawn submission.
  // Fastlane reports a draft only after checking for an in-progress review.
  if (action === 'reconcile' && !c.recorded && play.state === 'absent' && play.live_build === base.build &&
      apple.live === base.version && apple.live_build === base.build &&
      (apple.state === 'draft' || (apple.state === 'blocked' &&
        ['DEVELOPER_REJECTED', 'REJECTED', 'superseded'].includes(apple.reason)))) return 'clear-reservation';
  assert(['draft', 'review', 'ready', 'processing', 'live'].includes(apple.state) &&
    ['absent', 'review', 'managed', 'live'].includes(play.state), 'Conflicting or unknown store state');
  const ios = apple.state === 'live' ? c : base;
  assert(apple.live === ios.version && apple.live_build === ios.build &&
    (play.live_build === (play.state === 'live' ? c.build : base.build) ||
      (play.live_build === null && ['review', 'managed'].includes(play.state))), 'Store baseline or build changed');
  if (c.recorded || apple.state === 'live') {
    publicCheck(c, apple, play);
    return c.recorded || action === 'health' || action === 'submit' ? 'verify' : 'web';
  }
  if (action === 'health') return 'wait';
  if (apple.state === 'draft') {
    assert(play.state === 'absent', 'Unexpected Play release before Apple review');
    return action === 'submit' ? 'submit-apple' : 'wait';
  }
  if (apple.state === 'ready') {
    if (play.state === 'absent') return 'submit-play';
    if (play.state === 'live' && action !== 'submit') return 'release-apple';
  }
  return 'wait';
}

export async function verifyRecorded(c, api, verify = smoke, action = 'reconcile') {
  if (['reconcile', 'rollout', 'publish'].includes(action)) await setPlayReservation(api, c, false);
  await verify(c.sha, c.version, c.build, c.startup);
}

async function directQualify() {
  const c = json(dir('candidate.json'));
  const apple = json(dir('apple.json'));
  const play = json(dir('play.json'));
  assert(env.QUALITY === 'passed', 'Missing release preflight');
  freshHealth(c);
  const operation = directOperation(env.DIRECT_ACTION, c, json('releases/releases.json').releases.at(-1), apple, play);
  note('Apple is ' + apple.state + ' and Google Play is ' + play.state + '. Next step is ' + operation + '.');
  if (play.state === 'managed') note('Play Console holds publication. Confirm the whole batch there before publishing.');
  if (operation === 'verify') {
    if (c.recorded) {
      await verifyRecorded(c, github(env.GH_TOKEN), smoke, env.DIRECT_ACTION);
    }
    return;
  }
  if (['submit-apple', 'submit-play', 'release-apple'].includes(operation)) {
    listingProof(c);
    output('grant', c.identity);
  }
  output('operation', operation);
}

async function reservation() {
  const c = json(dir('candidate.json'));
  const operation = env.RESERVATION_OPERATION;
  assert(['submit-apple', 'submit-play', 'clear-reservation'].includes(operation), 'Invalid reservation operation');
  await setPlayReservation(github(env.GH_TOKEN), c, operation !== 'clear-reservation');
  note(operation === 'clear-reservation' ? 'Released the Play internal hold for build ' + c.build + '.' :
    'Reserved Play internal for build ' + c.build + ' through store rollout.');
}

// Fastlane checks this same listing plan again before any edit.
export function listingProof(c) {
  const plan = json(new URL('../../app/fastlane/store-listing.json', import.meta.url));
  if (c.listing === undefined && (c.build !== plan.build || !c.identity)) return {};
  assert(typeof c.listing === 'string' && /^[a-f0-9]{64}$/.test(c.listing), 'Invalid store listing');
  assert(['version', 'build', 'run', 'attempt', 'sha'].every(key => c[key] === plan[key]) &&
    plan.sha256 === c.listing, 'Listing target changed');
  const proof = execFileSync('ruby', ['app/fastlane/listing_package.rb', 'check'], { encoding: 'utf8' }).trim();
  assert(proof === 'Verified listing ' + c.listing, 'Listing does not match approval');
  return { listing: c.listing };
}

export function checkedSubmission(c, result) {
  assert(['wait', 'submit-apple', 'submit-play'].includes(result.step), 'This job may only submit for review');
  if (result.step === 'wait') return null;
  assert(typeof result.identity === 'string' && /^[a-f0-9]{64}$/.test(result.identity) &&
    (c.identity === undefined || c.identity === result.identity), 'Unexpected review identity');
  for (const store of ['app_store', 'play']) {
    for (const language of ['de', 'en']) {
      const text = result.store?.[store]?.[language];
      assert(typeof text === 'string' && text.trim() && Array.from(text).length <= (store === 'play' ? 500 : 4000) &&
        (c.store === undefined || c.store?.[store]?.[language] === text), 'Missing or changed store text');
    }
  }
  return { ...c, identity: result.identity, store: result.store };
}

export function publicCheck(c, apple, play) {
  assert(typeof c.identity === 'string' && /^[a-f0-9]{64}$/.test(c.identity) &&
    typeof c.notes === 'string' && /^[a-f0-9]{64}$/.test(c.notes) &&
    typeof c.version === 'string' && /^\d+\.\d+\.\d+$/.test(c.version) && Number.isSafeInteger(c.build) && c.build > 0 &&
    apple?.state === 'live' && apple.live === c.version && apple.live_build === c.build &&
    play?.state === 'live' && play.live_build === c.build, 'Both stores must serve the approved build');
  listingProof(c);
}

function confirmPublic() {
  const c = json(dir('candidate.json'));
  freshHealth(c);
  publicCheck(c, json(dir('apple-public.json')), json(dir('play-public.json')));
  output('verified', 'true');
}

async function verifyWeb(c) {
  let live = false;
  for (let attempt = 0; attempt < 12; attempt++) {
    try { await smoke(c.sha, c.version, c.build, c.startup); live = true; break; }
    catch { if (attempt < 11) await delay(10000); }
  }
  assert(live, 'Production web is not verified. The record stays unchanged and the next run retries.');
}

// The site derives its update policy from the protected public ledger.
// Never write main directly, or overwrite another run's record branch.
async function proposeRecord(api, c, files, main) {
  const branch = 'release-record/' + c.version + '-' + c.build;
  const title = 'Record Snacklist ' + c.version + '+' + c.build;
  const last = JSON.parse(files['releases/releases.json']).releases.at(-1);
  assert(last.sha === c.sha && last.previous_sha === c.from && last.build === c.build &&
    last.version === c.version && last.channel === 'public' && last.stores.app_store === true &&
    last.stores.play === true && last.stores.web === true && isDeepStrictEqual(last.changelog.store, c.store),
  'Record differs from the verified release');
  const tree = Object.entries(files).map(([path, content]) => {
    assert(['releases/releases.json', 'releases/changelog/pending.json'].includes(path) ||
      (content === null && ['.json', '.override.md'].some(ext => path === 'releases/changelog/' + c.version + ext)),
    'Unexpected release record path');
    return { path, mode: '100644', type: 'blob', ...(content === null ? { sha: null } : { content }) };
  });
  const prs = await api('/pulls?state=open&base=main&head=trost-systems:' + encodeURIComponent(branch));
  const base = await api('/git/commits/' + main);
  const next = await api('/git/trees', 'POST', { base_tree: base.tree.sha, tree });
  const verifyPR = async pr => {
    assert(pr.head.repo.id === 1429864759, 'Unexpected release record repository');
    const head = await api('/git/commits/' + pr.head.sha);
    assert(head.tree.sha === next.sha && head.parents.length === 1 && head.parents[0].sha === main,
      'Release record PR already contains different changes');
    return pr.number;
  };
  assert(prs.length <= 1, 'Ambiguous release record PR');
  const body = 'Verified both stores and production web for ' + c.sha + '.\n\n## Changelog\n\nnone';
  if (prs.length) return { branch, sha: prs[0].head.sha, title, body, pr: await verifyPR(prs[0]) };
  const ref = 'refs/heads/' + branch;
  const existing = (await api('/git/matching-refs/heads/' + branch)).find(r => r.ref === ref);
  let sha;
  if (existing) {
    sha = existing.object.sha;
    const prior = await api('/git/commits/' + existing.object.sha);
    assert(prior.tree.sha === next.sha && prior.parents.length === 1 && prior.parents[0].sha === main,
      'Release record branch already contains different changes');
  } else {
    const commit = await api('/git/commits', 'POST', { message: title, tree: next.sha, parents: [main] });
    sha = commit.sha;
    await api('/git/refs', 'POST', { ref, sha });
  }
  const quote = value => "$'" + value.replaceAll('\\', '\\\\').replaceAll("'", "\\'").replaceAll('\n', '\\n') + "'";
  console.log('Open the release record PR as petertrost-bot to trigger CI:\n' +
    'gh pr create --repo trost-systems/snacklist --base main --head ' + quote(branch) +
    ' --title ' + quote(title) + ' --body ' + quote(body));
  return { branch, sha, title, body, pr: null };
}

export async function publishDirect(c, apple, play, files, main, api, verify = verifyWeb, stage = publishWeb) {
  freshHealth(c);
  publicCheck(c, apple, play);
  const release = async () => (await api('/git/ref/heads/release')).object.sha;
  const current = await release();
  assert(current === c.from || current === c.sha, 'Unexpected release branch tip');
  await stage(c, api);
  freshHealth(c);
  if (current !== c.sha) {
    try { await api('/git/refs/heads/release', 'PATCH', { sha: c.sha, force: false }); }
    catch (error) {
      if (error?.status !== 403 && error?.status !== 422) throw error;
      throw new Error('Release update rejected (possibly ruleset 29983356). As repo Admin, petertrost-bot must fast-forward release:\n' +
        'gh api -X PATCH repos/trost-systems/snacklist/git/refs/heads/release -f sha=' + c.sha + ' -F force=false\n' +
        'Then trigger a fresh publish workflow_dispatch; workflow reruns are rejected.', { cause: error });
    }
  }
  await verify(c);
  assert(await release() === c.sha, 'Release branch moved while verifying production web');
  const record = await proposeRecord(api, c, files, main);
  await setPlayReservation(api, c, false);
  return record;
}

async function publish() {
  const c = json(dir('candidate.json'));
  assert(['publish', 'rollout', 'reconcile'].includes(env.DIRECT_ACTION), 'Publication was not requested');
  const suffix = existsSync(dir('apple-public.json')) ? '-public.json' : '.json';
  const record = await publishDirect(c, json(dir('apple' + suffix)), json(dir('play' + suffix)),
    json(dir('changes.json')), env.GITHUB_SHA, github(env.GH_TOKEN));
  note(record.pr ? 'Verified production web. Release record PR #' + record.pr + ' updates the mobile policy on merge.' :
    'Verified production web. Open the release record PR using the command in the log.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const direct = { plan: directPlan, qualify: directQualify, reservation, 'confirm-public': confirmPublic, publish };
  const call = direct[process.argv[2]];
  assert(typeof call === 'function', 'Unknown production operation');
  await call();
}
