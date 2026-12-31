import { data, Evaluator, Lexer, Parser } from '@actions/expressions';
import { assert, assertEquals } from '@std/assert';
import { parse } from '@std/yaml';
import { generateKeyPairSync, sign } from 'node:crypto';
import { confirm, message, repoId } from '../ci/mac/receipt.mjs';
import { deployPaths } from './quality.mjs';

interface Step {
  'timeout-minutes'?: number;
  name?: string;
  uses?: string;
  run?: string;
  if?: string;
  id?: string;
  env?: Record<string, string>;
  with?: Record<string, string | boolean>;
}
interface Job {
  uses?: string;
  with?: Record<string, string>;
  'runs-on'?: string;
  name?: string;
  outputs?: Record<string, string>;
  environment?: string | { name: string; deployment?: boolean };
  needs?: string | string[];
  concurrency?: { group: string; 'cancel-in-progress': boolean };
  env?: Record<string, string>;
  permissions: Record<string, string>;
  steps: Step[];
  if?: string;
}

function read(name: string): Record<string, Job> {
  const path = new URL('../../.github/workflows/' + name + '.yml', import.meta.url);
  const workflow = parse(Deno.readTextFileSync(path)) as { jobs: Record<string, Job> };
  return workflow.jobs;
}

Deno.test('release looks for exactly the backend pushes that can issue a verified functions receipt', () => {
  const path = new URL('../../.github/workflows/supabase-deploy.yml', import.meta.url);
  const doc = parse(Deno.readTextFileSync(path)) as { on: { push: object } };
  assertEquals(doc.on.push, { branches: ['main'], paths: deployPaths });
  const { deploy, receipt } = read('supabase-deploy');
  assert(deploy && receipt);
  const before = deploy.steps.findIndex(s => s.id === 'before');
  const smoke = deploy.steps.findIndex(s => s.run?.includes('scripts/smoke-remote.sh "https://$SUPABASE_PROJECT_REF.supabase.co"'));
  const after = deploy.steps.findIndex(s => s.id === 'after');
  assert(0 <= before && before < smoke && smoke < after);
  assertEquals(deploy.steps[after]?.env?.EXPECTED_EDGE, '${{ steps.before.outputs.digest }}');
  assertEquals(deploy.outputs?.digest, '${{ steps.after.outputs.digest }}');
  assertEquals(receipt.needs, 'deploy');
  assertEquals(receipt.if, "github.event_name == 'push'");
  assertEquals(receipt.name, 'Verified functions ${{ needs.deploy.outputs.digest }}');
});

Deno.test('only direct production publication can write the release and record, with isolated store credentials', () => {
  const path = new URL('../../.github/workflows/production.yml', import.meta.url);
  const doc = parse(Deno.readTextFileSync(path)) as { on: object; permissions: object };
  assertEquals(Object.keys(doc.on), ['workflow_dispatch']);
  assertEquals(doc.permissions, {});
  const jobs = read('production');
  assertEquals(Object.keys(jobs), ['health', 'reconcile', 'cancel-reservation']);
  assertEquals(jobs.health?.permissions, { contents: 'read', actions: 'read' });
  assertEquals(jobs.reconcile?.permissions, {
    contents: 'write', 'pull-requests': 'read', actions: 'read', issues: 'read',
    'security-events': 'read', 'vulnerability-alerts': 'read', 'id-token': 'write',
  });
  assertEquals(jobs['cancel-reservation']?.permissions, { contents: 'write' });
  assertEquals(jobs.health?.environment, { name: 'ops', deployment: false });
  for (const id of ['reconcile', 'cancel-reservation']) {
    assertEquals(jobs[id]?.environment, { name: 'release', deployment: false });
    assertEquals(jobs[id]?.needs, 'health');
    assertEquals(jobs[id]?.concurrency, { group: 'play-edits', 'cancel-in-progress': false });
  }
  for (const job of Object.values(jobs)) {
    assertEquals(job.steps[0]?.with?.['persist-credentials'], false);
    for (const step of job.steps) {
      if (step.env?.GH_TOKEN) assertEquals(step.env.GH_TOKEN, '${{ github.token }}');
    }
  }
  assert(!/store-review|approved-rollout|secrets\.(REVIEW_|APPROVED_)/.test(JSON.stringify(jobs)));
  assertEquals(read('release').web?.permissions, { contents: 'read' });
  const sources = ['web', 'candidate', 'production', 'quality', 'health'].map(name =>
    Deno.readTextFileSync(new URL(name + '.mjs', import.meta.url)));
  for (const name of ['production', 'release', 'play-listing', 'supabase-deploy']) {
    sources.push(Deno.readTextFileSync(new URL('../../.github/workflows/' + name + '.yml', import.meta.url)));
  }
  for (const source of sources) {
    assert(!/release-guard|repository_dispatch|RELEASE_GUARD_ENABLED|RELEASE_BOT_TOKEN|SNACKLIST_ACTIONS_READ_TOKEN|VERCEL_OIDC_TOKEN/i.test(source));
  }
  assert(!/api\.github\.com|Authorization|candidate\.mjs/.test(sources[0] ?? ''));
});

Deno.test('the manual reader rehearsal cannot request a publisher, sign a report or write to GitHub', () => {
  const path = new URL('../../.github/workflows/review-access.yml', import.meta.url);
  const doc = parse(Deno.readTextFileSync(path)) as { on: object; permissions: object };
  assertEquals(Object.keys(doc.on), ['workflow_dispatch']);
  assertEquals(doc.permissions, {});
  const jobs = read('review-access');
  assertEquals(Object.keys(jobs), ['readers']);
  const { readers } = jobs;
  assert(readers);
  assertEquals(readers.environment, { name: 'ops', deployment: false });
  assertEquals(readers.permissions, { contents: 'read' });
  assertEquals(readers.if, [
    "github.event_name == 'workflow_dispatch' && github.actor_id == '17020705' &&",
    "github.triggering_actor == github.actor && github.run_attempt == '1' &&",
    "github.repository_id == '1429864759' && github.ref == 'refs/heads/main' && github.ref_protected",
  ].join(' '));
  const [checkout, deno, check] = readers.steps;
  assertEquals(readers.steps.length, 3);
  assert(checkout?.uses?.startsWith('actions/checkout@'));
  assertEquals(checkout?.with, { 'persist-credentials': false });
  assertEquals(deno?.uses, './.github/actions/deno');
  assertEquals(deno?.with?.cache, 'false');
  assertEquals(check?.env, {
    ASC_KEY_ID: '${{ secrets.ASC_KEY_ID }}', ASC_ISSUER_ID: '${{ secrets.ASC_ISSUER_ID }}',
    ASC_KEY_P8: '${{ secrets.ASC_KEY_P8 }}', GOOGLE_PLAY_SERVICE_ACCOUNT_JSON: '${{ secrets.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON }}',
    READ_VERSION: '${{ inputs.version }}', READ_BUILD: '${{ inputs.build }}' });
  assertEquals(check?.run?.trim().replace(/\\\n\s*/g, ''), [
    'deno run --frozen --config scripts/iap/deno.json --no-prompt',
    '--allow-env=ASC_KEY_ID,ASC_ISSUER_ID,ASC_KEY_P8,GOOGLE_PLAY_SERVICE_ACCOUNT_JSON,READ_VERSION,READ_BUILD',
    '--allow-net=api.appstoreconnect.apple.com,androidpublisher.googleapis.com,oauth2.googleapis.com',
    'scripts/iap/review_watch.ts --check-access',
  ].join(' '));
});

