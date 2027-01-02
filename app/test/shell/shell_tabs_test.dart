import 'dart:async';
import 'dart:ui' show SemanticsHitTestBehavior, Tristate;

import 'package:bloc_test/bloc_test.dart';
import 'package:family_groceries/analytics/analytics.dart';
import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/device_cache.dart';
import 'package:family_groceries/core/language.dart';
import 'package:family_groceries/core/localizations.dart';
import 'package:family_groceries/core/market_preference.dart';
import 'package:family_groceries/core/notices.dart';
import 'package:family_groceries/core/theme.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/list_cubit.dart';
import 'package:family_groceries/list/list_screen.dart';
import 'package:family_groceries/list/list_view/item_row.dart';
import 'package:family_groceries/list/model.dart';
import 'package:family_groceries/more/more_screen.dart';
import 'package:family_groceries/purchases/premium_server.dart';
import 'package:family_groceries/review/review_counters.dart';
import 'package:family_groceries/review/review_gates.dart';
import 'package:family_groceries/review/review_prompt.dart';
import 'package:family_groceries/review/review_prompt_trigger.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:family_groceries/shell/router.dart';
import 'package:family_groceries/shell/shell.dart';
import 'package:flutter/foundation.dart' show listEquals;
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:shared_preferences_platform_interface/in_memory_shared_preferences_async.dart';
import 'package:shared_preferences_platform_interface/shared_preferences_async_platform_interface.dart';

import '../design/fonts.dart';
import '../design/market_fixture.dart';
import '../design/tab_focus_ring.dart';
import '../list/fake_repository.dart';
import '../more/more_harness.dart';
import '../purchases/fakes.dart';
import '../review/fakes.dart';

/// The shell as `buildRouter` builds it: List and More as tabs, [rows]
/// items on the list, on a phone whose home indicator or gesture bar takes
/// [inset] px at the bottom.
Future<void> pumpShell(
  WidgetTester tester, {
  Size size = const Size(390, 844),
  double inset = 0,
  int rows = 0,
  Locale locale = const Locale('de'),
  double textScale = 1,
  Brightness brightness = Brightness.light,
  Flags? flags,
  MarketPreference? preference,

  /// The rating prompt the list's trigger feeds, if any.
  ReviewPrompt? reviewPrompt,
}) async {
  tester.view
    ..devicePixelRatio = 1
    ..physicalSize = size
    ..padding = FakeViewPadding(bottom: inset)
    ..viewPadding = FakeViewPadding(bottom: inset);
  addTearDown(tester.view.reset);
  tester.platformDispatcher.textScaleFactorTestValue = textScale;
  addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
  SharedPreferencesAsyncPlatform.instance =
      InMemorySharedPreferencesAsync.empty();
  final cache = DeviceCache(SharedPreferencesAsync());
  final language = LanguageCubit(cache, AppLanguage.de);
  addTearDown(language.close);
  final session = FakeSession();
  whenListen(
    session,
    const Stream<Session>.empty(),
    initialState: const InHousehold(
      'peter',
      Household(id: 'home', name: 'Zuhause'),
      [Household(id: 'home', name: 'Zuhause')],
    ),
  );
  final repo = FakeRepository();
  final at = DateTime.utc(2026, 11, 6, 12);
  for (var i = 0; i < rows; i++) {
    repo.rows['$i'] = Item(
      id: '$i',
      name: 'Artikel $i',
      status: ItemStatus.active,
      createdAt: at,
      updatedAt: at,
      storeId: 'lidl',
      categoryId: 'produce',
      sortKey: i.toDouble(),
    );
  }
  // As the app wires it: the root navigator's popups, for Notices.
  final popups = Popups();
  addTearDown(popups.dispose);
  final router = GoRouter(
    observers: [popups],
    routes: [
      StatefulShellRoute.indexedStack(
        builder: (_, _, shell) =>
            AppShell(shell: shell, repositories: (_) => repo),
        branches: [
          StatefulShellBranch(
            routes: [
              GoRoute(path: listPath, builder: (_, _) => const ListScreen()),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(path: morePath, builder: (_, _) => const MoreScreen()),
            ],
          ),
        ],
      ),
    ],
  );
  addTearDown(router.dispose);
  final purchases = TestPurchases(session: session);
  addTearDown(purchases.close);
  await tester.pumpWidget(
    MultiRepositoryProvider(
      providers: [
        RepositoryProvider.value(value: cache),
        RepositoryProvider<PremiumServer>.value(value: purchases.premium),
        if (reviewPrompt != null) RepositoryProvider.value(value: reviewPrompt),
      ],
      child: MultiBlocProvider(
        providers: [
          BlocProvider<SessionCubit>.value(value: session),
          BlocProvider.value(value: language),
          if (flags != null) BlocProvider.value(value: flags),
          if (preference != null) BlocProvider.value(value: preference),
          BlocProvider.value(value: Analytics.off(cache)),
          BlocProvider.value(value: purchases.entitlements),
          BlocProvider.value(value: purchases.purchases),
        ],
        child: MaterialApp.router(
          localizationsDelegates: appLocalizationsDelegates,
          supportedLocales: AppLocalizations.supportedLocales,
          theme: appTheme(brightness),
          locale: locale,
          routerConfig: router,
          builder: (context, child) =>
              NoticesHost(popups: popups, child: child!),
        ),
      ),
    ),
  );
  await tester.pumpAndSettle();
}

