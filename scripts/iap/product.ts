// Snacklist Premium as the stores sell it (docs/PURCHASES.md, "Store setup"): subscriptions and
// Lifetime, all granting the RevenueCat entitlement `premium`. One place for the products'
// ids, names and base prices; apple_product.ts and google_product.ts create Lifetime from here,
// app/ios/Snacklist.storekit mirrors them (product_test.ts keeps them in step) and price_drift.ts
// checks the stores against expectedPrices.

/** The App Store subscription group that holds both subscriptions at the same level. */
export const subscriptionGroup = { name: 'Snacklist Premium', appleId: '22562774' } as const;

export const lifetime = {
  id: 'com.snacklist.app.lifetime',
  appleId: '6832759640',
  /** App Store Connect's reference name (never shown to buyers). */
  referenceName: 'Snacklist Lifetime',
  /** Base price in the base territory; the stores equalize every other territory from it. */
  basePrice: { territory: 'DEU', region: 'DE', currency: 'EUR', amount: '149.99' },
  /** Apple Family Sharing stays off: Apple doesn't let it be turned off again (decision 3). */
  familySharable: false,
  listings: [
    {
      apple: 'de-DE',
      google: 'de-DE',
      name: 'Snacklist Lifetime',
      description: 'Ein Kauf für den ganzen Haushalt.',
    },
    {
      apple: 'en-US',
      google: 'en-US',
      name: 'Snacklist Lifetime',
      description: 'One purchase for the whole household.',
    },
  ],
} as const;

export const yearly = {
  id: 'com.snacklist.app.yearly',
  appleId: '6832759834',
  /** Play names it `<id>:<base plan id>` (supabase/functions/purchases/types.ts). */
  playBasePlanId: 'yearly',
  referenceName: 'Snacklist Premium Yearly',
  basePrice: { territory: 'DEU', region: 'DE', currency: 'EUR', amount: '24.99' },
  /** ISO 8601, as App Store Connect and StoreKit write it. No trial, no introductory offer. */
  period: 'P1Y',
  familySharable: false,
  // Placeholder copy: Snacklist PM writes the real store listing.
  listings: [
    {
      apple: 'de-DE',
      google: 'de-DE',
      name: 'Snacklist Premium',
      description: 'Snacklist Premium für den ganzen Haushalt, ein Jahr.',
    },
    {
      apple: 'en-US',
      google: 'en-US',
      name: 'Snacklist Premium',
      description: 'Snacklist Premium for the whole household, one year.',
    },
  ],
} as const;

export const monthly = {
  id: 'com.snacklist.app.monthly',
  appleId: '6854010581',
  playBasePlanId: 'monthly',
  // RevenueCat catalog identifiers. Webhooks carry the store product id instead.
  revenueCat: {
    projectId: 'proj9cb4a72e',
    iosProductId: 'proded68c04135',
    androidProductId: 'prod5a6b3e8d87',
    entitlement: 'premium',
    offering: 'default',
    packageId: '$rc_monthly',
  },
  // Clear each flag at launch so withdrawing that store's product also alerts.
  pending: { 'App Store': true, 'Google Play': true },
  referenceName: 'Snacklist Premium Monthly',
  basePrice: { territory: 'DEU', region: 'DE', currency: 'EUR', amount: '3.99' },
  period: 'P1M',
  familySharable: false,
  listings: [
    {
      apple: 'de-DE',
      google: 'de-DE',
      name: 'Snacklist Premium',
      description: 'Snacklist Premium für einen Monat.',
    },
    {
      apple: 'en-US',
      google: 'en-US',
      name: 'Snacklist Premium',
      description: 'Snacklist Premium for one month.',
    },
  ],
} as const;

/** Lifetime, the one product apple_product.ts and google_product.ts create. */
export const product = lifetime;

export type Plan = 'yearly' | 'monthly' | 'lifetime';

/** What a storefront should charge for a plan: a fixed amount, a store-managed price, or not sold. */
export type ExpectedPrice = string | null | 'not sold';

export interface Storefront {
  /** App Store Connect's territory id (ISO 3166-1 alpha-3). */
  apple: string;
  currency: string;
  /** Omitted plans have no availability or price target in this market. */
  yearly?: ExpectedPrice;
  monthly?: ExpectedPrice;
  lifetime?: ExpectedPrice;
}

/** One approved euro price for the selected storefronts (SP1). */
const euro = (apple: string): Storefront => ({
  apple,
  currency: 'EUR',
  yearly: yearly.basePrice.amount,
  monthly: monthly.basePrice.amount,
  lifetime: lifetime.basePrice.amount,
});
/** Only availability and currency are prescribed in these markets. */
const yearlyOnly = (apple: string, currency: string): Storefront => ({
  apple,
  currency,
  yearly: null,
  monthly: 'not sold',
  lifetime: 'not sold',
});

/**
 * Selected storefronts only. Numeric prices are commercial decisions. Null means the
 * store sets the local price. Never turn observed conversions into new price targets.
 * The app displays the store price independently of these checks.
 */
export const expectedPrices: Readonly<Record<string, Storefront>> = {
  AT: euro('AUT'),
  BE: euro('BEL'),
  CY: euro('CYP'),
  DE: euro('DEU'),
  EE: euro('EST'),
  ES: euro('ESP'),
  FI: euro('FIN'),
  FR: euro('FRA'),
  GR: euro('GRC'),
  HR: euro('HRV'),
  IE: euro('IRL'),
  IT: euro('ITA'),
  LT: euro('LTU'),
  LU: euro('LUX'),
  LV: euro('LVA'),
  MT: euro('MLT'),
  NL: euro('NLD'),
  PT: euro('PRT'),
  SI: euro('SVN'),
  SK: euro('SVK'),
  US: { apple: 'USA', currency: 'USD', yearly: '24.99', monthly: '3.99', lifetime: '149.99' },
  AU: { apple: 'AUS', currency: 'AUD', monthly: '6.99' },
  GB: { apple: 'GBR', currency: 'GBP', yearly: null, lifetime: null },
  CH: { apple: 'CHE', currency: 'CHF', yearly: null, lifetime: null },
  BR: yearlyOnly('BRA', 'BRL'),
  MX: yearlyOnly('MEX', 'MXN'),
  IN: yearlyOnly('IND', 'INR'),
};

/** "9.99" as Google's Money: units and nanos. */
export function money(amount: string, currencyCode: string) {
  const [units, fraction = ''] = amount.split('.');
  return { currencyCode, units, nanos: Number(fraction.padEnd(9, '0').slice(0, 9)) };
}
