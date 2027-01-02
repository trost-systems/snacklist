import 'dart:convert';

import 'package:family_groceries/analytics/events.dart';
import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/analytics/install_signals.dart';
import 'package:family_groceries/analytics/onboarding_answers.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/onboarding/draft.dart';
import 'package:family_groceries/onboarding/onboarding_cubit.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:family_groceries/shell/router.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../household/harness.dart';
import '../settings/shopping_reminders_test.dart'
    show FakeReminderPush, FakeRemindersServer;

Future<void> _tap(WidgetTester tester, String label) async {
  final finder = find.text(label);
  await tester.ensureVisible(finder);
  await tester.pumpAndSettle();
  await tester.tap(finder);
  await tester.pumpAndSettle();
}

Future<Onboarding> _start(
  WidgetTester tester,
  FakeReminderPush push,
  FakeRemindersServer server, {
  OnboardingDraft? draft,
  Session session = const SignedOut(),
  bool enabled = true,
  bool pushConfigured = true,
  Locale locale = const Locale('en'),
}) async {
  final flags = Flags(forced: {if (enabled) obR2Flag, shoppingRemindersFlag});
  addTearDown(flags.close);
  final o = await pumpOnboarding(
    tester,
    location: startPath,
    locale: locale,
    draft: draft,
    session: session,
    flags: flags,
    reminders: pushConfigured ? push.service(server) : null,
  );
  o.analytics.installSignals = const InstallSignals(testFlight: true);
  return o;
}

