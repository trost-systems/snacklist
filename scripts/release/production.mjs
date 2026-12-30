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
import { github } from './candidate.mjs';
import { setPlayReservation } from './play-reservation.mjs';

const origin = 'https://snacklist-release-guard.vercel.app';
const legacy = { version: '1.0.4', build: 1701, sha: 'b946f978ca7eac4d389c3318515b0d26a15a2d28', date: '2026-12-17' };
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

export async function guard(body, target = 'publication', deadline = null) {
  const timeout = ms => deadline ? AbortSignal.any([deadline, AbortSignal.timeout(ms)]) : AbortSignal.timeout(ms);
  const request = new URL(env.ACTIONS_ID_TOKEN_REQUEST_URL);
  request.searchParams.set('audience', origin);
  const auth = await fetch(request, { headers: { Authorization: 'Bearer ' + env.ACTIONS_ID_TOKEN_REQUEST_TOKEN },
    signal: timeout(12000), redirect: 'error' });
  assert(auth.ok, 'Cannot authenticate this job');
  const { value } = await auth.json();
  assert(['signals', 'publication', 'submission', 'approved', 'health'].includes(target), 'Unknown guard service');
  const internal = target === 'signals' && body.action === 'internal-play';
  const response = await fetch(origin + '/api/' + target, {
    method: internal ? 'GET' : 'POST', redirect: 'error', signal: timeout(55000),
    headers: { Authorization: 'Bearer ' + value, 'Content-Type': 'application/json' },
    body: internal ? undefined : JSON.stringify(body),
  });
  assert(response.ok, 'Release Guard declined ' + body.action + ' (' + response.status + ')');
  return response.json();
}

function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8' }).trim();
}
function run(file, ...args) {
  // Commit messages and changelog notes are data. Never print them as workflow commands.
  try { execFileSync(process.execPath, ['scripts/release/' + file + '.mjs', ...args], { stdio: 'pipe' }); }
  catch { throw new Error('Public ' + file + ' validation failed. Run the same command locally to inspect the draft.'); }
}
export function legacyEvidence(apple, play) {
  return apple.live === legacy.version && apple.live_build === legacy.build && play.live_build === legacy.build;
}

export function prepare(c, apple, play, tmp) {
  // The protected public job still checks both stores at the historical
  // bridge, including when a later run sees the new version in one store.
  return compose(c, tmp, legacyEvidence(apple, play) || (c.from === legacy.sha && c.identity && c.phase !== 'qualified'),
    base => {
      if (!c.phase || c.phase === 'qualified') {
        assert(apple.live === base.version && apple.live_build === base.build && play.live_build === base.build,
          'Store baseline differs from the public record');
      }
    });
}

// No store credentials in review-quality. Render only the proposed notes
// against the guard's last known release. The isolated submission job must
// independently confirm the baseline with live store reads before use.
export function reviewEvidence(c, previous, tmp) {
  return reviewPacket(c, previous, tmp).evidence;
}

export function reviewPacket(c, previous, tmp) {
  const prior = previous || legacy;
  const finish = c.appleFirst && ['release-apple', 'web', 'record'].includes(c.phase);
  if (finish && c.phase === 'record' && c.recordDigest && json('releases/releases.json').releases.at(-1)?.sha === c.sha) {
    // The guard independently verifies the landed record digest and origin.
    assert(c.from === prior.sha, 'Record baseline changed');
    return { evidence: { from: c.from, notes: c.notes, store: c.store, commits: [c.sha] }, files: {} };
  }
  const { evidence, changes } = compose(c, tmp, prior.sha === legacy.sha, base => {
    assert(base.sha === prior.sha && base.version === prior.version && base.build === prior.build,
      'Review baseline differs from the public record');
  });
  return { evidence, ...(finish && { files: changes }) };
}

const draftDigest = draft => createHash('sha256').update(JSON.stringify(draft)).digest('hex');

// A store review can outlive a change to flags or the pending queue. Replay
// only those two data files, never old code, a public ledger or a manual
// override. Only Guard's exact, previously qualified draft can be recovered.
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

