// Job 43: the purchases function's production wiring (deps.ts) against a database with the repo's
// migrations, driven by RevenueCat-shaped events: a purchase unlocks the household RevenueCat
// names, the partner reads the unlock but not who paid, the buyer's claim sends one
// purchase_completed, a duplicate delivery and a transfer to another household change nothing, a
// refund takes the unlock away and its reversal gives it back, a tombstoned transaction never
// binds, and the claim's rate limit holds. The session check is the shared auth.ts
// (auth_test.ts); here a resolver stands in for it. The db gate sets FG_DB_TEST=1 and
// SUPABASE_DB_URL; without them this is skipped.
import { assertEquals, assertObjectMatch, assertRejects } from '@std/assert';
import postgres from 'postgres';
import { CONSENT_TEXT_VERSION } from '../_shared/consent_version.ts';
import { asUser } from '../_shared/db.ts';
import { telemetryFor } from '../_shared/telemetry.ts';
import { productionDeps } from './deps.ts';
import { createHandler } from './handler.ts';
import { hmacHex, testEvent } from './revenuecat.ts';
import { callsPerMinute } from './store.ts';

const enabled = Deno.env.get('FG_DB_TEST') === '1';
const admin = () => postgres(Deno.env.get('SUPABASE_DB_URL')!, { max: 1, prepare: false });
const AUTH = 'Bearer integration-webhook';
const TOMBSTONE_KEY = 'integration-tombstone-key';

interface Member {
  userId: string;
  householdId: string;
}

/** Peter and Lea in one household, Max in another, with Peter's analytics yes; removed after. */
async function withHouseholds(
  work: (sql: postgres.Sql, peter: Member, lea: Member, max: Member) => Promise<void>,
) {
  const sql = admin();
  const ids = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()];
  const households: string[] = [];
  try {
    for (const id of ids) {
      await sql`insert into auth.users (id, email) values (${id}, ${`${id}@fg-test.invalid`})`;
    }
    const household = async (userId: string) =>
      await asUser(userId, async (tx) => {
        const [h] = await tx<{ id: string }[]>`select id from public.create_household('Test')`;
        return h.id;
      });
    const home = await household(ids[0]);
    const other = await household(ids[2]);
    households.push(home, other);
    const code = await asUser(ids[0], async (tx) => {
      const [i] = await tx<
        { code: string }[]
      >`select code from public.create_invite(${home}::uuid)`;
      await tx`select public.record_analytics_consent(${crypto.randomUUID()}::uuid, true, false, true, ${CONSENT_TEXT_VERSION})`;
      return i.code;
    });
    const joined = await asUser(
      ids[1],
      (tx) => tx<{ id: string }[]>`select public.join_household(${code}) as id`,
    );
    assertEquals(joined[0].id, home);
    await work(
      sql,
      { userId: ids[0], householdId: home },
      { userId: ids[1], householdId: home },
      { userId: ids[2], householdId: other },
    );
  } finally {
    await sql`delete from public.purchases where bound_household = any(${households}::uuid[])`;
    await sql`delete from public.purchases where bound_user = any(${ids}::uuid[])`;
    await sql`delete from public.households where id = any(${households}::uuid[])`;
    await sql`delete from public.revenuecat_deletions
              where app_user_id = any(${[...households, ...ids]}::uuid[])`;
    await sql`delete from auth.users where id = any(${ids}::uuid[])`;
    await sql.end();
  }
}

Deno.test({
  name: 'RevenueCat events unlock the household they name, and only that one',
  ignore: !enabled,
  sanitizeResources: false,
  sanitizeOps: false,
  async fn() {
    await withHouseholds(async (sql, peter, lea, max) => {
      const telemetry = telemetryFor('purchases', {
        get: (k) =>
          ({
            POSTHOG_PROJECT_API_KEY: 'phc_testprojectkey0123456789',
            POSTHOG_HOST: 'https://eu.i.posthog.com',
          })[k],
      });
      let caller: Member = peter;
      const deps = productionDeps(
        {
          webhook: { authorization: AUTH, signingSecret: null, tombstoneKey: TOMBSTONE_KEY },
          local: true,
          region: null,
          revenueCat: null,
          deletionsSecret: null,
        },
        telemetry,
        { authenticate: () => Promise.resolve(caller) },
      );
      const handler = createHandler(deps);
      const post = async (path: string, body: unknown, authorization = AUTH) => {
        const res = await handler(
          new Request(`http://local/functions/v1/purchases${path}`, {
            method: 'POST',
            headers: { authorization },
            body: JSON.stringify(body),
          }),
        );
        return { status: res.status, body: await res.json() };
      };
      const eventIds: string[] = [];
      const tx = `43${Date.now()}`;
      const tombstoned = `${tx}9`;
      const event = (type: string, appUserId: string, transactionId = tx) => {
        const e = testEvent({ type, appUserId, transactionId }, new Date())!;
        eventIds.push((e.event as { id: string }).id);
        return e;
      };
      const deliver = async (type: string, appUserId: string, transactionId = tx) =>
        (await post('/revenuecat/webhook', event(type, appUserId, transactionId))).body;
      const unlocks = (who: Member) =>
        asUser(
          who.userId,
          (t) => t<{ household_id: string }[]>`select household_id from public.entitlements`,
        )
          .then((rows) => rows.map((r) => r.household_id));
      const queued = () => telemetry.queued.map((e) => e.event);

      try {
        const bought = event('NON_RENEWING_PURCHASE', peter.householdId);
        assertEquals((await post('/revenuecat/webhook', bought)).body, { status: 'granted' });
        assertEquals((await post('/revenuecat/webhook', bought)).body, { status: 'duplicate' });
        assertEquals(await unlocks(lea), [peter.householdId]);
        // H-55: the partner sees the unlock, not who paid.
        await assertRejects(() =>
          asUser(lea.userId, (t) => t`select granted_by from public.entitlements`)
        );
        assertEquals(await unlocks(max), []);
        assertEquals(queued(), []);

        // The buyer's claim, after the webhook: purchase_completed, once.
        assertEquals(
          (await post('/claim', {
            store: 'apple',
            householdId: peter.householdId,
            transactionId: tx,
          }, 'Bearer s')).body,
          {
            status: 'recorded',
          },
        );
        assertEquals(
          (await post('/claim', {
            store: 'apple',
            householdId: peter.householdId,
            transactionId: tx,
          }, 'Bearer s')).body,
          {
            status: 'recorded',
          },
        );
        // Max was never in Peter's household: the claim for it records nothing.
        caller = max;
        assertEquals(
          (await post('/claim', {
            store: 'apple',
            householdId: peter.householdId,
            transactionId: tx,
          }, 'Bearer s'))
            .status,
          403,
        );
        caller = lea;
        assertEquals(
          (await post('/claim', {
            store: 'apple',
            householdId: peter.householdId,
            transactionId: tx,
          }, 'Bearer s')).body,
          {
            status: 'taken',
          },
        );
        assertEquals(queued(), ['purchase_completed', 'initial_purchase']);
        const completed = telemetry.queued[0].properties as Record<string, unknown>;
        assertEquals(completed.premium_source, 'lifetime');
        assertEquals(
          [completed.is_internal, completed.price, completed.household_id],
          [true, 29.99, peter.householdId],
        );

        // H-56: a restore or transfer into another household binds nothing there.
        assertEquals(await deliver('NON_RENEWING_PURCHASE', max.householdId), {
          status: 'used_elsewhere',
        });
        assertEquals(await deliver('TRANSFER', max.householdId), { status: 'ignored' });
        assertEquals(await unlocks(max), []);
        assertEquals(await deliver('NON_RENEWING_PURCHASE', crypto.randomUUID(), `${tx}1`), {
          status: 'no_household',
        });

        assertEquals(await deliver('CANCELLATION', peter.householdId), { status: 'revoked' });
        assertEquals(await deliver('CANCELLATION', peter.householdId), { status: 'unchanged' });
        assertEquals(await unlocks(lea), []);
        assertEquals(queued(), [
          'purchase_completed',
          'initial_purchase',
          'purchase_refunded',
        ]);
        assertEquals(await deliver('REFUND_REVERSED', peter.householdId), {
          status: 'reinstated',
        });
        assertEquals(await unlocks(lea), [peter.householdId]);

        // The local route runs the same path.
        assertEquals(
          (await post('/test/event', { appUserId: lea.householdId, transactionId: tx }, '')).body,
          { status: 'restored' },
        );

        await sql`insert into public.purchase_tombstones (transaction_hmac)
                  values (${await hmacHex(TOMBSTONE_KEY, tombstoned)})`;
        assertEquals(await deliver('NON_RENEWING_PURCHASE', peter.householdId, tombstoned), {
          status: 'tombstoned',
        });
        assertEquals(await deliver('CANCELLATION', peter.householdId, tombstoned), {
          status: 'unchanged',
        });
        assertEquals(
          (await sql`select from public.purchases where transaction_id = ${tombstoned}`).length,
          0,
        );
        const [row] = await sql<{ transaction_hmac: string }[]>`
          select transaction_hmac from public.purchases where transaction_id = ${tx}`;
        assertEquals(row.transaction_hmac, await hmacHex(TOMBSTONE_KEY, tx));
        assertEquals(
          (await sql`select from public.revenuecat_events where id = any(${eventIds})`).length,
          eventIds.length,
        );

        for (let i = 0; i < callsPerMinute; i++) await deps.takeCall(lea.userId);
        assertEquals(
          (await post('/claim', {
            store: 'apple',
            householdId: peter.householdId,
            transactionId: tx,
          }, 'Bearer s')).status,
          429,
        );
      } finally {
        await sql`delete from public.purchase_tombstones
                  where transaction_hmac = ${await hmacHex(TOMBSTONE_KEY, tombstoned)}`;
        await sql`delete from public.revenuecat_events where id = any(${eventIds})`;
      }
    });
  },
});

