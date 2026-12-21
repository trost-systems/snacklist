import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../design/market_fixture.dart';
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
          expect(tester.takeException(), isNull);
        });
      }
    }
  }
}
