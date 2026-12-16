// P8a: the guided start's Premium page, German and English, with „Jetzt nicht“.
// Skipped unless SCREENSHOT_DIR is set:
//   SCREENSHOT_DIR=/tmp/shots flutter test --update-goldens \
//     test/purchases/onboarding_paywall_screenshots_test.dart
import 'dart:io';

import 'package:family_groceries/core/theme.dart';
import 'package:family_groceries/household/household_kind.dart';
import 'package:family_groceries/onboarding/draft.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:family_groceries/shell/router.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../household/harness.dart';

final _dir = Platform.environment['SCREENSHOT_DIR'];

Future<void> _loadFonts() async {
  final artifacts = File(Platform.resolvedExecutable).parent.parent.parent;
  final icons = Directory('${artifacts.path}/material_fonts');
  Future<void> family(String name, List<File> files) async {
    final loader = FontLoader(name);
    for (final file in files) {
      final bytes = file.readAsBytesSync();
      loader.addFont(Future.value(ByteData.view(bytes.buffer)));
    }
    await loader.load();
  }

  await family('MaterialIcons', [
    File('${icons.path}/MaterialIcons-Regular.otf'),
  ]);
  await family('Roboto', [
    File('${icons.path}/Roboto-Regular.ttf'),
    File('${icons.path}/Roboto-Medium.ttf'),
    File('${icons.path}/Roboto-Bold.ttf'),
  ]);
  await family('Bricolage Grotesque', [
    File('assets/fonts/BricolageGrotesque-Bold.ttf'),
    File('assets/fonts/BricolageGrotesque-ExtraBold.ttf'),
  ]);
  await family('Inter', [
    File('assets/fonts/Inter-Regular.ttf'),
    File('assets/fonts/Inter-Medium.ttf'),
    File('assets/fonts/Inter-SemiBold.ttf'),
    File('assets/fonts/Inter-Bold.ttf'),
  ]);
}

void main() {
  setUpAll(() async {
    if (_dir != null) {
      await _loadFonts();
      WidgetsApp.debugAllowBannerOverride = false;
    }
  });

  for (final (name, locale) in [
    ('onboarding-paywall-de', const Locale('de')),
    ('onboarding-paywall-en', const Locale('en')),
  ]) {
    testWidgets(name, skip: _dir == null, (tester) async {
      final o = await pumpOnboarding(
        tester,
        location: '/',
        session: const SignedOut(),
        locale: locale,
        theme: appTheme(Brightness.light),
        draft: const OnboardingDraft(
          step: OnboardingStep.account,
          kinds: [HouseholdKind.solo],
        ),
        userMetadata: {},
      );
      o.session.emit(const NeedsHousehold('peter'));
      await tester.pumpAndSettle();
      expect(
        find.byKey(const ValueKey('onboarding-paywall-not-now')),
        findsOneWidget,
      );
      await expectLater(
        find.byType(MaterialApp),
        matchesGoldenFile(Uri.file('$_dir/$name.png')),
      );
    });
  }

  testWidgets('onboarding-after-open-more', skip: _dir == null, (tester) async {
    final o = await pumpOnboarding(
      tester,
      location: 'com.snacklist.app://open/more',
      session: const InHousehold('peter', home, [home]),
      theme: appTheme(Brightness.light),
      draft: const OnboardingDraft(
        step: OnboardingStep.invite,
        userId: 'peter',
        householdId: 'home',
        kinds: [HouseholdKind.family],
        name: 'Familie Trost',
      ),
    );
    expect(
      o.router.routerDelegate.currentConfiguration.uri.path,
      '/start/invite',
    );
    expect(find.text('MORE'), findsNothing);
    await expectLater(
      find.byType(MaterialApp),
      matchesGoldenFile(Uri.file('$_dir/onboarding-after-open-more.png')),
    );
    final later = find.byKey(const ValueKey('invite-later'));
    await tester.ensureVisible(later);
    await tester.tap(later);
    await tester.pumpAndSettle();
    expect(
      o.router.routerDelegate.currentConfiguration.uri.path,
      onboardingPaywallPath,
    );
    await expectLater(
      find.byType(MaterialApp),
      matchesGoldenFile(Uri.file('$_dir/onboarding-paywall-after-later.png')),
    );
  });
}