Deno.test({
  name: "A yearly plan's lifecycle: renewals, cancellations, billing issues and expiry, in order",
  ignore: !enabled,
  sanitizeResources: false,
  sanitizeOps: false,
  async fn() {
    await withHouseholds(async (sql, peter, lea, max) => {
      const telemetry = telemetryFor('purchases', { get: () => undefined });
      let caller: Member = peter;
      const handler = createHandler(productionDeps(
        {
          webhook: { authorization: AUTH, signingSecret: null, tombstoneKey: TOMBSTONE_KEY },
          local: true,
          region: null,
          revenueCat: null,
          deletionsSecret: null,
        },
        telemetry,
        { authenticate: () => Promise.resolve(caller) },
      ));
      const eventIds: string[] = [];
      const tx = `49${Date.now()}`;
      const yearlyId = 'com.snacklist.app.yearly';
      const deliver = async (
        type: string,
        more: Record<string, unknown> = {},
        appUserId = peter.householdId,
      ) => {
        const e = testEvent(
          { type, appUserId, transactionId: tx, productId: yearlyId, ...more },
          new Date(),
        )!;
        eventIds.push((e.event as { id: string }).id);
        const res = await handler(
          new Request('http://local/functions/v1/purchases/revenuecat/webhook', {
            method: 'POST',
            headers: { authorization: AUTH },
            body: JSON.stringify(e),
          }),
        );
        return (await res.json()).status;
      };
      const premium = async (household: string) => {
        const [r] = await sql<{ source: string | null; expires_at: Date | null; has: boolean }[]>`
          select p.source, p.expires_at, public.household_has_premium(${household}::uuid) as has
          from (select 1) one left join public.household_premium(${household}::uuid) p on true`;
        return r;
      };
      const days = (d: Date | null) =>
        d === null ? null : Math.round((d.getTime() - Date.now()) / 86_400_000);
      const memberRows = (who: Member) =>
        asUser(
          who.userId,
          (t) =>
            t<{ premium_source: string; auto_renew: boolean | null; expires_at: Date | null }[]>`
              select premium_source, auto_renew, expires_at from public.entitlements`,
        );
      const mine = (who: Member) =>
        asUser(who.userId, async (t) => {
          const [r] = await t<
            { p: Record<string, unknown> }[]
          >`select public.my_yearly_plan() as p`;
          return r.p;
        });

      try {
        assertEquals(await deliver('INITIAL_PURCHASE'), 'granted');
        let p = await premium(peter.householdId);
        assertEquals([p.source, days(p.expires_at), p.has], ['yearly', 365, true]);
        // The partner reads source, end and renewal; not who pays (H-55).
        assertEquals(
          (await memberRows(lea)).map((r) => [r.premium_source, r.auto_renew, days(r.expires_at)]),
          [['yearly', true, 365]],
        );
        await assertRejects(() =>
          asUser(lea.userId, (t) => t`select granted_by from public.entitlements`)
        );
        // The buyer claims it; only they are the subscriber.
        assertEquals(
          (await (await handler(
            new Request('http://local/functions/v1/purchases/claim', {
              method: 'POST',
              headers: { authorization: 'Bearer s' },
              body: JSON.stringify({
                store: 'apple',
                householdId: peter.householdId,
                transactionId: tx,
              }),
            }),
          )).json()).status,
          'recorded',
        );
        assertEquals((await mine(peter)).subscriber, true);
        assertEquals((await mine(lea)).subscriber, false);

        // UNSUBSCRIBE: auto-renew off, premium stays until the end (H-81).
        assertEquals(await deliver('CANCELLATION', { cancelReason: 'UNSUBSCRIBE' }), 'updated');
        p = await premium(peter.householdId);
        assertEquals([p.source, days(p.expires_at)], ['yearly', 365]);
        assertEquals((await memberRows(lea))[0].auto_renew, false);
        assertEquals(await deliver('UNCANCELLATION'), 'updated');
        assertEquals((await memberRows(lea))[0].auto_renew, true);

        // Out of order: an older EXPIRATION after a newer RENEWAL changes nothing.
        assertEquals(await deliver('RENEWAL', { expiresInDays: 730 }), 'restored');
        assertEquals(
          await deliver('EXPIRATION', { expiresInDays: -1, eventAgoMs: 3_600_000 }),
          'stale',
        );
        p = await premium(peter.householdId);
        assertEquals([p.source, days(p.expires_at)], ['yearly', 730]);

        // A billing issue keeps premium through the grace period, only the subscriber is told.
        assertEquals(
          await deliver('BILLING_ISSUE', { expiresInDays: 0, graceDays: 14 }),
          'updated',
        );
        p = await premium(peter.householdId);
        assertEquals(days(p.expires_at), 14);
        assertEquals([(await mine(peter)).billing_issue, (await mine(lea)).billing_issue], [
          true,
          false,
        ]);
        // RevenueCat's CANCELLATION (BILLING_ERROR) next to it has the period's end only: the grace
        // period stays.
        assertEquals(
          await deliver('CANCELLATION', { cancelReason: 'BILLING_ERROR', expiresInDays: 0 }),
          'updated',
        );
        p = await premium(peter.householdId);
        assertEquals([p.has, days(p.expires_at)], [true, 14]);
        // Without grace, keep Premium until expiry and then remove it.
        // Set the period boundary on each side of now. GitHub runners and
        // Docker on a Mac do not share Postgres' exact millisecond.
        const minute = 1 / (24 * 60);
        assertEquals(await deliver('BILLING_ISSUE', { expiresInDays: minute }), 'updated');
        assertEquals((await premium(peter.householdId)).has, true);
        assertEquals(await deliver('BILLING_ISSUE', { expiresInDays: -minute }), 'updated');
        assertEquals((await premium(peter.householdId)).has, false);
        // A late RENEWAL (account hold recovered) brings it back.
        assertEquals(await deliver('RENEWAL', { expiresInDays: 365 }), 'restored');
        assertEquals((await premium(peter.householdId)).has, true);
        assertEquals((await mine(peter)).billing_issue, false);

        // TRANSFER and a restore into another household move nothing (H-56).
        assertEquals(await deliver('TRANSFER', { transferTo: max.householdId }), 'ignored');
        // A RENEWAL under another App User ID still renews the plan where it is bound.
        assertEquals(
          await deliver('RENEWAL', { expiresInDays: 500 }, max.householdId),
          'used_elsewhere',
        );
        assertEquals((await premium(max.householdId)).has, false);
        p = await premium(peter.householdId);
        assertEquals([p.has, days(p.expires_at)], [true, 500]);

        // EXPIRATION ends it at read time; the row, the household and its list stay.
        await sql`insert into public.items (household_id, name) values (${peter.householdId}, 'Milch')`;
        assertEquals(await deliver('EXPIRATION', { expiresInDays: -1 }), 'updated');
        assertEquals((await premium(peter.householdId)).has, false);
        assertEquals((await memberRows(lea)).length, 1);
        assertEquals(
          (await sql`select from public.items where household_id = ${peter.householdId}`).length,
          1,
        );
        assertEquals((await mine(peter)).subscriber, false);

        // Lifetime bought while yearly was active wins; yearly's end no longer matters.
        assertEquals(await deliver('RENEWAL', { expiresInDays: 30 }), 'restored');
        const lifetime = testEvent(
          { appUserId: peter.householdId, transactionId: `${tx}L` },
          new Date(),
        )!;
        eventIds.push((lifetime.event as { id: string }).id);
        await handler(
          new Request('http://local/functions/v1/purchases/revenuecat/webhook', {
            method: 'POST',
            headers: { authorization: AUTH },
            body: JSON.stringify(lifetime),
          }),
        );
        p = await premium(peter.householdId);
        assertEquals([p.source, p.expires_at], ['lifetime', null]);
        assertEquals(await deliver('EXPIRATION', { expiresInDays: -1 }), 'updated');
        assertEquals((await premium(peter.householdId)).source, 'lifetime');

        // An event for a transaction never seen writes nothing. A recent one is refused with its id
        // unstored, so RevenueCat delivers it again once the purchase may be recorded.
        const unknown = async (eventAgoMs: number) => {
          const e = testEvent(
            {
              type: 'EXPIRATION',
              appUserId: max.householdId,
              transactionId: `${tx}X`,
              productId: yearlyId,
              eventAgoMs,
            },
            new Date(),
          )!;
          const id = (e.event as { id: string }).id;
          eventIds.push(id);
          const res = await handler(
            new Request('http://local/functions/v1/purchases/revenuecat/webhook', {
              method: 'POST',
              headers: { authorization: AUTH },
              body: JSON.stringify(e),
            }),
          );
          const stored = await sql`select from public.revenuecat_events where id = ${id}`;
          return [res.status, (await res.json()).status ?? null, stored.length];
        };
        assertEquals(await unknown(60_000), [503, null, 0]);
        assertEquals(await unknown(3 * 3_600_000), [200, 'unknown', 1]);
        assertEquals(
          (await sql`select from public.purchases where transaction_id = ${`${tx}X`}`).length,
          0,
        );
        caller = lea;
      } finally {
        await sql`delete from public.revenuecat_events where id = any(${eventIds})`;
      }
    });
  },
});

