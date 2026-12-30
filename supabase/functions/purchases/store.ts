// The purchases function's database work, all through the service connection and the functions in
// migrations 20261030190000_purchases.sql, 20261031123504_household_bound_lifetime.sql,
// 20261031214500_premium_yearly.sql, 20261101143000_revenuecat_promotional.sql and
// 20261112232617_per_user_premium.sql that no client may call. A webhook event's writes take [Tx]:
// they commit with its id (firstDelivery).
import type { Sql, Tx } from '../_shared/db.ts';
import type { AppStore } from '../_shared/purchases.ts';
import type { PromotionalPremium } from './promotional.ts';
import type { Lifecycle } from './revenuecat.ts';
import {
  type Plan,
  productOf,
  type Refund,
  type Sale,
  type StoreEnvironment,
  type StorePurchase,
} from './types.ts';

// purchases.plan becomes premium_source on both entitlement tables. Installed builds
// understand 'yearly' as the expiring subscription. Keep the actual period in product_id.
const storedPlan = (plan: Plan) => plan === 'monthly' ? 'yearly' : plan;

/**
 * purchase_record's and purchase_record_user's outcome (see the migrations). An App User ID that
 * names neither a household nor a user (unknown, or deleted: app_user_owner can't tell which it
 * was) goes the household path and answers no_household; no_user only for a user deleted between
 * app_user_owner and purchase_record_user.
 */
export type Outcome =
  | 'granted'
  | 'restored'
  | 'used_elsewhere'
  | 'tombstoned'
  | 'no_household'
  | 'no_user'
  | 'revoked';

/** What an App User ID names (app_user_owner); null: neither, e.g. deleted. */
type Owner = 'user' | 'household' | null;

async function ownerOf(sql: Tx, appUserId: string): Promise<Owner> {
  const [row] = await sql<{ owner: Owner }[]>`
    select public.app_user_owner(${appUserId}::uuid) as owner`;
  return row?.owner ?? null;
}

/** purchase_record's answer. */
export interface Recorded {
  outcome: Outcome;
  /** Granted into a household that had this kind already: it was bought twice. */
  alreadyUnlocked: boolean;
  /** used_elsewhere, and the household or user the purchase belongs to is deleted. */
  householdGone: boolean;
  /**
   * The household (or, for a user's own purchase, the user) has a promotional grant (testers,
   * reviewers): analytics marks it internal.
   */
  internal: boolean;
  /** The buyer: the user it was bought for, else the member who claimed it, if any. */
  buyer: string | null;
  /** The household the purchase unlocks; null for a user's own (analytics names the buyer's). */
  householdId: string | null;
  /** purchase_completed is due now (for [buyer]). */
  sendCompleted: boolean;
  /** A second active subscription, logged under the original flag (A2-3). */
  secondYearly: boolean;
}

/** Records the event id; false when it was recorded before (a retry or a duplicate delivery). */
export async function firstDelivery(sql: Tx, id: string, type: string): Promise<boolean> {
  const rows = await sql`
    insert into public.revenuecat_events (id, type) values (${id}, ${type})
    on conflict (id) do nothing returning id`;
  return rows.length === 1;
}

/** Null only for the local fake store. */
export type ReadAccess =
  | ((store: AppStore, env: StoreEnvironment, id: string) => Promise<boolean>)
  | null;

/** Serialize the read from RevenueCat with writes for this original transaction, even before
 * the first purchase exists. Leave the owner and account locks to the existing record functions. */
async function subscription(sql: Tx, p: StorePurchase | Refund | Lifecycle) {
  await sql`select pg_advisory_xact_lock(hashtext(${p.store}), hashtext(${p.transactionId}))`;
  const [row] = await sql<{
    id: string;
    product_id: string;
    latest_transaction_id: string | null;
    owner: string | null;
    state_at: Date | null;
    revoked_at: Date | null;
    environment: StoreEnvironment;
    plan: string;
  }[]>`select id, product_id, latest_transaction_id, coalesce(bound_user, bound_household) as owner,
      state_at, revoked_at, environment, plan
    from public.purchases where store = ${p.store} and transaction_id = ${p.transactionId}`;
  return row;
}

