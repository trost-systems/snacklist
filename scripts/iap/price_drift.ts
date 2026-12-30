// Read-only monitor of Premium subscriptions and Lifetime. Check fixed prices only where agreed.
// Other selected markets have availability and currency checks. Differences between stores
// there are informational. No target prices are inferred from newly discovered markets.
//
//   ASC_KEY_ID=<key id> ASC_ISSUER_ID=<issuer> ASC_KEY_PATH=<AuthKey .p8> \
//   GOOGLE_PLAY_SERVICE_ACCOUNT_JSON="$(cat <key file>)" \
//     deno run --allow-env --allow-read --allow-net scripts/iap/price_drift.ts [--require]
//
// A store whose secrets are missing is skipped (exit 0); --require makes that exit 2, so the
// scheduled run (.github/workflows/price-drift.yml) shows missing setup. Never prints a key or token.
import { ascTokens } from './apple_product.ts';
import { packageName, playAccessToken, type ServiceAccount } from './google_product.ts';
import {
  type ExpectedPrice,
  expectedPrices,
  lifetime,
  monthly,
  type Plan,
  type Storefront,
  yearly,
} from './product.ts';

export type Store = 'App Store' | 'Google Play';

/** A plan on sale in a storefront today: ISO alpha-2, or Apple's alpha-3 when not in expectedPrices. */
export interface Offer {
  plan: Plan;
  storefront: string;
  currency: string;
  amount: string;
}

interface StoreOffers {
  offers: Offer[];
  monthlyOnSale: boolean;
}

export interface Result {
  failures: string[];
  notes: string[];
}

const plans: readonly Plan[] = ['yearly', 'monthly', 'lifetime'];

const shown = (e: ExpectedPrice, currency: string) =>
  e === 'not sold' ? e : e === null ? `sold (${currency})` : `${e} ${currency}`;

// Apply the same sanity check to all paid base offers, including new markets.
// Never trust a currency, amount or country identifier as a log line.
const priced = (o: Offer) =>
  typeof o.amount === 'string' && /^\d+(?:\.\d{1,9})?$/.test(o.amount) &&
  Number.isFinite(Number(o.amount)) && Number(o.amount) > 0 &&
  typeof o.currency === 'string' && /^[A-Z]{3}$/.test(o.currency);

/** Compare explicit prices and availability. Store conversion differences are notes only. */
export function compare(
  expected: Readonly<Record<string, Storefront>>,
  found: Partial<Record<Store, Offer[]>>,
  monthlyPending: ReadonlySet<Store> = new Set(),
): Result {
  const failures: string[] = [];
  const notes: string[] = [];
  const local = new Map<string, { store: Store; amount: string }>();
  for (const [store, offers] of Object.entries(found) as [Store, Offer[]][]) {
    for (const plan of plans) {
      if (plan === 'monthly' && monthlyPending.has(store)) {
        notes.push(`monthly (${store}): pending sale, no offers checked`);
        continue;
      }
      const byStorefront = new Map<string, Offer | null>();
      for (const offer of offers) {
        if (offer.plan !== plan) continue;
        if (typeof offer.storefront !== 'string' || !/^[A-Z]{2,3}$/.test(offer.storefront)) {
          failures.push(`${plan} (${store}): invalid storefront`);
        } else if (byStorefront.has(offer.storefront)) {
          byStorefront.set(offer.storefront, null);
          failures.push(`${plan} ${offer.storefront} (${store}): ambiguous price`);
        } else if (!priced(offer)) {
          byStorefront.set(offer.storefront, null);
          failures.push(`${plan} ${offer.storefront} (${store}): invalid paid price or currency`);
        } else {
          byStorefront.set(offer.storefront, offer);
        }
      }
      for (const [storefront, want] of Object.entries(expected)) {
        const e = want[plan];
        if (e === undefined) continue;
        const offer = byStorefront.get(storefront);
        byStorefront.delete(storefront);
        if (offer === null) continue; // Already reported as invalid or ambiguous.
        const what = `${plan} ${storefront} (${store})`;
        const got = offer ? `${offer.amount} ${offer.currency}` : 'not sold';
        if (e === 'not sold') {
          if (offer) failures.push(`${what}: expected not sold, found ${got}`);
        } else if (!offer || offer.currency !== want.currency) {
          failures.push(`${what}: expected ${shown(e, want.currency)}, found ${got}`);
        } else if (e === null) {
          const key = `${plan} ${storefront}`;
          const other = local.get(key);
          if (other && Number(offer.amount) !== Number(other.amount)) {
            notes.push(
              `${key}: store-managed prices differ (${other.store} ${other.amount} ${want.currency}, ${store} ${got})`,
            );
          }
          local.set(key, { store, amount: offer.amount });
        } else if (Number(offer.amount) !== Number(e)) {
          failures.push(`${what}: expected ${e} ${want.currency}, found ${got}`);
        }
      }
      const rest = [...byStorefront.keys()].filter((code) => byStorefront.get(code)).sort();
      if (rest.length) {
        notes.push(
          `info: ${plan} (${store}) also sold in ${rest.length} storefronts not listed: ${
            rest.join(' ')
          }`,
        );
      }
    }
  }
  return { failures, notes };
}

