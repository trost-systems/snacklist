import 'dart:async';
import 'dart:io';

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/language.dart';
import 'package:family_groceries/core/market_preference.dart';
import 'package:family_groceries/design/look.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/list/chain_suggestions.dart';
import 'package:family_groceries/list/list_cubit.dart';
import 'package:family_groceries/list/list_repository.dart';
import 'package:family_groceries/list/list_view/chain_card.dart';
import 'package:family_groceries/list/list_view/glide.dart';
import 'package:family_groceries/list/list_view/item_row.dart';
import 'package:family_groceries/list/market_stores.dart';
import 'package:family_groceries/list/model.dart';
import 'package:family_groceries/list/store_app.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:family_groceries/shell/router.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:visibility_detector/visibility_detector.dart';

import '../design/market_fixture.dart';
import '../design/recording_art.dart';
import '../more/more_harness.dart';
import '../onboarding/entry_tour.dart';
import 'fake_repository.dart';
import 'item_targets.dart';
import 'list_preview.dart';
import 'retailer_fixtures.dart';

Finder _key(String id) => find.byKey(ValueKey(id));
Finder _item(String name) =>
    find.byWidgetPredicate((w) => w is ItemRow && w.item.name == name);

Finder _label(String id) => find.descendant(
  of: _key('store-row-$id'),
  matching: find.byType(TextButton),
);
final _move = _key('store-move-chemist');
final _back = find.byType(BackButton);
final _field = _key('name-dialog-field');
final _save = _key('name-dialog-confirm');

Future<void> _press(WidgetTester tester, Finder target) async {
  if (target.evaluate().isEmpty) {
    final scroll = find
        .byWidgetPredicate(
          (w) => w is Scrollable && w.axisDirection == AxisDirection.down,
        )
        .last;
    await tester.scrollUntilVisible(target, 86, scrollable: scroll);
  }
  await Scrollable.ensureVisible(tester.element(target), alignment: .5);
  await tester.pumpAndSettle();
  await tester.tap(target);
  await tester.pumpAndSettle();
  expect(tester.takeException(), isNull);
}

ListCubit _cubit(WidgetTester tester) =>
    tester.element(find.byType(MarketStoreList)).read<ListCubit>();

void _seed(FakeRepository repo, bool de) {
  seedRetailers(repo);
  repo
    ..lists = [
      HouseholdList(
        id: 'main',
        name: de ? 'Einkauf' : 'Groceries',
        position: 1,
      ),
    ]
    ..stores = [
      Store(
        id: 'corner',
        name: de ? 'Supermarkt' : 'Corner shop',
        sortOrder: 10,
      ),
      Store(id: 'bakery', name: de ? 'Bäckerei' : 'Bakery', sortOrder: 20),
      Store(id: 'chemist', name: de ? 'Drogerie' : 'Chemist', sortOrder: 30),
    ]
    ..layout = const []
    ..rows.clear()
    ..remoteAdd(
      de ? 'Olivenöl' : 'Olive oil',
      storeId: 'corner',
      properties: de ? 'Nativ extra' : 'Extra virgin',
    )
    ..remoteAdd(de ? 'Tomaten' : 'Tomatoes', storeId: 'corner', quantity: '4')
    ..remoteAdd(
      de ? 'Brot' : 'Bread',
      storeId: 'bakery',
      properties: de ? 'Sauerteig' : 'Sourdough',
    )
    ..remoteAdd(de ? 'Zahnpasta' : 'Toothpaste', storeId: 'chemist');
}

final class _GatedApps() implements StoreAppOpener {
  final packages = <String>[];
  Completer<bool>? gate;
  var links = 0;
  var canOpenStore = false;

  @override
  Future<bool> launchPackage(String package) {
    packages.add(package);
    return gate?.future ?? Future<bool>.value(false);
  }

  @override
  Future<bool> openLink(Uri url, {required bool appOnly}) async {
    links++;
    return canOpenStore;
  }
}

Future<FakeRepository> _shop(
  WidgetTester tester, {
  String location = editPath,
  MarketPalette color = MarketPalette.pickle,
  Brightness mode = Brightness.light,
  bool de = false,
  bool chains = false,
  bool preview = true,
  bool categories = false,
  double scale = 1,
  Size size = const Size(358, 780),
  StoreAppOpener? apps,
  void Function(FakeRepository repo)? seed,
}) async {
  appLook = Look.soft;
  addTearDown(() => appLook = Look.hex);
  final prefs = MarketPreference(PaletteCache(name: color.name));
  addTearDown(prefs.close);
  tester.platformDispatcher.textScaleFactorTestValue = scale;
  addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
  final home = Household(
    id: 'home',
    name: de ? 'Einkauf' : 'Groceries',
    listId: 'main',
    memberCount: 2,
    isDefault: true,
  );
  final run = await pumpMore(
    tester,
    app: true,
    location: location,
    size: size,
    showDebugBanner: false,
    pixelRatio: size.width > 800 ? 1 : 3,
    padding: size.height >= 700 && size.width < 800
        ? const EdgeInsets.only(top: 47, bottom: 34)
        : EdgeInsets.zero,
    initial: InHousehold('peter', home, [home]),
    flags: {
      if (preview) ...marketFlags,
      // Editable categories belong to the legacy household route.
      listDeclutterFlag,
      inputStableRowsFlag,
      if (!categories) hideCategoriesFlag,
      if (chains) openStoreAppFlag,
    },
    deviceBrightness: mode,
    device: [if (de) const Locale('de', 'DE') else const Locale('en', 'GB')],
    language: AppLanguage.byCode(de ? 'de' : 'en'),
    preference: prefs,
    storeApps: apps,
    seed: (repo) {
      _seed(repo, de);
      seed?.call(repo);
    },
  );
  if (Platform.environment['SCREENSHOT_DIR'] != null) {
    final context = tester.element(find.byType(Scaffold).first);
    await tester.runAsync(() async {
      await loadRecordingArt(context);
      for (final name in [color.name, 'bag', 'sprig-full', 'sprig-reverse']) {
        await precacheImage(AssetImage('assets/market/$name.png'), context);
      }
    });
  }
  if (location == listPath) {
    tester.element(_key('list-edit')).read<ListCubit>().dismissHint();
  }
  run.repo.emitStatus?.call(ConnectionStatus.online);
  await tester.pumpAndSettle();
  expect(tester.takeException(), isNull);
  return run.repo;
}

List<String> _order(FakeRepository repo) => [
  for (final store in repo.stores) store.id,
];
const _before = ['corner', 'bakery', 'chemist'];
const _after = ['chemist', 'corner', 'bakery'];

