import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/market_preference.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_feedback.dart';
import 'package:family_groceries/list/list_cubit.dart';
import 'package:family_groceries/list/list_repository.dart';
import 'package:family_groceries/list/list_screen.dart';
import 'package:family_groceries/list/list_view/item_row.dart';
import 'package:family_groceries/list/model.dart';
import 'package:family_groceries/list/sync_indicator.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:family_groceries/shell/router.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:visibility_detector/visibility_detector.dart';

import '../design/market_fixture.dart';
import '../more/more_harness.dart';
import 'fake_repository.dart';
import 'item_targets.dart';
import 'list_preview.dart';

Finder _key(String name) => find.byKey(ValueKey(name));

Finder _row(String name) =>
    find.byWidgetPredicate((w) => w is ItemRow && w.item.name == name);

ListCubit _cubit(WidgetTester tester) =>
    tester.element(find.byType(ShoppingList)).read<ListCubit>();

final _oil = checkboxForItem('Olive oil');
final _undo = find.byType(SnackBarAction);
final _status = _key('sync-indicator');
final _recent = _key('recently-used');

void _expectClear(WidgetTester tester, String first) {
  expect(
    tester.getRect(_status).bottom + 8,
    lessThanOrEqualTo(tester.getRect(_row(first)).top),
  );
  expect(checkboxForItem(first).hitTestable(), findsOneWidget);
}

List<double> _bounds(WidgetTester tester, Finder target) {
  final rect = tester.getRect(target);
  expect(rect.shortestSide, greaterThanOrEqualTo(48));
  expect(target.hitTestable(), findsOneWidget);
  return [rect.left, rect.top - 47, rect.width, rect.height];
}

Future<void> _film(
  WidgetTester tester,
  String id,
  String action,
  int frames,
) async {
  if (Platform.environment['SCREENSHOT_DIR'] == null ||
      Platform.environment['MARKET_FILM'] != id) {
    return;
  }
  await tester.pump();
  for (var i = 0; i < frames; i++) {
    await shoot('feedback-motion-$action-$i');
    await tester.pump(const Duration(microseconds: 33333));
  }
}

void _groceries(FakeRepository repo, {bool de = false}) {
  repo
    ..lists = [
      HouseholdList(
        id: 'main',
        name: de ? 'Einkauf' : 'Groceries',
        position: 1,
      ),
    ]
    ..stores = [Store(id: 'lidl', name: de ? 'Markt' : 'Market', sortOrder: 10)]
    ..rows.clear();
  for (final (name, note) in [
    (de ? 'Brot' : 'Bread', de ? 'Sauerteig' : 'Sourdough'),
    (de ? 'Olivenöl' : 'Olive oil', de ? 'Nativ extra' : 'Extra virgin'),
    (de ? 'Hafermilch' : 'Oat milk', de ? 'Ungesüßt' : 'Unsweetened'),
    (de ? 'Salz' : 'Salt', null),
    (de ? 'Bananen' : 'Bananas', de ? 'Zwei reif' : 'Two ripe'),
    (de ? 'Eier' : 'Eggs', null),
    (de ? 'Zahnpasta' : 'Toothpaste', null),
  ]) {
    repo.remoteAdd(
      name,
      quantity: switch (name) {
        'Bananas' || 'Bananen' => '6',
        'Eggs' || 'Eier' => '12',
        _ => null,
      },
      properties: note,
      storeId: 'lidl',
    );
  }
}

Future<void> _offline(WidgetTester tester, FakeRepository repo) async {
  repo.online = false;
  repo.emitStatus!(ConnectionStatus.offline);
  await tester.pumpAndSettle();
  expect(_cubit(tester).state.trouble, SyncTrouble.offline);
}

Future<void> _failed(WidgetTester tester, FakeRepository repo) async {
  repo.fetchTrouble = true;
  final list = _cubit(tester);
  unawaited(list.resync());
  await tester.pump();
  for (var i = 0; i < 40 && list.state.trouble == null; i++) {
    await tester.pump(const Duration(milliseconds: 250));
  }
  await tester.pumpAndSettle();
  expect(list.state.trouble, SyncTrouble.failing);
}

