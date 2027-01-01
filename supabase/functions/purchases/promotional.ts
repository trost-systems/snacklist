// RevenueCat API v2 subscription reads. Promotional grants belong to a customer.
// For a paid purchase we need the individual subscription, since a customer may
// have several purchases and a promotional grant at once (docs/PURCHASES.md).
import type { AppStore } from '../_shared/purchases.ts';
import type { StoreEnvironment } from './types.ts';
import { type Fetch, type RevenueCatKey, revenueCatTimeoutMs, within } from './deletions.ts';

/** The entitlement's identifier (lookup key) in RevenueCat; entl654efcfce4 in project proj9cb4a72e. */
export const premiumEntitlement = 'premium';

/** The customer's promotional premium: none, or active until [expiresAt] (null: no end). */
export type PromotionalPremium = { active: false } | { active: true; expiresAt: Date | null };

/** RevenueCat did not answer usably; the webhook fails so RevenueCat delivers again. */
export class RevenueCatUnavailable extends Error {
  constructor(readonly status: number | null) {
    super(`RevenueCat API: ${status ?? 'no response'}`);
  }
}

const base = 'https://api.revenuecat.com';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** More pages than any customer has; a guard against a next_page loop. */
const maxPages = 20;

interface Subscription {
  store?: unknown;
  environment?: unknown;
  ownership?: unknown;
  gives_access?: unknown;
  auto_renewal_status?: unknown;
  ends_at?: unknown;
  current_period_ends_at?: unknown;
  entitlements?: { items?: { lookup_key?: unknown }[] } | null;
}

const millis = (v: unknown) =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 ? new Date(v) : null;

/** The promotional premium [subscriptions] give, at [now]. */
export function promotionalOf(subscriptions: Subscription[], now: Date): PromotionalPremium {
  let active = false;
  let end: Date | null = null;
  let endless = false;
  for (const s of subscriptions) {
    if (s.store !== 'promotional' || s.gives_access !== true) continue;
    const items = s.entitlements?.items ?? [];
    if (!items.some((e) => e.lookup_key === premiumEntitlement)) continue;
    const ends = millis(s.ends_at) ?? millis(s.current_period_ends_at);
    if (ends && ends <= now) continue;
    active = true;
    if (!ends) endless = true;
    else if (!end || ends > end) end = ends;
  }
  return active ? { active: true, expiresAt: endless ? null : end } : { active: false };
}

/**
 * Reads [appUserId]'s promotional premium from RevenueCat. A customer RevenueCat doesn't know
 * (404, e.g. deleted) has none. Throws [RevenueCatUnavailable] for anything else that isn't 200,
 * and when RevenueCat takes longer than [timeoutMs].
 */
export async function fetchPromotional(
  key: RevenueCatKey,
  appUserId: string,
  untimed: Fetch,
  now: Date,
  timeoutMs = revenueCatTimeoutMs,
): Promise<PromotionalPremium> {
  if (!uuid.test(appUserId)) throw new Error('not an App User ID');
  const path = `customers/${appUserId}/subscriptions?limit=100`;
  const items = await subscriptions(key, path, untimed, timeoutMs);
  return promotionalOf(items ?? [], now);
}

/** No v2 credentials. Do not acknowledge an event we couldn't check. */
export class RevenueCatNotConfigured extends Error {}

/**
 * Search by a store transaction, including a past Apple transaction or Play order.
 * RevenueCat resolves it to the subscription, even after subsequent renewals.
 * A missing or ambiguous answer is not evidence that access ended.
 */
export async function fetchSubscription(
  key: RevenueCatKey,
  store: AppStore,
  environment: StoreEnvironment,
  transactionId: string,
  fetch: Fetch,
): Promise<{ access: boolean; renewalStatus: unknown }> {
  const path = `subscriptions?store_subscription_identifier=${encodeURIComponent(transactionId)}`;
  const items = await subscriptions(key, path, fetch, revenueCatTimeoutMs);
  const matches = items?.filter((s) =>
    s?.store === (store === 'apple' ? 'app_store' : 'play_store') &&
    s.environment === environment.toLowerCase() && s.ownership === 'purchased'
  );
  const sub = matches?.[0];
  if (matches?.length !== 1 || typeof sub?.gives_access !== 'boolean') {
    throw new RevenueCatUnavailable(items ? 200 : 404);
  }
  const result = { access: sub.gives_access, renewalStatus: sub.auto_renewal_status };
  if (!sub.gives_access) return result;
  const entitlements = sub.entitlements?.items;
  if (
    !Array.isArray(entitlements) || !entitlements.some((e) => e?.lookup_key === premiumEntitlement)
  ) {
    throw new RevenueCatUnavailable(200);
  }
  return result;
}

/** RevenueCat v2 reports renewal separately from access. A scheduled switch continues
 * the subscription, but the current product stays in place until the renewal. */
export function autoRenewOf(status: unknown): boolean | null {
  switch (status) {
    case 'will_renew':
    case 'has_already_renewed':
    case 'will_change_product':
      return true;
    case 'will_not_renew':
    case 'will_pause':
    case 'requires_price_increase_consent':
      return false;
    default:
      return null;
  }
}

/** Both v2 reads use customer_information:subscriptions:read. Null means 404. */
async function subscriptions(
  key: RevenueCatKey,
  path: string,
  untimed: Fetch,
  timeoutMs: number,
): Promise<Subscription[] | null> {
  const fetch = within(untimed, timeoutMs);
  const headers = { authorization: `Bearer ${key.secretKey}`, accept: 'application/json' };
  const items: Subscription[] = [];
  let url: string | null = `${base}/v2/projects/${encodeURIComponent(key.projectId)}/${path}`;
  for (let page = 0; url && page < maxPages; page++) {
    const res: Response | null = await fetch(url, { headers, redirect: 'error' }).catch(() => null);
    if (res?.status === 404) {
      await res.body?.cancel();
      return null;
    }
    if (!res || res.status !== 200) {
      await res?.body?.cancel();
      throw new RevenueCatUnavailable(res?.status ?? null);
    }
    const body = await res.json().catch(() => null) as
      | { items?: unknown; next_page?: unknown }
      | null;
    if (!body || !Array.isArray(body.items)) throw new RevenueCatUnavailable(200);
    items.push(...body.items as Subscription[]);
    // next_page: a path or URL on RevenueCat's API ("/v2/projects/…?starting_after=…"); nothing
    // else is ever fetched with the key.
    const next = typeof body.next_page === 'string' ? body.next_page : null;
    url = next?.startsWith('/v2/')
      ? `${base}${next}`
      : next?.startsWith(`${base}/v2/`)
      ? next
      : null;
    if (!url && body.next_page != null) throw new RevenueCatUnavailable(200);
  }
  if (url) throw new RevenueCatUnavailable(200);
  return items;
}