/** A lifecycle event can arrive before the renewal for a changed product. Use the same
 * state_at check as purchase_state_apply, including for the store id used in v2 lookups. */
async function syncProduct(sql: Tx, p: StorePurchase | Lifecycle, sameSale = false) {
  const [changed] = await sql<{ id: string }[]>`
    update public.purchases set product_id = ${p.productId},
      latest_transaction_id = ${p.latestTransactionId},
      price = ${p.price ?? (sameSale ? sql`price` : null)},
      currency = ${p.currency ?? (sameSale ? sql`currency` : null)},
      country = ${p.country ?? (sameSale ? sql`country` : null)}
    where store = ${p.store} and transaction_id = ${p.transactionId} and plan = 'yearly'
      and state_at = ${p.eventAt.toISOString()}::timestamptz
    returning id`;
  if (changed) await sql`select public.purchase_entitlement_sync(${changed.id}::uuid)`;
}

/** [hmac] is the original transaction's tombstone key. */
export async function record(
  sql: Tx,
  p: StorePurchase,
  hmac: string,
  read: ReadAccess,
): Promise<Recorded> {
  const owner = await ownerOf(sql, p.appUserId);
  const plan = storedPlan(p.plan);
  const previous = p.subscription && await subscription(sql, p);
  // Both record functions replace latest_transaction_id even on a stale replay.
  const stale = previous?.state_at && p.eventAt < previous.state_at;
  const latest = stale ? previous.latest_transaction_id : p.latestTransactionId;
  if (
    previous?.revoked_at && read && previous.plan === 'yearly' &&
    (!previous.owner || previous.owner === p.appUserId)
  ) {
    // A refund can arrive before a paid renewal, or before the very renewal it refunded.
    // Ask RevenueCat which it is, independently of the refund's delivery or event time.
    if (
      previous.environment !== p.environment ||
      !await read(p.store, p.environment, latest ?? p.transactionId)
    ) {
      if (!stale && previous.owner) {
        await sql`select public.purchase_state_apply(${previous.id}::uuid,
          ${p.eventAt.toISOString()}::timestamptz, ${
          p.subscription?.expiresAt?.toISOString() ?? null
        }::timestamptz, true, false)`;
        await syncProduct(sql, p);
      }
      return {
        outcome: 'revoked',
        alreadyUnlocked: false,
        householdGone: false,
        internal: false,
        buyer: null,
        householdId: null,
        sendCompleted: false,
        secondYearly: false,
      };
    }
    await sql`update public.purchases set revoked_at = null where id = ${previous.id}::uuid`;
  }
  const fn = owner === 'user' ? sql`public.purchase_record_user` : sql`public.purchase_record`;
  const [row] = await sql<{ r: Record<string, unknown> }[]>`
    select ${fn}(
      ${p.store}, ${p.transactionId}, ${latest}, ${hmac}, ${p.productId}, ${p.kind},
      ${plan}, ${p.environment}, ${p.purchasedAt.toISOString()}::timestamptz, ${p.price}::numeric,
      ${p.currency}, ${p.country}, ${p.appUserId}::uuid, ${p.eventAt.toISOString()}::timestamptz,
      ${p.subscription?.expiresAt?.toISOString() ?? null}::timestamptz,
      ${p.subscription?.autoRenew ?? null}::boolean, ${
    p.subscription?.billingIssue ?? null
  }::boolean
    ) as r`;
  const r = row.r;
  if (previous && !stale && (r.outcome === 'restored' || r.outcome === 'used_elsewhere')) {
    await syncProduct(sql, p);
  }
  return {
    outcome: r.outcome as Outcome,
    alreadyUnlocked: r.already_unlocked === true,
    householdGone: r.household_gone === true,
    internal: r.internal === true,
    buyer: typeof r.buyer === 'string' ? r.buyer : null,
    sendCompleted: r.send_completed === true,
    secondYearly: r.second_yearly === true,
    householdId: owner === 'household' ? p.appUserId : null,
  };
}

