import process from 'node:process';
import { pathToFileURL } from 'node:url';
import { guard } from './production.mjs';

// Check once before allocating a build, and again while holding play-edits.
// Never treat an old deployment, API outage or malformed answer as permission.
export async function playAvailability(env, check = guard) {
  const result = await check({ action: 'internal-play' }, 'signals');
  if (!/^[1-9]\d*$/.test(result?.run) || !/^[1-9]\d*$/.test(result.attempt) ||
      !/^[0-9a-f]{40}$/.test(result.sha) || result.run !== env.GITHUB_RUN_ID ||
      result.attempt !== env.GITHUB_RUN_ATTEMPT || result.sha !== env.GITHUB_SHA ||
      typeof result.allowed !== 'boolean') throw new Error('Unverified Play availability from Release Guard');
  return result.allowed ? 'available' : 'held';
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(await playAvailability(process.env));
}
