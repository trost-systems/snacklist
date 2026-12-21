import 'dart:async';

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/localizations.dart';
import 'package:family_groceries/core/theme.dart';
import 'package:family_groceries/design/look.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/more/app_update.dart';
import 'package:family_groceries/more/store_updates.dart';
import 'package:family_groceries/shell/update_gate.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../design/fonts.dart';
import '../design/market_fixture.dart';
import 'more_harness.dart';

const _phone = Size(320, 568);
const _update = StoreVersion('1.4.0');

void _largeText(WidgetTester tester) {
  tester.platformDispatcher.textScaleFactorTestValue = 2;
  addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
}

Future<void> _press(WidgetTester tester, LogicalKeyboardKey key) async {
  await tester.sendKeyEvent(key);
  await tester.pumpAndSettle();
}

void main() {
  setUpAll(fakeSupabase);
  setUpAll(loadAppFonts);
  setUp(() {
    appLook = Look.soft;
    addTearDown(() => appLook = Look.hex);
  });

  for (final preview in [false, true]) {
    testWidgets('Tab reaches store, retry and list at 200% (Market $preview)', (
      tester,
    ) async {
      _largeText(tester);
      tester.view
        ..devicePixelRatio = 1
        ..physicalSize = _phone
        ..padding = const FakeViewPadding(top: 20)
        ..viewPadding = const FakeViewPadding(top: 20);
      addTearDown(tester.view.reset);
      final reply = Completer<StoreOffer?>();
      final requests = <StoreUpdateTrigger>[];
      var launches = 0;
      final service = StoreUpdates(
        read: (trigger) {
          requests.add(trigger);
          return trigger == StoreUpdateTrigger.retry
              ? Future.value()
              : reply.future;
        },
        hasPending: () async => false,
        open: () async {
          launches++;
          return false;
        },
      );
      // Like App, the gate is outside the Navigator, in the app builder.
      await tester.pumpWidget(
        BlocProvider(
          create: (_) => Flags(forced: preview ? marketFlags : {}),
          child: MaterialApp(
            theme: appTheme(Brightness.dark),
            locale: const Locale('de'),
            localizationsDelegates: appLocalizationsDelegates,
            supportedLocales: AppLocalizations.supportedLocales,
            builder: (_, child) =>
                UpdateGate(updates: service, network: null, child: child!),
            home: Scaffold(
              body: TextButton(
                onPressed: () => fail('Covered list'),
                child: const Text('List'),
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      final list = find.text('List');
      final focus = Focus.of(tester.element(list));
      await _press(tester, LogicalKeyboardKey.tab);
      expect(focus.hasPrimaryFocus, isTrue);
      reply.complete((update: _update, mandatory: true));
      await tester.pumpAndSettle();
      expect(list, findsNothing);
      expect(
        find.byType(MarketHeader),
        preview ? findsOneWidget : findsNothing,
      );
      expect(find.byType(MarketCharacter), findsNothing);
      final store = find.byKey(const ValueKey('update-store'));
      final retry = find.byType(OutlinedButton);
      expect(tester.getBottomLeft(retry).dy, lessThanOrEqualTo(_phone.height));
      await _press(tester, LogicalKeyboardKey.tab);
      await _press(tester, LogicalKeyboardKey.enter);
      expect(launches, 1);
      expect(store.hitTestable(), findsOneWidget);
      final error = find.text(
        AppLocalizations.of(tester.element(store)).lifetimeStoreOffline,
      );
      expect(tester.getBottomLeft(error).dy, lessThanOrEqualTo(_phone.height));
      expect(retry.hitTestable(), findsOneWidget);
      await _press(tester, LogicalKeyboardKey.tab);
      await _press(tester, LogicalKeyboardKey.enter);
      expect(requests, [
        StoreUpdateTrigger.automatic,
        StoreUpdateTrigger.retry,
      ]);
      await _press(tester, LogicalKeyboardKey.tab);
      expect(focus.hasPrimaryFocus, isTrue);
    });
  }

  for (final (update, locale, size) in const [
    (PatchReady(), Locale('en'), _phone),
    (_update, Locale('de'), _phone),
    (_update, Locale('de'), Size(840, 600)),
  ]) {
    testWidgets('Market ${update.runtimeType} at 200%, ${size.width} wide', (
      tester,
    ) async {
      _largeText(tester);
      final updates = FakeAppUpdates(update);
      await pumpMore(
        tester,
        size: size,
        flags: marketFlags,
        updates: updates,
        device: [locale],
      );
      final card = find.byKey(const ValueKey('more-update-card'));
      final action = find.byKey(const ValueKey('more-update-action'));
      final later = find.byKey(const ValueKey('more-update-later'));
      expect(tester.getSize(later).shortestSide, greaterThanOrEqualTo(48));
      expect(tester.getBottomLeft(action).dy, lessThanOrEqualTo(size.height));
      await _press(tester, LogicalKeyboardKey.tab);
      await _press(tester, LogicalKeyboardKey.tab);
      await _press(tester, LogicalKeyboardKey.enter);
      expect(updates.applied, [update]);
      await tester.tap(later);
      await tester.pumpAndSettle();
      expect(card, findsNothing);
      expect(updates.applied, [update]);
    });
  }
}