/** purchase_lifecycle's outcome (see the migration). */
export type LifecycleOutcome = 'updated' | 'stale' | 'unknown' | 'lifetime' | 'revoked';

export async function lifecycle(sql: Tx, c: Lifecycle): Promise<LifecycleOutcome> {
  const previous = await subscription(sql, c);
  const [row] = await sql<{ r: { outcome: LifecycleOutcome } }[]>`
    select public.purchase_lifecycle(${c.store}, ${c.transactionId},
      ${c.eventAt.toISOString()}::timestamptz, ${
    c.state.expiresAt?.toISOString() ?? null
  }::timestamptz,
      ${c.state.autoRenew}::boolean, ${c.state.billingIssue}::boolean) as r`;
  if (row.r.outcome === 'updated') {
    // A cancellation can omit the sale details needed for a later refund.
    const sameSale = previous?.product_id === c.productId &&
      (previous.latest_transaction_id ?? c.transactionId) === c.latestTransactionId;
    await syncProduct(sql, c, sameSale);
  }
  return row.r.outcome;
}

/** A purchase the store just took back, as purchase_refunded needs it. */
export interface Revoked extends Sale {
  userId: string | null;
  /** In a household, or of a user, with a promotional grant (household_internal, user_internal). */
  internal: boolean;
}

const saleOf = (r: Record<string, unknown>, store: AppStore, transactionId: string): Sale => ({
  store,
  transactionId,
  productId: r.product_id as string,
  // Refunds and delayed household claims read back the database's compatibility value.
  plan: productOf(r.product_id as string)?.plan ?? r.plan as Plan,
  environment: r.environment as StoreEnvironment,
  price: r.price === null || r.price === undefined ? null : Number(r.price),
  currency: (r.currency as string | null) ?? null,
  country: (r.country as string | null) ?? null,
  householdId: (r.household_id as string | null) ?? null,
});

/** A refund or its reversal is a trigger to check the currently recorded subscription.
 * Looking up the charge in the event instead could target a superseded product. */
async function shouldChange(sql: Tx, f: Refund, read: ReadAccess, restore: boolean) {
  if (f.plan === 'lifetime') return true;
  const current = await subscription(sql, f);
  if (current && (current.plan !== 'yearly' || current.environment !== f.environment)) return false;
  if (!read) return true;
  const id = current?.latest_transaction_id ?? f.periodTransactionId ?? f.transactionId;
  return await read(f.store, f.environment, id) === restore;
}

/** Null when the subscription still grants access or we have already recorded this refund. */
export async function revoke(sql: Tx, f: Refund, read: ReadAccess): Promise<Revoked | null> {
  if (!await shouldChange(sql, f, read, false)) return null;
  const plan = storedPlan(f.plan);
  const [row] = await sql<{ revoked: Record<string, unknown> | null }[]>`
    select public.purchase_revoke(${f.store}, ${f.transactionId},
      ${f.eventAt.toISOString()}::timestamptz, ${f.productId}, ${plan}, ${f.environment},
      ${f.purchasedAt?.toISOString() ?? null}::timestamptz) as revoked`;
  const r = row.revoked;
  if (!r) return null;
  return {
    ...saleOf(r, f.store, f.transactionId),
    // A refund can precede the renewal that reports the new product's price.
    ...(r.product_id === f.productId ? {} : { productId: f.productId, plan: f.plan, price: null }),
    userId: (r.user_id as string | null) ?? null,
    internal: r.internal === true,
  };
}