Deno.test('all internal jobs depend on one green selection and use only testing credentials', () => {
  const jobs = read('release');
  const group = Object.entries(jobs).filter(([, job]) => job.environment);
  assertEquals(group.map(([id]) => id).sort(), ['android', 'android-build', 'ios', 'plan', 'web']);
  for (const [id, job] of group) {
    const env = job.environment;
    assertEquals(typeof env === 'string' ? env : env?.name, 'internal');
    if (id === 'plan') continue;
    assertEquals(job.needs, id === 'android' ? ['select', 'plan', 'android-build', 'ios'] : ['select', 'plan', 'notes', 'verify']);
    assert(job.if?.includes("needs.plan.outputs.ship == 'true'"));
    assert(job.if?.includes('needs.plan.outputs.attempt == github.run_attempt'));
    assert(job.if?.includes('needs.plan.outputs.sha == needs.select.outputs.sha'));
    const [checkout] = job.steps;
    assert(checkout?.uses?.startsWith('actions/checkout@'));
    assertEquals(checkout?.with?.ref, '${{ needs.plan.outputs.sha }}');
    assertEquals(checkout?.with?.['persist-credentials'], false);
    if (id !== 'web') {
      assertEquals(job.env?.BUILD_NUMBER, '${{ needs.plan.outputs.build_number }}');
      assertEquals(job.env?.RELEASE_VERSION, '${{ needs.plan.outputs.version }}');
    }
  }
  assertEquals(jobs.notes?.if, "needs.select.outputs.inspect == 'true'");
  assertEquals(jobs.plan?.needs, 'select');
  assertEquals(jobs.plan?.if, jobs.notes?.if);
  assertEquals(jobs['play-slot'], undefined);
  assertEquals(jobs.allocated, undefined);
  assert(jobs.report?.steps.some(s => s.run?.includes('$PLANNED != "$GITHUB_RUN_ATTEMPT"')));
  assert(jobs.web?.if?.includes("needs.plan.outputs.refresh == 'false'"));
  assertEquals(jobs.uploaded?.needs, ['plan', 'ios', 'android-build', 'android', 'web']);
  const gate = jobs.uploaded?.if;
  assert(gate?.includes('needs.plan.outputs.attempt == github.run_attempt'));
  for (const id of ['ios', 'android-build', 'android', 'web']) {
    assert(gate?.includes("needs." + id + ".result == 'success'"));
  }
  assert(gate?.includes("needs.android.outputs.uploaded == 'true'"));
  assert(gate?.includes("needs.plan.outputs.refresh == 'true' && needs.web.result == 'skipped' && !needs.web.outputs.artifact"));
  const archive = jobs.uploaded?.steps.filter(s => s.uses?.startsWith('actions/upload-artifact@'));
  assertEquals(archive?.length, 1);
  assertEquals(archive?.[0]?.if, "needs.plan.outputs.refresh == 'false'");
  assertEquals(archive?.[0]?.with?.path, 'candidate.json');
  assertEquals(archive?.[0]?.with?.name, 'candidate-${{ github.run_attempt }}');
});

Deno.test('the internal freeze and explicit purchase switch are checked before either store', () => {
  const jobs = read('release');
  const steps = jobs.plan?.steps;
  assert(steps);
  const first = steps.findIndex(s => s.run?.includes('node scripts/release/internal.mjs'));
  const credentials = steps.findIndex(s => JSON.stringify(s).includes('secrets.'));
  assert(first >= 0 && credentials > first);
  assertEquals(steps[first]?.env, {
    PURCHASES: '${{ vars.REVENUECAT_PURCHASES }}',
    ATTEMPT: '${{ needs.select.outputs.attempt }}',
    PIN: '${{ vars.INTERNAL_BUILD_PIN }}',
    TARGET: '${{ needs.select.outputs.sha }}',
    PLATFORM: '${{ needs.select.outputs.platform }}',
    UPLOAD: '${{ needs.select.outputs.upload }}',
  });
  assertEquals(steps[first]?.run?.trim().split('\n'), [
    'decision="$(node scripts/release/internal.mjs)"',
    '[[ "$decision" == allowed ]]',
    'echo "pin=$PIN" >> "$GITHUB_OUTPUT"',
    'echo "purchases=$PURCHASES" >> "$GITHUB_OUTPUT"',
  ]);
  assert(steps.findIndex(s => s.uses?.startsWith('google-github-actions/auth@')) > first);
  assert(steps.findIndex(s => s.run?.includes('fastlane ios preflight')) > first);
  assert(steps.findIndex(s => s.run?.includes('plan.sh confirm')) > first);
  assert(steps.findIndex(s => s.run?.includes('allocation.mjs')) > first);
});

Deno.test('queued jobs recheck the internal hold and purchase switch immediately after checkout', () => {
  const jobs = read('release');
  assertEquals(jobs.plan?.outputs?.pin, '${{ steps.inputs.outputs.pin }}');
  assertEquals(jobs.plan?.outputs?.purchases, '${{ steps.inputs.outputs.purchases }}');
  for (const id of ['ios', 'android-build', 'android', 'web']) {
    const steps = jobs[id]?.steps;
    assert(steps?.[0]?.uses?.startsWith('actions/checkout@'));
    assertEquals(steps?.[1]?.env, {
      PIN: '${{ vars.INTERNAL_BUILD_PIN }}',
      PLANNED_PIN: '${{ needs.plan.outputs.pin }}',
      PURCHASES: '${{ vars.REVENUECAT_PURCHASES }}',
      PLANNED_PURCHASES: '${{ needs.plan.outputs.purchases }}',
    });
    assertEquals(steps?.[1]?.if, undefined);
    assertEquals(steps?.[1]?.run?.trim().split('\n'), [
      '[[ -n "$PIN" && "$PIN" != hold && "$PIN" == "$PLANNED_PIN" ]]',
      '[[ -n "$PURCHASES" && "$PURCHASES" == "$PLANNED_PURCHASES" ]]',
    ]);
  }
});

Deno.test('the internal signer cannot use publisher credentials or configure the release identity', () => {
  const jobs = read('release');
  const source = Deno.readTextFileSync(new URL('../../.github/workflows/release.yml', import.meta.url));
  const trust = Deno.readTextFileSync(new URL('play-internal-identity.cel', import.meta.url));
  assert(source.includes('projects/1023711338330/locations/global/workloadIdentityPools/snacklist-internal/providers/github-actions'));
  assert(source.includes('play-internal@family-groceries-ci.iam.gserviceaccount.com'));
  assert(!/play-release@|secrets\.(APP_STORE_CONNECT_|MATCH_DEPLOY_KEY)|production\.yml/.test(source));
  for (const check of [
    "assertion.repository_id == '1429864759'",
    "assertion.repository_owner_id == '267752722'",
    "assertion.ref == 'refs/heads/main'",
    "string(assertion.ref_protected) == 'true'",
    "assertion.environment == 'internal'",
    "assertion.sub == 'repo:trost-systems@267752722/snacklist@1429864759:environment:internal'",
    "assertion.runner_environment == 'github-hosted'",
    "assertion.workflow_ref == 'trost-systems/snacklist/.github/workflows/release.yml@refs/heads/main'",
    "assertion.workflow_sha == assertion.sha",
    "assertion.actor_id in ['17020705', '341616691']",
  ]) assert(trust.includes(check), check);
  assert(!/production\.yml|pull_request|:environment:release|repository_dispatch/.test(trust));
  assertEquals(Object.keys(jobs).filter(id => jobs[id]?.permissions['id-token'] === 'write').sort(), ['android', 'plan']);
  const ios = JSON.stringify(jobs.ios);
  assert(ios.includes('secrets.INTERNAL_MATCH_DEPLOY_KEY') && ios.includes('secrets.TESTFLIGHT_API_KEY_P8'));
  const check = jobs.plan?.steps.find(s => s.id === 'credentials')?.env;
  assert(check?.IOS_READY?.includes("secrets.MATCH_PASSWORD != ''"));
  assert(check?.ANDROID_READY?.includes("secrets.ANDROID_KEYSTORE_BASE64 != ''"));
  assert(!/\bsecrets\.(?:MATCH_PASSWORD|ANDROID_KEYSTORE_BASE64|INTERNAL_MATCH_DEPLOY_KEY)\s*}}/.test(JSON.stringify(jobs.plan)));
});

