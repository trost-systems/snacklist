// Job 25, 43, 49, 87: PR screenshots of the Snacklist Premium page in its
// native states (the web build only shows the web state). Renders More's real
// page with the fake store and the app's fonts. Capture with SCREENSHOT_DIR:
//   SCREENSHOT_DIR=/tmp/shots flutter test --update-goldens \
//     test/purchases/screenshots_test.dart
import 'dart:async';
import 'dart:io';

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/language.dart';
import 'package:family_groceries/core/theme.dart';
import 'package:family_groceries/household/invite_share.dart';
import 'package:family_groceries/household/invite_sheet.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/more/more_screen.dart';
import 'package:family_groceries/onboarding/draft.dart';
import 'package:family_groceries/purchases/premium_server.dart';
import 'package:family_groceries/purchases/purchase_cubit.dart';
import 'package:family_groceries/purchases/purchase_repository.dart';
import 'package:family_groceries/purchases/store_prices.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:family_groceries/shell/router.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../design/fonts.dart';
import '../household/harness.dart' show pumpOnboarding;
import '../more/more_harness.dart';
import '../onboarding/trip_preview.dart';
import 'fakes.dart';

final _dir = Platform.environment['SCREENSHOT_DIR'];

typedef Scene = ({
  String name,
  String location,
  FakePurchaseRepository Function() store,
  List<Map<String, dynamic>> Function(DateTime now) rows,
  FakePremiumServer Function() premium,
  FakeStorePrices Function() prices,
  Future<void> Function(WidgetTester, More)? act,
});

Future<void> _buyLifetime(WidgetTester tester, More more) async {
  await tester.tap(find.byKey(const ValueKey('premium-buy-lifetime')));
  await tester.pumpAndSettle();
}

Future<void> _pickLifetime(WidgetTester tester, More more) async {
  await tester.tap(find.byKey(const ValueKey('premium-card-lifetime')));
  await tester.pumpAndSettle();
}

Future<void> _buyYearly(WidgetTester tester, More more) async {
  await tester.tap(find.byKey(const ValueKey('premium-buy-yearly')));
  await tester.pump();
}

const _lifetimeRow = {
  'kind': 'premium',
  'source': 'purchase',
  'premium_source': 'lifetime',
};

List<Map<String, dynamic>> _none(DateTime _) => const [];
FakePremiumServer _server() => FakePremiumServer();
FakeStorePrices _euro() => FakeStorePrices(fakeStorePrices);

Scene _scene(
  String name, {
  String location = premiumPath,
  FakePurchaseRepository Function() store = FakePurchaseRepository.new,
  List<Map<String, dynamic>> Function(DateTime now) rows = _none,
  FakePremiumServer Function() premium = _server,
  FakeStorePrices Function() prices = _euro,
  Future<void> Function(WidgetTester, More)? act,
}) => (
  name: name,
  location: location,
  store: store,
  rows: rows,
  premium: premium,
  prices: prices,
  act: act,
);

