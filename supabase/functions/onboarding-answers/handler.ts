import { z } from 'zod';
import { authenticateSession } from '../_shared/auth.ts';
import type { Sql } from '../_shared/db.ts';
import { json, preflight } from '../_shared/http.ts';

const proof = z.uuidv4();
const request = z.discriminatedUnion('action', [
  z.strictObject({
    action: z.literal('capture'),
    proof,
    link: proof.optional(),
    household: z.enum(['turns', 'together', 'just_me']).optional(),
    list_entry: z.enum(['pasted', 'typed']).optional(),
  }),
  z.strictObject({ action: z.literal('link'), proof, link: proof }),
  z.strictObject({ action: z.literal('withdraw'), proof }),
]);

async function hash(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

type Env = Pick<typeof Deno.env, 'get'>;
type Anonymous = { anonymousId: string };
type Target = Anonymous & { linkedId: string | null };

async function erase(sql: Sql, project: string, key: string, post: typeof fetch): Promise<void> {
  // Claim a bounded batch. A timeout, worker crash or refusal leaves it due again.
  const due = await sql<Target[]>`
    update public.onboarding_erasure set retry_at = now() + interval '15 minutes', link_hash = null
    where proof_hash in (
      select proof_hash from public.onboarding_erasure
      where anonymous_id is not null and retry_at <= now() and
        (withdrawn_at is not null or expires_at <= now() or
          (linked_id is not null and account_id is null))
      order by retry_at limit 20 for update skip locked
    ) returning anonymous_id as "anonymousId", linked_id as "linkedId"`;
  // A withdrawal which overtook capture blocks that delayed request.
  await sql`delete from public.onboarding_erasure where anonymous_id is null
    and withdrawn_at < now() - interval '1 day'`;
  if (!due.length) return;
  const response = await post(
    `https://eu.posthog.com/api/projects/${project}/persons/bulk_delete/`,
    {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        distinct_ids: due.flatMap((row) =>
          row.linkedId ? [row.anonymousId, row.linkedId] : [row.anonymousId]
        ),
        delete_events: true,
      }),
    },
  );
  const result = z.object({
    persons_found: z.number().int().nonnegative(),
    events_queued_for_deletion: z.boolean(),
    deletion_errors: z.array(z.unknown()).max(0),
  }).parse(await response.json());
  if (response.status !== 202 || (result.persons_found > 0 && !result.events_queued_for_deletion)) {
    throw new Error('Deletion refused');
  }
  // PostHog only covers events ingested before the call. Recheck even
  // successful requests and empty matches after ingestion has settled.
  await sql`update public.onboarding_erasure set
    checked_at = coalesce(checked_at, now()), retry_at = now() + interval '1 day',
    account_id = null
    where anonymous_id in ${sql(due.map((row) => row.anonymousId))}`;
  if (result.persons_found === 0) {
    await sql`delete from public.onboarding_erasure
      where anonymous_id in ${sql(due.map((row) => row.anonymousId))}
      and checked_at <= now() - interval '1 day'`;
  }
}

export function handler(
  db: () => Sql,
  env: Env,
  post: typeof fetch = fetch,
  authenticate = authenticateSession,
): (req: Request) => Promise<Response> {
  return async (req) => {
    const early = preflight(req);
    if (early) return early;
    const fail = (status: number) => json({ ok: false }, { status });
    const ok = () => json({ ok: true });
    if (req.method !== 'POST') return fail(405);
    try {
      const project = env.get('OB_POSTHOG_PROJECT_ID');
      const key = env.get('OB_POSTHOG_PERSON_KEY');
      const cron = env.get('OB_ERASURE_SECRET');
      if (new URL(req.url).pathname.endsWith('/sweep')) {
        if (!cron || req.headers.get('x-erasure-secret') !== cron) return fail(403);
        if (!project || !/^\d+$/.test(project) || !key) return fail(503);
        await erase(db(), project, key, post);
        return ok();
      }
      const parsed = request.safeParse(await req.json());
      if (!parsed.success) return fail(400);
      const data = parsed.data;
      const digest = await hash(data.proof);
      const sql = db();
      if (data.action === 'withdraw') {
        await sql`insert into public.onboarding_erasure(proof_hash,anonymous_id,withdrawn_at)
          values(${digest},null,now()) on conflict(proof_hash) do update
          set withdrawn_at=now(), link_hash=null`;
        return ok();
      }
      const token = env.get('OB_POSTHOG_TOKEN');
      if (!token || !key || !project || !/^\d+$/.test(project) || !cron) return fail(503);
      const link = data.link ? await hash(data.link) : null;
      let event: string;
      let properties: Record<string, unknown>;
      // Commit deletion authority before either network call, even if its
      // response is lost. No caller supplies a PostHog target.
      if (data.action === 'capture') {
        if (!data.household && !data.list_entry) return fail(400);
        const [row] = await sql<
          Anonymous[]
        >`insert into public.onboarding_erasure(proof_hash,link_hash)
          values(${digest},${link}) on conflict do nothing returning anonymous_id as "anonymousId"`;
        if (!row) return fail(409);
        event = 'onboarding_answers';
        properties = {
          distinct_id: row.anonymousId,
          household: data.household,
          list_entry: data.list_entry,
        };
      } else {
        const session = await authenticate(req).catch(() => null);
        if (!session) return fail(403);
        // Scope the account identity to this consent. A guest proof must
        // never erase a different receipt belonging to the same account.
        const linked = 'ob-r2:' + await hash(session.userId + ':' + digest);
        const [row] = await sql<Anonymous[]>`update public.onboarding_erasure
          set account_id=${session.userId},linked_id=${linked},link_hash=null
          where proof_hash=${digest} and link_hash=${link} and withdrawn_at is null
          and expires_at>now() and linked_id is null returning anonymous_id as "anonymousId"`;
        if (!row) return fail(409);
        event = '$identify';
        properties = { distinct_id: linked, $anon_distinct_id: row.anonymousId };
      }
      const response = await post('https://eu.i.posthog.com/i/v0/e/', {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(5000),
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          api_key: token,
          event,
          properties: {
            ...properties,
            $geoip_disable: true,
            $process_person_profile: true,
            is_internal: true,
          },
        }),
      });
      await response.body?.cancel();
      return response.ok ? ok() : fail(502);
    } catch {
      return fail(503);
    }
  };
}
