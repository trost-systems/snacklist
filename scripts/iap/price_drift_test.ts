import { assert, assertEquals, assertStringIncludes } from 'jsr:@std/assert@^1';
import { encodeBase64 } from 'jsr:@std/encoding@^1/base64';
import { compare, googleOffers, type Io, run } from './price_drift.ts';
import { packageName } from './google_product.ts';
import { access, monitor } from './review_watch.ts';
import { expectedPrices, lifetime, monthly, type Plan, yearly } from './product.ts';

type Prices = Record<Plan, Map<string, [currency: string, amount: string]>>;
interface World {
  apple: Prices;
  google: Prices;
  appleMonthlyState: string;
  playMonthlyState: string;
}

/** Both stores selling exactly what expectedPrices says, plus Apple selling yearly in Japan. */
function matching(): World {
  const prices = (): Prices => {
    const p: Prices = { yearly: new Map(), monthly: new Map(), lifetime: new Map() };
    for (const [region, s] of Object.entries(expectedPrices)) {
      for (const plan of ['yearly', 'monthly', 'lifetime'] as const) {
        const e = s[plan];
        if (e === undefined || e === 'not sold') continue;
        p[plan].set(region, [s.currency, e ?? (plan === 'yearly' ? '25' : '149')]);
      }
    }
    return p;
  };
  const world = {
    apple: prices(),
    google: prices(),
    appleMonthlyState: 'APPROVED',
    playMonthlyState: 'ACTIVE',
  };
  world.apple.yearly.set('JPN', ['JPY', '1500']);
  return world;
}

const pem = (label: string, der: ArrayBuffer) =>
  `-----BEGIN ${label}-----\n${
    encodeBase64(der).match(/.{1,64}/g)!.join('\n')
  }\n-----END ${label}-----\n`;
const ecKey = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
  'sign',
]);
const rsaKey = await crypto.subtle.generateKey(
  {
    name: 'RSASSA-PKCS1-v1_5',
    modulusLength: 2048,
    publicExponent: new Uint8Array([1, 0, 1]),
    hash: 'SHA-256',
  },
  true,
  ['sign'],
);
const p8 = pem('PRIVATE KEY', await crypto.subtle.exportKey('pkcs8', ecKey.privateKey));
const rsaPem = pem('PRIVATE KEY', await crypto.subtle.exportKey('pkcs8', rsaKey.privateKey));
const accessToken = 'fake-play-access-token-for-tests';
const secrets: Record<string, string> = {
  ASC_KEY_ID: 'FAKEKEYID9',
  ASC_ISSUER_ID: 'fake-issuer-0000-1111-2222',
  ASC_KEY_PATH: '/fake/AuthKey_FAKEKEYID9.p8',
  GOOGLE_PLAY_SERVICE_ACCOUNT_JSON: JSON.stringify({
    client_email: 'drift@fake-project.iam.gserviceaccount.com',
    private_key: rsaPem,
    token_uri: 'https://oauth2.fake.test/token',
  }),
};

const alpha3 = new Map(Object.entries(expectedPrices).map(([a2, s]) => [a2, s.apple]));
const json = (body: unknown) => new Response(JSON.stringify(body));

