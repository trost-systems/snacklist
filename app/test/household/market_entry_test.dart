import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/design/market_confirm.dart';
import 'package:family_groceries/design/pointy_hex.dart';
import 'package:family_groceries/onboarding/draft.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../design/market_fixture.dart';
import '../settings/fake_account.dart';
import 'harness.dart';

void main() {
  for (final language in ['de', 'en']) {
    for (final width in [320.0, 358.0]) {
      for (final scale in [1.0, 2.0]) {
        testWidgets('Market waiting $language $width $scale', (tester) async {
          final flags = Flags(forced: {...marketFlags, independentListsFlag});
          addTearDown(flags.close);
          await pumpOnboarding(
            tester,
            location: '/welcome/waiting',
            flags: flags,
            locale: Locale(language),
            session: const NeedsHousehold(
              'peter',
              independent: true,
              requests: [
                JoinRequest(
                  id: 'r1',
                  householdId: 'club',
                  householdName: 'Sommerfest',
                ),
              ],
            ),
          );
          tester.view.physicalSize = Size(width, 700);
          tester.platformDispatcher.textScaleFactorTestValue = scale;
          addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
          await tester.pumpAndSettle();
          await tester.scrollUntilVisible(
            find.byKey(const ValueKey('join-request-go-on')),
            200,
            scrollable: find.byType(Scrollable).first,
          );
          expect(
            find.byKey(const ValueKey('join-request-go-on')),
            findsOneWidget,
          );
          expect(find.byType(MarketButton), findsOneWidget);
          expect(find.byType(MarketMark, skipOffstage: false), findsOneWidget);
          expect(find.byType(PointyHex, skipOffstage: false), findsNothing);
          expect(tester.takeException(), isNull);
        });
      }
    }
  }

  testWidgets('Market onboarding exit uses MarketDecision', (tester) async {
    final flags = Flags(forced: {...marketFlags, independentListsFlag});
    addTearDown(flags.close);
    await pumpOnboarding(
      tester,
      location: '/',
      flags: flags,
      session: const SignedOut(),
      draft: const OnboardingDraft(step: OnboardingStep.stores),
    );
    await tapKey(tester, 'onboarding-exit');
    expect(find.byType(MarketDecision), findsOneWidget);
    expect(find.byType(AlertDialog), findsNothing);
    expect(find.byKey(const ValueKey('onboarding-exit-stay')), findsOneWidget);
    expect(
      find.byKey(const ValueKey('onboarding-exit-sign-in')),
      findsOneWidget,
    );
    expect(
      find.byKey(const ValueKey('onboarding-exit-discard')),
      findsOneWidget,
    );
    await tapKey(tester, 'onboarding-exit-stay');
    expect(find.byType(MarketDecision), findsNothing);
  });

  testWidgets('Market welcome delete uses MarketDecision and list wording', (
    tester,
  ) async {
    final flags = Flags(forced: {...marketFlags, independentListsFlag});
    addTearDown(flags.close);
    await pumpOnboarding(
      tester,
      location: '/welcome',
      flags: flags,
      session: const NeedsHousehold('peter', independent: true),
      account: FakeAccountRepository()..fateResult = const [],
    );
    await tester.scrollUntilVisible(
      find.byKey(const ValueKey('account-delete')),
      200,
    );
    await tapKey(tester, 'account-delete');
    expect(find.byType(MarketDecision), findsOneWidget);
    expect(find.byType(AlertDialog), findsNothing);
    expect(
      find.text('Du bist auf keiner Liste, geteilte Daten gibt es nicht.'),
      findsOneWidget,
    );
    expect(
      find.text('Du bist in keinem Haushalt, geteilte Daten gibt es nicht.'),
      findsNothing,
    );
  });
}