void main() {
  testWidgets('off retains legacy steps and JSON', (tester) async {
    final o = await _start(
      tester,
      FakeReminderPush(),
      FakeRemindersServer(),
      enabled: false,
    );
    await tapKey(tester, 'start-go');
    expect(o.onboarding.state!.r2, isNull);
    expect(o.onboarding.state!.toJson(), isNot(contains('r2')));
  });
  testWidgets('withdrawal stays available on Start with the pilot off', (
    tester,
  ) async {
    final o = await _start(
      tester,
      FakeReminderPush(),
      FakeRemindersServer(),
      enabled: false,
    );
    final answers = o.onboarding.answers;
    await answers.decide(
      accept: true,
      guest: true,
      shopper: Shopper.alone,
      method: null,
    );
    await tester.pumpAndSettle();
    await _tap(tester, 'Withdraw onboarding answer consent');
    expect(answers.granted, isFalse);
    expect(find.text('Withdraw onboarding answer consent'), findsNothing);
  });
  testWidgets('Weiter stays above the keyboard with large German text', (
    tester,
  ) async {
    final o = await _start(
      tester,
      FakeReminderPush(),
      FakeRemindersServer(),
      locale: const Locale('de'),
    );
    await tapKey(tester, 'start-go');
    tester.view.physicalSize = const Size(320, 568);
    tester.platformDispatcher.textScaleFactorTestValue = 2;
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    await tester.enterText(
      find.byType(TextField),
      'Milch, Eier, Brot, Butter, Äpfel',
    );
    tester.view.viewInsets = const FakeViewPadding(bottom: 270);
    await tester.pumpAndSettle();
    final next = find.ancestor(
      of: find.text('Weiter'),
      matching: find.byType(MarketButton),
    );
    expect(tester.getBottomLeft(next).dy, lessThanOrEqualTo(568 - 270));
    await tester.tap(next);
    await tester.pump();
    expect(o.onboarding.state!.r2, R2Step.partner);
  });

  testWidgets('guest saves the reminder draft without a push service', (
    tester,
  ) async {
    final o = await _start(
      tester,
      FakeReminderPush(),
      FakeRemindersServer(),
      pushConfigured: false,
      draft: const OnboardingDraft(
        step: OnboardingStep.account,
        r2: R2Step.consent,
      ),
    );
    await _tap(tester, 'Decline');
    await _tap(tester, 'Choose day and time');
    await tapKey(tester, 'reminder-day-6');
    await tapKey(tester, 'reminder-save');
    await o.onboarding.saved;
    final restored = await OnboardingCubit.load(o.onboardingStore);
    addTearDown(restored.close);
    expect(restored.state!.reminder, (weekday: 6, offset: -1, minute: 1140));
    expect(restored.state!.r2, R2Step.list);
  });

  for (final choice in ['Just me', 'Shop together', 'We take turns']) {
    testWidgets(
      '$choice sees setup, paywall, consent, reminder and guest list',
      (tester) async {
        final push = FakeReminderPush();
        final o = await _start(tester, push, FakeRemindersServer());
        await tapKey(tester, 'start-go');
        expect(find.text('e.g. 6 eggs, milk, bread'), findsOneWidget);
        await _tap(tester, 'Continue');
        await _tap(tester, choice);
        await tester.tap(find.text('Decide later'));
        await tester.pump();
        expect(o.onboarding.state!.r2, R2Step.labor);
        await tester.runAsync(() => o.onboarding.saved);
        await tester.pumpAndSettle();
        await tester.pump();
        expect(o.onboarding.state!.r2, R2Step.paywall);
        Finder action(String label) => find.ancestor(
          of: find.text(label),
          matching: find.byType(MarketButton),
        );
        final close = action('Close');
        final buy = action('Sign in to buy Premium');
        expect(close.hitTestable(), findsOneWidget);
        expect(tester.getSize(close).width, tester.getSize(buy).width);
        for (final target in [close, buy]) {
          expect(tester.widget<MarketButton>(target).role, MarketRole.primary);
          expect(tester.getSize(target).height, greaterThanOrEqualTo(44));
        }
        expect(find.text('Accept'), findsNothing);
        await _tap(tester, choice == 'Just me' ? 'Close' : 'Continue free');
        expect(o.onboarding.state!.r2, R2Step.consent);
        await _tap(tester, 'Decline');
        expect(o.onboarding.state!.r2, R2Step.reminder);
        await _tap(tester, 'Skip');
        expect(o.onboarding.state!.r2, R2Step.list);
        expect(o.onboarding.state!.items, isEmpty);
        expect(o.onboarding.state!.reminder, isNull);
        expect(push.calls, isEmpty);
        expect(o.onboarding.answers.granted, isFalse);
        await _tap(tester, 'Share a live list');
        expect(find.text('To share, create an account'), findsOneWidget);
      },
    );
  }

  testWidgets(
    'Market picker saves guest choice without permission, then migrates once',
    (tester) async {
      final push = FakeReminderPush();
      final server = FakeRemindersServer();
      final o = await _start(
        tester,
        push,
        server,
        draft: const OnboardingDraft(
          step: OnboardingStep.account,
          r2: R2Step.reminder,
          requestId: 'request',
          items: [DraftItem(id: 'milk', text: 'Milk')],
        ),
      );
      await _tap(tester, 'Choose day and time');
      await tapKey(tester, 'reminder-day-6');
      await tapKey(tester, 'reminder-save');
      expect(push.calls, isEmpty);
      expect(find.textContaining('Choice saved.'), findsOneWidget);
      await o.onboarding.saved;
      final restored = await OnboardingCubit.load(o.onboardingStore);
      addTearDown(restored.close);
      expect(restored.state!.reminder, (weekday: 6, offset: -1, minute: 1140));
      expect(restored.state!.items.single.text, 'Milk');
      await _tap(tester, 'Use a second device');
      await _tap(tester, 'Sign in');
      expect(find.text('LOGIN'), findsOneWidget);
      o.session.emit(const NeedsHousehold('peter'));
      await tester.pumpAndSettle();
      expect(server.rows.single.slot.weekday, 6);
      expect(push.calls, ['optIn']);
      expect(o.backend.items['home']!.single.id, 'milk');
      expect(o.onboarding.state, isNull);
    },
  );

  for (final allowed in [true, false]) {
    testWidgets(
      'signed-in reminder uses existing permission path allowed=$allowed',
      (tester) async {
        final push = FakeReminderPush()..allowed = allowed;
        final server = FakeRemindersServer();
        const home = Household(
          id: 'home',
          name: 'Home',
          role: HouseholdRole.owner,
        );
        final o = await _start(
          tester,
          push,
          server,
          session: const InHousehold('peter', home, [home]),
          draft: const OnboardingDraft(
            step: OnboardingStep.account,
            r2: R2Step.reminder,
            userId: 'peter',
            householdId: 'home',
            imported: true,
          ),
        );
        await _tap(tester, 'Choose day and time');
        await tapKey(tester, 'reminder-day-5');
        expect(push.calls, isEmpty);
        await tapKey(tester, 'reminder-save');
        expect(push.calls, ['optIn']);
        expect(server.rows.length, allowed ? 1 : 0);
        if (!allowed) {
          await _tap(tester, 'Skip');
        }
        expect(o.onboarding.state, isNull);
      },
    );
  }

  testWidgets('guest purchase gates checkout and returns to live plans', (
    tester,
  ) async {
    final o = await _start(
      tester,
      FakeReminderPush(),
      FakeRemindersServer(),
      draft: const OnboardingDraft(
        step: OnboardingStep.account,
        r2: R2Step.paywall,
        requestId: 'request',
      ),
    );
    await _tap(tester, 'Sign in to buy Premium');
    await _tap(tester, 'Sign in');
    expect(find.text('LOGIN'), findsOneWidget);
    o.session.emit(const NeedsHousehold('peter'));
    await tester.pumpAndSettle();
    expect(find.text('Close'), findsOneWidget);
    await scrollTo(tester, find.byKey(const ValueKey('premium-buy-yearly')));
    expect(find.byKey(const ValueKey('premium-terms-yearly')), findsOneWidget);
    await _tap(tester, 'Close');
    expect(o.onboarding.state!.r2, R2Step.consent);
  });

  testWidgets(
    'text preview needs no account and answers are not in the draft',
    (tester) async {
      final o = await _start(tester, FakeReminderPush(), FakeRemindersServer());
      await tapKey(tester, 'start-go');
      await tester.enterText(
        find.byType(TextField),
        '• Milk, bread\n- eggs; Milk',
      );
      await _tap(tester, 'Continue');
      await _tap(tester, 'We take turns');
      await _tap(tester, 'Share as text');
      expect(o.onboarding.state!.items.map((i) => i.text), [
        'Milk',
        'bread',
        'eggs',
      ]);
      expect(o.onboarding.state!.r2, R2Step.text);
      await tester.runAsync(() => o.onboarding.saved);
      expect(o.onboardingStore.json, isNot(contains('turns')));
      expect(o.onboardingStore.json, isNot(contains('pasted')));
      expect(o.session.state, isA<SignedOut>());
    },
  );

  test('both locales exclude unsupported claims', () {
    for (final locale in const [Locale('de'), Locale('en')]) {
      final t = lookupAppLocalizations(locale);
      expect(
        t.r2Hint,
        locale.languageCode == 'de'
            ? 'z. B. 6 Eier, Milch, Brot'
            : 'e.g. 6 eggs, milk, bread',
      );
      for (final value in [
        t.r2Guest,
        t.r2Pending,
        t.r2Setup,
        t.r2Entry,
        t.r2Handoff,
        t.r2Account,
        t.r2Device,
      ]) {
        expect(value, isNot(contains('only on this device')));
        expect(value, isNot(contains('nur auf diesem Gerät')));
      }
    }
  });

  test('retry preserves IDs and owner', () async {
    final store = MemoryOnboardingStore();
    final session = TestSession(const NeedsHousehold('peter'));
    final backend = FakeOnboardingBackend();
    final first = OnboardingCubit(store)
      ..startR2()
      ..addItem('Milk')
      ..requestAccount(AccountPurpose.device)
      ..sessionChanged(session.state);
    await first.saved;
    final checkpoint = store.json;
    await first.setUp(session, backend, defaultName: 'Shopping');
    await first.close();
    store.json = checkpoint;
    final restored = await OnboardingCubit.load(store);
    final other = TestSession(const NeedsHousehold('other'));
    restored.sessionChanged(other.state);
    await restored.setUp(other, backend, defaultName: 'Shopping');
    expect(other.creates, isEmpty);
    await restored.setUp(session, backend, defaultName: 'Shopping');
    expect(session.creates, hasLength(1));
    expect(backend.items['home'], hasLength(1));
    expect(restored.state!.imported, isTrue);
    await restored.close();
    await other.close();
    await session.close();
  });

  test('consent limits codes and linking to one later account', () async {
    final sent = <(String?, Map<String, Object>)>[];
    final answers = OnboardingAnswers(
      null,
      send: (event, props) async => sent.add((event, props)),
    );
    addTearDown(answers.dispose);
    Future<void> decide(bool accept, {bool guest = true}) => answers.decide(
      accept: accept,
      guest: guest,
      shopper: Shopper.alone,
      method: EntryMethod.pasted,
    );
    await decide(false);
    await answers.link('other');
    expect(sent, isEmpty);
    await decide(true);
    expect(sent.single.$2, {
      'action': 'capture',
      'proof': isA<String>(),
      'link': isA<String>(),
      'household': 'just_me',
      'list_entry': 'pasted',
    });
    await answers.link('one');
    await answers.link('two');
    expect(sent.last.$1, 'one');
    expect(sent.last.$2['action'], 'link');
    await decide(true);
    await answers.withdraw();
    await answers.link('three');
    await decide(true);
    answers.stopLinking();
    await answers.link('four');
    await decide(true, guest: false);
    await answers.link('five');
    expect(sent.where((e) => e.$2['action'] == 'link'), hasLength(1));
    expect(
      () => checkEvent('onboarding_answers', {'list_entry': 'milk'}),
      throwsA(isA<RefusedEvent>()),
    );
    expect(jsonEncode(sent.map((e) => e.$2).toList()), isNot(contains('milk')));
  });
}