Deno.test('the store monitor reuses the price readers and posts only to Google OAuth', async () => {
  const account = JSON.parse(secrets.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON ?? '{}');
  const config: Record<string, string> = {
    ...secrets,
    ASC_KEY_P8: p8,
    GOOGLE_PLAY_SERVICE_ACCOUNT_JSON: JSON.stringify({
      ...account,
      token_uri: 'https://oauth2.googleapis.com/token',
    }),
  };
  const calls: string[] = [];
  const target = { version: '1.0.6', build: 1717, notes: { en: 'Sync', de: 'Abgleich' } };
  const request: typeof fetch = (input, init) => {
    const url = new URL(String(input));
    calls.push(init?.method + ' ' + url.hostname + ' ' + init?.redirect);
    if (url.href === 'https://oauth2.googleapis.com/token') {
      return Promise.resolve(json({ access_token: accessToken }));
    }
    return Promise.resolve(new Response('private failure details', { status: 403 }));
  };
  const expected = [
    'GET androidpublisher.googleapis.com error',
    'GET api.appstoreconnect.apple.com error',
    'POST oauth2.googleapis.com error',
  ];
  assertEquals(await monitor(target, (name) => config[name], request), {
    unavailable: true,
    failure: 'access',
  });
  assertEquals(calls.sort(), expected);
  calls.length = 0;
  assertEquals(await access('1.0.6', '1717', (name) => config[name], request), {
    apple: false,
    play: false,
  });
  assertEquals(calls.sort(), expected);
  for (const status of [0, 400, 429, 503]) {
    const attempts: string[] = [];
    const exchange: typeof fetch = (input) => {
      attempts.push(String(input));
      if (status === 0) return Promise.reject(new Error('private network failure'));
      return Promise.resolve(new Response('private failure details', { status }));
    };
    assertEquals(await monitor(target, (name) => config[name], exchange), {
      unavailable: true,
      failure: status === 400 ? 'access' : 'temporary',
    });
    assertEquals(attempts, ['https://oauth2.googleapis.com/token']);
  }
});
const pricePage = (type: string, pointType: string, prices: Prices['yearly'], extra: unknown[]) => {
  const rows = [...prices].map(([region, [currency, amount]], i) => {
    const territory = alpha3.get(region) ?? region;
    return {
      row: {
        type,
        id: `${type}-${i}`,
        attributes: { startDate: null },
        relationships: {
          territory: { data: { type: 'territories', id: territory } },
          [pointType.slice(0, -1)]: { data: { type: pointType, id: `pp-${i}` } },
        },
      },
      included: [
        { type: pointType, id: `pp-${i}`, attributes: { customerPrice: amount } },
        { type: 'territories', id: territory, attributes: { currency } },
      ],
    };
  });
  return {
    data: [...rows.map((r) => r.row), ...extra],
    included: [...rows.flatMap((r) => r.included), {
      type: pointType,
      id: 'pp-later',
      attributes: { customerPrice: '99.99' },
    }],
  };
};
/** A price change scheduled for later: not today's price. */
const later = (type: string, pointType: string) => ({
  type,
  id: `${type}-later`,
  attributes: { startDate: '2099-01-01' },
  relationships: {
    territory: { data: { type: 'territories', id: 'DEU' } },
    [pointType.slice(0, -1)]: { data: { type: pointType, id: 'pp-later' } },
  },
});
const territories = (prices: Prices['yearly']) =>
  [...prices.keys()].map((r) => ({ type: 'territories', id: alpha3.get(r) ?? r }));
const money = ([currencyCode, amount]: [string, string]) => {
  const [units, fraction = ''] = amount.split('.');
  return { currencyCode, units, nanos: Number(fraction.padEnd(9, '0')) };
};

