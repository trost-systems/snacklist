// Shared by Guard and the Mac signer. Keep this identity check independent
// of PR code, npm dependencies and any writable authorization state.
import { repoId } from './github.mjs';

export const leadApp = 6461087;
export const leadInstallation = 199284785;
export const leadCheck = 'Snacklist Engineering Lead';
export const slug = 'snacklist-engineering-lead';

export function checkIssuer(app, installed, access) {
  const permissions = { metadata: 'read', contents: 'read', 'pull_requests': 'read', checks: 'write' };
  const exact = p => p && Object.keys(p).length === 4 &&
    Object.entries(permissions).every(([key, value]) => p[key] === value);
  return Boolean(app?.id === leadApp && app.slug === slug && app.owner?.id === 267752722 &&
    app.client_id === 'Iv23lirgFnUD0LRTCciK' && exact(app.permissions) &&
    installed?.id === leadInstallation && installed.app_id === leadApp && installed.account?.id === 267752722 &&
    installed.target_type === 'Organization' && installed.repository_selection === 'selected' &&
    installed.suspended_at === null && exact(installed.permissions) &&
    access?.total_count === 1 && access.repositories?.length === 1 && access.repositories[0].id === repoId);
}

// A failed or newly requested later check wins over an older success.
// Compare both GitHub representations with the exact signed delivery.
export async function latestLeadCheck(read, expected) {
  const { id, head, name, external, conclusion } = expected;
  if (!Number.isSafeInteger(id) || id < 1 || typeof head !== 'string' ||
      !/^(?!0{40}$)[a-f0-9]{40}$/.test(head) || typeof external !== 'string' || !external) return false;
  const path = '/commits/' + head + '/check-runs?check_name=' + encodeURIComponent(name) + '&filter=all&per_page=100';
  const [check, listing] = await Promise.all([read('/check-runs/' + id), read(path)]);
  const matches = c => c?.id === id && c.head_sha === head && c.name === name &&
    c.app?.id === leadApp && c.app.slug === slug && c.status === 'completed' && c.conclusion === conclusion &&
    c.external_id === external;
  if (!Array.isArray(listing?.check_runs) || listing.total_count !== listing.check_runs.length ||
      !matches(check)) return false;
  const runs = listing.check_runs.filter(c => c.app?.id === leadApp && c.name === name);
  return runs.every(c => Number.isSafeInteger(c.id) && c.id > 0 && c.id <= id) &&
    runs.filter(matches).length === 1 && runs.filter(c => c.external_id === external).length === 1;
}
