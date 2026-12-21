import 'dart:ui' show Tristate;

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/design/look.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_confirm.dart';
import 'package:family_groceries/design/market_form.dart';
import 'package:family_groceries/list/model.dart' show Store;
import 'package:family_groceries/log/model.dart' hide TripSource;
import 'package:family_groceries/shell/router.dart'
    show historyPath, historyTripPath;
import 'package:family_groceries/trip/model.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:visibility_detector/visibility_detector.dart';

import '../design/fonts.dart';
import '../design/market_fixture.dart';
import '../trip/list_trip_widget_test.dart' show pumpList;
import 'fakes.dart';
import 'harness.dart';

const _flags = {...marketFlags, groceryLogFlag};
const _small = Size(320, 568);
const _store = Store(
  id: 'market',
  name: 'Wochenmarkt am Rathausplatz',
  sortOrder: 1,
);

Finder _key(String id) => find.byKey(ValueKey(id));

Future<void> _tap(WidgetTester tester, String id) async {
  final target = _key(id);
  if (target.hitTestable().evaluate().isEmpty) {
    await Scrollable.ensureVisible(tester.element(target), alignment: .5);
    await tester.pumpAndSettle();
  }
  await tester.tap(target);
  await tester.pumpAndSettle();
}

Future<void> _press(WidgetTester tester, LogicalKeyboardKey key) async {
  await tester.sendKeyEvent(key);
  await tester.pumpAndSettle();
}

void _focused(WidgetTester tester, String id) {
  final focus = FocusManager.instance.primaryFocus!.rect;
  final target = tester.getRect(_key(id));
  expect(
    target.contains(focus.center),
    isTrue,
    reason: '$id at $target, focus at $focus',
  );
  expect(_key(id).hitTestable(), findsOneWidget);
}