/** The App Store Connect and Play Developer API answers for the world, by method and URL. */
function fakeStores(world: World, seen: string[]) {
  const sub = `/v1/subscriptions/${yearly.appleId}`;
  const monthlySub = `/v1/subscriptions/${monthly.appleId}`;
  const iap = `/v2/inAppPurchases/${lifetime.appleId}`;
  const subTerritories = territories(world.apple.yearly);
  const routes: Record<string, () => Response> = {
    [sub]: () =>
      json({
        data: { type: 'subscriptions', id: yearly.appleId, attributes: { productId: yearly.id } },
      }),
    [`${sub}/subscriptionAvailability`]: () =>
      json({ data: { type: 'subscriptionAvailabilities', id: 'sa1' } }),
    '/v1/subscriptionAvailabilities/sa1/availableTerritories?limit=200': () =>
      json({
        data: subTerritories.slice(0, 10),
        links: {
          next:
            'https://api.appstoreconnect.apple.com/v1/subscriptionAvailabilities/sa1/availableTerritories?cursor=2',
        },
      }),
    '/v1/subscriptionAvailabilities/sa1/availableTerritories?cursor=2': () =>
      json({ data: subTerritories.slice(10) }),
    [`${sub}/prices?include=subscriptionPricePoint,territory&limit=200`]: () =>
      json(pricePage('subscriptionPrices', 'subscriptionPricePoints', world.apple.yearly, [
        later('subscriptionPrices', 'subscriptionPricePoints'),
      ])),
    [monthlySub]: () =>
      json({
        data: {
          type: 'subscriptions',
          id: monthly.appleId,
          attributes: { productId: monthly.id, state: world.appleMonthlyState },
        },
      }),
    [`${monthlySub}/subscriptionAvailability`]: () =>
      json({ data: { type: 'subscriptionAvailabilities', id: 'sa2' } }),
    '/v1/subscriptionAvailabilities/sa2/availableTerritories?limit=200': () =>
      json({ data: territories(world.apple.monthly) }),
    [`${monthlySub}/prices?include=subscriptionPricePoint,territory&limit=200`]: () =>
      json(pricePage('subscriptionPrices', 'subscriptionPricePoints', world.apple.monthly, [])),
    [iap]: () =>
      json({
        data: {
          type: 'inAppPurchases',
          id: lifetime.appleId,
          attributes: { productId: lifetime.id },
        },
      }),
    [`${iap}/inAppPurchaseAvailability`]: () =>
      json({ data: { type: 'inAppPurchaseAvailabilities', id: 'ia1' } }),
    '/v1/inAppPurchaseAvailabilities/ia1/availableTerritories?limit=200': () =>
      json({ data: territories(world.apple.lifetime) }),
    [`${iap}/iapPriceSchedule`]: () =>
      json({ data: { type: 'inAppPurchasePriceSchedules', id: 'ps1' } }),
    '/v1/inAppPurchasePriceSchedules/ps1/manualPrices?include=inAppPurchasePricePoint,territory&limit=200':
      () =>
        json(pricePage(
          'inAppPurchasePrices',
          'inAppPurchasePricePoints',
          new Map([...world.apple.lifetime].filter(([r]) => r === 'DE')),
          [later('inAppPurchasePrices', 'inAppPurchasePricePoints')],
        )),
    '/v1/inAppPurchasePriceSchedules/ps1/automaticPrices?include=inAppPurchasePricePoint,territory&limit=200':
      () =>
        json(pricePage(
          'inAppPurchasePrices',
          'inAppPurchasePricePoints',
          new Map([...world.apple.lifetime].filter(([r]) => r !== 'DE')),
          [],
        )),
    'POST https://oauth2.fake.test/token': () => json({ access_token: accessToken }),
    '/androidpublisher/v3/applications/com.snacklist.app/subscriptions/com.snacklist.app.yearly':
      () =>
        json({
          basePlans: [{
            basePlanId: 'yearly',
            state: 'ACTIVE',
            regionalConfigs: [...world.google.yearly].map(([regionCode, price]) => ({
              regionCode,
              newSubscriberAvailability: true,
              price: money(price),
            })),
          }],
        }),
    '/androidpublisher/v3/applications/com.snacklist.app/subscriptions/com.snacklist.app.monthly':
      () =>
        json({
          basePlans: [{
            basePlanId: 'monthly',
            state: world.playMonthlyState,
            autoRenewingBasePlanType: { billingPeriodDuration: 'P1M' },
            regionalConfigs: [...world.google.monthly].map(([regionCode, price]) => ({
              regionCode,
              newSubscriberAvailability: true,
              price: money(price),
            })),
          }],
        }),
    '/androidpublisher/v3/applications/com.snacklist.app/oneTimeProducts/com.snacklist.app.lifetime':
      () =>
        json({
          packageName,
          productId: lifetime.id,
          purchaseOptions: [{
            // Play Console need not use the setup script's option id.
            purchaseOptionId: 'existing-option',
            state: 'ACTIVE',
            buyOption: { legacyCompatible: true },
            regionalPricingAndAvailabilityConfigs: [
              ...[...world.google.lifetime].map(([regionCode, price]) => ({
                regionCode,
                availability: 'AVAILABLE',
                price: money(price),
              })),
              {
                regionCode: 'JP',
                availability: 'NO_LONGER_AVAILABLE',
                price: money(['JPY', '4500']),
              },
            ],
          }],
        }),
  };
  return (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input));
    const method = init?.method ?? 'GET';
    const key = method === 'GET' ? url.pathname + url.search : `${method} ${url}`;
    if (method === 'GET') {
      assertEquals(init?.redirect, 'error');
      const auth = new Headers(init?.headers).get('authorization') ?? '';
      seen.push(auth);
      assert(auth.startsWith('Bearer '), `${key} sent no bearer token`);
    }
    const route = routes[key];
    return Promise.resolve(route ? route() : new Response('not found', { status: 404 }));
  };
}