Deno.test({
  name: 'A tombstoned yearly transaction never binds again; a second yearly plan stays its own row',
  ignore: !enabled,
  sanitizeResources: false,
  sanitizeOps: false,
  async fn() {
    await withHouseholds(async (sql, peter) => {
      const handler = createHandler(productionDeps(
        {
          webhook: { authorization: AUTH, signingSecret: null, tombstoneKey: TOMBSTONE_KEY },
          local: false,
          region: null,
          revenueCat: null,
          deletionsSecret: null,
        },
        telemetryFor('purchases', { get: () => undefined }),
      ));
      const tx = `49t${Date.now()}`;
      const eventIds: string[] = [];
      const deliver = async (
        transactionId: string,
        expiresInDays: number,
        type = 'INITIAL_PURCHASE',
      ) => {
        const e = testEvent({
          appUserId: peter.householdId,
          transactionId,
          productId: 'com.snacklist.app.yearly:yearly',
          expiresInDays,
          type,
        }, new Date())!;
        eventIds.push((e.event as { id: string }).id);
        const res = await handler(
          new Request('http://local/functions/v1/purchases/revenuecat/webhook', {
            method: 'POST',
            headers: { authorization: AUTH },
            body: JSON.stringify(e),
          }),
        );
        return (await res.json()).status;
      };
      try {
        await sql`insert into public.purchase_tombstones (transaction_hmac)
                  values (${await hmacHex(TOMBSTONE_KEY, tx)})`;
        assertEquals(await deliver(tx, 365), 'tombstoned');
        // A tombstone is final even without a v2 key.
        assertEquals(await deliver(tx, 365, 'RENEWAL'), 'tombstoned');
        // A late refund must not recreate a purged transaction or require a v2 key.
        assertEquals(await deliver(tx, 365, 'CANCELLATION'), 'unchanged');
        assertEquals(await deliver(tx, 365, 'REFUND_REVERSED'), 'unchanged');
        assertEquals(
          (await sql`select from public.purchases where transaction_id = ${tx}`).length,
          0,
        );
        assertEquals(await deliver(`${tx}a`, 100), 'granted');
        assertEquals(await deliver(`${tx}b`, 300), 'granted');
        const rows = await sql<{ expires_at: Date; store: string; product_id: string }[]>`
          select expires_at, store, product_id from public.purchases
          where bound_household = ${peter.householdId} order by expires_at`;
        assertEquals(rows.map((r) => [r.store, r.product_id]), [
          ['google', 'com.snacklist.app.yearly'],
          ['google', 'com.snacklist.app.yearly'],
        ]);
        const [p] = await sql<{ expires_at: Date }[]>`
          select expires_at from public.household_premium(${peter.householdId}::uuid)`;
        assertEquals(p.expires_at.getTime(), rows[1].expires_at.getTime());
      } finally {
        await sql`delete from public.purchase_tombstones
                  where transaction_hmac = ${await hmacHex(TOMBSTONE_KEY, tx)}`;
        await sql`delete from public.revenuecat_events where id = any(${eventIds})`;
      }
    });
  },
});

