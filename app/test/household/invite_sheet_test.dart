import 'dart:async';
import 'dart:convert';

import 'package:family_groceries/household/invite_repository.dart';
import 'package:family_groceries/household/invite_share.dart';
import 'package:family_groceries/household/invite_sheet.dart';
import 'package:family_groceries/household/invites_cubit.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'harness.dart';

Finder _key(String k) => find.byKey(ValueKey(k));

Household _home({
  HouseholdRole role = HouseholdRole.member,
  bool premium = false,
}) => Household(
  id: 'home',
  listId: 'weekly',
  name: 'Zuhause',
  isDefault: true,
  memberCount: 3,
  role: role,
  premium: premium,
);

/// Open the list's invitation panel directly.
Future<Onboarding> _openSheet(
  WidgetTester tester,
  Household household, {
  FakeInvites? invites,
  Locale locale = const Locale('de'),
}) async {
  final o = await pumpOnboarding(
    tester,
    location: '/',
    listBuilder: (_) => Scaffold(
      body: InviteSheet(household: household, origin: InviteContext.switcher),
    ),
    session: InHousehold('peter', household, [household]),
    invites: invites,
    locale: locale,
  );
  expect(_key('invite-sheet'), findsOneWidget);
  return o;
}

/// A group link of Zuhause, made before the sheet opens, [used] joined.
FakeInvites _withGroupLink({int used = 0, List<InviteJoin> joins = const []}) {
  final invites = FakeInvites();
  const id = 'group-1';
  invites.created.add(
    Invite(
      id: id,
      code: 'GRUP2345',
      expiresAt: DateTime.utc(2026, 12, 8, 9, 30),
      kind: InviteKind.group,
      maxUses: 50,
      useCount: used,
    ),
  );
  invites.joinLists[id] = [...joins];
  return invites;
}

final _anna = InviteJoin(
  userId: 'anna',
  displayName: 'Anna',
  joinedAt: DateTime.utc(2026, 11, 8, 10),
);

Future<void> _scrollTo(WidgetTester tester, String key) =>
    scrollTo(tester, _key(key));

void main() {
  test('create restores a cleared error only on Premium denial', () async {
    final invites = FakeInvites()..next = HouseholdProblem.offline;
    final cubit = InvitesCubit(invites, 'home', load: false);
    addTearDown(cubit.close);
    await cubit.create();
    expect(cubit.state.problem, HouseholdProblem.offline);

    invites.next = HouseholdProblem.sharingPremiumRequired;
    final denied = cubit.create();
    expect(cubit.state.problem, isNull);
    await expectLater(denied, throwsA(isA<HouseholdError>()));
    expect(cubit.state.problem, HouseholdProblem.offline);

    final retry = cubit.create();
    expect(cubit.state.busy, isTrue);
    expect(cubit.state.problem, isNull);
    await retry;
    expect(cubit.state.problem, isNull);
  });

  testWidgets('the picker warns about the shared list', (tester) async {
    const home = Household(
      id: 'home',
      name: 'Hütte',
      isDefault: true,
      role: HouseholdRole.owner,
      listId: 'hut',
    );
    final o = await _openSheet(tester, home);
    expect(_key('list-sharing-warning'), findsOneWidget);
    expect(find.text('Hütte'), findsWidgets);
    expect(_key('invite-group'), findsNothing);
    await tapKey(tester, 'invite-new');
    expect(o.sharer.shared.single, contains('Hütte'));
    expect(o.sharer.shared.single, isNot(contains('Zuhause')));
  });

  testWidgets('a list never offers a new group link', (tester) async {
    await _openSheet(tester, _home(role: HouseholdRole.admin));
    expect(_key('invite-group-create'), findsNothing);
    expect(_key('invite-new'), findsOneWidget);
  });
  testWidgets('an active link: uses, who joined, within seconds of a join', (
    tester,
  ) async {
    final invites = _withGroupLink(used: 12, joins: [_anna]);
    await _openSheet(
      tester,
      _home(role: HouseholdRole.owner),
      invites: invites,
    );
    await _scrollTo(tester, 'invite-group-uses');
    expect(find.text('12 von 50 beigetreten'), findsOneWidget);
    await _scrollTo(tester, 'invite-joins');
    expect(find.text('Anna'), findsOneWidget);
    expect(find.text('am 8. Nov.'), findsOneWidget);
    invites.joinLists['group-1']!.add(
      InviteJoin(
        userId: 'ben',
        displayName: 'Ben',
        joinedAt: DateTime.utc(2026, 11, 9, 10),
      ),
    );
    final link = invites.created.single;
    invites.created[0] = Invite(
      id: link.id,
      code: link.code,
      expiresAt: link.expiresAt,
      kind: link.kind,
      maxUses: link.maxUses,
      useCount: 13,
    );
    await tester.pump(InvitesCubit.livePeriod);
    await tester.pumpAndSettle();
    expect(find.text('Ben'), findsOneWidget);
    await _scrollTo(tester, 'invite-group-uses');
    expect(find.text('13 von 50 beigetreten'), findsOneWidget);
  });

  testWidgets('copying the group link counts as kind group', (tester) async {
    final o = await _openSheet(
      tester,
      _home(role: HouseholdRole.owner),
      invites: _withGroupLink(),
    );
    await _scrollTo(tester, 'invite-group-copy-code');
    await tapKey(tester, 'invite-group-copy-code');
    expect(o.sharer.copied, ['GRUP2345']);
    final events = await sentEvents(tester, o);
    expect(events.map((e) => e['event']), ['invite_sent', 'list_shared']);
    expect(
      events.first['properties'],
      allOf(
        containsPair('channel', 'copy_code'),
        containsPair('context', 'switcher'),
        containsPair('kind', 'group'),
      ),
    );
    expect(jsonEncode(events), isNot(contains('GRUP2345')));
  });

  testWidgets('full group links cannot be renewed', (tester) async {
    await _openSheet(
      tester,
      _home(role: HouseholdRole.owner),
      invites: _withGroupLink(used: 50),
    );
    expect(_key('invite-group-create'), findsNothing);
    expect(_key('invite-group-renew'), findsNothing);
  });
  testWidgets('one poll at a time: a slow answer is not asked again', (
    tester,
  ) async {
    final invites = _withGroupLink();
    await _openSheet(
      tester,
      _home(role: HouseholdRole.admin),
      invites: invites,
    );
    final slow = invites.slowLoads = Completer<void>();
    final loads = invites.loads;
    await tester.pump(InvitesCubit.livePeriod * 4);
    expect(invites.loads, loads + 1);
    slow.complete();
    await tester.pump();
    await tester.pump(InvitesCubit.livePeriod);
    expect(invites.loads, loads + 2);
  });

  testWidgets('in English', (tester) async {
    await _openSheet(
      tester,
      _home(role: HouseholdRole.owner, premium: true),
      invites: _withGroupLink(used: 12),
      locale: const Locale('en'),
    );
    expect(find.text('Zuhause'), findsWidgets);
    expect(
      find.textContaining('Your other lists stay private.'),
      findsOneWidget,
    );
    expect(
      find.text('Premium covers everyone in the household.'),
      findsNothing,
    );
    await _scrollTo(tester, 'invite-group-uses');
    expect(find.text('12 of 50 joined'), findsOneWidget);
  });
}