async function check(
  world: World,
  env: Record<string, string> = secrets,
  args: string[] = [],
  pending?: Parameters<typeof run>[1],
) {
  const lines: string[] = [];
  const seen: string[] = [];
  const io: Io = {
    args,
    env: (k) => env[k],
    readTextFile: (path) =>
      path === secrets.ASC_KEY_PATH ? Promise.resolve(p8) : Promise.reject(new Error(path)),
    fetch: fakeStores(world, seen) as typeof fetch,
    log: (l) => lines.push(l),
    now: new Date('2026-11-01T05:17:00Z'),
  };
  const code = await run(io, pending);
  return { code, out: lines.join('\n'), lines, seen };
}

const fails = (out: string) => out.split('\n').filter((l) => l.startsWith('FAIL: '));

Deno.test('selected storefronts pass without asking for more local price constants', async () => {
  const { code, out, lines } = await check(matching(), secrets, ['--require']);
  assertEquals(fails(out), []);
  assertEquals(code, 0);
  assert(!out.includes('record what the store reports'));
  assert(!out.includes('store-managed prices differ'));
  assertStringIncludes(
    out,
    'note: info: yearly (App Store) also sold in 1 storefronts not listed: JPN',
  );
  assert(
    !out.includes('lifetime (Google Play) also sold'),
    'a no-longer-available region is not sold',
  );
  assertEquals(lines.at(-1), 'no drift');
});

Deno.test('local conversions in GB and CH can move and differ without creating a pricing incident', async () => {
  const world = matching();
  world.google.yearly.set('GB', ['GBP', '21.99']);
  world.apple.yearly.set('GB', ['GBP', '22.99']);
  world.apple.lifetime.set('CH', ['CHF', '158.00']);
  world.google.lifetime.set('CH', ['CHF', '158']);
  world.apple.yearly.set('POL', ['PLN', '119.99']);
  world.google.yearly.set('PK', ['PKR', '3700']);
  const { code, out } = await check(world, secrets, ['--require']);
  assertEquals(code, 0);
  assertStringIncludes(
    out,
    'note: yearly GB: store-managed prices differ (App Store 22.99 GBP, Google Play 21.99 GBP)',
  );
  assert(!out.includes('lifetime CH: store-managed prices differ'));
  assertStringIncludes(out, 'POL');
  assertStringIncludes(out, 'PK');
});

Deno.test('a missing plan, a wrong local currency and fixed amount drift remain separate failures', async () => {
  const world = matching();
  world.apple.yearly.set('DE', ['EUR', '10.99']);
  world.google.lifetime.set('GB', ['USD', '129.99']);
  world.google.lifetime.delete('CH');
  const { code, out } = await check(world);
  assertEquals(code, 1);
  assertEquals(fails(out), [
    'FAIL: yearly DE (App Store): expected 24.99 EUR, found 10.99 EUR',
    'FAIL: lifetime GB (Google Play): expected sold (GBP), found 129.99 USD',
    'FAIL: lifetime CH (Google Play): expected sold (CHF), found not sold',
  ]);
});

Deno.test('paid plans need a valid positive price in any market, even with no target', () => {
  const price = { plan: 'yearly' as const, storefront: 'PL', currency: 'PLN', amount: '29.99' };
  const offers = { 'Google Play': [price] };
  assertEquals(compare({}, offers).failures, []);
  for (
    const bad of [{ amount: '0' }, { amount: '-1' }, { amount: 'none' }, { amount: '1e8' }, {
      currency: '',
    }, { storefront: 'PL\n::warning::' }]
  ) {
    const { failures } = compare({}, { 'Google Play': [{ ...price, ...bad }] });
    assertEquals(failures.length, 1);
    assert(!failures.join('').includes('::warning::'));
  }
  assertStringIncludes(
    compare({}, { 'Google Play': [price, price] }).failures.join(''),
    'ambiguous',
  );
});

Deno.test('the previous launch prices no longer qualify as approved euro amounts', async () => {
  const world = matching();
  world.apple.yearly.set('DE', ['EUR', '9.99']);
  world.google.lifetime.set('AT', ['EUR', '29.99']);
  const { code, out } = await check(world, secrets, ['--require']);
  assertEquals(code, 1);
  assertEquals(fails(out), [
    'FAIL: yearly DE (App Store): expected 24.99 EUR, found 9.99 EUR',
    'FAIL: lifetime AT (Google Play): expected 149.99 EUR, found 29.99 EUR',
  ]);
});

