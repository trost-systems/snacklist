// Hash deployed metadata at the smoke test and again before publication.
// A successful push run alone cannot detect a subsequent function rollback.
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import process from 'node:process';

const project = 'jdwqrallbpdbshrdhenk';
const sha256 = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
export function functionNames(root = 'supabase/functions') {
  return readdirSync(root, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && existsSync(join(root, entry.name, 'index.ts')))
    .map(entry => entry.name).sort();
}

export function edgeDigest(rows, names) {
  if (!Array.isArray(rows) || !names.length || rows.length !== names.length) {
    throw new Error('Production function inventory is incomplete or unexpected');
  }
  const byName = new Map(rows.map(row => [row?.slug, row]));
  const inventory = [...names].sort().map(slug => {
    const row = byName.get(slug);
    if (row?.status !== 'ACTIVE' || !Number.isSafeInteger(row.version) || row.version <= 0 ||
        typeof row.id !== 'string' || !row.id || !sha256(row.ezbr_sha256) || typeof row.verify_jwt !== 'boolean') {
      throw new Error('Production function version, bundle or authentication setting is unavailable');
    }
    return [slug, row.id, row.version, row.ezbr_sha256, row.verify_jwt];
  });
  return createHash('sha256').update(JSON.stringify(inventory)).digest('hex');
}

export async function liveInventory(env, request = fetch, names = functionNames()) {
  if (env.SUPABASE_PROJECT_REF !== project || !env.SUPABASE_ACCESS_TOKEN) throw new Error('Check protected Supabase settings');
  const response = await request('https://api.supabase.com/v1/projects/' + project + '/functions', {
    method: 'GET', redirect: 'error', signal: AbortSignal.timeout(20000), headers: {
      Authorization: 'Bearer ' + env.SUPABASE_ACCESS_TOKEN, Accept: 'application/json',
    },
  });
  if (!response.ok) throw new Error('Production inventory unavailable (' + response.status + ')');
  let rows;
  try { rows = await response.json(); } catch { throw new Error('Invalid production inventory'); }
  const digest = edgeDigest(rows, names);
  if (env.EXPECTED_EDGE !== undefined && digest !== env.EXPECTED_EDGE) throw new Error('Functions changed during the smoke test');
  return digest;
}

export function requireReceipt(backend, live, jobs) {
  if (!sha256(live) || !Array.isArray(jobs) || !jobs.some(j => j.name === 'Verified functions ' + live &&
      j.head_sha === backend && j.conclusion === 'success')) {
    throw new Error('Live functions differ from the smoke-tested deployment. Check for a rollback before publishing.');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const digest = await liveInventory(process.env);
  appendFileSync(process.env.GITHUB_OUTPUT, 'digest=' + digest + '\n');
}
