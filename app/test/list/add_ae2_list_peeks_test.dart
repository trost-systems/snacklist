import 'dart:io';

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/market_preference.dart';
import 'package:family_groceries/core/theme.dart';
import 'package:family_groceries/design/look.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/list/add_sheet/add_sheet_cubit.dart';
import 'package:family_groceries/list/add_sheet/suggestion.dart';
import 'package:family_groceries/list/list_cubit.dart';
import 'package:family_groceries/list/list_view/item_row.dart';
import 'package:family_groceries/list/list_view/shopping_list_view.dart';
import 'package:family_groceries/list/model.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:visibility_detector/visibility_detector.dart';

import '../core/screen_reader_harness.dart';
import '../design/market_fixture.dart';
import 'fake_repository.dart';
import 'item_targets.dart';
import 'list_preview.dart';

/// Review screenshots, only when it is set:
///   SCREENSHOT_DIR=/tmp/490 flutter test --update-goldens \
///     test/list/add_ae2_list_peeks_test.dart

final _screenshots = Platform.environment['SCREENSHOT_DIR'];

/// Job 490, AE2, flag `add-ae2-list-peeks` on top of `add-sheet-compact`
/// and `add-match-rows`: the real list stays above the open add sheet with
/// its top bar, adds marked „Neu“ in their places and kept in view, a tap on
/// the list closes the sheet, the sheet shows two rows. Job 498: an item
/// already on the list is outlined on the list, where the box ticks it off
/// and its name edits it; the rows add a second one as usual, Enter too, and
/// nothing merges. Job 501: the outlined row itself says so, and a screen
/// reader hears it once per match.
void main() {
  final fixture = ListPreview();
  final pumpList = fixture.pumpList;
  setUpAll(loadListFonts);
  const phone = Size(390, 844);

  /// Twenty more items in Lidl's produce, the list's last group, so the
  /// list scrolls and its end is below the open sheet.
  void long(FakeRepository repo) {
    for (var i = 0; i < 20; i++) {
      repo.remoteAdd('Obst $i', storeId: 'lidl', categoryId: 'produce');
    }
    repo.parsed
      ..['Zitronen'] = const ParsedEntry(
        name: 'Zitronen',
        categoryId: 'produce',
        storeId: 'lidl',
      )
      ..['Zahnpasta'] = const ParsedEntry(
        name: 'Zahnpasta',
        categoryId: 'other',
        storeId: 'dm',
      );
  }

  Finder key(String key) => find.byKey(ValueKey(key));
  Finder field() => key('add-item-field');
  Finder rowOf(String name) =>
      find.byWidgetPredicate((w) => w is ItemRow && w.item.name == name);
  Finder suggestionFor(String name) => key('suggestion-${foldName(name)}||');
  Finder tagOf(String name, String text) =>
      find.descendant(of: rowOf(name), matching: find.text(text));

  AddSheetCubit sheetCubit(WidgetTester tester) =>
      tester.element(field()).read<AddSheetCubit>();
  List<Item> active(WidgetTester tester, String name) => [
    for (final item
        in tester.element(field()).read<ListCubit>().state.items.values)
      if (item.name == name && item.status == ItemStatus.active) item,
  ];
  ScrollPosition listScroll(WidgetTester tester) => tester
      .state<ScrollableState>(
        find
            .descendant(
              of: find.descendant(
                of: find.byType(ShoppingListView),
                matching: find.byType(CustomScrollView),
              ),
              matching: find.byType(Scrollable),
            )
            .first,
      )
      .position;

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

  /// The rows' room: below the top bar, above the sheet.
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

  group('the list above the open sheet', () {
    testWidgets('stays whole, with its top bar: no scrim, no swap', (
      tester,
    ) async {
      await pumpList(tester);
      await open(tester);
      expect(sheetCubit(tester).state.open, isTrue);
      expect(key('add-sheet-scrim'), findsNothing);
      expect(
        find.byWidgetPredicate(
          (w) => w is ColoredBox && w.color == sheetBarrier,
        ),
        findsNothing,
      );
      for (final name in ['Seife', 'Joghurt']) {
        expectInBand(tester, name);
      }
      expect(rowOf('Äpfel'), findsOneWidget);
      expect(key('list-header'), findsOneWidget);
      expect(tester.getRect(key('list-header')).top, greaterThanOrEqualTo(0));
      await add(tester, 'Milch');
      expect(key('just-added'), findsNothing);
      expect(rowOf('Äpfel'), findsOneWidget, reason: 'no last-two swap');
    });

    for (final (locale, tag) in [
      (const Locale('de'), 'Neu'),
      (const Locale('en'), 'New'),
    ]) {
      testWidgets('an add lands in its place marked „$tag“ until the sheet '
          'closes (${locale.languageCode})', (tester) async {
        final semantics = tester.ensureSemantics();
        await pumpList(tester, locale: locale);
        await open(tester);
        await add(tester, 'Milch');
        final joghurt = tester.getRect(rowOf('Joghurt'));
        final milch = tester.getRect(rowOf('Milch'));
        expect(milch.top, joghurt.bottom, reason: 'chilled, after Joghurt');
        expect(
          milch.bottom,
          lessThanOrEqualTo(tester.getRect(rowOf('Äpfel')).top),
          reason: "in Lidl's chilled, above its produce",
        );
        expect(
          milch.top,
          greaterThan(tester.getRect(rowOf('Seife')).bottom),
          reason: "below dm's section",
        );
        expect(tagOf('Milch', tag), findsOneWidget);
        expect(tagOf('Joghurt', tag), findsNothing);
        final milchId = active(tester, 'Milch').single.id;
        expect(
          tester
              .getSemantics(
                find.byWidgetPredicate(
                  (w) =>
                      w is Semantics &&
                      w.properties.identifier == itemSemanticsId(milchId),
                ),
              )
              .label,
          endsWith('\n$tag'),
        );
        await add(tester, 'Brot');
        await shoot('two-adds-${locale.languageCode}');
        expect(tagOf('Milch', tag), findsOneWidget, reason: 'still marked');
        expect(tagOf('Brot', tag), findsOneWidget);
        await tester.tap(key('add-sheet-grabber'));
        await tester.pumpAndSettle();
        expect(sheetCubit(tester).state.open, isFalse);
        expect(tagOf('Milch', tag), findsNothing);
        expect(tagOf('Brot', tag), findsNothing);
        await open(tester);
        expect(tagOf('Milch', tag), findsNothing, reason: 'a new opening');
        semantics.dispose();
      });
    }

    testWidgets('a tap on a row closes the sheet and ticks nothing', (
      tester,
    ) async {
      await pumpList(tester);
      await open(tester);
      await tester.tapAt(tester.getCenter(rowOf('Äpfel')));
      await tester.pumpAndSettle();
      expect(sheetCubit(tester).state.open, isFalse);
      expect(active(tester, 'Äpfel'), hasLength(1));
    });

    testWidgets('a screen reader still reads the rows, but cannot tick them '
        'while the sheet is open', (tester) async {
      final semantics = tester.ensureSemantics();
      await pumpList(tester);
      final id = active(tester, 'Joghurt').single.id;
      final row = find.byWidgetPredicate(
        (w) => w is Semantics && w.properties.identifier == itemSemanticsId(id),
      );
      expect(
        tester
            .getSemantics(row)
            .getSemanticsData()
            .hasAction(SemanticsAction.tap),
        isTrue,
      );
      await open(tester);
      final data = tester.getSemantics(row).getSemanticsData();
      expect(data.label, startsWith('Joghurt'));
      expect(data.hasAction(SemanticsAction.tap), isFalse);
      semantics.dispose();
    });

    testWidgets('a tap on the top bar closes the sheet', (tester) async {
      await pumpList(tester);
      await open(tester);
      await tester.tapAt(tester.getCenter(key('list-edit')));
      await tester.pumpAndSettle();
      expect(sheetCubit(tester).state.open, isFalse);
      expect(find.byType(BottomSheet), findsNothing, reason: 'no Anpassen');
    });

    testWidgets('a drag scrolls the list and keeps the sheet open', (
      tester,
    ) async {
      await pumpList(tester, seed: long);
      await open(tester);
      final before = listScroll(tester).pixels;
      await tester.dragFrom(
        tester.getCenter(rowOf('Joghurt')),
        const Offset(0, -200),
      );
      await tester.pumpAndSettle();
      expect(sheetCubit(tester).state.open, isTrue);
      expect(listScroll(tester).pixels, greaterThan(before + 100));
      expect(active(tester, 'Joghurt'), hasLength(1));
    });

    testWidgets('an add in view scrolls nothing; one below the sheet '
        'scrolls just into view', (tester) async {
      await pumpList(tester, seed: long);
      await open(tester);
      final start = listScroll(tester).pixels;
      await add(tester, 'Zahnpasta');
      expectInBand(tester, 'Zahnpasta');
      expect(listScroll(tester).pixels, start, reason: 'next to Seife');
      await add(tester, 'Zitronen');
      expectInBand(tester, 'Zitronen');
      expect(listScroll(tester).pixels, greaterThan(start));
      expect(
        tester.getRect(rowOf('Zitronen')).bottom,
        closeTo(band(tester).bottom - 4, 2),
        reason: 'just far enough: right above the sheet',
      );
    });

    testWidgets('a match below the sheet scrolls into view while typing', (
      tester,
    ) async {
      await pumpList(
        tester,
        seed: (repo) {
          long(repo);
          repo.remoteAdd('Rhabarber', storeId: 'lidl', categoryId: 'produce');
        },
      );
      await open(tester);
      await type(tester, 'Rhabarber');
      expectInBand(tester, 'Rhabarber');
    });
  });

  group('an item already on the list (job 498, its hint on the row: 501)', () {
    void bananen(FakeRepository repo) =>
        repo.remoteAdd('Bananen', quantity: '6', storeId: 'lidl');

    const hints = {
      'de':
          'Bananen ist schon auf der Liste. Name zum Bearbeiten, '
          'Kästchen zum Abhaken.',
      'en':
          'Bananen is already on the list. Tap the name to edit or the box '
          'to tick off.',
    };

    /// What screen readers get instead (job 501, addendum): their own
    /// gestures for editing and checking off.
    const readerHints = {
      'de':
          'Bananen ist schon auf der Liste. Aktivieren zum Abhaken, Aktionen '
          'zum Bearbeiten.',
      'en':
          'Bananen is already on the list. Activate to tick off, use actions '
          'to edit.',
    };
    const edit = CustomSemanticsAction(label: 'Bearbeiten');

    /// An iPhone SE, the shortest phone, and its keyboard with the
    /// suggestion bar.
    const se = Size(375, 667);
    const seKeyboard = 260.0;

    Finder matchTiles() => find.byWidgetPredicate((w) {
      final k = w.key;
      return k is ValueKey<String> && k.value.startsWith('match-');
    });
    Finder hintOf(String locale) => find.text(hints[locale]!);
    Finder rowSemantics(String id) => find.byWidgetPredicate(
      (w) => w is Semantics && w.properties.identifier == itemSemanticsId(id),
    );
    Finder sheet() => key('add-sheet-surface');

    /// The outlined row, its hint inside, whole between the top bar and the
    /// sheet.
    void expectHintOnRow(WidgetTester tester, String locale) {
      final id = active(tester, 'Bananen').single.id;
      expect(key('peek-match-$id'), findsOneWidget);
      expect(
        find.descendant(of: rowOf('Bananen'), matching: hintOf(locale)),
        findsOneWidget,
        reason: 'on the row',
      );
      expect(
        find.descendant(of: sheet(), matching: hintOf(locale)),
        findsNothing,
        reason: 'not on the sheet',
      );
      final row = tester.getRect(rowOf('Bananen'));
      expect(
        row.intersect(tester.getRect(hintOf(locale))),
        tester.getRect(hintOf(locale)),
        reason: 'inside the outlined row',
      );
      expectInBand(tester, 'Bananen');
    }

    /// The sheet's first row is the suggestion that adds a second one,
    /// right under its top and whole in view.
    void expectTopSuggestion(WidgetTester tester, [String name = 'Bananen']) {
      final rows = tester.getRect(key('add-suggestions'));
      final plus = tester.getRect(suggestionFor(name));
      expect(plus.top, closeTo(rows.top, 0.5), reason: 'first');
      expect(plus.bottom, lessThanOrEqualTo(rows.bottom + 0.5));
      expect(rows.top - tester.getRect(sheet()).top, lessThan(sheetRadius));
    }

    for (final locale in const [Locale('de'), Locale('en')]) {
      testWidgets('typed: the outlined row says so and is in view; the sheet '
          'leads with the top suggestion, no merge or tick row '
          '(${locale.languageCode})', (tester) async {
        final semantics = tester.ensureSemantics();
        await pumpList(
          tester,
          locale: locale,
          seed: (repo) {
            long(repo);
            bananen(repo);
            repo.suggestions['Bananen'] = [
              for (final name in ['Bananen', 'Bananenchips', 'Bananenbrot'])
                Suggestion(
                  name == 'Bananen'
                      ? SuggestionSource.typed
                      : SuggestionSource.catalog,
                  ParsedEntry(name: name),
                ),
            ];
          },
        );
        await open(tester);
        await type(tester, 'Bananen');
        expectHintOnRow(tester, locale.languageCode);
        expectTopSuggestion(tester);
        expect(
          tester.getRect(key('add-suggestions')).height,
          closeTo(2 * 60, 1),
          reason: 'the rows keep their room',
        );
        expect(matchTiles(), findsNothing);
        expect(find.text('7× Bananen'), findsNothing, reason: 'no merge');
        expect(tagOf('Bananen', '→ 7×'), findsNothing);
        final label = tester
            .getSemantics(rowSemantics(active(tester, 'Bananen').single.id))
            .label;
        expect(label, 'Bananen\n6\n${readerHints[locale.languageCode]}');
        expect(
          label,
          isNot(anyOf(contains('Lange drücken'), contains('Long-press'))),
          reason: 'no touch gestures for a screen reader',
        );
        await shoot('duplicate-hint-${locale.languageCode}');
        semantics.dispose();
      });
    }

    testWidgets('the hint goes when the text no longer matches, and with '
        'the sheet', (tester) async {
      final semantics = tester.ensureSemantics();
      await pumpList(tester, seed: bananen);
      await open(tester);
      await type(tester, 'Bananen');
      final id = active(tester, 'Bananen').single.id;
      expect(hintOf('de'), findsOneWidget);
      await type(tester, 'Bananenbrot');
      expect(hintOf('de'), findsNothing);
      expect(key('peek-match-$id'), findsNothing);
      expect(
        tester.getSemantics(rowSemantics(id)).label,
        isNot(contains('schon auf der Liste')),
      );
      await type(tester, 'Bananen');
      expect(hintOf('de'), findsOneWidget);
      await tester.sendKeyEvent(LogicalKeyboardKey.escape);
      await tester.pumpAndSettle();
      expect(sheetCubit(tester).state.open, isFalse);
      expect(hintOf('de'), findsNothing);
      expect(key('peek-match-$id'), findsNothing);
      expect(
        tester.getSemantics(rowSemantics(id)).label,
        isNot(contains('schon auf der Liste')),
      );
      semantics.dispose();
    });

    testWidgets('said once per match: not again for a letter that keeps it, '
        'again after a gap or for another item', (tester) async {
      final semantics = tester.ensureSemantics();
      await pumpList(
        tester,
        seed: (repo) {
          bananen(repo);
          repo.remoteAdd('Joghurtdrink', storeId: 'lidl');
        },
      );
      final log = screenReaderLog(tester);
      await open(tester);
      final said = readerHints['de']!;
      await type(tester, 'Banane');
      expect(hintOf('de'), findsOneWidget, reason: 'a match already');
      await type(tester, 'Bananen');
      await type(tester, 'bananen');
      expect(log.where((l) => l == 'say: $said'), hasLength(1));
      await type(tester, 'Bananenb');
      await type(tester, 'Bananen');
      expect(log.where((l) => l == 'say: $said'), hasLength(2));
      await type(tester, 'Joghurtdrink');
      expect(
        log.last,
        'say: Joghurtdrink ist schon auf der Liste. Aktivieren zum Abhaken, '
        'Aktionen zum Bearbeiten.',
      );
      semantics.dispose();
    });

    testWidgets('the outlined checkbox ticks off, the sheet stays '
        'and the field clears', (tester) async {
      await pumpList(tester, seed: bananen);
      await open(tester);
      await type(tester, 'Bananen');
      await tester.tap(itemCheckbox(rowOf('Bananen')));
      await tester.pumpAndSettle();
      expect(active(tester, 'Bananen'), isEmpty);
      expect(sheetCubit(tester).state.open, isTrue);
      expect(tester.widget<TextField>(field()).controller!.text, isEmpty);
      expect(find.text('Abgehakt: Bananen'), findsOneWidget);
      expect(hintOf('de'), findsNothing);
    });

    testWidgets('Undo keeps the next entry and restores the original item', (
      tester,
    ) async {
      await pumpList(tester, seed: bananen);
      final original = active(tester, 'Bananen').single;
      await open(tester);
      await type(tester, 'Bananen');
      await tester.tap(itemCheckbox(rowOf('Bananen')));
      await tester.pumpAndSettle();
      expect(find.text('Abgehakt: Bananen'), findsOneWidget);
      await type(tester, 'Mil');
      await tester.tap(key('undo-match-tick'));
      await tester.pumpAndSettle();
      expect(active(tester, 'Bananen').single.id, original.id);
      expect(active(tester, 'Bananen').single.quantity, '6');
      expect(sheetCubit(tester).state.text, 'Mil');
      expect(sheetCubit(tester).state.open, isTrue);
      expect(tester.widget<TextField>(field()).focusNode!.hasFocus, isTrue);
      expect(key('undo-match-tick'), findsNothing);
    });

    testWidgets('the next entry can start during the strike', (tester) async {
      await pumpList(tester, seed: bananen);
      await open(tester);
      await type(tester, 'Bananen');
      await tester.tap(itemCheckbox(rowOf('Bananen')));
      await tester.pump();
      await type(tester, 'Mil');
      expect(active(tester, 'Bananen'), isEmpty);
      expect(tester.widget<TextField>(field()).controller!.text, 'Mil');
      expect(key('undo-match-tick'), findsOneWidget);
      await tester.tap(key('undo-match-tick'));
      await tester.pumpAndSettle();
      expect(active(tester, 'Bananen'), hasLength(1));
      expect(sheetCubit(tester).state.text, 'Mil');
    });

    testWidgets('keyboard focus keeps Undo available', (tester) async {
      await pumpList(tester, seed: bananen);
      await open(tester);
      await type(tester, 'Bananen');
      await tester.tap(itemCheckbox(rowOf('Bananen')));
      await tester.pumpAndSettle();
      final undo = key('undo-match-tick');
      Focus.of(
        tester.element(
          find.descendant(of: undo, matching: find.text('Rückgängig')),
        ),
      ).requestFocus();
      await tester.pumpAndSettle();
      await tester.pump(const Duration(seconds: 5));
      await tester.pumpAndSettle();
      expect(undo, findsOneWidget);
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.pumpAndSettle();
      expect(active(tester, 'Bananen'), hasLength(1));
      expect(undo, findsNothing);
    });

    testWidgets('the last tick alone offers Undo for four seconds', (
      tester,
    ) async {
      await pumpList(tester, seed: bananen);
      await open(tester);
      for (final name in ['Bananen', 'Joghurt']) {
        await type(tester, name);
        await tester.tap(itemCheckbox(rowOf(name)));
        await tester.pumpAndSettle();
        expect(find.text('Abgehakt: $name'), findsOneWidget);
        expect(key('undo-match-tick'), findsOneWidget);
        await tester.pump(const Duration(seconds: 2));
      }
      expect(find.text('Abgehakt: Bananen'), findsNothing);
      expect(key('undo-match-tick'), findsOneWidget);
      await tester.pump(const Duration(seconds: 2));
      await tester.pumpAndSettle();
      expect(key('undo-match-tick'), findsNothing);
      expect(active(tester, 'Joghurt'), isEmpty);
      expect(active(tester, 'Bananen'), isEmpty);
    });

    testWidgets('a refused match tick removes its Undo', (tester) async {
      await pumpList(tester, seed: bananen);
      await open(tester);
      await type(tester, 'Bananen');
      fixture.repo.reject = true;
      await tester.tap(itemCheckbox(rowOf('Bananen')));
      await tester.pumpAndSettle();
      expect(active(tester, 'Bananen'), hasLength(1));
      expect(key('undo-match-tick'), findsNothing);
    });

    testWidgets('a tap on the hint edits without checking off', (tester) async {
      await pumpList(tester, seed: bananen);
      await open(tester);
      await type(tester, 'Bananen');
      await tester.tap(hintOf('de'));
      await tester.pumpAndSettle();
      expect(active(tester, 'Bananen'), hasLength(1));
      expect(key('edit-sheet'), findsOneWidget);
    });

    testWidgets('tapping the name closes the sheet and edits the match', (
      tester,
    ) async {
      await pumpList(tester, seed: bananen);
      await open(tester);
      await type(tester, 'Bananen');
      await tester.tap(rowOf('Bananen'));
      await tester.pumpAndSettle();
      expect(sheetCubit(tester).state.open, isFalse);
      expect(key('edit-sheet'), findsOneWidget);
      expect(active(tester, 'Bananen').single.quantity, '6');
    });

    testWidgets("only the outlined row takes a screen reader's tap", (
      tester,
    ) async {
      final semantics = tester.ensureSemantics();
      await pumpList(tester, seed: bananen);
      await open(tester);
      await type(tester, 'Bananen');
      SemanticsData data(String name) => tester
          .getSemantics(rowSemantics(active(tester, name).single.id))
          .getSemanticsData();
      expect(data('Bananen').hasAction(SemanticsAction.tap), isTrue);
      expect(data('Bananen').hasAction(SemanticsAction.longPress), isFalse);
      expect(
        tester.getSemantics(rowSemantics(active(tester, 'Bananen').single.id)),
        isSemantics(
          hasTapAction: true,
          hasLongPressAction: false,
          customActions: [
            edit,
            const CustomSemanticsAction(label: 'Löschen'),
          ],
        ),
        reason: 'activate ticks, the action „Bearbeiten“ edits',
      );
      expect(data('Joghurt').hasAction(SemanticsAction.tap), isFalse);
      semantics.dispose();
    });

    testWidgets("a screen reader's activate ticks the outlined row off, the "
        'sheet stays', (tester) async {
      final semantics = tester.ensureSemantics();
      await pumpList(tester, seed: bananen);
      await open(tester);
      await type(tester, 'Bananen');
      final id = active(tester, 'Bananen').single.id;
      tester.semantics.tap(bySemanticsId(itemSemanticsId(id)));
      await tester.pumpAndSettle();
      expect(active(tester, 'Bananen'), isEmpty);
      expect(sheetCubit(tester).state.open, isTrue);
      semantics.dispose();
    });

    testWidgets("a screen reader's action „Bearbeiten“ on the outlined row "
        'closes the sheet and edits it', (tester) async {
      final semantics = tester.ensureSemantics();
      await pumpList(tester, seed: bananen);
      await open(tester);
      await type(tester, 'Bananen');
      final id = active(tester, 'Bananen').single.id;
      tester.semantics.customAction(bySemanticsId(itemSemanticsId(id)), edit);
      await tester.pumpAndSettle();
      expect(sheetCubit(tester).state.open, isFalse);
      expect(key('edit-sheet'), findsOneWidget);
      expect(active(tester, 'Bananen').single.quantity, '6');
      semantics.dispose();
    });

    testWidgets('the top suggestion adds a second Bananen beside it', (
      tester,
    ) async {
      await pumpList(tester, seed: bananen);
      await open(tester);
      await type(tester, 'Bananen');
      await tester.tap(suggestionFor('Bananen'));
      await tester.pumpAndSettle();
      expect(
        active(tester, 'Bananen').map((i) => i.quantity),
        unorderedEquals(['6', null]),
      );
      expect(rowOf('Bananen'), findsNWidgets(2));
    });

    for (final typed in ['Bananen', '5 Bananen']) {
      testWidgets('Enter on „$typed“ adds a second row and merges nothing', (
        tester,
      ) async {
        await pumpList(tester, seed: bananen);
        await open(tester);
        await type(tester, typed);
        expect(sheetCubit(tester).enterMatch, isNull);
        await enter(tester);
        final quantities = active(tester, 'Bananen').map((i) => i.quantity);
        expect(quantities, hasLength(2));
        expect(quantities, contains('6'), reason: 'the open one unchanged');
        expect(
          fixture.repo.rows.values.where((i) => i.name == 'Bananen'),
          hasLength(2),
        );
      });
    }

    // Job 501: a name that wraps at 200 % makes the row with its hint
    // taller than the room above the sheet. Its bottom stays on the sheet,
    // so the hint, which names the item too, shows whole up to about 21
    // letters (DE) or 27 (EN); longer, its first line goes under the top
    // bar and the rest stays in view.
    for (final (locale, name, whole) in const [
      (Locale('de'), 'Griechischer Joghurt', true),
      (Locale('en'), 'Greek full-fat yoghurt', true),
      (Locale('de'), 'Griechischer Joghurt mit Honig', false),
      (Locale('en'), 'Greek full-fat yoghurt with honey', false),
    ]) {
      testWidgets('iPhone SE, 200 % text, keyboard, „$name“: the hint '
          '${whole ? 'whole' : 'ending'} above the sheet', (tester) async {
        await pumpList(
          tester,
          size: se,
          textScale: 2,
          keyboard: seKeyboard,
          statusBar: 20,
          locale: locale,
          seed: (repo) {
            long(repo);
            repo.remoteAdd(name, quantity: '2', storeId: 'lidl');
          },
        );
        await open(tester);
        await type(tester, name);
        expect(tester.takeException(), isNull);
        final hint = find.descendant(
          of: rowOf(name),
          matching: find.textContaining(
            locale.languageCode == 'de'
                ? 'ist schon auf der Liste'
                : 'is already on the list',
          ),
        );
        expect(hint, findsOneWidget);
        final room = band(tester);
        final text = tester.getRect(hint);
        if (whole) {
          expect(text.top, greaterThanOrEqualTo(room.top - 0.5));
        } else {
          expect(
            text.bottom - room.top,
            greaterThan(2 * 1.3 * 14 * 1.3),
            reason: 'two lines and more in view',
          );
        }
        expect(text.bottom, lessThanOrEqualTo(room.bottom + 0.5));
        final row = tester.getRect(rowOf(name));
        expect(
          row.bottom,
          lessThanOrEqualTo(room.bottom + 0.5),
          reason: 'taller than the room: its bottom above the sheet',
        );
        expect(row.height, greaterThan(room.height), reason: 'the case');
        expectTopSuggestion(tester, name);
      });
    }

    // A short phone with its keyboard, at each text scale: the row and its
    // hint above the sheet, the top suggestion whole in the sheet.
    for (final brightness in Brightness.values) {
      for (final textScale in const [1.0, 1.4, 2.0]) {
        for (final locale in const [Locale('de'), Locale('en')]) {
          final percent = (textScale * 100).round();
          testWidgets('iPhone SE, $percent % text, keyboard: the row with '
              'its hint above the sheet, the top suggestion whole '
              '(${brightness.name}, ${locale.languageCode})', (tester) async {
            await pumpList(
              tester,
              size: se,
              textScale: textScale,
              keyboard: seKeyboard,
              statusBar: 20,
              locale: locale,
              brightness: brightness,
              seed: (repo) {
                long(repo);
                bananen(repo);
              },
            );
            await open(tester);
            await type(tester, 'Bananen');
            expect(tester.takeException(), isNull);
            expectHintOnRow(tester, locale.languageCode);
            expectTopSuggestion(tester);
            final plus = tester.getSize(suggestionFor('Bananen'));
            expect(plus.height, greaterThanOrEqualTo(48), reason: 'a target');
            await expectLater(
              find.byType(MaterialApp),
              matchesGoldenFile(
                'goldens/ae2-on-list-se-${brightness.name}-$percent-'
                '${locale.languageCode}.png',
              ),
            );
          });
        }
      }
    }
  });

  testWidgets('two suggestion rows, typed or not, before the list scrolls', (
    tester,
  ) async {
    const names = ['Joghu', 'Joghurtdrink', 'Sojajoghurt', 'Trinkjoghurt'];
    await pumpList(
      tester,
      seed: (repo) => repo
        ..usuals = [
          for (final name in ['Hafermilch', 'Butter', 'Käse', 'Brot'])
            Usual(name: name, due: true),
        ]
        ..suggestions['Joghu'] = [
          for (final (i, name) in names.indexed)
            Suggestion(
              i == 0 ? SuggestionSource.typed : SuggestionSource.catalog,
              ParsedEntry(name: name),
            ),
        ],
    );
    await open(tester);
    final opened = tester.getRect(key('add-suggestions'));
    expect(opened.height, closeTo(2 * 60, 1));
    await type(tester, 'Joghu');
    final typing = tester.getRect(key('add-suggestions'));
    expect(typing.height, closeTo(2 * 60, 1));
  });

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

    testWidgets('a live change of palette or preview keeps the current query', (
      tester,
    ) async {
      final flags = Flags()
        ..replace({for (final key in marketFlags) key: true});
      final preference = MarketPreference(PaletteCache());
      addTearDown(preference.close);
      await pumpList(
        tester,
        market: true,
        previewFlags: flags,
        preference: preference,
      );
      await open(tester);
      await type(tester, 'Mil');
      final cubit = sheetCubit(tester);
      await preference.pick(MarketPalette.lemon);
      await tester.pumpAndSettle();
      expect(
        tester.widget<MarketHeader>(find.byType(MarketHeader)).palette,
        MarketPalette.lemon,
      );
      flags.replace({
        for (final key in marketFlags) key: key != addMatchRowsFlag,
      });
      await tester.pumpAndSettle();
      expect(find.byType(MarketHeader), findsNothing);
      expect(MarketScope.maybeOf(tester.element(field())), isNull);
      flags.replace({for (final key in marketFlags) key: true});
      await tester.pumpAndSettle();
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
          market: true,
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
          market: true,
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
        expect(
          find.bySemanticsLabel(RegExp('Groceries · Home')),
          findsOneWidget,
        );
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
            market: true,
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
          market: true,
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
          market: true,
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
        market: true,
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
      await pumpList(tester, market: true, keyboard: 285);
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
          market: true,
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

  group('flag off, as before', () {
    testWidgets('the scrim and the last two adds; Enter on a duplicate adds '
        'a second row', (tester) async {
      await pumpList(
        tester,
        peeks: false,
        seed: (repo) => repo.remoteAdd('Bananen', quantity: '6'),
      );
      await open(tester);
      expect(key('add-sheet-scrim'), findsOneWidget);
      expect(rowOf('Äpfel'), findsNothing);
      await type(tester, 'Bananen');
      expect(
        key('match-MergeRow-${active(tester, 'Bananen').single.id}'),
        findsOneWidget,
      );
      expect(find.text('7× Bananen'), findsOneWidget);
      expect(find.textContaining('schon auf der Liste'), findsNothing);
      await enter(tester);
      expect(active(tester, 'Bananen'), hasLength(2));
      expect(rowOf('Äpfel'), findsNothing);
    });
  });
}