Future<void> _trip(
  WidgetTester tester,
  MarketPalette color,
  Brightness mode, {
  bool de = false,
}) async {
  final id = 'stores-${color.name}-${mode.name}${de ? '-de' : ''}';
  final repo = await _shop(
    tester,
    location: listPath,
    color: color,
    mode: mode,
    de: de,
    chains: true,
  );
  final tour = EntryTour(tester, id);
  final list = _key('list-edit');
  final paste = _item(de ? 'Zahnpasta' : 'Toothpaste');
  final oil = _item(de ? 'Olivenöl' : 'Olive oil');
  final first = _key('store-position-0');
  double top(Finder f) => tester.getTopLeft(f).dy;
  expect(top(paste), greaterThan(top(oil)));
  expect(find.text(de ? 'Läden' : 'Stores'), findsOneWidget);
  await tour.frame('list', {'order': list});
  await tour.beat('stores-open', list);
  expect(find.byType(MarketStoreList), findsOneWidget);
  expect(_key('store-delete-chemist'), findsNothing);
  await tour.frame('order', {'move': _move, 'startBack': _back});
  await tour.beat('stores-move', _move, releaseAt: 7);
  expect(repo.catalogCalls, isEmpty);
  await tour.frame('move', {
    'first': first,
    'second': _key('store-position-1'),
    'third': _key('store-position-2'),
    'stay': _key('store-move-close'),
  });
  await tour.beat('stores-first', first, releaseAt: 7);
  expect(_order(repo), _after);
  expect(top(_label('chemist')), lessThan(top(_label('corner'))));
  expect(repo.catalogCalls, ['reorderStores(chemist, corner, bakery)']);
  await tour.frame('changed', {'back': _back, 'details': _label('corner')});
  await tour.beat('stores-back', _back);
  expect(top(paste), lessThan(top(oil)));
  expect(repo.rows.values.every((i) => i.status == ItemStatus.active), isTrue);
  await tour.frame('result', {'edit': list});
  await tour.beat('stores-edit', list);
  // This route takes the same picker in the other direction. The choice
  // index excludes the store being moved. Keep it aligned in both orders.
  await _press(tester, _move);
  await _press(tester, _key('store-position-1'));
  expect(_order(repo), ['corner', 'chemist', 'bakery']);
  await tour.frame('middle', {'trySecond': _back, 'moveAgain': _move});
  await _press(tester, _back);
  expect(top(paste), greaterThan(top(oil)));
  expect(top(paste), lessThan(top(_item(de ? 'Brot' : 'Bread'))));
  await tour.frame('alternate', {'secondOrder': list});
  await _press(tester, list);
  await _press(tester, _move);
  await tour.frame('again', {
    'up': first,
    'here': _key('store-position-1'),
    'last': _key('store-position-2'),
    'middleClose': _key('store-move-close'),
  });
  await _press(tester, first);
  await tour.beat('stores-details', _label('corner'));
  final remove = _key('store-delete-corner');
  await tour.frame('details', {
    'remove': remove,
    'detailsBack': _back,
    'rename': _key('store-rename'),
    'connect': _key('store-chain-connect'),
  });
  final alternate = de ? 'Dorfladen' : 'Village shop';
  final original = repo.stores[1].name;
  await _press(tester, _key('store-rename'));
  await tour.frame('rename', {
    'enter': _field,
    'cancelName': _key('name-dialog-cancel'),
    'unchanged': _save,
  });
  await tester.enterText(_field, alternate);
  await tester.pumpAndSettle();
  await tour.frame('typed', {
    'save': _save,
    'cancelEdit': _key('name-dialog-cancel'),
  });
  await _press(tester, _save);
  expect(repo.stores[1].name, alternate);
  await tour.frame('renamed', {'namedBack': _back});
  await _press(tester, _back);
  await tour.frame('named', {'newBack': _back});
  await _press(tester, _back);
  expect(find.text(alternate), findsOneWidget);
  expect(top(paste), lessThan(top(oil)));
  await tour.frame('shop');
  await _press(tester, list);
  await _press(tester, _label('corner'));
  await _press(tester, _key('store-rename'));
  await tester.enterText(_field, original);
  await tester.pumpAndSettle();
  await _press(tester, _save);
  await tour.beat('stores-remove', remove);
  expect(
    find.textContaining(de ? '2 offene Artikel' : '2 open items'),
    findsOneWidget,
  );
  await tour.frame('confirm', {
    'cancel': _key('market-cancel'),
    'confirm': _key('market-confirm'),
  });
  await _press(tester, _key('market-cancel'));
  expect(_order(repo), _after);
  await _press(tester, remove);
  await tour.beat('stores-confirm', _key('market-confirm'));
  expect(_order(repo), ['chemist', 'bakery']);
  expect(repo.rows, hasLength(4));
  expect(repo.rows.values.where((i) => i.storeId == null), hasLength(2));
  expect(repo.rows.values.every((i) => i.status == ItemStatus.active), isTrue);
  await tour.frame('removed', {'done': _back});
  await tour.beat('stores-done', _back);
  expect(oil, findsOneWidget);
  expect(top(oil), greaterThan(top(paste)));
  await tour.frame('kept');
  tour.save('');
}

/// The same store draft, with and without a shortcut. Simulate an addition
/// from the shopper's other device, so the launch arrow and tip are easy
/// to compare. Never launch an installed app or ask for an account.
Future<void> _shortcut(
  WidgetTester tester,
  MarketPalette color,
  Brightness mode, {
  required bool skip,
}) async {
  final id = 'shortcut-${color.name}-${mode.name}';
  final detector = VisibilityDetectorController.instance;
  final interval = detector.updateInterval;
  detector.updateInterval = Duration.zero;
  addTearDown(() => detector.updateInterval = interval);
  final apps = FakeStoreApps();
  final repo = await _shop(
    tester,
    location: listPath,
    chains: true,
    apps: apps,
    color: color,
    mode: mode,
    seed: (r) {
      r
        ..stores = const [
          Store(id: 'corner', name: 'Corner shop', sortOrder: 10),
          Store(id: 'bakery', name: 'Bakery', sortOrder: 20),
        ]
        ..rows.clear()
        ..remoteAdd('Bread', storeId: 'bakery')
        ..remoteAdd('Olive oil', storeId: 'corner')
        ..remoteAdd('Tomatoes', storeId: 'corner');
    },
  );
  final tour = EntryTour(tester, id);
  final add = _key('store-add');
  final pick = _key('chain-suggestion-lidl-DE');
  final link = _key('store-app-connect');
  final plain = _key('store-app-skip');
  final cancel = _key('name-dialog-cancel');
  await _press(tester, _key('list-edit'));
  if (!skip) {
    await tour.frame('stores', {'add': add});
    await tour.beat('shortcut-add', add);
    await tour.frame('name', {'enter': _field, 'cancel': cancel});
  } else {
    await _press(tester, add);
  }
  if (!skip &&
      Platform.environment['SCREENSHOT_DIR'] != null &&
      Platform.environment['MARKET_FILM'] == id) {
    for (var i = 0; i < 30; i++) {
      if (const {0: 'L', 5: 'Li', 9: 'Lid', 15: 'Lidl'}[i] case final text?) {
        await tester.enterText(_field, text);
      }
      await tester.pump(const Duration(microseconds: 33333));
      await shoot('first-motion-shortcut-type-$i');
    }
  } else {
    await tester.enterText(_field, 'Lidl');
    await tester.pump();
    await tester.pump(chainSuggestionDelay);
  }
  await tester.pumpAndSettle();
  if (!skip) {
    await tour.frame('typed', {'pick': pick, 'next': _save, 'close': cancel});
    await tour.beat('shortcut-choose', pick, releaseAt: 6);
    await tour.frame('app', {
      'link': link,
      'skip': plain,
      'edit': _key('store-app-back'),
    });
    expect(repo.stores, hasLength(2));
    await tour.beat('shortcut-connect', link, releaseAt: 8);
  } else {
    await _press(tester, _save);
    await _press(tester, plain);
  }
  expect(repo.stores.map((s) => s.name), ['Corner shop', 'Bakery', 'Lidl']);
  final store = repo.stores.last;
  expect(store.retailer?.key, skip ? null : lidl.key);
  repo.emitItem!(repo.remoteAdd('Salt', storeId: store.id, addedBy: 'peter'));
  await tester.pump(ChainCard.settle);
  await tester.pumpAndSettle();
  expect(_key('chain-card-${store.id}'), findsNothing);
  if (!skip) {
    await tour.frame('added', {'back': _back});
    await tour.beat('shortcut-back', _back);
  } else {
    await _press(tester, _back);
  }
  expect(_item('Salt'), findsOneWidget);
  expect(_key('store-app-${store.id}'), skip ? findsNothing : findsOneWidget);
  expect(apps.opened, isEmpty);
  await tour.frame(skip ? 'plain' : 'linked');
  if (!skip) {
    tour.save('');
  }
}