void main() {
  setUpAll(loadAppFonts);
  setUp(() {
    appLook = Look.soft;
    addTearDown(() => appLook = Look.hex);
  });

  testWidgets('a partial preview keeps the regular journal and editor', (
    tester,
  ) async {
    await pumpHistory(
      tester,
      flags: const {groceryLogFlag, marketQuickAddFlag},
      trips: [trip(2026, 11, 12)],
    );
    expect(find.byType(MarketSign), findsNothing);
    await _tap(tester, 'log-add');
    expect(_key('trip-sheet'), findsOneWidget);
    expect(find.byType(MarketFormSheet), findsNothing);
  });

  testWidgets('one calendar tab stop, arrows by date and week, then results', (
    tester,
  ) async {
    await pumpHistory(
      tester,
      flags: _flags,
      size: _small,
      textScale: 2,
      trips: [
        trip(2026, 11, 10, id: 'bread', items: ['Roggenbrot']),
        trip(2026, 10, 19),
      ],
    );
    const tab = LogicalKeyboardKey.tab;
    for (final id in [
      'log-view-toggle',
      'log-add',
      'log-month-previous',
      'log-day-2026-11-12',
    ]) {
      await _press(tester, tab);
      _focused(tester, id);
    }
    final today = _key('log-day-2026-11-12');
    expect(tester.getSemantics(today).label, contains('Heute'));
    expect(
      tester.getSemantics(_key('log-day-2026-11-13')).flagsCollection.isButton,
      isFalse,
    );
    await _press(tester, LogicalKeyboardKey.arrowRight);
    _focused(tester, 'log-day-2026-11-12');
    await _press(tester, LogicalKeyboardKey.arrowUp);
    _focused(tester, 'log-day-2026-11-05');
    await _press(tester, LogicalKeyboardKey.arrowLeft);
    await _press(tester, LogicalKeyboardKey.arrowLeft);
    await _press(tester, LogicalKeyboardKey.arrowDown);
    const chosen = 'log-day-2026-11-10';
    _focused(tester, chosen);
    await _press(tester, LogicalKeyboardKey.enter);
    _focused(tester, chosen);
    expect(
      tester.getSemantics(_key(chosen)).flagsCollection.isSelected,
      Tristate.isTrue,
    );
    await _press(tester, tab);
    _focused(tester, 'log-day-clear');
    await _press(tester, tab);
    _focused(tester, 'log-trip-bread');
    await _press(tester, LogicalKeyboardKey.space);
    expect(find.byType(MarketFormSheet), findsOneWidget);
    await _press(tester, LogicalKeyboardKey.escape);
    expect(_key('trip-sheet'), findsNothing);
  });

  testWidgets(
    'a tap reveals the full store and day at 200%, with no locked data',
    (tester) async {
      await pumpHistory(
        tester,
        flags: _flags,
        premium: false,
        locale: const Locale('en'),
        size: _small,
        textScale: 2,
        pixelRatio: 2,
        trips: [
          trip(
            2026,
            11,
            12,
            id: 'market',
            storeName: 'Farmers’ market at Southbank',
            items: ['Spring onions', 'Tomatoes on the vine'],
          ),
          trip(2026, 10, 15, id: 'old'),
        ],
      );
      const today = 'log-day-2026-11-12';
      expect(tester.getSemantics(_key(today)).label, contains('Today'));
      await _tap(tester, today);
      expect(_key('log-day-clear').hitTestable(), findsOneWidget);
      final entry = _key('log-trip-market');
      expect(entry.hitTestable(), findsOneWidget);
      expect(
        tester
            .getSemantics(
              find.descendant(of: entry, matching: find.byType(TextButton)),
            )
            .label,
        contains('Farmers’ market at Southbank'),
      );
      await _tap(tester, 'log-day-clear');
      await _tap(tester, 'log-month-previous');
      final locked = _key('log-day-2026-10-15');
      expect(tester.getSemantics(locked).flagsCollection.isButton, isFalse);
      expect(tester.getSemantics(locked).label, contains('Premium'));
      expect(_key('log-dot-2026-10-15-0'), findsNothing);
      await _tap(tester, 'log-view-toggle');
      expect(_key('log-stores'), findsOneWidget);
      expect(_key('log-trip-old'), findsNothing);
    },
  );

  testWidgets(
    'load, retry, store validation and a lost answer keep the entry',
    (tester) async {
      final trips = FakeTrips()..fail = true;
      final cache = emptyCache();
      await cache.saveListTheme('berry');
      await pumpHistory(
        tester,
        cache: cache,
        server: trips,
        stores: const [_store],
        flags: _flags,
        size: _small,
        textScale: 2,
        brightness: Brightness.dark,
        settle: false,
      );
      expect(_key('log-loading'), findsOneWidget);
      await tester.pumpAndSettle();
      trips.fail = false;
      await _tap(tester, 'log-retry');
      await _tap(tester, 'log-empty-add');
      expect(
        marketPalette(tester.element(_key('trip-sheet'))),
        MarketPalette.berry,
      );
      final name = _key('trip-item-name-0');
      await tester.ensureVisible(name);
      await tester.enterText(name, 'Frühlingszwiebeln');
      await tester.pumpAndSettle();
      await _tap(tester, 'trip-save');
      expect(_key('trip-store-missing').hitTestable(), findsOneWidget);
      _focused(tester, 'trip-store-market');
      expect(trips.saved, isEmpty);
      await _press(tester, LogicalKeyboardKey.space);
      expect(_key('trip-store-missing'), findsNothing);
      await _tap(tester, 'trip-day-yesterday');
      final quantity = _key('trip-item-quantity-0');
      await tester.ensureVisible(quantity);
      await tester.enterText(quantity, '2 Bund');
      tester.view.viewInsets = const FakeViewPadding(bottom: 230);
      await tester.pumpAndSettle();
      expect(
        tester.getBottomLeft(quantity).dy,
        lessThanOrEqualTo(_small.height - 230),
      );
      tester.view.resetViewInsets();
      await tester.pumpAndSettle();
      trips.loseAnswer = true;
      await _tap(tester, 'trip-save');
      expect(_key('trip-failure').hitTestable(), findsOneWidget);
      await _tap(tester, 'trip-save');
      expect(trips.saved.last.id, trips.saved.first.id);
      expect(trips.rows.length, 1);
      final saved = trips.rows.values.single;
      expect(saved.storeId, _store.id);
      expect(saved.day, DateTime(2026, 11, 11));
      expect(
        saved.items.single,
        const TripItem(name: 'Frühlingszwiebeln', quantity: '2 Bund'),
      );
    },
  );

  for (final size in const [_small, Size(840, 600)]) {
    testWidgets(
      'calendar and typed dates restore focus, deletion confirms at $size',
      (tester) async {
        final history = await pumpHistory(
          tester,
          flags: _flags,
          size: size,
          textScale: 2,
          trips: [trip(2026, 11, 12, id: 'one')],
        );
        await _tap(tester, 'log-day-2026-11-12');
        await _tap(tester, 'log-trip-one');
        const other = 'trip-day-other';
        await _tap(tester, other);
        expect(find.byType(CalendarDatePicker), findsOneWidget);
        final day = find.descendant(
          of: find.byType(CalendarDatePicker),
          matching: find.text('10'),
        );
        expect(day.hitTestable(), findsOneWidget);
        expect(MediaQuery.textScalerOf(tester.element(day)).scale(13), 26);
        await tester.tap(day);
        await tester.pumpAndSettle();
        await _tap(tester, 'trip-date-cancel');
        expect(
          tester
              .getSemantics(_key('trip-day-today'))
              .flagsCollection
              .isSelected,
          Tristate.isTrue,
        );
        _focused(tester, other);
        await _press(tester, LogicalKeyboardKey.enter);
        await _tap(tester, 'trip-date-mode');
        final input = find.descendant(
          of: find.byType(InputDatePickerFormField),
          matching: find.byType(TextField),
        );
        await tester.enterText(input, '13.11.2026');
        tester.view.viewInsets = const FakeViewPadding(bottom: 230);
        await tester.pumpAndSettle();
        expect(
          tester.widget<TextField>(input).controller?.text,
          '13.11.2026',
          reason:
              'Changing keyboard insets must not restore the last saved date.',
        );
        await _tap(tester, 'trip-date-ok');
        expect(input, findsOneWidget, reason: 'after today');
        final error = MaterialLocalizations.of(tester.element(input))
            .dateOutOfRangeLabel;
        expect(find.text(error).hitTestable(), findsOneWidget);
        tester.view.resetViewInsets();
        await tester.pumpAndSettle();
        await tester.enterText(input, '10.11.2025');
        await _tap(tester, 'trip-date-ok');
        _focused(tester, other);
        expect(
          tester.getSemantics(_key(other)).getSemanticsData().label,
          contains('2025'),
        );
        await _tap(tester, 'trip-delete');
        expect(find.byType(MarketDecision), findsOneWidget);
        await _press(tester, LogicalKeyboardKey.escape);
        expect(history.trips.deleted, isEmpty);
        await _tap(tester, 'trip-save');
        expect(history.trips.saved.single.day, DateTime(2025, 11, 10));
      },
    );
  }
  testWidgets('a session opens its nested summary and back restores History', (
    tester,
  ) async {
    final controller = VisibilityDetectorController.instance;
    final before = controller.updateInterval;
    controller.updateInterval = Duration.zero;
    addTearDown(() => controller.updateInterval = before);
    final date = DateTime(2026, 11, 12);
    final shop = await pumpList(
      tester,
      size: const Size(920, 720),
      flags: const {..._flags, tripModeFlag},
      logged: [
        Trip(
          id: 'one',
          day: date,
          items: const [TripItem(name: 'Brot')],
          createdAt: date,
          sessionId: 'done',
        ),
      ],
    );
    shop.sessions.fetched['done'] = FinishedTrip(
      id: 'done',
      householdId: 'home',
      startedAt: date,
      endedAt: date.add(const Duration(minutes: 10)),
      active: const Duration(minutes: 10),
      end: TripEnd.user,
      source: TripSource.ask,
      currency: 'EUR',
      lines: const [
        TripLine(key: 'b', name: 'Brot', planned: true, bought: true),
      ],
      bought: 1,
      day: date,
    );
    shop.router.go(historyPath);
    await tester.pumpAndSettle();
    expect(find.byType(MarketSign), findsWidgets);
    await _tap(tester, 'log-trip-one');
    expect(
      shop.router.routeInformationProvider.value.uri.path,
      historyTripPath('done'),
    );
    expect(_key('trip-sheet'), findsNothing);
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    expect(shop.router.state.uri.path, historyPath);
    expect(_key('log-journal'), findsOneWidget);
  });
}
