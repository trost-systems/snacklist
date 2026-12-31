import 'package:family_groceries/core/language.dart';
import 'package:family_groceries/purchases/premium_demo.dart';
import 'package:family_groceries/shell/router.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../design/fonts.dart';
import '../more/more_harness.dart';

Finder _key(String name) => find.byKey(ValueKey(name));

void main() {
  setUpAll(() async {
    await fakeSupabase();
    await loadAppFonts();
  });

  for (final (language, done) in [
    (AppLanguage.de, 'Erledigt.'),
    (AppLanguage.en, 'Done.'),
  ]) {
    for (final size in [const Size(375, 667), const Size(390, 844)]) {
      testWidgets(
        '$language fits at $size and the demo leaves the plans still',
        (tester) async {
          debugDefaultTargetPlatformOverride = TargetPlatform.iOS;
          addTearDown(() => debugDefaultTargetPlatformOverride = null);
          await pumpMore(
            tester,
            location: premiumPath,
            app: true,
            language: language,
            size: size,
          );
          final buy = _key('premium-buy-yearly');
          final start = tester.getRect(buy);
          final account = _key('premium-account');
          expect(
            find.text(
              language == AppLanguage.de
                  ? 'Premium für dein Konto. Teilen bleibt kostenlos.'
                  : 'Premium is for your account. Sharing stays free.',
            ),
            findsOneWidget,
          );
          expect(tester.getBottomLeft(account).dy, lessThan(start.top));
          expect(
            find.bySemanticsLabel(
              RegExp(language == AppLanguage.de ? 'Basilikum' : 'basil'),
            ),
            findsOneWidget,
          );
          final demo = find.byType(MarketPremiumDemo);
          expect(
            find.descendant(of: demo, matching: find.text(done)),
            findsOneWidget,
          );
          expect(
            find.descendant(
              of: demo,
              matching: find.byIcon(Icons.check_box_outline_blank),
            ),
            findsNWidgets(3),
          );
          await tester.pump(const Duration(seconds: 7));
          expect(tester.getRect(buy), start);
          await tester.ensureVisible(_key('premium-card-lifetime'));
          await tester.pumpAndSettle();
          await tester.tap(_key('premium-card-lifetime'));
          await tester.pumpAndSettle();
          expect(
            tester.getBottomLeft(account).dy,
            lessThan(tester.getTopLeft(_key('premium-buy-lifetime')).dy),
          );
          expect(_key('premium-terms-lifetime'), findsOneWidget);
          expect(_key('premium-terms-yearly'), findsNothing);
        },
      );
    }

    testWidgets(
      '$language at 320 × 568 at 2× text reaches help, plans and links',
      (tester) async {
        tester.platformDispatcher.textScaleFactorTestValue = 2;
        addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
        await pumpMore(
          tester,
          location: premiumPath,
          app: true,
          language: language,
          size: const Size(320, 568),
          theme: ThemeMode.dark,
          flags: {'public-api'},
        );
        Future<void> reach(String name) async {
          final target = _key(name);
          final scroll = find.descendant(
            of: _key('lifetime-screen'),
            matching: find.byType(Scrollable),
          );
          await tester.scrollUntilVisible(target, 160, scrollable: scroll);
          await tester.ensureVisible(target);
          await tester.pumpAndSettle();
        }

        Future<void> close() async {
          Navigator.of(tester.element(find.byType(AlertDialog))).pop();
          await tester.pumpAndSettle();
        }

        expect(find.byType(MarketPremiumDemo), findsOneWidget);
        await reach('premium-help');
        await tester.tap(_key('premium-help'));
        await tester.pumpAndSettle();
        await tester.ensureVisible(_key('premium-copy'));
        await tester.pumpAndSettle();
        expect(_key('premium-copy').hitTestable(), findsOneWidget);
        await tester.ensureVisible(_key('premium-api'));
        await tester.tap(_key('premium-api'));
        await tester.pumpAndSettle();
        expect(find.textContaining('Snacklist API'), findsOneWidget);
        await close();
        await reach('premium-card-yearly');
        expect(
          tester.getBottomLeft(_key('premium-card-yearly')).dy,
          lessThan(tester.getTopLeft(_key('premium-card-lifetime')).dy),
        );
        await reach('premium-details');
        await tester.tap(_key('premium-details'));
        await tester.pumpAndSettle();
        expect(find.byType(AlertDialog), findsOneWidget);
        await close();
        await tester.ensureVisible(_key('premium-card-monthly'));
        await tester.pumpAndSettle();
        await tester.tap(_key('premium-card-monthly'));
        await tester.pumpAndSettle();
        await reach('premium-buy-monthly');
        expect(_key('premium-buy-monthly').hitTestable(), findsOneWidget);
        await reach('premium-details');
        await tester.tap(_key('premium-details'));
        await tester.pumpAndSettle();
        expect(find.byType(AlertDialog), findsOneWidget);
        await close();
        await tester.ensureVisible(_key('premium-card-lifetime'));
        await tester.pumpAndSettle();
        await tester.tap(_key('premium-card-lifetime'));
        await tester.pumpAndSettle();
        expect(_key('premium-buy-lifetime'), findsOneWidget);
        await reach('premium-privacy');
        expect(_key('premium-privacy').hitTestable(), findsOneWidget);
      },
    );
  }

  testWidgets('reduced motion starts with the complete list and stays still', (
    tester,
  ) async {
    tester.platformDispatcher.accessibilityFeaturesTestValue =
        const FakeAccessibilityFeatures(disableAnimations: true);
    addTearDown(tester.platformDispatcher.clearAccessibilityFeaturesTestValue);
    await pumpMore(tester, location: premiumPath);
    final demo = find.byType(MarketPremiumDemo);
    final initial = tester.getRect(demo);
    expect(_key('premium-demo-play'), findsNothing);
    await tester.pump(const Duration(seconds: 5));
    expect(tester.getRect(demo), initial);
    expect(
      tester.widget<Text>(find.text('Mozzarella')).style?.decoration,
      isNull,
    );
    expect(
      find.descendant(
        of: demo,
        matching: find.byIcon(Icons.check_box_outline_blank),
      ),
      findsNWidgets(3),
    );
  });
}
