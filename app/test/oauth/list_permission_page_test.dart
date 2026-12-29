import 'dart:io';

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/localizations.dart';
import 'package:family_groceries/core/market_preference.dart';
import 'package:family_groceries/core/theme.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/oauth/list_permission_page.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../design/market_fixture.dart';
import '../list/list_preview.dart';

const _home = Household(
  id: 'a',
  name: 'Groceries',
  listId: 'home',
  isDefault: true,
);
const _trip = Household(
  id: 'b',
  name: 'Cabin trip',
  listId: 'trip',
  memberCount: 3,
);
const _gifts = Household(id: 'c', name: 'Gifts', listId: 'gifts');

Finder _key(String id) => find.byKey(ValueKey('agent-$id'));

Future<void> _touch(WidgetTester tester, String id) async {
  final finder = _key(id);
  await tester.ensureVisible(finder);
  await tester.pumpAndSettle();
  await tester.tap(finder);
  await tester.pumpAndSettle();
  expect(tester.takeException(), isNull);
}

Future<List<ListGrant>> _page(
  WidgetTester tester, {
  List<Household> lists = const [_home, _trip, _gifts],
  Size size = const Size(358, 780),
  double scale = 1,
  bool german = false,
  Brightness brightness = Brightness.light,
  MarketPalette palette = MarketPalette.pickle,
  bool reduceMotion = false,
  bool classic = false,
}) async {
  final flags = Flags(forced: classic ? {} : <String>{});
  final preference = MarketPreference(PaletteCache(name: palette.name));
  addTearDown(flags.close);
  addTearDown(preference.close);
  tester.view
    ..devicePixelRatio = 3
    ..physicalSize = size * 3
    ..padding = FakeViewPadding(
      top: size.height > 600 ? 141 : 0,
      bottom: size.height > 600 ? 102 : 0,
    );
  addTearDown(tester.view.reset);
  tester.platformDispatcher.textScaleFactorTestValue = scale;
  addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
  if (reduceMotion) {
    tester.platformDispatcher.accessibilityFeaturesTestValue =
        const FakeAccessibilityFeatures(disableAnimations: true);
    addTearDown(tester.platformDispatcher.clearAccessibilityFeaturesTestValue);
  }
  final approvals = <ListGrant>[];
  await tester.pumpWidget(
    MultiBlocProvider(
      providers: [
        BlocProvider.value(value: flags),
        BlocProvider.value(value: preference),
      ],
      child: MaterialApp(
        debugShowCheckedModeBanner: false,
        localizationsDelegates: appLocalizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        theme: appTheme(brightness),
        locale: Locale(german ? 'de' : 'en'),
        home: Builder(
          builder: (context) {
            final t = AppLocalizations.of(context);
            return ListPermissionPage(
              client: 'Example AI',
              uri: 'https://assistant.example',
              email: 'mia@example.com',
              lists: lists,
              scopes: [
                t.scopeOpenid,
                t.scopeEmail,
                t.scopeProfile,
                t.scopeOfflineAccess,
              ],
              deciding: false,
              onAllow: approvals.add,
              onDeny: () {},
            );
          },
        ),
      ),
    ),
  );
  await tester.pumpAndSettle();
  if (Platform.environment['SCREENSHOT_DIR'] != null && !classic) {
    final context = tester.element(find.byType(Scaffold));
    await tester.runAsync(
      () => precacheImage(
        AssetImage('assets/market/${palette.name}.png'),
        context,
      ),
    );
    await tester.pumpAndSettle();
  }
  return approvals;
}

Future<void> _captureApproval(WidgetTester tester, String sample) async {
  // Longer reviews scroll the disclosures and actions together.
  final allow = _key('allow');
  final view = tester.view;
  final safeBottom =
      (view.physicalSize.height - view.padding.bottom) / view.devicePixelRatio;
  if (tester.getBottomLeft(allow).dy > safeBottom) {
    await shoot('review-$sample-top');
    await tester.ensureVisible(allow);
    await tester.pumpAndSettle();
  }
  expect(allow.hitTestable(), findsOneWidget);
  expect(tester.getBottomLeft(allow).dy, lessThanOrEqualTo(safeBottom));
  await shoot('review-$sample');
}