type Json = Record<string, unknown>;
interface Resource {
  type: string;
  id: string;
  attributes?: Json;
  relationships?: Record<string, { data?: { id: string } | null }>;
}
interface Page {
  data: Resource | Resource[];
  included?: Resource[];
  links?: { next?: string };
}
/** GETs a path (or a full next-page URL); null when the resource doesn't exist (404). */
type Get = (path: string) => Promise<Page | null>;

async function* pages(get: Get, path: string): AsyncGenerator<Page> {
  let next: string | undefined = path;
  while (next) {
    const page: Page | null = await get(next);
    if (!page) return;
    yield page;
    next = page.links?.next;
  }
}

const day = (d: Date) => d.toISOString().slice(0, 10);

/**
 * Today's price per territory from App Store Connect price rows (subscriptionPrices or
 * inAppPurchasePrices with their included price points and territories): the latest row that
 * started and hasn't ended.
 */
async function applePrices(get: Get, path: string, pointType: string, today: string, plan: Plan) {
  const pointKey = pointType.slice(0, -1);
  const current = new Map<string, { start: string; currency: string; amount: string }>();
  for await (const page of pages(get, path)) {
    const included = new Map((page.included ?? []).map((r) => [`${r.type}/${r.id}`, r]));
    for (const row of [page.data].flat()) {
      const a = row.attributes ?? {};
      const start = (a.startDate as string | null) ?? '';
      const end = a.endDate as string | null | undefined;
      if (
        start > today || (end && end <= today) || (plan !== 'monthly' && a.planType === 'MONTHLY')
      ) continue;
      const territory = row.relationships?.territory?.data?.id;
      const pointId = row.relationships?.[pointKey]?.data?.id;
      if (!territory || !pointId) continue;
      const amount = included.get(`${pointType}/${pointId}`)?.attributes?.customerPrice as string;
      const currency = included.get(`territories/${territory}`)?.attributes?.currency as string;
      const prev = current.get(territory);
      if (!amount || (prev && prev.start > start)) continue;
      current.set(territory, { start, currency: currency ?? '', amount });
    }
  }
  return current;
}

async function appleTerritories(get: Get, path: string) {
  const ids = new Set<string>();
  for await (const page of pages(get, path)) for (const t of [page.data].flat()) ids.add(t.id);
  return ids;
}

/** Premium products available in App Store Connect today. */
export async function appleOffers(get: Get, now: Date): Promise<StoreOffers> {
  const today = day(now);
  let monthlyOnSale = false;
  const alpha2 = new Map(Object.entries(expectedPrices).map(([a2, s]) => [s.apple, a2]));
  const offers: Offer[] = [];
  const add = (
    plan: Plan,
    prices: Map<string, { currency: string; amount: string }>,
    sold: Set<string>,
  ) => {
    for (const [territory, p] of prices) {
      if (!sold.has(territory)) continue;
      offers.push({
        plan,
        storefront: alpha2.get(territory) ?? territory,
        currency: p.currency,
        amount: p.amount,
      });
    }
  };

  for (const product of [yearly, monthly]) {
    const subscription = `/v1/subscriptions/${product.appleId}`;
    const page = await get(subscription);
    const attributes = (page?.data as Resource | undefined)?.attributes;
    if (page && attributes?.productId !== product.id) {
      throw new Error(
        `App Store: subscription ${product.appleId} does not match ${product.id}`,
      );
    }
    // Apple can return prices and territories before the subscription is approved.
    if (product === monthly) {
      monthlyOnSale = attributes?.state === 'APPROVED';
      if (!monthlyOnSale) continue;
    }
    if (!page) throw new Error(`App Store: subscription ${product.appleId} is missing`);
    const availability = await get(`${subscription}/subscriptionAvailability`);
    if (!availability) continue;
    const sold = await appleTerritories(
      get,
      `/v1/subscriptionAvailabilities/${
        (availability.data as Resource).id
      }/availableTerritories?limit=200`,
    );
    const plan = product.playBasePlanId;
    add(
      plan,
      await applePrices(
        get,
        `${subscription}/prices?include=subscriptionPricePoint,territory&limit=200`,
        'subscriptionPricePoints',
        today,
        plan,
      ),
      sold,
    );
  }

  const iap = `/v2/inAppPurchases/${lifetime.appleId}`;
  const lifetimeId = ((await get(iap))?.data as Resource | undefined)?.attributes?.productId;
  if (lifetimeId !== lifetime.id) {
    throw new Error(
      `App Store: in-app purchase ${lifetime.appleId} is ${
        lifetimeId ?? 'missing'
      }, not ${lifetime.id}`,
    );
  }
  const iapAvailability = await get(`${iap}/inAppPurchaseAvailability`);
  const iapSold = iapAvailability
    ? await appleTerritories(
      get,
      `/v1/inAppPurchaseAvailabilities/${
        (iapAvailability.data as Resource).id
      }/availableTerritories?limit=200`,
    )
    : new Set<string>();
  const schedule = await get(`${iap}/iapPriceSchedule`);
  if (schedule) {
    const id = (schedule.data as Resource).id;
    const prices = new Map<string, { currency: string; amount: string }>();
    for (const kind of ['automaticPrices', 'manualPrices']) {
      const rows = await applePrices(
        get,
        `/v1/inAppPurchasePriceSchedules/${id}/${kind}?include=inAppPurchasePricePoint,territory&limit=200`,
        'inAppPurchasePricePoints',
        today,
        'lifetime',
      );
      for (const [t, p] of rows) prices.set(t, p);
    }
    add('lifetime', prices, iapSold);
  }
  return { offers, monthlyOnSale };
}