Future<void> _keyboard(WidgetTester tester, double height) async {
  final view = tester.view;
  final padding = view.viewPadding;
  view
    ..padding = FakeViewPadding(
      left: padding.left,
      top: padding.top,
      bottom: height > 0 ? 0 : padding.bottom,
      right: padding.right,
    )
    ..viewInsets = FakeViewPadding(bottom: height * view.devicePixelRatio);
  await tester.pumpAndSettle();
  expect(tester.takeException(), isNull);
}

void main() {
  setUpAll(loadListFonts);
  setUpAll(fakeSupabase);

  void fromAssistant(FakeRepository repo) {
    repo
      ..stores = const [Store(id: 'corner', name: 'Lidl', sortOrder: 10)]
      ..rows.clear()
      ..remoteAdd('Bread', storeId: 'corner')
      ..remoteAdd('Olive oil', storeId: 'corner')
      ..remoteAdd('Tomatoes', storeId: 'corner')
      ..remoteAdd('Toothpaste', storeId: 'corner');
  }

  Future<void> waitForMatch(WidgetTester tester) async {
    await tester.pump(ChainCard.settle);
    await tester.pumpAndSettle();
  }

  testWidgets('A store from an assistant keeps the first grocery still', (
    tester,
  ) async {
    final repo = await _shop(
      tester,
      location: listPath,
      chains: true,
      seed: fromAssistant,
    );
    final bread = _item('Bread');
    final before = tester.getRect(bread);
    await waitForMatch(tester);
    expect(tester.getRect(bread), before);
    expect(repo.retailerCountries, isEmpty);
    expect(find.byType(ChainCard), findsNothing);
    expect(_key('store-app-corner'), findsNothing);
    await shoot('stores-chain-shopping');
    await _press(tester, _key('list-edit'));
    final add = _key('store-add');
    final button = tester.getRect(add);
    await waitForMatch(tester);
    expect(tester.getRect(add), button);
    expect(find.text('Is this Lidl (Germany)?'), findsOneWidget);
    expect(_key('chain-card-progress'), findsNothing);
    expect(repo.stores.single.retailer, isNull);
    final yes = _key('chain-question-yes');
    for (final action in [yes, _key('chain-question-no')]) {
      expect(tester.getRect(action).shortestSide, greaterThanOrEqualTo(48));
    }
    await shoot('stores-chain-match');
    await _press(tester, yes);
    expect(repo.stores.single.retailer, lidl);
    expect(_key('chain-question'), findsNothing);
    await _press(tester, _back);
    expect(_key('store-app-corner'), findsOneWidget);
    expect(find.textContaining('Lidl Plus'), findsOneWidget);
    expect(find.byIcon(Icons.open_in_new), findsOneWidget);
    await shoot('stores-chain-result');
    await _press(tester, _key('store-app-tip-close'));
    expect(_key('store-app-tip'), findsNothing);
    expect(_key('store-app-corner'), findsOneWidget);
    expect(repo.rows, hasLength(4));
  });

  testWidgets('Match progress, large type and choosing neither chain', (
    tester,
  ) async {
    final repo = await _shop(
      tester,
      de: true,
      chains: true,
      color: MarketPalette.berry,
      mode: Brightness.dark,
      size: const Size(320, 568),
      scale: 2,
      seed: (r) => r.stores = const [
        Store(id: 'corner', name: 'Lidl', sortOrder: 10),
        Store(id: 'bakery', name: 'Aldi', sortOrder: 20),
      ],
    );
    final no = _key('chain-question-no');
    await waitForMatch(tester);
    // The footer is built when scrolled into the viewport.
    await tester.scrollUntilVisible(
      _key('store-add'),
      150,
      scrollable: find
          .descendant(
            of: _key('stores-screen'),
            matching: find.byType(Scrollable),
          )
          .first,
    );
    await tester.pumpAndSettle();
    await waitForMatch(tester);
    expect(find.text('1 / 2'), findsOneWidget);
    final heading = find.byWidgetPredicate(
      (w) =>
          w is Text &&
          (w.semanticsLabel ?? w.data) == 'Ist das Lidl (Deutschland)?',
    );
    expect(heading, findsOneWidget);
    expect(tester.widget<Text>(heading).data, contains('Deutschland'));
    await Scrollable.ensureVisible(tester.element(heading));
    await tester.pumpAndSettle();
    await shoot('stores-chain-first');
    await tester.ensureVisible(no);
    await tester.pumpAndSettle();
    await shoot('stores-chain-no');
    await _press(tester, no);
    expect(repo.stores.first.retailerAnswered, isTrue);
    expect(repo.stores.first.retailer, isNull);
    expect(find.text('2 / 2'), findsOneWidget);
    await tester.ensureVisible(_key('chain-question-aldi-sued-DE'));
    await tester.pumpAndSettle();
    await shoot('stores-chain-pick');
    await _press(tester, _key('chain-question-none'));
    await waitForMatch(tester);
    expect(_key('chain-question'), findsNothing);
    expect(repo.stores.last.retailerAnswered, isTrue);
    expect(repo.stores.last.retailer, isNull);
  });

  testWidgets(
    'A rejected match returns. A renamed store loses its old question',
    (tester) async {
      final repo = await _shop(tester, chains: true, seed: fromAssistant);
      await waitForMatch(tester);
      repo.reject = true;
      final yes = _key('chain-question-yes');
      await _press(tester, yes);
      expect(_cubit(tester).state.catalog.stores.single.retailer, isNull);
      expect(yes, findsOneWidget);
      expect(repo.catalogCalls, isEmpty);
      final stale = tester.widget<MarketButton>(yes).onPressed!;
      await _cubit(tester).renameStore('corner', 'REWE');
      stale();
      await tester.pump();
      expect(find.text('Is this Lidl (Germany)?'), findsNothing);
      expect(repo.catalogCalls, ['renameStore(corner, REWE)']);
      await waitForMatch(tester);
      expect(find.text('Is this REWE (Germany)?'), findsOneWidget);
      expect(repo.stores.single.retailer, isNull);
    },
  );

  testWidgets('A slow rejected answer cannot put progress before one', (
    tester,
  ) async {
    final repo = await _shop(tester, chains: true, seed: fromAssistant);
    await waitForMatch(tester);
    final wait = Completer<void>();
    repo
      ..reject = true
      ..retailerAnswerGate = wait;
    await _press(tester, _key('chain-question-yes'));
    expect(_key('chain-question'), findsNothing);
    await waitForMatch(tester);
    wait.complete();
    await tester.pumpAndSettle();
    repo
      ..stores = [
        ...repo.stores,
        const Store(id: 'bakery', name: 'REWE', sortOrder: 20),
      ]
      ..emitCatalogChanged?.call();
    await tester.pumpAndSettle();
    await waitForMatch(tester);
    expect(find.text('1 / 2'), findsOneWidget);
    expect(find.text('Is this Lidl (Germany)?'), findsOneWidget);
  });

  testWidgets('Returning online offers the match in Stores', (tester) async {
    final repo = await _shop(tester, chains: true, seed: fromAssistant);
    await waitForMatch(tester);
    final yes = _key('chain-question-yes');
    expect(yes, findsOneWidget);
    repo.online = false;
    repo.emitStatus!(ConnectionStatus.offline);
    await tester.pumpAndSettle();
    expect(yes, findsNothing);
    expect(repo.catalogCalls, isEmpty);
    repo.online = true;
    repo.emitStatus!(ConnectionStatus.online);
    await tester.pumpAndSettle();
    await waitForMatch(tester);
    expect(yes, findsOneWidget);
    expect(repo.stores.single.retailerAnswered, isFalse);
  });

  testWidgets('Store apps off leaves no match or lookup in Stores', (
    tester,
  ) async {
    final repo = await _shop(tester, seed: fromAssistant);
    await waitForMatch(tester);
    expect(find.byType(ChainCard), findsNothing);
    expect(repo.retailerCountries, isEmpty);
    expect(_key('store-add'), findsOneWidget);
  });

  testWidgets('A stale category setting keeps chain questions in Stores', (
    tester,
  ) async {
    await _shop(
      tester,
      location: listPath,
      chains: true,
      categories: true,
      seed: fromAssistant,
    );
    await waitForMatch(tester);
    expect(find.text('Is your “Lidl” the chain Lidl (Germany)?'), findsNothing);
    expect(_key('chain-card-progress'), findsNothing);
    await _press(tester, _key('list-edit'));
    await waitForMatch(tester);
    expect(find.text('Is this Lidl (Germany)?'), findsOneWidget);
  });

  for (final color in MarketPalette.values) {
    for (final mode in Brightness.values) {
      for (final skip in [false, true]) {
        testWidgets(
          'Checkout · ${color.name} ${mode.name} · skip app $skip',
          (tester) => _shortcut(tester, color, mode, skip: skip),
        );
      }
      testWidgets(
        'Stores · ${color.name} ${mode.name} · the order and the list',
        (tester) => _trip(tester, color, mode),
      );
    }
  }
  testWidgets(
    'Läden · deutsch',
    (tester) => _trip(tester, MarketPalette.berry, Brightness.dark, de: true),
  );
  testWidgets('Drag the numbered button up and down, without opening details', (
    tester,
  ) async {
    final repo = await _shop(tester);
    final start = tester.getCenter(_move);
    final first = tester.getCenter(_key('store-move-corner'));
    Future<void> drag(double distance) async {
      final origin = tester.getCenter(_move);
      final gesture = await tester.startGesture(origin);
      var index = 0;
      final film =
          distance < 0 &&
          Platform.environment['MARKET_FILM'] == 'stores-pickle-light';
      Future<void> advance() async {
        await tester.pump(const Duration(microseconds: 33333));
        if (film) {
          await shoot('first-motion-stores-drag-${index++}');
        }
      }

      for (var i = 0; i < 4; i++) {
        await advance();
      }
      for (var i = 1; i <= 24; i++) {
        final dy = Curves.easeInOutCubic.transform(i / 24) * distance;
        await gesture.moveTo(origin + Offset(0, dy));
        await advance();
        if (i == 13 && distance < 0) {
          await shoot('stores-drag');
        }
      }
      await gesture.up();
      for (var i = 0; i < 18; i++) {
        await advance();
      }
    }

    await drag(first.dy - start.dy);
    await tester.pumpAndSettle();
    expect(_order(repo), _after);
    expect(_key('store-details'), findsNothing);
    expect(_key('store-move-close'), findsNothing);
    expect(
      tester.takeAnnouncements(),
      contains(isAccessibilityAnnouncement('Chemist, Stop 1 of 3')),
    );
    await drag(start.dy - first.dy);
    await tester.pumpAndSettle();
    expect(_order(repo), _before);
    expect(repo.catalogCalls, hasLength(2));
    expect(tester.takeException(), isNull);
  });

  testWidgets(
    'Tab and Enter open one move, cancel and repeat without a write',
    (tester) async {
      final repo = await _shop(tester);
      final label = _label('chemist');
      final button = tester.getRect(_move);
      expect(button.shortestSide, greaterThanOrEqualTo(48));
      expect(button.overlaps(tester.getRect(label)), isFalse);
      expect(find.bySemanticsLabel('Move Chemist'), findsOneWidget);
      for (
        var i = 0;
        i < 10 &&
            !Focus.of(
              tester.element(
                find.descendant(
                  of: _move,
                  matching: find.byIcon(Icons.drag_indicator_rounded),
                ),
              ),
            ).hasFocus;
        i++
      ) {
        await tester.sendKeyEvent(LogicalKeyboardKey.tab);
        await tester.pumpAndSettle();
      }
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.pumpAndSettle();
      expect(_key('store-position-0'), findsOneWidget);
      await tester.sendKeyEvent(LogicalKeyboardKey.escape);
      await tester.pumpAndSettle();
      expect(_key('store-move-close'), findsNothing);
      await _press(tester, _move);
      await _press(tester, _key('store-move-close'));
      expect(repo.catalogCalls, isEmpty);
      await _press(tester, _move);
      await _press(tester, _key('store-position-1'));
      expect(_order(repo), ['corner', 'chemist', 'bakery']);
      expect(repo.catalogCalls, hasLength(1));
      expect(
        tester.takeAnnouncements(),
        contains(isAccessibilityAnnouncement('Chemist, Stop 2 of 3')),
      );
    },
  );

  for (final reduce in [false, true]) {
    testWidgets('Tap moves the neighbours once, reduced motion $reduce', (
      tester,
    ) async {
      tester.platformDispatcher.accessibilityFeaturesTestValue =
          FakeAccessibilityFeatures(disableAnimations: reduce);
      addTearDown(
        tester.platformDispatcher.clearAccessibilityFeaturesTestValue,
      );
      final repo = await _shop(tester);
      await _press(tester, _move);
      await tester.tap(_key('store-position-0'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 100));
      // The order is already committed. Only the paint moves.
      expect(_order(repo), _after);
      Offset shift(String id) => tester
          .renderObject<RenderGlide>(
            find.descendant(
              of: _key('store-row-$id'),
              matching: find.byType(Glide),
            ),
          )
          .paintShift;
      expect(shift('corner').dy, reduce ? equals(0) : lessThan(0));
      expect(shift('bakery').dy, reduce ? equals(0) : lessThan(0));
      expect(shift('chemist'), Offset.zero);
      await tester.pumpAndSettle();
      expect(shift('corner'), Offset.zero);
      expect(shift('bakery'), Offset.zero);
      expect(_move.hitTestable(), findsOneWidget);
      expect(repo.catalogCalls, hasLength(1));
    });
  }

  testWidgets('No second write while moving, rejection rolls it back', (
    tester,
  ) async {
    final repo = await _shop(tester);
    final hold = Completer<void>();
    repo
      ..storeOrderGate = hold
      ..reject = true;
    await _press(tester, _move);
    await _press(tester, _key('store-position-0'));
    Iterable<String> screenOrder() =>
        _cubit(tester).state.catalog.stores.map((s) => s.id);
    expect(screenOrder(), _after);
    expect(_order(repo), _before, reason: 'still saving');
    expect(tester.widget<IconButton>(_move).onPressed, isNull);
    expect(tester.takeAnnouncements(), isEmpty);
    hold.complete();
    await tester.pumpAndSettle();
    expect(screenOrder(), _before);
    expect(_order(repo), _before);
    expect(tester.widget<IconButton>(_move).onPressed, isNotNull);
    expect(find.text('The change could not be saved.'), findsOneWidget);
    await shoot('stores-failed');
    expect(repo.catalogCalls, isEmpty);
  });

  testWidgets('Offline retains the same order and explains why', (
    tester,
  ) async {
    final repo = await _shop(tester);
    repo.online = false;
    repo.emitStatus!(ConnectionStatus.offline);
    await tester.pumpAndSettle();
    await _press(tester, _move);
    await _press(tester, _key('store-position-0'));
    expect(_order(repo), _before);
    expect(repo.catalogCalls, isEmpty);
    expect(find.text('Reordering needs a connection.'), findsOneWidget);
    await shoot('stores-offline');
  });

  testWidgets('A co-shopper changes the route while the picker is open', (
    tester,
  ) async {
    final repo = await _shop(tester);
    await _press(tester, _move);
    repo.stores = Catalog(stores: repo.stores)
        .withStoreOrder(['bakery', 'corner', 'chemist'])
        .stores;
    repo.emitCatalogChanged!();
    await tester.pump(const Duration(seconds: 1));
    await tester.pumpAndSettle();
    await _press(tester, _key('store-position-0'));
    expect(_order(repo), ['bakery', 'corner', 'chemist']);
    expect(repo.catalogCalls, isEmpty);
    expect(find.textContaining('The list has changed'), findsOneWidget);
    await shoot('stores-stale');
    await tester.pump(const Duration(seconds: 6));
    await tester.pumpAndSettle();
    await _press(tester, _move);
    await _press(tester, _key('store-position-0'));
    expect(_order(repo), ['chemist', 'bakery', 'corner']);
  });
  testWidgets('Empty to one, cancel and add without a chain', (tester) async {
    final repo = await _shop(
      tester,
      seed: (repo) {
        repo
          ..stores = const []
          ..rows.clear()
          ..members = repo.members.take(1).toList();
      },
    );
    final add = _key('store-add');
    expect(_key('stores-empty'), findsOneWidget);
    expect(find.textContaining('Everyone on this list'), findsNothing);
    await shoot('stores-empty');
    await _press(tester, add);
    expect(tester.widget<MarketButton>(_save).onPressed, isNull);
    await tester.enterText(_field, '   ');
    await tester.pumpAndSettle();
    expect(tester.widget<MarketButton>(_save).onPressed, isNull);
    await tester.testTextInput.receiveAction(TextInputAction.done);
    await tester.pumpAndSettle();
    expect(_field, findsOneWidget);
    await _press(tester, _key('name-dialog-cancel'));
    expect(repo.catalogCalls, isEmpty);
    await _press(tester, add);
    await tester.enterText(_field, '  Farm shop  ');
    await tester.pumpAndSettle();
    await shoot('stores-add');
    await _press(tester, _save);
    expect(_order(repo), ['new-Farm shop']);
    expect(_key('stores-empty'), findsNothing);
    expect(_key('store-move-new-Farm shop'), findsNothing);
    expect(find.textContaining('Everyone on this list'), findsNothing);
    await shoot('stores-solo');
    await _press(tester, _label('new-Farm shop'));
    expect(_key('store-chain-connect'), findsNothing);
    await _press(tester, _key('store-rename'));
    expect(tester.widget<TextField>(_field).controller!.text, 'Farm shop');
    await tester.enterText(_field, 'Farmers’ market');
    await tester.testTextInput.receiveAction(TextInputAction.done);
    await tester.pumpAndSettle();
    expect(repo.stores.single.name, 'Farmers’ market');
    await _press(tester, _back);
    expect(find.text('Farmers’ market'), findsOneWidget);
  });

  testWidgets('Rename keeps assignments and the unsaved value on errors', (
    tester,
  ) async {
    final repo = await _shop(tester, location: storeDetailsPath('corner'));
    await _press(tester, _key('store-rename'));
    await _keyboard(tester, 280);
    await tester.enterText(_field, 'bakery');
    await tester.pumpAndSettle();
    await _press(tester, _save);
    expect(find.textContaining('already exists.'), findsOneWidget);
    await shoot('stores-duplicate-keyboard');
    await _keyboard(tester, 0);
    await shoot('stores-duplicate');
    expect(repo.catalogCalls, isEmpty);
    repo.reject = true;
    await tester.enterText(_field, 'Village shop');
    await tester.pumpAndSettle();
    await _press(tester, _save);
    expect(tester.widget<TextField>(_field).controller!.text, 'Village shop');
    expect(find.text('The change could not be saved.'), findsOneWidget);
    await shoot('stores-retry');
    // Retry immediately without waiting for a timed notice to clear.
    await tester.tap(
      find.descendant(
        of: find.byType(SnackBar),
        matching: find.byType(IconButton),
      ),
    );
    await tester.pumpAndSettle();
    await shoot('stores-rename');
    await _press(tester, _save);
    expect(repo.stores.first.name, 'Village shop');
    expect(
      repo.rows.values.where((row) => row.storeId == 'corner'),
      hasLength(2),
    );
    expect(repo.catalogCalls, ['renameStore(corner, Village shop)']);
    await shoot('stores-renamed');
  });

  testWidgets('An app is optional for both suggestions and exact store names', (
    tester,
  ) async {
    final repo = await _shop(
      tester,
      chains: true,
      de: true,
      mode: Brightness.dark,
      color: MarketPalette.berry,
    );
    Future<void> start(String name) async {
      await _press(tester, _key('store-add'));
      await tester.enterText(_field, name);
      await tester.pump();
      await tester.pump(chainSuggestionDelay);
      await tester.pumpAndSettle();
    }

    await start('Re');
    final reweRow = _key('chain-suggestion-rewe-DE');
    expect(reweRow.hitTestable(), findsOneWidget);
    await shoot('shortcut-suggest');
    await _press(tester, reweRow);
    expect(repo.stores, hasLength(3));
    await shoot('shortcut-before-connect');
    await _press(tester, _key('store-app-back'));
    expect(repo.stores, hasLength(3));
    expect(tester.widget<TextField>(_field).controller!.text, 'Re');
    await _press(tester, reweRow);
    await _press(tester, _key('store-app-connect'));
    expect(repo.stores.last.retailer?.key, rewe.key);
    expect(_key('chain-question'), findsNothing);
    await start('Lidl');
    await _press(tester, _save);
    expect(repo.stores, hasLength(4));
    expect(find.text('Lidl Plus zuordnen'), findsOneWidget);
    await shoot('shortcut-exact');
    await _press(tester, _key('store-app-connect'));
    expect(repo.stores.last.retailer?.key, lidl.key);
    await start('Aldi');
    await _press(tester, _save);
    expect(repo.stores, hasLength(5));
    expect(_key('store-app-Aldi-aldi-sued-DE'), findsOneWidget);
    expect(_key('store-app-Aldi-aldi-nord-DE'), findsOneWidget);
    await shoot('shortcut-exact-two');
    await _press(tester, _key('store-app-skip'));
    expect(repo.stores.last.name, 'Aldi');
    expect(repo.stores.last.retailer, isNull);
    expect(repo.stores.last.retailerAnswered, isFalse);
    await waitForMatch(tester);
    expect(_key('chain-card-${repo.stores.last.id}'), findsNothing);
    await _press(tester, _label(repo.stores.last.id));
    expect(_key('store-chain-connect'), findsOneWidget);
  });

  testWidgets('A nickname can use an app or stay plain. Back saves nothing', (
    tester,
  ) async {
    final apps = FakeStoreApps();
    final repo = await _shop(tester, chains: true, apps: apps);
    await _press(tester, _key('store-add'));
    await tester.enterText(_field, 'By the station');
    await tester.pumpAndSettle();
    await _press(tester, _save);
    await shoot('shortcut-optional');
    final findApp = _key('store-app-find-By the station');
    await _press(tester, findApp);
    await _press(tester, _key('chain-picker-close'));
    expect(repo.catalogCalls, isEmpty);
    await _press(tester, findApp);
    await _press(tester, _key('chain-pick-lidl-DE'));
    expect(repo.stores, hasLength(3));
    await shoot('shortcut-optional-picked');
    await _press(tester, _key('store-app-connect'));
    expect(repo.stores.last.name, 'By the station');
    expect(repo.stores.last.retailer?.key, lidl.key);
    await _press(tester, _key('store-add'));
    await tester.enterText(_field, 'Re');
    await tester.pump();
    await tester.pump(chainSuggestionDelay);
    await tester.pumpAndSettle();
    await _press(tester, _key('chain-suggestion-rewe-DE'));
    await _press(tester, _key('store-app-skip'));
    expect(repo.stores.last.name, 'REWE');
    expect(repo.stores.last.retailer, isNull);
    await waitForMatch(tester);
    expect(_key('chain-card-${repo.stores.last.id}'), findsNothing);
    expect(apps.opened, isEmpty);
  });

  testWidgets('Store apps at large type. A failed save keeps the name', (
    tester,
  ) async {
    final repo = await _shop(
      tester,
      chains: true,
      size: const Size(320, 568),
      scale: 2,
    );
    await _press(tester, _key('store-add'));
    await tester.enterText(_field, 'Aldi');
    await tester.pumpAndSettle();
    await _press(tester, _save);
    await shoot('shortcut-app-large');
    await tester.sendKeyEvent(LogicalKeyboardKey.escape);
    await tester.pumpAndSettle();
    expect(repo.catalogCalls, isEmpty);
    await _press(tester, _save);
    repo.reject = true;
    await _press(tester, _key('store-app-skip'));
    expect(repo.stores, hasLength(3));
    expect(tester.widget<TextField>(_field).controller!.text, 'Aldi');
    repo.reject = false;
    await tester.pump(const Duration(seconds: 6));
    await tester.pumpAndSettle();
    await _press(tester, _save);
    await _press(tester, _key('store-app-Aldi-aldi-nord-DE'));
    expect(repo.stores.last.retailer?.key, aldiNord.key);
  });

  Future<FakeRepository> lastItem(
    WidgetTester tester,
    StoreAppOpener apps, {
    String name = 'Corner shop',
    String item = 'Bread',
    bool de = false,
  }) {
    final detector = VisibilityDetectorController.instance;
    final interval = detector.updateInterval;
    detector.updateInterval = Duration.zero;
    addTearDown(() => detector.updateInterval = interval);
    return _shop(
      tester,
      chains: true,
      location: listPath,
      apps: apps,
      mode: de ? Brightness.dark : Brightness.light,
      de: de,
      size: const Size(320, 568),
      scale: 2,
      seed: (r) {
        seedRetailers(r);
        r
          ..stores = [
            Store(
              id: 'corner',
              name: name,
              sortOrder: 10,
              retailer: de ? aldiNord : lidl,
              retailerAnswered: true,
            ),
          ]
          ..rows.clear()
          ..remoteAdd(item, storeId: 'corner');
      },
    );
  }

  for (final de in [true, false]) {
    testWidgets(
      'Last tick keeps the store app reachable at 200% in ${de ? 'DE' : 'EN'}',
      (tester) async {
        final apps = FakeStoreApps();
        final name = de
            ? 'Lebensmittelmarktfilialehauptbahnhofnord'
            : 'Corner shop';
        // The long German purchase makes Undo take its full three lines.
        final item = de ? 'Tomatenmark mit Basilikum' : 'Bread';
        final label = de ? 'ALDI Nord öffnen' : 'Open Lidl Plus';
        final package = de ? aldiNord.apps.single.android : lidlPlus.android;
        final repo = await lastItem(
          tester,
          apps,
          name: name,
          item: item,
          de: de,
        );
        final arrow = _key('store-app-corner');
        final open = _key('store-done-open');
        final close = _key('store-done-close');
        expect(
          tester.getSemantics(arrow),
          isSemantics(label: label, isButton: true, hasTapAction: true),
        );
        await tester.tap(arrow);
        await tester.pumpAndSettle();
        await tester.tap(checkboxForItem(item));
        await tester.pumpAndSettle();
        expect(arrow, findsNothing);
        expect(find.text(label), findsOneWidget);
        expect(
          tester.getSemantics(_key('store-done-title')),
          isSemantics(label: de ? '$name ist erledigt' : '$name is done'),
        );
        expect(
          tester.getSemantics(open),
          isSemantics(
            label: label,
            isButton: true,
            isFocusable: true,
            hasTapAction: true,
          ),
        );
        for (final target in [open, close]) {
          expect(target.hitTestable(), findsOneWidget);
          expect(tester.getRect(target).shortestSide, greaterThanOrEqualTo(48));
          expect(
            tester.getRect(target).bottom,
            lessThanOrEqualTo(tester.getTopLeft(find.byType(SnackBar)).dy),
          );
        }
        bool atOpen() => Focus.of(tester.element(find.text(label))).hasFocus;
        for (var i = 0; i < 12 && !atOpen(); i++) {
          await tester.sendKeyEvent(LogicalKeyboardKey.tab);
          await tester.pumpAndSettle();
        }
        expect(atOpen(), isTrue);
        await tester.sendKeyEvent(LogicalKeyboardKey.enter);
        await tester.pumpAndSettle();
        expect(apps.opened, [package, package]);
        if (de) {
          await tester.tap(close);
          await tester.pumpAndSettle();
          expect(open, findsNothing);
        } else {
          // A shared addition puts the shortcut back on the store. A
          // departing card must no longer accept a tap during the fade.
          repo.emitItem?.call(repo.remoteAdd('Butter', storeId: 'corner'));
          await tester.pump();
          await tester.pump(const Duration(milliseconds: 16));
          expect(arrow, findsOneWidget);
          expect(open, findsNothing);
          expect(find.bySemanticsLabel(label), findsOneWidget);
          await tester.pumpAndSettle();
        }
        expect(apps.opened, hasLength(2));
      },
    );
  }

  testWidgets('Retry the same shortcut once while Undo stays active', (
    tester,
  ) async {
    final apps = _GatedApps();
    await lastItem(tester, apps);
    final arrow = _key('store-app-corner');
    final open = _key('store-done-open');
    final error = findLabel('Couldn’t open Lidl Plus.');
    const retry = 'Retry · Open Lidl Plus';
    for (final shortcut in [arrow, open]) {
      final attempts = apps.packages.length;
      final links = apps.links;
      final gate = Completer<bool>();
      apps
        ..gate = gate
        ..canOpenStore = false;
      await tester.tap(shortcut);
      await tester.pumpAndSettle();
      await tester.tap(shortcut);
      await tester.pumpAndSettle();
      expect(apps.packages, hasLength(attempts + 1));
      expect(error, findsNothing);
      gate.complete(false);
      await tester.pumpAndSettle();
      expect(apps.links, links + 2);
      expect(tester.getSemantics(error), isSemantics(isLiveRegion: true));
      expect(
        tester.getSemantics(shortcut),
        isSemantics(label: retry, isButton: true, hasTapAction: true),
      );
      if (shortcut == open) {
        expect(find.text('Retry'), findsOneWidget);
        expect(find.text('Undo').hitTestable(), findsOneWidget);
      }
      apps.canOpenStore = true;
      await tester.tap(shortcut);
      await tester.pumpAndSettle();
      expect(error, findsNothing);
      expect(apps.links, links + 3);
      expect(apps.packages.last, lidlPlus.android);
      if (shortcut == arrow) {
        await tester.tap(checkboxForItem('Bread'));
        await tester.pumpAndSettle();
      }
    }
    await tester.tap(find.text('Undo'));
    await tester.pumpAndSettle();
    expect(arrow, findsOneWidget);
    expect(open, findsNothing);
  });

  testWidgets('Late app failure cannot cross a link change or an undone tick', (
    tester,
  ) async {
    final apps = _GatedApps();
    final repo = await lastItem(tester, apps);
    final arrow = _key('store-app-corner');
    final open = _key('store-done-open');
    final late = Completer<bool>();
    apps.gate = late;
    await tester.tap(arrow);
    await tester.pumpAndSettle();
    repo
      ..stores = [
        repo.stores.single.copyWith(
          retailer: () => billa,
          retailerApp: () => joe.android,
        ),
      ]
      ..emitCatalogChanged?.call();
    await tester.pump(const Duration(milliseconds: 200));
    await tester.pumpAndSettle();
    late.complete(false);
    await tester.pumpAndSettle();
    expect(find.textContaining('Couldn’t open'), findsNothing);
    expect(find.bySemanticsLabel('Open jö'), findsOneWidget);
    await tester.tap(checkboxForItem('Bread'));
    await tester.pumpAndSettle();
    final delayed = Completer<bool>();
    apps.gate = delayed;
    await tester.tap(open);
    await tester.pumpAndSettle();
    expect(apps.packages, [lidlPlus.android, joe.android]);
    await tester.tap(find.text('Undo'));
    await tester.pumpAndSettle();
    delayed.complete(false);
    await tester.pumpAndSettle();
    expect(open, findsNothing);
    expect(find.bySemanticsLabel('Open jö'), findsOneWidget);
    expect(find.textContaining('Couldn’t open'), findsNothing);
  });

  testWidgets(
    'Search, match, choose app, launch a fake and unlink, with the old name',
    (tester) async {
      final apps = FakeStoreApps();
      final repo = await _shop(
        tester,
        chains: true,
        location: storeDetailsPath('corner'),
        apps: apps,
      );
      await _press(tester, _key('store-chain-connect'));
      await shoot('stores-chains');
      final search = _key('chain-picker-search');
      await _keyboard(tester, 280);
      await tester.enterText(search, 'Nonexistent');
      await tester.pumpAndSettle();
      expect(_key('chain-picker-empty'), findsOneWidget);
      await tester.enterText(search, 'Billa');
      await tester.pump();
      await tester.pump(chainSuggestionDelay);
      await tester.pumpAndSettle();
      await shoot('stores-found-keyboard');
      await _keyboard(tester, 0);
      await shoot('stores-found');
      await _press(tester, _key('chain-pick-billa-AT'));
      expect(repo.stores.first.retailer?.key, billa.key);
      expect(repo.stores.first.name, 'Corner shop');
      expect(find.bySemanticsLabel('Open BILLA'), findsOneWidget);
      await shoot('stores-app');
      await _press(tester, _key('store-app-choice-${joe.android}'));
      expect(repo.stores.first.retailerApp, joe.android);
      await shoot('stores-choice');
      await _press(tester, _key('store-app-open'));
      expect(apps.opened, [joe.android]);
      await _press(tester, _key('store-chain-change'));
      await _press(tester, _key('chain-picker-close'));
      expect(repo.stores.first.retailerApp, joe.android);
      await _press(tester, _key('store-chain-unlink'));
      expect(_key('store-app-card'), findsNothing);
      expect(repo.stores.first.retailer, isNull);
      expect(repo.stores.first.name, 'Corner shop');
      expect(_order(repo), _before);
    },
  );

  for (final preview in [true, false]) {
    testWidgets('Stores never shows the old category controls: $preview', (
      tester,
    ) async {
      await _shop(
        tester,
        location: listPath,
        preview: preview,
        categories: preview,
      );
      expect(find.text(preview ? 'Stores' : 'Edit'), findsOneWidget);
      await _press(tester, _key('list-edit'));
      expect(_key('store-row-none'), findsNothing);
      if (preview) {
        expect(find.byType(MarketStoreList), findsOneWidget);
        expect(_key('store-row-corner'), findsOneWidget);
        return;
      }
      expect(find.byType(MarketStoreList), findsNothing);
      await _press(tester, _key('store-row-corner'));
      expect(_key('store-delete-corner'), findsNothing);
      await _press(tester, _key('store-rename'));
      expect(find.byType(AlertDialog), findsOneWidget);
      expect(find.byType(MarketButton), findsNothing);
    });
  }
  for (final (id, size, scale, keyboard) in [
    ('small', const Size(320, 568), 1.0, 262.0),
    ('larger', const Size(320, 640), 2.0, 253.0),
    ('largest', const Size(358, 780), 3.2, 296.0),
    ('wide', const Size(1024, 768), 1.25, 243.0),
    ('landscape', const Size(686, 338), 1.2, 166.0),
    ('short', const Size(568, 320), 2.0, 172.0),
  ]) {
    testWidgets(
      'Fit $id German, long store names, keyboard and reduced motion',
      (tester) async {
        tester.platformDispatcher.accessibilityFeaturesTestValue =
            const FakeAccessibilityFeatures(disableAnimations: true);
        addTearDown(
          tester.platformDispatcher.clearAccessibilityFeaturesTestValue,
        );
        const long = 'Biolebensmittelgroßhandlung am Stadtrand';
        final repo = await _shop(
          tester,
          location: listPath,
          color: MarketPalette.tomato,
          mode: Brightness.dark,
          de: true,
          chains: true,
          scale: scale,
          size: size,
          seed: (repo) => repo.stores = [
            repo.stores.first.copyWith(name: long),
            ...repo.stores.skip(1),
          ],
        );
        await shoot('stores-$id-header');
        await _press(tester, _key('list-edit'));
        await shoot('stores-$id-order');
        final move = _key('store-move-corner');
        await _press(tester, move);
        await shoot('stores-$id-move');
        await _press(tester, _key('store-position-1'));
        expect(_order(repo), ['bakery', 'corner', 'chemist']);
        await _press(tester, _label('corner'));
        await shoot('stores-$id-detail');
        await _press(tester, _key('store-rename'));
        await _keyboard(tester, keyboard);
        await tester.enterText(_field, 'Biohof');
        await tester.pumpAndSettle();
        await tester.ensureVisible(_field);
        await tester.pumpAndSettle();
        await shoot('stores-$id-rename');
        expect(tester.getRect(_field).top, lessThan(size.height - keyboard));
        await _press(tester, _save);
        await _keyboard(tester, 0);
        expect(repo.stores[1].name, 'Biohof');
        await _press(tester, _key('store-chain-connect'));
        await _keyboard(tester, keyboard);
        final search = _key('chain-picker-search');
        await tester.enterText(search, 'Billa');
        await tester.pump();
        await tester.pump(chainSuggestionDelay);
        await tester.pumpAndSettle();
        await shoot('stores-$id-search');
        await _press(tester, _key('chain-pick-billa-AT'));
        await _keyboard(tester, 0);
        expect(repo.stores[1].retailer?.key, billa.key);
        await _press(tester, _key('store-delete-corner'));
        await shoot('stores-$id-delete');
        await _press(tester, _key('market-cancel'));
        expect(repo.stores, hasLength(3));
      },
    );
  }
  testWidgets(
    'Explore the other stops with a keyboard without committing until Enter',
    (tester) async {
      final repo = await _shop(tester);
      await _press(tester, _move);
      final second = _key('store-position-1');
      bool atSecond() => Focus.of(
        tester.element(
          find.descendant(of: second, matching: find.text('After Corner shop')),
        ),
      ).hasFocus;
      for (var i = 0; i < 6 && !atSecond(); i++) {
        await tester.sendKeyEvent(LogicalKeyboardKey.tab);
        await tester.pumpAndSettle();
      }
      expect(atSecond(), isTrue);
      expect(repo.catalogCalls, isEmpty);
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.pumpAndSettle();
      expect(_order(repo), ['corner', 'chemist', 'bakery']);
      expect(repo.catalogCalls, hasLength(1));
    },
  );

  for (final change in ['item', 'name']) {
    testWidgets('Check the $change before confirming a shared deletion', (
      tester,
    ) async {
      final repo = await _shop(tester, location: storeDetailsPath('corner'));
      await _press(tester, _key('store-delete-corner'));
      if (change == 'name') {
        repo.stores = Catalog(stores: repo.stores)
            .withStoreName('corner', 'Other shop')
            .stores;
        repo.emitCatalogChanged!();
      } else {
        repo.emitItem!(repo.remoteAdd('Salt', storeId: 'corner'));
      }
      await tester.pump(const Duration(seconds: 1));
      await tester.pumpAndSettle();
      await _press(tester, _key('market-confirm'));
      expect(find.textContaining('The list has changed'), findsOneWidget);
      expect(repo.catalogCalls, isEmpty);
      expect(_order(repo), _before);
      await tester.pump(const Duration(seconds: 5));
      await tester.pumpAndSettle();
      await _press(tester, _key('store-delete-corner'));
      expect(
        find.textContaining(
          change == 'name' ? 'Delete Other shop?' : '3 open items',
        ),
        findsOneWidget,
      );
      await _press(tester, _key('market-confirm'));
      expect(_order(repo), ['bakery', 'chemist']);
    });
  }
}