Deno.test({
  name: "A promotional grant unlocks the household while RevenueCat's API says it runs",
  ignore: !enabled,
  sanitizeResources: false,
  sanitizeOps: false,
  async fn() {
    await withHouseholds(async (sql, peter, lea, max) => {
      // RevenueCat's API, as GET /v2/projects/{project}/customers/{id}/subscriptions answers.
      let grant: { ends_at: number | null } | null = { ends_at: Date.now() + 30 * 86_400_000 };
      const asked: string[] = [];
      const fetch = (url: string) => {
        asked.push(url);
        const items = grant
          ? [{
            store: 'promotional',
            gives_access: true,
            ends_at: grant.ends_at,
            entitlements: { items: [{ id: 'entl1', lookup_key: 'premium' }] },
          }]
          : [];
        return Promise.resolve(Response.json({ items, next_page: null }));
      };
      const handler = createHandler(productionDeps(
        {
          webhook: { authorization: AUTH, signingSecret: null, tombstoneKey: TOMBSTONE_KEY },
          local: true,
          region: null,
          revenueCat: { secretKey: 'sk_integration', projectId: 'projtest' },
          deletionsSecret: 'integration-ops',
        },
        telemetryFor('purchases', { get: () => undefined }),
        { fetch },
      ));
      const eventIds: string[] = [];
      const deliver = async (type: string) => {
        const id = crypto.randomUUID();
        eventIds.push(id);
        const res = await handler(
          new Request('http://local/functions/v1/purchases/revenuecat/webhook', {
            method: 'POST',
            headers: { authorization: AUTH },
            body: JSON.stringify({
              api_version: '1.0',
              event: {
                id,
                type,
                app_user_id: peter.householdId,
                store: 'PROMOTIONAL',
                environment: 'PRODUCTION',
                entitlement_ids: ['premium'],
                period_type: 'PROMOTIONAL',
                event_timestamp_ms: Date.now(),
              },
            }),
          }),
        );
        return (await res.json()).status;
      };
      const premium = async (household: string) =>
        (await sql<{ p: boolean }[]>`select public.household_has_premium(${household}::uuid) as p`)[
          0
        ]
          .p;
      try {
        assertEquals(await deliver('NON_RENEWING_PURCHASE'), 'granted');
        assertEquals(asked, [
          `https://api.revenuecat.com/v2/projects/projtest/customers/${peter.householdId}/subscriptions?limit=100`,
        ]);
        assertEquals(await premium(peter.householdId), true);
        assertEquals(await premium(max.householdId), false);
        assertEquals(
          (await sql`select 1 from public.purchases where bound_household = ${peter.householdId}`)
            .length,
          0,
        );
        // Lea, a member, reads it through RLS.
        const rows = await asUser(
          lea.userId,
          (tx) => tx<{ premium_source: string }[]>`select premium_source from public.entitlements`,
        );
        assertEquals(rows.map((r) => r.premium_source), ['promotional']);
        // Revoked in RevenueCat: the next event, whatever its type, ends it.
        grant = null;
        assertEquals(await deliver('CANCELLATION'), 'removed');
        assertEquals(await premium(peter.householdId), false);
        // Ops' reconcile reads the same way.
        grant = { ends_at: null };
        const res = await handler(
          new Request('http://local/functions/v1/purchases/revenuecat/reconcile', {
            method: 'POST',
            headers: { 'x-deletions-secret': 'integration-ops' },
            body: JSON.stringify({ householdId: peter.householdId }),
          }),
        );
        assertEquals(await res.json(), { status: 'granted' });
        assertEquals(await premium(peter.householdId), true);
      } finally {
        await sql`delete from public.revenuecat_events where id = any(${eventIds})`;
      }
    });
  },
});

Deno.test({
  name: "Job 185: a purchase for a user id is the user's, in every household, restored and lapsing",
  ignore: !enabled,
  sanitizeResources: false,
  sanitizeOps: false,
  async fn() {
    await withHouseholds(async (sql, peter, lea, max) => {
      const telemetry = telemetryFor('purchases', {
        get: (k) =>
          ({
            POSTHOG_PROJECT_API_KEY: 'phc_testprojectkey0123456789',
            POSTHOG_HOST: 'https://eu.i.posthog.com',
          })[k],
      });
      const handler = createHandler(productionDeps(
        {
          webhook: { authorization: AUTH, signingSecret: null, tombstoneKey: TOMBSTONE_KEY },
          local: true,
          region: null,
          revenueCat: null,
          deletionsSecret: null,
        },
        telemetry,
        { authenticate: () => Promise.resolve(peter) },
      ));
      const eventIds: string[] = [];
      const tx = `185${Date.now()}`;
      const deliver = async (
        type: string,
        appUserId: string,
        more: Record<string, unknown> = {},
      ) => {
        const e = testEvent(
          { type, appUserId, transactionId: tx, productId: 'com.snacklist.app.yearly', ...more },
          new Date(),
        );
        if (!e) throw new Error('no test event');
        eventIds.push((e.event as { id: string }).id);
        const res = await handler(
          new Request('http://local/functions/v1/purchases/revenuecat/webhook', {
            method: 'POST',
            headers: { authorization: AUTH },
            body: JSON.stringify(e),
          }),
        );
        return (await res.json()).status;
      };
      const own = (who: Member) =>
        asUser(
          who.userId,
          (t) =>
            t<{ premium_source: string }[]>`select premium_source from public.user_entitlements`,
        ).then((rows) => rows.map((r) => r.premium_source));
      const premium = async (who: Member) => {
        const [r] = await sql<{ has: boolean }[]>`
          select public.user_has_premium(${who.userId}::uuid) as has`;
        return r?.has;
      };
      const bound = async () => {
        const [r] = await sql<{ bound_user: string | null; bound_household: string | null }[]>`
          select bound_user, bound_household from public.purchases where transaction_id = ${tx}`;
        return r;
      };

      try {
        assertEquals(await deliver('INITIAL_PURCHASE', peter.userId), 'granted');
        assertEquals(await premium(peter), true);
        assertEquals(await own(peter), ['yearly']);
        assertEquals(await own(lea), [], "Lea, in Peter's household, does not read his premium");
        assertEquals(
          (await sql`select from public.entitlements where household_id = ${peter.householdId}`)
            .length,
          0,
          'no household is unlocked',
        );
        assertEquals(telemetry.queued.map((e) => e.event), [
          'purchase_completed',
          'initial_purchase',
        ]);
        const completed = telemetry.queued[0]?.properties as Record<string, unknown>;
        assertEquals(completed.household_id, peter.householdId, "the buyer's household");
        const started = telemetry.queued[1]?.properties as Record<string, unknown>;
        assertEquals(started.distinct_id, peter.userId);
        assertEquals(started.product, 'yearly');
        assertEquals(started.store, 'apple');

        // Restore on a new device: RevenueCat reports the same transaction for the same user again.
        assertEquals(await deliver('RENEWAL', peter.userId), 'restored');
        assertEquals(await premium(peter), true);
        assertEquals(
          telemetry.queued.map((e) => e.event),
          ['purchase_completed', 'initial_purchase', 'purchase_renewed'],
          'purchase_completed went out once; the renewal is its own event',
        );

        // Peter in a second household; the transaction reported under a household id never rebinds.
        const code = await asUser(max.userId, async (t) => {
          const [i] = await t<{ code: string }[]>`
            select code from public.create_invite(${max.householdId}::uuid)`;
          return i?.code;
        });
        await asUser(
          peter.userId,
          (t) => t`select public.accept_invite(${code ?? ''}, p_mode => 'add')`,
        );
        assertEquals(await deliver('RENEWAL', peter.householdId), 'used_elsewhere');
        assertEquals(await deliver('RENEWAL', max.householdId), 'used_elsewhere');
        assertEquals(await bound(), { bound_user: peter.userId, bound_household: null });
        assertEquals((await own(peter)).length, 1, 'one unlock, in both his households');

        // Lapse, and the renewal that brings it back.
        assertEquals(await deliver('EXPIRATION', peter.userId, { expiresInDays: -1 }), 'updated');
        assertEquals(await premium(peter), false);
        assertEquals((await own(peter)).length, 1, 'the expired row stays');
        assertEquals(
          await deliver('RENEWAL', peter.userId, { expiresInDays: 365, eventAgoMs: -1_000 }),
          'restored',
        );
        assertEquals(await premium(peter), true);
      } finally {
        await sql`delete from public.revenuecat_events where id = any(${eventIds})`;
      }
    });
  },
});

