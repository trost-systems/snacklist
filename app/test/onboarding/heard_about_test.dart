import 'package:family_groceries/analytics/analytics.dart';
import 'package:family_groceries/analytics/events.dart';
import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/analytics/install_signals.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/onboarding/draft.dart';
import 'package:family_groceries/onboarding/heard_about.dart';
import 'package:family_groceries/onboarding/onboarding_cubit.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../household/harness.dart';
import '../list/list_preview.dart';
import '../more/more_harness.dart';
import 'first_preview.dart';
import 'guided_start_test.dart' show location;

const _save = 'onboarding-private-list';
const _event = 'heard_about_answered';

Future<Onboarding> _start(
  WidgetTester tester, {
  bool flag = true,
  bool? consent = true,
  Session session = const SignedOut(),
  Locale locale = const Locale('en'),
  bool internal = true,
}) async {
  final o = await pumpFirstStart(
    tester,
    session: session,
    locale: locale,
    brightness: locale.languageCode == 'de'
        ? Brightness.dark
        : Brightness.light,
    consent: consent == true,
    draft: OnboardingDraft(
      step: session is SignedOut && consent == true
          ? OnboardingStep.usage
          : OnboardingStep.who,
    ),
  );
  // The general harness sets a customer even for a signed-out route.
  if (session is SignedOut) {
    o.analytics.setUser(null);
  }
  if (consent == false) {
    await tester.runAsync(() => o.analytics.decide(granted: false));
  }
  o.analytics.installSignals = InstallSignals(testFlight: internal);
  tester.element(firstKey(_save)).read<Flags>().replace({heardAboutFlag: flag});
  await tester.pumpAndSettle();
  return o;
}