Deno.test('the shared euro amount is enforced in a selected euro storefront', () => {
  const offer = (amount: string) => ({
    'App Store': [
      { plan: 'yearly' as const, storefront: 'FR', currency: 'EUR', amount },
      { plan: 'monthly' as const, storefront: 'FR', currency: 'EUR', amount: '3.99' },
      { plan: 'lifetime' as const, storefront: 'FR', currency: 'EUR', amount: '149.99' },
    ],
  });
  const storefront = expectedPrices.FR;
  assert(storefront, 'FR is a euro storefront');
  const fr = { FR: storefront };
  assertEquals(compare(fr, offer('24.99')), { failures: [], notes: [] });
  assertEquals(compare(fr, offer('19.99')).failures, [
    'yearly FR (App Store): expected 24.99 EUR, found 19.99 EUR',
  ]);
  assertEquals(compare(fr, offer('19.99')).notes, []);
});

Deno.test('the US has the owner-approved fixed dollar amounts on both platforms', async () => {
  const market = expectedPrices.US;
  assert(market);
  assertEquals([market.yearly, market.monthly, market.lifetime], ['24.99', '3.99', '149.99']);
  const world = matching();
  world.google.yearly.set('US', ['USD', '29.99']);
  world.apple.lifetime.set('US', ['USD', '29.99']);
  const { code, out } = await check(world);
  assertEquals(code, 1);
  assertEquals(fails(out), [
    'FAIL: lifetime US (App Store): expected 149.99 USD, found 29.99 USD',
    'FAIL: yearly US (Google Play): expected 24.99 USD, found 29.99 USD',
  ]);
});

Deno.test('monthly checks the approved euro, US and Australian prices on both stores', async () => {
  assertEquals(expectedPrices.AU, { apple: 'AUS', currency: 'AUD', monthly: '6.99' });
  const world = matching();
  world.apple.monthly.set('FR', ['EUR', '4.99']);
  world.apple.monthly.delete('AU');
  world.google.monthly.set('US', ['EUR', '3.99']);
  world.google.monthly.set('AU', ['AUD', '5.99']);
  // No new price targets for existing Australian products.
  world.google.lifetime.set('AU', ['AUD', '219.99']);
  const { code, out } = await check(world, secrets, ['--require']);
  assertEquals(code, 1);
  assertEquals(fails(out), [
    'FAIL: monthly FR (App Store): expected 3.99 EUR, found 4.99 EUR',
    'FAIL: monthly AU (App Store): expected 6.99 AUD, found not sold',
    'FAIL: monthly US (Google Play): expected 3.99 USD, found 3.99 EUR',
    'FAIL: monthly AU (Google Play): expected 6.99 AUD, found 5.99 AUD',
  ]);
});

const prelaunch = { 'App Store': true, 'Google Play': true };

Deno.test('pending Monthly ignores configured prices while Yearly and Lifetime stay checked', async () => {
  const world = matching();
  world.appleMonthlyState = 'READY_TO_SUBMIT';
  world.playMonthlyState = 'DRAFT';
  world.apple.monthly.set('US', ['USD', '1.99']);
  world.google.monthly.delete('AU');
  const { code, out } = await check(world, secrets, ['--require'], prelaunch);
  assertEquals(code, 0);
  assertStringIncludes(out, 'monthly (App Store): pending sale, no offers checked');
  assertStringIncludes(out, 'monthly (Google Play): pending sale, no offers checked');
  world.apple.lifetime.delete('DE');
  world.google.yearly.delete('DE');
  const drift = await check(world, secrets, ['--require'], prelaunch);
  assertEquals(drift.code, 1);
  assertEquals(fails(drift.out), [
    'FAIL: lifetime DE (App Store): expected 149.99 EUR, found not sold',
    'FAIL: yearly DE (Google Play): expected 24.99 EUR, found not sold',
  ]);
});

