import 'dart:convert';

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/household/household_kind.dart';
import 'package:family_groceries/household/invite_repository.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/new_stores_picker.dart';
import 'package:family_groceries/onboarding/draft.dart';
import 'package:family_groceries/purchases/purchase_repository.dart';
import 'package:family_groceries/purchases/store_prices.dart';
import 'package:family_groceries/session/login_screen.dart';
import 'package:family_groceries/session/new_store.dart';
import 'package:family_groceries/session/onboarding_paywall_seen.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:family_groceries/session/social_sign_in.dart';
import 'package:family_groceries/shell/router.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../household/harness.dart';
import '../purchases/fakes.dart';

String location(Onboarding o) =>
    o.router.routerDelegate.currentConfiguration.uri.toString();

Finder key(String k) => find.byKey(ValueKey(k));

const offline =
    'Keine Internetverbindung. Versuche es erneut, sobald du online bist.';

/// A draft that answered everything up to [step].
OnboardingDraft answered(OnboardingStep step) => OnboardingDraft(
  step: step,
  kinds: const [HouseholdKind.family, HouseholdKind.club],
  name: 'Familie Trost',
  stores: const [
    NewStore('REWE', chain: (chain: 'rewe', country: 'DE')),
    NewStore('Bäcker Kühn'),
  ],
  items: const [
    DraftItem(id: 'i1', text: 'Milch'),
    DraftItem(id: 'i2', text: '2 Gurken'),
  ],
);

Future<void> typeAndSubmit(WidgetTester tester, String k, String text) async {
  await scrollTo(tester, key(k));
  await tester.enterText(key(k), text);
  await tester.testTextInput.receiveAction(TextInputAction.done);
  await tester.pumpAndSettle();
}

/// The draft's stores by name, in order.
List<String> storeNames(Onboarding o) => [
  for (final s in o.onboarding.state?.stores ?? const <NewStore>[]) s.name,
];

bool chipSelected(WidgetTester tester, String k) =>
    tester.widget<FilterChip>(key(k)).selected;