Deno.test('internal builds confirm green CI and bind both store purchase keys without contacting Guard', () => {
  const jobs = read('release');
  assert(!/play-availability|release-guard|register-guard|\/api\/signals/i.test(JSON.stringify(jobs)));
  assertEquals(jobs.plan?.steps.find(s => s.id === 'decide')?.run, 'scripts/release/plan.sh confirm');
  for (const [id, key] of [['ios', 'REVENUECAT_APPLE_API_KEY'], ['android-build', 'REVENUECAT_GOOGLE_API_KEY']] as const) {
    const build = jobs[id]?.steps.find(s => s.env?.[key]);
    assertEquals(build?.env?.[key], '${{ secrets.' + key + ' }}');
    assertEquals(build?.env?.REVENUECAT_PURCHASES, '${{ needs.plan.outputs.purchases }}');
    assert(build?.run?.includes(key + ':?missing purchase configuration'));
  }
  assert(jobs.uploaded?.steps.some(s => s.run?.includes('purchases:$purchases') &&
    s.env?.PURCHASES === '${{ needs.plan.outputs.purchases }}'));
});

Deno.test('only the two matching dispatchers on main can select a release, list, promote, deploy or publish', () => {
  const production = read('production');
  const context = {
    'event_name': 'workflow_dispatch', 'run_attempt': '1', 'repository_id': '1429864759',
    ref: 'refs/heads/main', 'ref_protected': true, actor: 'bot', 'triggering_actor': 'bot', 'actor_id': '341616691',
  };
  const needs = { health: { result: 'success' } };
  for (const job of [read('release').select, read('play-listing').listing, read('play-promote').promote,
    read('supabase-deploy').deploy, production.health, production.reconcile, production['cancel-reservation']]) {
    const allowed = (patch: Record<string, unknown>) => evaluate(job?.if?.replace('!cancelled()', 'true'),
      { github: { ...context, ...patch }, vars: {}, needs, inputs: { action: job === production['cancel-reservation'] ? 'cancel' : 'submit' } });
    assertEquals(allowed({}), 'true');
    assertEquals(allowed({ 'actor_id': '17020705' }), 'true');
    for (const patch of [{ 'actor_id': '371076044' }, { 'actor_id': '1' }, { 'triggering_actor': 'other' },
      { ref: 'refs/heads/topic' }, { 'repository_id': '1' }]) assertEquals(allowed(patch), 'false');
    if (job === production.health || job === production.reconcile || job === production['cancel-reservation']) {
      assertEquals(allowed({ 'run_attempt': '2' }), 'false');
      assertEquals(allowed({ 'ref_protected': false }), 'false');
    }
  }
  const policy = Deno.readTextFileSync(new URL('play-identity.cel', import.meta.url));
  assert(!policy.includes('repository_dispatch'));
  assert(policy.includes("assertion.event_name == 'workflow_dispatch' && assertion.actor_id in ['17020705', '341616691']"));
  for (const name of ['play-listing', 'supabase-deploy']) {
    assert(!/release-guard|register-guard|production\.mjs/.test(JSON.stringify(read(name))));
  }
});

Deno.test('dispatch checks the matched release, health, Premium and backend before store actions', () => {
  const path = new URL('../../.github/workflows/production.yml', import.meta.url);
  const doc = parse(Deno.readTextFileSync(path)) as { on: { workflow_dispatch: {
    inputs: Record<string, { required: boolean; options?: string[]; default?: string }>;
  } } };
  const inputs = doc.on.workflow_dispatch.inputs;
  assertEquals(Object.keys(inputs), ['action', 'release_run', 'build', 'iap_ids']);
  assertEquals(Object.keys(inputs).filter(key => inputs[key]?.required), ['action', 'release_run', 'build']);
  assertEquals(inputs['iap_ids']?.default, '');
  assertEquals(inputs.action?.options, ['health', 'submit', 'rollout', 'publish', 'reconcile', 'cancel']);
  assertEquals(inputs.action?.default, 'health');
  const { health, reconcile } = read('production');
  assert(health && reconcile);
  const direct = health.steps.find(s => s.id === 'direct');
  assertEquals(direct?.if, undefined);
  assertEquals(direct?.run, 'node scripts/release/health.mjs');
  assertEquals(direct?.env?.RELEASE_RUN, '${{ inputs.release_run }}');
  assertEquals(direct?.env?.EXPECTED_BUILD, '${{ inputs.build }}');
  assertEquals(health.outputs?.candidate, '${{ steps.direct.outputs.candidate }}');
  assertEquals(reconcile.env?.DIRECT_ACTION, '${{ inputs.action }}');
  const plan = reconcile.steps.find(s => s.id === 'plan');
  assertEquals(plan?.env?.DIRECT_CANDIDATE, '${{ needs.health.outputs.candidate }}');
  const quality = reconcile.steps.find(s => s.run === 'node scripts/release/quality.mjs github');
  assertEquals(quality?.env?.LIVE_EDGE, '${{ needs.health.outputs.digest }}');
  assertEquals(quality?.env?.LAUNCH_PRICES, '${{ steps.plan.outputs.launch_prices }}');
  for (const run of ['node scripts/release/quality.mjs advisors', 'node scripts/release/edge-inventory.mjs']) {
    assertEquals(health.steps.find(s => s.run === run)?.if, "inputs.action != 'cancel'");
  }
  const premium = health.steps.find(s => s.run === 'node scripts/release/premium-readiness.mjs');
  for (const action of inputs.action?.options ?? []) {
    assertEquals(evaluate(premium?.if, { inputs: { action } }), String(!['health', 'cancel'].includes(action)));
  }
  let last = -1;
  for (const command of ['node scripts/release/production.mjs plan', 'node scripts/release/quality.mjs github',
    'scripts/release/security.sh', 'scripts/smoke-remote.sh', 'bundle exec fastlane ios publication',
    'bundle exec fastlane android publication', 'node scripts/release/production.mjs qualify']) {
    const index = reconcile.steps.findIndex(s => s.run === command);
    assert(index > last && reconcile.steps[index]?.if === undefined, command);
    last = index;
  }
});

Deno.test('only an explicit Android-only build can upload without a successful TestFlight job', () => {
  const jobs = read('release');
  assertEquals(jobs['android-build']?.needs, ['select', 'plan', 'notes', 'verify']);
  assertEquals(jobs.android?.if?.replace(/\s+/g, ' '), [
    "needs.select.result == 'success' && needs.plan.result == 'success' && !cancelled()",
    "&& needs.plan.outputs.ship == 'true' && needs.plan.outputs.attempt == github.run_attempt",
    "&& needs.plan.outputs.sha == needs.select.outputs.sha && needs.android-build.result == 'success'",
    "&& ((needs.select.outputs.platform == 'both' && needs.ios.result == 'success')",
    "|| (needs.select.outputs.platform == 'android' && needs.ios.result == 'skipped'))",
  ].join(' '));
});

