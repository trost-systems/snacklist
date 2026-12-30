// Goldens of the Premium page in the app shell, light and dark,
// with the real fonts. After a deliberate look change:
//   flutter test --update-goldens test/design/premium_golden_test.dart
import 'package:family_groceries/core/language.dart';
import 'package:family_groceries/purchases/purchase_repository.dart';
import 'package:family_groceries/purchases/store_prices.dart';
import 'package:family_groceries/shell/router.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../more/more_harness.dart';
import '../purchases/fakes.dart';
import 'fonts.dart';

/// Keep the legal links and the tab bar in the same viewport.
const _phone = Size(390, 844);

/// The 358 px compact design (snacklist-ui-craft).
const _compact = Size(358, 667);

void main() {
  setUpAll(() async {
    await loadAppFonts();
    await fakeSupabase();
    // The harness's app keeps the debug banner; these goldens are PR shots.
    WidgetsApp.debugAllowBannerOverride = false;
  });

  Future<void> golden(
    WidgetTester tester,
    String name, {
    required String mode,
    String language = 'de',
    Size size = _phone,
    FakePurchaseRepository? store,
    FakePremiumServer? premium,
    FakeEntitlementsSource? entitlements,
    Future<void> Function()? act,
  }) async {
    await pumpMore(
      tester,
      location: premiumPath,
      app: true,
      size: size,
      theme: ThemeMode.values.byName(mode),
      language: AppLanguage.byCode(language),
      prices: language == 'en'
          ? FakeStorePrices(
              const PricesRead({
                PremiumPlan.yearly: StorePrice(
                  r'$24.99',
                  'USD',
                  amountMicros: 24990000,
                  locale: 'en_US',
                ),
                PremiumPlan.monthly: StorePrice(r'$3.99', 'USD'),
                PremiumPlan.lifetime: StorePrice(r'$149.99', 'USD'),
              }),
            )
          : null,
      store: store,
      premium: premium,
      entitlements: entitlements,
    );
    // Wait for the local illustration and list icon to decode off the
    // fake clock so even the first frame contains the pizza.
    final context = tester.element(
      find.byKey(const ValueKey('lifetime-screen')),
    );
    await tester.runAsync(
      () => Future.wait([
        precacheImage(const AssetImage('assets/premium-pizza.png'), context),
        precacheImage(AssetImage('assets/brand/mark-$mode.png'), context),
      ]),
    );
    await tester.pumpAndSettle();
    await act?.call();
    await expectLater(
      find.byType(MaterialApp),
      matchesGoldenFile('goldens/$name.png'),
    );
  }

  for (final mode in ['light', 'dark']) {
    for (final language in ['de', 'en']) {
      testWidgets('premium-offer-$language-$mode', (tester) async {
        await golden(
          tester,
          'premium-offer-$language-$mode',
          mode: mode,
          language: language,
        );
      });
    }

    for (final language in ['de', 'en']) {
      testWidgets('premium-beta-$language-$mode', (tester) async {
        await golden(
          tester,
          'premium-beta-$language-$mode',
          mode: mode,
          language: language,
          premium: FakePremiumServer(offer: false),
          entitlements: FakeEntitlementsSource()
            ..rowsNow = [promotionalRow(from: DateTime.now(), days: 60)],
        );
      });
    }
  }

  // A beta account's own grant for good (job 371), once sales started.
  for (final language in ['de', 'en']) {
    testWidgets('premium-beta-lifetime-$language-light', (tester) async {
      await golden(
        tester,
        'premium-beta-lifetime-$language-light',
        mode: 'light',
        language: language,
        entitlements: FakeEntitlementsSource()
          ..userRows['peter'] = [lifetimeGrantRow],
      );
    });
  }

  // The web build sells nothing (PurchasesUnsupported), as the page's own
  // web tests show it, before sales start; `kIsWeb` itself is false in a
  // widget test.
  testWidgets('premium-web-de-light', (tester) async {
    await golden(
      tester,
      'premium-web-de-light',
      mode: 'light',
      store: FakePurchaseRepository(withoutStore: const PurchasesUnsupported()),
      premium: FakePremiumServer(offer: false),
    );
  });

  for (final language in ['de', 'en']) {
    testWidgets('premium-monthly-$language-light', (tester) async {
      await golden(
        tester,
        'premium-monthly-$language-light',
        mode: 'light',
        language: language,
        act: () async {
          await tester.tap(find.byKey(const ValueKey('premium-card-monthly')));
          await tester.pumpAndSettle();
        },
      );
    });

    testWidgets('premium-lifetime-$language-light', (tester) async {
      await golden(
        tester,
        'premium-lifetime-$language-light',
        mode: 'light',
        language: language,
        act: () async {
          await tester.tap(find.byKey(const ValueKey('premium-card-lifetime')));
          // The assistant confirms the list was updated.
          await tester.pump(const Duration(seconds: 7));
          await tester.pumpAndSettle();
        },
      );
    });
  }

  testWidgets('premium-compact-monthly-de-light', (tester) async {
    await golden(
      tester,
      'premium-compact-monthly-de-light',
      mode: 'light',
      size: _compact,
      act: () async {
        await tester.tap(find.byKey(const ValueKey('premium-card-monthly')));
        await tester.pumpAndSettle();
        await tester.ensureVisible(
          find.byKey(const ValueKey('premium-privacy')),
        );
        await tester.pumpAndSettle();
        for (final key in [
          'premium-card-yearly',
          'premium-card-monthly',
          'premium-card-lifetime',
          'premium-terms-monthly',
          'premium-buy-monthly',
        ]) {
          expect(find.byKey(ValueKey(key)).hitTestable(), findsOneWidget);
        }
      },
    );
  });

  testWidgets('premium-compact-de-light', (tester) async {
    await golden(
      tester,
      'premium-compact-de-light',
      mode: 'light',
      size: _compact,
      act: () async {
        // Shopping, with the first two ingredients checked off.
        await tester.pump(const Duration(milliseconds: 9950));
        await tester.pumpAndSettle();
      },
    );
  });
}