function compose(c, tmp, bridge, verify) {
  assert(/^\d+\.\d+\.\d+$/.test(c.version) && Number.isSafeInteger(c.build) && /^[a-f0-9]{40}$/.test(c.sha),
    'Invalid release manifest');
  const root = mkdtempSync(join(tmp, 'record-'));
  cpSync('releases', root, { recursive: true });
  const file = join(root, 'releases.json');
  const last = () => json(file).releases.at(-1);
  const record = (target, extras = []) => run('record', 'add', '--file', file, '--main', 'HEAD',
    '--version', target.version, '--sha', target.sha, '--build', String(target.build), ...extras);
  if (last().version === '1.0.3') {
    assert(bridge,
      'Live Apple and Play builds must both confirm 1.0.4 build 1701 before backfilling the record');
    record(legacy, ['--date', legacy.date]);
  }
  const base = last();
  verify(base);
  git('merge-base', '--is-ancestor', base.sha, c.sha);
  git('merge-base', '--is-ancestor', c.sha, 'HEAD');
  const commits = git('rev-list', '--first-parent', '--reverse', base.sha + '..' + c.sha).split('\n');
  const paths = git('diff', '--name-only', '--no-renames', base.sha, c.sha).split('\n');
  const draftFile = join(root, 'changelog', c.version + '.json');
  const draft = releaseDraft(c, root, tmp, draftFile);
  assert(draft.generated_from.sha === c.sha && draft.generated_from.previous_sha === base.sha,
    'The store text was prepared for another revision');
  const notes = draftDigest(draft);
  if (c.identity) assert(c.from === base.sha && notes === c.notes && isDeepStrictEqual(draft.store, c.store),
    'The qualified baseline, notes or store texts changed');
  // A protected retry after Berlin midnight must reproduce the bound ledger.
  record(c, c.recordDate ? ['--date', c.recordDate] : []);
  const changes = {};
  for (const name of ['releases.json', 'changelog/pending.json',
    ...[legacy.version, c.version].flatMap(v => ['changelog/' + v + '.json', 'changelog/' + v + '.override.md'])]) {
    const read = path => existsSync(path) ? readFileSync(path, 'utf8') : null;
    const updated = read(join(root, name));
    if (updated !== read(join('releases', name))) changes['releases/' + name] = updated;
  }
  return {
    evidence: { from: base.sha, commits, notes, store: draft.store,
      exception: paths.some(name => /^(?:supabase\/migrations\/|app\/lib\/(?:purchases|session|household|consent)\/|scripts\/(?:release|iap)\/|ops\/|\.github\/workflows\/|site\/content\/legal\/)/.test(name)) },
    store: draft.store, changes,
  };
}

// Direct dispatch always runs the protected main controller. The dispatch
// selects a tested build, never code to execute or an approval from Guard.
const actions = ['health', 'submit', 'rollout', 'publish', 'reconcile'];
function directPlan() {
  const c = JSON.parse(env.DIRECT_CANDIDATE);
  assert(actions.includes(env.DIRECT_ACTION) && c.purchases === true && /^[a-f0-9]{40}$/.test(c.sha),
    'Invalid direct release selection');
  const base = json('releases/releases.json').releases.at(-1);
  const recorded = base.sha === c.sha && base.build === c.build && base.version === c.version;
  let store, notes;
  if (recorded) {
    store = base.changelog.store;
    notes = draftDigest(base.changelog);
  } else {
    // The branch will run the install script at the candidate SHA.
    assert(git('show', c.sha + ':scripts/release/web.mjs').includes('SNACKLIST_ACTIONS_READ_TOKEN'),
      'This build predates direct web installation. Use a fresh matched Release.');
    const { evidence, changes } = compose(c, env.RUNNER_TEMP, false, () => {});
    assert(evidence.from === base.sha && evidence.commits.at(-1) === c.sha, 'Invalid public release range');
    ({ store, notes } = evidence);
    write(dir('changes.json'), changes);
  }
  const { checkedAt, ...build } = c;
  const identity = draftDigest({ build, from: base.sha, notes });
  // Fastlane compares this local digest again on every write.
  checkedSubmission({}, { step: 'submit-apple', store, identity });
  write(dir('candidate.json'), { ...build, checkedAt, store, notes, identity, recorded, from: base.sha });
  output('active', true);
  output('launch_prices', true);
  output('sha', c.sha);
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

function webReceipt(c, apple, play) {
  freshHealth(c);
  publicCheck(c, apple, play);
  const { sha, version, build, run, attempt, artifact, archive, web, startup } = c;
  write(dir('public-web.json'), { sha, version, build, run, attempt, artifact, archive, web, startup });
}

export async function verifyRecorded(c, api, verify = smoke) {
  await setPlayReservation(api, c, false);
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
      await verifyRecorded(c, github(env.GH_TOKEN));
    }
    return;
  }
  if (operation === 'web') webReceipt(c, apple, play);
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

