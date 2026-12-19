import { createHash } from 'node:crypto';
import { appId, checkName, Refusal, repoId } from './github.mjs';

function protectedBranch(rules, main) {
  if (!Array.isArray(rules)) return false;
  const has = type => rules.some(r => r.type === type);
  function requires(context, id) {
    return rules.some(r => r.type === 'required_status_checks' &&
      (!main || r.parameters?.strict_required_status_checks_policy === true) &&
      r.parameters?.required_status_checks?.some(c => c.context === context && c.integration_id === id));
  }
  return has('deletion') && has('non_fast_forward') && requires('ci-ok', 15368) &&
    (main ? has('pull_request') && requires(checkName, appId) : has('update'));
}

async function environment(read, name, id) {
  const path = '/environments/' + name;
  const [env, policies] = await Promise.all([read(path), read(path + '/deployment-branch-policies')]);
  const branch = policies.branch_policies?.[0];
  return env.id === id && env.name === name && env.can_admins_bypass === false &&
    env.deployment_branch_policy?.custom_branch_policies === true &&
    env.deployment_branch_policy?.protected_branches === false &&
    policies.total_count === 1 && policies.branch_policies?.length === 1 &&
    branch?.name === 'main' && branch.type === 'branch';
}

// Read the effective rules on the exact refs. Checking ref_protected alone
// cannot tell us whether the App check or even the PR requirement survived.
export async function protection(read) {
  const [repo, main, release, ops, signing] = await Promise.all([
    read('/'), read('/rules/branches/main?per_page=100'), read('/rules/branches/release?per_page=100'),
    environment(read, 'ops', 27239179150), environment(read, 'release', 25284647694),
  ]);
  if (repo.id !== repoId || repo.default_branch !== 'main' || repo.archived !== false) return 'repository';
  if (!protectedBranch(main, true)) return 'main';
  if (!protectedBranch(release, false)) return 'release';
  if (!ops || !signing) return 'environments';
  return null;
}

export async function requireProtection(read) {
  if (await protection(read)) throw new Refusal(409, 'Restore GitHub release protections');
}

export function protectionIncident(state, area, now) {
  const previous = state.incidents.protection;
  if (!area) {
    if (previous?.status === 'pending') previous.status = 'resolved';
    return;
  }
  if (previous?.status === 'pending' && previous.area === area) return;
  const identity = createHash('sha256').update('protection:' + area + ':' + now).digest('hex');
  state.incidents.protection = { kind: 'protection', identity, area, status: 'pending', firstSeen: now };
}
