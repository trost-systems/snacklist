import 'dart:io';
import 'dart:ui' show CheckedState;

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/language.dart';
import 'package:family_groceries/core/market_preference.dart';
import 'package:family_groceries/design/look.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:family_groceries/shell/router.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:material_ui/material_ui.dart';

import '../design/market_fixture.dart';
import '../list/list_preview.dart';
import '../onboarding/entry_tour.dart';
import '../purchases/fakes.dart';
import 'more_harness.dart';

const _home = Household(
  id: 'home',
  name: 'Groceries',
  listId: 'main',
  isDefault: true,
);
const _guest = Household(
  id: 'travel',
  name: 'Cabin trip',
  listId: 'trip',
  memberCount: 3,
);

void _connections({bool empty = false, bool broad = true}) {
  serverAccess.addAll({
    '/rest/v1/rpc/mcp_lists': true,
    '/rest/v1/rpc/claude_listing': false,
    '/rest/v1/rpc/unified_keys': true,
  });
  if (empty) {
    return;
  }
  final clients = <String, String>{
    'kitchen': 'Kitchen assistant',
    if (broad) 'travel': 'Trip planner',
  };
  serverGrants.addAll([
    for (final entry in clients.entries)
      {
        'client': {'id': entry.key, 'name': entry.value},
        'scopes': ['openid', 'email', 'offline_access'],
        'granted_at': '2026-10-21T10:00:00Z',
      },
  ]);
  serverAccess.addAll({
    '/rest/v1/rpc/connected_app_details': [
      for (final id in clients.keys)
        {
          'client_id': id,
          'device': 'Safari · iOS',
          'last_used_at': '2026-12-19T13:16:00Z',
        },
    ],
    '/rest/v1/rpc/my_agent_permissions': [
      for (final id in clients.keys)
        {'client_id': id, 'list_access': id == 'kitchen' ? 'create' : 'all'},
    ],
    '/rest/v1/rpc/my_agent_lists': [
      for (final id in clients.keys)
        for (final name in [
          'Groceries',
          'Friday pizza',
          if (id == 'travel') 'Cabin trip',
        ])
          {'client_id': id, 'list_name': name},
    ],
  });
}

Finder _key(String key) => find.byKey(ValueKey(key));

Future<More> _open(
  WidgetTester tester, {
  String location = morePath,
  MarketPalette color = MarketPalette.pickle,
  bool german = false,
  Brightness mode = Brightness.light,
  Size size = const Size(358, 780),
  double scale = 1,
  bool paid = true,
  bool preview = true,
  bool empty = false,
  bool full = true,
}) async {
  appLook = Look.soft;
  addTearDown(() => appLook = Look.hex);
  _connections(empty: empty);
  final prefs = MarketPreference(PaletteCache(name: color.name));
  addTearDown(prefs.close);
  tester.platformDispatcher.textScaleFactorTestValue = scale;
  addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
  final run = await pumpMore(
    tester,
    app: full,
    location: location,
    size: size,
    showDebugBanner: false,
    pixelRatio: size.width > 800 ? 1 : 3,
    padding: size.height >= 700 && size.width < 800
        ? const EdgeInsets.only(top: 47, bottom: 34)
        : EdgeInsets.zero,
    initial: const InHousehold('peter', _home, [_home, _guest]),
    flags: {
      if (preview) ...marketFlags,
      independentListsFlag,
      unifiedKeysFlag,
      publicApiFlag,
    },
    deviceBrightness: mode,
    language: AppLanguage.byCode(german ? 'de' : 'en'),
    preference: prefs,
    premium: FakePremiumServer(lock: true),
    entitlements: FakeEntitlementsSource(unlockedNow: paid),
  );
  if (Platform.environment['SCREENSHOT_DIR'] != null) {
    final context = tester.element(find.byType(Scaffold).first);
    await tester.runAsync(() async {
      for (final name in [
        for (final palette in MarketPalette.values) palette.name,
        for (final layer in ['slip', 'front', 'bubble', 'rays'])
          'connect-$layer',
      ]) {
        await precacheImage(AssetImage('assets/market/$name.png'), context);
      }
    });
    await tester.pumpAndSettle();
  }
  expect(tester.takeException(), isNull);
  return run;
}

