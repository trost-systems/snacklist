import 'dart:io';

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/language.dart';
import 'package:family_groceries/design/inline_link.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/design/market_confirm.dart';
import 'package:family_groceries/design/market_menu.dart';
import 'package:family_groceries/purchases/premium_dialogs.dart';
import 'package:family_groceries/purchases/premium_server.dart';
import 'package:family_groceries/purchases/refund_help.dart';
import 'package:family_groceries/purchases/store_prices.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:family_groceries/shell/router.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../design/fonts.dart';
import '../design/market_fixture.dart';
import '../more/more_harness.dart';
import 'fakes.dart';

const flags = {...marketFlags, independentListsFlag};
void main() {
  setUpAll(() async {
    await fakeSupabase();
    await loadAppFonts();
  });
  for (final language in [AppLanguage.de, AppLanguage.en]) {
    for (final size in [
      const Size(320, 568),
      const Size(358, 780),
      const Size(1120, 800),
    ]) {
      testWidgets('$language $size Market offer remains usable', (
        tester,
      ) async {
        debugDefaultTargetPlatformOverride = TargetPlatform.iOS;
        addTearDown(() => debugDefaultTargetPlatformOverride = null);
        tester.platformDispatcher.textScaleFactorTestValue = 2;
        addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
        await pumpMore(
          tester,
          location: premiumPath,
          app: true,
          language: language,
          size: size,
          flags: flags,
          initial: const InHousehold(
            'peter',
            Household(id: 'partition', name: 'Groceries', listId: 'list'),
            [Household(id: 'partition', name: 'Groceries', listId: 'list')],
          ),
        );
        final screen = find.byKey(const ValueKey('lifetime-screen'));
        expect(activeMarketColors(tester.element(screen)), isNotNull);
        final scroll = find.descendant(
          of: screen,
          matching: find.byType(Scrollable),
        );
        final card = find.byKey(const ValueKey('premium-card-lifetime'));
        await tester.scrollUntilVisible(card, 150, scrollable: scroll);
        await tester.ensureVisible(card);
        await tester.pumpAndSettle();
        await tester.tap(card);
        await tester.pumpAndSettle();
        expect(
          find.byKey(const ValueKey('premium-terms-lifetime')),
          findsOneWidget,
        );
        final buy = find.byKey(const ValueKey('premium-buy-lifetime'));
        await tester.ensureVisible(buy);
        await tester.pumpAndSettle();
        expect(tester.widget<MarketButton>(buy).onPressed, isNotNull);
        await tester.sendKeyEvent(LogicalKeyboardKey.tab);
        expect(tester.takeException(), isNull);
        final dir = Platform.environment['SCREENSHOT_DIR'];
        if (dir != null) {
          await expectLater(
            find.byType(MaterialApp),
            matchesGoldenFile(
              Uri.file(
                '$dir/market-${language.name}-${size.width.toInt()}.png',
              ),
            ),
          );
        }
      });
    }
  }
  for (final language in [AppLanguage.de, AppLanguage.en]) {
    testWidgets('$language 200% billing warnings, manage and refunds', (
      tester,
    ) async {
      final prices = FakeStorePrices(const PricesUnavailable(), manages: true);
      final premium = FakePremiumServer(
        mine: const MyYearlyPlan(subscriber: true, renewing: true),
      );
      tester.platformDispatcher.textScaleFactorTestValue = 2;
      addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
      const list = Household(
        id: 'partition',
        name: 'Groceries',
        listId: 'list',
      );
      await pumpMore(
        tester,
        location: premiumPath,
        app: true,
        language: language,
        size: const Size(320, 568),
        flags: flags,
        initial: const InHousehold('peter', list, [list]),
        prices: prices,
        premium: premium,
      );
      Finder key(String name) => find.byKey(ValueKey(name));
      final context = tester.element(key('lifetime-screen'));
      Future<void> activate(Finder control) async {
        await tester.ensureVisible(control);
        await tester.pumpAndSettle();
        await tester.tap(control);
        await tester.pumpAndSettle();
      }

      final warning = confirmLifetimeWhileYearly(context, subscriber: true);
      await tester.pumpAndSettle();
      expect(find.byType(MarketDecision), findsOneWidget);
      await activate(find.byType(InlineLink));
      expect(prices.manageCalls, 1);
      expect(key('premium-lifetime-warning'), findsOneWidget);
      await activate(key('premium-lifetime-warning-cancel'));
      expect(await warning, isFalse);
      final go = confirmBillingContinues(context, account: true);
      await tester.pumpAndSettle();
      expect(find.byType(MarketDecision), findsOneWidget);
      await activate(key('premium-billing-manage'));
      expect(prices.manageCalls, 2);
      expect(await go, isFalse);
      final help = showRefundHelp(context);
      await tester.pumpAndSettle();
      expect(key('refund-close'), findsOneWidget);
      final store = key('refund-apple');
      await tester.ensureVisible(store);
      await tester.pumpAndSettle();
      expect(
        find.descendant(of: store, matching: find.byType(MarketMenuRow)),
        findsOneWidget,
      );
      await tester.ensureVisible(key('refund-faq'));
      await tester.pumpAndSettle();
      expect(key('refund-faq').hitTestable(), findsOneWidget);
      await activate(key('refund-close'));
      await help;
      expect(tester.takeException(), isNull);
    });
  }
}
