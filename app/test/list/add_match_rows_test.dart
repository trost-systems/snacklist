import 'dart:io';

import 'package:family_groceries/analytics/analytics.dart';
import 'package:family_groceries/analytics/events.dart';
import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/localizations.dart';
import 'package:family_groceries/core/theme.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/list_cubit.dart';
import 'package:family_groceries/list/list_screen.dart';
import 'package:family_groceries/list/model.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../design/fonts.dart';
import 'fake_repository.dart';
import 'memory_cache.dart';

/// Job 473's review screenshots, only when it is set:
///   SCREENSHOT_DIR=$PWD/../docs/screenshots/473 flutter test --update-goldens \
///     test/list/add_match_rows_test.dart
final _screenshots = Platform.environment['SCREENSHOT_DIR'];

/// Every event the list sends, checked against the allow-list.
class _Tracked() implements Analytics {
  final events = <(String, Map<String, Object>)>[];

  @override
  void track(String event, [Map<String, Object> properties = const {}]) {
    checkEvent(event, properties);
    events.add((event, properties));
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  late FakeRepository repo;
  late _Tracked tracked;

  setUpAll(loadAppFonts);

  const phone = Size(390, 844);

  Future<void> pumpList(
    WidgetTester tester, {
    required void Function(FakeRepository repo) seed,
    Size size = phone,
    double textScale = 1,
    double keyboard = 0,
  }) async {
    tester.view
      ..devicePixelRatio = 3
      ..physicalSize = size * 3
      ..padding = FakeViewPadding(
        top: 47.0 * 3,
        bottom: keyboard > 0 ? 0 : 34.0 * 3,
      )
      ..viewInsets = FakeViewPadding(bottom: keyboard * 3);
    addTearDown(tester.view.reset);
    tester.platformDispatcher.textScaleFactorTestValue = textScale;
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    tracked = _Tracked();
    repo = FakeRepository()
      ..remoteAdd('Joghurt', storeId: 'lidl', categoryId: 'chilled');
    seed(repo);
    final list = ListCubit(
      repo,
      MemoryListCache(),
      userId: 'peter',
      analytics: tracked,
    )..start();
    final flags = Flags(forced: {inputStableRowsFlag});
    addTearDown(list.close);
    addTearDown(flags.close);
    await tester.pumpWidget(
      MultiBlocProvider(
        providers: [
          BlocProvider.value(value: flags),
          BlocProvider.value(value: list),
        ],
        child: MaterialApp.router(
          theme: appTheme(Brightness.light),
          localizationsDelegates: appLocalizationsDelegates,
          supportedLocales: AppLocalizations.supportedLocales,
          locale: const Locale('de'),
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

  Finder keyed(bool Function(String) test) => find.byWidgetPredicate((w) {
    final k = w.key;
    return k is ValueKey<String> && test(k.value);
  });

  /// The [n]th widget [keyed] finds, or nothing: `.at` throws past the end.
  Finder nth(bool Function(String) test, int n) {
    final found = keyed(test).evaluate().toList();
    return n < found.length
        ? find.byWidget(found[n].widget)
        : find.byKey(const ValueKey('no-such-row'));
  }

  /// 'match-N': the Nth match tile (keyed by content since job 340);
  /// 'match-plus': the first suggestion row, the + row.
  Finder key(String key) {
    if (RegExp(r'^match-\d+$').hasMatch(key)) {
      return nth(
        (v) => v.startsWith('match-') && v != 'match-note',
        int.parse(key.substring(6)),
      );
    }
    if (key == 'match-plus') {
      return nth((v) => v.startsWith('suggestion-'), 0);
    }
    return find.byKey(ValueKey(key));
  }

  Finder field() => key('add-item-field');
  Finder sheet() => key('add-sheet');
  Finder inSheet(Finder f) => find.descendant(of: sheet(), matching: f);
  Finder textIn(String k, String text) =>
      find.descendant(of: key(k), matching: find.text(text));

  ListState listState(WidgetTester tester) =>
      tester.element(field()).read<ListCubit>().state;
  List<Item> named(WidgetTester tester, String name) => [
    for (final item in listState(tester).items.values)
      if (item.name == name) item,
  ];
  String typed(WidgetTester tester) => tester
      .widget<EditableText>(
        find.descendant(of: field(), matching: find.byType(EditableText)),
      )
      .controller
      .text;

  /// The match events, an outcome after a colon.
  List<String> matchEvents() => [
    for (final (event, properties) in tracked.events)
      if (event.startsWith('add_match'))
        [event, ?properties['outcome']].join(':'),
  ];

  Future<void> type(WidgetTester tester, String text) async {
    await tester.tap(field());
    await tester.pumpAndSettle();
    await tester.enterText(field(), text);
    await tester.pumpAndSettle();
  }

  Future<void> shoot(String name) async {
    if (_screenshots case final dir?) {
      await expectLater(
        find.byType(MaterialApp),
        matchesGoldenFile(Uri.file('$dir/$name.png')),
      );
    }
  }

  Future<void> enter(WidgetTester tester) async {
    await tester.testTextInput.receiveAction(TextInputAction.send);
    await tester.pumpAndSettle();
  }

  group('a ticked match', () {
    void eggs(FakeRepository repo) => repo.remoteAdd(
      'Eier',
      quantity: '10',
      storeId: 'lidl',
      status: ItemStatus.bought,
    );

    testWidgets('a back-on-the-list row; Enter puts it back as it was', (
      tester,
    ) async {
      await pumpList(tester, seed: eggs);
      await type(tester, 'Eier');
      expect(textIn('match-0', '10× Eier'), findsOneWidget);
      expect(textIn('match-0', 'Lidl'), findsOneWidget);
      expect(inSheet(find.byIcon(Icons.keyboard_return)), findsNothing);
      expect(
        find.descendant(
          of: key('match-plus'),
          matching: find.byIcon(Icons.keyboard_return),
        ),
        findsNothing,
      );
      await enter(tester);
      final back = named(tester, 'Eier').single;
      expect(back.status, ItemStatus.active);
      expect((back.quantity, back.storeId), ('10', 'lidl'));
      expect(
        inSheet(find.text('Wieder auf der Liste: 10× Eier')),
        findsOneWidget,
      );
      expect(typed(tester), isEmpty);
      expect(matchEvents().last, 'add_match_outcome:readd');
    });

    testWidgets('a tap on the row puts it back too', (tester) async {
      await pumpList(tester, seed: eggs);
      await type(tester, 'Eier');
      await tester.tap(key('match-0'));
      await tester.pumpAndSettle();
      expect(named(tester, 'Eier').single.status, ItemStatus.active);
    });
  });

  group('no match', () {
    for (final (onList, typedText) in [
      ('Hafermilch', 'Milch'),
      ('Oat milk', 'Milk'),
      ('Milch', 'Hafermilch'),
      ('Schaufel', 'Schäufele'),
      ('Schäufele', 'Schaufel'),
      ('beer', 'Beeren'),
    ]) {
      testWidgets('$onList open, $typedText typed: only suggestions appear', (
        tester,
      ) async {
        await pumpList(tester, seed: (repo) => repo.remoteAdd(onList));
        await type(tester, typedText);
        await shoot('no-match-$typedText');
        expect(key('match-0'), findsNothing);
        expect(key('add-suggestions'), findsOneWidget);
        expect(matchEvents(), isEmpty);
      });
    }
  });

  group('large text, above the keyboard', () {
    for (final (size, keyboard) in [
      (phone, 336.0),
      (const Size(360, 640), 280.0),
    ]) {
      testWidgets('${size.width.toInt()}×${size.height.toInt()} at 200 %: '
          'the + row and the field stay in view', (tester) async {
        await pumpList(
          tester,
          size: size,
          textScale: 2,
          keyboard: keyboard,
          seed: (repo) {
            repo
              ..stores = Catalog(stores: repo.stores)
                  .withStoreName('lidl', 'Hofladen Sonnenhang')
                  .stores
              ..categories = Catalog(categories: repo.categories)
                  .withName('chilled', 'Vorrat & Konserven')
                  .categories
              ..remoteAdd(
                'Milch',
                storeId: 'lidl',
                brand: 'Weihenstephan',
                properties: '1,5 %',
                categoryId: 'chilled',
              )
              ..remoteAdd('Milch', storeId: 'lidl', properties: 'laktosefrei');
          },
        );
        await type(tester, 'Milch');
        expect(inSheet(find.text('Milch')), findsWidgets);
        final view = Rect.fromLTRB(0, 47, size.width, size.height - keyboard);
        for (final k in ['add-suggestions', 'add-item-field']) {
          final rect = tester.getRect(key(k));
          expect(
            view.contains(rect.topLeft) &&
                view.contains(rect.bottomRight - const Offset(0.01, 0.01)),
            isTrue,
            reason: '$k at $rect, outside $view',
          );
        }
        final rows = tester.getRect(key('add-suggestions'));
        expect(rows.top, greaterThanOrEqualTo(view.top));
        expect(
          rows.bottom,
          lessThanOrEqualTo(tester.getRect(field()).top + 0.5),
        );
        expect(tester.takeException(), isNull);
      });
    }
  });
}