Deno.test('only Apple inspection for submit and the Apple submission receive the purchase allowlist', () => {
  const { reconcile } = read('production');
  assert(reconcile);
  const steps = reconcile.steps;
  const [inspect, submit] = steps.filter(s => s.run === 'bundle exec fastlane ios publication');
  assert(inspect && submit);
  assert(steps.indexOf(inspect) < steps.findIndex(s => s.id === 'qualify'));
  assertEquals(inspect.env?.STORE_ACTION, undefined);
  assertEquals(steps.filter(s => s.env?.IAP_IDS), [inspect, submit]);
  const inputs = { 'iap_ids': 'subscription:123@v1,iap:456' };
  for (const action of ['health', 'submit', 'rollout', 'publish', 'reconcile', 'cancel']) {
    const context = { inputs: { ...inputs, action } };
    assertEquals(evaluate(inspect.env?.IAP_IDS, context), action === 'submit' ? inputs['iap_ids'] : '');
  }
  for (const operation of ['submit-apple', 'release-apple']) {
    const context = { steps: { qualify: { outputs: { operation } } }, inputs };
    assertEquals(evaluate(submit.env?.IAP_IDS, context), operation === 'submit-apple' ? inputs['iap_ids'] : '');
  }
});

Deno.test('Production reserves before submission and a hold acquired after planning skips Play auth and upload', () => {
  const { plan, android, uploaded } = read('release');
  const { reconcile } = read('production');
  assert(plan && android && reconcile);
  assertEquals(android.concurrency, reconcile.concurrency);
  const steps = reconcile.steps;
  const reserve = steps.findIndex(s => s.run === 'node scripts/release/production.mjs reservation');
  const submit = steps.findIndex(s => s.if?.includes("steps.qualify.outputs.operation == 'submit-apple'") &&
    s.run === 'bundle exec fastlane ios publication');
  assert(steps.findIndex(s => s.id === 'qualify') < reserve && reserve < submit);
  assertEquals(steps[reserve]?.env, {
    GH_TOKEN: '${{ github.token }}', RESERVATION_OPERATION: '${{ steps.qualify.outputs.operation }}',
  });
  for (const operation of ['submit-apple', 'submit-play', 'clear-reservation', 'wait', 'web']) {
    const context = { steps: { qualify: { outputs: { operation } } } };
    assertEquals(evaluate(steps[reserve]?.if, context), String(!['wait', 'web'].includes(operation)));
  }
  for (const job of [plan, android]) {
    const check = job.steps.findIndex(s => s.id === 'reservation');
    assert(check >= 0);
    assertEquals(job.permissions.contents, 'read');
    assertEquals(job.steps[check]?.env, { GH_TOKEN: '${{ github.token }}' });
    assertEquals(job.steps[check]?.run, 'node ' + (job === android ? '../' : '') +
      'scripts/release/play-reservation.mjs >> "$GITHUB_OUTPUT"');
    const gated = job === plan ? job.steps.filter(s => s.id === 'decide') :
      job.steps.filter(s => s.uses?.startsWith('google-github-actions/auth@') || s.id === 'upload');
    assertEquals(gated.length, job === plan ? 1 : 2);
    for (const [upload, available, allowed] of [
      ['true', 'false', 'false'], ['true', '', 'false'], ['true', 'true', 'true'], ['false', '', 'true'],
    ] as const) {
      const context = { needs: { select: { outputs: { upload } } }, steps: {
        credentials: { outputs: { android: 'true' } }, reservation: { outputs: { available } },
      } };
      assertEquals(evaluate(job.steps[check]?.if, context), upload);
      for (const step of gated) {
        assert(check < job.steps.indexOf(step));
        assertEquals(evaluate(step.if, context), allowed);
      }
    }
  }
  assertEquals(android.outputs?.uploaded, '${{ steps.upload.outputs.uploaded }}');
  assert(uploaded?.if?.includes("needs.android.outputs.uploaded == 'true'"));
});

Deno.test('Android planning holds the Play edit lock while reading the inventory', () => {
  const { plan, android } = read('release');
  assert(plan && android);
  assertEquals(plan.concurrency, {
    group: "${{ needs.select.outputs.platform == 'ios' && format('ios-plan-{0}', github.run_id) || 'play-edits' }}",
    'cancel-in-progress': false,
  });
  assertEquals(android.concurrency, { group: 'play-edits', 'cancel-in-progress': false });
  const decide = plan.steps.findIndex(s => s.id === 'decide');
  const credentials = plan.steps.findIndex(s => s.uses?.startsWith('google-github-actions/auth@'));
  const inventory = plan.steps.findIndex(s => s.run === 'bundle exec fastlane android snapshot');
  const allocate = plan.steps.findIndex(s => s.id === 'allocate');
  assert(decide >= 0 && decide < credentials && credentials < inventory && inventory < allocate);
  for (const step of [credentials, inventory]) {
    assertEquals(plan.steps[step]?.if, "steps.decide.outputs.ship == 'true' && steps.credentials.outputs.android == 'true'");
  }
  assertEquals(plan.steps[inventory]?.env?.PLAY_JSON, '${{ runner.temp }}/play.json');
  assertEquals(plan.steps[allocate]?.env?.PLAY_JSON, plan.steps[inventory]?.env?.PLAY_JSON);
});

Deno.test('the builder has no Play access and the locked uploader verifies the signed artifact before authentication', () => {
  const jobs = read('release');
  const upload = jobs.android;
  assert(upload);
  assertEquals(upload.concurrency, { group: 'play-edits', 'cancel-in-progress': false });
  assertEquals(jobs['android-build']?.permissions['id-token'], undefined);
  assertEquals(jobs['android-build']?.concurrency, undefined);
  const builder = jobs['android-build'];
  assert(builder);
  const archives = builder.steps.filter(s => s.uses?.startsWith('actions/upload-artifact@'));
  assertEquals(archives.length, 1);
  const archive = archives[0];
  assert(archive);
  assertEquals(archive.if, undefined);
  assertEquals(archive.with?.path, '${{ runner.temp }}/snacklist-bundle/app-release.aab.age');
  assertEquals(archive.with?.['if-no-files-found'], 'error');
  assertEquals(Number(archive.with?.['retention-days']), 1);
  assert(!upload.steps.some(s => s.uses?.startsWith('actions/upload-artifact@')));
  const encrypt = builder.steps.find(s => s.id === 'encrypt');
  assert(encrypt);
  assertEquals(encrypt.if, undefined);
  assertEquals(encrypt.env, { AAB_RECIPIENT: '${{ vars.INTERNAL_AAB_AGE_RECIPIENT }}' });
  assertEquals(encrypt.run, '../scripts/release/private-aab.sh encrypt');
  const signed = builder.steps.findIndex(s => s.id === 'bundle' && s.run?.includes('check-aab.sh'));
  assert(signed >= 0 && signed < builder.steps.indexOf(encrypt) && builder.steps.indexOf(encrypt) < builder.steps.indexOf(archive));
  assert(jobs.plan?.steps.find(s => s.id === 'allocate')?.run?.includes('git cat-file -e "$SHA:scripts/release/private-aab.sh"'));
  assert(jobs.plan?.steps.find(s => s.id === 'credentials')?.run?.includes('$AAB_KEY_READY != true'));
  assertEquals(jobs.plan?.steps.find(s => s.id === 'credentials')?.env?.AAB_KEY_READY,
    "${{ vars.INTERNAL_AAB_AGE_RECIPIENT != '' && secrets.INTERNAL_AAB_AGE_IDENTITY != '' }}");
  assertEquals(JSON.stringify(upload).match(/secrets\.\w+/g), ['secrets.INTERNAL_AAB_AGE_IDENTITY']);
  assertEquals(JSON.stringify(jobs).match(/secrets\.INTERNAL_AAB_AGE_IDENTITY/g)?.length, 2);
  const steps = upload.steps;
  const receipt = steps.findIndex(s => s.run?.includes('$ARTIFACT =~ ^[1-9][0-9]*$'));
  const download = steps.findIndex(s => s.with?.['digest-mismatch'] === 'error');
  const decrypt = steps.findIndex(s => s.id === 'decrypt');
  assertEquals(steps[decrypt]?.if, undefined);
  assertEquals(steps[decrypt]?.env, {
    AAB_RECIPIENT: '${{ vars.INTERNAL_AAB_AGE_RECIPIENT }}',
    AAB_IDENTITY: '${{ secrets.INTERNAL_AAB_AGE_IDENTITY }}',
  });
  assertEquals(steps[decrypt]?.run, '../scripts/release/private-aab.sh decrypt');
  assertEquals(steps[download]?.with?.path, '${{ runner.temp }}/snacklist-bundle');
  const check = steps.findIndex(s => s.run?.includes('check-aab.sh'));
  const auth = steps.findIndex(s => s.uses?.startsWith('google-github-actions/auth@'));
  const send = steps.findIndex(s => s.id === 'upload');
  assert(0 <= receipt && receipt < download && download < decrypt && decrypt < check && check < auth && auth < send);
  assertEquals(steps[receipt]?.env?.ARTIFACT, '${{ needs.android-build.outputs.artifact }}');
  assertEquals(steps[receipt]?.env?.EXPECTED, '${{ needs.android-build.outputs.digest }}');
  assert(steps[receipt]?.run?.includes('$EXPECTED =~ ^[0-9a-f]{64}$'));
  assertEquals(steps[download]?.with?.['artifact-ids'], '${{ needs.android-build.outputs.artifact }}');
  assertEquals(steps[check]?.env?.EXPECTED, '${{ needs.android-build.outputs.digest }}');
  assert(steps[check]?.run?.includes('sha256sum --check'));
  assert(steps[send]?.run?.includes('fastlane android internal'));
});