interface Money {
  currencyCode: string;
  units?: string;
  nanos?: number;
}
const amountOf = (m: Money) =>
  `${m.units ?? '0'}.${String(m.nanos ?? 0).padStart(9, '0')}`.replace(/\.?0+$/, '');

/** Google Play subscriptions by base plan and Lifetime's buy option. */
export async function googleOffers(
  get: (path: string) => Promise<Json | null>,
  diagnostic?: (line: string) => void,
): Promise<StoreOffers> {
  const offers: Offer[] = [];
  let monthlyOnSale = false;
  const app = `/applications/${packageName}`;
  for (const product of [yearly, monthly]) {
    const sub = await get(`${app}/subscriptions/${product.id}`) as {
      basePlans?: {
        basePlanId: string;
        state?: string;
        autoRenewingBasePlanType?: { billingPeriodDuration?: string };
        regionalConfigs?: {
          regionCode: string;
          newSubscriberAvailability?: boolean;
          price: Money;
        }[];
      }[];
    } | null;
    const plan = sub?.basePlans?.find((p) => p.basePlanId === product.playBasePlanId);
    if (plan?.state !== 'ACTIVE') continue;
    if (product === monthly) {
      monthlyOnSale = true;
      if (plan.autoRenewingBasePlanType?.billingPeriodDuration !== monthly.period) {
        throw new Error('Google Play: monthly must be an auto-renewing P1M base plan');
      }
    }
    for (const c of plan.regionalConfigs ?? []) {
      if (c.newSubscriberAvailability === false) continue;
      offers.push({
        plan: product.playBasePlanId,
        storefront: c.regionCode,
        currency: c.price.currencyCode,
        amount: amountOf(c.price),
      });
    }
  }
  const once = await get(`${app}/oneTimeProducts/${lifetime.id}`) as {
    packageName?: string;
    productId?: string;
    purchaseOptions?: {
      purchaseOptionId: string;
      buyOption?: { legacyCompatible?: boolean };
      state?: string;
      regionalPricingAndAvailabilityConfigs?: {
        regionCode: string;
        availability?: string;
        price?: Money;
      }[];
    }[];
  } | null;
  // MainActivity uses oneTimePurchaseOfferDetails, which returns the backwards-compatible
  // buy option. Only the creation script chooses the id "buy". A Console-created option
  // can have any valid id. Never pick an arbitrary price from multiple active options.
  const active = once?.purchaseOptions?.filter((o) => o.state === 'ACTIVE') ?? [];
  const [option] = active;
  if (!once) {
    diagnostic?.('Google Play Lifetime product was not found (404).');
  } else if (once.packageName !== packageName || once.productId !== lifetime.id) {
    diagnostic?.('Google Play Lifetime product identity is missing or incorrect.');
  } else if (!option) {
    diagnostic?.('Google Play Lifetime has no active purchase option.');
  } else if (active.length !== 1) {
    diagnostic?.('Google Play Lifetime has multiple active purchase options. Review the catalog.');
  } else if (
    typeof option.purchaseOptionId !== 'string' ||
    !/^[a-z0-9][a-z0-9-]{0,62}$/.test(option.purchaseOptionId)
  ) {
    diagnostic?.('Google Play Lifetime purchase option identity is missing or invalid.');
  } else if (option.buyOption?.legacyCompatible !== true) {
    diagnostic?.('Google Play Lifetime requires a backwards-compatible buy option.');
  } else {
    const before = offers.length;
    for (const c of option.regionalPricingAndAvailabilityConfigs ?? []) {
      if (c.availability !== 'AVAILABLE' || !c.price) continue;
      offers.push({
        plan: 'lifetime',
        storefront: c.regionCode,
        currency: c.price.currencyCode,
        amount: amountOf(c.price),
      });
    }
    if (offers.length === before) {
      diagnostic?.('Google Play Lifetime is active without any available, priced regions.');
    }
  }
  return { offers, monthlyOnSale };
}