final List<Scene> _scenes = [
  _scene('offer'),
  _scene('offer-lifetime-picked', act: _pickLifetime),
  _scene(
    'offer-usd',
    prices: () => FakeStorePrices(
      const PricesRead({
        PremiumPlan.yearly: StorePrice(r'$9.99', 'USD'),
        PremiumPlan.lifetime: StorePrice(r'$29.99', 'USD'),
      }),
    ),
  ),
  _scene(
    'yearly-only-storefront',
    prices: () => FakeStorePrices(
      const PricesRead({PremiumPlan.yearly: StorePrice(r'R$ 29,90', 'BRL')}),
    ),
  ),
  _scene('unlocking', act: _buyYearly),
  _scene('yearly-renews', rows: (now) => [yearlyRow(from: now)]),
  _scene('yearly-ends', rows: (now) => [yearlyRow(from: now, renews: false)]),
  _scene(
    'lifetime-warning',
    rows: (now) => [yearlyRow(from: now)],
    act: _buyLifetime,
  ),
  _scene(
    'lifetime-warning-subscriber',
    rows: (now) => [yearlyRow(from: now)],
    premium: () => FakePremiumServer(
      mine: const MyYearlyPlan(subscriber: true, renewing: true),
    ),
    act: _buyLifetime,
  ),
  _scene(
    'lifetime-while-yearly',
    rows: (now) => [yearlyRow(from: now), _lifetimeRow],
  ),
  _scene(
    'billing-issue',
    rows: (now) => [yearlyRow(from: now, days: 12)],
    premium: () => FakePremiumServer(
      mine: MyYearlyPlan(
        subscriber: true,
        renewing: true,
        billingIssue: true,
        until: DateTime.now().add(const Duration(days: 12)),
      ),
    ),
  ),
  _scene('lifetime', rows: (_) => [_lifetimeRow]),
  _scene('granted', rows: (_) => [promotionalRow()]),
  _scene(
    'granted-beta',
    rows: (_) => [promotionalRow()],
    premium: () => FakePremiumServer(offer: false),
  ),
  _scene(
    'prices-unavailable',
    prices: () => FakeStorePrices(const PricesUnavailable()),
  ),
  _scene('switch-off', premium: () => FakePremiumServer(offer: false)),
  _scene(
    'not-yet',
    store: () => FakePurchaseRepository(withoutStore: const PurchasesNotYet()),
  ),
  _scene(
    'used-elsewhere',
    store: () => FakePurchaseRepository(bought: const BelongsElsewhere()),
    act: _buyYearly,
  ),
  _scene('more', location: morePath),
];