void main() {
  setUpAll(loadListFonts);
  for (final german in [false, true]) {
    testWidgets('review one list without private creation, German $german', (
      tester,
    ) async {
      final grants = await _page(
        tester,
        german: german,
        reduceMotion: german,
        brightness: german ? Brightness.dark : Brightness.light,
        palette: german ? MarketPalette.berry : MarketPalette.pickle,
        lists: [
          if (german)
            const Household(
              id: 'a',
              name: 'Einkaufsliste',
              listId: 'home',
              isDefault: true,
            )
          else
            _home,
        ],
      );
      final lang = german ? 'de' : 'en';
      await shoot('access-single-$lang');
      await _touch(tester, 'review');
      await tester.pump(const Duration(milliseconds: 450));
      expect(
        find.text(german ? 'Nur ausgewählte Listen' : 'Selected lists only'),
        findsOneWidget,
      );
      await shoot('review-single-$lang');
      expect(grants, isEmpty);
      await _touch(tester, 'allow');
      expect(grants.single.access, AgentListAccess.selected);
      expect(grants.single.ids, ['home']);
    });
  }

  for (final german in [false, true]) {
    final language = german ? 'de' : 'en';
    Future<List<ListGrant>> example(WidgetTester tester) => _page(
      tester,
      size: const Size(358, 800),
      german: german,
      brightness: german ? Brightness.dark : Brightness.light,
      palette: german ? MarketPalette.berry : MarketPalette.pickle,
      lists: german
          ? const [
              Household(
                id: 'a',
                name: 'Einkauf',
                listId: 'home',
                isDefault: true,
              ),
              Household(
                id: 'b',
                name: 'Ausflug',
                listId: 'trip',
                memberCount: 3,
              ),
              Household(id: 'c', name: 'Geschenke', listId: 'gifts'),
            ]
          : const [_home, _trip, _gifts],
    );
    // Use the same account for every grant. The list count, private list
    // creation and future membership must remain independent choices.
    for (final (label, count, create) in [
      ('one', 1, false),
      ('one', 1, true),
      ('two', 2, false),
      ('two', 2, true),
      ('three', 3, false),
      ('three', 3, true),
    ]) {
      testWidgets(
        '$label selected, create $create after backing out of all, $language',
        (tester) async {
          final grants = await example(tester);
          await _touch(tester, 'list-home');
          if (count > 1) {
            await _touch(tester, 'list-trip');
          }
          if (count > 2) {
            await _touch(tester, 'list-gifts');
          }
          if (create) {
            await _touch(tester, 'create');
          }
          await _touch(tester, 'all');
          await _touch(tester, 'review');
          await tester.pump(const Duration(milliseconds: 450));
          expect(find.text(german ? 'Geschenke' : 'Gifts'), findsOneWidget);
          await tester.tap(find.byType(BackButton));
          await tester.pumpAndSettle();
          await _touch(tester, 'selected');
          final sample = '$label-${create ? 'create' : 'only'}-$language';
          await shoot('access-$sample');
          await _touch(tester, 'review');
          await tester.pump(const Duration(milliseconds: 450));
          await _captureApproval(tester, sample);
          expect(find.text(german ? 'Einkauf' : 'Groceries'), findsOneWidget);
          expect(
            find.text(
              german ? 'Ausflug · 3 Personen' : 'Cabin trip · 3 people',
            ),
            count > 1 ? findsOneWidget : findsNothing,
          );
          expect(
            find.text(german ? 'Geschenke' : 'Gifts'),
            count > 2 ? findsOneWidget : findsNothing,
          );
          expect(
            find.text(
              create
                  ? (german
                        ? 'Ausgewählte Listen + neue Listen erstellen'
                        : 'Selected lists + create new ones')
                  : (german ? 'Nur ausgewählte Listen' : 'Selected lists only'),
            ),
            findsOneWidget,
          );
          expect(grants, isEmpty);
          await _touch(tester, 'allow');
          expect(grants.single.ids, [
            'home',
            if (count > 1) 'trip',
            if (count > 2) 'gifts',
          ]);
          expect(
            grants.single.access,
            create ? AgentListAccess.create : AgentListAccess.selected,
          );
        },
      );
    }

    testWidgets(
      'future membership requires its own final approval, $language',
      (tester) async {
        final grants = await example(tester);
        await _touch(tester, 'list-home');
        await _touch(tester, 'all');
        await shoot('access-future-$language');
        await _touch(tester, 'review');
        await tester.pump(const Duration(milliseconds: 450));
        await _captureApproval(tester, 'future-$language');
        for (final (de, en) in const [
          (
            'Artikel lesen, hinzufügen, ändern, abhaken und entfernen, auf '
                'geteilten Listen auch Artikel anderer Mitglieder. Häufige '
                'Einkäufe und Mengen sehen.',
            'Read, add, edit, check off and remove items, including items '
                'other members added to shared lists. See frequent '
                'purchases and quantities.',
          ),
          (
            'Läden anlegen und umbenennen und Laufwege verwalten. Listen '
                'umbenennen, wenn du das darfst.',
            'Add and rename stores and manage the order you shop in. '
                'Rename lists where you have permission.',
          ),
          (
            'Example AI und sein Anbieter erhalten die Inhalte der '
                'freigegebenen Listen. Der Anbieter verarbeitet sie nach '
                'seinen eigenen Datenschutzbestimmungen.',
            'Example AI and its provider receive the contents of the lists '
                'you allow. The provider processes them under its own '
                'privacy terms.',
          ),
        ]) {
          final text = find.text(german ? de : en);
          expect(text.hitTestable(), findsOneWidget);
          expect(
            tester.getBottomLeft(text).dy,
            lessThan(tester.getTopLeft(_key('allow')).dy),
          );
        }
        expect(grants, isEmpty);
        await _touch(tester, 'allow');
        expect(grants.single.ids, ['home', 'trip', 'gifts']);
        expect(grants.single.access, AgentListAccess.all);
      },
    );
  }

  testWidgets('list selection never becomes consent to future lists', (
    tester,
  ) async {
    final grants = await _page(tester);
    await shoot('access-start');
    await _touch(tester, 'list-home');
    await _touch(tester, 'list-trip');
    await shoot('access-multiple');
    await _touch(tester, 'review');
    await tester.pump(const Duration(milliseconds: 450));
    await shoot('review-multiple');
    expect(find.textContaining('Gifts'), findsNothing);
    expect(grants, isEmpty);
    await tester.tap(find.byType(BackButton));
    await tester.pumpAndSettle();
    await _touch(tester, 'all');
    await shoot('access-future');
    await _touch(tester, 'review');
    await tester.pump(const Duration(milliseconds: 450));
    await _captureApproval(tester, 'future');
    expect(find.textContaining('Gifts'), findsOneWidget);
    expect(grants, isEmpty);
    await tester.tap(find.byType(BackButton));
    await tester.pumpAndSettle();
    await _touch(tester, 'selected');
    await _touch(tester, 'list-gifts');
    await _touch(tester, 'review');
    await tester.pump(const Duration(milliseconds: 450));
    await _touch(tester, 'allow');
    expect(grants.single.access, AgentListAccess.selected);
    expect(grants.single.ids, ['home', 'trip', 'gifts']);
  });

  testWidgets('creation is visible before a long list of choices', (
    tester,
  ) async {
    final grants = await _page(
      tester,
      lists: [
        _home,
        for (var i = 0; i < 19; i++)
          Household(id: 'h$i', listId: 'l$i', name: 'Weekly shop $i'),
      ],
    );
    expect(_key('create').hitTestable(), findsOneWidget);
    expect(
      tester.getBottomLeft(_key('create')).dy,
      lessThan(tester.getTopLeft(_key('list-home')).dy),
    );
    await _touch(tester, 'list-l18');
    await _touch(tester, 'review');
    await tester.pump(const Duration(milliseconds: 450));
    await _touch(tester, 'allow');
    expect(grants.single.ids, ['l18']);
    expect(grants.single.access, AgentListAccess.selected);
  });

  testWidgets('a small phone shows creation before an enabled review button', (
    tester,
  ) async {
    final grants = await _page(
      tester,
      german: true,
      size: const Size(320, 568),
      palette: MarketPalette.berry,
      brightness: Brightness.dark,
    );
    expect(_key('create').hitTestable(), findsOneWidget);
    await _touch(tester, 'list-home');
    await shoot('access-compact');
    await _touch(tester, 'review');
    await tester.pump(const Duration(milliseconds: 450));
    await shoot('review-compact');
    await _touch(tester, 'deny');
    expect(grants, isEmpty);
  });

  testWidgets('same-name lists remain distinct on both steps', (tester) async {
    final grants = await _page(
      tester,
      lists: const [
        _home,
        Household(
          id: 'friend',
          name: 'Groceries',
          listId: 'shared',
          memberCount: 2,
        ),
      ],
    );
    await _touch(tester, 'list-shared');
    await _touch(tester, 'review');
    expect(find.textContaining('Groceries · '), findsOneWidget);
    await tester.pump(const Duration(milliseconds: 450));
    await _touch(tester, 'allow');
    expect(grants.single.ids, ['shared']);
    expect(grants.single.access, AgentListAccess.selected);
  });

  testWidgets('each permission step paints only its own choices', (
    tester,
  ) async {
    final grants = await _page(tester);
    Future<void> startTransition(Finder target) async {
      await tester.tap(target);
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 50));
    }

    await startTransition(_key('all'));
    expect(_key('list-home'), findsNothing);
    expect(_key('create'), findsNothing);
    await tester.pumpAndSettle();
    await startTransition(_key('review'));
    expect(_key('review'), findsNothing);
    expect(_key('all'), findsNothing);
    expect(_key('allow'), findsOneWidget);
    expect(_key('allow').hitTestable(), findsNothing);
    await tester.pumpAndSettle();
    await startTransition(find.byType(BackButton));
    expect(_key('allow'), findsNothing);
    expect(_key('review'), findsOneWidget);
    await tester.pumpAndSettle();
    await startTransition(_key('selected'));
    expect(find.text('Current lists'), findsNothing);
    expect(_key('list-home'), findsOneWidget);
    await tester.pumpAndSettle();
    expect(grants, isEmpty);
  });

  testWidgets('even without motion rapid taps cannot approve or submit twice', (
    tester,
  ) async {
    final grants = await _page(
      tester,
      lists: const [_home],
      reduceMotion: true,
    );
    await tester.tap(_key('review'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 80));
    await tester.ensureVisible(_key('allow'));
    await tester.tap(_key('allow'));
    await tester.pump(const Duration(milliseconds: 350));
    expect(grants, isEmpty);
    await tester.tap(_key('allow'));
    await tester.tap(_key('allow'));
    expect(grants, hasLength(1));
  });

  for (final (size, classic, scale) in [
    (const Size(320, 568), true, 1.0),
    (const Size(358, 780), false, 2.0),
    (const Size(667, 345), false, 1.0),
    (const Size(320, 568), true, 2.0),
  ]) {
    testWidgets(
      '20 lists can be reviewed and declined, $size classic $classic, $scale',
      (tester) async {
        final grants = await _page(
          tester,
          lists: [
            for (var i = 0; i < 20; i++)
              Household(
                id: 'h$i',
                listId: 'l$i',
                name: 'Familieneinkaufsliste für das Wochenende $i',
              ),
          ],
          size: size,
          classic: classic,
          scale: scale,
          german: true,
        );
        await _touch(tester, 'all');
        await _touch(tester, 'review');
        await tester.pump(const Duration(milliseconds: 450));
        await _touch(tester, 'deny');
        expect(grants, isEmpty);
      },
    );
  }
}
