// A delivery test on a historical squash commit, never on a PR head.
// Its name, neutral conclusion and external ID are all incompatible with
// a merge proof. No rehearsal record is read by an authorization path.
import { Buffer } from 'node:buffer';
import { github, installation, origin, repoId, Refusal } from './github.mjs';
import { latestLeadCheck, leadApp, leadCheck, slug } from './lead-check.mjs';

export const rehearsalHead = '3e571b739a8780d4beaae8973b4ec84a12a0a889'; // #995
export const rehearsalName = leadCheck + ' delivery rehearsal';
const binding = /^probe-v1\.((?!0{40})[a-f0-9]{40})\.([1-9]\d{12})\.([a-f0-9]{32})$/;

export function rehearsalRevision(external, now) {
  const match = typeof external === 'string' && binding.exec(external);
  if (!match || match[1] === rehearsalHead || !Number.isSafeInteger(now)) return;
  const age = now - Number(match[2]);
  if (age >= 0 && age < 600000) return match[1];
}

export async function deployedRevision() {
  const r = await fetch(origin + '/guard-revision.json', {
    redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(5000),
  });
  if (r.status !== 200 || !r.headers.get('content-type')?.startsWith('application/json')) return;
  return (await r.json())?.sha;
}

export function rehearsalRun(run, external) {
  if (run?.name !== rehearsalName || run.app?.id !== leadApp || run.app.slug !== slug ||
      run.head_sha !== rehearsalHead || run.external_id !== external || !Number.isSafeInteger(run.id) ||
      run.id <= 0 || run.status !== 'completed' || run.conclusion !== 'neutral') return;
  return { id: run.id, head: rehearsalHead, name: rehearsalName, external, conclusion: 'neutral' };
}

export function rehearsalPath(external) {
  if (typeof external !== 'string' || !binding.test(external)) throw new Error('Invalid delivery marker');
  return '/contents/lead-rehearsals/' + external + '.json';
}

// Called only after the webhook has authenticated the exact bytes. Never
// route a check_run event into the PR handler, including on redelivery.
export async function recordRehearsal(event) {
  const external = event.check_run?.external_id;
  const revision = rehearsalRevision(external, Date.now());
  if (!revision || event.repository?.id !== repoId || event.installation?.id !== installation ||
      event.action !== 'completed') return;
  const proof = rehearsalRun(event.check_run, external);
  if (!proof) return;
  const read = await github('inspect');
  if (await deployedRevision() !== revision || !await latestLeadCheck(read, proof) ||
      rehearsalRevision(external, Date.now()) !== revision) {
    throw new Refusal(409, 'Delivery rehearsal no longer current');
  }
  const client = await github('state');
  const path = rehearsalPath(external);
  const content = Buffer.from(JSON.stringify(proof) + '\n').toString('base64');
  try {
    // Create only. No SHA means this cannot replace an existing receipt.
    await client(path, 'PUT', { message: 'Verify neutral Engineering Lead delivery', branch: 'main', content });
  } catch (e) {
    if (![409, 422].includes(e.status)) throw e;
    const existing = await client(path + '?ref=main');
    if (existing?.encoding !== 'base64' || existing.content?.replaceAll('\n', '') !== content) {
      throw new Refusal(409, 'Conflicting rehearsal receipt');
    }
  }
}