// The label is public display text, never an authorization. The Guard
// verifies who approved this exact run and which candidate it covers.
export function checkedRolloutLabel(label, context) {
  const format = /^Publish Snacklist (?:0|[1-9]\d{0,9})(?:\.(?:0|[1-9]\d{0,9})){2}\+([1-9]\d{0,9}) \([a-f0-9]{12}\)$/;
  const match = typeof label === 'string' && format.exec(label);
  assert(match && Number(match[1]) <= 2100000000 && context.GITHUB_EVENT_NAME === 'repository_dispatch' &&
    context.GITHUB_ACTOR_ID === '371076044' && context.GITHUB_RUN_ATTEMPT === '1' && !context.RELEASE_RUN,
    'Invalid rollout request');
  return label;
}

function checkCandidate(c, label) {
  assert(c?.phase === 'submit-play' && typeof c.run === 'string' && /^[1-9]\d{0,16}$/.test(c.run) &&
    [c.identity, c.notes].every(value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)) &&
    typeof c.sha === 'string' && /^[a-f0-9]{40}$/.test(c.sha) &&
    typeof c.version === 'string' && Number.isSafeInteger(c.build) &&
    label === 'Publish Snacklist ' + c.version + '+' + c.build + ' (' + c.sha.slice(0, 12) + ')',
    'Rollout does not match the reviewed candidate');
}

export async function plan(request = guard, sleep = delay) {
  const input = { action: 'plan' };
  if (env.RELEASE_RUN) input.run = env.RELEASE_RUN;
  if (env.ROLLOUT_LABEL) input.rollout = checkedRolloutLabel(env.ROLLOUT_LABEL, env);
  else input.refreshHealth = true;
  let result = await request(input);
  // The runner and standalone Guard deploy separately. An older Guard can
  // return the in-flight build for a newer upload's completion event.
  if (input.run && (result.candidate || result.waitForHealth) &&
      (result.waitForHealth ?? result.candidate?.run) !== input.run) {
    output('active', false);
    return note('The completed internal build is no longer next in the release queue.');
  }
  if (Object.hasOwn(result, 'waitForHealth')) {
    const run = result.waitForHealth;
    assert(!input.rollout && typeof run === 'string' && /^[1-9]\d{0,16}$/.test(run), 'Invalid health check');
    note('Refreshing crash counts after environment review. No store operation has started.');
    const deadline = AbortSignal.timeout(120000);
    for (let attempt = 0; attempt < 24; attempt++) {
      await sleep(5000, undefined, { signal: deadline });
      result = await request({ action: 'plan', waitForHealth: run }, 'publication', deadline);
      if (!Object.hasOwn(result, 'waitForHealth')) break;
      assert(result.waitForHealth === run, 'Health check changed');
    }
    assert(!Object.hasOwn(result, 'waitForHealth'), 'Timed out waiting for fresh crash counts');
    assert(result.publication === true && result.candidate?.run === run, 'Release changed during health check');
  }
  const { candidate: c, publication, rollout } = result;
  assert(rollout === input.rollout, 'Rollout mode changed');
  if (rollout) {
    assert(publication === true, 'Rollout is disabled');
    checkCandidate(c, rollout);
  }
  output('active', Boolean(c));
  if (!c) return note('No store candidate is waiting for work.');
  assert(typeof c.purchases === 'boolean' && typeof c.launchPrices === 'boolean',
    'Missing purchase settings on the verified candidate');
  output('launch_prices', c.launchPrices);
  write(dir('candidate.json'), c);
  note('Checking ' + c.version + '+' + c.build + ' from ' + c.sha + '.');
  if (!publication) note('Public writes are disabled.');
}

