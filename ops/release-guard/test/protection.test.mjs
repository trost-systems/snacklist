import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { protection, protectionIncident, requireProtection } from '../lib/protection.mjs';
import { settings } from './github-settings.mjs';

const read = routes => path => Promise.resolve(routes[path.split('?')[0]]);
test('requires both GitHub App identities, strict main checks, PRs and protected web promotion', async () => {
  const main = '/rules/branches/main';
  const web = '/rules/branches/release';
  await requireProtection(read(settings()));
  for (const weaken of [
    r => { r['/'].default_branch = 'other'; },
    r => { r['/'].id++; },
    r => { r[main].splice(2, 1); },
    r => { r[main][3].parameters.strict_required_status_checks_policy = false; },
    r => { r[main][3].parameters.required_status_checks[1].integration_id = 15368; },
    r => { r[main][3].parameters.required_status_checks[0].integration_id = -1; },
    r => { r[web].splice(2, 1); },
    r => { r[web].splice(1, 1); },
    r => { r[web].splice(0, 1); },
    r => { r[web].splice(3, 1); },
  ]) {
    const routes = settings();
    weaken(routes);
    await assert.rejects(requireProtection(read(routes)), /Restore GitHub/);
  }
  await assert.rejects(requireProtection(() => Promise.reject(new Error('offline'))), /offline/);
});

test('release and ops are restricted to the exact main branch with no tag or admin exception', async () => {
  for (const name of ['release', 'ops']) {
    const path = '/environments/' + name;
    const policies = path + '/deployment-branch-policies';
    for (const weaken of [
      r => { r[path].id++; },
      r => { r[path].can_admins_bypass = true; },
      r => { r[path].deployment_branch_policy.protected_branches = true; },
      r => { r[policies].total_count++; },
      r => { r[policies].branch_policies[0].name = '*'; },
      r => { r[policies].branch_policies[0].type = 'tag'; },
    ]) {
      const routes = settings();
      weaken(routes);
      assert.equal(await protection(read(routes)), 'environments');
    }
  }
});

test('settings alerts are deduplicated and retire only when the rules recover', () => {
  const state = { incidents: {} };
  protectionIncident(state, 'main', 1);
  const item = state.incidents.protection;
  item.seen = 2;
  protectionIncident(state, 'main', 3);
  assert.equal(state.incidents.protection.seen, 2);
  protectionIncident(state, null, 4);
  assert.equal(item.status, 'resolved');
  protectionIncident(state, 'main', 5);
  assert.notEqual(state.incidents.protection.identity, item.identity);
  assert.equal(state.incidents.protection.seen, undefined);
});
