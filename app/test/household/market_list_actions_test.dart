import 'dart:async';

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/design/market_confirm.dart';
import 'package:family_groceries/household/switcher_sheet.dart';
import 'package:family_groceries/list/list_screen.dart';
import 'package:family_groceries/list/model.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../design/market_fixture.dart';
import 'switcher_harness.dart';

const home = Household(
  id: 'home',
  listId: 'weekly',
  name: 'Groceries',
  role: HouseholdRole.owner,
  memberCount: 2,
);
Finder key(String name) => find.byKey(ValueKey(name));

Future<SwitcherFixture> open(WidgetTester tester, {double scale = 1}) async {
  final fixture = await pumpSwitcher(
    tester,
    households: [home],
    homeLists: const [
      HouseholdList(id: 'weekly', name: 'Groceries', position: 0),
    ],
    clubLists: const [],
    flags: {...marketFlags, listDeclutterFlag, independentListsFlag},
    size: const Size(320, 700),
    textScale: scale,
  );
  unawaited(
    showSwitcherSheet(
      tester.element(find.byType(ListScreen)),
      initial: const HouseholdListsPage('home'),
    ),
  );
  await tester.pumpAndSettle();
  return fixture;
}

Future<void> tap(WidgetTester tester, String name) async {
  await tester.ensureVisible(key(name));
  await tester.pumpAndSettle();
  await tester.tap(key(name));
  await tester.pumpAndSettle();
}

void main() {
  testWidgets('rename uses a Market form and validates', (tester) async {
    await open(tester, scale: 2);
    await tap(tester, 'switcher-rename');
    expect(find.byType(MarketDecision), findsOneWidget);
    await tester.enterText(key('household-rename-field'), '');
    await tap(tester, 'household-rename-save');
    expect(key('household-rename-dialog'), findsOneWidget);
    await tester.enterText(key('household-rename-field'), 'Fresh list');
    await tester.testTextInput.receiveAction(TextInputAction.done);
    await tester.pumpAndSettle();
    expect(key('household-rename-dialog'), findsNothing);
  });
  testWidgets('leave shows a destructive Market decision and can cancel', (
    tester,
  ) async {
    await open(tester);
    await tester.scrollUntilVisible(
      key('switcher-leave'),
      250,
      scrollable: find.byType(Scrollable).last,
    );
    await tap(tester, 'switcher-leave');
    expect(find.byType(MarketDecision), findsOneWidget);
    await tap(tester, 'household-leave-cancel');
    expect(key('household-leave-dialog'), findsNothing);
  });
  testWidgets('removing a member asks for confirmation', (tester) async {
    await open(tester);
    await tap(tester, 'member-actions-lea');
    await tap(tester, 'member-remove');
    expect(find.byType(MarketDecision), findsOneWidget);
    await tap(tester, 'market-cancel');
    expect(key('member-remove-dialog'), findsNothing);
  });
  testWidgets('confirmed removal changes only the chosen member', (
    tester,
  ) async {
    final fixture = await open(tester);
    await tap(tester, 'member-actions-lea');
    await tap(tester, 'member-remove');
    await tap(tester, 'member-remove-confirm');
    expect(fixture.invites.removed, [('home', 'lea')]);
  });
  testWidgets('role changes retain their existing action', (tester) async {
    final fixture = await open(tester);
    await tap(tester, 'member-actions-lea');
    await tap(tester, 'member-makeAdmin');
    expect(fixture.invites.roles, [('home', 'lea', HouseholdRole.admin)]);
  });
}
