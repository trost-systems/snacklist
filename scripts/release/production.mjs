// Production is a reconciler. Each invocation verifies an independently
// recorded candidate, reads both stores and may take ONE store action.
import process from 'node:process';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, cpSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { smoke } from './web.mjs';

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

export async function guard(body, target = 'publication') {
  const request = new URL(env.ACTIONS_ID_TOKEN_REQUEST_URL);
  request.searchParams.set('audience', origin);
  const auth = await fetch(request, { headers: { Authorization: 'Bearer ' + env.ACTIONS_ID_TOKEN_REQUEST_TOKEN },
    signal: AbortSignal.timeout(12000), redirect: 'error' });
  assert(auth.ok, 'Cannot authenticate this job');
  const { value } = await auth.json();
  const response = await fetch(origin + (target === 'signals' ? '/api/signals' : '/api/publication'), {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(55000),
    headers: { Authorization: 'Bearer ' + value, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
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
  assert(/^\d+\.\d+\.\d+$/.test(c.version) && Number.isSafeInteger(c.build) && /^[a-f0-9]{40}$/.test(c.sha),
    'Invalid release manifest');
  const root = mkdtempSync(join(tmp, 'record-'));
  cpSync('releases', root, { recursive: true });
  const file = join(root, 'releases.json');
  const last = () => json(file).releases.at(-1);
  const record = (target, extras = []) => run('record', 'add', '--file', file, '--main', 'HEAD',
    '--version', target.version, '--sha', target.sha, '--build', String(target.build), ...extras);
  if (last().version === '1.0.3') {
    // Bridge the historical pre-guard release only with exact evidence.
    // Once qualified, later runs may see the new version live in one store.
    assert(legacyEvidence(apple, play) || (c.from === legacy.sha && c.identity && c.phase !== 'qualified'),
      'Live Apple and Play builds must both confirm 1.0.4 build 1701 before backfilling the record');
    record(legacy, ['--date', legacy.date]);
  }
  const base = last();
  if (!c.phase || c.phase === 'qualified') {
    assert(apple.live === base.version && apple.live_build === base.build && play.live_build === base.build,
      'Store baseline differs from the public record');
  }
  git('merge-base', '--is-ancestor', base.sha, c.sha);
  git('merge-base', '--is-ancestor', c.sha, 'HEAD');
  const commits = git('rev-list', '--first-parent', '--reverse', base.sha + '..' + c.sha).split('\n');
  const paths = git('diff', '--name-only', '--no-renames', base.sha, c.sha).split('\n');
  const draftFile = join(root, 'changelog', c.version + '.json');
  if (!existsSync(draftFile)) run('changelog', 'draft', '--version', c.version, '--sha', c.sha,
    '--record', file, '--out', draftFile);
  const draft = json(draftFile);
  assert(draft.generated_from.sha === c.sha && draft.generated_from.previous_sha === base.sha,
    'The store text was prepared for another revision');
  const notes = createHash('sha256').update(JSON.stringify(draft)).digest('hex');
  record(c);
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

async function plan() {
  const input = { action: 'plan' };
  if (env.RELEASE_RUN) input.run = env.RELEASE_RUN;
  const { candidate: c, publication } = await guard(input);
  output('active', Boolean(c));
  if (!c) return note('No store candidate is waiting for work.');
  assert(typeof c.purchases === 'boolean' && typeof c.launchPrices === 'boolean',
    'Missing purchase settings on the verified candidate');
  output('launch_prices', c.launchPrices);
  write(dir('candidate.json'), c);
  note('Checking ' + c.version + '+' + c.build + ' from ' + c.sha + '.');
  if (!publication) note('Public writes are disabled.');
}

async function qualify() {
  const c = json(dir('candidate.json'));
  const apple = json(dir('apple.json'));
  const play = json(dir('play.json'));
  note('Apple is ' + apple.state + ' and Google Play is ' + play.state + '.');
  if (c.phase === 'record' && json('releases/releases.json').releases.at(-1)?.sha === c.sha) {
    assert(apple.state === 'live' && play.state === 'live' && apple.live === c.version &&
      apple.live_build === c.build && play.live_build === c.build, 'Public record differs from live stores');
    await guard({ action: 'record', identity: c.identity, files: {} });
    return note('The verified public record has landed.');
  }
  const { evidence, store, changes } = prepare(c, apple, play, env.RUNNER_TEMP);
  const checks = { quality: env.QUALITY === 'passed', snapshot: { apple, play } };
  const { ready, identity } = await guard({ action: 'offer', run: c.run, evidence, ...checks });
  if (!ready) return note('Waiting for release authorization. No store write.');
  write(dir('candidate.json'), { ...c, store, identity });
  write(dir('changes.json'), changes);
  const result = await guard({ action: 'advance', identity, ...checks,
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
  await guard({ action: 'blocked', run: c.run });
}

async function finish() {
  const c = json(dir('candidate.json'));
  let live = false;
  for (let attempt = 0; attempt < 12; attempt++) {
    try { await smoke(c.sha, c.version, c.build, c.startup); live = true; break; }
    catch { if (attempt < 11) await delay(10000); }
  }
  assert(live, 'Production web is not verified. The record stays unchanged and the next run retries.');
  const result = await guard({ action: 'record', identity: c.identity, files: json(dir('changes.json')) });
  note(result.number ? 'Release record PR #' + result.number + ' is passing through CI.' : 'Verified and recorded.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const call = { plan, qualify, finish, blocked }[process.argv[2]];
  assert(typeof call === 'function', 'Use plan, qualify or finish');
  await call();
}
