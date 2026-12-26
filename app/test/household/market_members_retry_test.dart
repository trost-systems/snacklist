import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/household/invite_repository.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:family_groceries/shell/router.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mocktail/mocktail.dart';

import '../more/more_harness.dart';
import 'harness.dart';

class _FailFirstMembers() extends FakeInvites {
  var calls = 0;

  @override
  Future<List<HouseholdMember>> members(String householdId) async {
    calls++;
    if (calls == 1) {
      throw StateError('offline');
    }
    return const [HouseholdMember(userId: 'peter', displayName: 'Peter')];
  }
}

void main() {
  setUpAll(fakeSupabase);

  testWidgets('independent list retries failed members at 200%', (
    tester,
  ) async {
    tester.platformDispatcher.textScaleFactorTestValue = 2;
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    const list = Household(
      id: 'home',
      name: 'Einkauf',
      listId: 'main',
      isDefault: true,
    );
    final invites = _FailFirstMembers();
    final app = await pumpMore(
      tester,
      location: listPath,
      app: true,
      size: const Size(320, 568),
      invites: invites,
      initial: const InHousehold('peter', list, [list]),
      flags: {
        independentListsFlag,
        marketQuickAddFlag,
        addFeedbackListFlag,
        addSheetCompactFlag,
        addAe2ListPeeksFlag,
        addMatchRowsFlag,
      },
    );
    when(app.session.listOffers).thenAnswer((_) async => []);
    await tester.tap(find.byKey(const ValueKey('list-switcher')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const ValueKey('manage-list-main')));
    await tester.pumpAndSettle();
    expect(
      find.byKey(const ValueKey('household-members-failed')),
      findsOneWidget,
    );
    final retry = find.byKey(const ValueKey('household-members-retry'));
    await tester.ensureVisible(retry);
    await tester.pumpAndSettle();
    await tester.tap(retry);
    await tester.pumpAndSettle();
    expect(invites.calls, 2);
    expect(
      find.byKey(const ValueKey('household-members-failed')),
      findsNothing,
    );
    final member = find.byKey(
      const ValueKey('member-peter'),
      skipOffstage: false,
    );
    await tester.ensureVisible(member);
    await tester.pumpAndSettle();
    expect(member.hitTestable(), findsOneWidget);
    expect(find.textContaining('Peter', skipOffstage: false), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
