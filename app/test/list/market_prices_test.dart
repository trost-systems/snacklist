import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/market_preference.dart';
import 'package:family_groceries/list/list_view/price_views.dart';
import 'package:family_groceries/list/model.dart';
import 'package:family_groceries/list/pricing.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:visibility_detector/visibility_detector.dart';

import '../design/market_fixture.dart';
import 'list_preview.dart';

Finder _key(String id) => find.byKey(ValueKey(id));

Future<void> _press(WidgetTester tester, String id) async {
  final control = _key(id);
  await Scrollable.ensureVisible(tester.element(control), alignment: .45);
  await tester.pumpAndSettle();
  await tester.tap(control);
  await tester.pumpAndSettle();
  expect(tester.takeException(), isNull);
}

Future<ListPreview> _open(
  WidgetTester tester,
  double scale, {
  bool english = false,
  bool dark = false,
  bool flat = true,
}) async {
  final home = Household(
    id: 'home',
    name: english ? 'Groceries' : 'Einkauf',
    listId: 'groceries',
    memberCount: 2,
    isDefault: true,
  );
  final app = ListPreview();
  final preference = MarketPreference(
    PaletteCache(name: dark ? 'berry' : 'pickle'),
  );
  addTearDown(preference.close);
  await app.pumpList(
    tester,
    size: scale > 1 ? const Size(320, 568) : const Size(358, 780),
    textScale: scale,
    brightness: dark ? Brightness.dark : Brightness.light,
    preference: preference,
    locale: Locale(english ? 'en' : 'de'),
    market: true,
    returning: true,
    statusBar: scale > 1 ? 24 : 47,
    session: signedIn(
      membership: flat ? InHousehold('peter', home, [home]) : null,
    ),
    previewFlags: Flags(
      forced: {
        ...marketFlags,
        if (flat) independentListsFlag,
        hideCategoriesFlag,
        totalPricedOnlyFlag,
        pricesFlag,
      },
    ),
    seed: (repo) {
      repo
        ..lists = [HouseholdList(id: 'groceries', name: home.name, position: 1)]
        ..rows.clear()
        ..remoteAdd(
          english ? 'Bananas' : 'Bananen',
          storeId: 'lidl',
          quantity: '4',
          price: Price(
            unitMicros: 35 * microsPerCent,
            per: PricePer.piece,
            basis: PriceBasis.unit,
            currency: 'EUR',
            pricedAt: DateTime.now(),
          ),
        );
    },
  );
  final chip = find.byType(PriceChip);
  await tester.tap(chip);
  await tester.pumpAndSettle();
  expect(find.byType(PricePanel), findsOneWidget);
  expect(_key('price-field').hitTestable(), findsOneWidget);
  return app;
}

void main() {
  setUpAll(loadListFonts);
  setUp(
    () => VisibilityDetectorController.instance.updateInterval = Duration.zero,
  );
  for (final scale in [1.0, 2.0, 3.1]) {
    for (final (english, dark) in [
      (true, true),
      (false, false),
      if (scale == 1) ...[(false, true), (true, false)],
    ]) {
      final lang = english ? 'en' : 'de';
      final mode = dark ? 'dark' : 'light';
      final prefix = 'price-$lang-$scale-$mode';
      testWidgets('Edit pieces and weight in Market · $lang $mode × $scale', (
        tester,
      ) async {
        final app = await _open(tester, scale, english: english, dark: dark);
        Item item() => app.repo.rows.values.single;
        await shoot('$prefix-open');
        await _press(tester, 'price-count-more');
        expect(
          tester.getSize(_key('price-count-more')).shortestSide,
          greaterThanOrEqualTo(48),
        );
        await tester.enterText(_key('price-field'), english ? '1.98' : '1,98');
        await tester.pumpAndSettle();
        expect(item().quantity, '4');
        await _press(tester, 'price-unit');
        expect(_key('price-unit-kg'), findsOneWidget);
        await shoot('$prefix-menu');
        await tester.tap(_key('price-unit-kg'));
        await tester.pumpAndSettle();
        expect(_key('price-count-more'), findsNothing);
        expect(_key('amount-field'), findsOneWidget);
        await _press(tester, 'price-done');
        expect(find.byType(PricePanel), findsOneWidget);
        expect(item().quantity, '4');
        final amount = _key('amount-field');
        await tester.ensureVisible(amount);
        await tester.enterText(amount, english ? '0.65' : '0,65');
        await tester.pumpAndSettle();
        await shoot('$prefix-weight');
        await _press(tester, 'price-done');
        expect(item().price?.per, PricePer.kg);
        expect(item().price?.unitMicros, 198 * microsPerCent);
        expect(item().lineCentsNow, 129);
        expect(item().status, ItemStatus.active);
        expect(find.byType(PricePanel), findsNothing);
        await shoot('$prefix-saved');
      });
    }
  }

  for (final scale in [1.0, 2.0, 3.1]) {
    testWidgets('The household price field clears the keyboard · × $scale', (
      tester,
    ) async {
      final app = await _open(tester, scale, flat: false);
      final total = _key('total-bar');
      if (scale == 1) {
        expect(total, findsOneWidget);
      }
      await _press(tester, 'price-unit');
      await tester.tap(_key('price-unit-kg'));
      await tester.pumpAndSettle();
      final amount = _key('amount-field');
      await tester.ensureVisible(amount);
      await tester.tap(amount);
      await tester.pumpAndSettle();
      tester.view.viewInsets = FakeViewPadding(
        bottom: 212 * tester.view.devicePixelRatio,
      );
      await tester.pumpAndSettle();
      await tester.enterText(amount, '1,5');
      await tester.pumpAndSettle();
      await shoot('price-typing-$scale');
      final clear =
          tester.view.physicalSize.height / tester.view.devicePixelRatio - 212;
      expect(tester.getCenter(amount).dy, lessThan(clear));
      expect(amount.hitTestable(), findsOneWidget);
      tester.view.resetViewInsets();
      await tester.pumpAndSettle();
      await _press(tester, 'price-done');
      expect(app.repo.rows.values.single.price?.per, PricePer.kg);
      expect(find.byType(PricePanel), findsNothing);
      if (scale > 1) {
        await tester.scrollUntilVisible(
          _key('total-amount'),
          110,
          scrollable: find
              .descendant(
                of: find.byType(CustomScrollView),
                matching: find.byType(Scrollable),
              )
              .first,
        );
      }
      expect(total, findsOneWidget);
      await tester.ensureVisible(_key('total-amount'));
      await tester.pumpAndSettle();
      await shoot('price-household-$scale');
      expect(_key('total-amount').hitTestable(), findsOneWidget);
    });
  }

  testWidgets('Escape closes a unit choice before abandoning the draft', (
    tester,
  ) async {
    final app = await _open(tester, 1);
    await tester.enterText(_key('price-field'), '1,09');
    await _press(tester, 'price-unit');
    await tester.sendKeyEvent(LogicalKeyboardKey.escape);
    await tester.pumpAndSettle();
    expect(_key('price-unit-kg'), findsNothing);
    expect(find.byType(PricePanel), findsOneWidget);
    await tester.tap(_key('price-field'));
    await tester.sendKeyEvent(LogicalKeyboardKey.escape);
    await tester.pumpAndSettle();
    expect(find.byType(PricePanel), findsNothing);
    expect(app.repo.rows.values.single.price?.unitMicros, 35 * microsPerCent);
  });
}