Deno.test('web continuation repeats only inspections after releasing Apple and needs fresh proof', () => {
  const steps = read('production').reconcile?.steps;
  assert(steps);
  const i = steps.findIndex(s => s.id === 'distributed');
  assert(i > steps.findIndex(s => s.id === 'qualify'));
  const [apple, auth, play, verify, publish] = steps.slice(i);
  assertEquals(steps.length, i + 5);
  assertEquals(apple?.if, "steps.qualify.outputs.operation == 'release-apple'");
  assert(apple?.run?.includes('fastlane ios confirm_publication'));
  assertEquals(apple?.env?.STORE_RESULT, '${{ runner.temp }}/apple-public.json');
  assert(auth?.uses?.startsWith('google-github-actions/auth@'));
  assertEquals(play?.run, 'bundle exec fastlane android publication');
  assertEquals(play?.env?.STORE_RESULT, '${{ runner.temp }}/play-public.json');
  for (const step of [apple, play]) {
    assertEquals(step?.env?.STORE_ACTION, 'inspect');
    assertEquals(step?.env?.PUBLICATION_GRANT, undefined);
  }
  for (const step of [auth, play, verify]) assertEquals(step?.if, "steps.distributed.outputs.live == 'true'");
  assertEquals(verify?.id, 'public');
  assertEquals(verify?.run, 'node scripts/release/production.mjs confirm-public');
  assertEquals(publish?.run, 'node scripts/release/production.mjs publish');
  assertEquals(publish?.env?.GH_TOKEN, '${{ github.token }}');
  for (const operation of ['wait', 'submit-apple', 'submit-play', 'release-apple', 'web']) {
    for (const verified of ['true', 'false']) {
      const steps = { qualify: { outputs: { operation } }, public: { outputs: { verified } } };
      assertEquals(evaluate(publish?.if, { steps }), String(operation === 'web' || verified === 'true'));
    }
  }
});

const ci = parse(Deno.readTextFileSync(new URL('../../.github/workflows/ci.yml', import.meta.url))) as {
  on: { push: object; schedule: object; workflow_call: object };
  permissions: Record<string, string>;
  concurrency: { group: string; 'cancel-in-progress': string };
  jobs: Record<string, Job>;
};

Deno.test('only ready runs of the same PR can displace one another', () => {
  const { concurrency } = ci;
  const group = (event: string, id: number, ref: string, draft = false) => {
    const github = {
      workflow: 'CI', 'event_name': event, 'run_id': String(id), ref,
      sha: event === 'pull_request' ? String(id).repeat(40) : 'a'.repeat(40),
      event: event === 'pull_request' ? { 'pull_request': { draft } } : {},
    };
    assertEquals(evaluate(concurrency['cancel-in-progress'], { github }), String(event === 'pull_request' && !draft));
    return evaluate(concurrency.group, { github });
  };
  const pr = 'refs/pull/42/merge';
  const ready = group('pull_request', 1, pr);
  assertEquals(group('pull_request', 2, pr), ready);
  assert(group('pull_request', 3, 'refs/pull/43/merge') !== ready);
  assert(group('pull_request', 4, pr, true) !== ready);
  for (const event of ['push', 'schedule', 'workflow_dispatch', 'merge_group']) {
    assert(group(event, 5, 'refs/heads/main') !== group(event, 6, 'refs/heads/main'));
  }
});

Deno.test('Release keeps push CI on main and Production gets a full nightly run', () => {
  assertEquals(ci.on.push, { branches: ['main'] });
  assertEquals(ci.on.schedule, [{ cron: '17 1 * * *' }]);
  const filter = ci.jobs.changes?.steps.find(s => s.id === 'filter')?.run;
  assert(filter?.includes('*) scripts/ci-changes.sh | tee -a "$GITHUB_OUTPUT" ;;'));
});

Deno.test('main pushes run only the guards, with schedule repair and nightly reporting isolated from verification', () => {
  const { jobs } = ci;
  const github = { 'event_name': 'push', 'repository_id': String(repoId) };
  const outputs = { heavy: 'false', stack: 'false', app: 'false', native: 'false', fastlane: 'false', emails: 'false', db: 'false' };
  const needs = { changes: { result: 'success', outputs } };
  for (const [id, job] of Object.entries(jobs)) {
    if (id === 'ci-ok' || id === 'lint' || id === 'changes') continue;
    assertEquals(evaluate(job.if, { github, needs, inputs: {} }), 'false', id);
  }
  assertEquals(jobs.lint?.needs, 'changes');
  assertEquals(jobs.lint?.if, undefined);
  assert(jobs.lint?.steps.some(s => s.run === 'scripts/gates/gitleaks.sh' && !s.if));
  const command = jobs.lint?.steps.find(s => s.run?.startsWith('scripts/gates/lint.sh '))?.run;
  const mode = command?.slice('scripts/gates/lint.sh '.length);
  assertEquals(evaluate(mode, { github, inputs: {} }), '--push-guards');
  for (const event of ['workflow_run', 'workflow_dispatch', 'schedule', 'pull_request', 'merge_group']) {
    assertEquals(evaluate(mode, { github: { 'event_name': event }, inputs: {} }), '');
  }
  const file = new URL('../../.github/workflows/ci-maintenance.yml', import.meta.url);
  const maintenance = parse(Deno.readTextFileSync(file)) as { on: object; permissions: object; jobs: Record<string, Job> };
  assertEquals(maintenance.on, { push: ci.on.push, workflow_run: { workflows: ['CI'], types: ['completed'], branches: ['main'] } });
  assertEquals(maintenance.permissions, {});
  const repair = maintenance.jobs['keepalive-schedule'];
  assertEquals(repair?.if, "github.event_name == 'push'");
  assertEquals(repair?.permissions, { actions: 'write' });
  const report = maintenance.jobs['nightly-report'];
  assertEquals(report?.permissions, { issues: 'write' });
  for (const event of ['push', 'workflow_dispatch', 'pull_request', 'schedule']) {
    const run = { event, 'workflow_id': 393139098, 'head_repository': { id: repoId }, conclusion: 'failure' };
    const context = { github: { ...github, 'event_name': 'workflow_run', event: { 'workflow_run': run } } };
    assertEquals(evaluate(report?.if, context), String(event === 'schedule'));
    run.head_repository.id++;
    assertEquals(evaluate(report?.if, context), 'false');
  }
});

