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

Deno.test('a delayed review refreshes only crash counts without starting a second publisher', () => {
  const path = new URL('../../.github/workflows/release-health.yml', import.meta.url);
  const doc = parse(Deno.readTextFileSync(path)) as { on: object; permissions: object };
  assertEquals(doc.on, { repository_dispatch: { types: ['snacklist-refresh-health'] } });
  assertEquals(doc.permissions, {});
  const jobs = read('release-health');
  assertEquals(Object.keys(jobs), ['refresh-health']);
  const refresh = jobs['refresh-health'];
  assert(refresh);
  assertEquals(refresh.environment, { name: 'ops', deployment: false });
  assertEquals(refresh.permissions, { contents: 'read', 'id-token': 'write' });
  assertEquals(refresh.outputs, undefined);
  for (const clause of ["github.repository_id == '1429864759'", "github.ref == 'refs/heads/main'",
    "github.event_name == 'repository_dispatch'", "github.actor_id == '371076044'",
    "github.run_attempt == '1'", "github.event.action == 'snacklist-refresh-health'"]) {
    assert(refresh.if?.includes(clause));
  }
  assert(!refresh.if?.includes('||'));
  assertEquals(refresh.steps.length, 2);
  assertEquals(refresh.steps[0], read('production').health?.steps[0]);
  assertEquals(refresh.steps[1]?.run, 'node scripts/release/health.mjs refresh');
  assertEquals(refresh.steps[1]?.env, { POSTHOG_QUERY_API_KEY: '${{ secrets.POSTHOG_QUERY_API_KEY }}' });
  const production = new URL('../../.github/workflows/production.yml', import.meta.url);
  const main = parse(Deno.readTextFileSync(production)) as { on: { repository_dispatch: object } };
  assertEquals(main.on.repository_dispatch, { types: ['snacklist-reconcile'] });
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
  assertEquals(check?.env, { ...read('production').health?.steps.find(s => s.id === 'stores')?.env,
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
    assertEquals(job.needs, id === 'android' ? ['select', 'plan', 'android-build', 'ios'] : ['select', 'plan', 'notes']);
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
  const needs = { health: { result: 'success', outputs: { rollout: '', review: '' } } };
  for (const job of [read('release').select, read('play-listing').listing, read('play-promote').promote,
    read('supabase-deploy').deploy, production.health, production.reconcile]) {
    const allowed = (patch: Record<string, unknown>) => evaluate(job?.if?.replace('!cancelled()', 'true'),
      { github: { ...context, ...patch }, vars: {}, needs, inputs: { action: 'submit' } });
    assertEquals(allowed({}), 'true');
    assertEquals(allowed({ 'actor_id': '17020705' }), 'true');
    for (const patch of [{ 'actor_id': '371076044' }, { 'actor_id': '1' }, { 'triggering_actor': 'other' },
      { ref: 'refs/heads/topic' }, { 'repository_id': '1' }]) assertEquals(allowed(patch), 'false');
    if (job === production.health || job === production.reconcile) {
      assertEquals(allowed({ 'run_attempt': '2' }), 'false');
      assertEquals(allowed({ 'ref_protected': false }), 'false');
    }
  }
  const policy = Deno.readTextFileSync(new URL('play-identity.cel', import.meta.url));
  assert(policy.includes("assertion.event_name == 'workflow_dispatch' && assertion.actor_id in ['17020705', '341616691']"));
  for (const name of ['play-listing', 'supabase-deploy']) {
    assert(!/release-guard|register-guard|production\.mjs/.test(JSON.stringify(read(name))));
  }
});

Deno.test('dispatch verifies the Release receipt locally and isolates the opt-in transition listener', () => {
  const path = new URL('../../.github/workflows/production.yml', import.meta.url);
  const doc = parse(Deno.readTextFileSync(path)) as { on: { workflow_dispatch: {
    inputs: Record<string, { required: boolean; options?: string[]; default?: string }>;
  } } };
  const inputs = doc.on.workflow_dispatch.inputs;
  assertEquals(Object.keys(inputs), ['action', 'release_run', 'build']);
  assert(Object.values(inputs).every(i => i.required));
  assertEquals(inputs.action?.options, ['health', 'submit', 'rollout', 'publish', 'reconcile', 'cancel']);
  assertEquals(inputs.action?.default, 'health');
  const { health, reconcile } = read('production');
  assert(health && reconcile);
  for (const event of [
    { 'event_name': 'repository_dispatch', 'actor_id': '371076044' },
    { 'event_name': 'workflow_run', event: { 'workflow_run': { 'workflow_id': 393725273,
      'head_repository': { id: 1429864759 }, conclusion: 'success' } } },
    { 'event_name': 'schedule' },
  ]) {
    const github = { 'repository_id': '1429864759', ref: 'refs/heads/main', ...event };
    assertEquals(evaluate(health.if, { github, vars: {} }), 'false');
    assertEquals(evaluate(health.if, { github, vars: { RELEASE_GUARD_ENABLED: 'true' } }), 'true');
  }
  const direct = health.steps.find(s => s.id === 'direct');
  assertEquals(direct?.if, "github.event_name == 'workflow_dispatch'");
  assertEquals(direct?.run, 'node scripts/release/health.mjs direct');
  assertEquals(direct?.env?.RELEASE_RUN, '${{ inputs.release_run }}');
  assertEquals(direct?.env?.EXPECTED_BUILD, '${{ inputs.build }}');
  assertEquals(health.steps.find(s => s.id === 'signals')?.if, "github.event_name != 'workflow_dispatch'");
  assertEquals(health.outputs?.candidate, '${{ steps.direct.outputs.candidate }}');
  assertEquals(reconcile.env?.DIRECT_ACTION, '${{ inputs.action }}');
  const plan = reconcile.steps.find(s => s.id === 'plan');
  assertEquals(plan?.env?.DIRECT_CANDIDATE, '${{ needs.health.outputs.candidate }}');
  const quality = reconcile.steps.find(s => s.run === 'node scripts/release/quality.mjs github');
  assertEquals(quality?.env?.LIVE_EDGE, '${{ needs.health.outputs.digest }}');
  assertEquals(quality?.env?.LAUNCH_PRICES, '${{ steps.plan.outputs.launch_prices }}');
  for (const run of ['node scripts/release/quality.mjs advisors', 'node scripts/release/edge-inventory.mjs']) {
    assertEquals(health.steps.find(s => s.run === run)?.if,
      "github.event_name != 'schedule' && inputs.action != 'cancel' && steps.signals.outputs.observe != 'true'");
  }
  for (const run of ['finish', 'blocked']) {
    assert(reconcile.steps.find(s => s.run === 'node scripts/release/production.mjs ' + run)?.if
      ?.includes("github.event_name != 'workflow_dispatch'"));
  }
});

Deno.test('only an explicit Android-only build can upload without a successful TestFlight job', () => {
  const jobs = read('release');
  assertEquals(jobs['android-build']?.needs, ['select', 'plan', 'notes']);
  assertEquals(jobs.android?.if?.replace(/\s+/g, ' '), [
    "needs.select.result == 'success' && needs.plan.result == 'success' && !cancelled()",
    "&& needs.plan.outputs.ship == 'true' && needs.plan.outputs.attempt == github.run_attempt",
    "&& needs.plan.outputs.sha == needs.select.outputs.sha && needs.android-build.result == 'success'",
    "&& ((needs.select.outputs.platform == 'both' && needs.ios.result == 'success')",
    "|| (needs.select.outputs.platform == 'android' && needs.ios.result == 'skipped'))",
  ].join(' '));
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
    GH_TOKEN: '${{ secrets.RELEASE_BOT_TOKEN }}', RESERVATION_OPERATION: '${{ steps.qualify.outputs.operation }}',
  });
  for (const event_name of ['workflow_dispatch', 'repository_dispatch']) {
    for (const operation of ['submit-apple', 'submit-play', 'clear-reservation', 'wait', 'web']) {
      const context = { github: { event_name }, steps: { qualify: { outputs: { operation } } } };
      assertEquals(evaluate(steps[reserve]?.if, context), String(!['wait', 'web'].includes(operation)));
    }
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

Deno.test('only the uploader holds the Play edit lock and it verifies this signed artifact before authentication', () => {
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

Deno.test('only a Guard dispatch can name a legacy rollout, which waits for Play and repeats both inspections', () => {
  const { health, reconcile } = read('production');
  assert(health && reconcile);
  assertEquals(health.outputs?.rollout, '${{ steps.signals.outputs.rollout }}');
  assertEquals(reconcile.name, "${{ needs.health.outputs.rollout || 'reconcile' }}");
  assertEquals(reconcile.env?.ROLLOUT_LABEL, '${{ needs.health.outputs.rollout }}');
  assert(reconcile.if?.replace(/\s+/g, ' ').includes("needs.health.outputs.rollout == '' || " +
    "(github.event_name == 'repository_dispatch' && github.actor_id == '371076044' && github.run_attempt == '1')"));
  const steps = reconcile.steps;
  const i = steps.findIndex(step => step.id === 'owner');
  assert(i > 0);
  for (const command of ['node scripts/release/production.mjs plan', 'node scripts/release/quality.mjs github',
    'scripts/release/security.sh', 'scripts/smoke-remote.sh', 'bundle exec fastlane ios publication',
    'bundle exec fastlane android publication']) {
    assert(steps.slice(0, i).some(step => step.run === command && !step.env?.PUBLICATION_GRANT));
  }
  const [owner, wait, auth, play, apple, qualify] = steps.slice(i);
  assertEquals(owner?.if, "steps.plan.outputs.active == 'true' && needs.health.outputs.rollout != ''");
  assertEquals(owner?.env?.QUALITY, 'passed');
  assertEquals(owner?.run, 'node scripts/release/production.mjs owner-rollout');
  assertEquals(wait?.if, "steps.owner.outcome == 'success'");
  assertEquals(wait?.['timeout-minutes'], 5);
  assert(wait?.run?.includes('fastlane android wait_for_publication'));
  assert(wait?.run?.includes('elif .state == "managed" then "reported=false"'));
  for (const step of [auth, play, apple]) assertEquals(step?.if, "steps.published.outputs.reported == 'true'");
  assert(auth?.uses?.startsWith('google-github-actions/auth@'));
  assertEquals(play?.env?.STORE_RESULT, '${{ runner.temp }}/play-live.json');
  assertEquals(apple?.env?.STORE_RESULT, '${{ runner.temp }}/apple-ready.json');
  for (const step of [wait, play, apple]) {
    assertEquals(step?.env?.STORE_ACTION, 'inspect');
    assertEquals(step?.env?.PUBLICATION_GRANT, undefined);
  }
  assertEquals(qualify?.id, 'qualify');
  assertEquals(qualify?.if, "steps.plan.outputs.active == 'true' && " +
    "(needs.health.outputs.rollout == '' || steps.published.outputs.reported == 'true')");
});

Deno.test('web continuation repeats only inspections after releasing Apple and needs fresh proof', () => {
  const steps = read('production').reconcile?.steps;
  assert(steps);
  const i = steps.findIndex(s => s.id === 'distributed');
  assert(i > steps.findIndex(s => s.id === 'qualify'));
  const [apple, auth, play, verify, receipt, publish, finish] = steps.slice(i);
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
  assert(receipt && receipt.uses?.startsWith('actions/upload-artifact@'));
  assertEquals(receipt.with?.name, 'public-web-${{ steps.plan.outputs.sha }}');
  assertEquals(receipt.with?.path, '${{ runner.temp }}/public-web.json');
  assertEquals(publish?.if, receipt.if);
  assertEquals(publish?.run, 'node scripts/release/production.mjs publish');
  assertEquals(publish?.env?.GH_TOKEN, '${{ secrets.RELEASE_BOT_TOKEN }}');
  for (const operation of ['wait', 'submit-apple', 'submit-play', 'release-apple', 'web']) {
    for (const verified of ['true', 'false']) {
      const steps = { qualify: { outputs: { operation } }, public: { outputs: { verified } } };
      for (const event of ['workflow_dispatch', 'repository_dispatch']) {
        assertEquals(evaluate(publish?.if, { steps, github: { 'event_name': event } }),
          String(event === 'workflow_dispatch' && (operation === 'web' || verified === 'true')));
      }
    }
  }
  assert(finish?.if?.includes("steps.public.outputs.verified == 'true'"));
  assertEquals(finish?.run, 'node scripts/release/production.mjs finish');
});

Deno.test('direct and legacy publishers share the protected release job and Play lock', () => {
  const jobs = read('production');
  const reconcile = jobs.reconcile;
  assert(reconcile);
  assert(reconcile.if?.includes("needs.health.outputs.review == 'true'"));
  assertEquals(reconcile.needs, 'health');
  assertEquals(reconcile.environment, { name: 'release', deployment: false });
  assertEquals(reconcile.concurrency?.group, 'play-edits');
});

Deno.test('only a protected dispatch can reach the pinned submission controller after quality and health', () => {
  const jobs = read('production');
  const review = jobs['submit-review'];
  const quality = jobs['review-quality'];
  assert(quality && review);
  assertEquals(quality.needs, 'health');
  assertEquals(quality.environment, { name: 'ops', deployment: false });
  assert(!JSON.stringify(quality).includes('secrets.'));
  assertEquals(quality.permissions['security-events'], 'read');
  assertEquals(quality.permissions['vulnerability-alerts'], 'read');
  const commands = quality.steps.map((s) => s.run).filter(Boolean);
  assertEquals(commands, [
    'node scripts/release/production.mjs review-plan',
    'node scripts/release/quality.mjs github',
    'scripts/release/security.sh',
    'scripts/smoke-remote.sh',
    'node scripts/release/production.mjs review-preflight',
  ]);
  for (const job of [quality, review]) {
    for (const expected of [
      "needs.health.outputs.submission == 'true'",
      "needs.health.outputs.review == 'false'",
      "github.repository_id == '1429864759'",
      "github.ref == 'refs/heads/main'",
      "github.event_name == 'repository_dispatch'",
      "github.actor_id == '371076044'",
      "github.run_attempt == '1'",
    ]) assert(job.if?.includes(expected), expected);
  }
  assertEquals(review.needs, ['health', 'review-quality']);
  assert(review.if?.includes("needs.health.outputs.delivery != 'true'"));
  assertEquals(review.environment, 'store-review');
  assertEquals(review.permissions, { contents: 'write', 'id-token': 'write' });
  const reservation = review.steps.findIndex(s => s.name === 'Reserve the tested Play bundle before Apple submission');
  const apple = review.steps.findIndex(s => s.name === 'Submit for manual App Store release');
  assert(reservation >= 0 && reservation < apple);
  assertEquals(review.steps[reservation]?.if, "steps.grant.outputs.operation == 'submit-apple'");
  assertEquals(review.steps[reservation]?.env?.GH_TOKEN, '${{ github.token }}');
  assertEquals(review.concurrency, { group: 'play-edits', 'cancel-in-progress': false });
  const [authenticate, checkout] = review.steps;
  assertEquals(authenticate?.id, 'open');
  assert(authenticate?.run?.includes('controller !== env.REVIEW_CONTROLLER_SHA'));
  assert(authenticate?.run?.includes("origin + '/api/submission'"));
  assertEquals(authenticate?.env?.REVIEW_CONTROLLER_SHA, '${{ vars.REVIEW_CONTROLLER_SHA }}');
  assert(checkout?.uses?.startsWith('actions/checkout@'));
  assertEquals(checkout?.with?.ref, '${{ steps.open.outputs.controller }}');
  assertEquals(checkout?.with?.['persist-credentials'], false);
  const definitions = JSON.stringify(review);
  assert(!/release-apple|play-release@|secrets\.(APP_STORE_CONNECT|TESTFLIGHT)|finish|download-artifact/.test(definitions));
  assert(definitions.includes('play-review@family-groceries-ci.iam.gserviceaccount.com'));
  assert(definitions.includes('secrets.REVIEW_API_KEY_P8'));
  const grant = review.steps.findIndex((s) => s.id === 'grant');
  assert(grant > 2);
  assertEquals(review.steps[grant]?.run, 'node scripts/release/production.mjs submit-only');
  const writes = review.steps.filter((step) => step.env?.STORE_ACTION);
  const hold = review.steps.findIndex(s => s.name === 'Reserve the tested Play bundle before Apple submission');
  assert(hold > grant && hold < review.steps.indexOf(writes[0]));
  assertEquals(review.steps[hold]?.if, "steps.grant.outputs.operation == 'submit-apple'");
  assert(review.steps[hold]?.run?.includes('setPlayReservation(github(process.env.GH_TOKEN), candidate, true)'));
  assertEquals(review.steps[hold - 1]?.with?.ref, '${{ github.sha }}');
  assertEquals(writes.map((step) => step.env?.STORE_ACTION), ['submit', 'submit']);
  assertEquals(writes.map((step) => step.if), [
    "steps.grant.outputs.operation == 'submit-apple'",
    "steps.grant.outputs.operation == 'submit-play'",
  ]);
  const policy = Deno.readTextFileSync(new URL('./play-review-identity.cel', import.meta.url));
  for (const clause of [
    "assertion.environment == 'store-review'",
    "assertion.actor_id == '371076044'",
    "assertion.event_name == 'repository_dispatch'",
    "string(assertion.run_attempt) == '1'",
    "assertion.ref == 'refs/heads/main'",
    "assertion.repository_id == '1429864759'",
    "assertion.sub == 'repo:trost-systems@267752722/snacklist@1429864759:environment:store-review'",
    "assertion.workflow_ref == 'trost-systems/snacklist/.github/workflows/production.yml@refs/heads/main'",
  ]) assert(policy.includes(clause), clause);
  assert(!/workflow_dispatch|pull_request|:environment:release|:environment:internal|schedule/.test(policy));
});

Deno.test('only a distinct pinned, custom-gated job can deliver a pre-approved Apple-first release', () => {
  const jobs = read('production');
  const publisher = jobs['approved-rollout'];
  const review = jobs['submit-review'];
  assert(publisher && review);
  assertEquals(jobs.health?.outputs?.delivery, '${{ steps.signals.outputs.delivery }}');
  assertEquals(publisher.environment, 'approved-rollout');
  assertEquals(publisher.if, review.if?.replace("delivery != 'true'", "delivery == 'true'"));
  assertEquals(publisher.needs, ['health', 'review-quality']);
  assertEquals(publisher['runs-on'], 'ubuntu-24.04');
  assertEquals(publisher.permissions, { contents: 'read', 'id-token': 'write' });
  assertEquals(publisher.concurrency, { group: 'play-edits', 'cancel-in-progress': false });
  const [authenticate, checkout] = publisher.steps;
  assertEquals(authenticate?.id, 'open');
  assert(authenticate?.run?.includes("origin + '/api/approved'"));
  assert(authenticate?.run?.includes('controller !== env.APPROVED_CONTROLLER_SHA'));
  assertEquals(authenticate?.env?.APPROVED_CONTROLLER_SHA, '${{ vars.APPROVED_CONTROLLER_SHA }}');
  assert(checkout?.uses?.startsWith('actions/checkout@'));
  assertEquals(checkout?.with?.ref, '${{ steps.open.outputs.controller }}');
  assertEquals(checkout?.with?.['persist-credentials'], false);
  const definitions = JSON.stringify(publisher);
  assert(!/submit-apple|play-review@|play-release@|secrets\.(APP_STORE_CONNECT|TESTFLIGHT|REVIEW)|download-artifact/.test(definitions));
  assert(definitions.includes('play-approved@family-groceries-ci.iam.gserviceaccount.com'));
  assert(definitions.includes('workloadIdentityPools/snacklist-approved/providers/github-actions'));
  const grant = publisher.steps.findIndex((s) => s.id === 'grant');
  assert(grant > 0);
  assertEquals(publisher.steps[grant]?.run, 'node scripts/release/production.mjs deliver');
  const writes = publisher.steps.filter((step) => step.env?.STORE_ACTION);
  assertEquals(writes, publisher.steps.slice(grant + 1, -1));
  assertEquals(writes.map((step) => step.env?.STORE_ACTION), ['release', 'submit']);
  assertEquals(writes.map((step) => step.if), [
    "steps.grant.outputs.operation == 'release-apple'",
    "steps.grant.outputs.operation == 'submit-play'",
  ]);
  assertEquals(writes.map((step) => step.run), ['bundle exec fastlane ios publication', 'bundle exec fastlane android publication']);
  for (const step of writes) assertEquals(step.env?.PUBLICATION_GRANT, '${{ steps.grant.outputs.grant }}');
  assertEquals(publisher.steps.at(-1)?.run, 'node scripts/release/production.mjs finish');
  assertEquals(publisher.steps.at(-1)?.if, "steps.grant.outputs.operation == 'web' || steps.grant.outputs.operation == 'record'");
  const policy = Deno.readTextFileSync(new URL('./play-approved-identity.cel', import.meta.url));
  const protectedReview = Deno.readTextFileSync(new URL('./play-review-identity.cel', import.meta.url));
  assertEquals(policy, protectedReview.replaceAll('store-review', 'approved-rollout'));
});

Deno.test('review monitoring runs only on request, with no release environment, edits or privileged shell', () => {
  const { health, reconcile } = read('production');
  assert(health && reconcile);
  assertEquals(health.environment, { name: 'ops', deployment: false });
  assertEquals(health.permissions, { contents: 'read', actions: 'read', 'id-token': 'write' });
  const stores = health.steps.find(s => s.id === 'stores');
  assertEquals(stores?.if, "steps.signals.outputs.observe == 'true'");
  assertEquals(Object.keys(stores?.env ?? {}).sort(), [
    'ASC_ISSUER_ID', 'ASC_KEY_ID', 'ASC_KEY_P8', 'GOOGLE_PLAY_SERVICE_ACCOUNT_JSON',
  ]);
  assert(stores?.run?.includes('scripts/iap/review_watch.ts'));
  assert(stores?.run?.includes('--frozen'));
  assert(stores?.run?.includes('--allow-net=api.appstoreconnect.apple.com,androidpublisher.googleapis.com,oauth2.googleapis.com '));
  assert(!/--allow-(all|run|read|write|ffi)|fastlane|gh api/.test(stores?.run ?? ''));
  const report = health.steps.find(s => s.run === 'node scripts/release/health.mjs observe');
  assertEquals(report?.if, "always() && !cancelled() && steps.signals.outputs.observe == 'true'");
  assertEquals(report?.env, { REVIEW_OUTCOME: '${{ steps.stores.outcome }}' });
  assert(!JSON.stringify(health).includes('APP_STORE_CONNECT_API_KEY_P8'));
  assert(!JSON.stringify(health).includes('play-release@'));
  assertEquals(reconcile.environment, { name: 'release', deployment: false });
});

Deno.test('merge groups validate the whole changelog range even for a dependency bump', () => {
  const { lint } = read('ci');
  assert(lint);
  const checkout = lint.steps.find(s => s.uses?.startsWith('actions/checkout@'));
  assertEquals(String(checkout?.with?.['fetch-depth']), '0');
  const check = lint.steps.find(s => s.run === 'scripts/gates/changelog.sh');
  assert(check?.if?.includes("github.event_name == 'merge_group' || (github.event_name == 'pull_request'"));
  assert(check?.if?.includes("github.actor != 'dependabot[bot]'"));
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
  assertEquals(filter.match(/node scripts\/ci\/queue-reuse\.mjs[^;)]*/g), [
    'node scripts/ci/queue-reuse.mjs',
    'node scripts/ci/queue-reuse.mjs --main-batch >&2',
  ]);
  const group = filter.split('merge_group)')[1]?.split(';;')[0];
  assert(group?.includes(`plan="$(node scripts/ci/queue-reuse.mjs)" || plan=''`));
  for (const key of ['android_from', 'reused_ios']) {
    assertEquals(jobs.changes?.outputs?.[key], '${{ steps.filter.outputs.' + key + ' }}');
  }
  assert(!group?.includes('reuse=true'));
  const push = filter.split('push)')[1]?.split(';;')[0];
  assert(push?.includes('elif node scripts/ci/queue-reuse.mjs --main-batch >&2; then'));
  assert(push?.includes('scripts/ci-changes.sh --main-push "$BEFORE"'));
  for (const name of ['lint', 'site']) {
    assertEquals(jobs[name]?.if, "needs.changes.outputs.reuse != 'true'");
    assert(jobs['ci-ok']?.needs?.includes(name));
  }
});

Deno.test('selected native jobs prove the actual gate ran before ci-ok can pass', () => {
  const jobs = read('ci');
  const stop = jobs['ci-ok']?.steps[0];
  assert(stop);
  assertEquals(stop.if?.replace(/\s+/g, ' '), [
    "contains(needs.*.result, 'failure') || contains(needs.*.result, 'cancelled') ||",
    "needs.changes.result != 'success' || (needs.changes.outputs.native != 'false' &&",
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
    "vars.SNACKLIST_MAC_CI_KEY != '' && (github.run_attempt == 1 || (github.run_attempt == 2 && " +
    "github.event_name == 'pull_request' && (github.triggering_actor == 'github-actions[bot]' || " +
    "github.triggering_actor == 'peter-trost')))");
  assertEquals(mac.steps[0]?.with?.['persist-credentials'], false);
  const offer = mac.steps[1];
  assertEquals(offer?.id, 'offer');
  assertEquals(offer?.name, 'Offer native CI ${{ github.sha }}');
  assert(offer?.if?.includes("steps.source.outcome == 'success'"));
  assert(offer?.if?.includes('github.event.pull_request.head.repo.id == 1429864759'));
  assert(offer?.if?.includes('github.event.pull_request.user.id == 49699333'));
  assert(offer?.if?.includes("github.event.pull_request.user.login == 'dependabot[bot]'"));
  assert(offer?.if?.includes("startsWith(github.event.pull_request.head.ref, 'dependabot/')"));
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

for (const [missing, reused] of [['ios', 'ios-storekit'], ['ios-storekit', 'ios']] as const) {
  Deno.test(`requeue reusing ${reused} requires ${missing} to pass or verify this run's Mac receipt for ci-ok`, () => {
    const jobs = read('ci');
    const run = { id: 101, attempt: 1, event: 'merge_group', sha: 'a'.repeat(40) };
    const github = { 'repository_id': String(repoId), 'event_name': run.event, 'run_attempt': String(run.attempt) };
    const needs = {
      changes: { result: 'success', outputs: { native: 'true', 'reused_ios': reused } },
      android: { result: 'success', outputs: { reused: 'success' } },
      [reused]: { result: 'skipped', outputs: {} },
    };
    const job = jobs[missing];
    assert(job);
    const offer = jobs.mac?.steps.find(s => s.id === 'offer');
    assertEquals(evaluate(jobs.mac?.if, { needs }), 'true');
    assertEquals(evaluate(offer?.if, { needs, github, steps: { source: { outcome: 'success' } } }), 'true');
    assertEquals(evaluate(jobs[reused]?.if, { needs }), 'false');
    assertEquals(evaluate(job.if, { needs }), 'true');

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
