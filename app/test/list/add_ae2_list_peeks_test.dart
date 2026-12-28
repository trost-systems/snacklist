import 'dart:io';

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/market_preference.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/list/add_sheet/add_sheet_cubit.dart';
import 'package:family_groceries/list/add_sheet/suggestion.dart';
import 'package:family_groceries/list/list_cubit.dart';
import 'package:family_groceries/list/list_view/item_row.dart';
import 'package:family_groceries/list/model.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:visibility_detector/visibility_detector.dart';

import '../design/market_fixture.dart';
import 'fake_repository.dart';
import 'item_targets.dart';
import 'list_preview.dart';

/// Review screenshots, only when it is set:
///   SCREENSHOT_DIR=/tmp/490 flutter test --update-goldens \
///     test/list/add_ae2_list_peeks_test.dart

final _screenshots = Platform.environment['SCREENSHOT_DIR'];
void main() {
  final fixture = ListPreview();
  final pumpList = fixture.pumpList;
  setUpAll(loadListFonts);
  const phone = Size(390, 844);
  Finder key(String key) => find.byKey(ValueKey(key));
  Finder field() => key('add-item-field');
  Finder rowOf(String name) =>
      find.byWidgetPredicate((w) => w is ItemRow && w.item.name == name);
  Finder suggestionFor(String name) => key('suggestion-${foldName(name)}||');

  AddSheetCubit sheetCubit(WidgetTester tester) =>
      tester.element(field()).read<AddSheetCubit>();
  List<Item> active(WidgetTester tester, String name) => [
    for (final item
        in tester.element(field()).read<ListCubit>().state.items.values)
      if (item.name == name && item.status == ItemStatus.active) item,
  ];
  Future<void> open(WidgetTester tester) async {
    await tester.tap(field());
    await tester.pumpAndSettle();
  }

  Future<void> type(WidgetTester tester, String text) async {
    await tester.enterText(field(), text);
    await tester.pumpAndSettle();
  }

  Future<void> add(WidgetTester tester, String name) async {
    await type(tester, name);
    await tester.tap(suggestionFor(name));
    await tester.pumpAndSettle();
  }

  Future<void> enter(WidgetTester tester) async {
    await tester.testTextInput.receiveAction(TextInputAction.send);
    await tester.pumpAndSettle();
  }

  Rect band(WidgetTester tester) => Rect.fromLTRB(
    0,
    tester.getRect(key('list-header')).bottom,
    phone.width,
    tester.getRect(key('add-sheet-surface')).top,
  );

  void expectInBand(WidgetTester tester, String name) {
    final row = tester.getRect(rowOf(name));
    final room = band(tester);
    expect(row.top, greaterThanOrEqualTo(room.top - 0.5), reason: name);
    expect(row.bottom, lessThanOrEqualTo(room.bottom + 0.5), reason: name);
  }

  group('Market full-height suggestions', () {
    Finder saved() => find.descendant(
      of: key('add-suggestions'),
      matching: find.byType(ItemRow),
    );
    Finder close() => key('add-sheet-grabber');
    Finder surface() => key('add-sheet-surface');

    // Sample the real sheet and check-off transitions only for the studio.
    // No fabricated keyboard or mock animation is added to the capture.
    Future<void> frames(WidgetTester tester, String id, String stage) async {
      if (_screenshots == null || Platform.environment['MARKET_FILM'] != id) {
        return;
      }
      await tester.pump();
      // Finish the collapse and the subsequent Undo notice before holding.
      final end = stage == 'tick' ? 36 : 16;
      for (var i = 0; i <= end; i++) {
        await shoot('motion-$id-$stage-${i.toString().padLeft(2, '0')}');
        await tester.pump(const Duration(microseconds: 33333));
      }
    }

    testWidgets('a live change of palette keeps the current query', (
      tester,
    ) async {
      final flags = Flags();
      final preference = MarketPreference(PaletteCache());
      addTearDown(preference.close);
      await pumpList(tester, previewFlags: flags, preference: preference);
      await open(tester);
      await type(tester, 'Mil');
      final cubit = sheetCubit(tester);
      await preference.pick(MarketPalette.lemon);
      await tester.pumpAndSettle();
      expect(
        tester.widget<MarketHeader>(find.byType(MarketHeader)).palette,
        MarketPalette.lemon,
      );
      expect(sheetCubit(tester), same(cubit));
      expect(cubit.state.text, 'Mil');
      expect(MarketScope.maybeOf(tester.element(field())), MarketPalette.lemon);
      expect(tester.widget<TextField>(field()).focusNode!.hasFocus, isTrue);
    });

    for (final mode in Brightness.values) {
      testWidgets('empty list keeps the ${mode.name} signature and the input', (
        tester,
      ) async {
        await pumpList(
          tester,
          size: const Size(358, 780),
          locale: const Locale('en'),
          brightness: mode,
          session: signedIn(),
          returning: true,
          seed: (repo) {
            repo
              ..lists = const [
                HouseholdList(id: 'groceries', name: 'Groceries', position: 1),
              ]
              ..rows.clear();
          },
        );
        expect(find.byType(MarketSignature), findsOneWidget);
        await shoot('empty-${mode.name}');
        await open(tester);
        expect(find.byType(MarketHeader), findsOneWidget);
      });
    }
    void lastDrop(FakeRepository r) {
      r
        ..stores = const [
          Store(id: 'lidl', name: 'Market', sortOrder: 10),
          Store(id: 'dm', name: 'Pharmacy', sortOrder: 20),
        ]
        ..lists = const [
          HouseholdList(id: 'groceries', name: 'Groceries', position: 1),
        ]
        ..rows.clear()
        ..remoteAdd(
          'Bananas',
          storeId: 'lidl',
          quantity: '4',
          categoryId: 'produce',
        )
        ..remoteAdd('Bread', storeId: 'lidl', properties: 'Sourdough')
        ..remoteAdd(
          'Oat milk',
          storeId: 'lidl',
          properties: 'Unsweetened',
          categoryId: 'chilled',
        )
        ..remoteAdd(
          'Eggs',
          storeId: 'lidl',
          quantity: '6',
          categoryId: 'chilled',
        )
        ..remoteAdd('Toothpaste', storeId: 'dm', properties: 'Mint');
      r.suggestions['oli'] = const [
        Suggestion(SuggestionSource.typed, ParsedEntry(name: 'oli')),
        Suggestion(
          SuggestionSource.history,
          ParsedEntry(
            name: 'Olive oil',
            properties: 'Extra virgin',
            storeId: 'lidl',
          ),
        ),
        Suggestion(
          SuggestionSource.history,
          ParsedEntry(name: 'Olives', properties: 'Pitted', storeId: 'lidl'),
        ),
        Suggestion(SuggestionSource.catalog, ParsedEntry(name: 'Olive bread')),
      ];
    }

    for (final (width, scale, name) in [
      (358.0, 1.0, 'Mia Brandt'),
      (320.0, 2.0, 'Mia Brandt-Schönefeld'),
    ]) {
      testWidgets('a partner addition at $width keeps the shop visible', (
        tester,
      ) async {
        final visibility = VisibilityDetectorController.instance;
        final previous = visibility.updateInterval;
        visibility.updateInterval = Duration.zero;
        addTearDown(() => visibility.updateInterval = previous);
        final choice = MarketPreference(PaletteCache(name: 'lemon'));
        addTearDown(choice.close);
        final german = scale > 1;
        await pumpList(
          tester,
          size: Size(width, 780),
          textScale: scale,
          locale: Locale(german ? 'de' : 'en'),
          brightness: Brightness.dark,
          preference: choice,
          session: signedIn(),
          returning: true,
          seed: (r) {
            lastDrop(r);
            r.members = [
              const Member(id: 'peter', displayName: 'Peter'),
              Member(id: 'lea', displayName: name),
            ];
          },
        );
        fixture.repo.emitItem!(
          fixture.repo.remoteAdd('Olive oil', quantity: '2', storeId: 'lidl'),
        );
        await tester.pumpAndSettle();
        await shoot('partner-${width.toInt()}');
        final status = key('list-status');
        expect(status, findsOneWidget);
        expect(find.byType(MarketCharacter), findsNothing);
        expect(find.bySemanticsLabel(RegExp(r'^Groceries$')), findsOneWidget);
        final edit = key('list-edit');
        expect(tester.getSize(edit).shortestSide, greaterThanOrEqualTo(48));
        expect(
          tester.getRect(status).right,
          lessThan(tester.getRect(edit).left),
        );
        expect(
          tester.getRect(status).bottom,
          lessThanOrEqualTo(tester.getRect(key('list-header')).bottom),
        );
        final message = german ? '1 neu von $name' : '1 new from $name';
        final subtitle = key('new-items-subtitle');
        final shown = tester.widget<Text>(subtitle);
        expect(shown.semanticsLabel ?? shown.data, message);
        if (german) {
          expect(shown.data, '1 neu');
          expect(find.bySemanticsLabel('Läden'), findsOneWidget);
          expect(
            tester.getSize(find.text('Pharmacy')).height,
            tester.getSize(find.text('Market')).height,
            reason: 'Give a store name the rule’s space before wrapping it.',
          );
        } else {
          expect(shown.data?.replaceAll('\n', ' '), message);
        }
        expect(tester.takeException(), isNull);
      });
    }

    for (final palette in MarketPalette.values) {
      for (final mode in Brightness.values) {
        final id = '${palette.name}-${mode.name}';
        testWidgets('Last drop · $id · add, adjust, check and restore', (
          tester,
        ) async {
          final choice = MarketPreference(PaletteCache(name: palette.name));
          addTearDown(choice.close);
          await pumpList(
            tester,
            size: const Size(358, 780),
            locale: const Locale('en'),
            brightness: mode,
            preference: choice,
            session: signedIn(),
            seed: lastDrop,
          );
          final colors = palette.of(mode);
          expect(marketColors(tester.element(field())), same(colors));
          expect(key('list-switcher'), findsOneWidget);
          await shoot('flow-$id-0-first');
          await tester.tap(key('list-hint-dismiss'));
          await tester.pumpAndSettle();
          await tester.pump(const Duration(seconds: 5));
          await tester.pumpAndSettle();
          await shoot('flow-$id-1-list');
          await open(tester);
          tester.view
            ..padding = const FakeViewPadding(top: 141)
            ..viewInsets = const FakeViewPadding(bottom: 840);
          await tester.pumpAndSettle();
          await type(tester, 'oli');
          expect(
            tester.widget<MarketHeader>(find.byType(MarketHeader)).palette,
            palette,
          );
          final input = tester.getRect(key('add-bar-hex'));
          final fullHeight = tester.getRect(surface()).height;
          await shoot('flow-$id-2-type');
          await tester.tap(find.text('Olive oil').first);
          await frames(tester, id, 'add');
          await tester.pumpAndSettle();
          expect(active(tester, 'Olive oil').single.properties, 'Extra virgin');
          expect(tester.getRect(surface()).height, lessThan(fullHeight));
          expect(tester.getRect(key('add-bar-hex')), input);
          expectInBand(tester, 'Olive oil');
          await shoot('flow-$id-3-added');
          expect(
            tester.getSize(key('added-quantity-plus')).shortestSide,
            greaterThanOrEqualTo(48),
          );
          await tester.tap(key('added-quantity-plus'));
          await tester.pumpAndSettle();
          expect(active(tester, 'Olive oil').single.quantity, '2');
          await shoot('flow-$id-3-quantity');
          await type(tester, 'Olive oil');
          expect(saved(), findsOneWidget);
          expect(tester.getRect(key('add-bar-hex')), input);
          await shoot('flow-$id-4-saved');
          await tester.tap(close());
          tester.view
            ..padding = const FakeViewPadding(top: 141, bottom: 102)
            ..viewInsets = FakeViewPadding.zero;
          await tester.pumpAndSettle();
          expect(sheetCubit(tester).state.open, isFalse);
          expect(itemCheckbox(rowOf('Olive oil')), findsOneWidget);
          await shoot('flow-$id-4-list');
          await tester.tap(itemCheckbox(rowOf('Olive oil')));
          await frames(tester, id, 'tick');
          await tester.pumpAndSettle();
          expect(active(tester, 'Olive oil'), isEmpty);
          expect(find.byType(SnackBarAction), findsOneWidget);
          await shoot('flow-$id-5-undo');
          await tester.tap(find.byType(SnackBarAction));
          await frames(tester, id, 'undo');
          await tester.pumpAndSettle();
          expect(active(tester, 'Olive oil').single.quantity, '2');
          await shoot('flow-$id-6-restored');
          expect(tester.takeException(), isNull);
        });
      }
    }

    testWidgets(
      'a large German label fits with the quantity on a short phone',
      (tester) async {
        tester.platformDispatcher.accessibilityFeaturesTestValue =
            const FakeAccessibilityFeatures(disableAnimations: true);
        addTearDown(
          tester.platformDispatcher.clearAccessibilityFeaturesTestValue,
        );
        final preference = MarketPreference(PaletteCache(name: 'tomato'));
        addTearDown(preference.close);
        await pumpList(
          tester,
          size: const Size(320, 667),
          keyboard: 260,
          statusBar: 20,
          textScale: 2,
          preference: preference,
          session: signedIn(),
          brightness: Brightness.dark,
          returning: true,
          seed: (repo) {
            repo.parsed['Zahnpasta'] = const ParsedEntry(
              name: 'Zahnpasta',
              storeId: 'dm',
              properties: 'Für empfindliche Zähne',
            );
          },
        );
        await open(tester);
        await add(tester, 'Zahnpasta');
        expect(active(tester, 'Zahnpasta').single.storeId, 'dm');
        expect(
          tester.getSize(key('added-quantity-plus')).shortestSide,
          greaterThanOrEqualTo(48),
        );
        expect(tester.getRect(close()).top, greaterThanOrEqualTo(20));
        await shoot('market-large-adjust');
        await tester.tap(key('added-quantity-plus'));
        await tester.pumpAndSettle();
        expect(active(tester, 'Zahnpasta').single.quantity, '2');
        await tester.tap(close());
        await tester.pumpAndSettle();
        expect(sheetCubit(tester).state.open, isFalse);
        expect(tester.takeException(), isNull);
      },
    );

    void history(FakeRepository r) {
      r.suggestions['2 oat'] = [
        const Suggestion(
          SuggestionSource.typed,
          ParsedEntry(name: 'oat', quantity: '2'),
        ),
        for (final variant in ['Barista', 'Unsweetened', 'Vanilla', 'Original'])
          Suggestion(
            SuggestionSource.history,
            ParsedEntry(name: 'Oat milk', quantity: '2', properties: variant),
          ),
        for (final name in [
          'Oats',
          'Oatmeal',
          'Oat flakes',
          'Oat cream',
          'Oat bars',
        ])
          Suggestion(
            SuggestionSource.catalog,
            ParsedEntry(name: name, quantity: '2'),
          ),
      ];
    }

    testWidgets(
      'a tap collapses to controls, typing again exposes the saved row',
      (tester) async {
        await pumpList(
          tester,
          size: const Size(358, 780),
          keyboard: 280,
          locale: const Locale('en'),
          seed: history,
        );
        await open(tester);
        final full = tester.getRect(surface());
        final input = tester.getRect(key('add-bar-hex'));
        final button = tester.getRect(close());
        expect(full.top, closeTo(47, 1));
        expect(button.shortestSide, greaterThanOrEqualTo(48));
        await type(tester, '2 oat');
        expect(tester.getRect(surface()), full);
        await shoot('market-01-options');
        await tester.drag(key('add-suggestions'), const Offset(0, -195));
        await tester.pumpAndSettle();
        expect(tester.getRect(close()), button);
        expect(active(tester, 'Oat milk'), isEmpty);
        await tester.drag(key('add-suggestions'), const Offset(0, 350));
        await tester.pumpAndSettle();
        await tester.tap(
          find.textContaining('Unsweetened', findRichText: true).first,
        );
        await tester.pump();
        final positions = <double>[];
        for (var i = 1; i <= 6; i++) {
          await tester.pump(const Duration(milliseconds: 50));
          positions.add(tester.getCenter(key('added-quantity-plus')).dy);
          await shoot('market-motion-$i');
        }
        await tester.pumpAndSettle();
        expect(
          positions,
          everyElement(
            closeTo(tester.getCenter(key('added-quantity-plus')).dy, 1),
          ),
          reason: 'The controls stay beside the field throughout the reveal.',
        );
        expect(active(tester, 'Oat milk').single.properties, 'Unsweetened');
        expect(tester.getRect(surface()).height, lessThan(full.height));
        expect(tester.getRect(key('add-bar-hex')), input);
        expectInBand(tester, 'Oat milk');
        final previous = rowOf('Äpfel');
        if (previous.evaluate().isNotEmpty) {
          final apple = tester.getRect(previous);
          final top = band(tester).top;
          expect(
            apple.bottom <= top + 0.5 || apple.top >= top - 0.5,
            isTrue,
            reason: 'The sign must not cut through the previous item.',
          );
        }
        await shoot('market-02-added');
        await type(tester, 'Oat mil');
        expect(tester.getRect(surface()), full);
        expect(saved(), findsNothing);
        await type(tester, 'Oat milk');
        expect(tester.getRect(close()), button);
        expect(tester.getRect(key('add-bar-hex')), input);
        expect(saved(), findsOneWidget);
        expect(find.text('Already on your list'), findsOneWidget);
        expect(
          find.textContaining('Add separately', findRichText: true),
          findsOneWidget,
        );
        await shoot('market-03-existing');
        await tester.tap(close());
        await tester.pumpAndSettle();
        expect(sheetCubit(tester).state.open, isFalse);
        expect(active(tester, 'Oat milk'), hasLength(1));
      },
    );

    testWidgets('live saved variants scroll together and the name edits one', (
      tester,
    ) async {
      await pumpList(
        tester,
        seed: (repo) {
          for (final variant in [
            'Barista',
            'Original',
            'Vanille',
            'Ungesüßt',
          ]) {
            repo.remoteAdd('Hafermilch', properties: variant, quantity: '3');
          }
        },
      );
      await open(tester);
      await type(tester, 'Hafermilch');
      expect(saved(), findsNWidgets(4));
      await tester.tap(
        find.descendant(of: saved(), matching: find.text('Vanille')),
      );
      await tester.pumpAndSettle();
      expect(key('edit-sheet'), findsOneWidget);
      expect(sheetCubit(tester).state.open, isFalse);
      expect(active(tester, 'Hafermilch'), hasLength(4));
    });

    testWidgets('only one accessible match and Undo preserves the next query', (
      tester,
    ) async {
      final semantics = tester.ensureSemantics();
      await pumpList(tester, keyboard: 285);
      final id = active(tester, 'Äpfel').single.id;
      await open(tester);
      await type(tester, 'Äpfel');
      final button = tester.getRect(close());
      expect(find.bySemanticsIdentifier(itemSemanticsId(id)), findsOneWidget);
      await tester.tap(itemCheckbox(saved()));
      await tester.pumpAndSettle();
      expect(active(tester, 'Äpfel'), isEmpty);
      expect(tester.getRect(close()), button);
      await type(tester, 'Salz');
      await tester.tap(key('undo-match-tick'));
      await tester.pumpAndSettle();
      expect(active(tester, 'Äpfel').single.id, id);
      expect(sheetCubit(tester).state.text, 'Salz');
      expect(tester.getRect(close()), button);
      semantics.dispose();
    });

    for (final (width, scale, dark) in [
      (320.0, 2.0, true),
      (358.0, 1.0, false),
      (700.0, 1.0, true),
    ]) {
      testWidgets('a separate entry at $width px and $scale text', (
        tester,
      ) async {
        await pumpList(
          tester,
          size: Size(width, 667),
          keyboard: 260,
          statusBar: 20,
          textScale: scale,
          brightness: dark ? Brightness.dark : Brightness.light,
          seed: (repo) => repo.remoteAdd('Bananen', quantity: '6'),
        );
        await open(tester);
        await type(tester, 'Bananen');
        expect(saved(), findsOneWidget);
        expect(
          tester.getRect(saved()).top,
          greaterThanOrEqualTo(tester.getRect(close()).bottom),
        );
        await shoot('market-match-${width.toInt()}');
        await enter(tester);
        expect(active(tester, 'Bananen'), hasLength(2));
        expect(tester.takeException(), isNull);
      });
    }
  });
}