Deno.test('Release calls the complete suite read-only at the planned SHA, never offering it to the private Mac', () => {
  const { verify } = read('release');
  assert(verify);
  assertEquals(verify.needs, ['select', 'plan']);
  assertEquals(verify.name, 'Verify ${{ needs.plan.outputs.sha }}');
  assertEquals(verify.uses, './.github/workflows/ci.yml');
  assertEquals(verify.with, { candidate_sha: '${{ needs.plan.outputs.sha }}' });
  assert(!('secrets' in verify));
  assertEquals(ci.on.workflow_call, {
    inputs: { candidate_sha: { required: true, type: 'string' } },
    outputs: { verified_sha: { value: '${{ jobs.ci-ok.outputs.verified_sha }}' } },
  });
  assertEquals(ci.jobs['ci-ok']?.outputs, { verified_sha: '${{ steps.verified.outputs.sha }}' });
  assertEquals(ci.jobs['ci-ok']?.steps.at(-1), {
    id: 'verified', if: "inputs.candidate_sha != ''", env: { SHA: '${{ inputs.candidate_sha }}' },
    run: 'echo "sha=$SHA" >> "$GITHUB_OUTPUT"',
  });
  assertEquals(ci.jobs.e2e?.steps.find(s => s.run?.includes('scripts/gates/e2e.sh'))?.env?.FG_RELEASE_VERIFY,
    "${{ inputs.candidate_sha != '' }}");
  assertEquals(ci.jobs.changes?.steps.find(s => s.id === 'filter')?.env?.CANDIDATE_SHA, '${{ inputs.candidate_sha }}');
  assert(Object.values(verify.permissions).every(scope => scope === 'read'));
  const inputs = { 'candidate_sha': 'a'.repeat(40) };
  const github = { sha: 'b'.repeat(40), 'run_attempt': '1' };
  for (const [id, job] of Object.entries(ci.jobs)) {
    assert(!job.environment && !JSON.stringify(job).includes('secrets.'), id);
    for (const [scope, permission] of Object.entries(job.permissions ?? ci.permissions)) {
      assertEquals(permission, 'read', id);
      assertEquals(verify.permissions[scope], 'read', scope);
    }
    if (id === 'ci-ok') continue;
    const checkouts = job.steps.filter(s => s.uses?.startsWith('actions/checkout@'));
    assertEquals(checkouts.length, 1, id);
    const ref = checkouts[0]?.with?.ref;
    assert(typeof ref === 'string');
    assertEquals(evaluate(ref, { inputs, github }), inputs.candidate_sha, id);
    assertEquals(evaluate(ref, { inputs: {}, github }), github.sha, id);
  }
  const vars = { 'SNACKLIST_MAC_CI_KEY': 'present' };
  assertEquals(evaluate(ci.jobs.mac?.steps[0]?.if, { inputs, github, vars }), 'false');
});

Deno.test('missing jobs or queue reuse cannot satisfy full verification', () => {
  const rollup = ci.jobs['ci-ok'];
  assert(rollup && Array.isArray(rollup.needs));
  const inputs = { 'candidate_sha': 'a'.repeat(40) };
  const needs = Object.fromEntries(rollup.needs.map(id =>
    [id, { result: 'success', outputs: { tested: 'success', native: 'true' } }]));
  for (const event of ['schedule', 'workflow_dispatch', 'workflow_run']) {
    const github = { 'event_name': event };
    const blocked = (jobs: object) => rollup.steps.filter(s => s.run === 'exit 1').some(s =>
      evaluate(s.if, { inputs: event === 'workflow_run' ? inputs : {}, github, needs: jobs }) === 'true');
    assert(!blocked(needs));
    for (const id of rollup.needs) {
      assert(blocked({ ...needs, [id]: undefined }), id);
      assert(blocked({ ...needs, [id]: { result: 'skipped' } }), id);
    }
    assert(blocked({ ...needs, android: { result: 'success', outputs: { reused: 'success' } } }));
  }
});

Deno.test('every shipping plan requires a successful matching verification before any build', () => {
  const jobs = read('release');
  const sha = 'a'.repeat(40);
  const other = 'b'.repeat(40);
  const select = { outputs: { sha, platform: 'both' } };
  const plan = { outputs: { sha, attempt: '2', ship: 'true', refresh: 'false' } };
  const github = { 'run_attempt': '2', sha: other };
  const verify = { result: 'success', outputs: { 'verified_sha': sha } };
  const needs = { select, plan, verify };
  assertEquals(evaluate(jobs.verify?.if, { needs, github }), 'true');
  for (const patch of [{ ship: 'false' }, { attempt: '1' }, { sha: other }, { sha: '' }]) {
    const stale = { ...needs, plan: { outputs: { ...plan.outputs, ...patch } } };
    assertEquals(evaluate(jobs.verify?.if, { needs: stale, github }), 'false');
  }
  for (const id of ['ios', 'android-build', 'web']) {
    assertEquals(evaluate(jobs[id]?.if, { needs, github }), 'true');
    for (const proof of [undefined, { ...verify, result: 'failure' }, { ...verify, result: 'skipped' },
      { ...verify, result: 'cancelled' }, { result: 'success', outputs: {} },
      { result: 'success', outputs: { 'verified_sha': other } }]) {
      const context = { github, needs: { ...needs, verify: proof } };
      assertEquals(evaluate(jobs[id]?.if, context), 'false', id);
      assertEquals(evaluate(jobs.report?.steps.at(-1)?.env?.VERIFY, context), 'failure');
    }
  }
});

Deno.test('a non-native change skips all platform runners and ci-ok still rejects failed checks', () => {
  const { jobs } = ci;
  const needs = { changes: { result: 'success', outputs: { native: 'false' } } };
  const platforms = ['android', 'mac', 'ios', 'ios-storekit'];
  for (const name of platforms) assertEquals(evaluate(jobs[name]?.if, { needs }), 'false');
  const skipped = Object.fromEntries(platforms.map(name => [name, { result: 'skipped' }]));
  const stop = jobs['ci-ok']?.steps[0]?.if;
  for (const result of ['success', 'failure', 'cancelled']) {
    assertEquals(evaluate(stop, { needs: { ...needs, ...skipped, lint: { result } } }), String(result !== 'success'));
  }
  assertEquals(evaluate(stop, { needs: { ...skipped, changes: { result: 'success', outputs: {} } } }), 'true');
});

Deno.test('merge groups validate the whole changelog range even for a dependency bump', () => {
  const { lint } = read('ci');
  assert(lint);
  const checkout = lint.steps.find(s => s.uses?.startsWith('actions/checkout@'));
  assertEquals(String(checkout?.with?.['fetch-depth']), '0');
  const check = lint.steps.find(s => s.run === 'scripts/gates/changelog.sh');
  assert(check?.if?.includes("github.event_name == 'merge_group' || (github.event_name == 'pull_request'"));
  assert(check?.if?.includes("github.actor != 'dependabot[bot]'"));
  const pin = lint.steps.find(s => s.id === 'candidate-base');
  assert(pin && check && lint.steps.indexOf(pin) < lint.steps.indexOf(check));
  assertEquals(pin.if, "${{ !cancelled() && inputs.candidate_sha != '' }}");
  assertEquals(pin.env?.CANDIDATE_SHA, '${{ inputs.candidate_sha }}');
  assert(pin.run?.includes('gate=scripts/gates/changelog.sh'));
});

