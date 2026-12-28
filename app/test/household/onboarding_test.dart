import 'dart:async';

import 'package:family_groceries/analytics/events.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/design/market_menu.dart';
import 'package:family_groceries/household/invite_repository.dart';
import 'package:family_groceries/purchases/premium_server.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:family_groceries/shell/router.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../purchases/fakes.dart';
import 'harness.dart';

String location(Onboarding o) =>
    o.router.routerDelegate.currentConfiguration.uri.toString();

Finder key(String k) => find.byKey(ValueKey(k));

const offline =
    'Keine Internetverbindung. Versuche es erneut, sobald du online bist.';

void main() {
  group('Step 1', () {
    testWidgets('create opens a new private list', (tester) async {
      final o = await pumpOnboarding(tester, location: '/');
      expect(location(o), '/welcome');
      expect(find.text('Willkommen bei Snacklist'), findsOneWidget);
      expect(find.text('Neue Liste'), findsOneWidget);
      expect(find.text('Mit Code beitreten'), findsOneWidget);
      await tapKey(tester, 'onboarding-join');
      expect(location(o), '/join');
      o.router.go('/welcome');
      await tester.pumpAndSettle();
      await tapKey(tester, 'onboarding-create');
      expect(location(o), newHouseholdPath);
    });

    testWidgets('in English', (tester) async {
      await pumpOnboarding(tester, location: '/', locale: const Locale('en'));
      expect(find.text('Welcome to Snacklist'), findsOneWidget);
      expect(find.text('New list'), findsOneWidget);
      expect(find.text('Join with a code'), findsOneWidget);
    });

    testWidgets('a pending invite skips it and opens the join screen', (
      tester,
    ) async {
      final o = await pumpOnboarding(
        tester,
        location: '/',
        pendingCode: 'ABCD2345',
      );
      expect(location(o), '/join/ABCD2345');
      expect(find.text('Familie Trost'), findsOneWidget);
    });
  });

  group('Step 2b: join', () {
    testWidgets('a link shows the household; Join joins by link', (
      tester,
    ) async {
      final o = await pumpOnboarding(tester, location: '/join/ABCD2345');
      expect(o.pending.code, 'ABCD2345');
      expect(find.text('Du bist zu dieser Liste eingeladen'), findsOneWidget);
      expect(find.text('Familie Trost'), findsOneWidget);
      expect(find.widgetWithText(TextField, 'ABCD2345'), findsOneWidget);
      await tapKey(tester, 'join-confirm');
      expect(o.session.joins, [('ABCD2345', JoinMethod.link)]);
      expect(location(o), '/');
    });

    testWidgets('a typed code is checked, then joined by code', (tester) async {
      final o = await pumpOnboarding(tester, location: '/join');
      await tester.enterText(key('invite-code'), 'abcd-2345');
      await tapKey(tester, 'invite-check');
      expect(o.invites.previews, ['ABCD2345']);
      expect(find.text('Familie Trost'), findsOneWidget);
      await tapKey(tester, 'join-confirm');
      expect(o.session.joins, [('ABCD2345', JoinMethod.code)]);
      expect(location(o), '/');
    });

    testWidgets('an edited link code is a typed code', (tester) async {
      final o = await pumpOnboarding(tester, location: '/join/ABCD2345');
      o.invites.households['WXYZ6789'] = 'Nachbarn';
      await tester.enterText(key('invite-code'), 'WXYZ6789');
      await tester.pump();
      // The preview went with the old code.
      expect(key('invite-household'), findsNothing);
      await tapKey(tester, 'invite-check');
      await tapKey(tester, 'join-confirm');
      expect(o.session.joins, [('WXYZ6789', JoinMethod.code)]);
    });

    testWidgets('an invalid code: one message, the code stays, the link '
        'is forgotten', (tester) async {
      final o = await pumpOnboarding(tester, location: '/join/ZZZZ2345');
      expect(
        find.text('Dieser Code ist ungültig oder abgelaufen.'),
        findsOneWidget,
      );
      expect(find.widgetWithText(TextField, 'ZZZZ2345'), findsOneWidget);
      expect(o.pending.code, isNull);
      expect(o.session.joins, isEmpty);
      // Retry with a good one.
      await tester.enterText(key('invite-code'), 'ABCD2345');
      await tapKey(tester, 'invite-check');
      expect(find.text('Familie Trost'), findsOneWidget);
    });

    testWidgets('the rate limit says so and keeps the code', (tester) async {
      final invites = FakeInvites()..next = HouseholdProblem.tooManyAttempts;
      await pumpOnboarding(
        tester,
        location: '/join/ABCD2345',
        invites: invites,
      );
      expect(
        find.text('Zu viele Versuche. Bitte später noch einmal.'),
        findsOneWidget,
      );
      expect(find.widgetWithText(TextField, 'ABCD2345'), findsOneWidget);
    });

    testWidgets('offline at the preview, then back: the retry works', (
      tester,
    ) async {
      final invites = FakeInvites()..next = HouseholdProblem.offline;
      final o = await pumpOnboarding(
        tester,
        location: '/join/ABCD2345',
        invites: invites,
      );
      expect(find.text(offline), findsOneWidget);
      expect(o.pending.code, 'ABCD2345', reason: 'offline is no answer');
      await tapKey(tester, 'invite-check');
      await tapKey(tester, 'join-confirm');
      expect(o.session.joins, [('ABCD2345', JoinMethod.link)]);
    });

    testWidgets('offline at the join keeps the preview; the retry joins once', (
      tester,
    ) async {
      final o = await pumpOnboarding(tester, location: '/join/ABCD2345');
      o.session.fail = HouseholdProblem.offline;
      await tapKey(tester, 'join-confirm');
      expect(find.text(offline), findsOneWidget);
      expect(find.text('Familie Trost'), findsOneWidget);
      await tapKey(tester, 'join-confirm');
      expect(o.session.joins, hasLength(2));
      expect(location(o), '/');
    });

    testWidgets('a double tap on Join joins once', (tester) async {
      final o = await pumpOnboarding(tester, location: '/join/ABCD2345');
      o.session.hold = Completer();
      await tester.tap(key('join-confirm'));
      await tester.pump();
      await tester.tap(key('join-confirm'), warnIfMissed: false);
      await tester.pump();
      o.session.hold!.complete();
      await tester.pumpAndSettle();
      expect(o.session.joins, hasLength(1));
    });

    testWidgets('an MCP authorization on the way survives the join', (
      tester,
    ) async {
      const next = '/oauth/consent?authorization_id=abc';
      final o = await pumpOnboarding(
        tester,
        location: '/join/ABCD2345?next=${Uri.encodeComponent(next)}',
      );
      await tapKey(tester, 'join-confirm');
      expect(location(o), next);
    });

    testWidgets('a typo after a link keeps the link pending', (tester) async {
      final o = await pumpOnboarding(tester, location: '/join/ABCD2345');
      await tester.enterText(key('invite-code'), 'ZZZZ2345');
      await tester.pump();
      await tapKey(tester, 'invite-check');
      expect(
        find.text('Dieser Code ist ungültig oder abgelaufen.'),
        findsOneWidget,
      );
      expect(o.pending.code, 'ABCD2345');
    });

    testWidgets('Cancel forgets the link and goes back to Step 1', (
      tester,
    ) async {
      final o = await pumpOnboarding(tester, location: '/join/ABCD2345');
      await tapKey(tester, 'join-cancel');
      expect(o.pending.code, isNull);
      expect(location(o), '/welcome');
    });

    testWidgets('in English', (tester) async {
      await pumpOnboarding(
        tester,
        location: '/join/ZZZZ2345',
        locale: const Locale('en'),
      );
      expect(find.text('This code is invalid or has expired.'), findsOneWidget);
      expect(find.text('Join with a code'), findsOneWidget);
    });
  });

  group('joining from a household adds it (job 169b)', () {
    const inHome = InHousehold('peter', home, [home]);

    testWidgets('a link shows no move warning; Join is the main answer', (
      tester,
    ) async {
      final o = await pumpOnboarding(
        tester,
        location: '/join/ABCD2345',
        session: inHome,
      );
      expect(find.text('Liste beitreten'), findsWidgets);
      expect(find.textContaining('verlässt'), findsNothing);
      expect(find.textContaining('gelöscht'), findsNothing);
      expect(
        find.widgetWithText(MarketButton, 'Liste beitreten'),
        findsOneWidget,
      );
      await tapKey(tester, 'join-confirm');
      expect(o.session.joins, [('ABCD2345', JoinMethod.link)]);
      expect(location(o), '/');
      final state = o.session.state as InHousehold;
      expect(state.household.id, 'other', reason: 'the joined one shows');
      expect([for (final h in state.households) h.id], ['home', 'other']);
    });

    testWidgets('Cancel moves nobody and answers the link', (tester) async {
      final o = await pumpOnboarding(
        tester,
        location: '/join/ABCD2345',
        session: inHome,
      );
      await tapKey(tester, 'join-cancel');
      expect(o.session.joins, isEmpty);
      expect(o.pending.code, isNull);
      expect(location(o), '/');
    });

    testWidgets("a link of one of the user's households shows it on the "
        'list (job 169b)', (tester) async {
      final invites = FakeInvites()..own.add('ABCD2345');
      final o = await pumpOnboarding(
        tester,
        location: '/join/ABCD2345',
        session: const InHousehold('peter', home, [
          home,
          Household(id: 'other', name: 'Familie Trost'),
        ]),
        invites: invites,
      );
      expect(location(o), '/');
      expect((o.session.state as InHousehold).household.id, 'other');
      expect(o.pending.code, isNull);
    });

    testWidgets('joining asks nothing about a yearly plan: nothing is left', (
      tester,
    ) async {
      final o = await pumpOnboarding(
        tester,
        location: '/join/ABCD2345',
        session: inHome,
        premium: FakePremiumServer(
          mine: const MyYearlyPlan(subscriber: true, renewing: true),
        ),
      );
      await tapKey(tester, 'join-confirm');
      expect(key('premium-billing-continues'), findsNothing);
      expect(o.session.joins, [('ABCD2345', JoinMethod.link)]);
    });

    testWidgets('in English', (tester) async {
      await pumpOnboarding(
        tester,
        location: '/join/ABCD2345',
        session: inHome,
        locale: const Locale('en'),
      );
      expect(find.text('Join list'), findsWidgets);
      expect(find.text('Cancel'), findsOneWidget);
    });
  });

  group('Snacklist Lifetime at the join (job 43)', () {
    const inHome = InHousehold('peter', home, [home]);
    FakeInvites says(JoinLifetime lifetime) =>
        FakeInvites()..lifetime['ABCD2345'] = lifetime;

    testWidgets('(a) the household has it: nothing to buy', (tester) async {
      await pumpOnboarding(
        tester,
        location: '/join/ABCD2345',
        invites: says(const JoinLifetime(targetUnlocked: true)),
      );
      expect(
        find.text(
          'Diese Liste hat eine frühere Freischaltung. Snacklist Premium '
          'selbst gilt für dein Konto.',
        ),
        findsOneWidget,
      );
      expect(
        key('join-refund-help'),
        findsNothing,
        reason: 'no recent purchase',
      );
      expect(key('join-lifetime-ends'), findsNothing);
    });

    testWidgets('(c) paid recently and it has it: the refund help', (
      tester,
    ) async {
      final o = await pumpOnboarding(
        tester,
        location: '/join/ABCD2345',
        session: inHome,
        invites: says(
          const JoinLifetime(targetUnlocked: true, recentPurchase: true),
        ),
      );
      expect(key('join-target-unlocked'), findsOneWidget);
      await tapKey(tester, 'join-refund-help');
      expect(key('refund-help'), findsOneWidget);
      expect(
        find.byWidgetPredicate(
          (w) => w is MarketMenuSheet && w.title == 'Kauf zurückfordern',
        ),
        findsOneWidget,
      );
      // Closing the help (back, or a drag on its handle) keeps the join where
      // it was.
      Navigator.of(tester.element(key('refund-help'))).pop();
      await tester.pumpAndSettle();
      expect(key('refund-help'), findsNothing);
      await tapKey(tester, 'join-confirm');
      expect(o.session.joins, [('ABCD2345', JoinMethod.link)]);
    });

    testWidgets('an account-Lifetime buyer is not asked to refund for a '
        "household's leftover unlock", (tester) async {
      await pumpOnboarding(
        tester,
        location: '/join/ABCD2345',
        session: inHome,
        entitlements: FakeEntitlementsSource(unlockedNow: true),
        invites: says(
          const JoinLifetime(targetUnlocked: true, recentPurchase: true),
        ),
      );
      expect(key('join-target-unlocked'), findsOneWidget);
      expect(key('join-refund-help'), findsNothing);
    });

    testWidgets("a beta account's Lifetime grant gets no refund link at the "
        'join', (tester) async {
      await pumpOnboarding(
        tester,
        location: '/join/ABCD2345',
        session: inHome,
        entitlements: FakeEntitlementsSource()
          ..userRows['peter'] = [lifetimeGrantRow],
        invites: says(
          const JoinLifetime(targetUnlocked: true, recentPurchase: true),
        ),
      );
      expect(key('join-target-unlocked'), findsOneWidget);
      expect(key('join-refund-help'), findsNothing);
    });

    testWidgets('a recent purchase alone links nothing', (tester) async {
      await pumpOnboarding(
        tester,
        location: '/join/ABCD2345',
        session: inHome,
        invites: says(const JoinLifetime(recentPurchase: true)),
      );
      expect(key('join-refund-help'), findsNothing);
      expect(key('join-target-unlocked'), findsNothing);
    });

    testWidgets('in English', (tester) async {
      await pumpOnboarding(
        tester,
        location: '/join/ABCD2345',
        session: inHome,
        locale: const Locale('en'),
        invites: says(
          const JoinLifetime(targetUnlocked: true, recentPurchase: true),
        ),
      );
      expect(
        find.text(
          'This list has an earlier unlock. '
          'Snacklist Premium itself applies to your account.',
        ),
        findsOneWidget,
      );
      await tester.scrollUntilVisible(
        key('join-confirm'),
        200,
        scrollable: find
            .descendant(
              of: key('join-screen'),
              matching: find.byType(Scrollable),
            )
            .first,
      );
      expect(
        find.text(
          'Bought Snacklist Lifetime recently? How to request a refund',
        ),
        findsOneWidget,
      );
    });
  });

  group('creating a private list', () {
    const inHome = InHousehold('peter', home, [home]);

    testWidgets('another list starts private and opens immediately', (
      tester,
    ) async {
      final o = await pumpOnboarding(
        tester,
        location: newHouseholdPath,
        session: inHome,
      );
      expect(find.text('Neue Liste'), findsOneWidget);
      await tester.enterText(key('household-name'), 'Ferienhaus');
      await tapKey(tester, 'skip-stores');
      expect(o.session.creates, [('Ferienhaus', '')]);
      expect(o.session.origins, [HouseholdOrigin.switcher]);
      expect(key('invite-partner-screen'), findsNothing);
      expect(location(o), '/');
      expect(o.onboarding.state, isNull);
    });

    testWidgets('an own store typed without the check is created too', (
      tester,
    ) async {
      final o = await pumpOnboarding(
        tester,
        location: newHouseholdPath,
        session: inHome,
      );
      await tester.enterText(key('household-name'), 'Ferienhaus');
      await tapKey(tester, 'onboarding-store-own');
      await tester.enterText(key('store-new-field'), 'Hofladen');
      await tapKey(tester, 'create-household');
      expect(o.session.creates, [('Ferienhaus', 'Hofladen')]);
    });

    for (final (locale, message) in [
      (const Locale('de'), 'Wähle einen Namen mit 1 bis 60 Zeichen.'),
      (const Locale('en'), 'Choose a name with 1 to 60 characters.'),
    ]) {
      testWidgets('an empty name says so once, under the field '
          '(${locale.languageCode})', (tester) async {
        final o = await pumpOnboarding(
          tester,
          location: newHouseholdPath,
          session: inHome,
          locale: locale,
        );
        await tapKey(tester, 'create-household');
        expect(o.session.creates, isEmpty);
        expect(find.text(message), findsOneWidget);
        expect(find.text(message).hitTestable(), findsOneWidget);
        expect(
          find.descendant(
            of: key('household-name'),
            matching: find.text(message),
          ),
          findsOneWidget,
        );
      });
    }

    testWidgets('with animations off an empty name goes back to the field '
        'and focuses it', (tester) async {
      tester.platformDispatcher.accessibilityFeaturesTestValue =
          const FakeAccessibilityFeatures(disableAnimations: true);
      addTearDown(
        tester.platformDispatcher.clearAccessibilityFeaturesTestValue,
      );
      await pumpOnboarding(tester, location: newHouseholdPath, session: inHome);
      await tapKey(tester, 'create-household');
      expect(tester.takeException(), isNull);
      const message = 'Wähle einen Namen mit 1 bis 60 Zeichen.';
      expect(find.text(message).hitTestable(), findsOneWidget);
      final field = tester.widget<TextField>(key('household-name'));
      expect(field.focusNode?.hasFocus, isTrue);
    });

    testWidgets('typing a name takes the error away', (tester) async {
      await pumpOnboarding(tester, location: newHouseholdPath, session: inHome);
      await tapKey(tester, 'create-household');
      const message = 'Wähle einen Namen mit 1 bis 60 Zeichen.';
      expect(find.text(message), findsOneWidget);
      await tester.enterText(key('household-name'), 'F');
      await tester.pump();
      expect(find.text(message), findsNothing);
    });

    testWidgets('offline at the create says so above the button', (
      tester,
    ) async {
      final o = await pumpOnboarding(
        tester,
        location: newHouseholdPath,
        session: inHome,
      );
      await tester.enterText(key('household-name'), 'Ferienhaus');
      o.session.fail = HouseholdProblem.offline;
      await tapKey(tester, 'create-household');
      expect(find.text(offline), findsOneWidget);
      expect(key('create-problem'), findsOneWidget);
      expect(location(o), newHouseholdPath);
    });
  });
}
