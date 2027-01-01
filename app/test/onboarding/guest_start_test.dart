import 'dart:convert';
import 'dart:io';

import 'package:family_groceries/analytics/analytics.dart';
import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/device_cache.dart';
import 'package:family_groceries/core/theme.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/onboarding/start_screen.dart';
import 'package:family_groceries/purchases/purchase_repository.dart';
import 'package:family_groceries/purchases/store_prices.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../analytics/fakes.dart';
import '../design/recording_art.dart';
import '../household/harness.dart';
import '../list/list_preview.dart';
import '../purchases/fakes.dart';

class _Cache() extends Fake implements DeviceCache {
  String? listData;
  String? suggestions;
  @override
  Future<String?> guestList() async => listData;
  @override
  Future<String?> guestSuggestions() async => suggestions;
  @override
  Future<void> saveGuestList(String value) async => listData = value;
  @override
  Future<void> saveGuestSuggestions(String? value) async => suggestions = value;
}

class _Store() extends FakePurchaseRepository implements GuestStore {
  var guestCalls = 0;
  @override
  Future<BuyOutcome> buyAnonymous(
    PremiumPlan plan,
    Future<bool> Function() confirm,
  ) async {
    guestCalls++;
    return const Bought();
  }

  @override
  Future<RestoreOutcome> restoreAnonymous() async {
    guestCalls++;
    return const NothingToRestore();
  }
}

Future<void> _tap(WidgetTester tester, String label) async {
  final target = find.text(label).first;
  await tester.ensureVisible(target);
  await tester.pumpAndSettle();
  await tester.tap(target);
  await tester.pumpAndSettle();
}

