// Fixed repository and artifact origins. Never forward a GitHub token to
// a signed storage URL, or accept a run's head SHA as the uploaded SHA.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const repo = 'https://api.github.com/repos/trost-systems/snacklist';
const id = value => typeof value === 'string' && /^[1-9]\d{0,16}$/.test(value);
const hex = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const check = (ok, message) => { if (!ok) throw new Error(message); };
const main = run => run.repository?.id === 1429864759 && run.head_repository?.id === 1429864759 &&
  run.head_branch === 'main' && /^[a-f0-9]{40}$/.test(run.head_sha);

export function github(token) {
  check(token, 'Missing GitHub access for publication');
  return async (path, method, body) => {
    method = method === undefined ? 'GET' : method;
    const response = await fetch(repo + path, {
      method, redirect: 'manual', signal: AbortSignal.timeout(30000),
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (method === 'GET' && path.endsWith('/zip') && response.status === 302) {
      const url = new URL(response.headers.get('location'));
      check(url.protocol === 'https:' && /\.(?:blob\.core\.windows\.net|githubusercontent\.com)$/.test(url.hostname),
        'Unexpected GitHub artifact origin');
      return url.href;
    }
    if (!response.ok) throw Object.assign(new Error('GitHub publication request failed (' + response.status + ')'),
      { status: response.status });
    if (method === 'DELETE' && response.status === 204) return;
    return response.json();
  };
}

async function manifest(api, artifact, name) {
  check(artifact?.expired === false && id(String(artifact.id)) && artifact.size_in_bytes <= 16384,
    'Missing or expired release receipt');
  const url = await api('/actions/artifacts/' + artifact.id + '/zip');
  const response = await fetch(url, { signal: AbortSignal.timeout(15000), redirect: 'error' });
  const bytes = new Uint8Array(await response.arrayBuffer());
  check(response.ok && bytes.length <= 16384 && artifact.digest === 'sha256:' +
    createHash('sha256').update(bytes).digest('hex'), 'Receipt checksum mismatch');
  const root = mkdtempSync(join(tmpdir(), 'receipt-'));
  try {
    const file = join(root, 'receipt.zip');
    writeFileSync(file, bytes);
    return JSON.parse(execFileSync('unzip', ['-p', file, name], { encoding: 'utf8', maxBuffer: 4096 }));
  } finally { rmSync(root, { recursive: true, force: true }); }
}

export async function testedCandidate(runId, build, api, read = manifest, action = 'health') {
  check(id(runId) && id(build), 'Supply a Release run ID and tested build number');
  const root = '/actions/runs/' + runId;
  const run = await api(root);
  check(main(run) && String(run.id) === runId && run.workflow_id === 393725273 &&
    run.path === '.github/workflows/release.yml' && run.status === 'completed' && run.conclusion === 'success' &&
    ['workflow_dispatch', 'workflow_run', 'schedule'].includes(run.event) && id(String(run.run_attempt)),
  'Untrusted Release run');
  const attempt = String(run.run_attempt);
  const { artifacts } = await api(root + '/artifacts?per_page=100');
  const artifact = name => {
    const matches = artifacts.filter(a => a.name === name + '-' + attempt);
    check(matches.length === 1 && matches[0].expired === false, 'Missing or ambiguous ' + name + ' artifact');
    return matches[0];
  };
  const { version, sha, purchases, ipa, aab, web, startup, artifact: key, ...source } =
    await read(api, artifact('candidate'), 'candidate.json');
  const bundle = artifact('web');
  check(source.run === runId && source.attempt === attempt && Number.isSafeInteger(source.build) &&
    String(source.build) === build && source.build <= 2100000000 && purchases === true &&
    typeof version === 'string' && /^\d+\.\d+\.\d+$/.test(version) && typeof sha === 'string' && /^[a-f0-9]{40}$/.test(sha) &&
    [ipa, aab, web, startup].every(hex) && id(key) && String(bundle.id) === key &&
    /^sha256:[a-f0-9]{64}$/.test(bundle.digest), 'Expected the tested purchase-enabled build and matching web artifact');
  const { jobs } = await api(root + '/attempts/' + attempt + '/jobs?per_page=100');
  const required = ['plan', 'ios', 'android-build', 'android', 'web', 'Uploaded ' + sha];
  // Only this in-flight pair predates verification. Keep the pin independent
  // of the listing plan, which moves to later builds. Cancellation cannot publish.
  const inFlight = runId === '52875532823' && attempt === '1' && version === '1.0.10' &&
    source.build === 1803 && sha === 'a41abb388d79a6ae6d0ac6d00be8ff0e2996b2a9';
  if (action !== 'cancel' && (!inFlight || jobs.some(j => j.name?.startsWith('Verify ')))) {
    required.push('Verify ' + sha + ' / ci-ok');
  }
  for (const name of required) {
    const matches = jobs.filter(j => j.name === name);
    const job = matches[0];
    check(matches.length === 1 && job.conclusion === 'success' && job.run_id === run.id &&
      job.run_attempt === run.run_attempt && job.head_sha === run.head_sha,
    'Missing successful job from this Release attempt: ' + name);
  }
  const bound = await api('/compare/' + sha + '...' + run.head_sha + '?per_page=1');
  check(['ahead', 'identical'].includes(bound.status), 'Release SHA is outside its workflow revision');
  const ci = await api('/actions/workflows/393139098/runs?event=push&branch=main&head_sha=' + sha + '&per_page=1');
  const latest = ci.workflow_runs[0];
  check(latest && main(latest) && latest.head_sha === sha && latest.workflow_id === 393139098 &&
    latest.event === 'push' && latest.status === 'completed' && latest.conclusion === 'success', 'Missing green push CI');
  if (action === 'cancel') return { sha, build: source.build };
  const candidate = { version, build: source.build, sha, run: runId, attempt, purchases, ipa, aab, web, startup,
    artifact: key, archive: bundle.digest.slice(7) };
  const plan = JSON.parse(readFileSync(new URL('../../app/fastlane/store-listing.json', import.meta.url), 'utf8'));
  if (['version', 'build', 'sha', 'run', 'attempt'].every(field => candidate[field] === plan[field])) {
    candidate.listing = plan.sha256;
  }
  return candidate;
}

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

// Only Production reads Actions storage. Preserve the exact tarball sealed by
// Release and verify both layers before making any bytes public.
async function createPrerelease(c, api, tag, descriptor, run) {
  const url = await api('/actions/artifacts/' + c.artifact + '/zip');
  const response = await fetch(url, { signal: AbortSignal.timeout(90000), redirect: 'error' });
  check(response.ok, 'Staged web artifact unavailable');
  const zip = new Uint8Array(await response.arrayBuffer());
  check(sha256(zip) === c.archive, 'GitHub artifact checksum mismatch');
  const root = mkdtempSync(join(tmpdir(), 'web-release-'));
  try {
    writeFileSync(join(root, 'artifact.zip'), zip);
    const bytes = execFileSync('unzip', ['-p', 'artifact.zip', 'web.tar.gz'], { cwd: root, maxBuffer: 256 * 1024 * 1024 });
    check(sha256(bytes) === c.web, 'Web archive checksum mismatch');
    writeFileSync(join(root, 'web.tar.gz'), bytes);
    writeFileSync(join(root, 'web.json'), descriptor);
    // gh uploads both assets to a draft before publishing the prerelease.
    run('gh', ['release', 'create', tag, '--repo', 'trost-systems/snacklist', '--prerelease', '--latest=false',
      '--target', c.sha, '--title', 'Web ' + c.version + '+' + c.build, '--notes', c.sha,
      'web.tar.gz', 'web.json'], { cwd: root, timeout: 120000 });
  } finally { rmSync(root, { recursive: true, force: true }); }
}

// A retry may reuse a complete, identical release. Never replace a tag or
// overwrite assets already serving a different build of the same commit.
export async function publishWeb(c, api, run = execFileSync) {
  const { sha, version, build, web, startup } = c;
  const descriptor = JSON.stringify({ sha, version, build, web, startup });
  const tag = 'web-' + sha;
  const refs = await api('/git/matching-refs/tags/' + tag);
  if (!refs.some(r => r.ref === 'refs/tags/' + tag)) await createPrerelease(c, api, tag, descriptor, run);
  const ref = await api('/git/ref/tags/' + tag);
  check(ref.object.type === 'commit' && ref.object.sha === sha, 'Unexpected web tag target');
  const release = await api('/releases/tags/' + tag);
  check(release.tag_name === tag && release.draft === false && release.prerelease === true &&
    release.assets.length === 2, 'Expected a published web prerelease');
  for (const [name, digest] of [['web.tar.gz', web], ['web.json', sha256(descriptor)]]) {
    check(release.assets.some(a => a.name === name && a.state === 'uploaded' && a.digest === 'sha256:' + digest),
      'Published asset differs from the tested build: ' + name);
  }
}
