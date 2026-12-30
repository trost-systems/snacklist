import { assertEquals } from 'jsr:@std/assert@^1';
import {
  lifetimeProductId,
  monthlyProductId,
  playBasePlanId,
  productOf,
  yearlyProductId,
} from '../../supabase/functions/purchases/types.ts';
import {
  availabilityBody,
  basePricePoint,
  createProductBody,
  priceScheduleBody,
} from './apple_product.ts';
import { oneTimeProductBody } from './google_product.ts';
import { lifetime, money, monthly, product, subscriptionGroup, yearly } from './product.ts';

Deno.test('the products are the ones the purchases function sells as premium', () => {
  assertEquals([yearly.id, lifetime.id, yearly.playBasePlanId], [
    yearlyProductId,
    lifetimeProductId,
    playBasePlanId,
  ]);
  assertEquals(product, lifetime);
  const premium = (id: string, plan: string) => ({ id, kind: 'premium', plan });
  assertEquals(productOf(yearly.id), premium(yearly.id, 'yearly'));
  assertEquals(productOf(`${yearly.id}:${yearly.playBasePlanId}`), premium(yearly.id, 'yearly'));
  assertEquals([monthly.id, monthly.playBasePlanId, monthly.period, monthly.familySharable], [
    monthlyProductId,
    'monthly',
    'P1M',
    false,
  ]);
  assertEquals(monthly.basePrice, {
    territory: 'DEU',
    region: 'DE',
    currency: 'EUR',
    amount: '3.99',
  });
  assertEquals(productOf(monthly.id), premium('com.snacklist.app.monthly', 'monthly'));
  assertEquals(
    productOf(`${monthly.id}:${monthly.playBasePlanId}`),
    premium(monthly.id, 'monthly'),
  );
  assertEquals(productOf(`${monthly.id}:yearly`), null);
  assertEquals(productOf(lifetime.id), premium(lifetime.id, 'lifetime'));
  assertEquals(productOf(`${yearly.id}:monthly`), null);
  assertEquals(productOf('com.snacklist.app.plus'), null);
  assertEquals(productOf('toString'), null);
});

Deno.test('Monthly uses the confirmed App Store and RevenueCat catalog entries', () => {
  assertEquals(subscriptionGroup.appleId, '22562774');
  assertEquals(monthly.appleId, '6854010581');
  assertEquals(monthly.revenueCat, {
    projectId: 'proj9cb4a72e',
    iosProductId: 'proded68c04135',
    androidProductId: 'prod5a6b3e8d87',
    entitlement: 'premium',
    offering: 'default',
    packageId: '$rc_monthly',
  });
  assertEquals(productOf(monthly.revenueCat.iosProductId), null);
  assertEquals(productOf(monthly.revenueCat.androidProductId), null);
});

interface Localization {
  displayName: string;
  description: string;
  locale: string;
}
const storekitListings = (ls: Localization[]) =>
  ls.map((l) => [l.locale, l.displayName, l.description]);
const listings = (p: typeof yearly | typeof monthly | typeof lifetime) =>
  p.listings.map((l) => [l.apple === 'de-DE' ? 'de' : 'en_US', l.name, l.description]);

Deno.test('the StoreKit configuration file mirrors all three products', async () => {
  const storekit = JSON.parse(
    await Deno.readTextFile(new URL('../../app/ios/Snacklist.storekit', import.meta.url)),
  );
  assertEquals(storekit.version.major, 4);
  assertEquals(storekit.settings._storefront, lifetime.basePrice.territory);

  assertEquals(storekit.products.length, 1);
  const [p] = storekit.products;
  assertEquals(
    [p.productID, p.internalID, p.type, p.displayPrice, p.familyShareable, p.referenceName],
    [
      lifetime.id,
      lifetime.appleId,
      'NonConsumable',
      lifetime.basePrice.amount,
      false,
      lifetime.referenceName,
    ],
  );
  assertEquals(storekitListings(p.localizations), listings(lifetime));

  assertEquals(storekit.subscriptionGroups.length, 1);
  const [group] = storekit.subscriptionGroups;
  assertEquals([group.id, group.name, group.subscriptions.length], [
    subscriptionGroup.appleId,
    subscriptionGroup.name,
    2,
  ]);
  for (const [index, product] of [yearly, monthly].entries()) {
    const s = group.subscriptions[index];
    assertEquals(
      [
        s.productID,
        s.internalID,
        s.type,
        s.displayPrice,
        s.familyShareable,
        s.referenceName,
        s.recurringSubscriptionPeriod,
        s.subscriptionGroupID,
        s.groupNumber,
      ],
      [
        product.id,
        product.appleId,
        'RecurringSubscription',
        product.basePrice.amount,
        false,
        product.referenceName,
        product.period,
        subscriptionGroup.appleId,
        1,
      ],
    );
    assertEquals([s.introductoryOffer, s.adHocOffers, s.codeOffers, s.winbackOffers], [
      null,
      [],
      [],
      [],
    ]);
    assertEquals(storekitListings(s.localizations), listings(product));
  }
});

Deno.test('Apple: a non-consumable without Family Sharing, priced in Germany', () => {
  const body = createProductBody() as { data: { attributes: Record<string, unknown> } };
  assertEquals(body.data.attributes, {
    name: 'Snacklist Lifetime',
    productId: 'com.snacklist.app.lifetime',
    inAppPurchaseType: 'NON_CONSUMABLE',
    familySharable: false,
  });
  const schedule = priceScheduleBody('iap1', 'pp1') as {
    data: { relationships: { baseTerritory: { data: { id: string } } } };
    included: { relationships: { inAppPurchasePricePoint: { data: { id: string } } } }[];
  };
  assertEquals(schedule.data.relationships.baseTerritory.data.id, 'DEU');
  assertEquals(schedule.included[0].relationships.inAppPurchasePricePoint.data.id, 'pp1');
  assertEquals(
    basePricePoint([
      { id: 'a', attributes: { customerPrice: '8.99' } },
      { id: 'b', attributes: { customerPrice: '149.99' } },
    ])?.id,
    'b',
  );
  const availability = availabilityBody('iap1', ['DEU', 'AUT']) as {
    data: { attributes: { availableInNewTerritories: boolean } };
  };
  assertEquals(availability.data.attributes.availableInNewTerritories, true);
});

Deno.test('Google: the same id, listings and 149.99 EUR in Germany', () => {
  const body = oneTimeProductBody() as {
    productId: string;
    listings: { languageCode: string }[];
    purchaseOptions: {
      regionalPricingAndAvailabilityConfigs: { regionCode: string; price: unknown }[];
    }[];
  };
  assertEquals(body.productId, product.id);
  assertEquals(body.listings.map((l) => l.languageCode), ['de-DE', 'en-US']);
  assertEquals(body.purchaseOptions[0].regionalPricingAndAvailabilityConfigs[0], {
    regionCode: 'DE',
    price: { currencyCode: 'EUR', units: '149', nanos: 990_000_000 },
    availability: 'AVAILABLE',
  } as never);
  assertEquals(money('10', 'CHF'), { currencyCode: 'CHF', units: '10', nanos: 0 });
});
