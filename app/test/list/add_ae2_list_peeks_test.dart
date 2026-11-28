import 'dart:io';

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/localizations.dart';
import 'package:family_groceries/core/theme.dart';
import 'package:family_groceries/design/look.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/add_sheet/add_sheet_cubit.dart';
import 'package:family_groceries/list/add_sheet/suggestion.dart';
import 'package:family_groceries/list/list_cubit.dart';
import 'package:family_groceries/list/list_screen.dart';
import 'package:family_groceries/list/list_view/item_row.dart';
import 'package:family_groceries/list/list_view/shopping_list_view.dart';
import 'package:family_groceries/list/model.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../core/screen_reader_harness.dart';
import '../design/fonts.dart';
import 'fake_repository.dart';
import 'memory_cache.dart';

/// Review screenshots, only when it is set:
///   SCREENSHOT_DIR=/tmp/490 flutter test --update-goldens \
///     test/list/add_ae2_list_peeks_test.dart
final _screenshots = Platform.environment['SCREENSHOT_DIR'];

/// Job 490, AE2, flag `add-ae2-list-peeks` on top of `add-sheet-compact`
/// and `add-match-rows`: the real list stays above the open add sheet with
/// its top bar, adds marked „Neu“ in their places and kept in view, a tap on
/// the list closes the sheet, the sheet shows two rows. Job 498: an item
/// already on the list is outlined on the list, where a tap ticks it off
/// and a hold edits it; the rows add a second one as usual, Enter too, and
/// nothing merges. Job 501: the outlined row itself says so, and a screen
/// reader hears it once per match.
void main() {
  late FakeRepository repo;

  setUpAll(loadAppFonts);

  const phone = Size(390, 844);

  Future<void> pumpList(
    WidgetTester tester, {
    bool peeks = true,
    Size size = phone,
    double textScale = 1,
    double keyboard = 0,
    double statusBar = 47,
    Locale locale = const Locale('de'),
    Brightness brightness = Brightness.light,
    void Function(FakeRepository repo)? seed,
  }) async {
    tester.view
      ..devicePixelRatio = 3
      ..physicalSize = size * 3
      ..padding = FakeViewPadding(
        top: statusBar * 3,
        bottom: keyboard > 0 ? 0 : 34.0 * 3,
      )
      ..viewInsets = FakeViewPadding(bottom: keyboard * 3);
    addTearDown(tester.view.reset);
    tester.platformDispatcher.textScaleFactorTestValue = textScale;
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    repo = FakeRepository()
      ..remoteAdd('Äpfel', storeId: 'lidl', categoryId: 'produce')
      ..remoteAdd('Joghurt', storeId: 'lidl', categoryId: 'chilled')
      ..remoteAdd('Seife', storeId: 'dm', categoryId: 'other')
      ..parsed['Milch'] = const ParsedEntry(
        name: 'Milch',
        categoryId: 'chilled',
        storeId: 'lidl',
      );
    seed?.call(repo);
    final list = ListCubit(repo, MemoryListCache(), userId: 'peter')..start();
    final flags = Flags(
      forced: {
        addFeedbackListFlag,
        inputStableRowsFlag,
        addSheetCompactFlag,
        addMatchRowsFlag,
        if (peeks) addAe2ListPeeksFlag,
      },
    );
    addTearDown(list.close);
    addTearDown(flags.close);
    await tester.pumpWidget(
      MultiBlocProvider(
        providers: [
          BlocProvider.value(value: flags),
          BlocProvider.value(value: list),
        ],
        child: MaterialApp.router(
          debugShowCheckedModeBanner: false,
          theme: appTheme(brightness),
          localizationsDelegates: appLocalizationsDelegates,
          supportedLocales: AppLocalizations.supportedLocales,
          locale: locale,
          routerConfig: GoRouter(
            routes: [
              GoRoute(
                path: '/',
                builder: (_, _) => const Scaffold(body: ShoppingList()),
              ),
            ],
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
  }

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

  Future<void> shoot(String name) async {
    if (_screenshots case final dir?) {
      await expectLater(
        find.byType(MaterialApp),
        matchesGoldenFile(Uri.file('$dir/$name.png')),
      );
    }
  }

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
          'Bananen ist schon auf der Liste. Lange drücken zum Bearbeiten, '
          'tippen zum Abhaken.',
      'en':
          'Bananen is already on the list. Long-press to edit, tap to tick '
          'off.',
    };

    /// What screen readers get instead (job 501, addendum): their own
    /// gestures, not a touch hold and tap.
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

    testWidgets('a tap on the outlined row ticks it off, the sheet stays '
        'and the field clears', (tester) async {
      await pumpList(tester, seed: bananen);
      await open(tester);
      await type(tester, 'Bananen');
      await tester.tap(rowOf('Bananen'));
      await tester.pumpAndSettle();
      expect(active(tester, 'Bananen'), isEmpty);
      expect(sheetCubit(tester).state.open, isTrue);
      expect(tester.widget<TextField>(field()).controller!.text, isEmpty);
      expect(find.text('Bananen abgehakt'), findsOneWidget);
      expect(hintOf('de'), findsNothing);
    });

    testWidgets('a tap on its hint ticks it off too', (tester) async {
      await pumpList(tester, seed: bananen);
      await open(tester);
      await type(tester, 'Bananen');
      await tester.tap(hintOf('de'));
      await tester.pumpAndSettle();
      expect(active(tester, 'Bananen'), isEmpty);
      expect(sheetCubit(tester).state.open, isTrue);
    });

    testWidgets('a hold on the outlined row closes the sheet and edits it', (
      tester,
    ) async {
      await pumpList(tester, seed: bananen);
      await open(tester);
      await type(tester, 'Bananen');
      await tester.longPress(rowOf('Bananen'));
      await tester.pumpAndSettle();
      expect(sheetCubit(tester).state.open, isFalse);
      expect(key('edit-sheet'), findsOneWidget);
      expect(active(tester, 'Bananen').single.quantity, '6');
    });

    testWidgets("only the outlined row takes a screen reader's tap and "
        'hold', (tester) async {
      final semantics = tester.ensureSemantics();
      await pumpList(tester, seed: bananen);
      await open(tester);
      await type(tester, 'Bananen');
      SemanticsData data(String name) => tester
          .getSemantics(rowSemantics(active(tester, name).single.id))
          .getSemanticsData();
      expect(data('Bananen').hasAction(SemanticsAction.tap), isTrue);
      expect(data('Bananen').hasAction(SemanticsAction.longPress), isTrue);
      expect(
        tester.getSemantics(rowSemantics(active(tester, 'Bananen').single.id)),
        isSemantics(
          hasTapAction: true,
          hasLongPressAction: true,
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
          repo.rows.values.where((i) => i.name == 'Bananen'),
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