export async function ownerRollout(request = guard, render = prepare) {
  const rollout = checkedRolloutLabel(env.ROLLOUT_LABEL, env);
  const c = json(dir('candidate.json'));
  checkCandidate(c, rollout);
  const apple = json(dir('apple.json'));
  const play = json(dir('play.json'));
  assert(env.QUALITY === 'passed' && apple.state === 'ready' && play.state === 'managed' &&
    typeof apple.live === 'string' && /^\d+\.\d+\.\d+$/.test(apple.live) && apple.live !== c.version &&
    Number.isSafeInteger(apple.live_build) && apple.live_build > 0 && apple.live_build < c.build &&
    (play.live_build === null || play.live_build === apple.live_build), 'Both approved builds must still be held');
  const { evidence, changes } = render(c, apple, play, env.RUNNER_TEMP);
  assert(evidence.notes === c.notes && evidence.from === c.from && isDeepStrictEqual(evidence.store, c.store),
    'Rollout evidence changed');
  const result = await request({ action: 'owner-rollout', run: c.run, identity: c.identity, rollout,
    evidence, quality: true, snapshot: { apple, play }, notes: evidence.notes, ...listingProof(c) });
  assert(isDeepStrictEqual(result, { accepted: true, identity: c.identity }), 'Rollout approval was not verified');
  write(dir('changes.json'), changes);
  write(dir('rollout.json'), { rollout, identity: c.identity, notes: c.notes, apple });
  note('Guard verified the owner review. In Play Console → Publishing overview, check the entire batch. ' +
    'Publish only Snacklist production ' + c.version + ' build ' + c.build +
    (c.listing ? ' and the reviewed main listing text, screenshots, graphics and icon in en-US and de-DE' : '') +
    '. Keep Managed publishing on. If anything differs, stop.');
}

async function afterPlay(c, request) {
  const rollout = checkedRolloutLabel(env.ROLLOUT_LABEL, env);
  checkCandidate(c, rollout);
  const apple = json(dir('apple-ready.json'));
  const play = json(dir('play-live.json'));
  assert(env.QUALITY === 'passed' && json(dir('play-wait.json')).state === 'reported' &&
    apple.state === 'ready' && play.state === 'live' && play.live_build === c.build &&
    isDeepStrictEqual(json(dir('rollout.json')), { rollout, identity: c.identity, notes: c.notes, apple }),
    'The approved Apple hold and full Play release must match');
  const result = await request({ action: 'advance', identity: c.identity, quality: true, snapshot: { apple, play },
    apple: apple.state, play: play.state, notes: c.notes, ...listingProof(c) });
  assert(isDeepStrictEqual(result, { step: 'release-apple', identity: c.identity }), 'Unexpected Apple authorization');
  output('operation', result.step);
  output('grant', result.identity);
}

// Check the exact listing inventory on the admitted runner before consuming
// a one-use submission grant. Fastlane checks it again before any edit.
export function listingProof(c) {
  const plan = json(new URL('../../ops/release-guard/lib/store-listing.json', import.meta.url));
  if (c.listing === undefined && (c.build !== plan.build || !c.identity)) return {};
  assert(typeof c.listing === 'string' && /^[a-f0-9]{64}$/.test(c.listing), 'Invalid store listing');
  assert(['version', 'build', 'run', 'attempt', 'sha'].every(key => c[key] === plan[key]) &&
    plan.sha256 === c.listing, 'Listing target changed');
  const proof = execFileSync('ruby', ['app/fastlane/listing_package.rb', 'check'], { encoding: 'utf8' }).trim();
  assert(proof === 'Verified listing ' + c.listing, 'Listing does not match approval');
  return { listing: c.listing };
}

export async function qualify(request = guard) {
  const c = json(dir('candidate.json'));
  if (env.ROLLOUT_LABEL || existsSync(dir('rollout.json'))) return afterPlay(c, request);
  const apple = json(dir('apple.json'));
  const play = json(dir('play.json'));
  note('Apple is ' + apple.state + ' and Google Play is ' + play.state + '.');
  if (c.phase === 'record' && json('releases/releases.json').releases.at(-1)?.sha === c.sha) {
    assert(apple.state === 'live' && play.state === 'live' && apple.live === c.version &&
      apple.live_build === c.build && play.live_build === c.build, 'Public record differs from live stores');
    await request({ action: 'record', identity: c.identity, files: {} });
    return note('The verified public record has landed.');
  }
  const { evidence, store, changes } = prepare(c, apple, play, env.RUNNER_TEMP);
  const checks = { quality: env.QUALITY === 'passed', snapshot: { apple, play } };
  const { ready, identity } = await request({ action: 'offer', run: c.run, evidence, ...checks });
  if (!ready) return note('Waiting for release authorization. No store write.');
  write(dir('candidate.json'), { ...c, store, identity });
  write(dir('changes.json'), changes);
  const result = await request({ action: 'advance', identity, ...checks, ...listingProof(c),
    apple: apple.state, play: play.state, notes: evidence.notes });
  assert(['wait', 'blocked', 'submit-apple', 'submit-play', 'release-apple', 'web', 'record'].includes(result.step),
    'Unknown release operation');
  note('Next step is ' + result.step + '.');
  output('operation', result.step);
  if (result.identity) {
    assert(result.identity === identity && /^[a-f0-9]{64}$/.test(identity), 'Unbound publication grant');
    output('grant', identity);
  }
  if (result.step === 'blocked') throw new Error('Operator intervention required');
}