export async function reinstate(sql: Tx, f: Refund, read: ReadAccess): Promise<boolean> {
  if (!await shouldChange(sql, f, read, true)) return false;
  const [row] = await sql<{ changed: boolean }[]>`
    select public.purchase_reinstate(${f.store}, ${f.transactionId}) as changed`;
  return row.changed;
}

/** purchase_claim's answer; [completed]: purchase_completed is due now, with these facts. */
export interface Claim {
  status: 'recorded' | 'taken' | 'elsewhere' | 'waiting';
  completed: (Sale & { internal: boolean }) | null;
}

/** Throws Postgres 42501 (not_a_member) when [userId] is not in [householdId]. */
export async function claim(
  sql: Sql,
  userId: string,
  householdId: string,
  store: AppStore,
  transactionId: string,
): Promise<Claim> {
  const [row] = await sql<{ c: Record<string, unknown> }[]>`
    select public.purchase_claim(${userId}::uuid, ${householdId}::uuid, ${store},
      ${transactionId}) as c`;
  const c = row.c;
  const p = c.send_completed === true ? c.purchase as Record<string, unknown> | undefined : null;
  return {
    status: c.status as Claim['status'],
    completed: p
      ? {
        ...saleOf(p, p.store as AppStore, p.transaction_id as string),
        internal: p.internal === true,
      }
      : null,
  };
}

/** Claims a minute, per user: generous for retries, tight for scripted abuse. */
export const callsPerMinute = 20;

export async function takeCall(sql: Sql, userId: string): Promise<boolean> {
  const [row] = await sql<{ ok: boolean }[]>`
    select public.purchase_take_call(${userId}::uuid, ${callsPerMinute}) as ok`;
  return row.ok;
}

/** The due RevenueCat customer deletions (revenuecat_deletions_take), marked tried. */
export async function takeDeletions(sql: Sql, limit: number): Promise<string[]> {
  const rows = await sql<{ id: string }[]>`
    select public.revenuecat_deletions_take(${limit}::integer)::text as id`;
  return rows.map((r) => r.id);
}

export async function deletionDone(sql: Sql, id: string): Promise<void> {
  await sql`select public.revenuecat_deletion_done(${id}::uuid)`;
}

/**
 * promotional_premium_sync's and promotional_premium_sync_user's outcome (migrations
 * 20261101143000_revenuecat_promotional.sql, 20261112232617_per_user_premium.sql,
 * 20261113155327_revenuecat_known_customers.sql). As for
 * [Outcome], an id that names nothing (a deleted user's too) answers no_household.
 */
export type PromotionalOutcome =
  | 'granted'
  | 'updated'
  | 'unchanged'
  | 'removed'
  | 'no_household'
  | 'no_user';

/**
 * Stores [appUserId]'s promotional premium (a user's or a household's) as [read] finds it at
 * RevenueCat. The owner is locked first, so two deliveries for it read and write one after the
 * other: the later read wins, and it is never older than the later event.
 */
export async function promotional(
  sql: Tx,
  appUserId: string,
  read: () => Promise<PromotionalPremium>,
): Promise<PromotionalOutcome> {
  const owner = await ownerOf(sql, appUserId);
  if (owner === 'user') {
    await sql`select public.purchase_user_lock(${appUserId}::uuid)`;
  } else {
    const held = await sql`
      select 1 from public.households where id = ${appUserId}::uuid for no key update`;
    if (held.length === 0) return 'no_household';
  }
  const fn = owner === 'user'
    ? sql`public.promotional_premium_sync_user`
    : sql`public.promotional_premium_sync`;
  const now = await read();
  const [row] = await sql<{ outcome: PromotionalOutcome }[]>`
    select ${fn}(${appUserId}::uuid, ${now.active}::boolean, ${
    now.active ? now.expiresAt?.toISOString() ?? null : null
  }::timestamptz) as outcome`;
  return row.outcome;
}