void main() {
  setUpAll(loadListFonts);
  setUpAll(fakeSupabase);
  test('the complete catalog shuffles reproducibly with Other pinned', () {
    List<String> orderFor(String id, String lang) => [
      for (final (source, _) in heardAboutAnswers(
        lookupAppLocalizations(Locale(lang)),
        id,
      ))
        source,
    ];
    final orders = <String>{};
    for (var i = 0; i < 20; i++) {
      final id = '11111111-2222-4333-8444-5555555555$i';
      final order = orderFor(id, 'en');
      expect(order, orderFor(id, 'de'));
      expect(order.last, 'other');
      expect(order.length, 11);
      expect({
        ...order,
        'skipped',
      }, (eventCatalog[_event]!['source']! as OneOf).values);
      orders.add(order.join(','));
    }
    expect(orders.length, greaterThan(15));
  });
  for (final (name, flag, consent, internal) in [
    ('flag off', false, true, true),
    ('declined', true, false, true),
    ('undecided', true, null, true),
    ('external', true, true, false),
  ]) {
    testWidgets('$name keeps the existing account path and events', (
      tester,
    ) async {
      final o = await _start(
        tester,
        flag: flag,
        consent: consent,
        internal: internal,
      );
      expect(location(o), '/start/who');
      expect(find.text('Your first list'), findsOneWidget);
      await tapFirst(tester, _save);
      expect(location(o), '/start/account');
      expect(find.textContaining(RegExp('Step [0-9] of')), findsNothing);
      expect(o.onboarding.state?.heardAboutPosition, isNull);
      expect(await sentEvents(tester, o), isEmpty);
    });
  }
  testWidgets('a new draft after sign-out skips the question', (tester) async {
    final o = await _start(tester);
    o.analytics.setUser(const AnalyticsUser(userId: 'previous'));
    await sentEvents(tester, o);
    o.analytics.setUser(null);
    o.onboarding
      ..discard()
      ..start(askUsage: false);
    await tester.pumpAndSettle();
    await tapFirst(tester, _save);
    expect(location(o), '/start/account');
    expect(o.onboarding.state?.heardAboutPosition, isNull);
    expect(o.sink.names, isNot(contains(_event)));
  });

  testWidgets('prior consent leaves only list, referral and account', (
    tester,
  ) async {
    final o = await _start(tester);
    o.onboarding.at(OnboardingStep.who);
    await tester.pumpAndSettle();
    await tapFirst(tester, _save);
    expect(find.text('Step 2 of 3'), findsOneWidget);
    tester.element(firstKey('onboarding-skip')).read<Flags>().replace({});
    await tester.pumpAndSettle();
    expect(location(o), '/start/account');
    expect(await sentEvents(tester, o), isEmpty);
  });
  testWidgets('joining by code branches before the question', (tester) async {
    final o = await _start(tester);
    await tapFirst(tester, 'onboarding-join-existing');
    expect(location(o), '/start/join');
    expect(await sentEvents(tester, o), isEmpty);
  });
  testWidgets('invite link bypasses the private flow', (tester) async {
    final o = await _start(tester);
    o.router.go('/join/ABCD2345');
    await tester.pumpAndSettle();
    expect(location(o), contains('invite=ABCD2345'));
    expect(o.pending.code, 'ABCD2345');
    expect(find.byType(HeardAboutStep), findsNothing);
    expect(await sentEvents(tester, o), isEmpty);
  });
  testWidgets('pending join requests suppress the question', (tester) async {
    final o = await _start(
      tester,
      session: const NeedsHousehold(
        'peter',
        requests: [
          JoinRequest(id: 'r', householdId: 'h', householdName: 'Home'),
        ],
      ),
    );
    await tapFirst(tester, _save);
    expect(find.byType(HeardAboutStep), findsNothing);
    expect(o.sink.names, isNot(contains(_event)));
  });
  testWidgets('signed in without a household can skip directly to setup', (
    tester,
  ) async {
    final o = await _start(tester, session: const NeedsHousehold('peter'));
    await tapFirst(tester, _save);
    expect(find.text('Step 2 of 2'), findsOneWidget);
    await tapFirst(tester, 'onboarding-skip');
    expect(o.session.creates, hasLength(1));
    await sentEvents(tester, o);
    expect(o.sink.names.where((e) => e == _event), hasLength(1));
  });
  testWidgets(
    'back and restoring a visible question do not repeat or record it',
    (tester) async {
      final o = await _start(tester);
      await tapFirst(tester, _save);
      await o.onboarding.saved;
      final restored = await OnboardingCubit.load(o.onboardingStore);
      addTearDown(restored.close);
      expect(restored.state?.step, OnboardingStep.account);
      expect(restored.state?.heardAboutPosition, isNotNull);
      await tester.tap(find.byType(BackButton));
      await tester.pumpAndSettle();
      await tapFirst(tester, _save);
      expect(location(o), '/start/account');
      expect(await sentEvents(tester, o), isEmpty);
    },
  );
  testWidgets('closing a public guide resumes past the visible question', (
    tester,
  ) async {
    final flags = Flags(forced: const {heardAboutFlag});
    addTearDown(flags.close);
    final o = await pumpOnboarding(
      tester,
      location: '/',
      session: const SignedOut(),
      draft: const OnboardingDraft(step: OnboardingStep.who),
      flags: flags,
      extraRoutes: [
        // Same public path and close destination as GuidePage, without HTTP.
        GoRoute(
          path: '/en/guides',
          builder: (context, _) =>
              Scaffold(body: CloseButton(onPressed: () => context.go('/'))),
        ),
      ],
    );
    o.analytics
      ..setUser(null)
      ..installSignals = const InstallSignals(testFlight: true);
    await tapKey(tester, _save);
    expect(find.byType(HeardAboutStep), findsOneWidget);
    o.router.go('/en/guides');
    await tester.pumpAndSettle();
    expect(location(o), '/en/guides');
    await tester.tap(find.byType(CloseButton));
    await tester.pumpAndSettle();
    expect(location(o), '/start/account');
    expect(o.onboarding.state?.step, OnboardingStep.account);
    expect(find.byType(HeardAboutStep), findsNothing);
    expect(await sentEvents(tester, o), isEmpty);
  });

  testWidgets('an invite arriving during HA2 consumes the question silently', (
    tester,
  ) async {
    final o = await _start(tester);
    await tapFirst(tester, _save);
    expect(find.byType(HeardAboutStep), findsOneWidget);
    o.router.go('/join/ABCD2345');
    await tester.pumpAndSettle();
    expect(o.pending.code, 'ABCD2345');
    o.pending.clear();
    o.router.go('/');
    await tester.pumpAndSettle();
    expect(location(o), '/start/account');
    expect(find.byType(HeardAboutStep), findsNothing);
    expect(await sentEvents(tester, o), isEmpty);
  });

  for (final tap in [false, true]) {
    testWidgets('a join request closes HA2 silently (concurrent tap: $tap)', (
      tester,
    ) async {
      final o = await _start(tester, session: const NeedsHousehold('peter'));
      await tapFirst(tester, _save);
      final skip = tester.widget<OutlinedButton>(firstKey('onboarding-skip'));
      o.session.emit(
        const NeedsHousehold(
          'peter',
          requests: [
            JoinRequest(id: 'r', householdId: 'h', householdName: 'Home'),
          ],
        ),
      );
      if (tap) {
        skip.onPressed!();
      }
      await tester.pumpAndSettle();
      expect(find.byType(HeardAboutStep), findsNothing);
      expect(o.onboarding.state?.step, isNot(OnboardingStep.heardAbout));
      await sentEvents(tester, o);
      expect(o.sink.names, isNot(contains(_event)));
    });
  }

  testWidgets('exit discards without reporting', (tester) async {
    final o = await _start(tester);
    await tapFirst(tester, _save);
    await tapKey(tester, 'onboarding-exit');
    await tapKey(tester, 'onboarding-exit-discard');
    expect(o.onboarding.state, isNull);
    expect(await sentEvents(tester, o), isEmpty);
  });
  testWidgets('withdrawing consent silently advances', (tester) async {
    final o = await _start(tester);
    await tapFirst(tester, _save);
    await tester.runAsync(() => o.analytics.decide(granted: false));
    await tester.pumpAndSettle();
    expect(location(o), '/start/account');
    expect(await sentEvents(tester, o), isEmpty);
  });
  for (final (lang, scale, source) in [
    ('en', 1.0, 'instagram'),
    ('de', 1.0, 'skipped'),
    ('en', 3.1, 'other'),
    ('de', 3.1, 'other'),
  ]) {
    testWidgets('$lang $scale one tap sends $source once before sign-in', (
      tester,
    ) async {
      final o = await _start(tester, locale: Locale(lang));
      await tapFirst(tester, _save);
      tester.platformDispatcher.textScaleFactorTestValue = scale;
      await tester.pumpAndSettle();
      expect(
        find.text(lang == 'en' ? 'Step 3 of 4' : 'Schritt 3 von 4'),
        findsOneWidget,
      );
      expect(firstKey('onboarding-skip').hitTestable(), findsOneWidget);
      await shoot('ha2-$lang-$scale');
      if (scale > 1) {
        final t = lookupAppLocalizations(Locale(lang));
        for (final (answer, _) in heardAboutAnswers(
          t,
          o.analytics.flagInstallId!,
        )) {
          final row = firstKey('heard-about-$answer');
          await scrollTo(tester, row);
          await tester.pumpAndSettle();
          expect(row, findsOneWidget);
          expect(firstKey('onboarding-skip').hitTestable(), findsOneWidget);
          expect(tester.takeException(), isNull);
        }
        await shoot('ha2-$lang-answers');
      }
      final key = source == 'skipped'
          ? 'onboarding-skip'
          : 'heard-about-$source';
      await scrollTo(tester, firstKey(key));
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      final button = tester.widget<OutlinedButton>(firstKey(key));
      await tester.tap(firstKey(key));
      button.onPressed!();
      await tester.pumpAndSettle();
      expect(location(o), '/start/account');
      await tester.tap(find.byType(BackButton));
      await tester.pumpAndSettle();
      await tapFirst(tester, _save);
      expect(location(o), '/start/account');
      final event = (await sentEvents(tester, o)).single;
      expect(event['event'], _event);
      final props = event['properties']! as Map;
      expect(props['source'], source);
      expect(props['install_id'], o.analytics.flagInstallId);
      expect(props.keys.where((key) => !contextKeys.contains(key)), ['source']);
    });
  }
}
