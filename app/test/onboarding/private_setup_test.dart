import 'dart:async';

import 'package:family_groceries/household/invite_repository.dart';
import 'package:family_groceries/onboarding/draft.dart';
import 'package:family_groceries/onboarding/onboarding_cubit.dart';
import 'package:family_groceries/session/new_store.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show User;

import '../household/harness.dart';
import '../session/fake_auth.dart';
import '../session/fake_households.dart';

const _home = Household(
  id: 'home',
  name: 'Shopping',
  listId: 'shopping',
  role: HouseholdRole.owner,
);
const _joined = InHousehold('peter', _home, [_home]);

/// The create succeeded. A concurrent access refresh superseded its read
/// and has not delivered the new membership yet.
class _Overlap() extends TestSession {
  this : super(const NeedsHousehold('peter'));

  final requests = <String?>[];
  Session? afterCreate;
  Session? afterRefresh = _joined;

  @override
  Future<String> createShoppingList(
    String name, {
    List<NewStore> stores = const [],
    String? kind,
    HouseholdOrigin from = HouseholdOrigin.onboarding,
    String? requestId,
  }) async {
    requests.add(requestId);
    if (afterCreate case final next?) {
      emit(next);
    }
    return _home.id;
  }

  @override
  Future<void> refresh({String? show}) async {
    refreshes++;
    if (afterRefresh case final next?) {
      emit(next);
    }
  }
}

void main() {
  const item = DraftItem(id: 'original', text: 'Toothpaste');
  const draft = OnboardingDraft(
    step: OnboardingStep.setup,
    privateList: true,
    items: [item],
  );
  late _Overlap session;
  late OnboardingCubit onboarding;
  late FakeOnboardingBackend backend;

  setUp(() {
    session = _Overlap();
    onboarding = OnboardingCubit(MemoryOnboardingStore(), initial: draft);
    backend = FakeOnboardingBackend();
    addTearDown(session.close);
    addTearDown(onboarding.close);
  });

  Future<void> finish({bool preview = true}) => onboarding.setUp(
    session,
    backend,
    defaultName: 'Shopping',
    firstTrip: preview,
  );

  testWidgets('overlapping access updates do not interrupt the first list', (
    tester,
  ) async {
    final auth = FakeAuth()
      ..user = const User(
        id: 'peter',
        appMetadata: {},
        userMetadata: {},
        aud: 'authenticated',
        createdAt: '2026-12-29T00:00:00Z',
      );
    addTearDown(auth.close);
    final server = FakeHouseholds(auth)..nextIds.add('home');
    late void Function() accessChanged;
    final live = SessionCubit(
      server,
      MemorySessionCache(),
      watchListAccess: (_, refresh) {
        accessChanged = refresh;
        return () async {};
      },
    );
    addTearDown(live.close);
    await live.refresh();
    expect(live.state, isA<NeedsHousehold>());

    final created = server.holdReads = Completer<void>();
    final setup = onboarding.setUp(live, backend, defaultName: 'Shopping');
    await tester.pump();
    // Both the subscription and the access change can supersede a read.
    final subscribed = server.holdReads = Completer<void>();
    accessChanged();
    await tester.pump();
    created.complete();
    await tester.pump();
    final newest = server.holdReads = Completer<void>();
    accessChanged();
    await tester.pump();
    subscribed.complete();
    await tester.pump();
    expect(backend.items, isEmpty);
    newest.complete();
    await tester.pump();
    await setup;
    expect(server.memberships['peter'], ['home']);
    expect(backend.items, {
      'home': [item],
    });
    expect(onboarding.state, isNull);
  });

  for (final preview in [true, false]) {
    test(
      'a passed membership read keeps the first item, preview $preview',
      () async {
        await finish(preview: preview);
        expect(session.refreshes, 1);
        expect(session.requests.single, isNotNull);
        expect(backend.items, {
          'home': [item],
        });
        expect(onboarding.state, isNull);
        expect(onboarding.firstTrip?.listId, preview ? 'shopping' : null);
        expect(onboarding.offerPaywall, !preview);
      },
    );
  }

  test('if the list is still missing, retry with the original ids', () async {
    session.afterRefresh = null;
    await expectLater(finish(), throwsA(isA<HouseholdError>()));
    expect(session.refreshes, 1);
    expect(backend.items, isEmpty);
    expect(onboarding.state?.items.single, item);
    expect(onboarding.firstTrip, isNull);
    final request = onboarding.state?.requestId;
    expect(request, isNotNull);
    session.afterCreate = _joined;
    await finish();
    expect(session.requests, [request, request]);
    expect(session.refreshes, 1);
    expect(backend.items, {
      'home': [item],
    });
  });

  for (final when in ['create', 'refresh']) {
    test('a sign-in change during $when never transfers a draft', () async {
      const replacement = InHousehold('someone-else', _home, [_home]);
      if (when == 'create') {
        session.afterCreate = replacement;
      } else {
        session.afterRefresh = replacement;
      }
      await finish();
      expect(session.refreshes, when == 'create' ? 0 : 1);
      expect(backend.items, isEmpty);
      expect(onboarding.firstTrip, isNull);
      expect(onboarding.offerPaywall, isFalse);
      expect(onboarding.state?.userId, isNull);
    });
  }
}
