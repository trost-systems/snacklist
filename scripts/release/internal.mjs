import process from 'node:process';

// An exception to a freeze is one explicit owner or bot dispatch at the approved
// revision. A coincident push, weekly run or partial rerun cannot use it.
function checkBuild(env) {
  const { PIN: pin, TARGET: target, GITHUB_RUN_ATTEMPT: attempt } = env;
  if (!/^[1-9]\d*$/.test(attempt) || attempt !== env.ATTEMPT ||
      !/^[0-9a-f]{40}$/.test(target) || !['true', 'false'].includes(env.PURCHASES) ||
      !['true', 'false'].includes(env.UPLOAD) || !['ios', 'android', 'both'].includes(env.PLATFORM)) {
    throw new Error('Invalid internal selection. Start a fresh Release run.');
  }
  // An empty or unavailable environment variable must never lift a hold.
  if (pin === 'automatic') return;
  const operation = env.UPLOAD === 'true' ? 'upload' : 'validate';
  if (!/^[1-9]\d*$/.test(env.GITHUB_RUN_NUMBER) || pin !== [operation, target, env.GITHUB_RUN_NUMBER].join(':') ||
      target !== env.GITHUB_SHA || env.PLATFORM !== 'both' ||
      env.GITHUB_EVENT_NAME !== 'workflow_dispatch' || !['17020705', '341616691'].includes(env.GITHUB_ACTOR_ID) ||
      attempt !== '1') {
    throw new Error('Internal builds are on hold for this revision or operation.');
  }
}

checkBuild(process.env);
console.log('allowed');