void main() {
  setUpAll(() async {
    await fakeSupabase();
    if (_dir != null) {
      await loadAppFonts();
      WidgetsApp.debugAllowBannerOverride = false;
    }
  });

  for (final lang in ['de', 'en']) {
    testWidgets('SP5 first trip invitation in $lang', (tester) async {
      final flags = Flags(forced: tripFlags);
      final read = Completer<bool?>();
      final first = flags.refreshSharing(() => read.future);
      await pumpTrip(tester, locale: Locale(lang), switches: flags);
      final free = find.text(
        lang == 'de'
            ? 'Kostenlos zusammen einkaufen'
            : 'Shop from one list for free',
      );
      expect(free, findsOneWidget);
      read.complete(null);
      await first;
      await tester.pumpAndSettle();
      expect(free, findsOneWidget);
      expect(
        find.text(
          lang == 'de'
              ? 'Zum Einladen brauchst du Premium'
              : 'You need Premium to invite someone',
        ),
        findsNothing,
      );
      flags.sharingSwitch(false);
      await tester.pumpAndSettle();
      expect(free, findsOneWidget);
      flags.sharingSwitch(true);
      await tester.pumpAndSettle();
      expect(free, findsNothing);
      expect(
        find.text(
          lang == 'de'
              ? 'Zum Einladen brauchst du Premium'
              : 'You need Premium to invite someone',
        ),
        findsOneWidget,
      );
      if (_dir != null) {
        await expectLater(
          find.byType(MaterialApp),
          matchesGoldenFile(Uri.file('$_dir/sp5-first-trip-$lang.png')),
        );
      }
    });
    testWidgets('SP5 sign-up prompt in $lang', (tester) async {
      final flags = Flags()..sharingSwitch(true);
      addTearDown(flags.close);
      await pumpOnboarding(
        tester,
        location: '/',
        session: const SignedOut(),
        theme: appTheme(Brightness.light),
        locale: Locale(lang),
        flags: flags,
        draft: const OnboardingDraft(
          step: OnboardingStep.account,
          privateList: true,
        ),
      );
      expect(
        find.text(
          lang == 'de'
              ? 'Zum Teilen brauchst du ein Konto'
              : 'To share, create an account',
        ),
        findsOneWidget,
      );
      if (_dir != null) {
        await expectLater(
          find.byType(MaterialApp),
          matchesGoldenFile(Uri.file('$_dir/sp5-account-$lang.png')),
        );
      }
    });
    testWidgets('SP5 explanation opens the existing Premium offer in $lang', (
      tester,
    ) async {
      const home = Household(
        id: 'home',
        listId: 'weekly',
        name: 'Camping',
        role: HouseholdRole.owner,
      );
      await pumpMore(
        tester,
        language: AppLanguage.byCode(lang),
        initial: const InHousehold('peter', home, [home]),
        sharingPending: true,
        showDebugBanner: false,
      );
      await tester.pumpAndSettle();
      final context = tester.element(find.byType(MoreScreen));
      final t = AppLocalizations.of(context);
      final flags = context.read<Flags>();
      final read = Completer<bool?>();
      final first = flags.refreshSharing(() => read.future);
      unawaited(showInviteSheet(context, home, from: InviteContext.settings));
      await tester.pumpAndSettle();
      final create = find.byKey(const ValueKey('invite-new'));
      expect(create, findsOneWidget);
      read.complete(null);
      await first;
      await tester.pumpAndSettle();
      expect(create, findsOneWidget);
      expect(find.text(t.sharePremium), findsNothing);
      flags.sharingSwitch(false);
      await tester.pumpAndSettle();
      expect(create, findsOneWidget);
      flags.sharingSwitch(true);
      await tester.pumpAndSettle();
      expect(find.text(t.sharePremium), findsOneWidget);
      expect(find.byKey(const ValueKey('invite-new')), findsNothing);
      Future<void> shot(String name) async {
        if (_dir != null) {
          await expectLater(
            find.byType(MaterialApp),
            matchesGoldenFile(Uri.file('$_dir/sp5-$name-$lang.png')),
          );
        }
      }

      await shot('invite');
      await tester.tap(find.byKey(const ValueKey('sharing-plans')));
      await tester.pumpAndSettle();
      expect(find.text(t.premiumSharingAccount), findsOneWidget);
      expect(find.text(t.premiumAccount), findsNothing);
      await shot('plans');
      await tester.tap(find.byKey(const ValueKey('premium-help')));
      await tester.pumpAndSettle();
      expect(find.text(t.premiumSharingHousehold), findsOneWidget);
      final refresh = Completer<bool?>();
      final pending = flags.refreshSharing(() => refresh.future);
      await tester.pumpAndSettle();
      expect(find.text(t.premiumHousehold), findsOneWidget);
      expect(find.text(t.premiumAccount), findsOneWidget);
      refresh.complete(null);
      await pending;
      await tester.pumpAndSettle();
      expect(find.text(t.premiumHousehold), findsOneWidget);
      expect(find.text(t.premiumAccount), findsOneWidget);
      flags.sharingSwitch(false);
    });
  }

  for (final scene in _scenes) {
    for (final (lang, language) in [
      ('de', AppLanguage.byCode('de')),
      ('en', AppLanguage.byCode('en')),
    ]) {
      for (final size in const [Size(390, 1500), Size(1366, 1200)]) {
        final name = 'job49-app-${scene.name}-$lang-${size.width.toInt()}';
        testWidgets(name, skip: _dir == null, (tester) async {
          final more = await pumpMore(
            tester,
            location: scene.location,
            size: size,
            language: language,
            store: scene.store(),
            entitlements: FakeEntitlementsSource()
              ..rowsNow = scene.rows(DateTime.now()),
            premium: scene.premium(),
            prices: scene.prices(),
          );
          await tester.pumpAndSettle();
          await scene.act?.call(tester, more);
          await expectLater(
            find.byType(MaterialApp),
            matchesGoldenFile(Uri.file('$_dir/$name.png')),
          );
          // "Unlocking" waits for an unlock that never comes here.
          await tester.pump(unlockWait);
        });
      }
    }
  }
}