void main() {
  setUpAll(() async {
    await fakeSupabase();
    // Real glyphs: the test font's square ones are far wider.
    await loadAppFonts();
  });

  testWidgets('iOS asks for Siri once on entering the signed-in tabs', (
    tester,
  ) async {
    const channel = MethodChannel('snacklist/siri');
    final calls = <String>[];
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(channel, (
      call,
    ) async {
      calls.add(call.method);
      return null;
    });
    await pumpShell(tester);
    await tester.pumpAndSettle();
    expect(calls.where((method) => method == 'authorize'), hasLength(1));
  }, variant: TargetPlatformVariant.only(TargetPlatform.iOS));

  final tabs = find.byKey(const ValueKey('tab-list'));
  final more = find.byKey(const ValueKey('tab-more'));
  final glide = find.byKey(const ValueKey('market-glide-indicator'));
  final field = find.byKey(const ValueKey('add-item-field'));
  final hint = find.byKey(const ValueKey('add-sheet-hint'));

  Rect pill(WidgetTester tester) =>
      tester.getRect(find.byKey(const ValueKey('tab-pill')));

  Rect addBar(WidgetTester tester) =>
      tester.getRect(find.byKey(const ValueKey('add-bar-hex')));

  bool tabsReachable(WidgetTester tester) => tester
      .widgetList<IgnorePointer>(
        find.ancestor(of: tabs, matching: find.byType(IgnorePointer)),
      )
      .every((w) => !w.ignoring);

  double opacity(WidgetTester tester, Finder of) => tester
      .widget<AnimatedOpacity>(
        find.ancestor(of: of, matching: find.byType(AnimatedOpacity)).first,
      )
      .opacity;

  testWidgets('the tabs slide away while the sheet is open and come back; '
      'the field stays put', (tester) async {
    final semantics = tester.ensureSemantics();
    await pumpShell(tester, inset: 34);
    expect(tabsReachable(tester), isTrue);
    expect(find.semantics.byLabel(RegExp(r'^Liste\nTab')), findsOne);
    expect(opacity(tester, hint), 0);
    final tabsTop = tester.getTopLeft(tabs).dy;
    final fieldAt = addBar(tester);

    await tester.tap(field);
    await tester.enterText(field, 'Milch');
    await tester.pumpAndSettle();
    expect(tabsReachable(tester), isFalse, reason: 'not tappable');
    expect(
      tester.getTopLeft(tabs).dy,
      greaterThan(tabsTop),
      reason: 'slid down',
    );
    expect(opacity(tester, tabs), 0, reason: 'faded out');
    expect(
      find.semantics.byLabel(RegExp(r'^Liste\nTab')),
      findsNothing,
      reason: 'out of semantics',
    );
    expect(opacity(tester, hint), 1, reason: 'the hint in their place');
    expect(addBar(tester), fieldAt, reason: 'the field did not move');

    await tester.sendKeyEvent(LogicalKeyboardKey.escape);
    await tester.pumpAndSettle();
    expect(tabsReachable(tester), isTrue);
    expect(tester.getTopLeft(tabs).dy, tabsTop);
    expect(addBar(tester), fieldAt);
    semantics.dispose();
  });

  for (final (phone, inset, gap) in const [
    ('an iPhone', 34.0, 26.0),
    ('an Android phone with a gesture bar', 24.0, 16.0),
    ('a screen without an inset', 0.0, 12.0),
  ]) {
    testWidgets('on $phone the pill floats centred, $gap px above the '
        'bottom edge', (tester) async {
      await pumpShell(tester, inset: inset);
      final rect = pill(tester);
      expect(rect.height, 56);
      expect(rect.bottom, 844 - gap);
      expect(rect.width, greaterThanOrEqualTo(278));
      expect(rect.left, greaterThan(HlSpace.s4));
      expect(rect.left, 390 - rect.right, reason: 'centred');
      // The add field sits right above it, clear of it.
      final above = addBar(tester);
      expect(above.bottom, lessThanOrEqualTo(rect.top));
      expect(rect.top - above.bottom, lessThan(HlSpace.s4));
    });
  }

  for (final mode in Brightness.values) {
    testWidgets('rows show through beside the floating tabs, $mode', (
      tester,
    ) async {
      await pumpShell(tester, inset: 34, rows: 30, brightness: mode);
      final tray = pill(tester);
      // Compare the gutter beside the pill before and after a half-row
      // scroll. Layout alone passes even when the add bar paints over it.
      final gutter = Rect.fromLTRB(0, tray.top, tray.left, tray.bottom);
      final boundary = tester.binding.renderViews.single;
      Future<List<int>> pixels() async {
        final layer = boundary.debugLayer! as OffsetLayer;
        final bytes = await tester.runAsync(() async {
          final image = await layer.toImage(gutter);
          final data = await image.toByteData();
          image.dispose();
          return data!.buffer.asUint8List();
        });
        return bytes!;
      }

      final before = await pixels();
      final scroll = Scrollable.of(
        tester.element(find.byType(ItemRow).first),
      ).position..jumpTo(24);
      await tester.pumpAndSettle();
      expect(
        listEquals(before, await pixels()),
        isFalse,
        reason: 'Rows must remain visible beside the tabs while scrolling',
      );
      scroll.jumpTo(scroll.maxScrollExtent);
      await tester.pumpAndSettle();
      expect(
        tester.getBottomLeft(find.byType(ItemRow).last).dy,
        lessThan(addBar(tester).top),
      );
      await tester.tap(more);
      await tester.pumpAndSettle();
      final menu = find.byKey(const ValueKey('more-screen'));
      expect(tester.getBottomLeft(menu).dy, greaterThan(pill(tester).bottom));
      expect(
        tester.widget<ListView>(menu).padding!.vertical,
        greaterThanOrEqualTo(tester.getBottomLeft(menu).dy - pill(tester).top),
      );
    });
  }

  testWidgets('rows run on behind the pill; a tap beside it leaves them '
      'alone', (tester) async {
    final semantics = tester.ensureSemantics();
    await pumpShell(tester, inset: 34, rows: 30);
    final rect = pill(tester);
    final beside = Offset(8, rect.center.dy);
    final behind = find
        .byType(ItemRow)
        .evaluate()
        .where((e) => tester.getRect(find.byWidget(e.widget)).contains(beside));
    expect(behind, hasLength(1), reason: 'a row runs on under the band');
    final hidden = (behind.single.widget as ItemRow).item.name;
    await tester.tapAt(beside);
    await tester.pumpAndSettle();
    expect(
      find.byWidgetPredicate(
        (w) =>
            w is ItemRow &&
            w.item.name == hidden &&
            w.item.status == ItemStatus.active,
      ),
      findsOneWidget,
      reason: '$hidden is still on the list',
    );
    // On the web a row's tappable semantics element would take the browser
    // click first: an opaque node over the band blocks it.
    final band = find.ancestor(
      of: tabs,
      matching: find.byWidgetPredicate(
        (w) =>
            w is Semantics &&
            w.properties.hitTestBehavior == SemanticsHitTestBehavior.opaque,
      ),
    );
    expect(tester.getRect(band).contains(beside), isTrue);
    semantics.dispose();

    // Scrolled to the end, the last row stands clear of the field.
    final scroll = tester
        .state<ScrollableState>(
          find.descendant(
            of: find.byType(CustomScrollView),
            matching: find.byType(Scrollable),
          ),
        )
        .position;
    scroll.jumpTo(scroll.maxScrollExtent);
    await tester.pumpAndSettle();
    final lastRow = find
        .byType(ItemRow)
        .evaluate()
        .map((e) => tester.getRect(find.byWidget(e.widget)).bottom)
        .reduce((a, b) => a > b ? a : b);
    expect(lastRow, lessThan(addBar(tester).top));
  });

  testWidgets('with the keyboard up there is no band: the field sits on the '
      'keyboard', (tester) async {
    await pumpShell(tester, inset: 34);
    await tester.tap(field);
    // As iOS reports it: the keyboard covers the home indicator.
    tester.view
      ..padding = FakeViewPadding.zero
      ..viewInsets = const FakeViewPadding(bottom: 300);
    await tester.pumpAndSettle();
    expect(tabs, findsNothing);
    expect(hint, findsNothing);
    final above = addBar(tester);
    expect(above.bottom, lessThanOrEqualTo(844 - 300));
    expect(above.bottom, greaterThan(844 - 300 - HlSpace.s4));

    tester.view
      ..padding = const FakeViewPadding(bottom: 34)
      ..viewInsets = FakeViewPadding.zero;
    await tester.sendKeyEvent(LogicalKeyboardKey.escape);
    await tester.pumpAndSettle();
    expect(tabs, findsOneWidget, reason: 'back with the keyboard gone');
  });

  for (final mode in Brightness.values) {
    testWidgets(
      'Market navigation follows the device, with the same tabs · $mode',
      (tester) async {
        final preference = MarketPreference(PaletteCache());
        final flags = Flags(forced: const {listDeclutterFlag});
        addTearDown(preference.close);
        addTearDown(flags.close);
        await pumpShell(
          tester,
          flags: flags,
          preference: preference,
          brightness: mode,
          size: const Size(320, 720),
          textScale: 2,
          rows: 4,
        );
        final band = tester.getRect(tabs);
        MarketPalette? selection() => MarketScope.maybeOf(tester.element(tabs));
        expect(selection(), MarketPalette.pickle);
        final input = tester.getRect(field);
        expect(input.bottom, lessThanOrEqualTo(band.top));
        for (final palette in MarketPalette.values) {
          await preference.pick(palette);
          await tester.pumpAndSettle();
          expect(selection(), palette);
          expect(tester.getRect(tabs).top, band.top);
          expect(tester.getRect(field).bottom, input.bottom);
          for (final tab in [tabs, more]) {
            expect(tester.getSize(tab).shortestSide, greaterThanOrEqualTo(48));
            expect(
              tester.getSemantics(tab).getSemanticsData().role,
              SemanticsRole.tab,
            );
          }
          final selected =
              tester.widget<DecoratedBox>(glide).decoration as BoxDecoration;
          expect(selected.color, palette.of(mode).selection);
          expect(selected.borderRadius, isNotNull);
          expect(tester.getRect(glide), tester.getRect(tabs));
          for (final name in ['Liste', 'Mehr']) {
            final label = find.descendant(
              of: find.byKey(const ValueKey('tab-pill')),
              matching: find.text(name),
            );
            final text = tester.renderObject<RenderParagraph>(label);
            expect(text.didExceedMaxLines, isFalse);
            expect(text.textScaler.scale(15), 30);
          }
        }
        Focus.of(
          tester.element(
            find.descendant(of: more, matching: find.byType(Center)).first,
          ),
        ).requestFocus();
        await tester.pumpAndSettle();
        expect(
          find.descendant(
            of: more,
            matching: find.byWidgetPredicate(
              (w) => w is Container && w.foregroundDecoration is BoxDecoration,
            ),
          ),
          findsOneWidget,
        );
        await tester.sendKeyEvent(LogicalKeyboardKey.enter);
        await tester.pumpAndSettle();
        expect(
          tester
              .getSemantics(more)
              .getSemanticsData()
              .flagsCollection
              .isSelected,
          Tristate.isTrue,
        );
        MarketColors? menuColors() => marketColors(
          tester.element(find.byKey(const ValueKey('more-screen'))),
        );
        expect(menuColors(), preference.state.of(mode));
        flags.replace({});
        await tester.pumpAndSettle();
        expect(menuColors(), preference.state.of(mode));
        await tester.tap(tabs);
        await tester.pumpAndSettle();
        expect(field, findsOneWidget);
        expect(selection(), preference.state);
        expect(tester.getRect(tabs), band);
      },
    );
  }

  testWidgets('Glide keeps equal targets and both labels still in flight', (
    tester,
  ) async {
    final flags = Flags(forced: <String>{});
    addTearDown(flags.close);
    await pumpShell(
      tester,
      flags: flags,
      size: const Size(358, 780),
      inset: 34,
      brightness: Brightness.dark,
      locale: const Locale('en'),
    );
    final tray = tester.getRect(find.byKey(const ValueKey('tab-pill')));
    final left = tester.getRect(tabs);
    final right = tester.getRect(more);
    final positions = [
      for (final tab in [tabs, more])
        tester.getCenter(find.descendant(of: tab, matching: find.byType(Text))),
    ];
    expect(tray.size, const Size(278, 56));
    expect(tray.bottom, 780 - 26);
    expect(tray.center.dx, 179);
    expect(left.expandToInclude(right), tray.deflate(4));
    expect(left.size, right.size);
    expect(left.height, 48);
    expect(tester.getRect(glide), left);
    await tester.tap(more);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 50));
    final moving = tester.getRect(glide);
    expect(moving.left, inExclusiveRange(left.left, right.left));
    expect(moving.size, left.size);
    expect(tester.getRect(tabs), left);
    expect(tester.getRect(more), right);
    for (final (i, tab) in [tabs, more].indexed) {
      expect(
        tester.getCenter(find.descendant(of: tab, matching: find.byType(Text))),
        positions[i],
      );
      expect(
        find.descendant(of: tab, matching: find.byType(ShaderMask)),
        findsOneWidget,
      );
    }
    // Interrupt the slide. Reversing should start at the current position.
    await tester.tap(tabs);
    await tester.pump();
    expect(tester.getRect(glide), moving);
    await tester.pumpAndSettle();
    expect(tester.getRect(glide), left);
    await tester.tap(more);
    await tester.pumpAndSettle();
    expect(tester.getRect(glide), right);
    expect(
      find.descendant(of: more, matching: find.byType(ShaderMask)),
      findsNothing,
    );
  });

  testWidgets('Glide switches immediately when motion is disabled', (
    tester,
  ) async {
    tester.platformDispatcher.accessibilityFeaturesTestValue =
        const FakeAccessibilityFeatures(disableAnimations: true);
    addTearDown(tester.platformDispatcher.clearAccessibilityFeaturesTestValue);
    final flags = Flags(forced: <String>{});
    addTearDown(flags.close);
    await pumpShell(tester, flags: flags);
    for (final tab in [more, tabs]) {
      await tester.tap(tab);
      await tester.pump();
      expect(tester.getRect(glide), tester.getRect(tab));
      await tester.pumpAndSettle();
    }
  });

  testWidgets('Market keeps navigation on the rail on wide screens', (
    tester,
  ) async {
    final flags = Flags(forced: <String>{});
    addTearDown(flags.close);
    await pumpShell(tester, flags: flags, size: const Size(1024, 780), rows: 3);
    final rail = find.byType(NavigationRail);
    final nav = tester.widget<NavigationRail>(rail);
    expect(nav.indicatorColor, MarketPalette.pickle.light.selection);
    expect(nav.indicatorShape, isA<RoundedRectangleBorder>());
    await tester.tap(find.descendant(of: rail, matching: find.text('Mehr')));
    await tester.pumpAndSettle();
    expect(tester.widget<NavigationRail>(rail).selectedIndex, 1);
    await tester.tap(find.descendant(of: rail, matching: find.text('Liste')));
    await tester.pumpAndSettle();
    expect(tester.widget<NavigationRail>(rail).selectedIndex, 0);
    expect(field, findsOneWidget);
  });

  testWidgets('screen readers hear a tab bar with the selected tab', (
    tester,
  ) async {
    final semantics = tester.ensureSemantics();
    await pumpShell(tester);
    SemanticsData data(Finder tab) =>
        tester.getSemantics(tab).getSemanticsData();
    expect(data(tabs).label, startsWith('Liste'));
    expect(data(tabs).flagsCollection.isSelected, Tristate.isTrue);
    expect(data(more).label, startsWith('Mehr'));
    expect(data(more).flagsCollection.isSelected, Tristate.isFalse);
    expect(data(tabs).role, SemanticsRole.tab);
    expect(data(tabs).hasAction(SemanticsAction.tap), isTrue);
    expect(
      tester.getSemantics(tabs).parent?.getSemanticsData().role,
      SemanticsRole.tabBar,
    );
    // The whole height of the pill is the target, not just the hex.
    for (final tab in [tabs, more]) {
      expect(tester.getSize(tab).height, greaterThanOrEqualTo(48));
      expect(tester.getSize(tab).width, greaterThanOrEqualTo(48));
    }

    await tester.tap(more);
    await tester.pumpAndSettle();
    expect(data(more).flagsCollection.isSelected, Tristate.isTrue);
    expect(data(tabs).flagsCollection.isSelected, Tristate.isFalse);
    semantics.dispose();
  });

  for (final (locale, rows, said) in [
    (const Locale('de'), 3, 'Zuhause · 3 offene Artikel'),
    (const Locale('de'), 0, 'Zuhause · keine offenen Artikel'),
    (const Locale('en'), 1, 'Zuhause · 1 open item'),
    (const Locale('en'), 2, 'Zuhause · 2 open items'),
  ]) {
    testWidgets(
      'back on the List tab a screen reader hears "$said" (job 474)',
      (tester) async {
        final semantics = tester.ensureSemantics();
        await pumpShell(tester, locale: locale, rows: rows);
        await tester.tap(more);
        await tester.pumpAndSettle();
        tester.takeAnnouncements();
        await tester.tap(tabs);
        await tester.pumpAndSettle();
        expect(tester.takeAnnouncements(), [isAccessibilityAnnouncement(said)]);
        expect(
          tester
              .getSemantics(tabs)
              .getSemanticsData()
              .flagsCollection
              .isSelected,
          Tristate.isTrue,
        );
        semantics.dispose();
      },
    );
  }

  testWidgets('a tap on the List tab while it is shown says nothing', (
    tester,
  ) async {
    final semantics = tester.ensureSemantics();
    await pumpShell(tester, rows: 1);
    tester.takeAnnouncements();
    await tester.tap(tabs);
    await tester.pumpAndSettle();
    expect(tester.takeAnnouncements(), isEmpty);
    semantics.dispose();
  });

  testWidgets('a tab takes the keyboard: focus ring, Enter and Space', (
    tester,
  ) async {
    await pumpShell(tester);
    Finder ring(Finder tab) => find.descendant(
      of: tab,
      matching: find.byWidgetPredicate(
        (w) => w is Container && w.foregroundDecoration is BoxDecoration,
      ),
    );
    FocusNode node(Finder tab) => Focus.of(
      tester.element(
        find.descendant(of: tab, matching: find.byType(Center)).first,
      ),
    );
    expect(ring(more), findsNothing);
    node(more).requestFocus();
    await tester.pumpAndSettle();
    expect(ring(more), findsOneWidget);
    await tester.sendKeyEvent(LogicalKeyboardKey.enter);
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('more-screen')), findsOneWidget);

    node(tabs).requestFocus();
    await tester.pumpAndSettle();
    await tester.sendKeyEvent(LogicalKeyboardKey.space);
    await tester.pumpAndSettle();
    expect(field, findsOneWidget);
  });

  for (final brightness in Brightness.values) {
    final variant = 'market, ${brightness.name}';
    testWidgets('a focused tab uses the palette focus ring '
        '($variant)', (tester) async {
      await pumpShell(tester, brightness: brightness);
      await expectTabFocusRing(
        tester,
        more,
        color: MarketPalette.pickle.of(brightness).focus,
        contour: 0,
      );
    });

    testWidgets('the shown tab focused: its contour and the ring inside, '
        'on the selection ($variant)', (tester) async {
      await pumpShell(tester, brightness: brightness);
      await expectTabFocusRing(
        tester,
        tabs,
        color: MarketPalette.pickle.of(brightness).focusOnCover,
        contour: 1.5,
      );
    });
  }

  for (final locale in const [Locale('de'), Locale('en')]) {
    testWidgets('large text fits the pill at 320 px, $locale', (tester) async {
      await pumpShell(
        tester,
        size: const Size(320, 640),
        inset: 34,
        locale: locale,
        textScale: 2,
      );
      for (final label
          in locale.languageCode == 'de'
              ? ['Liste', 'Mehr']
              : ['List', 'More']) {
        expect(
          tester
              .renderObject<RenderParagraph>(find.text(label))
              .didExceedMaxLines,
          isFalse,
          reason: '$label shows in full',
        );
      }
      final rect = pill(tester);
      expect(rect.height, 56);
      expect(rect.left, greaterThanOrEqualTo(HlSpace.s4));
      expect(rect.right, lessThanOrEqualTo(320 - HlSpace.s4));
    });
  }

  testWidgets('on its side a phone keeps the pill; a tablet has the rail', (
    tester,
  ) async {
    await pumpShell(tester, size: const Size(812, 375), inset: 21);
    expect(pill(tester).bottom, 375 - 13);
    expect(find.byType(NavigationRail), findsNothing);

    await pumpShell(tester, size: const Size(1024, 768));
    expect(find.byType(NavigationRail), findsOneWidget);
    expect(find.text('Liste'), findsOneWidget);
  });

  testWidgets('switching to More closes the sheet', (tester) async {
    await pumpShell(tester, size: const Size(1000, 800));
    await tester.tap(field);
    await tester.enterText(field, 'Milch');
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('add-sheet')), findsOneWidget);
    await tester.tap(find.text('Mehr'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Liste'));
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('add-sheet')), findsNothing);
    expect(find.byType(NavigationRail), findsOneWidget);
  });

  testWidgets('closing the sheet, then More and back to the list, leaves '
      'the sheet closed', (tester) async {
    await pumpShell(tester);
    await tester.tap(field);
    await tester.enterText(field, 'Milch');
    await tester.pumpAndSettle();
    await tester.sendKeyEvent(LogicalKeyboardKey.escape);
    await tester.pumpAndSettle();
    final sheet = find.byKey(const ValueKey('add-sheet'));
    expect(sheet, findsNothing);

    await tester.tap(find.byKey(const ValueKey('tab-more')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const ValueKey('tab-list')));
    await tester.pumpAndSettle();
    expect(sheet, findsNothing);
  });

  group('the rating prompt in the shell', () {
    late FakeStoreReview review;

    /// A due store-build install, the list's three rows ticked off.
    Future<void> finishTrip(WidgetTester tester) async {
      review = FakeStoreReview();
      final now = DateTime.now();
      final store = MemoryReviewStore()
        ..json = ReviewCounters(
          firstLaunch: now.subtract(const Duration(days: 30)),
          activeDays: 5,
          completedTrips: 4,
          itemsAdded: 60,
        ).toJson();
      await pumpShell(
        tester,
        rows: 3,
        reviewPrompt: ReviewPrompt(
          store,
          review,
          channel: BuildChannel.store,
          version: Future.value('1.4.0'),
        ),
      );
      final cubit = tester.element(find.byType(ListScreen)).read<ListCubit>();
      cubit.state.items.keys.toList().forEach(cubit.tick);
      await tester.pump();
      await tester.pump(const Duration(seconds: 1));
    }

    testWidgets('left alone on the list, it asks', (tester) async {
      await finishTrip(tester);
      await tester.pump(ReviewPromptTrigger.idle);
      await tester.pump();
      expect(review.requests, 1);
    });

    testWidgets('a tap on the tab bar within the 3 s asks nothing', (
      tester,
    ) async {
      await finishTrip(tester);
      await tester.tap(more);
      await tester.pump(ReviewPromptTrigger.idle);
      await tester.pumpAndSettle();
      expect(review.requests, 0);
    });

    testWidgets('a dialog open on the root navigator holds it back', (
      tester,
    ) async {
      await finishTrip(tester);
      showDialog<void>(
        context: tester.element(find.byType(ListScreen)),
        builder: (_) => const AlertDialog(),
      );
      await tester.pump();
      await tester.pump(ReviewPromptTrigger.idle);
      expect(find.byType(AlertDialog), findsOneWidget);
      expect(review.requests, 0);
    });

    testWidgets('with the List tab hidden it never asks', (tester) async {
      await finishTrip(tester);
      GoRouter.of(tester.element(find.byType(ListScreen))).go(morePath);
      await tester.pump();
      await tester.pump(ReviewPromptTrigger.idle);
      await tester.pumpAndSettle();
      expect(find.byType(MoreScreen), findsOneWidget);
      expect(review.requests, 0);
    });
  });
}