Deno.test('queue reuse only skips duplicate gates and keeps an independent CI rollup', () => {
  const jobs = read('ci');
  const steps = jobs.changes?.steps;
  assert(steps);
  const marker = steps.find(s => s.name?.startsWith('PR range '));
  assert(marker);
  assertEquals(marker.name, 'PR range ${{ github.event.pull_request.number }} ${{ steps.filter.outputs.range }}');
  assertEquals(marker?.if, "github.event_name == 'pull_request' && github.event.pull_request.base.ref == 'main' && !github.event.pull_request.stack");
  assertEquals(marker.run, 'test "$(git rev-parse HEAD)" = "$GITHUB_SHA"');
  const filter = steps.find(s => s.id === 'filter')?.run;
  assert(filter?.includes("git show -s --format='%P %T' HEAD"));
  assert(filter);
  assertEquals(filter.match(/node scripts\/ci\/queue-reuse\.mjs[^;)]*/g), ['node scripts/ci/queue-reuse.mjs']);
  const group = filter.split('merge_group)')[1]?.split(';;')[0];
  assert(group?.includes(`plan="$(node scripts/ci/queue-reuse.mjs)" || plan=''`));
  for (const key of ['android_from', 'reused_ios']) {
    assertEquals(jobs.changes?.outputs?.[key], '${{ steps.filter.outputs.' + key + ' }}');
  }
  assert(!group?.includes('reuse=true'));
  assertEquals(jobs.lint?.if, undefined);
  assertEquals(jobs.site?.if, "inputs.candidate_sha != '' || github.event_name != 'push'");
  for (const name of ['lint', 'site']) assert(jobs['ci-ok']?.needs?.includes(name));
});

Deno.test('selected native jobs prove the actual gate ran before ci-ok can pass', () => {
  const jobs = read('ci');
  const stop = jobs['ci-ok']?.steps[0];
  assert(stop);
  assertEquals(stop.if?.replace(/\s+/g, ' '), [
    "contains(needs.*.result, 'failure') || contains(needs.*.result, 'cancelled') ||",
    "needs.changes.result != 'success' || needs.lint.result != 'success' || (needs.changes.outputs.native != 'false' &&",
    "((needs.android.outputs.tested != 'success' && needs.android.outputs.reused != 'success') ||",
    "(needs.ios.outputs.tested != 'success' && needs.changes.outputs.reused_ios != 'ios') ||",
    "(needs.ios-storekit.outputs.tested != 'success' && needs.changes.outputs.reused_ios != 'ios-storekit')))",
  ].join(' '));
  assertEquals(stop.run, 'exit 1');
  for (const job of ['android', 'ios', 'ios-storekit']) {
    assertEquals(jobs[job]?.outputs?.tested, job === 'android' ? '${{ steps.native.outcome }}' :
      "${{ runner.os == 'Linux' && steps.proof.outcome || steps.native.outcome }}");
    assertEquals(jobs[job]?.steps.find(s => s.id === 'native')?.run, 'scripts/gates/' + job + '.sh');
  }
  const android = jobs.android;
  assert(android);
  assertEquals(android.env?.ANDROID_FROM, '${{ needs.changes.outputs.android_from }}');
  assertEquals(android.outputs?.reused, '${{ steps.reuse.outcome }}');
  assertEquals(android.steps[0], {
    name: 'Reuse Android from queue run ${{ env.ANDROID_FROM }}',
    id: 'reuse', if: "env.ANDROID_FROM != ''",
    run: 'test "$GITHUB_EVENT_NAME" = merge_group && test "$GITHUB_RUN_ATTEMPT" = 1',
  });
  for (const step of android.steps.slice(1)) assertEquals(step.if, "env.ANDROID_FROM == ''");
});

Deno.test('the Mac supplies a signed result only, with hosted gates for missing or stale proofs', () => {
  const jobs = read('ci');
  const mac = jobs.mac;
  assert(mac);
  assertEquals(mac.needs, 'changes');
  assertEquals(mac.if, "needs.changes.outputs.native == 'true'");
  assertEquals(mac['runs-on'], 'ubuntu-24.04');
  assertEquals(mac.permissions, { contents: 'read', statuses: 'read' });
  assertEquals(mac.outputs, { proof: '${{ steps.offer.outputs.proof }}', attempt: '${{ steps.offer.outputs.attempt }}' });
  assertEquals(mac.steps.length, 2);
  assertEquals(mac.steps[0]?.id, 'source');
  assertEquals(mac.steps[0]?.if?.trim().replace(/\s+/g, ' '),
    "inputs.candidate_sha == '' && vars.SNACKLIST_MAC_CI_KEY != '' && (github.run_attempt == 1 || (github.run_attempt == 2 && " +
    "github.event_name == 'pull_request' && (github.triggering_actor == 'github-actions[bot]' || " +
    "github.triggering_actor == 'peter-trost')))");
  assertEquals(mac.steps[0]?.with?.['persist-credentials'], false);
  const offer = mac.steps[1];
  assertEquals(offer?.id, 'offer');
  assertEquals(offer?.name, 'Offer native CI ${{ github.sha }}');
  assert(offer?.if?.includes("steps.source.outcome == 'success'"));
  assert(offer?.if?.includes('github.event.pull_request.head.repo.id == 1429864759'));
  assert(offer?.if?.includes("contains(fromJSON('[17020705,341616691]'), github.event.pull_request.user.id)"));
  assert(!offer?.if?.includes('dependabot'));
  assertEquals(offer?.run, 'node scripts/ci/mac/receipt.mjs offer');
  assertEquals(offer?.env, { GH_TOKEN: '${{ github.token }}', MAC_CI_KEY: '${{ vars.SNACKLIST_MAC_CI_KEY }}' });
  assert(jobs['ci-ok']?.needs?.includes('mac'));
  for (const name of ['ios', 'ios-storekit']) {
    const job = jobs[name];
    assert(job);
    assertEquals(job.needs, ['changes', 'mac']);
    assertEquals(job.if, "needs.changes.outputs.native == 'true' && needs.changes.outputs.reused_ios != '" + name + "'");
    assertEquals(job['runs-on'],
      "${{ needs.mac.outputs.attempt == github.run_attempt && needs.mac.outputs.proof != '' && 'ubuntu-24.04' || 'xcode-27' }}");
    assertEquals(job.steps[0]?.with, {
      ref: '${{ inputs.candidate_sha || github.sha }}',
      'persist-credentials': false, 'sparse-checkout-cone-mode': false,
      'sparse-checkout': "${{ runner.os == 'Linux' && 'scripts/ci/mac/receipt.mjs' || '' }}",
    });
    assertEquals(job.steps[1], {
      id: 'proof', if: "runner.os == 'Linux'", run: 'node scripts/ci/mac/receipt.mjs verify',
      env: { MAC_CI_KEY: '${{ vars.SNACKLIST_MAC_CI_KEY }}', MAC_CI_PROOF: '${{ needs.mac.outputs.proof }}' },
    });
    for (const step of job.steps.slice(2)) assertEquals(step.if, "runner.os == 'macOS'");
  }
});