Deno.test({
  name: 'Monthly keeps the installed app contract while reporting the actual product and plan',
  ignore: !enabled,
  sanitizeResources: false,
  sanitizeOps: false,
  async fn(t) {
    await withHouseholds(async (sql, peter, lea) => {
      const telemetry = telemetryFor('purchases', {
        get: (k) =>
          ({
            POSTHOG_PROJECT_API_KEY: 'phc_testprojectkey0123456789',
            POSTHOG_HOST: 'https://eu.i.posthog.com',
          })[k],
      });
      // RevenueCat's v2 subscription search can resolve an earlier transaction to
      // today's state. Different store products may belong to separate subscriptions.
      const access = new Map<string, boolean | null>();
      let renewalStatus: string | null = 'will_renew';
      let rateLimited = false;
      const asked: string[] = [];
      let purgeDuringLookup: string | undefined;
      const fetch = async (url: string) => {
        const id = new URL(url).searchParams.get('store_subscription_identifier') ?? '';
        asked.push(id);
        if (id === purgeDuringLookup) {
          // Commit the purge's two writes on another connection, scoped to this fixture.
          await sql`with purged as (
            delete from public.purchases where transaction_id = ${id} returning transaction_hmac
          ) insert into public.purchase_tombstones (transaction_hmac) select transaction_hmac from purged`;
        }
        if (rateLimited) return Promise.resolve(new Response(null, { status: 429 }));
        const items = ['app_store', 'play_store'].map((store) => ({
          store,
          ownership: 'purchased',
          environment: 'sandbox',
          gives_access: access.has(id) ? access.get(id) : true,
          auto_renewal_status: renewalStatus,
          entitlements: { items: [{ lookup_key: 'premium' }] },
        }));
        return Promise.resolve(Response.json({ items, next_page: null }));
      };
      const withKey = (configured: boolean) =>
        createHandler(productionDeps(
          {
            webhook: { authorization: AUTH, signingSecret: null, tombstoneKey: TOMBSTONE_KEY },
            local: false,
            region: null,
            revenueCat: configured ? { secretKey: 'sk_integration', projectId: 'projtest' } : null,
            deletionsSecret: null,
          },
          telemetry,
          { authenticate: () => Promise.resolve(peter), fetch },
        ));
      const handler = withKey(true);
      const tx = crypto.randomUUID();
      const monthly = 'com.snacklist.app.monthly';
      const yearly = 'com.snacklist.app.yearly';
      const ids: string[] = [];
      const now = new Date();
      const post = async (path: string, body: unknown) => {
        const res = await handler(
          new Request(`http://local/functions/v1/purchases/${path}`, {
            method: 'POST',
            headers: { authorization: AUTH },
            body: JSON.stringify(body),
          }),
        );
        assertEquals(res.status, 200);
        return (await res.json()).status;
      };
      const deliver = (
        type: string,
        more: Record<string, unknown> = {},
        fields: Record<string, unknown> = {},
      ) => {
        const event = testEvent({
          appUserId: peter.userId,
          transactionId: tx,
          productId: `${monthly}:monthly`,
          type,
          eventAgoMs: 10000 - ids.length * 100,
          ...more,
        }, now);
        if (!event) throw new Error('no test event');
        ids.push((event.event as { id: string }).id);
        return post('revenuecat/webhook', { event: { ...event.event, ...fields } });
      };
      const own = (who: Member) =>
        asUser(who.userId, async (t) => {
          const rows = await t`select premium_source, product_id, auto_renew, expires_at
                            from public.user_entitlements`;
          return rows.map((r) => [
            r.premium_source,
            r.product_id,
            r.auto_renew,
            (r.expires_at.getTime() - now.getTime()) / 86_400_000,
          ]);
        });
      const mine = () =>
        asUser(peter.userId, async (t) => {
          const [row] = await t`select public.my_yearly_plan() as plan`;
          return row?.plan;
        });
      const events = () =>
        telemetry.queued.map(({ event, properties }) => {
          const p = properties as Record<string, unknown>;
          return [event, p.product ?? p.premium_source];
        });
      try {
        assertEquals(await deliver('INITIAL_PURCHASE'), 'granted');
        assertEquals(await own(peter), [['yearly', monthly, true, 30]]);
        assertEquals(await own(lea), []);
        assertEquals((await mine()).renewing, true);
        renewalStatus = 'will_not_renew';
        assertEquals(await deliver('RENEWAL', { expiresInDays: 61 }), 'restored');
        // Renewal is a paid period, even when the customer has already cancelled it.
        assertEquals(await own(peter), [['yearly', monthly, false, 61]]);
        renewalStatus = 'will_renew';
        assertEquals(await deliver('PRODUCT_CHANGE', { expiresInDays: 365 }), 'updated');
        assertEquals(await own(peter), [['yearly', monthly, true, 61]]);
        renewalStatus = 'will_not_renew';
        assertEquals(
          await deliver('CANCELLATION', {
            cancelReason: 'UNSUBSCRIBE',
            eventAgoMs: 20000,
            expiresInDays: 2,
          }, { transaction_id: 'older-charge' }),
          'stale',
        );
        assertEquals(asked.at(-1), tx);
        assertEquals(await own(peter), [['yearly', monthly, false, 61]]);
        renewalStatus = 'will_renew';
        assertEquals(await deliver('UNCANCELLATION', { expiresInDays: 61 }), 'updated');
        assertEquals(await own(peter), [['yearly', monthly, true, 61]]);
        renewalStatus = 'will_not_renew';
        assertEquals(
          await deliver('CANCELLATION', {
            cancelReason: 'UNSUBSCRIBE',
            expiresInDays: 61,
          }),
          'updated',
        );
        assertEquals(await own(peter), [['yearly', monthly, false, 61]]);
        assertEquals((await mine()).subscriber, true);
        assertEquals(await deliver('BILLING_ISSUE', { expiresInDays: 0, graceDays: 5 }), 'updated');
        assertEquals(await own(peter), [['yearly', monthly, false, 5]]);
        assertEquals((await mine()).billing_issue, true);
        assertEquals(await deliver('EXPIRATION', { expiresInDays: -1 }), 'updated');
        assertEquals((await mine()).subscriber, false);
        renewalStatus = 'will_renew';
        assertEquals(await deliver('RENEWAL'), 'restored');
        assertEquals((await mine()).billing_issue, false);
        await t.step(
          'no v2 key or unusable response leaves access and the delivery id untouched',
          async () => {
            const refund = testEvent({
              type: 'CANCELLATION',
              appUserId: peter.userId,
              transactionId: tx,
              productId: `${monthly}:monthly`,
            }, now);
            if (!refund) throw new Error('no refund event');
            const id = (refund.event as { id: string }).id;
            ids.push(id);
            const retry = (handle: typeof handler, body = refund) =>
              handle(
                new Request('http://local/functions/v1/purchases/revenuecat/webhook', {
                  method: 'POST',
                  headers: { authorization: AUTH },
                  body: JSON.stringify(body),
                }),
              );
            const changeId = crypto.randomUUID();
            ids.push(changeId);
            const refresh = () =>
              retry(handler, {
                ...refund,
                event: { ...refund.event, id: changeId, type: 'PRODUCT_CHANGE' },
              });
            renewalStatus = null;
            const failed = await refresh();
            assertEquals(failed.status, 502);
            await failed.body?.cancel();
            assertEquals(await own(peter), [['yearly', monthly, true, 30]]);
            renewalStatus = 'will_not_renew';
            assertEquals(await (await refresh()).json(), { status: 'updated' });
            assertEquals(await own(peter), [['yearly', monthly, false, 30]]);
            const callsBefore = asked.length;
            assertEquals(await (await refresh()).json(), { status: 'duplicate' });
            assertEquals(asked.length, callsBefore);
            renewalStatus = 'will_renew';
            assertEquals(await deliver('UNCANCELLATION'), 'updated');
            access.set(tx, null);
            for (const [handle, status] of [[withKey(false), 503], [handler, 502]] as const) {
              const res = await retry(handle);
              assertEquals(res.status, status);
              await res.body?.cancel();
              assertEquals(
                (await sql`select id from public.revenuecat_events where id = ${id}`).length,
                0,
              );
              assertEquals(await own(peter), [['yearly', monthly, true, 30]]);
            }
            access.set(tx, false);
            assertEquals(await (await retry(handler)).json(), { status: 'revoked' });
            const calls = asked.length;
            assertEquals(await (await retry(handler)).json(), { status: 'duplicate' });
            assertEquals(asked.length, calls);
            // A renewal of a revoked purchase still needs positive access proof.
            rateLimited = true;
            const renewalId = crypto.randomUUID();
            ids.push(renewalId);
            const blocked = await retry(handler, {
              ...refund,
              event: { ...refund.event, id: renewalId, type: 'RENEWAL' },
            });
            assertEquals(blocked.status, 502);
            await blocked.body?.cancel();
            rateLimited = false;
          },
        );
        assertEquals(await own(peter), []);
        assertEquals(events(), [
          ['purchase_completed', 'monthly'],
          ['initial_purchase', 'monthly'],
          ['purchase_renewed', 'monthly'],
          ['purchase_cancelled', 'monthly'],
          ['purchase_expired', 'monthly'],
          ['purchase_renewed', 'monthly'],
          ['purchase_refunded', 'monthly'],
        ]);
        await t.step(
          'refund checks reuse renewal status without requiring it for access',
          async () => {
            access.set(tx, true);
            renewalStatus = 'will_not_renew';
            const before = asked.length;
            assertEquals(await deliver('REFUND_REVERSED'), 'reinstated');
            assertEquals(await own(peter), [['yearly', monthly, false, 30]]);
            renewalStatus = 'will_renew';
            assertEquals(await deliver('CANCELLATION'), 'unchanged');
            assertEquals(await own(peter), [['yearly', monthly, true, 30]]);
            renewalStatus = 'will_not_renew';
            assertEquals(await deliver('CANCELLATION'), 'unchanged');
            assertEquals(await own(peter), [['yearly', monthly, false, 30]]);
            assertEquals(asked.length, before + 3);
            renewalStatus = 'unknown';
            access.set(tx, false);
            assertEquals(await deliver('CANCELLATION'), 'revoked');
            assertEquals(await own(peter), []);
            access.set(tx, true);
            assertEquals(await deliver('REFUND_REVERSED'), 'reinstated');
            assertEquals(await own(peter), [['yearly', monthly, false, 30]]);
          },
        );

        await t.step('status failures cannot block a paid period or expiration', async () => {
          rateLimited = true;
          assertEquals(await deliver('RENEWAL', { eventAgoMs: 20000 }), 'restored');
          assertEquals(await own(peter), [['yearly', monthly, false, 30]]);
          assertEquals(await deliver('RENEWAL', { expiresInDays: 60 }), 'restored');
          assertEquals(await own(peter), [['yearly', monthly, true, 60]]);
          assertEquals(await deliver('SUBSCRIPTION_EXTENDED', { expiresInDays: 65 }), 'updated');
          assertEquals(await own(peter), [['yearly', monthly, true, 65]]);
          assertEquals(
            await deliver('BILLING_ISSUE', { expiresInDays: 0, graceDays: 5 }),
            'updated',
          );
          assertEquals(await own(peter), [['yearly', monthly, true, 5]]);
          assertEquals(await deliver('EXPIRATION', { expiresInDays: -1 }), 'updated');
          assertEquals((await mine()).subscriber, false);
          rateLimited = false;
          // The API now answers, but its renewal enum is still unknown.
          assertEquals(await deliver('RENEWAL'), 'restored');
          assertEquals(await own(peter), [['yearly', monthly, true, 30]]);
          renewalStatus = 'will_renew';
        });

        // A store-side change can reuse the original Apple transaction. The new
        // period starts at renewal, even if a stale yearly delivery arrives later.
        const apple = { store: 'APP_STORE', productId: yearly };
        const monthlyCharge = { purchased_at_ms: now.getTime() - 12000 };
        assertEquals(await deliver('INITIAL_PURCHASE', { ...apple, eventAgoMs: 15000 }), 'granted');
        assertEquals(
          await deliver('RENEWAL', { ...apple, productId: monthly }, monthlyCharge),
          'restored',
        );
        assertEquals(await deliver('RENEWAL', { ...apple, eventAgoMs: 20000 }), 'restored');
        assertEquals(await own(peter), [['yearly', monthly, true, 30], [
          'yearly',
          monthly,
          true,
          30,
        ]]);
        assertEquals(await deliver('RENEWAL', apple), 'restored');
        const [purchase] = await sql`select plan, product_id from public.purchases
          where transaction_id = ${tx} and store = 'apple'`;
        assertEquals(purchase, { plan: 'yearly', product_id: yearly });

        await t.step('a delayed Monthly refund cannot revoke the newer Yearly period', async () => {
          const before = telemetry.queued.length;
          // Apple can report the refund after the switch, with a fresh event timestamp.
          assertEquals(
            await deliver('CANCELLATION', { ...apple, productId: monthly }, monthlyCharge),
            'unchanged',
          );
          assertEquals(telemetry.queued.length, before);
          const [current] = await sql`select product_id, auto_renew from public.user_entitlements
            where user_id = ${peter.userId} and store = 'apple'`;
          assertEquals(current, { product_id: yearly, auto_renew: true });
        });

        for (
          const [owner, appUserId] of Object.entries({
            user: peter.userId,
            household: peter.householdId,
          })
        ) {
          const entitlement = async (id: string) => {
            const rows = await sql`select p.product_id, p.latest_transaction_id,
              coalesce(u.user_id, h.household_id) as owner, coalesce(u.expires_at, h.expires_at) as expiry
              from public.purchases p
              left join public.user_entitlements u on u.purchase_id = p.id
              left join public.entitlements h on h.purchase_id = p.id
              where p.transaction_id = ${id}`;
            return rows[0];
          };
          const initial = () => ({
            ...apple,
            appUserId,
            transactionId: crypto.randomUUID(),
            eventAgoMs: 6000,
          });

          const renewalFlags = async (id: string) => {
            const [row] =
              await sql`select p.auto_renew, coalesce(u.auto_renew, h.auto_renew) as synced
                from public.purchases p
                left join public.user_entitlements u on u.purchase_id = p.id
                left join public.entitlements h on h.purchase_id = p.id
                where p.transaction_id = ${id}`;
            return row;
          };
          await t.step(`${owner}: reversal and later updates before first binding`, async () => {
            for (
              const next of [
                'INITIAL_PURCHASE',
                'RENEWAL',
                'PRODUCT_CHANGE',
                'CANCELLATION',
              ] as const
            ) {
              const first = initial();
              const id = first.transactionId;
              access.set(id, false);
              assertEquals(await deliver('CANCELLATION', first), 'unchanged');
              access.set(id, true);
              renewalStatus = 'will_not_renew';
              assertEquals(await deliver('REFUND_REVERSED', first), 'reinstated');
              assertEquals(await renewalFlags(id), { auto_renew: false, synced: null });
              if (next === 'PRODUCT_CHANGE' || next === 'CANCELLATION') {
                renewalStatus = 'will_renew';
                assertEquals(
                  await deliver(next, first),
                  next === 'PRODUCT_CHANGE' ? 'updated' : 'unchanged',
                );
                assertEquals((await renewalFlags(id))?.auto_renew, true);
                renewalStatus = 'will_not_renew';
              }
              assertEquals((await entitlement(id))?.owner, null);
              // A failed optional lookup must not erase the reversal's confirmed flag.
              rateLimited = next === 'RENEWAL';
              const before = asked.length;
              assertEquals(
                await deliver(rateLimited ? 'RENEWAL' : 'INITIAL_PURCHASE', first),
                'restored',
              );
              rateLimited = false;
              assertEquals(asked.length, before + 1);
              assertEquals((await entitlement(id))?.owner, appUserId);
              assertEquals(await renewalFlags(id), { auto_renew: false, synced: false });
            }
            renewalStatus = 'will_renew';
          });

          await t.step(
            `${owner}: a refund before first binding keeps confirmed renewal status`,
            async () => {
              for (
                const [type, status] of [
                  ['INITIAL_PURCHASE', 'will_not_renew'],
                  ['RENEWAL', 'unknown'],
                ] as const
              ) {
                const first = initial();
                const id = first.transactionId;
                access.set(id, false);
                assertEquals(
                  await deliver('CANCELLATION', { ...first, eventAgoMs: 1000 }),
                  'unchanged',
                );
                assertEquals((await entitlement(id))?.owner, null);
                access.set(id, true);
                renewalStatus = status;
                const before = asked.length;
                assertEquals(await deliver(type, first), 'restored');
                assertEquals(asked.length, before + 1);
                assertEquals((await entitlement(id))?.owner, appUserId);
                const expected = status === 'unknown';
                assertEquals(await renewalFlags(id), { auto_renew: expected, synced: expected });
              }
              renewalStatus = 'will_renew';
            },
          );

          await t.step(
            `${owner}: same-product renewal reuses the id after the prior refund arrived first`,
            async () => {
              const first = initial();
              const id = first.transactionId;
              assertEquals(await deliver('INITIAL_PURCHASE', first), 'granted');
              access.set(id, false);
              assertEquals(
                await deliver('CANCELLATION', { ...first, eventAgoMs: 1000 }, {
                  purchased_at_ms: now.getTime() - 6000,
                }),
                'revoked',
              );
              assertEquals((await entitlement(id))?.owner, null);
              // The newer *charge* predates the refund event. Both report the same transaction id.
              access.set(id, true);
              assertEquals(
                await deliver('RENEWAL', { ...first, eventAgoMs: 3000, expiresInDays: 730 }),
                'restored',
              );
              assertEquals(await entitlement(id), {
                owner: appUserId,
                product_id: yearly,
                latest_transaction_id: id,
                expiry: new Date(now.getTime() + 730 * 86_400_000),
              });
              assertEquals(
                await deliver('CANCELLATION', { ...first, eventAgoMs: 1000 }, {
                  purchased_at_ms: now.getTime() - 6000,
                }),
                'unchanged',
              );
            },
          );

          await t.step(
            `${owner}: a legacy subscription's intermediate refund preserves its latest renewal`,
            async () => {
              const first = initial();
              const id = first.transactionId;
              const middle = crypto.randomUUID();
              const latest = crypto.randomUUID();
              // The schema on main has only purchased_at (the original date) and the latest id.
              // Use main's record functions directly, without any new webhook logic.
              const record = owner === 'user'
                ? sql`public.purchase_record_user`
                : sql`public.purchase_record`;
              const hmac = await hmacHex(TOMBSTONE_KEY, id);
              for (const [i, charge] of [id, middle, latest].entries()) {
                await sql`select ${record}('apple', ${id}, ${charge}, ${hmac}, ${yearly},
                'premium', 'yearly', 'Sandbox', now() - (3 - ${i}::int) * interval '1 year',
                9.99, 'EUR', 'DE', ${appUserId}::uuid, now() - (3 - ${i}::int) * interval '1 day',
                now() + interval '30 days', true, false)`;
              }
              const before = await entitlement(id);
              assertEquals(before?.owner, appUserId);
              assertEquals(before?.latest_transaction_id, latest);
              access.set(middle, false);
              access.set(latest, true);
              const count = telemetry.queued.length;
              assertEquals(
                await deliver('CANCELLATION', first, {
                  transaction_id: middle,
                  purchased_at_ms: now.getTime() - 2 * 365 * 86_400_000,
                }),
                'unchanged',
              );
              assertEquals(asked.at(-1), latest);
              assertEquals(await entitlement(id), before);
              assertEquals(telemetry.queued.length, count);
            },
          );

          await t.step(
            `${owner}: reversing an old refund cannot lift an independent refund after a switch`,
            async () => {
              const first = initial();
              const id = first.transactionId;
              const renewed = { ...first, productId: monthly, eventAgoMs: 3000 };
              const next = { transaction_id: crypto.randomUUID() };
              assertEquals(await deliver('INITIAL_PURCHASE', first), 'granted');
              access.set(id, false);
              assertEquals(await deliver('CANCELLATION', first), 'revoked');
              access.set(next.transaction_id, true);
              assertEquals(await deliver('RENEWAL', renewed, next), 'restored');
              assertEquals((await entitlement(id))?.product_id, monthly);
              access.set(next.transaction_id, false);
              assertEquals(await deliver('CANCELLATION', renewed, next), 'revoked');
              access.set(id, true);
              assertEquals(await deliver('REFUND_REVERSED', first), 'unchanged');
              assertEquals(asked.at(-1), next.transaction_id);
              assertEquals((await entitlement(id))?.owner, null);
              access.set(next.transaction_id, true);
              assertEquals(await deliver('REFUND_REVERSED', renewed, next), 'reinstated');
              assertEquals((await entitlement(id))?.owner, appUserId);
            },
          );

          await t.step(
            `${owner}: a refunded switch stays revoked when its renewal comes late`,
            async () => {
              const first = initial();
              const id = first.transactionId;
              const renewed = { ...first, productId: monthly, eventAgoMs: 3000 };
              const next = { transaction_id: crypto.randomUUID() };
              assertEquals(await deliver('INITIAL_PURCHASE', first), 'granted');
              access.set(id, false);
              access.set(next.transaction_id, false);
              assertEquals(
                await deliver('CANCELLATION', { ...renewed, eventAgoMs: 1000 }, next),
                'revoked',
              );
              assertEquals(await deliver('RENEWAL', renewed, next), 'revoked');
              assertEquals((await entitlement(id))?.owner, null);
              access.set(next.transaction_id, true);
              assertEquals(await deliver('REFUND_REVERSED', renewed, next), 'reinstated');
              assertEquals(await entitlement(id), {
                owner: appUserId,
                product_id: monthly,
                latest_transaction_id: next.transaction_id,
                expiry: new Date(now.getTime() + 30 * 86_400_000),
              });
            },
          );
        }

        const noSaleDetails = {
          price: undefined,
          price_in_purchased_currency: undefined,
          currency: undefined,
          country_code: undefined,
        };
        await t.step('a cancellation without sale details keeps them for the refund', async () => {
          const purchase = { ...apple, transactionId: crypto.randomUUID() };
          assertEquals(
            await deliver('INITIAL_PURCHASE', purchase, { price_in_purchased_currency: 24.99 }),
            'granted',
          );
          const cancel = { ...purchase, cancelReason: 'UNSUBSCRIBE' };
          assertEquals(await deliver('CANCELLATION', cancel, noSaleDetails), 'updated');
          access.set(purchase.transactionId, false);
          const refund = { ...purchase, cancelReason: 'CUSTOMER_SUPPORT' };
          assertEquals(await deliver('CANCELLATION', refund, noSaleDetails), 'revoked');
          assertObjectMatch(telemetry.queued.at(-1) ?? {}, {
            event: 'purchase_refunded',
            properties: { product_id: yearly, price: 24.99, currency: 'EUR', country: 'DE' },
          });
        });

        await t.step('a different charge or product cannot inherit the old sale', async () => {
          for (const change of [{ transaction_id: crypto.randomUUID() }, { product_id: monthly }]) {
            const purchase = { ...apple, transactionId: crypto.randomUUID() };
            assertEquals(await deliver('INITIAL_PURCHASE', purchase), 'granted');
            const cancel = { ...purchase, cancelReason: 'UNSUBSCRIBE' };
            assertEquals(
              await deliver('CANCELLATION', cancel, { ...noSaleDetails, ...change }),
              'updated',
            );
            const [sale] = await sql`select price, currency, country from public.purchases
              where transaction_id = ${purchase.transactionId}`;
            assertEquals(sale, { price: null, currency: null, country: null });
          }
        });

        await t.step('only the current charge can refund a renewed Yearly plan', async () => {
          const current = {
            transaction_id: crypto.randomUUID(),
            purchased_at_ms: now.getTime() - 5000,
          };
          assertEquals(
            await deliver('RENEWAL', { ...apple, eventAgoMs: 4000 }, {
              ...current,
              price_in_purchased_currency: 12.99,
              currency: 'CHF',
              country_code: 'CH',
            }),
            'restored',
          );
          // Replaying the old charge must not change which transaction can be refunded.
          assertEquals(await deliver('RENEWAL', { ...apple, eventAgoMs: 20000 }), 'restored');
          access.set(current.transaction_id, true);
          const refund = { ...apple, eventAgoMs: 1000 };
          const before = telemetry.queued.length;
          assertEquals(
            await deliver('CANCELLATION', refund, { purchased_at_ms: null }),
            'unchanged',
          );
          assertEquals(
            await deliver('CANCELLATION', refund, {
              transaction_id: null,
              purchased_at_ms: now.getTime() - 20000,
            }),
            'unchanged',
          );
          assertEquals(telemetry.queued.length, before);
          access.set(current.transaction_id, false);
          assertEquals(await deliver('CANCELLATION', refund, current), 'revoked');
          assertObjectMatch(telemetry.queued.at(-1) ?? {}, {
            event: 'purchase_refunded',
            properties: {
              product_id: yearly,
              premium_source: 'yearly',
              price: 12.99,
              currency: 'CHF',
              country: 'CH',
            },
          });
        });

        await t.step('a Monthly cancellation can arrive before its renewal', async () => {
          renewalStatus = 'will_not_renew';
          const monthlyApple = { ...apple, transactionId: crypto.randomUUID(), productId: monthly };
          const period = {
            transaction_id: crypto.randomUUID(),
            purchased_at_ms: now.getTime() - 5000,
          };
          assertEquals(
            await deliver('INITIAL_PURCHASE', {
              ...monthlyApple,
              productId: yearly,
              eventAgoMs: 6000,
            }),
            'granted',
          );
          assertEquals(
            await deliver('CANCELLATION', {
              ...monthlyApple,
              cancelReason: 'UNSUBSCRIBE',
              eventAgoMs: 3000,
            }, period),
            'updated',
          );
          assertEquals(
            await deliver('RENEWAL', { ...monthlyApple, eventAgoMs: 4000 }, period),
            'restored',
          );
          const [row] = await sql`select p.product_id, p.price, p.state_at,
              e.product_id as entitlement, e.auto_renew, e.expires_at
            from public.purchases p join public.user_entitlements e on e.purchase_id = p.id
            where p.transaction_id = ${monthlyApple.transactionId}`;
          assertEquals(row, {
            product_id: monthly,
            price: '3.99',
            state_at: new Date(now.getTime() - 3000),
            entitlement: monthly,
            auto_renew: false,
            expires_at: new Date(now.getTime() + 30 * 86_400_000),
          });
          access.set(period.transaction_id, false);
          assertEquals(
            await deliver('CANCELLATION', { ...monthlyApple, eventAgoMs: 2000 }, period),
            'revoked',
          );
          const refund = telemetry.queued.at(-1);
          const props = refund?.properties as Record<string, unknown>;
          assertEquals([refund?.event, props.product_id, props.premium_source, props.price], [
            'purchase_refunded',
            monthly,
            'monthly',
            3.99,
          ]);
        });

        await t.step('a purge during the refund lookup cannot recreate the purchase', async () => {
          const transactionId = crypto.randomUUID();
          const hmac = await hmacHex(TOMBSTONE_KEY, transactionId);
          assertEquals(await deliver('INITIAL_PURCHASE', { ...apple, transactionId }), 'granted');
          purgeDuringLookup = transactionId;
          access.set(transactionId, false);
          try {
            assertEquals(await deliver('CANCELLATION', { ...apple, transactionId }), 'unchanged');
            const rows =
              await sql`select from public.purchases where transaction_id = ${transactionId}`;
            assertEquals(rows.length, 0);
          } finally {
            purgeDuringLookup = undefined;
            await sql`delete from public.purchase_tombstones where transaction_hmac = ${hmac}`;
          }
        });

        await t.step('a deleted owner is never treated as awaiting first binding', async () => {
          const purchase = { ...apple, transactionId: crypto.randomUUID() };
          assertEquals(
            await deliver('INITIAL_PURCHASE', { ...purchase, appUserId: lea.userId }),
            'granted',
          );
          await sql`delete from auth.users where id = ${lea.userId}`;
          const before = asked.length;
          assertEquals(await deliver('PRODUCT_CHANGE', purchase), 'stale');
          assertEquals(await deliver('RENEWAL', purchase), 'used_elsewhere');
          assertEquals(await deliver('CANCELLATION', purchase), 'unchanged');
          await sql`update public.purchases set revoked_at = now()
            where transaction_id = ${purchase.transactionId}`;
          assertEquals(await deliver('REFUND_REVERSED', purchase), 'unchanged');
          assertEquals(await deliver('RENEWAL', { ...purchase, appUserId: lea.userId }), 'revoked');
          assertEquals(asked.length, before);
          const [row] =
            await sql`select bound_user from public.purchases where transaction_id = ${purchase.transactionId}`;
          assertEquals(row?.bound_user, lea.userId);
        });

        // A household claim reads its sale back from Postgres after the webhook.
        const householdTx = crypto.randomUUID();
        assertEquals(
          await deliver('INITIAL_PURCHASE', {
            appUserId: peter.householdId,
            transactionId: householdTx,
            productId: monthly,
            eventAgoMs: 0,
          }),
          'granted',
        );
        assertEquals(
          await post('claim', {
            store: 'apple',
            householdId: peter.householdId,
            transactionId: householdTx,
          }),
          'recorded',
        );
        assertEquals(
          await deliver('PRODUCT_CHANGE', {
            store: 'APP_STORE',
            appUserId: peter.householdId,
            transactionId: householdTx,
          }),
          'updated',
        );
        const [legacy] = await sql`select e.auto_renew, e.product_id from public.entitlements e
          join public.purchases p on p.id = e.purchase_id where p.transaction_id = ${householdTx}`;
        assertEquals(legacy, { auto_renew: false, product_id: monthly });
        assertEquals(events().slice(-2), [['purchase_completed', 'monthly'], [
          'initial_purchase',
          'monthly',
        ]]);
      } finally {
        await sql`delete from public.revenuecat_events where id = any(${ids})`;
      }
    });
  },
});