void main() {
  setUpAll(loadListFonts);
  testWidgets(
    'code, toast, custom groceries, move, relaunch and private backup',
    (tester) async {
      final cache = _Cache();
      final flags = Flags(forced: const {obWFlag});
      addTearDown(flags.close);
      Future<Onboarding> launch() => pumpOnboarding(
        tester,
        location: '/',
        session: const SignedOut(),
        locale: const Locale('en'),
        theme: appTheme(Brightness.light),
        cache: cache,
        flags: flags,
        config: _debug,
      );
      await launch();
      final t = AppLocalizations.of(tester.element(find.byType(Scaffold).last));
      Future<void> tap(String label) => _tap(tester, label);
      tester.view
        ..devicePixelRatio = 1
        ..physicalSize = const Size(358, 780);
      addTearDown(tester.view.reset);
      if (Platform.environment.containsKey('SCREENSHOT_DIR')) {
        final context = tester.element(find.byType(Scaffold).last);
        await tester.runAsync(() async {
          await loadRecordingArt(context, const ['Lemon', 'Milk']);
          for (final asset in ['bag', 'bread', 'pasta']) {
            if (context.mounted) {
              await precacheImage(
                AssetImage('assets/market/$asset.png'),
                context,
              );
            }
          }
        });
      }
      await tester.pumpAndSettle();
      await shoot('ob-entry');
      await tap(t.obJoin);
      expect(find.byKey(const ValueKey('join-code-join')), findsOneWidget);
      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
      await tap(t.obToast);
      expect(find.text(t.obAvocado), findsOneWidget);
      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
      await tap(t.obGroceries);
      await tap(t.marketStarterMilk);
      await tester.enterText(find.byType(TextField), 'Lemon');
      await tap(t.addButton);
      await tap(t.onboardingNext);
      await tap('Aldi');
      await tester.enterText(find.byType(TextField), 'Green');
      await tap(t.storeAdd);
      await tap(t.obSolo);
      await shoot('ob-goals');
      await tap(t.onboardingNext);
      expect(find.text(t.obPrepare), findsOneWidget);
      await tester.pump(const Duration(milliseconds: 1400));
      await tester.pumpAndSettle();
      await shoot('ob-preview');
      await tap(t.obMove);
      await tap('Green');
      await tap(t.obSkip);
      await tap(t.premiumContinueFree);
      expect(cache.listData, contains('"Milk":"Green"'));
      expect(cache.suggestions, isNull);
      await tester.pumpWidget(const SizedBox.shrink());
      await tester.pumpAndSettle();
      final o = await launch();
      expect(find.text('Lemon'), findsOneWidget);
      expect(find.text(t.obStart), findsNothing);
      await tap(t.obBackup);
      expect(o.onboarding.state?.guestBackup, isTrue);
      expect(find.text('LOGIN'), findsOneWidget);
      o.session.emit(const NeedsHousehold('peter'));
      await tester.pumpAndSettle();
      expect(o.backend.items['home']?.first.storeName, 'Green');
      expect(o.onboarding.offerPaywall, isFalse);
    },
  );

  for (final internal in [false, true]) {
    testWidgets(
      'existing onboarding when internal=$internal and one gate fails',
      (tester) async {
        final flags = Flags(forced: {if (!internal) obWFlag});
        addTearDown(flags.close);
        final o = await pumpOnboarding(
          tester,
          location: '/',
          session: const SignedOut(),
          flags: flags,
          config: internal ? _debug : releaseConfig,
        );
        expect(find.byType(StartScreen), findsOneWidget);
        await tester.tap(find.byKey(const ValueKey('start-go')));
        await tester.pumpAndSettle();
        expect(o.onboarding.state, isNotNull);
      },
    );
  }
  for (final save in [false, true]) {
    testWidgets('guest list, plans and optional answers save=$save', (
      tester,
    ) async {
      final cache = _Cache();
      final store = _Store();
      final flags = Flags(forced: const {obWFlag});
      addTearDown(flags.close);
      final o = await pumpOnboarding(
        tester,
        location: '/',
        session: const SignedOut(),
        locale: Locale(save ? 'de' : 'en'),
        cache: cache,
        flags: flags,
        config: _debug,
        consentAnswered: false,
        purchaseStore: store,
      );
      final t = AppLocalizations.of(tester.element(find.byType(Scaffold).last));
      Future<void> tap(String label) => _tap(tester, label);
      expect(find.text(t.obStart), findsOneWidget);
      await tap(t.obTomatoPasta);
      await tap(t.obSalt);
      await tap(t.onboardingNext);
      await tap('Aldi');
      await tap(save ? 'dm' : 'Tesco');
      await tap(t.obFamily);
      await tap(t.onboardingNext);
      expect(find.text(t.obRemove), findsOneWidget);
      await tester.pump(const Duration(milliseconds: 450));
      expect(find.text(t.obGrouping), findsOneWidget);
      await tester.pump(const Duration(milliseconds: 450));
      expect(find.text(t.obBuild), findsOneWidget);
      await tester.pump(const Duration(milliseconds: 500));
      expect(find.text(t.obGroup), findsOneWidget);
      expect(find.text(t.obSalt), findsNothing);
      expect(find.text(t.obMove), findsNWidgets(3));
      expect(cache.suggestions, isNull);
      expect(cache.listData, contains(t.obPasta));
      expect(find.text(t.obSave), findsOneWidget);
      for (final chip in tester.widgetList<ChoiceChip>(
        find.byType(ChoiceChip),
      )) {
        expect(chip.selected, isFalse);
      }
      await tap(save ? t.save : t.obSkip);
      if (save) {
        expect(jsonDecode(cache.suggestions!), {
          'family': true,
          'stores': ['Aldi', 'dm'],
          'starterMeal': 'pasta',
        });
      } else {
        expect(cache.suggestions, isNull);
      }
      expect(cache.listData, isNot(contains('starterMeal')));
      expect(store.guestCalls, 0);
      await tap(t.obPlans);
      expect(find.text(t.obNote), findsOneWidget);
      expect(find.text(t.obLimits), findsOneWidget);
      expect(find.text(t.premiumRenewal), findsOneWidget);
      final prices = fakeStorePrices.prices;
      expect(
        find.text(t.premiumBuyYearly(prices[PremiumPlan.yearly]!.formatted)),
        findsOneWidget,
      );
      await tap(t.premiumMonthlyTitle);
      final monthly = prices[PremiumPlan.monthly]!.formatted;
      expect(find.text(t.premiumMonthlyRenewal(monthly)), findsOneWidget);
      expect(find.text(t.premiumBuyMonthly(monthly)), findsOneWidget);
      await tap(t.premiumLifetimeTitle);
      expect(find.text(t.obOnce), findsOneWidget);
      expect(
        find.text(
          t.premiumBuyLifetime(prices[PremiumPlan.lifetime]!.formatted),
        ),
        findsOneWidget,
      );
      expect(store.guestCalls, 0);
      await tap(t.obRestore);
      expect(store.guestCalls, 1);
      await tap(t.premiumContinueFree);
      expect(find.text(t.obGroup), findsOneWidget);
      expect(find.text(t.obMove), findsNWidgets(3));
      expect(find.text(t.obBackup), findsOneWidget);
      await tap(t.tabMore);
      expect(find.text(t.obRestore), findsOneWidget);
      expect(find.text(t.obBackup), findsOneWidget);
      if (save) {
        await tap(t.obClear);
      }
      expect(cache.suggestions, isNull);
      expect(cache.listData, contains(t.obPasta));
      await tap(t.obPlans);
      await tap(t.premiumBuyYearly(prices[PremiumPlan.yearly]!.formatted));
      expect(store.guestCalls, 2);
      expect(find.text(t.obActive), findsOneWidget);
      await tap(t.firstBack);
      expect(find.text(t.obPasta), findsOneWidget);
      expect(o.onboarding.state, isNull);
    });
  }
}

const _debug = AnalyticsConfig(
  releaseBuild: false,
  platform: 'ios',
  appVersion: '1',
  householdGroups: false,
);