Future<void> _reveal(WidgetTester tester, Finder finder) async {
  expect(finder, findsOneWidget);
  await tester.ensureVisible(finder);
  await tester.pumpAndSettle();
}

// On a phone the setup message can fill the viewport at large text sizes.
// Scroll to the connected apps before asserting their visible permissions.
Future<void> _showGrants(WidgetTester tester) async {
  await _reveal(
    tester,
    find.byKey(const ValueKey('app-kitchen'), skipOffstage: false),
  );
  expect(_key('app-kitchen').hitTestable(), findsOneWidget);
}

Future<void> _press(WidgetTester tester, String id) async {
  var choice = _key(id);
  // With very large text the guide can extend beyond the list's cache.
  // Exercise an actual scroll until Flutter builds the requested row.
  if (choice.evaluate().isEmpty) {
    choice = find.byKey(ValueKey(id), skipOffstage: false);
    if (choice.evaluate().isEmpty) {
      await tester.scrollUntilVisible(
        choice,
        260,
        scrollable: find
            .descendant(
              of: _key('access-screen'),
              matching: find.byType(Scrollable),
            )
            .first,
      );
    }
    expect(choice, findsOneWidget);
    await Scrollable.ensureVisible(tester.element(choice), alignment: .5);
    await tester.pumpAndSettle();
    choice = _key(id);
  }
  if (choice.hitTestable().evaluate().isEmpty) {
    await Scrollable.ensureVisible(tester.element(choice), alignment: .5);
    await tester.pumpAndSettle();
  }
  await tester.tap(choice);
  await tester.pumpAndSettle();
  expect(tester.takeException(), isNull);
}

bool _checked(WidgetTester tester, String id) =>
    tester
        .getSemantics(_key(id))
        .getSemanticsData()
        .flagsCollection
        .isChecked ==
    CheckedState.isTrue;

List<String> _recordDisconnects() {
  final revoked = <String>[];
  accessResponse = (request) {
    if (request.method == 'DELETE') {
      final id = request.url.queryParameters['client_id']!;
      revoked.add(id);
      serverGrants.removeWhere(
        (row) => (row['client']! as Map<String, String>)['id'] == id,
      );
      return http.Response(
        '{}',
        200,
        request: request,
        headers: const {'content-type': 'application/json'},
      );
    }
    return null;
  };
  return revoked;
}

