import { appendFileSync } from 'node:fs';
import process from 'node:process';
import { pathToFileURL } from 'node:url';
import { github } from './candidate.mjs';

// Production and the final internal upload both hold play-edits. A lightweight
// tag survives the gap between jobs, including a lost Apple submission response.
const prefix = 'tags/play-internal-hold';

export async function playReservation(api) {
  const refs = await api('/git/matching-refs/' + prefix);
  if (Array.isArray(refs) && refs.length === 0) return null;
  const tag = Array.isArray(refs) && refs.length === 1 && refs[0];
  const build = /^refs\/tags\/play-internal-hold\/([1-9]\d{0,9})$/.exec(tag?.ref)?.[1];
  if (!build || Number(build) > 2100000000 || tag.object?.type !== 'commit' ||
      typeof tag.object.sha !== 'string' || !/^[a-f0-9]{40}$/.test(tag.object.sha)) {
    throw new Error('Cannot verify the Play internal reservation. Check the release tags.');
  }
  return { build: Number(build), sha: tag.object.sha };
}

export async function setPlayReservation(api, candidate, hold) {
  const { build, sha } = candidate;
  if (!Number.isSafeInteger(build) || build < 1 || build > 2100000000 ||
      typeof sha !== 'string' || !/^[a-f0-9]{40}$/.test(sha)) throw new Error('Invalid Play reservation target');
  const current = await playReservation(api);
  if (current && (current.build !== build || current.sha !== sha)) {
    throw new Error('Play internal is reserved for another release. Check build ' + current.build + '.');
  }
  const tag = prefix + '/' + build;
  if (hold && !current) {
    const ref = 'refs/' + tag;
    const created = await api('/git/refs', 'POST', { ref, sha });
    if (created?.ref !== ref || created.object?.sha !== sha || created.object.type !== 'commit') {
      throw new Error('GitHub did not confirm the Play internal reservation');
    }
  } else if (!hold && current) {
    await api('/git/refs/' + tag, 'DELETE');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const held = await playReservation(github(process.env.GH_TOKEN));
  if (held) {
    const reason = 'Skipping Play internal upload. Build ' + held.build +
      ' is reserved for store review or rollout. Retry after publication or cancellation.';
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, reason + '\n');
    console.log('reason=' + reason);
  }
  console.log('available=' + !held);
}