export interface Io {
  args: string[];
  env: (name: string) => string | undefined;
  readTextFile: (path: string) => Promise<string>;
  fetch: typeof fetch;
  log: (line: string) => void;
  now: Date;
}

const appleEnv = ['ASC_KEY_ID', 'ASC_ISSUER_ID', 'ASC_KEY_PATH'] as const;
const googleEnv = 'GOOGLE_PLAY_SERVICE_ACCOUNT_JSON';

/** A GET through io.fetch that answers null on 404 and throws on other errors (status only). */
function getter(io: Io, base: string, token: () => Promise<string>) {
  return async (path: string) => {
    const url = path.startsWith('https://') ? path : `${base}${path}`;
    const target = new URL(url);
    if (target.origin !== new URL(base).origin || target.username || target.password) {
      throw new Error('Untrusted store pagination link');
    }
    const res = await io.fetch(url, {
      redirect: 'error',
      headers: { authorization: `Bearer ${await token()}` },
    });
    if (res.status === 404) {
      await res.body?.cancel();
      return null;
    }
    if (!res.ok) {
      await res.body?.cancel();
      throw new Error(`GET ${new URL(url).pathname}: ${res.status}`);
    }
    return await res.json();
  };
}

async function apple(io: Io): Promise<StoreOffers> {
  const [keyId, issuer, keyPath] = appleEnv.map((k) => io.env(k)!);
  let token: () => Promise<string>;
  try {
    token = await ascTokens(await io.readTextFile(keyPath), keyId, issuer);
  } catch {
    throw new Error('ASC_KEY_PATH is not a readable App Store Connect .p8 key');
  }
  return await appleOffers(getter(io, 'https://api.appstoreconnect.apple.com', token), io.now);
}

async function google(io: Io): Promise<StoreOffers> {
  let sa: ServiceAccount;
  try {
    sa = JSON.parse(io.env(googleEnv)!);
    if (!sa.client_email || !sa.private_key || !sa.token_uri) throw new Error();
  } catch {
    // JSON.parse quotes the input in its message: never pass it on.
    throw new Error(`${googleEnv} is not a service account key (JSON)`);
  }
  const accessToken = await playAccessToken(sa, io.fetch);
  return await googleOffers(
    getter(
      io,
      'https://androidpublisher.googleapis.com/androidpublisher/v3',
      () => Promise.resolve(accessToken),
    ),
    (line) => io.log(line),
  );
}

/** Runs the check; the exit code: 0 green, 1 drift or a store error, 2 a store skipped under --require. */
export async function run(
  io: Io,
  pending: Readonly<Record<Store, boolean>> = monthly.pending,
): Promise<number> {
  const stores: { store: Store; missing: string[]; offers: (io: Io) => Promise<StoreOffers> }[] = [
    { store: 'App Store', missing: appleEnv.filter((k) => !io.env(k)), offers: apple },
    { store: 'Google Play', missing: io.env(googleEnv) ? [] : [googleEnv], offers: google },
  ];
  const found: Partial<Record<Store, Offer[]>> = {};
  const monthlyPending = new Set<Store>();
  const errors: string[] = [];
  let skipped = false;
  for (const { store, missing, offers } of stores) {
    if (missing.length) {
      for (const k of missing) {
        io.log(`SKIPPED: ${k} missing (NEEDS_LEAD Job 49), ${store} not checked`);
      }
      skipped = true;
      continue;
    }
    try {
      const catalog = await offers(io);
      found[store] = catalog.offers;
      if (pending[store] && !catalog.monthlyOnSale) monthlyPending.add(store);
    } catch (e) {
      errors.push(`${store}: ${(e as Error).message}`);
    }
  }
  const { failures, notes } = compare(expectedPrices, found, monthlyPending);
  for (const n of notes) io.log(`note: ${n}`);
  for (const f of [...errors, ...failures]) io.log(`FAIL: ${f}`);
  for (const store of Object.keys(found)) io.log(`checked: ${store}`);
  if (errors.length || failures.length) return 1;
  if (skipped && io.args.includes('--require')) return 2;
  io.log(skipped ? 'no drift in the stores checked' : 'no drift');
  return 0;
}

if (import.meta.main) {
  Deno.exit(
    await run({
      args: Deno.args,
      env: (k) => Deno.env.get(k),
      readTextFile: Deno.readTextFile,
      fetch,
      log: console.log,
      now: new Date(),
    }),
  );
}