async function blocked() {
  const c = json(dir('candidate.json'));
  await guard({ action: 'blocked', run: c.run, superseded: env.SNACKLIST_SUPERSEDED_CHECKOUT === 'true' });
}

async function reviewPlan() {
  const response = await guard({ action: 'review-plan' }, 'signals');
  assert(typeof response.candidate?.launchPrices === 'boolean', 'Missing review candidate');
  output('launch_prices', response.candidate.launchPrices);
  write(dir('review.json'), response);
}

async function reviewPreflight() {
  const { candidate: c, previous } = json(dir('review.json'));
  const packet = reviewPacket(c, previous, env.RUNNER_TEMP);
  const result = await guard({ action: 'review-preflight', run: c.run, ...packet, quality: true }, 'signals');
  assert(result.prepared === true, 'Submission evidence was not accepted');
}

export function checkedSubmission(c, result) {
  assert(['wait', 'submit-apple', 'submit-play'].includes(result.step), 'This job may only submit for review');
  if (result.step === 'wait') return null;
  if (c.appleFirst) assert(result.step === 'submit-apple' && c.phase === 'qualified' && c.identity,
    'Only the initial Apple review belongs in this job');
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

async function submitOnly() {
  const c = json(dir('candidate.json'));
  const snapshot = { apple: json(dir('apple.json')), play: json(dir('play.json')) };
  const result = await guard({ action: 'submit', run: c.run, snapshot, ...listingProof(c) }, 'submission');
  const approved = checkedSubmission(c, result);
  if (!approved) return note('No submission granted. Check the private release inbox.');
  write(dir('candidate.json'), approved);
  output('operation', result.step);
  output('grant', approved.identity);
  note('Granted one held submission for ' + approved.version + '+' + approved.build + '.');
}

// Do not accept a generic grant, a changed identity or an operation
// inconsistent with the two live inspections in this exact job.
export function checkedDelivery(c, apple, play, result) {
  assert(c.appleFirst && !c.appleFirst.challenge && c.appleFirst.at === c.approvedAt &&
    Number.isSafeInteger(c.approvedAt) && c.status === 'approved' && !c.pausedAt &&
    typeof c.identity === 'string' && /^[a-f0-9]{64}$/.test(c.identity) && result.identity === c.identity,
  'Missing automatic release approval');
  const step = result.step;
  if (c.phase === 'submit-apple') {
    assert(step === 'submit-play' && apple.state === 'ready' && play.state === 'absent',
      'Apple must hold the approved build before Play submission');
  } else if (c.phase === 'submit-play') {
    assert(step === 'release-apple' && apple.state === 'ready' && play.state === 'live' && play.live_build === c.build,
      'Play must serve the approved build before Apple release');
  } else {
    assert(['release-apple', 'web', 'record'].includes(c.phase) && step === (c.phase === 'record' ? 'record' : 'web'),
      'Unexpected automatic release operation');
    publicCheck(c, apple, play);
  }
  return step;
}

async function deliver() {
  const c = json(dir('candidate.json'));
  const apple = json(dir('apple.json'));
  const play = json(dir('play.json'));
  const result = await guard({ action: 'deliver', run: c.run, identity: c.identity,
    snapshot: { apple, play }, ...listingProof(c) }, 'approved');
  if (result.step === 'blocked') return note('Automatic publication paused. Inspect the private release inbox.');
  const step = checkedDelivery(c, apple, play, result);
  output('operation', step);
  output('grant', c.identity);
  note('Approved ' + step + ' for ' + c.version + '+' + c.build + '.');
}

export function publicCheck(c, apple, play) {
  assert(typeof c.identity === 'string' && /^[a-f0-9]{64}$/.test(c.identity) &&
    typeof c.notes === 'string' && /^[a-f0-9]{64}$/.test(c.notes) &&
    typeof c.version === 'string' && /^\d+\.\d+\.\d+$/.test(c.version) && Number.isSafeInteger(c.build) && c.build > 0 &&
    apple?.state === 'live' && apple.live === c.version && apple.live_build === c.build &&
    play?.state === 'live' && play.live_build === c.build, 'Both stores must serve the approved build');
  return { action: 'confirm-public', identity: c.identity, notes: c.notes, quality: true, snapshot: { apple, play },
    apple: apple.state, play: play.state, ...listingProof(c) };
}

async function confirmPublic() {
  const c = json(dir('candidate.json'));
  const apple = json(dir('apple-public.json'));
  const play = json(dir('play-public.json'));
  if (env.GITHUB_EVENT_NAME === 'workflow_dispatch') {
    webReceipt(c, apple, play);
    output('verified', 'true');
    return;
  }
  const result = await guard(publicCheck(c, apple, play));
  assert(result.step === 'web' && result.identity === c.identity, 'Unexpected web authorization');
  output('verified', 'true');
  note('Both stores serve the approved build. Verifying web.');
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
  if (prs.length) {
    assert(prs.length === 1 && prs[0].head.repo.id === 1429864759, 'Ambiguous release record PR');
    const prior = await api('/git/commits/' + prs[0].head.sha);
    assert(prior.tree.sha === next.sha && prior.parents.length === 1 && prior.parents[0].sha === main,
      'Release record PR already contains different changes');
    return prs[0].number;
  }
  const ref = 'refs/heads/' + branch;
  const existing = (await api('/git/matching-refs/heads/' + branch)).find(r => r.ref === ref);
  if (existing) {
    const prior = await api('/git/commits/' + existing.object.sha);
    assert(prior.tree.sha === next.sha && prior.parents.length === 1 && prior.parents[0].sha === main,
      'Release record branch already contains different changes');
  } else {
    const commit = await api('/git/commits', 'POST', { message: title, tree: next.sha, parents: [main] });
    await api('/git/refs', 'POST', { ref, sha: commit.sha });
  }
  const pr = await api('/pulls', 'POST', { base: 'main', head: branch, title,
    body: 'Verified both stores and production web for ' + c.sha + '.\n\n## Changelog\n\nnone' });
  return pr.number;
}

export async function publishDirect(c, apple, play, files, main, api, verify = verifyWeb) {
  freshHealth(c);
  publicCheck(c, apple, play);
  const release = async () => (await api('/git/ref/heads/release')).object.sha;
  const current = await release();
  assert(current === c.from || current === c.sha, 'Unexpected release branch tip');
  if (current !== c.sha) await api('/git/refs/heads/release', 'PATCH', { sha: c.sha, force: false });
  await verify(c);
  assert(await release() === c.sha, 'Release branch moved while verifying production web');
  const number = await proposeRecord(api, c, files, main);
  await setPlayReservation(api, c, false);
  return number;
}

async function publish() {
  const c = json(dir('candidate.json'));
  assert(['publish', 'rollout', 'reconcile'].includes(env.DIRECT_ACTION), 'Publication was not requested');
  const suffix = existsSync(dir('apple-public.json')) ? '-public.json' : '.json';
  const number = await publishDirect(c, json(dir('apple' + suffix)), json(dir('play' + suffix)),
    json(dir('changes.json')), env.GITHUB_SHA, github(env.GH_TOKEN));
  note('Verified production web. Release record PR #' + number + ' updates the mobile policy on merge.');
}

async function finish() {
  const c = json(dir('candidate.json'));
  await verifyWeb(c);
  const result = c.appleFirst ? await guard({ action: 'record', identity: c.identity }, 'approved') :
    await guard({ action: 'record', identity: c.identity, files: json(dir('changes.json')) });
  note(result.number ? 'Release record PR #' + result.number + ' is passing through CI.' : 'Verified and recorded.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const direct = { plan: directPlan, qualify: directQualify, reservation, 'confirm-public': confirmPublic, publish };
  const transition = { plan, qualify, finish, deliver, reservation, blocked, 'owner-rollout': ownerRollout, 'review-plan': reviewPlan,
    'review-preflight': reviewPreflight, 'submit-only': submitOnly, 'confirm-public': confirmPublic };
  const call = (env.GITHUB_EVENT_NAME === 'workflow_dispatch' ? direct : transition)[process.argv[2]];
  assert(typeof call === 'function', 'Unknown production operation');
  await call();
}
