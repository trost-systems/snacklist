import process from 'node:process';
// Allocate once in the serialized plan job. Read the selected commit's
// pubspec, never a later main or the runner's default checkout.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

// Draft and TestFlight-only trains stay open for more builds of the same
// marketing version. Only a version that has been submitted for review or
// released raises the floor to the next patch (ITMS-90186 / ITMS-90062).
const openTrain = new Set(['PREPARE_FOR_SUBMISSION', 'READY_FOR_REVIEW', 'TESTFLIGHT']);

function triple(value) {
  if (typeof value !== 'string' || !/^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/.test(value)) {
    throw new Error('Invalid marketing version');
  }
  const numbers = value.split('.').map(Number);
  if (!numbers.every(Number.isSafeInteger)) throw new Error('Version overflow');
  return numbers;
}
function compare(a, b) {
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
}

export function allocate({ requested, firstBuild, apple, play, last }) {
  const versions = [triple(requested)];
  const builds = [firstBuild - 1];
  if (last) {
    versions.push(next(last.version));
    builds.push(last.build);
  }
  if (apple) {
    builds.push(apple.max_build);
    if (!Array.isArray(apple.versions)) throw new Error('Missing App Store versions');
    for (const { version, state } of apple.versions) {
      // The App Store calls our first release 1.0 and TestFlight calls it 1.0.0.
      // Keep the pubspec and ledger on strict three-part versions.
      const normalized = typeof version === 'string' && /^\d+\.\d+$/.test(version) ? version + '.0' : version;
      // An open train (editable draft or TestFlight-only) does not consume the
      // marketing version. A higher TestFlight-only upload must not skip past
      // the next unpublished public version.
      if (!openTrain.has(state)) versions.push(next(normalized));
    }
  }
  if (play) {
    for (const track of ['internal', 'alpha', 'beta', 'production']) {
      if (!Array.isArray(play[track])) throw new Error('Incomplete Play inventory');
    }
    // Include any additional closed testing or form factor tracks as well.
    for (const releases of Object.values(play)) {
      if (!Array.isArray(releases)) throw new Error('Invalid Play track');
      for (const release of releases) {
        if (!release.state || !Array.isArray(release.builds) || !release.builds.length) throw new Error('Invalid Play track');
        builds.push(...release.builds);
      }
    }
  }
  if (!builds.every(n => Number.isSafeInteger(n) && n >= 0 && n < 2100000000)) {
    throw new Error('Invalid or exhausted store build sequence');
  }
  const version = versions.sort(compare).at(-1).join('.');
  triple(version);
  return { version, build: Math.max(...builds) + 1 };
}

function next(version) {
  const [major, minor, patch] = triple(version);
  return [major, minor, patch + 1];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { SHA, PLAY_JSON, TESTFLIGHT_JSON, IOS, ANDROID, BUILD_NUMBER } = process.env;
  if (!/^[0-9a-f]{40}$/.test(SHA)) throw new Error('Missing verified candidate SHA');
  const spec = execFileSync('git', ['show', SHA + ':app/pubspec.yaml'], { encoding: 'utf8' });
  const requested = /^version:\s*([^+\s]+)(?:\+\d+)?\s*$/m.exec(spec)?.[1];
  const read = path => JSON.parse(readFileSync(path, 'utf8'));
  const { version, build } = allocate({
    requested, firstBuild: Number(BUILD_NUMBER),
    apple: IOS === 'true' ? read(TESTFLIGHT_JSON) : null,
    play: ANDROID === 'true' ? read(PLAY_JSON) : null,
    last: read('releases/releases.json').releases.at(-1),
  });
  console.log('version=' + version);
  console.log('build_number=' + build);
}