Deno.test('Monthly is checked independently as each store goes live', async () => {
  const world = matching();
  world.apple.monthly.delete('DE');
  world.google.monthly.delete('DE');
  world.playMonthlyState = 'DRAFT';
  const apple = await check(world, secrets, ['--require'], prelaunch);
  assertEquals(apple.code, 1);
  assertEquals(fails(apple.out), [
    'FAIL: monthly DE (App Store): expected 3.99 EUR, found not sold',
  ]);
  world.playMonthlyState = 'ACTIVE';
  world.appleMonthlyState = 'IN_REVIEW';
  const play = await check(world, secrets, ['--require'], prelaunch);
  assertEquals(play.code, 1);
  assertEquals(fails(play.out), [
    'FAIL: monthly DE (Google Play): expected 3.99 EUR, found not sold',
  ]);
});

Deno.test('after launch a withdrawn Monthly plan fails even while the other store is pending', async () => {
  const world = matching();
  world.appleMonthlyState = 'DEVELOPER_REMOVED_FROM_SALE';
  world.playMonthlyState = 'DRAFT';
  const { code, out } = await check(world, secrets, ['--require'], {
    'App Store': false,
    'Google Play': true,
  });
  assertEquals(code, 1);
  assertStringIncludes(out, 'monthly DE (App Store): expected 3.99 EUR, found not sold');
  assertStringIncludes(out, 'monthly (Google Play): pending sale, no offers checked');
});

Deno.test('live Monthly fails when no storefront has a current price', async () => {
  const world = matching();
  world.apple.monthly.clear();
  world.google.monthly.clear();
  const { code, out } = await check(world, secrets, ['--require']);
  assertEquals(code, 1);
  assertStringIncludes(out, 'monthly AU (App Store): expected 6.99 AUD, found not sold');
  assertStringIncludes(out, 'monthly AU (Google Play): expected 6.99 AUD, found not sold');
  assert(!out.includes('pending sale'));
});

Deno.test('a price in the wrong currency is drift', () => {
  const { failures } = compare(expectedPrices, {
    'Google Play': [{ plan: 'yearly', storefront: 'US', currency: 'EUR', amount: '24.99' }],
  });
  assertStringIncludes(
    failures.join('\n'),
    'yearly US (Google Play): expected 24.99 USD, found 24.99 EUR',
  );
});

Deno.test('Lifetime on sale in BR, MX or IN fails', async () => {
  const world = matching();
  world.apple.lifetime.set('BR', ['BRL', '149.9']);
  world.google.lifetime.set('MX', ['MXN', '549']);
  world.google.lifetime.set('IN', ['INR', '2499']);
  const { code, out } = await check(world);
  assertEquals(code, 1);
  assertEquals(fails(out), [
    'FAIL: lifetime BR (App Store): expected not sold, found 149.9 BRL',
    'FAIL: lifetime MX (Google Play): expected not sold, found 549 MXN',
    'FAIL: lifetime IN (Google Play): expected not sold, found 2499 INR',
  ]);
});

Deno.test('yearly no longer sold where it should be fails, also in BR', async () => {
  const world = matching();
  world.google.yearly.delete('BR');
  const { code, out } = await check(world);
  assertEquals(code, 1);
  assertEquals(fails(out), ['FAIL: yearly BR (Google Play): expected sold (BRL), found not sold']);
});

Deno.test('missing secrets skip the store: exit 0, or 2 with --require', async () => {
  const none = await check(matching(), {});
  assertEquals(none.code, 0);
  for (
    const k of ['ASC_KEY_ID', 'ASC_ISSUER_ID', 'ASC_KEY_PATH', 'GOOGLE_PLAY_SERVICE_ACCOUNT_JSON']
  ) {
    assertStringIncludes(none.out, `SKIPPED: ${k} missing (NEEDS_LEAD Job 49)`);
  }
  assertEquals(none.seen, []);
  assertEquals((await check(matching(), {}, ['--require'])).code, 2);

  const { ASC_KEY_ID: _, ...noKeyId } = secrets;
  const apple = await check(matching(), noKeyId, ['--require']);
  assertEquals(apple.code, 2);
  assertStringIncludes(
    apple.out,
    'SKIPPED: ASC_KEY_ID missing (NEEDS_LEAD Job 49), App Store not checked',
  );
  assertStringIncludes(apple.out, 'checked: Google Play');
});

Deno.test('drift beats a skipped store: exit 1', async () => {
  const world = matching();
  world.google.yearly.set('DE', ['EUR', '8.99']);
  const { ASC_KEY_ID: _, ...googleOnly } = secrets;
  assertEquals((await check(world, googleOnly, ['--require'])).code, 1);
});

