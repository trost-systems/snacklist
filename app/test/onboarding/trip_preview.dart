import 'dart:io';

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/market_preference.dart';
import 'package:family_groceries/core/theme.dart';
import 'package:family_groceries/design/look.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/guides/model.dart';
import 'package:family_groceries/list/entry.dart';
import 'package:family_groceries/list/list_cubit.dart';
import 'package:family_groceries/list/list_holds.dart';
import 'package:family_groceries/list/list_parts.dart';
import 'package:family_groceries/list/list_screen.dart';
import 'package:family_groceries/list/model.dart';
import 'package:family_groceries/onboarding/draft.dart';
import 'package:family_groceries/purchases/purchase_repository.dart';
import 'package:family_groceries/purchases/store_prices.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:family_groceries/shell/list_parts.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../design/market_fixture.dart';
import '../design/recording_art.dart';
import '../household/harness.dart';
import '../list/fake_repository.dart';
import '../list/memory_cache.dart';
import '../purchases/fakes.dart';

/// Feed the server rows from guided setup into the normal list queue.
class _Backend(final FakeRepository repository) extends FakeOnboardingBackend {
  @override
  Future<void> addItems(String householdId, List<DraftItem> items) async {
    await super.addItems(householdId, items);
    final now = DateTime.utc(2026, 12, 20);
    for (final item in items) {
      final entry = parseEntry(item.text);
      repository.rows[item.id] = Item(
        id: item.id,
        name: entry.name,
        quantity: entry.quantity,
        listId: householdId,
        addedBy: 'peter',
        categoryId: 'other',
        status: ItemStatus.active,
        createdAt: now,
        updatedAt: now,
      );
    }
  }
}

class _Holds(final ListCubit list) implements ListHolds {
  @override
  ListCubit hold(String householdId) => list;
  @override
  void release(String householdId) {}
}

const tripFlags = {
  ...marketFlags,
  independentListsFlag,
  marketFirstTripFlag,
  listDeclutterFlag,
  hideCategoriesFlag,
};

typedef TripPreview = ({
  Onboarding app,
  FakeRepository repo,
  ListCubit list,
  FakeStorePrices prices,
  MemoryOnboardingPaywallCache seen,
  FakePurchaseRepository store,
  Flags flags,
});

Future<TripPreview> pumpTrip(
  WidgetTester tester, {
  List<String> items = const ['Olive oil'],
  Locale locale = const Locale('en'),
  MarketPalette palette = MarketPalette.pickle,
  Brightness brightness = Brightness.light,
  Size size = const Size(390, 844),
  double scale = 1,
  double top = 47,
  double bottom = 34,
  bool sawOffer = false,
  bool hasStore = true,
  bool premium = false,
  FakeEntitlementsSource? entitlementSource,
  bool disabled = false,
  bool fromStart = false,
  bool private = true,
  bool reduceMotion = false,
  Flags? switches,
  StorePrices prices = fakeStorePrices,
}) async {
  appLook = Look.soft;
  addTearDown(() => appLook = Look.hex);
  final flags =
      switches ??
      Flags(
        forced: {...tripFlags}
          ..removeWhere((key) => disabled && key == marketFirstTripFlag),
      );
  addTearDown(flags.close);
  final preference = MarketPreference(PaletteCache(name: palette.name));
  addTearDown(preference.close);
  final repo = FakeRepository()
    ..members = const [Member(id: 'peter', displayName: 'Peter', role: 'owner')]
    ..lists = [
      HouseholdList(
        id: 'home',
        name: locale.languageCode == 'en' ? 'Shopping list' : 'Einkaufsliste',
        position: 1,
      ),
    ];
  final list = ListCubit(repo, MemoryListCache(), userId: 'peter');
  addTearDown(list.close);
  var started = false;
  final cache = MemoryOnboardingPaywallCache();
  if (sawOffer) {
    cache.seen.add('peter');
  }
  final reader = FakeStorePrices(prices);
  final store = FakePurchaseRepository(
    withoutStore: hasStore ? null : const PurchasesUnsupported(),
  );
  final notices = RejectionNotices();
  final app = await pumpOnboarding(
    tester,
    location: '/',
    session: const SignedOut(),
    flags: flags,
    locale: locale,
    theme: appTheme(brightness),
    preference: preference,
    backend: _Backend(repo),
    userMetadata: {},
    purchaseStore: store,
    paywallSeen: cache,
    prices: reader,
    entitlements:
        entitlementSource ?? FakeEntitlementsSource(unlockedNow: premium),
    draft: fromStart
        ? null
        : OnboardingDraft(
            step: OnboardingStep.account,
            privateList: private,
            items: [
              for (final (i, text) in items.indexed)
                DraftItem(id: 'draft-$i', text: text),
            ],
          ),
    extraRoutes: [
      for (final locale in GuideLocale.values)
        GoRoute(
          path: '${GuideRef(locale).path}/:slug',
          builder: (_, state) => Text(state.uri.path),
        ),
    ],
    listBuilder: (context) {
      if (!started) {
        started = true;
        list.start();
      }
      return MultiBlocProvider(
        providers: [
          BlocProvider.value(value: list),
          RepositoryProvider.value(value: notices),
          RepositoryProvider<ListParts>.value(value: const ShellListParts()),
          RepositoryProvider<ListHolds>.value(value: _Holds(list)),
        ],
        child: const Scaffold(body: ListScreen()),
      );
    },
  );
  tester.view
    ..devicePixelRatio = 3
    ..physicalSize = size * 3
    ..padding = FakeViewPadding(top: top * 3, bottom: bottom * 3);
  addTearDown(tester.view.reset);
  tester.platformDispatcher.textScaleFactorTestValue = scale;
  addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
  if (reduceMotion) {
    tester.platformDispatcher.accessibilityFeaturesTestValue =
        const FakeAccessibilityFeatures(disableAnimations: true);
    addTearDown(tester.platformDispatcher.clearAccessibilityFeaturesTestValue);
  }
  if (!fromStart) {
    app.session.emit(const NeedsHousehold('peter', independent: true));
  }
  await tester.pumpAndSettle();
  if (Platform.environment['SCREENSHOT_DIR'] != null) {
    final context = tester.element(find.byType(Scaffold).last);
    await tester.runAsync(() async {
      await loadRecordingArt(context);
      for (final name in [
        'dinner',
        'bag',
        'last-drop',
        'sprig-full',
        'connect-slip',
        'connect-bubble',
        'connect-front',
        'connect-rays',
        palette.name,
      ]) {
        await precacheImage(AssetImage('assets/market/$name.png'), context);
      }
    });
    await tester.pumpAndSettle();
  }
  return (
    app: app,
    repo: repo,
    list: list,
    prices: reader,
    seen: cache,
    store: store,
    flags: flags,
  );
}
