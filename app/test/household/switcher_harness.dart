import 'package:family_groceries/analytics/analytics.dart';
import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/device_cache.dart';
import 'package:family_groceries/core/language.dart';
import 'package:family_groceries/core/localizations.dart';
import 'package:family_groceries/core/market_preference.dart';
import 'package:family_groceries/core/notices.dart';
import 'package:family_groceries/core/theme.dart';
import 'package:family_groceries/household/invite_repository.dart';
import 'package:family_groceries/household/invite_share.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/list_screen.dart';
import 'package:family_groceries/list/model.dart';
import 'package:family_groceries/more/more_screen.dart';
import 'package:family_groceries/purchases/premium_server.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:family_groceries/shell/app.dart' show sharingProvider;
import 'package:family_groceries/shell/router.dart';
import 'package:family_groceries/shell/shell.dart';
import 'package:family_groceries/tips/usage_log.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:shared_preferences_platform_interface/in_memory_shared_preferences_async.dart';
import 'package:shared_preferences_platform_interface/shared_preferences_async_platform_interface.dart';

import '../list/fake_repository.dart';
import '../purchases/fakes.dart';
import 'harness.dart';

typedef SwitcherFixture = ({
  TestSession session,
  GoRouter router,
  FakeRepository home,
  FakeRepository club,
  FakeInvites invites,
  FakeEntitlementsSource rows,
});

/// The real shell, list holds and overlays. Both layouts use this router,
/// with a separate repository for each of the two test memberships.
Future<SwitcherFixture> pumpSwitcher(
  WidgetTester tester, {
  required List<Household> households,
  required List<HouseholdList> homeLists,
  required List<HouseholdList> clubLists,
  Size size = const Size(390, 844),

  /// The status bar and the home indicator, as on an iPhone.
  ({double top, double bottom}) insets = (top: 0, bottom: 0),
  double textScale = 1,
  Brightness brightness = Brightness.light,
  Locale locale = const Locale('de'),
  List<JoinRequest> requests = const [],
  double density = 1,
  MarketPreference? preference,
  bool returning = false,
  bool premium = false,
  TestSession? shopper,
  FakeInvites? inviteServer,
  FakeSharer? sharer,
  void Function(FakeRepository home, FakeRepository club)? seed,

  /// The PostHog flags on.
  Set<String> flags = const {},
}) async {
  tester.view
    ..devicePixelRatio = density
    ..physicalSize = size * density
    ..padding = FakeViewPadding(
      top: insets.top * density,
      bottom: insets.bottom * density,
    )
    ..viewPadding = FakeViewPadding(
      top: insets.top * density,
      bottom: insets.bottom * density,
    );
  addTearDown(tester.view.reset);
  tester.platformDispatcher.textScaleFactorTestValue = textScale;
  addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
  SharedPreferencesAsyncPlatform.instance =
      InMemorySharedPreferencesAsync.empty();
  final cache = DeviceCache(SharedPreferencesAsync());
  if (returning) {
    // Each shopper has already checked something off on their shared list.
    final activity = UsageLog(
      since: DateTime.utc(2026, 12, 14),
      counts: const {Signal.memberJoined: 1, Signal.itemTicked: 1},
    );
    for (final user in ['peter', 'lea']) {
      await cache.saveHintLog(user, activity.toJson());
    }
  }
  final language = LanguageCubit(cache, AppLanguage.de);
  addTearDown(language.close);
  final session =
      shopper ??
      TestSession(
        InHousehold('peter', households.first, households, requests: requests),
      );
  addTearDown(session.close);
  final at = DateTime.utc(2026, 11, 8, 12);
  Item item(String id, String name, String list) => Item(
    id: id,
    name: name,
    listId: list,
    status: ItemStatus.active,
    createdAt: at,
    updatedAt: at,
  );
  final home = FakeRepository()..lists = homeLists;
  home.rows
    ..['milk'] = item('milk', 'Milch', 'weekly')
    ..['soap'] = item('soap', 'Seife', 'dm');
  final club = FakeRepository()..lists = clubLists;
  club.rows['wurst'] = item('wurst', 'Bratwurst', 'food');
  seed?.call(home, club);
  final invites =
      inviteServer ??
      (FakeInvites()
        ..memberLists['home'] = const [
          HouseholdMember(
            userId: 'peter',
            displayName: 'Peter',
            role: HouseholdRole.owner,
          ),
          HouseholdMember(userId: 'lea', displayName: 'Lea'),
          HouseholdMember(userId: 'tom', displayName: 'Tom'),
        ]
        ..memberLists['club'] = const [
          HouseholdMember(userId: 'anna', displayName: 'Anna'),
          HouseholdMember(userId: 'peter', displayName: 'Peter'),
        ]);
  final servers = {'home': home, 'club': club};
  final popups = Popups();
  addTearDown(popups.dispose);
  final router = GoRouter(
    observers: [popups],
    routes: [
      StatefulShellRoute.indexedStack(
        builder: (_, _, shell) =>
            AppShell(shell: shell, repositories: (id) => servers[id]!),
        branches: [
          StatefulShellBranch(
            routes: [
              GoRoute(path: listPath, builder: (_, _) => const ListScreen()),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: morePath,
                builder: (_, _) => const MoreScreen(),
                routes: [
                  GoRoute(path: 'join', builder: (_, _) => const Text('JOIN')),
                ],
              ),
            ],
          ),
        ],
      ),
      GoRoute(path: newHouseholdPath, builder: (_, _) => const Text('NEW')),
    ],
  );
  addTearDown(router.dispose);
  final purchases = TestPurchases(
    session: session,
    source: FakeEntitlementsSource(unlockedNow: premium),
  );
  addTearDown(purchases.close);
  await tester.pumpWidget(
    MultiRepositoryProvider(
      providers: [
        sharingProvider(),
        RepositoryProvider.value(value: cache),
        if (returning) RepositoryProvider<HintStore>.value(value: cache),
        RepositoryProvider<PremiumServer>.value(value: purchases.premium),
        RepositoryProvider<InviteRepository>.value(value: invites),
        RepositoryProvider<InviteSharer>.value(value: sharer ?? FakeSharer()),
      ],
      child: MultiBlocProvider(
        providers: [
          BlocProvider<SessionCubit>.value(value: session),
          if (preference != null) BlocProvider.value(value: preference),
          BlocProvider.value(value: language),
          BlocProvider.value(value: Analytics.off(cache)),
          BlocProvider.value(value: purchases.entitlements),
          BlocProvider.value(value: purchases.purchases),
          BlocProvider(
            create: (_) =>
                Flags(forced: flags)
                  ..sharingSwitch(flags.contains(paidLiveSharingFlag)),
          ),
        ],
        child: MaterialApp.router(
          debugShowCheckedModeBanner: false,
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
  return (
    session: session,
    router: router,
    home: home,
    club: club,
    invites: invites,
    rows: purchases.rows,
  );
}