Deno.test('no key, token or Authorization header in the output', async () => {
  const world = matching();
  world.apple.yearly.set('DE', ['EUR', '10.99']);
  const runs = [
    await check(world),
    await check(world, {
      ...secrets,
      GOOGLE_PLAY_SERVICE_ACCOUNT_JSON: `{"private_key":"${rsaPem}`,
    }),
  ];
  const tokens = runs.flatMap((r) => r.seen).map((h) => h.slice('Bearer '.length));
  assert(tokens.includes(accessToken), 'the Play calls used the access token');
  assert(tokens.some((t) => t.startsWith('eyJ')), 'the App Store calls used a signed JWT');
  assertStringIncludes(
    runs[1].out,
    'FAIL: Google Play: GOOGLE_PLAY_SERVICE_ACCOUNT_JSON is not a service account key',
  );
  const keyBody = (k: string) => k.split('\n')[1];
  for (const { out } of runs) {
    for (
      const secret of [
        secrets.ASC_KEY_ID,
        secrets.ASC_ISSUER_ID,
        keyBody(p8),
        keyBody(rsaPem),
        'PRIVATE KEY',
        ...tokens,
      ]
    ) {
      assert(!out.includes(secret), `output contains a secret: ${secret.slice(0, 6)}...`);
    }
    assert(!/authorization|bearer/i.test(out), 'output names an Authorization header');
  }
});

const playBuy = {
  purchaseOptionId: 'existing-option',
  state: 'ACTIVE',
  buyOption: { legacyCompatible: true },
  regionalPricingAndAvailabilityConfigs: [{
    regionCode: 'US',
    availability: 'AVAILABLE',
    price: { currencyCode: 'USD', units: '149', nanos: 990000000 },
  }],
};
const playLifetime = { packageName, productId: lifetime.id, purchaseOptions: [playBuy] };

Deno.test('Play Lifetime follows the single active compatible buy option seen by Android', async () => {
  for (const purchaseOptionId of ['buy', 'existing-option']) {
    const product = {
      ...playLifetime,
      purchaseOptions: [
        { ...playBuy, purchaseOptionId: 'old', state: 'INACTIVE' },
        { ...playBuy, purchaseOptionId },
      ],
    };
    const { offers } = await googleOffers(() => Promise.resolve(product));
    assertEquals(offers, [{
      plan: 'lifetime',
      storefront: 'US',
      currency: 'USD',
      amount: '149.99',
    }]);
  }
});

Deno.test('Google lifetime rejects a wrong SKU, ambiguous, incompatible or unavailable options without logging provider text', async () => {
  const named = { ...playBuy, purchaseOptionId: 'buy' };
  for (
    const [once, reason] of [
      [null, 'not found'],
      [{ ...playLifetime, packageName: 'private-test' }, 'identity'],
      [{ ...playLifetime, productId: 'private-test' }, 'identity'],
      [{ purchaseOptions: [playBuy] }, 'identity'],
      [{ ...playLifetime, purchaseOptions: [] }, 'no active'],
      [{ ...playLifetime, purchaseOptions: [{ ...named, state: 'INACTIVE' }] }, 'no active'],
      [{ ...playLifetime, purchaseOptions: [named, playBuy] }, 'multiple active'],
      [{ ...playLifetime, purchaseOptions: [playBuy, named] }, 'multiple active'],
      [{ ...playLifetime, purchaseOptions: [{ ...named, buyOption: {} }] }, 'compatible'],
      [
        {
          ...playLifetime,
          purchaseOptions: [{ ...named, buyOption: { legacyCompatible: false } }],
        },
        'compatible',
      ],
      [
        { ...playLifetime, purchaseOptions: [{ ...named, buyOption: undefined, rentOption: {} }] },
        'compatible',
      ],
      [{ ...playLifetime, purchaseOptions: [{ ...named, purchaseOptionId: '' }] }, 'identity'],
      [{
        ...playLifetime,
        purchaseOptions: [{ ...named, regionalPricingAndAvailabilityConfigs: [] }],
      }, 'without any available'],
    ] as const
  ) {
    const lines: string[] = [];
    const { offers } = await googleOffers(() => Promise.resolve(once), (line) => lines.push(line));
    assertEquals(offers, []);
    assertStringIncludes(lines.join(' '), reason);
    assert(!lines.join(' ').includes('private-test'));
  }
});
