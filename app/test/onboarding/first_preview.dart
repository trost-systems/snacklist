import 'dart:io';

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/market_preference.dart';
import 'package:family_groceries/core/theme.dart';
import 'package:family_groceries/design/look.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/list/model.dart';
import 'package:family_groceries/onboarding/draft.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:family_groceries/session/social_sign_in.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../design/market_fixture.dart';
import '../design/recording_art.dart';
import '../household/harness.dart';
import '../list/list_preview.dart';

Finder firstKey(String key) => find.byKey(ValueKey(key));
final _output = Platform.environment['SCREENSHOT_DIR'];
const _en = Locale('en');
const _de = Locale('de');

MarketPreference _preference(MarketPalette palette) {
  final preference = MarketPreference(PaletteCache(name: palette.name));
  addTearDown(preference.close);
  return preference;
}

Future<Onboarding> pumpFirstStart(
  WidgetTester tester, {
  bool independent = true,
  bool market = true,
  bool consent = true,
  bool storeApps = false,
  bool providers = false,
  Session session = const SignedOut(),
  OnboardingDraft? draft,
  MarketPalette palette = MarketPalette.pickle,
  Brightness brightness = Brightness.light,
  Locale locale = _en,
  Size size = const Size(358, 780),
  double scale = 1,
  double top = 47,
  double bottom = 34,
}) async {
  appLook = Look.soft;
  addTearDown(() => appLook = Look.hex);
  final flags = Flags(
    forced: {
      if (market) ...marketFlags,
      if (storeApps) openStoreAppFlag,
      if (independent) independentListsFlag,
      joinHouseholdJh2Flag,
    },
  );
  addTearDown(flags.close);
  final o = await pumpOnboarding(
    tester,
    location: '/',
    session: session,
    draft: draft,
    theme: appTheme(brightness),
    locale: locale,
    preference: _preference(palette),
    realLogin: true,
    flows: providers
        ? const {
            SocialProvider.google: SignInFlow.native,
            SocialProvider.apple: SignInFlow.native,
          }
        : const {},
    consentAnswered: consent,
    flags: flags,
  );
  const ratio = 3.0;
  tester.view
    ..devicePixelRatio = ratio
    ..physicalSize = size * ratio
    ..padding = FakeViewPadding(top: top * ratio, bottom: bottom * ratio);
  addTearDown(tester.view.reset);
  tester.platformDispatcher.textScaleFactorTestValue = scale;
  addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
  await tester.pumpAndSettle();
  if (_output != null) {
    final context = tester.element(find.byType(Scaffold).last);
    await tester.runAsync(() async {
      await loadRecordingArt(context, const [
        'Cheese',
        'Pasta',
        'Apfelmus',
        'Banana bread',
      ]);
      for (final name in [
        'last-drop',
        'sprig-full',
        'sprig-reverse',
        'bag',
        palette.name,
      ]) {
        await precacheImage(AssetImage('assets/market/$name.png'), context);
      }
    });
    await tester.pumpAndSettle();
  }
  return o;
}

Future<void> tapFirst(WidgetTester tester, String name) async {
  final target = firstKey(name);
  if (target.hitTestable().evaluate().isEmpty) {
    await tester.ensureVisible(target);
    await tester.pumpAndSettle();
  }
  expect(target.hitTestable(), findsOneWidget);
  await tester.tap(target);
  await tester.pumpAndSettle();
  expect(tester.takeException(), isNull);
}

Future<void> pumpFirstList(
  WidgetTester tester, {
  MarketPalette palette = MarketPalette.pickle,
  Brightness brightness = Brightness.light,
  Locale locale = _en,
  Size size = const Size(358, 780),
  double scale = 1,
}) async {
  final app = ListPreview();
  final name = locale == _de ? 'Einkaufsliste' : 'Shopping list';
  final home = Household(
    id: 'home',
    name: name,
    listId: 'first',
    isDefault: true,
    role: HouseholdRole.owner,
  );
  final session = TestSession(InHousehold('peter', home, [home]));
  addTearDown(session.close);
  await app.pumpList(
    tester,
    market: true,
    session: session,
    preference: _preference(palette),
    locale: locale,
    brightness: brightness,
    textScale: scale,
    size: size,
    seed: (r) {
      r
        ..rows.clear()
        ..members = const [
          Member(id: 'peter', displayName: 'Peter', role: 'owner'),
        ]
        ..lists = [HouseholdList(id: 'first', name: name, position: 1)];
    },
  );
}