void main() {
  setUpAll(loadListFonts);
  setUpAll(fakeSupabase);
  tearDown(() {
    accessResponse = null;
    serverGrants.clear();
    serverAccess.clear();
    serverTokens.clear();
  });

  for (final (name, colour, mode, german) in [
    ('pickle', MarketPalette.pickle, Brightness.light, false),
    ('berry', MarketPalette.berry, Brightness.dark, true),
  ]) {
    testWidgets('from More to an app, permissions and back, $name', (
      tester,
    ) async {
      final run = await _open(
        tester,
        color: colour,
        mode: mode,
        german: german,
      );
      await shoot('return-$name-more');
      await _press(tester, 'more-access');
      expect(run.router.routeInformationProvider.value.uri.path, accessPath);
      await shoot('return-$name-apps');
      await _press(tester, 'app-kitchen');
      await shoot('return-$name-details');
      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
      await _press(tester, 'more-settings');
      expect(
        run.router.routeInformationProvider.value.uri.path,
        appSettingsPath,
      );
      await shoot('return-$name-settings');
    });
  }
  testWidgets('setup offers the copyable prompt before manual steps', (
    tester,
  ) async {
    final run = await _open(tester, location: accessPath, empty: true);
    await shoot('return-empty');
    expect(_key('oauth-guide'), findsNothing);
    expect(_key('assistant-manual'), findsOneWidget);
    expect(_key('assistant-setup-prompt'), findsOneWidget);
    expect(_key('assistant-setup'), findsOneWidget);
    expect(find.text('Copy setup instructions'), findsOneWidget);
    expect(
      find.textContaining('Install the Snacklist plugin or connector'),
      findsOneWidget,
    );
    expect(find.text('You don’t need a key.'), findsNothing);
    await _press(tester, 'assistant-manual');
    expect(_key('oauth-guide'), findsOneWidget);
    await shoot('return-guide');
    await _press(tester, 'assistant-manual');
    expect(_key('oauth-guide'), findsNothing);
    _connections(broad: false);
    await _press(tester, 'apps-refresh');
    expect(run.router.routeInformationProvider.value.uri.path, accessPath);
    expect(_key('assistant-setup'), findsOneWidget);
    await _showGrants(tester);
    expect(_key('app-kitchen'), findsOneWidget);
    expect(_key('app-travel'), findsNothing);
  });

  testWidgets('checking app permissions never starts a disconnect', (
    tester,
  ) async {
    final revoked = _recordDisconnects();
    await _open(tester, location: accessPath);
    await _showGrants(tester);
    expect(find.text('All current and future lists'), findsOneWidget);
    expect(find.text('Groceries · Friday pizza'), findsOneWidget);
    expect(find.text('Can create private lists'), findsOneWidget);
    expect(_key('access-token-create'), findsNothing);
    expect(_key('api-create'), findsNothing);
    final target = tester.getSize(_key('disconnect-travel'));
    expect(target.shortestSide, greaterThanOrEqualTo(48));
    await _press(tester, 'app-travel');
    expect(_key('app-details-disconnect'), findsOneWidget);
    expect(find.text('Cabin trip'), findsOneWidget);
    expect(find.text('Friday pizza'), findsOneWidget);
    await shoot('return-all');
    await _press(tester, 'app-details-close');
    await _press(tester, 'disconnect-travel');
    await shoot('return-confirm');
    await _press(tester, 'market-cancel');
    expect(revoked, isEmpty);
    expect(_key('app-travel'), findsOneWidget);
    await _press(tester, 'app-travel');
    await _press(tester, 'app-details-disconnect');
    await _press(tester, 'market-confirm');
    expect(revoked, ['travel']);
    expect(_key('app-details'), findsNothing);
    expect(_key('app-travel'), findsNothing);
    expect(_key('app-kitchen'), findsOneWidget);
    expect(find.text('Trip planner disconnected.'), findsOneWidget);
    await shoot('return-revoked');
  });

  testWidgets('refresh on return and on request sees the new grant', (
    tester,
  ) async {
    final run = await _open(tester, location: accessPath, empty: true);
    _connections();
    await tester.pumpAndSettle();
    expect(
      find.byKey(const ValueKey('app-kitchen'), skipOffstage: false),
      findsNothing,
    );
    tester.binding
      ..handleAppLifecycleStateChanged(AppLifecycleState.inactive)
      ..handleAppLifecycleStateChanged(AppLifecycleState.resumed);
    await tester.pumpAndSettle();
    await _showGrants(tester);
    expect(_key('app-kitchen'), findsOneWidget);
    expect(_key('app-travel'), findsOneWidget);
    serverGrants.removeLast();
    await _press(tester, 'apps-refresh');
    expect(_key('app-travel'), findsNothing);
    expect(_key('app-kitchen'), findsOneWidget);
    expect(run.router.routeInformationProvider.value.uri.path, accessPath);
  });

  testWidgets(
    'closed permission details and a failed refresh have safe exits',
    (tester) async {
      var fail = 'my_agent_permissions';
      accessResponse = (request) => request.url.pathSegments.last == fail
          ? http.Response(
              '{"code":"42501","message":"private diagnostic"}',
              403,
              request: request,
              headers: const {'content-type': 'application/json'},
            )
          : null;
      await _open(tester, location: accessPath);
      await _showGrants(tester);
      expect(
        find.textContaining('Couldn’t load all permissions'),
        findsNWidgets(2),
      );
      expect(find.text('All current and future lists'), findsNothing);
      await _press(tester, 'disconnect-kitchen');
      await _press(tester, 'market-cancel');
      fail = 'grants';
      await _press(tester, 'apps-refresh');
      expect(_key('apps-retry'), findsOneWidget);
      expect(find.textContaining('private diagnostic'), findsNothing);
      await shoot('return-retry');
      fail = '';
      await _press(tester, 'apps-retry');
      expect(find.text('All current and future lists'), findsOneWidget);
      expect(_key('apps-retry'), findsNothing);
    },
  );

  testWidgets('a hidden More tab waits until it returns to read new grants', (
    tester,
  ) async {
    var reads = 0;
    accessResponse = (request) {
      if (request.url.path.endsWith('/user/oauth/grants')) {
        reads++;
      }
      return null;
    };
    await _open(tester, location: accessPath, empty: true);
    expect(reads, 1);
    await _press(tester, 'tab-list');
    _connections();
    tester.binding
      ..handleAppLifecycleStateChanged(AppLifecycleState.inactive)
      ..handleAppLifecycleStateChanged(AppLifecycleState.resumed);
    await tester.pumpAndSettle();
    expect(reads, 1);
    await _press(tester, 'tab-more');
    expect(reads, 2);
    await _showGrants(tester);
    expect(_key('app-kitchen'), findsOneWidget);
    expect(_key('app-travel'), findsOneWidget);
  });

  testWidgets('a failed disconnect keeps access visible and allows a retry', (
    tester,
  ) async {
    accessResponse = (request) => request.method == 'DELETE'
        ? http.Response(
            '{"code":"unexpected_failure","message":"private diagnostic"}',
            403,
            request: request,
            headers: const {'content-type': 'application/json'},
          )
        : null;
    await _open(tester, location: accessPath);
    await _press(tester, 'disconnect-travel');
    await _press(tester, 'market-confirm');
    expect(_key('app-travel'), findsOneWidget);
    expect(find.text('Trip planner disconnected.'), findsNothing);
    expect(find.textContaining('private diagnostic'), findsNothing);
    expect(find.byType(SnackBar), findsOneWidget);
    await tester.pump(const Duration(seconds: 5));
    await tester.pumpAndSettle();
    final revoked = _recordDisconnects();
    await _press(tester, 'disconnect-travel');
    await _press(tester, 'market-confirm');
    expect(revoked, ['travel']);
    expect(_key('app-travel'), findsNothing);
    expect(find.text('Trip planner disconnected.'), findsOneWidget);
  });

  testWidgets('a failed key read is visible and retry leaves apps alone', (
    tester,
  ) async {
    var failed = true;
    var grantReads = 0;
    accessResponse = (request) {
      if (request.url.path.endsWith('/user/oauth/grants')) {
        grantReads++;
      }
      if (failed && request.url.path.endsWith('personal_access_tokens')) {
        return http.Response(
          '{"code":"42501","message":"private diagnostic"}',
          403,
          request: request,
          headers: const {'content-type': 'application/json'},
        );
      }
      return null;
    };
    serverTokens.add({
      'id': 'key-2',
      'kind': 'pat',
      'name': 'My laptop',
      'token_hint': '0002',
      'created_at': '2026-09-11T08:03:00Z',
    });
    await _open(tester, location: accessPath);
    expect(_key('access-advanced'), findsNothing);
    expect(find.textContaining('private diagnostic'), findsNothing);
    final failedRead = find.text(
      'Couldn’t load your access keys.',
      skipOffstage: false,
    );
    await _reveal(tester, failedRead);
    expect(find.text('Couldn’t load your access keys.'), findsOneWidget);
    expect(find.text('My laptop', skipOffstage: false), findsNothing);
    failed = false;
    await _press(tester, 'access-retry');
    expect(_key('access-retry'), findsNothing);
    await _reveal(tester, find.text('My laptop', skipOffstage: false));
    expect(find.text('My laptop'), findsOneWidget);
    expect(grantReads, 1);
  });

  testWidgets('an unused key form is disclosed deliberately', (tester) async {
    await _open(tester, location: accessPath);
    expect(_key('mcp-section'), findsNothing);
    await _press(tester, 'access-advanced');
    expect(_key('mcp-section'), findsOneWidget);
    expect(_key('access-token-create'), findsOneWidget);
    expect(_key('api-create'), findsOneWidget);
    await tester.ensureVisible(_key('access-token-create'));
    await tester.pumpAndSettle();
    await shoot('return-advanced');
    await _press(tester, 'access-advanced');
    expect(_key('access-token-create'), findsNothing);
  });

  for (final kind in ['pat', 'api']) {
    testWidgets('a current $kind key is never hidden', (tester) async {
      serverTokens.add({
        'id': 'key-1',
        'kind': kind,
        'name': 'My laptop',
        'token_hint': '0001',
        'created_at': '2026-09-11T08:03:00Z',
        if (kind == 'api') 'scopes': ['read'],
      });
      await _open(tester, location: accessPath);
      expect(_key('access-advanced'), findsNothing);
      await _reveal(tester, find.text('My laptop', skipOffstage: false));
      expect(find.text('My laptop'), findsOneWidget);
      expect(find.text('My laptop').hitTestable(), findsOneWidget);
      await shoot('return-$kind');
    });
  }

  testWidgets('Market stays off without the complete opt-in', (tester) async {
    await _open(tester, location: accessPath, preview: false);
    expect(_key('app-kitchen'), findsOneWidget);
    expect(_key('access-advanced'), findsNothing);
    expect(_key('apps-refresh'), findsNothing);
    expect(_key('assistant-setup'), findsNothing);
    expect(_key('access-token-create'), findsOneWidget);
    await _press(tester, 'app-kitchen');
    expect(_key('app-details'), findsOneWidget);
    expect(_key('app-details-close'), findsNothing);
  });

  testWidgets(
    'locked integrations do not offer a paid guide or hide disconnect',
    (tester) async {
      await _open(tester, location: accessPath, paid: false);
      expect(_key('assistant-setup'), findsNothing);
      expect(_key('assistant-open-listing'), findsNothing);
      expect(_key('integration-premium'), findsOneWidget);
      expect(_key('disconnect-travel'), findsOneWidget);
      await shoot('return-locked');
    },
  );

  testWidgets('personal settings change immediately and stay device-local', (
    tester,
  ) async {
    final run = await _open(tester, location: appSettingsPath);
    final palette = tester
        .element(_key('settings-screen'))
        .read<MarketPreference>();
    expect(palette.state, MarketPalette.pickle);
    await _press(tester, 'list-theme-lemon');
    expect(palette.state, MarketPalette.lemon);
    await _press(tester, 'theme-dark');
    expect(run.theme.state, ThemeMode.dark);
    expect(_checked(tester, 'theme-dark'), isTrue);
    expect(_checked(tester, 'theme-system'), isFalse);
    await shoot('return-lemon-dark');
    await _press(tester, 'theme-light');
    expect(run.theme.state, ThemeMode.light);
    await _press(tester, 'settings-language');
    expect(run.router.routeInformationProvider.value.uri.path, languagePath);
    await _press(tester, 'language-de');
    expect(_checked(tester, 'language-de'), isTrue);
    expect(run.language.state?.code, 'de');
    await shoot('return-lemon-language');
    await _press(tester, 'language-system');
    expect(_checked(tester, 'language-system'), isTrue);
    expect(run.language.state, isNull);
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    expect(palette.state, MarketPalette.lemon);
    expect(run.theme.state, ThemeMode.light);
    expect(run.router.routeInformationProvider.value.uri.path, appSettingsPath);
  });

  testWidgets(
    'the three themes and four list colours support keyboard selection',
    (tester) async {
      final run = await _open(tester, location: appSettingsPath);
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pumpAndSettle();
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pumpAndSettle();
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
      await tester.pumpAndSettle();
      expect(run.theme.state, ThemeMode.light);
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pumpAndSettle();
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
      await tester.pumpAndSettle();
      expect(_checked(tester, 'list-theme-berry'), isTrue);
      await shoot('return-keyboard');
    },
  );

  testWidgets('wide More keeps the current page and language drill-down', (
    tester,
  ) async {
    final run = await _open(
      tester,
      size: const Size(1024, 776),
      color: MarketPalette.tomato,
    );
    expect(_key('more-access'), findsOneWidget);
    expect(_key('app-kitchen'), findsOneWidget);
    await shoot('return-wide');
    await _press(tester, 'more-settings');
    await shoot('return-wide-settings');
    await _press(tester, 'settings-language');
    await tester.tap(find.byType(BackButton));
    await tester.pumpAndSettle();
    expect(run.router.routeInformationProvider.value.uri.path, appSettingsPath);
    expect(_key('more-settings'), findsOneWidget);
  });

  for (final (label, size, scale) in [
    ('small', const Size(320, 568), 1.0),
    ('larger', const Size(358, 780), 1.6),
    ('double', const Size(320, 568), 2.0),
    ('extra', const Size(320, 568), 3.1),
    ('wide-short', const Size(650, 320), 1.3),
  ]) {
    testWidgets('More in German with $label type and viewport', (tester) async {
      await _open(
        tester,
        german: true,
        size: size,
        scale: scale,
        color: MarketPalette.tomato,
      );
      await _press(tester, 'more-access');
      await shoot('return-$label-apps');
      await _press(tester, 'app-kitchen');
      await shoot('return-$label-details');
      await _press(tester, 'app-details-disconnect');
      await shoot('return-$label-confirm');
      await _press(tester, 'market-cancel');
      await _press(tester, 'app-details-close');
      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
      await _press(tester, 'more-settings');
      await shoot('return-$label-settings');
      await _press(tester, 'theme-dark');
      expect(_checked(tester, 'theme-dark'), isTrue);
    });
  }

  testWidgets('light and dark swap ink and surface together mid-transition', (
    tester,
  ) async {
    await _open(tester, location: appSettingsPath, color: MarketPalette.berry);
    for (final id in ['dark', 'system']) {
      await tester.tap(_key('theme-$id'));
      await tester.pump();
      for (var i = 0; i < 20; i++) {
        await tester.pump(const Duration(milliseconds: 16));
        final light = _key('theme-light');
        final c = marketColors(tester.element(light));
        final label = tester.widget<RichText>(
          find.descendant(of: light, matching: find.byType(RichText)).last,
        );
        expect(
          label.text.style?.color,
          c.text,
          reason: 'Inactive label, $id frame $i',
        );
        final tile = find
            .descendant(
              of: _key('list-theme-berry'),
              matching: find.byWidgetPredicate(
                (w) =>
                    w is DecoratedBox &&
                    w.position == DecorationPosition.background &&
                    w.decoration is BoxDecoration &&
                    (w.decoration as BoxDecoration).color != null,
              ),
            )
            .first;
        final bg =
            tester.widget<DecoratedBox>(tile).decoration as BoxDecoration;
        expect(bg.color, c.paper, reason: 'Theme tile, $id frame $i');
      }
      await tester.pumpAndSettle();
    }
  });

  // Bind the offline tour to the bounds of real controls. A different
  // starting colour still has to support the same trip without a server.
  for (final colour in MarketPalette.values) {
    for (final mode in Brightness.values) {
      final id = 'return-${colour.name}-${mode.name}';
      testWidgets('review list access and personalise this device, $id', (
        tester,
      ) async {
        final revoked = _recordDisconnects();
        final run = await _open(tester, color: colour, mode: mode);
        final tour = EntryTour(tester, id);
        // Keep the entire tab bar in the captured viewport. The shell
        // intentionally floats it 8 px into the OS gesture area.
        final tabs = tester.getRect(_key('tab-pill'));
        expect(tabs.bottom, 780 - (34 - 8));
        expect(tabs.size, const Size(278, 56));
        Finder menuRow(String id) =>
            find.descendant(of: _key(id), matching: find.byType(TextButton));
        final access = menuRow('more-access');
        final settings = menuRow('more-settings');
        await tour.frame('more', {'access': access, 'settings': settings});
        await tour.beat('return-open', access);
        await _reveal(
          tester,
          find.byKey(const ValueKey('app-travel'), skipOffstage: false),
        );
        final row = find.descendant(
          of: _key('app-travel'),
          matching: find.byType(TextButton),
        );
        final revoke = _key('disconnect-travel');
        final close = _key('app-details-close');
        final back = find.byType(BackButton);
        await tour.frame('apps', {
          'review': row,
          'revoke': revoke,
          'goBack': back,
        });
        expect(tester.getRect(row).overlaps(tester.getRect(revoke)), isFalse);
        await tour.beat('return-review', row);
        expect(find.text('Cabin trip'), findsOneWidget);
        await tour.frame('future', {'close': close});
        await tour.beat('return-close', close);
        await tour.beat('return-ask', revoke);
        final cancel = _key('market-cancel');
        final confirm = _key('market-confirm');
        await tour.frame('confirm', {'cancel': cancel, 'confirm': confirm});
        expect(revoked, isEmpty);
        await tour.beat('return-confirm', confirm);
        expect(revoked, ['travel']);
        expect(_key('app-kitchen'), findsOneWidget);
        expect(_key('app-travel'), findsNothing);
        expect(find.text('Trip planner disconnected.'), findsOneWidget);
        await tour.frame('removed', {'after': back});
        // The confirmation is temporary. Let its own timeout dismiss it
        // before navigating, and film the exit at its native speed.
        if (Platform.environment['MARKET_FILM'] == id &&
            Platform.environment.containsKey('SCREENSHOT_DIR')) {
          await tester.pump(const Duration(microseconds: 3333333));
          for (var i = 0; i < 21; i++) {
            await tester.pump(const Duration(microseconds: 33333));
            await shoot('first-motion-return-receipt-$i');
          }
        } else {
          await tester.pump(const Duration(seconds: 4));
        }
        await tester.pumpAndSettle();
        expect(find.text('Trip planner disconnected.'), findsNothing);
        await tour.beat('return-back', back);
        await tour.beat('return-settings', settings);
        final other = colour == MarketPalette.berry ? 'pickle' : 'berry';
        final swatch = _key('list-theme-$other');
        await tour.frame('picker', {'colour': swatch, 'back': back});
        await tour.beat('return-pick', swatch);
        final target = mode == Brightness.dark
            ? ThemeMode.light
            : ThemeMode.dark;
        final segment = _key('theme-${target.name}');
        await tour.frame('colour', {'contrast': segment, 'leave': back});
        await tour.beat('return-light', segment);
        expect(_checked(tester, 'theme-${target.name}'), isTrue);
        await tour.frame('contrast', {'finish': back});
        await tour.beat('return-done', back);
        expect(run.router.routeInformationProvider.value.uri.path, morePath);
        await tour.frame('result');
        tour.save('');
      });
    }
  }
}
