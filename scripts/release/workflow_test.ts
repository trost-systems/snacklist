import { assert, assertEquals } from '@std/assert';
import { parse } from '@std/yaml';

interface Step {
  name?: string;
  uses?: string;
  run?: string;
  if?: string;
  id?: string;
  with?: Record<string, string>;
}
interface Job {
  name?: string;
  environment?: string | { name: string; deployment?: boolean };
  needs?: string | string[];
  concurrency?: { group: string };
  permissions: Record<string, string>;
  steps: Step[];
  if?: string;
}

function read(name: string): Record<string, Job> {
  const path = new URL('../../.github/workflows/' + name + '.yml', import.meta.url);
  const workflow = parse(Deno.readTextFileSync(path)) as { jobs: Record<string, Job> };
  return workflow.jobs;
}

Deno.test('the release credentials enter one review group before any consumer can act', () => {
  const jobs = read('release');
  const group = Object.entries(jobs).filter(([, job]) => job.environment);
  assertEquals(group.map(([id]) => id).sort(), ['android', 'android-build', 'ios', 'plan', 'web']);
  for (const [id, job] of group) {
    assertEquals(job.needs, ['select', 'notes']);
    const env = job.environment;
    assertEquals(typeof env === 'string' ? env : env?.name, 'release');
    assertEquals(job.concurrency, undefined);
    if (id === 'plan') continue;
    const [checkout, check, ...steps] = job.steps;
    assert(checkout?.uses?.startsWith('actions/checkout@'));
    assertEquals(check?.id, 'plan');
    assertEquals(check?.run, 'node scripts/release/rendezvous.mjs ' + id);
    for (const step of steps) assert(step.if?.startsWith("steps.plan.outputs.enabled == 'true'"));
  }
  assertEquals(jobs.notes?.if, "needs.select.outputs.review == 'true'");
  assertEquals(jobs.allocated?.needs, 'plan');
  assert(jobs.uploaded?.if?.includes("needs.play-slot.result == 'success'"));
  assert(jobs.uploaded?.if?.includes('needs.plan.outputs.attempt == github.run_attempt'));
});

Deno.test('the signed artifact and the live Play lock are verified before authentication', () => {
  const jobs = read('release');
  const slot = jobs['play-slot'];
  assert(slot);
  assertEquals(slot.needs, ['plan', 'android-build']);
  assertEquals(slot.concurrency?.group, 'play-edits');
  assertEquals(slot.steps.find(s => s.run?.endsWith('rendezvous.mjs hold'))?.name,
    'Hold the edit until the publisher finishes');
  assertEquals(jobs['android-build']?.permissions['id-token'], undefined);
  assertEquals(slot.permissions['id-token'], undefined);
  assert(!JSON.stringify(slot).includes('secrets.'));
  const steps = jobs.android?.steps;
  assert(steps);
  const lock = steps.findIndex(s => s.id === 'bundle' && s.run?.includes('rendezvous.mjs" slot'));
  const download = steps.findIndex(s => s.with?.['digest-mismatch'] === 'error');
  const check = steps.findIndex(s => s.run?.includes('check-aab.sh'));
  const recheck = steps.findIndex(s => s.run?.endsWith('verify-slot'));
  const auth = steps.findIndex(s => s.uses?.startsWith('google-github-actions/auth@'));
  const upload = steps.findIndex(s => s.id === 'upload');
  assert(0 <= lock && lock < download && download < check && check < recheck && recheck < auth && auth < upload);
});

Deno.test('only a separate production review can reach public credentials', () => {
  const jobs = read('production');
  const reconcile = jobs.reconcile;
  assert(reconcile);
  assert(reconcile.if?.includes("needs.health.outputs.review == 'true'"));
  assertEquals(reconcile.needs, 'health');
  assertEquals(reconcile.environment, { name: 'release', deployment: false });
  assertEquals(reconcile.concurrency?.group, 'play-edits');
});
