export function settings() {
  const repository = { id: 1429864759, 'default_branch': 'main', archived: false };
  const branch = pr => [
    { type: 'deletion' }, { type: 'non_fast_forward' }, { type: pr ? 'pull_request' : 'update' },
    { type: 'required_status_checks', parameters: {
      'strict_required_status_checks_policy': pr,
      'required_status_checks': [
        { context: 'ci-ok', 'integration_id': 15368 },
        ...(pr ? [{ context: 'Snacklist release authorization', 'integration_id': 6298472 }] : []),
      ],
    } },
  ];
  const routes = { '/': repository, '/rules/branches/main': branch(true), '/rules/branches/release': branch(false) };
  for (const [name, id] of Object.entries({ ops: 27239179150, release: 25284647694, internal: 31520811177 })) {
    routes['/environments/' + name] = { id, name, 'can_admins_bypass': false,
      'deployment_branch_policy': { 'custom_branch_policies': true, 'protected_branches': false } };
    routes['/environments/' + name + '/deployment-branch-policies'] = {
      'total_count': 1, 'branch_policies': [{ type: 'branch', name: 'main' }],
    };
  }
  routes['/environments/release'].protection_rules = [{ type: 'required_reviewers',
    'prevent_self_review': true, reviewers: [{ type: 'User', reviewer: { id: 17020705 } }] }];
  return routes;
}
