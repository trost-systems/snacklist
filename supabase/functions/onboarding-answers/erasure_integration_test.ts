import { assert, assertEquals, assertNotEquals } from '@std/assert';
import postgres from 'postgres';
import { databaseUrl } from '../_shared/db.ts';
import { handler } from './handler.ts';

Deno.test({
  name: 'OB-R2 deletion capability, account cascade, expiry and retry',
  ignore: Deno.env.get('FG_DB_TEST') !== '1',
  async fn() {
    const sql = postgres(databaseUrl(), { max: 1 });
    const userId = crypto.randomUUID();
    const env = { get: (name: string) => name === 'OB_POSTHOG_PROJECT_ID' ? '123' : 'test' };
    const captures: Record<string, string>[] = [];
    const deleted: string[][] = [];
    let refused = true;
    let found = 1;
    const run = handler(() => sql, env, (url, init) => {
      const body = JSON.parse(String(init?.body));
      if (String(url).includes('/bulk_delete/')) {
        deleted.push(body.distinct_ids);
        assertEquals(body.delete_events, true);
        return Promise.resolve(Response.json({
          persons_found: found,
          events_queued_for_deletion: found > 0,
          deletion_errors: [],
        }, { status: refused ? 503 : 202 }));
      }
      captures.push(body.properties);
      return Promise.resolve(new Response());
    }, () => Promise.resolve({ userId }));
    const call = async (body: unknown, sweep = false) =>
      (await run(
        new Request('https://example.test/' + (sweep ? 'sweep' : ''), {
          method: 'POST',
          headers: { 'x-erasure-secret': 'test' },
          body: JSON.stringify(body),
        }),
      )).status;
    const sweep = () => call({}, true);
    const grant = async () => {
      const proof = crypto.randomUUID();
      const link = crypto.randomUUID();
      assertEquals(await call({ action: 'capture', proof, link, household: 'just_me' }), 200);
      const id = captures.at(-1)?.distinct_id;
      assert(id && id !== proof);
      assert(!JSON.stringify(captures).includes(proof));
      return { proof, link, id };
    };
    const identify = async ({ proof, link }: { proof: string; link: string }) => {
      assertEquals(await call({ action: 'link', proof, link }), 200);
      assertEquals(await call({ action: 'link', proof, link }), 409);
      const id = captures.at(-1)?.distinct_id;
      assert(id?.startsWith('ob-r2:'));
      return id;
    };
    try {
      await sql`begin`;
      await sql`insert into auth.users(id) values(${userId})`;
      const a = await grant();
      const linked = await identify(a);
      const b = await grant();
      const other = await identify(b);
      assertNotEquals(linked, other);
      const guest = await grant();
      assertEquals(await call({ action: 'withdraw', proof: a.id }), 200);
      assertEquals(await sweep(), 200);
      assertEquals(deleted, []);
      assertEquals(await call({ action: 'withdraw', proof: a.proof }), 200);
      assertEquals(await sweep(), 503);
      assertEquals(deleted, [[a.id, linked]]);
      refused = false;
      await sql`update public.onboarding_erasure set retry_at=now()`;
      assertEquals(await sweep(), 200);
      assertEquals(deleted[1], [a.id, linked]);
      await sql`delete from auth.users where id=${userId}`;
      assertEquals(await sweep(), 200);
      assertEquals(deleted[2], [b.id, other]);
      await sql`update public.onboarding_erasure set expires_at=now()
        where anonymous_id=${guest.id} and expires_at=now()+interval '12 months'`;
      assertEquals(await sweep(), 200);
      assertEquals(deleted[3], [guest.id]);
      found = 0;
      await sql`update public.onboarding_erasure set retry_at=now(),checked_at=now()-interval '1 day' where checked_at is not null`;
      assertEquals(await sweep(), 200);
      assertEquals(
        (await sql`select 1 from public.onboarding_erasure where anonymous_id is not null`).length,
        0,
      );
      const proof = crypto.randomUUID();
      assertEquals(await call({ action: 'withdraw', proof }), 200);
      assertEquals(await call({ action: 'capture', proof, household: 'turns' }), 409);
    } finally {
      await sql`rollback`;
      await sql.end();
    }
  },
});