void main() {
  group('independent lists', () {
    testWidgets(
      'a private list asks for its own title, without a household kind',
      (tester) async {
        final flags = Flags(forced: const {independentListsFlag});
        addTearDown(flags.close);
        final o = await pumpOnboarding(
          tester,
          location: '/',
          session: const SignedOut(),
          flags: flags,
        );
        await tapKey(tester, 'start-go');
        expect(find.text('Deine erste Liste'), findsOneWidget);
        expect(key('onboarding-join-existing'), findsOneWidget);
        await tapKey(tester, 'onboarding-private-list');
        final title = tester.widget<TextField>(key('household-name'));
        expect(title.controller?.text, 'Einkaufsliste');
        expect(title.maxLength, 60);
        await typeAndSubmit(tester, 'household-name', 'Geschenke');
        expect(o.onboarding.state?.name, 'Geschenke');
        expect(o.onboarding.state?.privateList, isTrue);
        expect(o.onboarding.state?.kinds, isEmpty);
        expect(location(o), '/start/stores');
      },
    );

    testWidgets(
      'a private draft never lands in the shared list after sign in',
      (tester) async {
        const shared = Household(id: 'shared', name: 'Hütte', listId: 'trip');
        final o = await pumpOnboarding(
          tester,
          location: '/',
          session: const SignedOut(),
          draft: const OnboardingDraft(
            step: OnboardingStep.account,
            name: 'Geschenke',
            items: [DraftItem(id: 'gift', text: 'Parfüm')],
          ),
        );
        o.session.emit(const InHousehold('peter', shared, [shared]));
        await tester.pumpAndSettle();
        expect(o.session.creates, [('Geschenke', '')]);
        expect(o.backend.items.keys, ['new-1']);
        expect(o.onboarding.state, isNull);
      },
    );
  });
  testWidgets(
    'a saved private draft cannot fall back to a legacy group on a flag change',
    (tester) async {
      const draft = OnboardingDraft(
        step: OnboardingStep.account,
        privateList: true,
        items: [DraftItem(id: 'gift', text: 'Überraschung')],
      );
      final saved = OnboardingDraft.fromJson(
        jsonDecode(jsonEncode(draft.toJson())),
      );
      expect(saved, draft);
      final o = await pumpOnboarding(
        tester,
        location: '/',
        session: const SignedOut(),
        draft: saved,
      );
      o.session.emit(const InHousehold('peter', home, [home]));
      await tester.pumpAndSettle();
      expect(key('onboarding-setup-problem'), findsOneWidget);
      expect(o.backend.items, isEmpty);
      expect(o.session.creates, isEmpty);
      expect(o.onboarding.state?.items, draft.items);
    },
  );
  group('signed out', () {
    testWidgets("the first screen offers Los geht's, the sign-in and "
        'pasting an invite', (tester) async {
      final o = await pumpOnboarding(
        tester,
        location: '/',
        session: const SignedOut(),
      );
      expect(location(o), '/start');
      expect(find.text("Los geht's"), findsOneWidget);
      expect(find.text('Ich habe schon ein Konto'), findsOneWidget);
      expect(find.text('Einladung einfügen'), findsOneWidget);
      await tapKey(tester, 'start-log-in');
      expect(location(o), '/login');
      expect(o.onboarding.state, isNull);
    });

    testWidgets("Los geht's asks the usage-data question first, then "
        '„Mit wem“', (tester) async {
      final o = await pumpOnboarding(
        tester,
        location: '/',
        session: const SignedOut(),
        consentAnswered: false,
      );
      await tapKey(tester, 'start-go');
      expect(location(o), '/start/usage');
      expect(find.text('Schritt 1 von 7'), findsOneWidget);
      await tapKey(tester, 'analytics-consent-decline');
      expect(location(o), '/start/who');
      expect(o.analytics.state.consent, isFalse);
    });

    testWidgets('an answered install starts at „Mit wem“', (tester) async {
      final o = await pumpOnboarding(
        tester,
        location: '/',
        session: const SignedOut(),
      );
      await tapKey(tester, 'start-go');
      expect(location(o), '/start/who');
    });

    testWidgets('the whole way without an account, then the account step; '
        'nothing reaches the server before the sign-in', (tester) async {
      final o = await pumpOnboarding(
        tester,
        location: '/',
        session: const SignedOut(),
      );
      await tapKey(tester, 'start-go');
      await tapKey(tester, 'onboarding-kind-partner');
      await tapKey(tester, 'onboarding-next');
      expect(location(o), '/start/name');
      expect(find.widgetWithText(TextField, 'Unser Haushalt'), findsOneWidget);
      await tapKey(tester, 'onboarding-next');
      expect(location(o), '/start/stores');
      await tapKey(tester, 'onboarding-store-Lidl');
      await tapKey(tester, 'onboarding-next');
      expect(location(o), '/start/need');
      await tapKey(tester, 'onboarding-staple-Milch');
      await typeAndSubmit(tester, 'onboarding-need-field', '2 Gurken');
      await tapKey(tester, 'onboarding-next');
      expect(location(o), '/start/account');
      expect(find.text('Konto erstellen'), findsOneWidget);
      expect(find.widgetWithText(FilledButton, 'Registrieren'), findsOneWidget);
      expect(find.text('Anmelden'), findsNothing);
      expect(o.session.creates, isEmpty);
      expect(o.backend.items, isEmpty);
      expect(o.onboarding.state?.items.map((i) => i.text), [
        'Milch',
        '2 Gurken',
      ]);
    });

    testWidgets('the account step offers only Registrieren, and it signs up', (
      tester,
    ) async {
      final o = await pumpOnboarding(
        tester,
        location: '/start/account',
        session: const SignedOut(),
        draft: answered(OnboardingStep.account),
        flows: const {
          SocialProvider.google: SignInFlow.native,
          SocialProvider.apple: SignInFlow.native,
        },
      );
      expect(find.bySemanticsLabel('Mit Google anmelden'), findsOneWidget);
      expect(find.bySemanticsLabel('Mit Apple anmelden'), findsOneWidget);
      expect(find.text('Anmeldelink per E-Mail senden'), findsOneWidget);
      expect(find.widgetWithText(FilledButton, 'Registrieren'), findsOneWidget);
      expect(find.text('Anmelden'), findsNothing);
      await tester.enterText(
        find.byKey(const ValueKey('login-email')),
        'neu@example.com',
      );
      await tester.enterText(
        find.byKey(const ValueKey('login-password')),
        'secret-123',
      );
      final signUp = find.widgetWithText(FilledButton, 'Registrieren');
      await tester.ensureVisible(signUp);
      await tester.tap(signUp);
      await tester.pump();
      expect(o.auth.signUps, ['neu@example.com']);
      expect(o.auth.passwordSignIns, isEmpty);
    });
  });

  group('„Mit wem“', () {
    testWidgets('Weiter waits for a pick; several picks say which comes '
        'first; Andere asks with whom', (tester) async {
      final o = await pumpOnboarding(
        tester,
        location: '/start/who',
        draft: const OnboardingDraft(step: OnboardingStep.who),
      );
      expect(
        tester.widget<FilledButton>(key('onboarding-next')).onPressed,
        isNull,
      );
      await tapKey(tester, 'onboarding-kind-club');
      await tapKey(tester, 'onboarding-kind-partner');
      expect(
        find.text(
          'Wir starten mit „Verein oder Team“. '
          'Die anderen merken wir uns für später.',
        ),
        findsOneWidget,
      );
      await tapKey(tester, 'onboarding-kind-other');
      await tester.enterText(key('onboarding-kind-other-text'), 'Nachbarn');
      await tester.pump();
      expect(o.onboarding.state?.kinds, [
        HouseholdKind.club,
        HouseholdKind.partner,
        HouseholdKind.other,
      ]);
      expect(o.onboarding.state?.otherKind, 'Nachbarn');
      await tapKey(tester, 'onboarding-next');
      expect(find.widgetWithText(TextField, 'Unser Verein'), findsOneWidget);
    });

    testWidgets('Andere alone suggests its own words as the name', (
      tester,
    ) async {
      await pumpOnboarding(
        tester,
        location: '/start/name',
        draft: const OnboardingDraft(
          step: OnboardingStep.name,
          kinds: [HouseholdKind.other],
          otherKind: ' Kegelclub ',
        ),
      );
      expect(find.widgetWithText(TextField, 'Kegelclub'), findsOneWidget);
    });

    testWidgets('Überspringen goes on without a kind', (tester) async {
      final o = await pumpOnboarding(
        tester,
        location: '/start/who',
        draft: const OnboardingDraft(
          step: OnboardingStep.who,
          kinds: [HouseholdKind.flat],
        ),
      );
      await tapKey(tester, 'onboarding-skip');
      expect(location(o), '/start/name');
      expect(o.onboarding.state?.kinds, isEmpty);
      expect(find.widgetWithText(TextField, 'Unser Haushalt'), findsOneWidget);
    });
  });

  group('name and stores', () {
    testWidgets('an empty name is refused; Zurück keeps the answers', (
      tester,
    ) async {
      final o = await pumpOnboarding(
        tester,
        location: '/start/name',
        draft: const OnboardingDraft(
          step: OnboardingStep.name,
          kinds: [HouseholdKind.family],
        ),
      );
      expect(find.widgetWithText(TextField, 'Unsere Familie'), findsOneWidget);
      await tester.enterText(key('household-name'), '   ');
      await tapKey(tester, 'onboarding-next');
      expect(find.text('Gib einen Namen mit 1 bis 80 Zeichen ein.'), findsOne);
      expect(location(o), '/start/name');
      await tester.tap(find.byType(BackButton));
      await tester.pumpAndSettle();
      expect(location(o), '/start/who');
      expect(chipSelected(tester, 'onboarding-kind-family'), isTrue);
    });

    testWidgets('another kind picked on the way back suggests its own name; '
        'a typed name stays', (tester) async {
      final o = await pumpOnboarding(
        tester,
        location: '/start/who',
        session: const SignedOut(),
        draft: const OnboardingDraft(step: OnboardingStep.who),
      );
      Future<void> backToWho() async {
        for (final _ in [1, 2]) {
          await tester.tap(find.byType(BackButton));
          await tester.pumpAndSettle();
        }
        expect(location(o), '/start/who');
      }

      Future<void> switchKind(String from, String to) async {
        await tapKey(tester, 'onboarding-kind-$from');
        await tapKey(tester, 'onboarding-kind-$to');
        await tapKey(tester, 'onboarding-next');
      }

      await tapKey(tester, 'onboarding-kind-family');
      await tapKey(tester, 'onboarding-next');
      expect(find.widgetWithText(TextField, 'Unsere Familie'), findsOneWidget);
      await tapKey(tester, 'onboarding-next');
      await backToWho();
      await switchKind('family', 'flat');
      expect(find.widgetWithText(TextField, 'Unsere WG'), findsOneWidget);
      await tester.enterText(key('household-name'), 'WG Kastanienallee');
      await tapKey(tester, 'onboarding-next');
      await backToWho();
      await switchKind('flat', 'club');
      expect(
        find.widgetWithText(TextField, 'WG Kastanienallee'),
        findsOneWidget,
      );
    });

    testWidgets('a name the field takes is one the server takes: an emoji '
        'past 80 code points is cut whole', (tester) async {
      final o = await pumpOnboarding(
        tester,
        location: '/start/name',
        session: const SignedOut(),
        draft: const OnboardingDraft(
          step: OnboardingStep.name,
          kinds: [HouseholdKind.family],
        ),
      );
      await tester.enterText(key('household-name'), '${'A' * 74}👨‍👩‍👧‍👦');
      await tapKey(tester, 'onboarding-next');
      expect(location(o), '/start/stores');
      expect(o.onboarding.state?.name, 'A' * 74);
    });

    testWidgets("Android's back goes a step back, as Zurück does", (
      tester,
    ) async {
      final o = await pumpOnboarding(
        tester,
        location: '/start/name',
        draft: const OnboardingDraft(
          step: OnboardingStep.name,
          kinds: [HouseholdKind.family],
        ),
      );
      expect(await tester.binding.handlePopRoute(), isTrue, reason: 'stays');
      await tester.pumpAndSettle();
      expect(location(o), '/start/who');
    });

    testWidgets("Android's back on the usage question goes to the first "
        'screen', (tester) async {
      final o = await pumpOnboarding(
        tester,
        location: '/',
        session: const SignedOut(),
        consentAnswered: false,
        draft: const OnboardingDraft(),
      );
      expect(location(o), '/start/usage');
      expect(await tester.binding.handlePopRoute(), isTrue);
      await tester.pumpAndSettle();
      expect(location(o), '/start');
      expect(key('start-go'), findsOneWidget);
    });

    testWidgets("Android's back on „Mit wem“: signed out the first screen, "
        'signed in it stays', (tester) async {
      var o = await pumpOnboarding(
        tester,
        location: '/',
        session: const SignedOut(),
        draft: const OnboardingDraft(step: OnboardingStep.who),
      );
      expect(await tester.binding.handlePopRoute(), isTrue);
      await tester.pumpAndSettle();
      expect(location(o), '/start');
      expect(key('start-go'), findsOneWidget);

      await tester.pumpWidget(const SizedBox());
      o = await pumpOnboarding(
        tester,
        location: '/',
        draft: const OnboardingDraft(step: OnboardingStep.who),
      );
      expect(location(o), '/start/who');
      expect(await tester.binding.handlePopRoute(), isTrue, reason: 'stays');
      await tester.pumpAndSettle();
      expect(location(o), '/start/who');
      expect(key('start-log-in'), findsNothing);
    });

    testWidgets('stores in the order picked, own ones too; a typed chain '
        'ticks its chip', (tester) async {
      final o = await pumpOnboarding(
        tester,
        location: '/start/stores',
        draft: const OnboardingDraft(step: OnboardingStep.stores),
      );
      for (final store in popularStores(
        lookupAppLocalizations(const Locale('de')),
      )) {
        expect(chipSelected(tester, 'onboarding-store-$store'), isFalse);
      }
      expect(
        key('stores-disclaimer'),
        findsNothing,
        reason: 'L-7 lives only in the Impressum (Legal N-292)',
      );
      await tapKey(tester, 'onboarding-store-REWE');
      await tapKey(tester, 'onboarding-store-dm');
      await tapKey(tester, 'onboarding-store-dm');
      await tapKey(tester, 'onboarding-store-own');
      await typeAndSubmit(tester, 'store-new-field', '  Bäcker   Kühn ');
      await tapKey(tester, 'onboarding-store-own');
      await typeAndSubmit(tester, 'store-new-field', 'edeka');
      expect(chipSelected(tester, 'onboarding-store-EDEKA'), isTrue);
      expect(storeNames(o), ['REWE', 'Bäcker Kühn', 'EDEKA']);
      await tapKey(tester, 'onboarding-skip');
      expect(o.onboarding.state?.stores, isEmpty);
      expect(location(o), '/start/need');
    });
  });

  group('own stores typed without the check', () {
    testWidgets('Weiter keeps the store; Überspringen leaves it out', (
      tester,
    ) async {
      final o = await pumpOnboarding(
        tester,
        location: '/start/stores',
        session: const SignedOut(),
        draft: const OnboardingDraft(step: OnboardingStep.stores),
      );
      await tapKey(tester, 'onboarding-store-REWE');
      await tapKey(tester, 'onboarding-store-own');
      await tester.enterText(key('store-new-field'), ' Bäcker  Kühn ');
      await tapKey(tester, 'onboarding-next');
      expect(location(o), '/start/need');
      expect(storeNames(o), ['REWE', 'Bäcker Kühn']);
      await tester.tap(find.byType(BackButton));
      await tester.pumpAndSettle();
      await tapKey(tester, 'onboarding-store-own');
      await tester.enterText(key('store-new-field'), 'Hofladen');
      await tapKey(tester, 'onboarding-skip');
      expect(o.onboarding.state?.stores, isEmpty);
    });
  });

  group('„Was fehlt gerade?“', () {
    testWidgets('chips and typed items, once each; a chip or X removes', (
      tester,
    ) async {
      final o = await pumpOnboarding(
        tester,
        location: '/start/need',
        draft: const OnboardingDraft(step: OnboardingStep.need),
      );
      expect(find.text('Weiter'), findsOneWidget);
      await tapKey(tester, 'onboarding-staple-Brot');
      await tapKey(tester, 'onboarding-staple-Eier');
      await typeAndSubmit(tester, 'onboarding-need-field', '2 Gurken');
      await typeAndSubmit(tester, 'onboarding-need-field', '  2  gurken ');
      await typeAndSubmit(tester, 'onboarding-need-field', 'brot');
      expect(o.onboarding.state?.items.map((i) => i.text), [
        'Brot',
        'Eier',
        '2 Gurken',
      ]);
      expect(find.text('Weiter mit 3 Artikeln'), findsOneWidget);
      await tapKey(tester, 'onboarding-staple-Eier');
      expect(chipSelected(tester, 'onboarding-staple-Eier'), isFalse);
      final remove = find.byTooltip('2 Gurken entfernen');
      await scrollTo(tester, remove);
      await tester.tap(remove);
      await tester.pumpAndSettle();
      expect(o.onboarding.state?.items.map((i) => i.text), ['Brot']);
      expect(find.text('Weiter mit 1 Artikel'), findsOneWidget);
    });

    testWidgets('signed in already, Weiter skips the account step', (
      tester,
    ) async {
      final o = await pumpOnboarding(
        tester,
        location: '/start/need',
        draft: answered(OnboardingStep.need),
      );
      await tapKey(tester, 'onboarding-next');
      expect(o.session.creates, [('Familie Trost', 'REWE, Bäcker Kühn')]);
      expect(location(o), '/start/invite');
    });

    testWidgets('Weiter keeps what is typed but not added yet', (tester) async {
      final o = await pumpOnboarding(
        tester,
        location: '/start/need',
        session: const SignedOut(),
        draft: const OnboardingDraft(
          step: OnboardingStep.need,
          items: [DraftItem(id: 'i1', text: 'Milch')],
        ),
      );
      await scrollTo(tester, key('onboarding-need-field'));
      await tester.enterText(key('onboarding-need-field'), ' Hafermilch ');
      await tapKey(tester, 'onboarding-next');
      expect(location(o), '/start/account');
      expect(o.onboarding.state?.items.map((i) => i.text), [
        'Milch',
        'Hafermilch',
      ]);
    });
  });

  group('sign-in deferred to the end', () {
    testWidgets('signing up makes the household from the draft: name, '
        'stores, kind, items; then the invite step', (tester) async {
      final o = await pumpOnboarding(
        tester,
        location: '/',
        session: const SignedOut(),
        draft: answered(OnboardingStep.account),
      );
      expect(location(o), '/start/account');
      o.session.emit(const NeedsHousehold('peter'));
      await tester.pumpAndSettle();
      expect(o.session.creates, [('Familie Trost', 'REWE, Bäcker Kühn')]);
      expect(o.session.createStores, [
        answered(OnboardingStep.account).stores,
      ], reason: 'REWE with its chain');
      expect(o.session.createKinds, ['family'], reason: 'with the create');
      expect(o.backend.kinds, isEmpty, reason: 'no second write');
      expect(o.backend.items['home']?.map((i) => i.id), ['i1', 'i2']);
      expect(location(o), '/start/invite');
      expect(o.onboarding.state?.step, OnboardingStep.invite);
      expect(o.onboarding.state?.householdId, 'home');
      // The second kind waits for several households.
      expect(o.onboardingStore.later['peter'], [HouseholdKind.club]);
      expect(find.text('Familie einladen'), findsWidgets);
      expect(
        find.text('2 Artikel warten schon auf der Liste.'),
        findsOneWidget,
      );
    });

    // Job 486: „Neu bei Snacklist?“ on a link's sign-in; a web sign-in
    // reloads the page, so the link comes back in the return address.
    testWidgets('a link the guided start carries comes back after a web '
        'sign-in', (tester) async {
      final o = await pumpOnboarding(
        tester,
        location: '/start?next=%2Fadd',
        session: const SignedOut(),
        draft: answered(OnboardingStep.account),
      );
      expect(location(o), '/start/account?next=%2Fadd');
      expect(
        tester.widget<SignInPanel>(find.byType(SignInPanel)).returnPath,
        '/?next=%2Fadd',
      );
    });

    testWidgets("Android's back on the account step goes back to „Was fehlt "
        'gerade?“, as Zurück does', (tester) async {
      final o = await pumpOnboarding(
        tester,
        location: '/',
        session: const SignedOut(),
        draft: answered(OnboardingStep.account),
      );
      expect(location(o), '/start/account');
      expect(await tester.binding.handlePopRoute(), isTrue);
      await tester.pumpAndSettle();
      expect(location(o), '/start/need');
      expect(o.onboarding.state?.step, OnboardingStep.need);
    });

    testWidgets('offline at the setup: the problem and a retry, which '
        'creates once and adds each item once', (tester) async {
      final o = await pumpOnboarding(
        tester,
        location: '/',
        session: const SignedOut(),
        draft: answered(OnboardingStep.account),
      );
      o.backend.fail = HouseholdProblem.offline;
      o.session.emit(const NeedsHousehold('peter'));
      await tester.pumpAndSettle();
      expect(location(o), '/start/setup');
      expect(find.text(offline), findsOneWidget);
      await tapKey(tester, 'onboarding-setup-retry');
      expect(location(o), '/start/invite');
      expect(o.session.creates, hasLength(1));
      expect(o.backend.items['home'], hasLength(2));
    });

    testWidgets("Android's back at the setup stays there", (tester) async {
      final o = await pumpOnboarding(
        tester,
        location: '/',
        draft: answered(OnboardingStep.setup),
        backend: FakeOnboardingBackend()..fail = HouseholdProblem.offline,
      );
      expect(location(o), '/start/setup');
      expect(await tester.binding.handlePopRoute(), isTrue, reason: 'stays');
      await tester.pumpAndSettle();
      expect(location(o), '/start/setup');
      expect(key('onboarding-setup-retry'), findsOneWidget);
    });

    testWidgets('a household an older build made without its kind gets it '
        'set; a refusal does not stop the setup', (tester) async {
      for (final refused in [false, true]) {
        final o = await pumpOnboarding(
          tester,
          location: '/',
          session: const InHousehold('peter', home, [home]),
          draft: answered(OnboardingStep.setup)
              .copyWith(userId: 'peter', householdId: 'home'),
          backend: FakeOnboardingBackend()
            ..fail = refused ? HouseholdProblem.other : null,
        );
        expect(o.session.creates, isEmpty);
        expect(
          o.backend.kinds,
          refused ? isEmpty : {'home': HouseholdKind.family},
        );
        expect(o.backend.items['home'], hasLength(2));
        expect(location(o), '/start/invite');
      }
    });

    testWidgets('signing in to an account with a household puts the items '
        'on its list, skips the invite step and ends the guided start', (
      tester,
    ) async {
      final o = await pumpOnboarding(
        tester,
        location: '/',
        session: const SignedOut(),
        draft: answered(OnboardingStep.stores),
      );
      expect(location(o), '/start/stores');
      o.session.emit(const InHousehold('peter', home, [home]));
      await tester.pumpAndSettle();
      expect(o.session.creates, isEmpty);
      expect(o.backend.kinds, isEmpty, reason: 'not their household to set');
      expect(o.backend.items['home'], hasLength(2));
      expect(o.onboarding.state, isNull);
      expect(location(o), '/');
    });

    testWidgets('signed in midway without a household: the questions go on '
        'without the account step', (tester) async {
      final o = await pumpOnboarding(
        tester,
        location: '/',
        session: const SignedOut(),
        draft: answered(OnboardingStep.name),
      );
      o.session.emit(const NeedsHousehold('peter'));
      await tester.pumpAndSettle();
      expect(location(o), '/start/name');
      expect(o.session.creates, isEmpty);
    });

    testWidgets('„Nur ich“ alone skips the invite step', (tester) async {
      final o = await pumpOnboarding(
        tester,
        location: '/',
        session: const SignedOut(),
        draft: const OnboardingDraft(
          step: OnboardingStep.account,
          kinds: [HouseholdKind.solo],
        ),
      );
      o.session.emit(const NeedsHousehold('peter'));
      await tester.pumpAndSettle();
      expect(o.session.creates, [('Meine Liste', '')]);
      expect(o.onboarding.state, isNull);
      expect(location(o), onboardingPaywallPath);
      expect(key('onboarding-paywall-not-now').hitTestable(), findsOneWidget);
      await tapKey(tester, 'onboarding-paywall-not-now');
      expect(location(o), '/');
    });

    testWidgets('a sign-out after the household exists drops the draft', (
      tester,
    ) async {
      final o = await pumpOnboarding(
        tester,
        location: '/',
        session: const InHousehold('peter', home, [home]),
        draft: answered(OnboardingStep.invite)
            .copyWith(userId: 'peter', householdId: 'home'),
      );
      expect(location(o), '/start/invite');
      await o.session.signOut();
      await tester.pumpAndSettle();
      expect(o.onboarding.state, isNull);
      // The app's RedirectMemory then opens the sign-in; this router has none.
      expect(location(o), '/start');
    });
  });

  group('kept on the device', () {
    testWidgets('every answer is saved; a restart resumes at the step left', (
      tester,
    ) async {
      final store = MemoryOnboardingStore();
      final o = await pumpOnboarding(
        tester,
        location: '/',
        session: const SignedOut(),
        onboardingStore: store,
      );
      await tapKey(tester, 'start-go');
      await tapKey(tester, 'onboarding-kind-flat');
      await tapKey(tester, 'onboarding-next');
      await tester.enterText(key('household-name'), 'WG Sonnenallee');
      await tapKey(tester, 'onboarding-next');
      await tapKey(tester, 'onboarding-store-Penny');
      await tester.runAsync(() => o.onboarding.saved);
      final saved = jsonDecode(store.json!) as Map<String, Object?>;
      expect(saved['step'], 'stores');
      expect(saved['kinds'], ['flat']);
      expect(saved['name'], 'WG Sonnenallee');
      expect(saved['stores'], [
        {'name': 'Penny', 'chain': null, 'country': null},
      ]);

      // The app is killed and started again.
      await tester.pumpWidget(const SizedBox());
      final again = await pumpOnboarding(
        tester,
        location: '/',
        session: const SignedOut(),
        onboardingStore: MemoryOnboardingStore(json: store.json),
      );
      expect(location(again), '/start/stores');
      expect(chipSelected(tester, 'onboarding-store-Penny'), isTrue);
      await tester.tap(find.byType(BackButton));
      await tester.pumpAndSettle();
      expect(find.widgetWithText(TextField, 'WG Sonnenallee'), findsOneWidget);
    });

    testWidgets('a draft that cannot be read starts over', (tester) async {
      final o = await pumpOnboarding(
        tester,
        location: '/',
        session: const SignedOut(),
        onboardingStore: MemoryOnboardingStore(json: '{"step": 3'),
      );
      expect(location(o), '/start');
      expect(o.onboarding.state, isNull);
    });
  });

  group('leaving the guided start', () {
    testWidgets('signed out: „Stattdessen anmelden“ keeps the progress for '
        "the next „Los geht's“", (tester) async {
      final o = await pumpOnboarding(
        tester,
        location: '/',
        session: const SignedOut(),
        draft: answered(OnboardingStep.stores),
      );
      await tapKey(tester, 'onboarding-exit');
      expect(find.text('Einrichtung verlassen?'), findsOneWidget);
      expect(key('onboarding-exit-sign-out'), findsNothing);
      await tapKey(tester, 'onboarding-exit-sign-in');
      expect(location(o), '/login');
      expect(o.onboarding.state, answered(OnboardingStep.stores));
      o.router.go('/start');
      await tester.pumpAndSettle();
      expect(location(o), '/start/stores');
    });

    testWidgets('discarding clears the draft at once, no second dialog', (
      tester,
    ) async {
      final o = await pumpOnboarding(
        tester,
        location: '/',
        session: const SignedOut(),
        draft: answered(OnboardingStep.need),
      );
      await tapKey(tester, 'onboarding-exit');
      await tapKey(tester, 'onboarding-exit-discard');
      expect(key('onboarding-exit-dialog'), findsNothing);
      expect(find.byType(AlertDialog), findsNothing);
      expect(o.onboarding.state, isNull);
      expect(location(o), '/start');
      await tester.runAsync(() => o.onboarding.saved);
      expect(o.onboardingStore.json, isNull);
    });

    testWidgets('signed in: Abmelden instead of the sign-in; discarding '
        'goes back to create or join', (tester) async {
      final o = await pumpOnboarding(
        tester,
        location: '/',
        draft: answered(OnboardingStep.who),
      );
      expect(location(o), '/start/who');
      await tapKey(tester, 'onboarding-exit');
      expect(key('onboarding-exit-sign-in'), findsNothing);
      expect(key('onboarding-exit-sign-out'), findsOneWidget);
      await tapKey(tester, 'onboarding-exit-discard');
      expect(location(o), '/welcome');
    });
  });

  // Job 486: a sign-out shows the start screen; the answers wait for
  // „Los geht's“ (or the next sign-in) instead of opening at once.
  group('a sign-out mid-way', () {
    testWidgets("the start screen; „Los geht's“ goes on where it was", (
      tester,
    ) async {
      final o = await pumpOnboarding(
        tester,
        location: '/',
        draft: answered(OnboardingStep.who),
      );
      expect(location(o), '/start/who');
      await tapKey(tester, 'onboarding-exit');
      await tapKey(tester, 'onboarding-exit-sign-out');
      expect(location(o), '/start');
      expect(key('start-go'), findsOneWidget);
      expect(key('start-log-in'), findsOneWidget);
      expect(key('legal-imprint'), findsOneWidget);
      expect(key('legal-privacy'), findsOneWidget);
      expect(o.onboarding.state?.parked, isTrue);
      expect(o.onboarding.state?.kinds, answered(OnboardingStep.who).kinds);
      await tapKey(tester, 'start-go');
      expect(location(o), '/start/who');
      expect(o.onboarding.state?.parked, isFalse);
    });

    testWidgets('signed in again, the questions go on', (tester) async {
      final o = await pumpOnboarding(
        tester,
        location: '/',
        draft: answered(OnboardingStep.who),
      );
      await o.session.signOut();
      await tester.pumpAndSettle();
      expect(location(o), '/start');
      o.session.emit(const NeedsHousehold('peter'));
      await tester.pumpAndSettle();
      expect(location(o), '/start/who');
      expect(o.onboarding.state?.parked, isFalse);
    });

    testWidgets('a start signed out with a draft still resumes it', (
      tester,
    ) async {
      final o = await pumpOnboarding(
        tester,
        location: '/',
        session: const SignedOut(),
        draft: answered(OnboardingStep.stores),
      );
      expect(location(o), '/start/stores');
      expect(o.onboarding.state?.parked, isFalse);
    });
  });

  group('the invite step', () {
    Future<Onboarding> atInvite(WidgetTester tester) => pumpOnboarding(
      tester,
      location: '/',
      session: const InHousehold('peter', home, [home]),
      draft: answered(OnboardingStep.invite)
          .copyWith(userId: 'peter', householdId: 'home'),
    );

    testWidgets('several invites, each with its own code; one accepted '
        'while open shows as joined', (tester) async {
      final o = await atInvite(tester);
      expect(find.text(joinPageHintDe).hitTestable(), findsOneWidget);
      await tapKey(tester, 'invite-partner');
      expect(o.sharer.shared, hasLength(1));
      await tapKey(tester, 'invite-another');
      await tapKey(tester, 'invite-another');
      expect(o.invites.created, hasLength(3));
      for (final invite in o.invites.created) {
        expect(key('invite-${invite.code}'), findsOneWidget);
      }
      expect(o.invites.watches, 1);
      o.invites.accept(o.invites.created[1].id, 'Lea');
      await tester.pumpAndSettle();
      expect(find.text('Lea ist beigetreten'), findsOneWidget);
      expect(key('invite-joined'), findsOneWidget);
      o.invites.accept(o.invites.created[0].id, '');
      await tester.pumpAndSettle();
      expect(find.text('Beigetreten'), findsOneWidget);
      await scrollTo(tester, key('invite-later'));
      expect(find.text('Weiter zur Liste'), findsOneWidget);
    });

    testWidgets("Android's back stays on the invite step", (tester) async {
      final o = await atInvite(tester);
      expect(await tester.binding.handlePopRoute(), isTrue, reason: 'stays');
      await tester.pumpAndSettle();
      expect(location(o), '/start/invite');
      expect(o.onboarding.state?.step, OnboardingStep.invite);
    });

    testWidgets('an invite accepted before the watch began shows too', (
      tester,
    ) async {
      final o = await atInvite(tester);
      await tapKey(tester, 'invite-partner');
      o.invites.acceptedNow[o.invites.created.single.id] = 'Lea';
      // Realtime (re)subscribed: it reads once.
      o.invites.onChange?.call();
      await tester.pumpAndSettle();
      expect(find.text('Lea ist beigetreten'), findsOneWidget);
    });

    testWidgets('offline says so; the retry makes the invite', (tester) async {
      final o = await atInvite(tester);
      o.invites.next = HouseholdProblem.offline;
      await tapKey(tester, 'invite-partner');
      expect(find.text(offline), findsOneWidget);
      await tapKey(tester, 'invite-partner');
      expect(o.invites.created, hasLength(1));
    });

    testWidgets('Später ends the guided start: the list, and '
        'onboarding_completed with counts only', (tester) async {
      final o = await atInvite(tester);
      await tapKey(tester, 'invite-later');
      expect(location(o), onboardingPaywallPath);
      expect(key('onboarding-paywall-not-now').hitTestable(), findsOneWidget);
      await tapKey(tester, 'onboarding-paywall-not-now');
      expect(location(o), '/');
      expect(o.onboarding.state, isNull);
      final events = await sentEvents(tester, o);
      expect(
        events
            .where((e) => e['event'] == 'onboarding_completed')
            .map(
              (e) => {
                for (final k in [
                  'kind',
                  'kind_count',
                  'item_count',
                  'store_count',
                  'invited',
                ])
                  k: (e['properties']! as Map)[k],
              },
            ),
        [
          {
            'kind': 'family',
            'kind_count': 2,
            'item_count': 2,
            'store_count': 2,
            'invited': false,
          },
        ],
      );
    });
  });

  group('in English', () {
    testWidgets('the first screen and a step', (tester) async {
      final o = await pumpOnboarding(
        tester,
        location: '/',
        session: const SignedOut(),
        locale: const Locale('en'),
      );
      expect(find.text('Get started'), findsOneWidget);
      expect(find.text('I already have an account'), findsOneWidget);
      await tapKey(tester, 'start-go');
      expect(find.text('Who do you shop with?'), findsOneWidget);
      await tapKey(tester, 'onboarding-kind-club');
      await tapKey(tester, 'onboarding-next');
      expect(find.widgetWithText(TextField, 'Our club'), findsOneWidget);
      expect(location(o), '/start/name');
    });

    testWidgets('the hardware store chip is in English and picks that name', (
      tester,
    ) async {
      final o = await pumpOnboarding(
        tester,
        location: '/start/stores',
        draft: const OnboardingDraft(step: OnboardingStep.stores),
        locale: const Locale('en'),
      );
      expect(key('onboarding-store-Baumarkt'), findsNothing);
      await tapKey(tester, 'onboarding-store-Hardware store');
      expect(storeNames(o), ['Hardware store']);
    });
  });

  group('the onboarding paywall', () {
    const solo = OnboardingDraft(
      step: OnboardingStep.account,
      kinds: [HouseholdKind.solo],
    );

    Future<Onboarding> finishSolo(
      WidgetTester tester, {
      FakeEntitlementsSource? entitlements,
      FakePremiumServer? premium,
      FakeStorePrices? prices,
      FakePurchaseRepository? purchaseStore,
      OnboardingPaywallCache? paywallSeen,
      Map<String, dynamic>? userMetadata,
      bool consentAnswered = true,
    }) async {
      final o = await pumpOnboarding(
        tester,
        location: '/',
        session: const SignedOut(),
        draft: solo,
        entitlements: entitlements,
        premium: premium,
        prices: prices,
        purchaseStore: purchaseStore,
        paywallSeen: paywallSeen,
        userMetadata: userMetadata,
        consentAnswered: consentAnswered,
      );
      o.session.emit(const NeedsHousehold('peter'));
      await tester.pumpAndSettle();
      return o;
    }

    testWidgets('„Kostenlos weiter“ is visible and the list keeps its items', (
      tester,
    ) async {
      final o = await finishSolo(tester, userMetadata: {});
      expect(location(o), onboardingPaywallPath);
      expect(find.text('Kostenlos weiter').hitTestable(), findsOneWidget);
      expect(find.text('Snacklist Premium'), findsOneWidget);
      expect(
        find.bySemanticsLabel('Vom KI-Chat bis zum Einkaufswagen'),
        findsOneWidget,
      );
      expect(
        find.textContaining('Verbinde deinen KI-Assistenten'),
        findsOneWidget,
      );
      expect(
        find.textContaining(RegExp('ChatGPT|Claude|Gemini|Copilot|Siri|Alexa')),
        findsNothing,
      );
      expect(key('onboarding-paywall-not-now').hitTestable(), findsOneWidget);
      final events = await sentEvents(tester, o);
      final viewed = events.where((e) => e['event'] == 'paywall_viewed');
      expect(viewed, hasLength(1));
      expect(
        (viewed.single['properties']! as Map)['entry_point'],
        'onboarding',
      );
      expect((viewed.single['properties']! as Map)['source'], 'onboarding');
      await tapKey(tester, 'onboarding-paywall-not-now');
      expect(location(o), '/');
      expect(o.session.creates, isNotEmpty);
      final after = await sentEvents(tester, o);
      expect(
        after.where((e) => e['event'] == 'paywall_dismissed'),
        hasLength(1),
      );
      expect(o.auth.metadataUpdates, [
        {onboardingPaywallSeenKey: true},
      ]);
      o.onboarding.finish(invited: false);
      await tester.pumpAndSettle();
      expect(location(o), '/');
      expect(
        (await sentEvents(
          tester,
          o,
        )).where((e) => e['event'] == 'paywall_viewed'),
        hasLength(1),
      );
    });

    testWidgets('the free exit stays in reach while the offer scrolls', (
      tester,
    ) async {
      final o = await finishSolo(tester, userMetadata: {});
      tester.platformDispatcher.textScaleFactorTestValue = 3.1;
      addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
      tester.view.physicalSize = const Size(320, 568);
      await tester.pumpAndSettle();
      final exit = key('onboarding-paywall-not-now');
      expect(exit.hitTestable(), findsOneWidget);
      final start = tester.getRect(exit);
      await tester.drag(key('lifetime-screen'), const Offset(0, -240));
      await tester.pumpAndSettle();
      expect(tester.getRect(exit), start);
      await tester.tap(exit);
      await tester.pumpAndSettle();
      expect(location(o), '/');
    });

    testWidgets('a second device with the flag set skips it', (tester) async {
      final o = await finishSolo(
        tester,
        userMetadata: {onboardingPaywallSeenKey: true},
      );
      expect(location(o), '/');
      expect(
        find.bySemanticsLabel('Vom KI-Chat bis zum Einkaufswagen'),
        findsNothing,
      );
      expect(
        (await sentEvents(
          tester,
          o,
        )).where((e) => e['event'] == 'paywall_viewed'),
        isEmpty,
      );
    });

    testWidgets('no usage-data yes: the offer can show, the events do not', (
      tester,
    ) async {
      final o = await pumpOnboarding(
        tester,
        location: '/',
        session: const SignedOut(),
        draft: solo,
        consentAnswered: false,
        userMetadata: {},
      );
      await tester.runAsync(() => o.analytics.decide(granted: false));
      o.session.emit(const NeedsHousehold('peter'));
      await tester.pumpAndSettle();
      expect(location(o), onboardingPaywallPath);
      expect(await sentEvents(tester, o), isEmpty);
      await tapKey(tester, 'onboarding-paywall-not-now');
      expect(await sentEvents(tester, o), isEmpty);
    });

    testWidgets('someone who already finished never gets it', (tester) async {
      final o = await pumpOnboarding(
        tester,
        location: '/',
        session: const InHousehold('peter', home, [home]),
      );
      expect(location(o), '/');
      expect(key('onboarding-paywall-not-now'), findsNothing);
    });

    for (final (name, rows) in [
      (
        'yearly',
        FakeEntitlementsSource()
          ..userRows['peter'] = [yearlyRow(from: DateTime.utc(2026, 12))],
      ),
      (
        'tester',
        FakeEntitlementsSource()..userRows['peter'] = [lifetimeGrantRow],
      ),
    ]) {
      testWidgets('$name never sees it', (tester) async {
        final seen = MemoryOnboardingPaywallCache();
        final o = await finishSolo(
          tester,
          entitlements: rows,
          paywallSeen: seen,
        );
        expect(location(o), '/');
        expect(
          find.bySemanticsLabel('Vom KI-Chat bis zum Einkaufswagen'),
          findsNothing,
        );
        expect(seen.seen, isEmpty);
      });
    }

    for (final (name, purchaseStore, premium, prices) in [
      (
        'the web',
        FakePurchaseRepository(withoutStore: const PurchasesUnsupported()),
        null,
        null,
      ),
      ('the switch off', null, FakePremiumServer(offer: false), null),
      ('no prices', null, null, FakeStorePrices(const PricesUnavailable())),
    ]) {
      testWidgets('$name skips it without remembering', (tester) async {
        final seen = MemoryOnboardingPaywallCache();
        final o = await finishSolo(
          tester,
          purchaseStore: purchaseStore,
          premium: premium,
          prices: prices,
          paywallSeen: seen,
        );
        expect(location(o), '/');
        expect(seen.seen, isEmpty);
      });
    }

    testWidgets('a sign-out drops the offer, so the next account never '
        'gets it', (tester) async {
      final o = await finishSolo(tester);
      expect(o.onboarding.offerPaywall, isTrue);
      await o.session.signOut();
      await tester.pumpAndSettle();
      expect(o.onboarding.offerPaywall, isFalse);
      o.session.emit(const InHousehold('lea', home, [home]));
      await tester.pumpAndSettle();
      expect(location(o), '/');
      expect(key('onboarding-paywall-not-now'), findsNothing);
    });

    testWidgets('an invite joiner, through discard, never sees it', (
      tester,
    ) async {
      final o = await pumpOnboarding(
        tester,
        location: '/',
        session: const SignedOut(),
        draft: answered(OnboardingStep.stores),
      );
      o.session.emit(const InHousehold('peter', home, [home]));
      await tester.pumpAndSettle();
      expect(o.onboarding.state, isNull);
      expect(o.onboarding.offerPaywall, isFalse);
      expect(location(o), '/');
      expect(key('onboarding-paywall-not-now'), findsNothing);
    });

    testWidgets('unknown premium waits and does not mark the account', (
      tester,
    ) async {
      final rows = FakeEntitlementsSource()..holdReads = true;
      final seen = MemoryOnboardingPaywallCache();
      final o = await finishSolo(
        tester,
        entitlements: rows,
        userMetadata: {},
        paywallSeen: seen,
      );
      expect(location(o), onboardingPaywallPath);
      expect(key('onboarding-paywall-not-now').hitTestable(), findsOneWidget);
      expect(
        find.bySemanticsLabel('Vom KI-Chat bis zum Einkaufswagen'),
        findsNothing,
      );
      expect(o.auth.metadataUpdates, isEmpty);
      expect(seen.seen, isEmpty);
    });
  });

  group('a deep link cannot leave an unfinished guided start', () {
    const callback = 'com.snacklist.app://login-callback?code=abc';

    testWidgets('the confirmation link while the account step is open '
        'resumes the name step', (tester) async {
      final askName = ValueNotifier(false);
      addTearDown(askName.dispose);
      final o = await pumpOnboarding(
        tester,
        location: '/start/account',
        session: const SignedOut(),
        draft: answered(OnboardingStep.account),
        askName: askName,
      );
      expect(location(o), '/start/account');
      o.router.go(callback);
      await tester.pumpAndSettle();
      expect(location(o), '/start/account');
      expect(find.text('LIST'), findsNothing);
      expect(find.text('MORE'), findsNothing);
      askName.value = true;
      o.session.emit(const NeedsHousehold('peter'));
      await tester.pumpAndSettle();
      expect(location(o), yourNamePath);
      expect(find.text('YOUR NAME'), findsOneWidget);
    });

    testWidgets('a cold start on More resumes the name step', (tester) async {
      final askName = ValueNotifier(true);
      addTearDown(askName.dispose);
      final o = await pumpOnboarding(
        tester,
        location: '/more',
        draft: answered(OnboardingStep.account),
        askName: askName,
      );
      expect(location(o), yourNamePath);
      expect(find.text('MORE'), findsNothing);
      expect(find.text('YOUR NAME'), findsOneWidget);
    });

    testWidgets('a cold start on the confirmation link resumes the guided '
        'start', (tester) async {
      final askName = ValueNotifier(false);
      addTearDown(askName.dispose);
      final o = await pumpOnboarding(
        tester,
        location: callback,
        draft: answered(OnboardingStep.account),
        askName: askName,
      );
      expect(location(o), startsWith('/start/'));
      expect(find.text('LIST'), findsNothing);
      expect(find.text('MORE'), findsNothing);
    });

    testWidgets('an existing account from the confirmation link opens the '
        'list, with no paywall', (tester) async {
      final o = await pumpOnboarding(
        tester,
        location: callback,
        session: const InHousehold('peter', home, [home]),
      );
      expect(location(o), '/');
      expect(find.text('LIST'), findsOneWidget);
      expect(o.onboarding.offerPaywall, isFalse);
      expect(key('onboarding-paywall-not-now'), findsNothing);
    });

    testWidgets('Later after the More hand-off still opens the paywall', (
      tester,
    ) async {
      final o = await pumpOnboarding(
        tester,
        location: 'com.snacklist.app://open/more',
        session: const InHousehold('peter', home, [home]),
        draft: answered(OnboardingStep.invite)
            .copyWith(userId: 'peter', householdId: 'home'),
      );
      expect(location(o), '/start/invite');
      expect(find.text('MORE'), findsNothing);
      await tapKey(tester, 'invite-later');
      expect(location(o), onboardingPaywallPath);
      expect(key('onboarding-paywall-not-now').hitTestable(), findsOneWidget);
    });
  });
}