// Exercise the workflow's own conditions and outputs with GitHub's expression evaluator.
function evaluate(source: string | undefined, context: Record<string, unknown>): string {
  assert(source);
  const tokens = new Lexer(source.replace(/^\$\{\{|\}\}$/g, '')).lex().tokens;
  const expression = new Parser(tokens, Object.keys(context), []).parse();
  const values: unknown = JSON.parse(JSON.stringify(context), data.reviver);
  assert(values instanceof data.Dictionary);
  return new Evaluator(expression, values).evaluate().coerceString();
}

Deno.test('the Mac offer is limited to trusted same-repo PRs and protected main runs', () => {
  const offer = read('ci').mac?.steps.find(s => s.id === 'offer');
  const offered = (event: string, context: Record<string, unknown>) => evaluate(offer?.if, {
    github: { 'repository_id': String(repoId), 'event_name': event, 'actor_id': '17020705', ...context },
    steps: { source: { outcome: 'success' } },
  });
  const pr = (author: number, actor: number, repo = repoId) => offered('pull_request', {
    'actor_id': String(actor),
    event: { 'pull_request': { user: { id: author }, head: { repo: { id: repo } }, base: { ref: 'main' } } },
  });
  for (const id of [17020705, 341616691]) {
    assertEquals(pr(id, id), 'true');
    assertEquals(pr(id, id, 42), 'false');
    for (const other of [49699333, 42]) {
      assertEquals(pr(other, id), 'false');
      assertEquals(pr(id, other), 'false');
    }
  }
  const main = { ref: 'refs/heads/main', 'ref_protected': true };
  for (const event of ['push', 'schedule', 'workflow_dispatch']) {
    assertEquals(offered(event, main), 'true');
    assertEquals(offered(event, { ...main, 'ref_protected': false }), 'false');
    assertEquals(offered(event, { ...main, ref: 'refs/heads/other' }), 'false');
  }
  assertEquals(offered('workflow_dispatch', { ...main, 'actor_id': '341616691' }), 'false');
  assertEquals(offered('merge_group', main), 'false');
  assertEquals(offered('pull_request_target', main), 'false');
});

for (const [missing, other] of [['ios', 'ios-storekit'], ['ios-storekit', 'ios']] as const) {
  Deno.test(`a merge group reusing ${other} must run ${missing} on a hosted Mac`, () => {
    const jobs = read('ci');
    const github = { 'repository_id': String(repoId), 'event_name': 'merge_group', 'run_attempt': '1' };
    const needs = {
      lint: { result: 'success' },
      changes: { result: 'success', outputs: { native: 'true', 'reused_ios': other } },
      android: { result: 'success', outputs: { reused: 'success' } },
      mac: { result: 'success', outputs: {} },
      [other]: { result: 'skipped', outputs: {} },
    };
    const job = jobs[missing];
    assert(job);
    const offer = jobs.mac?.steps.find(s => s.id === 'offer');
    assertEquals(evaluate(jobs.mac?.if, { needs }), 'true');
    assertEquals(evaluate(offer?.if, { needs, github, steps: { source: { outcome: 'success' } } }), 'false');
    assertEquals(evaluate(jobs[other]?.if, { needs }), 'false');
    assertEquals(evaluate(job.if, { needs }), 'true');
    assertEquals(evaluate(job['runs-on'], { needs, github }), 'xcode-27');
    const stop = jobs['ci-ok']?.steps[0]?.if;
    assertEquals(evaluate(stop, { needs }), 'true');
    for (const tested of ['skipped', 'failure', 'success']) {
      assertEquals(evaluate(stop, { needs: { ...needs, [missing]: { result: 'success', outputs: { tested } } } }),
        String(tested !== 'success'));
    }
  });

  Deno.test(`a PR requires ${missing} to pass or verify this run's Mac receipt for ci-ok`, () => {
    const jobs = read('ci');
    const run = { id: 101, attempt: 1, event: 'pull_request', sha: 'a'.repeat(40) };
    const github = { 'repository_id': String(repoId), 'event_name': run.event, 'run_attempt': String(run.attempt) };
    const needs = {
      lint: { result: 'success' },
      changes: { result: 'success', outputs: { native: 'true' } },
      android: { result: 'success', outputs: { tested: 'success' } },
      [other]: { result: 'success', outputs: { tested: 'success' } },
    };
    const job = jobs[missing];
    assert(job);
    const keys = generateKeyPairSync('ed25519');
    const signed = (id: number, state: string) =>
      sign(null, message({ ...run, id }, state), keys.privateKey).toString('base64url');
    const verify = (proof: string) => {
      try {
        confirm(run, keys.publicKey, proof);
        return 'success';
      } catch {
        return 'failure';
      }
    };
    const stop = jobs['ci-ok']?.steps[0]?.if;
    const blocked = (native: string, proof?: string) => {
      const mac = { result: 'success', outputs: proof ? { attempt: String(run.attempt), proof } : {} };
      const context = { needs: { ...needs, mac }, github };
      // A receipt in mac.outputs alone cannot cover an absent or skipped job.
      assertEquals(evaluate(stop, context), 'true');
      assertEquals(evaluate(stop, { needs: { ...context.needs, [missing]: { result: 'skipped', outputs: {} } } }), 'true');
      const label = evaluate(job['runs-on'], context);
      assertEquals(label, proof ? 'ubuntu-24.04' : 'xcode-27');
      const tested = evaluate(job.outputs?.tested, {
        runner: { os: label === 'xcode-27' ? 'macOS' : 'Linux' },
        steps: { native: { outcome: native }, proof: { outcome: proof ? verify(proof) : 'skipped' } },
      });
      // Even a green job must supply a successful step outcome.
      return evaluate(stop, { needs: { ...context.needs, [missing]: { result: 'success', outputs: { tested } } } });
    };
    assertEquals(blocked('skipped'), 'true');
    assertEquals(blocked('failure'), 'true');
    assertEquals(blocked('success'), 'false');
    assertEquals(blocked('skipped', signed(run.id - 1, 'success')), 'true');
    assertEquals(blocked('skipped', signed(run.id, 'failure')), 'true');
    assertEquals(blocked('skipped', signed(run.id, 'success')), 'false');
  });
}

Deno.test('runner recovery has one protected script and cannot check out a PR or access deployments', () => {
  const path = new URL('../../.github/workflows/native-recovery.yml', import.meta.url);
  const doc = parse(Deno.readTextFileSync(path)) as { on: object; permissions: object };
  assertEquals(doc.on, { workflow_run: { workflows: ['CI', 'Release'], types: ['completed'] } });
  assertEquals(doc.permissions, {});
  const jobs = read('native-recovery');
  assertEquals(Object.keys(jobs), ['recover']);
  const { recover } = jobs;
  assert(recover);
  assertEquals(recover.permissions, { actions: 'write', checks: 'read', contents: 'read', 'pull-requests': 'read' });
  assertEquals(recover.environment, undefined);
  assert(recover.if?.includes("github.ref == 'refs/heads/main' && github.ref_protected"));
  assert(recover.if?.includes('github.event.workflow_run.run_attempt == 1'));
  assertEquals(recover.steps.length, 2);
  const checkout = recover.steps[0];
  assert(checkout);
  assert(checkout.uses?.startsWith('actions/checkout@'));
  assertEquals(checkout.with, {
    ref: '${{ github.sha }}',
    'persist-credentials': false,
    'sparse-checkout': 'scripts/ci/retry-native.mjs',
    'sparse-checkout-cone-mode': false,
  });
  assertEquals(recover.steps[1]?.run, 'node scripts/ci/retry-native.mjs');
  assertEquals(recover.steps[1]?.env, {
    GH_TOKEN: '${{ github.token }}',
    FAILED_RUN: '${{ github.event.workflow_run.id }}',
  });
});
