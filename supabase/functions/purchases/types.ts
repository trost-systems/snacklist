// What the purchases function knows about a purchase (docs/PURCHASES.md). RevenueCat checks it with
// the store; its webhook (revenuecat.ts) turns each event into one of these.
import type { AppStore, PremiumPlan } from '../_shared/purchases.ts';

/**
 * RevenueCat's webhook, below /functions/v1 (ADDENDUM 6). Registered with
 * `?forceFunctionRegion=eu-central-1`; scripts/iap/webhook_url_test.ts checks every place that
 * documents the URL.
 */
export const webhookPath = '/purchases/revenuecat/webhook';

/** Auto-renewing subscriptions (scripts/iap/product.ts). */
export const yearlyProductId = 'com.snacklist.app.yearly';
export const monthlyProductId = 'com.snacklist.app.monthly';

/** Snacklist Premium Lifetime: a non-consumable, same id on both stores (scripts/iap/product.ts). */
export const lifetimeProductId = 'com.snacklist.app.lifetime';

/**
 * The retired Hummlist app (com.hummlist.app) only had yearly and Lifetime.
 * Keep recognizing renewals, restores and refunds under their original ids.
 */
export const hummlistProductIds = {
  yearly: 'com.hummlist.app.yearly',
  lifetime: 'com.hummlist.app.lifetime',
} as const;

/**
 * The yearly Play subscription's base plan. RevenueCat names a Play
 * subscription `<subscription id>:<base plan id>` in webhooks and the SDK.
 */
export const playBasePlanId = 'yearly';

/**
 * What an unlock grants (`entitlements.kind`). All products grant premium; a later running-cost
 * entitlement adds its own kind next to it (docs/PURCHASES.md, "A second entitlement").
 */
export type EntitlementKind = 'premium';

/** The actual store plan. Only the database folds both subscriptions into 'yearly'. */
export type Plan = PremiumPlan;

export interface Product {
  /** The id as stored and reported: the bare subscription id, also for Play. */
  id: string;
  kind: EntitlementKind;
  plan: Plan;
}

// Each Play base plan has the same name as its subscription period.
const subscription = (id: string, plan: 'yearly' | 'monthly'): Record<string, Product> => ({
  [id]: { id, kind: 'premium', plan },
  [`${id}:${plan}`]: { id, kind: 'premium', plan },
});

/** Every product this function records, by every id RevenueCat may send. Others are ignored. */
const products: Readonly<Record<string, Product>> = {
  ...subscription(yearlyProductId, playBasePlanId),
  ...subscription(monthlyProductId, 'monthly'),
  [lifetimeProductId]: { id: lifetimeProductId, kind: 'premium', plan: 'lifetime' },
  ...subscription(hummlistProductIds.yearly, playBasePlanId),
  [hummlistProductIds.lifetime]: {
    id: hummlistProductIds.lifetime,
    kind: 'premium',
    plan: 'lifetime',
  },
};

export const productOf = (productId: string): Product | null =>
  Object.hasOwn(products, productId) ? products[productId] : null;

/**
 * Where a transaction happened. Sandbox is Apple's sandbox and TestFlight, and Google Play's
 * license-test purchases; Production is a real sale.
 */
export type StoreEnvironment = 'Production' | 'Sandbox';

/** What analytics says about a purchase (purchase_completed, purchase_refunded). */
export interface Sale {
  store: AppStore;
  /** The original transaction: Apple's originalTransactionId, Google's order id (GPA.…). */
  transactionId: string;
  productId: string;
  plan: Plan;
  environment: StoreEnvironment;
  /** What the customer paid in major units, VAT included; null when unknown. */
  price: number | null;
  /** ISO 4217, e.g. EUR. */
  currency: string | null;
  /** ISO 3166-1 alpha-2, e.g. DE. */
  country: string | null;
  householdId: string | null;
}

/**
 * A purchase RevenueCat reports for its App User ID: the buyer's user id (job 185), or a household
 * id from builds before it. The household analytics names comes from the record (Recorded).
 */
export interface StorePurchase extends Omit<Sale, 'householdId'> {
  appUserId: string;
  /** The event's own transaction; the app's claim may name it instead of the original. */
  latestTransactionId: string;
  kind: EntitlementKind;
  purchasedAt: Date;
  /** When RevenueCat produced the event: an older event never overwrites newer state. */
  eventAt: Date;
  /** Null for Lifetime. */
  subscription: SubscriptionState | null;
}

/**
 * A subscription's state as one event reports it. Null fields: the event says nothing
 * about them, the stored value stays.
 */
export interface SubscriptionState {
  /** Premium from it ends here: the paid period's end, or the grace period's during a billing issue. */
  expiresAt: Date | null;
  autoRenew: boolean | null;
  billingIssue: boolean | null;
}

/** A refund or reversal names both the store charge and the original transaction. */
export interface Refund {
  store: AppStore;
  transactionId: string;
  /** The charge being refunded, when supplied separately from the original transaction. */
  periodTransactionId: string | null;
  productId: string;
  plan: Plan;
  environment: StoreEnvironment;
  purchasedAt: Date | null;
  eventAt: Date;
}