Future<void> _recover(WidgetTester tester, FakeRepository repo) async {
  repo
    ..online = true
    ..fetchTrouble = false;
  repo.emitStatus!(ConnectionStatus.online);
  await tester.pump(const Duration(seconds: 4));
  await tester.pumpAndSettle();
  expect(_cubit(tester).state.trouble, isNull);
}

void main() {
  setUpAll(loadListFonts);
  setUpAll(fakeSupabase);
  final fixture = ListPreview();

  Future<FakeRepository> shop(
    WidgetTester tester, {
    MarketPalette palette = MarketPalette.pickle,
    Brightness brightness = Brightness.light,
    bool de = false,
    double scale = 1,
    double keyboard = 0,
    InHousehold? membership,
    String? longName,
    Size size = const Size(358, 780),
  }) async {
    final preference = MarketPreference(PaletteCache(name: palette.name));
    addTearDown(preference.close);
    await fixture.pumpList(
      tester,
      recordingProducts: const ['Tee'],
      market: true,
      returning: true,
      session: signedIn(membership: membership),
      preference: preference,
      previewFlags: Flags(
        forced: {
          ...marketFlags,
          inputStableRowsFlag,
          if (membership == null) listDeclutterFlag,
          hideCategoriesFlag,
          recentlyUsedOpenFlag,
        },
      ),
      size: size,
      keyboard: keyboard,
      brightness: brightness,
      locale: Locale(de ? 'de' : 'en'),
      textScale: scale,
      seed: (repo) {
        _groceries(repo, de: de);
        if (longName != null) {
          repo
            ..rows.clear()
            ..remoteAdd(longName, storeId: 'lidl');
        }
      },
    );
    fixture.repo.emitStatus!(ConnectionStatus.online);
    await tester.pumpAndSettle();
    return fixture.repo;
  }

  for (final (scale, members, otherMembers, detail) in [
    (1.0, 2, 1, '2 people'),
    (2.0, 2, 1, '2 people'),
    (2.0, 1, 2, 'Only you'),
    (2.0, 2, 2, 'MAIN'),
  ]) {
    testWidgets('Market keeps same-name lists distinct at $scale · $detail', (
      tester,
    ) async {
      final current = Household(
        id: 'home',
        listId: 'main',
        name: 'Groceries',
        memberCount: members,
      );
      final other = Household(
        id: 'away',
        listId: 'b',
        name: 'Groceries',
        memberCount: otherMembers,
      );
      final id = 'shared-$members-$otherMembers-$scale';
      final repo = await shop(
        tester,
        membership: InHousehold('peter', current, [current, other]),
        scale: scale,
        size: const Size(320, 720),
      );
      final switcher = _key('list-switcher');
      void check() {
        expect(switcher.hitTestable(), findsOneWidget);
        expect(tester.getSemantics(switcher).label, 'Groceries · $detail');
        expect(tester.getSemantics(switcher).hint, 'Switch list');
        expect(
          find.descendant(of: switcher, matching: find.text(detail)),
          findsOneWidget,
        );
        expect(
          find.descendant(of: switcher, matching: find.text('Groceries')),
          findsOneWidget,
        );
        expect(_key('list-edit').hitTestable(), findsOneWidget);
      }

      await shoot('feedback-$id');
      check();
      await _offline(tester, repo);
      await tester.pump(const Duration(seconds: 4));
      await tester.pumpAndSettle();
      await shoot('feedback-$id-offline');
      check();
      expect(_status.hitTestable(), findsOneWidget);
    });
  }

  for (final palette in MarketPalette.values) {
    for (final mode in Brightness.values) {
      final id = '${palette.name}-${mode.name}';
      testWidgets('Undo now or put it back later · $id', (tester) async {
        final repo = await shop(tester, palette: palette, brightness: mode);
        final item = repo.rows.values.singleWhere((i) => i.name == 'Olive oil');
        final original = tester.getRect(_oil);
        final targets = {'oil': _bounds(tester, _oil)};
        await shoot('feedback-$id-list');
        await tester.tap(_oil);
        await _film(tester, id, 'tick', 23);
        await tester.pumpAndSettle();
        expect(_oil, findsNothing);
        expect(find.text('Ticked: Olive oil'), findsOneWidget);
        final used = _key('used-${item.id}');
        expect(used.hitTestable(), findsOneWidget);
        targets['undo'] = _bounds(tester, _undo);
        final action = tester.widget<SnackBarAction>(_undo);
        expect(action.backgroundColor, palette.of(mode).selection);
        expect(action.textColor, palette.of(mode).onSelection);
        expect(action.disabledBackgroundColor, action.backgroundColor);
        expect(action.disabledTextColor, action.textColor);
        await shoot('feedback-$id-ticked');
        await tester.tap(_undo);
        await _film(tester, id, 'return', 14);
        await tester.pumpAndSettle();
        expect(tester.getRect(_oil), original);
        expect(repo.rows[item.id]?.status, ItemStatus.active);
        await tester.tap(_oil);
        await tester.pumpAndSettle();
        await tester.pump(const Duration(seconds: 4));
        await _film(tester, id, 'expire', 10);
        await tester.pumpAndSettle();
        expect(_undo, findsNothing);
        final heading = find.descendant(
          of: _recent,
          matching: find.byType(ListTile),
        );
        targets['recent'] = _bounds(tester, heading);
        targets['used'] = _bounds(tester, used);
        await shoot('feedback-$id-recent');
        await tester.tap(heading);
        await tester.pumpAndSettle();
        expect(used, findsNothing);
        await shoot('feedback-$id-closed');
        await tester.tap(heading);
        await tester.pumpAndSettle();
        expect(_bounds(tester, used), targets['used']);
        await tester.tap(used);
        await _film(tester, id, 'restore', 12);
        await tester.pumpAndSettle();
        expect(_oil.hitTestable(), findsOneWidget);
        expect(_recent, findsNothing);
        expect(repo.rows[item.id]?.status, ItemStatus.active);
        await shoot('feedback-$id-restored');
        if (Platform.environment['SCREENSHOT_DIR'] case final dir?) {
          File('$dir/feedback-$id.json').writeAsStringSync(jsonEncode(targets));
        }
      });
    }
  }

  for (final palette in MarketPalette.values) {
    for (final mode in Brightness.values) {
      final theme = '${palette.name}-${mode.name}';
      testWidgets('Check off and undo offline, then reconnect · $theme', (
        tester,
      ) async {
        final repo = await shop(tester, palette: palette, brightness: mode);
        final list = _cubit(tester);
        final original = tester.getRect(_oil);
        final id = repo.rows.values
            .singleWhere((i) => i.name == 'Olive oil')
            .id;
        await _offline(tester, repo);
        final offlineOil = _bounds(tester, _oil);
        _expectClear(tester, 'Bread');
        expect(find.text('Offline'), findsOneWidget);
        expect(
          find.bySemanticsLabel('Offline. We’ll sync when you’re back online.'),
          findsOneWidget,
        );
        await shoot('feedback-$theme-offline');
        await tester.tap(_oil);
        await tester.pumpAndSettle();
        expect(list.state.pending, hasLength(1));
        expect(repo.rows[id]?.status, ItemStatus.active);
        expect(
          find.bySemanticsLabel('Offline. Saved on this device.'),
          findsOneWidget,
        );
        final card = _bounds(tester, _status);
        await shoot('feedback-$theme-queued');
        await tester.pump(SyncIndicator.peek);
        await tester.pumpAndSettle();
        expect(_key('sync-pill'), findsOneWidget);
        expect(find.text('Offline'), findsOneWidget);
        expect(tester.getSize(_status).height, greaterThanOrEqualTo(48));
        expect(
          tester.getRect(_status).right,
          lessThan(tester.getRect(_key('list-edit')).left),
        );
        if (Platform.environment['SCREENSHOT_DIR'] case final dir?) {
          File('$dir/feedback-$theme-sync.json').writeAsStringSync(
            jsonEncode({
              'offline': card,
              'offlineOil': offlineOil,
              'folded': _bounds(tester, _status),
            }),
          );
        }
        await shoot('feedback-$theme-folded');
        await tester.tap(_undo);
        await tester.pumpAndSettle();
        expect(list.state.pending, hasLength(2));
        await shoot('feedback-$theme-offlineUndo');
        expect(tester.getRect(_oil), original);
        await tester.tap(_status);
        await tester.pumpAndSettle();
        expect(_key('sync-card'), findsOneWidget);
        await _recover(tester, repo);
        expect(list.state.pending, isEmpty);
        expect(repo.rows[id]?.status, ItemStatus.active);
        expect(_status, findsNothing);
      });

      testWidgets('Retry resends a pending check-off once · $theme', (
        tester,
      ) async {
        final repo = await shop(tester, palette: palette, brightness: mode);
        final list = _cubit(tester);
        final id = repo.rows.values
            .singleWhere((i) => i.name == 'Olive oil')
            .id;
        repo.sendTrouble = true;
        await tester.tap(_oil);
        await tester.pumpAndSettle();
        expect(list.state.pending, hasLength(1));
        expect(_status, findsNothing, reason: 'Give automatic retry a chance');
        await tester.pump(const Duration(seconds: 3));
        await tester.pumpAndSettle();
        expect(list.state.trouble, SyncTrouble.failing);
        expect(repo.rows[id]?.status, ItemStatus.active);
        expect(
          find.bySemanticsLabel('Sync paused. Saved on this device.'),
          findsOneWidget,
        );
        await tester.pump(const Duration(milliseconds: 1100));
        await tester.pumpAndSettle();
        if (Platform.environment['SCREENSHOT_DIR'] case final dir?) {
          File('$dir/feedback-$theme-retry.json')
              .writeAsStringSync(jsonEncode(_bounds(tester, _status)));
        }
        await shoot('feedback-$theme-failing');
        repo
          ..sendTrouble = false
          ..gate = Completer<void>();
        await tester.tap(_status);
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 100));
        expect(find.bySemanticsLabel('Trying again'), findsOneWidget);
        await shoot('feedback-$theme-retry');
        await tester.tap(_status);
        repo.gate!.complete();
        await tester.pumpAndSettle();
        expect(_status, findsNothing);
        expect(list.state.pending, isEmpty);
        expect(repo.rows[id]?.status, ItemStatus.bought);
        expect(repo.sent.whereType<SetStatus>(), hasLength(1));
        await shoot('feedback-$theme-recovered');
      });

      testWidgets('An immediate refusal stays readable and tappable · $theme', (
        tester,
      ) async {
        final repo = await shop(tester, palette: palette, brightness: mode);
        final before = tester.getRect(_oil);
        repo.reject = true;
        await tester.tap(_oil);
        await tester.pumpAndSettle();
        expect(tester.getRect(_oil), before);
        expect(_oil.hitTestable(), findsOneWidget);
        expect(
          find.text('Couldn’t save changes to Olive oil.'),
          findsOneWidget,
        );
        expect(
          tester.widget<SnackBar>(find.byType(SnackBar)).backgroundColor,
          palette.of(mode).field,
        );
        expect(_undo, findsNothing);
        expect(_status, findsNothing);
        expect(_cubit(tester).state.pending, isEmpty);
        await shoot('feedback-$theme-refused');
      });
    }
  }

  testWidgets('A partner putting the item back retires my Undo', (
    tester,
  ) async {
    final repo = await shop(tester, palette: MarketPalette.lemon);
    final item = repo.rows.values.singleWhere((i) => i.name == 'Olive oil');
    await tester.tap(_oil);
    await tester.pumpAndSettle();
    expect(_undo, findsOneWidget);
    // A delayed update from before the tick must not remove Undo.
    repo.emitItem!(item);
    await tester.pumpAndSettle();
    expect(_undo, findsOneWidget);
    final restored = Item.fromJson({
      ...item.copyWith(properties: () => 'Mild').toJson(),
      'updated_at': repo.rows[item.id]!.updatedAt
          .add(const Duration(seconds: 1))
          .toIso8601String(),
    });
    repo.rows[item.id] = restored;
    repo.emitItem!(restored);
    await tester.pumpAndSettle();
    expect(_undo, findsNothing);
    expect(_oil.hitTestable(), findsOneWidget);
    expect(find.text('Mild'), findsOneWidget);
    expect(
      repo.sent,
      hasLength(1),
      reason: 'No second restore from this phone',
    );
    await shoot('feedback-partner');
  });

  testWidgets('A partner addition and a network change have separate space', (
    tester,
  ) async {
    final detector = VisibilityDetectorController.instance;
    final previous = detector.updateInterval;
    detector.updateInterval = Duration.zero;
    addTearDown(() => detector.updateInterval = previous);
    final repo = await shop(tester, size: const Size(320, 660), de: true);
    repo.emitItem!(repo.remoteAdd('Tee', storeId: 'lidl'));
    await tester.pumpAndSettle();
    final partner = _key('list-status');
    expect(partner, findsOneWidget);
    await _offline(tester, repo);
    await shoot('feedback-partner-offline');
    expect(tester.getRect(partner).overlaps(tester.getRect(_status)), isFalse);
    expect(
      tester.getRect(partner).bottom,
      lessThan(tester.getRect(_row('Brot')).top),
    );
    _expectClear(tester, 'Brot');
    await _recover(tester, repo);
  });

  testWidgets('Scrolling folds the control and leaves the list interactive', (
    tester,
  ) async {
    final repo = await shop(tester, size: const Size(358, 568));
    await _offline(tester, repo);
    await tester.dragFrom(const Offset(160, 345), const Offset(0, -138));
    await tester.pumpAndSettle();
    expect(_key('sync-pill'), findsOneWidget);
    expect(_status.hitTestable(), findsOneWidget);
    await tester.tap(_status);
    await tester.pumpAndSettle();
    expect(_key('sync-card'), findsOneWidget);
    await tester.drag(_status, const Offset(0, -75));
    await tester.pumpAndSettle();
    expect(_key('sync-pill'), findsOneWidget);
    await _recover(tester, repo);
    expect(checkboxForItem('Salt').hitTestable(), findsOneWidget);
  });

  testWidgets('The last restore retires its action before the fade ends', (
    tester,
  ) async {
    final repo = await shop(tester);
    final item = repo.rows.values.singleWhere((i) => i.name == 'Olive oil');
    await tester.tap(_oil);
    await tester.pumpAndSettle();
    final used = _key('used-${item.id}');
    final restore = find.semantics.byLabel(
      'Olive oil\nExtra virgin\nBack on the list',
    );
    expect(restore, findsOneWidget);
    await tester.tap(used);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 60));
    expect(used.hitTestable(), findsNothing);
    expect(restore, findsNothing);
    await tester.pumpAndSettle();
    expect(_oil.hitTestable(), findsOneWidget);
    expect(_recent, findsNothing);
    expect(_undo, findsNothing);
    expect(repo.sent, hasLength(2));
  });

  testWidgets('Undo keeps a full touch target with desktop density', (
    tester,
  ) async {
    await shop(tester, size: const Size(412, 840));
    await tester.tap(_oil);
    await tester.pumpAndSettle();
    final rect = tester.getRect(_undo);
    expect(rect.shortestSide, greaterThanOrEqualTo(48));
    await tester.tapAt(rect.topCenter + const Offset(0, 1));
    await tester.pumpAndSettle();
    expect(_oil.hitTestable(), findsOneWidget);
    expect(_undo, findsNothing);
  }, variant: TargetPlatformVariant.desktop());

  testWidgets('A wide keyboard and reduced motion keep status actionable', (
    tester,
  ) async {
    tester.binding.platformDispatcher.accessibilityFeaturesTestValue =
        const FakeAccessibilityFeatures(disableAnimations: true);
    addTearDown(
      tester.binding.platformDispatcher.clearAccessibilityFeaturesTestValue,
    );
    final repo = await shop(
      tester,
      size: const Size(1024, 780),
      palette: MarketPalette.tomato,
      brightness: Brightness.dark,
    );
    final list = _cubit(tester);
    repo.gate = Completer<void>();
    await tester.tap(_oil);
    await tester.pumpAndSettle();
    await tester.pump(const Duration(seconds: 1));
    await tester.pumpAndSettle();
    expect(list.state.pending, isNotEmpty);
    expect(_status, findsNothing);
    repo.gate!.complete();
    await tester.pumpAndSettle();
    await tester.tap(_undo);
    await tester.pumpAndSettle();
    expect(_oil.hitTestable(), findsOneWidget);
    await _offline(tester, repo);
    await tester.pump(SyncIndicator.peek);
    await tester.pumpAndSettle();
    expect(_key('sync-pill'), findsOneWidget);
    final focus = Focus.of(tester.element(_key('sync-pill')))..requestFocus();
    await tester.pumpAndSettle();
    expect(focus.hasPrimaryFocus, isTrue);
    await tester.sendKeyEvent(LogicalKeyboardKey.enter);
    await tester.pumpAndSettle();
    expect(_key('sync-card'), findsOneWidget);
    await shoot('feedback-keyboard');
    await _recover(tester, repo);
  });

  for (final scale in [2.0, 3.1]) {
    testWidgets('Check off at large type in Market · $scale', (tester) async {
      final repo = await shop(
        tester,
        palette: MarketPalette.berry,
        brightness: Brightness.dark,
        size: const Size(320, 660),
        de: true,
        scale: scale,
      );
      final oil = checkboxForItem('Olivenöl');
      await Scrollable.ensureVisible(tester.element(oil), alignment: 0.5);
      await tester.pumpAndSettle();
      await tester.tap(oil.hitTestable());
      await tester.pumpAndSettle();
      await shoot('feedback-ticked-de-$scale');
      await tester.tap(find.byType(SnackBarAction));
      await tester.pumpAndSettle();
      // Return to the top after scrolling to the last row at large type.
      Scrollable.of(tester.element(_row('Brot'))).position.jumpTo(0);
      await tester.pumpAndSettle();
      await _offline(tester, repo);
      _expectClear(tester, 'Brot');
      await shoot('feedback-offline-de-$scale');
      await tester.tap(_key('sync-indicator'));
      await tester.pumpAndSettle();
      expect(tester.getSize(_status).height, greaterThanOrEqualTo(48));
      expect(
        tester.getRect(_status).right,
        lessThan(tester.getRect(_key('list-edit')).left),
      );
      await shoot('feedback-pill-de-$scale');
      await _recover(tester, repo);
      await _failed(tester, repo);
      final card = tester.widget<MarketStatusText>(
        find.byType(MarketStatusText),
      );
      expect(card.detail, scale <= 2 ? 'Wir versuchen es weiter.' : null);
      expect(card.action, 'Nochmal');
      expect(
        find.bySemanticsLabel('Sync pausiert. Wir versuchen es weiter.'),
        findsOneWidget,
      );
      _expectClear(tester, 'Brot');
      await shoot('feedback-failed-de-$scale');
      await _recover(tester, repo);
    });
  }

  testWidgets('Long names leave a reachable action on a small phone', (
    tester,
  ) async {
    const name =
        'Olivenöl aus Kalamata, kalt gepresst, in der kleinen Flasche '
        'mit dem grünen Etikett';
    await shop(
      tester,
      de: true,
      longName: name,
      scale: 3.1,
      size: const Size(320, 568),
    );
    // At 310% the name is taller than the viewport. Bring the centre of
    // its leading control clear of the field before activating it.
    await tester.dragFrom(const Offset(160, 360), const Offset(0, -180));
    await tester.pumpAndSettle();
    await tester.tap(checkboxForItem(name));
    await tester.pumpAndSettle();
    expect(_undo.hitTestable(), findsOneWidget);
    expect(find.bySemanticsLabel('Abgehakt: $name'), findsOneWidget);
    await shoot(
      'feedback-long',
      withNotes: const {name: 'Olivenöl aus Kalamata'},
    );
    await tester.tap(_undo);
    await tester.pumpAndSettle();
    expect(tester.getSize(checkboxForItem(name)).height, greaterThan(48));
  });

  for (final de in [true, false]) {
    testWidgets('Undo inside Suggestions leaves the next query intact · $de', (
      tester,
    ) async {
      await shop(tester, de: de, keyboard: 282, scale: de ? 2 : 1);
      final name = de ? 'Olivenöl' : 'Olive oil';
      final field = _key('add-item-field');
      await tester.tap(field);
      await tester.pumpAndSettle();
      await tester.enterText(field, name);
      await tester.pumpAndSettle();
      final inSheet = find.descendant(
        of: _key('add-suggestions'),
        matching: _row(name),
      );
      final top = tester.getRect(_key('add-sheet-grabber'));
      await tester.tap(itemCheckbox(inSheet));
      await tester.pumpAndSettle();
      final undo = _key('undo-match-tick');
      expect(undo.hitTestable(), findsOneWidget);
      expect(tester.getRect(undo).bottom, lessThan(tester.getRect(field).top));
      expect(tester.getSize(undo).height, greaterThanOrEqualTo(48));
      final label = tester.widget<Text>(
        find.descendant(of: undo, matching: find.byType(Text)),
      );
      expect(label.overflow, isNot(TextOverflow.ellipsis));
      expect(_undo, findsNothing);
      await shoot('feedback-match-${de ? 'de' : 'en'}');
      await tester.enterText(field, 'Ban');
      await tester.pumpAndSettle();
      await tester.tap(undo);
      await tester.pumpAndSettle();
      expect(tester.widget<TextField>(field).controller!.text, 'Ban');
      expect(tester.getRect(_key('add-sheet-grabber')), top);
      expect(
        _cubit(tester).state.items.values
            .singleWhere((i) => i.name == name)
            .status,
        ItemStatus.active,
      );
    });
  }

  testWidgets('A refused tick restores the item and replaces Undo', (
    tester,
  ) async {
    final more = await pumpMore(
      tester,
      location: listPath,
      routes: listTabRoutes(),
      flags: const {...marketFlags, listDeclutterFlag, hideCategoriesFlag},
      size: const Size(358, 780),
      seed: (repo) => _groceries(repo, de: true),
    );
    more.repo.reject = true;
    await tester.tap(checkboxForItem('Olivenöl'));
    await tester.pumpAndSettle();
    expect(find.byType(SnackBarAction), findsNothing);
    expect(_row('Olivenöl'), findsOneWidget);
    expect(
      find.text('Änderung an „Olivenöl“ nicht gespeichert.'),
      findsOneWidget,
    );
    expect(tester.getSize(_row('Olivenöl')).height, greaterThanOrEqualTo(48));
    expect(checkboxForItem('Olivenöl').hitTestable(), findsOneWidget);
    await tester.tap(checkboxForItem('Olivenöl'));
    await tester.pumpAndSettle();
    expect(_row('Olivenöl'), findsNothing);
    expect(find.byType(SnackBarAction), findsOneWidget);
  });
}
