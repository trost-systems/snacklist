import 'dart:convert';

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/household/invite_repository.dart';
import 'package:family_groceries/list/add_sheet/add_sheet_cubit.dart';
import 'package:family_groceries/list/list_cubit.dart';
import 'package:family_groceries/list/model.dart';
import 'package:family_groceries/onboarding/draft.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../design/market_fixture.dart';
import '../list/item_targets.dart';
import '../list/list_preview.dart';
import '../more/more_harness.dart';
import 'first_preview.dart';

const _de = Locale('de');

void main() {
  setUpAll(loadListFonts);
  setUpAll(fakeSupabase);
  testWidgets(
    'details ease in and out, the checklist fades before the row goes',
    (tester) async {
      await pumpFirstList(tester);
      final details = firstKey('add-sheet-surface');
      final hint = firstKey('list-hint');
      await tester.tap(firstKey('first-add-Olive oil'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 80));
      final opening = tester.getSize(details).height;
      await tester.pumpAndSettle();
      final height = tester.getSize(details).height;
      expect(opening, allOf(greaterThan(0), lessThan(height)));
      expect(hint, findsNothing);
      await tester.tap(firstKey('add-sheet-grabber'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 85));
      final fade = tester.widget<FadeTransition>(
        find
            .ancestor(
              of: firstKey('add-sheet'),
              matching: find.byType(FadeTransition),
            )
            .first,
      );
      expect(fade.opacity.value, allOf(greaterThan(0), lessThan(1)));
      expect(firstKey('add-sheet-grabber').hitTestable(), findsNothing);
      expect(
        tester.getSize(details).height,
        allOf(greaterThan(0), lessThan(height)),
      );
      await tester.pumpAndSettle();
      final check = checkboxForItem('Olive oil');
      expect(
        tester.getTopLeft(hint).dy,
        greaterThanOrEqualTo(tester.getBottomLeft(check).dy),
      );
      await tester.tap(check);
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 190));
      expect(hint, findsNothing);
      expect(check, findsOneWidget);
      await tester.pumpAndSettle();
      expect(firstKey('list-caught-up'), findsOneWidget);
      expect(find.byType(SnackBarAction), findsOneWidget);
    },
  );

  testWidgets(
    'a first item precedes list settings and keeps one id into setup',
    (tester) async {
      final o = await pumpFirstStart(tester);
      await shoot('welcome');
      await tapFirst(tester, 'start-go');
      await shoot('first');
      expect(o.onboarding.state?.items, isEmpty);
      await tapFirst(tester, 'first-add-Olive oil');
      await shoot('draft');
      final before = o.onboarding.state!.items.single;
      expect(before.text, 'Olive oil');
      expect(o.onboarding.state?.privateList, isTrue);
      expect(o.backend.items, isEmpty);
      await tester.runAsync(() => o.onboarding.saved);
      expect(
        OnboardingDraft.fromJson(jsonDecode(o.onboardingStore.json!)),
        o.onboarding.state,
      );
      await tapFirst(tester, 'first-options');
      await shoot('options');
      await tester.enterText(firstKey('onboarding-name-field'), 'Dinner');
      await tapFirst(tester, 'onboarding-store-REWE');
      await tapFirst(tester, 'first-options-done');
      await shoot('named');
      await tapFirst(tester, 'onboarding-private-list');
      await shoot('account');
      expect(o.onboarding.state?.step, OnboardingStep.account);
      await tester.tap(find.byType(BackButton));
      await tester.pumpAndSettle();
      expect(o.onboarding.state?.step, OnboardingStep.who);
      expect(o.onboarding.state?.items, [before]);
      await tapFirst(tester, 'onboarding-private-list');
      o.session.emit(const NeedsHousehold('peter', independent: true));
      await tester.pumpAndSettle();
      expect(o.session.creates, [('Dinner', 'REWE')]);
      expect(o.backend.items['home'], [before]);
      expect(o.onboarding.state, isNull);
    },
  );
  testWidgets(
    'full-height picker uses local suggestions and keeps typed quantities',
    (tester) async {
      final o = await pumpFirstStart(tester);
      await tapFirst(tester, 'start-go');
      await tapFirst(tester, 'first-field');
      await shoot('staples');
      await tester.enterText(firstKey('onboarding-need-field'), '2 bananas');
      await tester.pumpAndSettle();
      expect(find.bySemanticsLabel('What do you need?'), findsOneWidget);
      await shoot('suggest');
      await tapFirst(tester, 'first-choice-0');
      expect(o.onboarding.state?.items.single.text, '2 bananas');
      await shoot('typed');
    },
  );
  testWidgets('tap on an empty list adds once, buying still offers recovery', (
    tester,
  ) async {
    await pumpFirstList(tester);
    await shoot('fresh');
    final ctx = tester.element(firstKey('first-add-Olive oil'));
    final cubit = ctx.read<ListCubit>();
    final sheet = ctx.read<AddSheetCubit>();
    await tapFirst(tester, 'first-add-Olive oil');
    expect(cubit.state.items.values.single.name, 'Olive oil');
    expect(cubit.state.items.values.single.status, ItemStatus.active);
    expect(sheet.state.open, isTrue);
    expect(tester.testTextInput.isVisible, isFalse);
    await shoot('saved');
    await tapFirst(tester, 'add-sheet-grabber');
    await shoot('list');
    await tester.tap(checkboxForItem('Olive oil'));
    await tester.pumpAndSettle();
    await shoot('caught-up');
    expect(firstKey('list-caught-up'), findsOneWidget);
    expect(firstKey('first-add-Olive oil'), findsNothing);
    expect(firstKey('recently-used'), findsOneWidget);
    await tester.tap(find.byType(SnackBarAction));
    await tester.pumpAndSettle();
    expect(cubit.state.items.values.single.status, ItemStatus.active);
  });
  for (final consent in [false, true]) {
    testWidgets(
      'a fresh install leaves both privacy choices equal ($consent)',
      (tester) async {
        final o = await pumpFirstStart(tester, consent: false);
        await tapFirst(tester, 'start-go');
        expect(o.onboarding.state?.step, OnboardingStep.usage);
        final sizes = [
          for (final action in ['accept', 'decline'])
            tester.getSize(firstKey('analytics-consent-$action')),
        ];
        expect(sizes.first, sizes.last);
        expect(sizes.first.height, greaterThanOrEqualTo(48));
        if (!consent) {
          await shoot('usage');
        }
        await tapFirst(
          tester,
          'analytics-consent-${consent ? 'accept' : 'decline'}',
        );
        expect(o.analytics.state.consent, consent);
        // After consent the router resolves the usage step to the first
        // list without rewriting the draft until the next edit.
        expect(firstKey('first-field'), findsOneWidget);
        await tapFirst(tester, 'onboarding-private-list');
        expect(o.onboarding.state?.items, isEmpty);
        expect(o.onboarding.state?.privateList, isTrue);
        expect(o.session.creates, isEmpty);
        o.session.emit(const NeedsHousehold('peter', independent: true));
        await tester.pumpAndSettle();
        expect(o.session.creates, [('Shopping list', '')]);
        expect(o.backend.items.values.expand((i) => i), isEmpty);
        expect(o.onboarding.state, isNull);
      },
    );
  }

  testWidgets('a cancelled invite keeps a draft, a confirmed switch drops it', (
    tester,
  ) async {
    final o = await pumpFirstStart(tester);
    o.invites.publicAnswers['ABCD2345'] = const PublicInviteOpen(
      household: 'Cabin trip',
      inviter: 'Sam',
      members: 3,
      openItems: 2,
      premium: false,
      independent: true,
    );
    await tapFirst(tester, 'start-go');
    await tapFirst(tester, 'first-add-Olive oil');
    final draft = o.onboarding.state!;
    Future<void> checkCode() async {
      await tapFirst(tester, 'onboarding-join-existing');
      await tester.enterText(firstKey('join-code-field'), 'ABCD2345');
      await tester.pumpAndSettle();
      expect(firstKey('join-code-preview'), findsOneWidget);
      await tapFirst(tester, 'join-code-join');
      expect(o.onboarding.state?.items, draft.items);
      expect(o.pending.code, isNull);
      expect(o.session.joins, isEmpty);
    }

    await checkCode();
    await shoot('switch');
    await tapFirst(tester, 'market-cancel');
    await tester.tap(find.byType(BackButton));
    await tester.pumpAndSettle();
    expect(o.onboarding.state, draft);
    await checkCode();
    await tapFirst(tester, 'market-confirm');
    expect(o.onboarding.state, isNull);
    expect(o.pending.code, 'ABCD2345');
    expect(o.session.joins, isEmpty);
    expect(o.backend.items, isEmpty);
  });

  testWidgets('joining without a draft goes straight to sign-in', (
    tester,
  ) async {
    final o = await pumpFirstStart(tester);
    await tapFirst(tester, 'start-go');
    await tapFirst(tester, 'onboarding-join-existing');
    await tester.enterText(firstKey('join-code-field'), 'ABCD2345');
    await tester.pumpAndSettle();
    await shoot('join');
    await tapFirst(tester, 'join-code-join');
    expect(o.pending.code, 'ABCD2345');
    expect(firstKey('market-confirm'), findsNothing);
    expect(o.onboarding.state, isNull);
    await shoot('invite');
  });

  testWidgets('Choose shortcuts once for a group without losing other stores', (
    tester,
  ) async {
    tester.platformDispatcher.localeTestValue = const Locale('de', 'DE');
    addTearDown(tester.platformDispatcher.clearLocaleTestValue);
    final o = await pumpFirstStart(tester, storeApps: true);
    await tapFirst(tester, 'start-go');
    await tapFirst(tester, 'first-options');
    await tapFirst(tester, 'onboarding-store-Lidl');
    await tapFirst(tester, 'onboarding-store-REWE');
    await tapFirst(tester, 'first-options-done');
    expect(o.onboarding.state?.stores, isEmpty);
    await tapFirst(tester, 'store-app-back');
    expect(o.onboarding.state?.stores, isEmpty);
    await tapFirst(tester, 'first-options-done');
    await tapFirst(tester, 'store-app-Lidl-lidl-DE');
    await shoot('shortcut-group');
    await tapFirst(tester, 'store-app-connect');
    final saved = o.onboarding.state!.stores;
    expect(saved.map((s) => s.name), ['Lidl', 'REWE']);
    expect(saved.first.chain, (chain: 'lidl', country: 'DE'));
    expect(saved.last.chain, isNull);
    await tapFirst(tester, 'first-options');
    await tester.enterText(firstKey('onboarding-name-field'), 'Dinner');
    await tapFirst(tester, 'first-options-done');
    expect(firstKey('store-app-back'), findsNothing);
    expect(o.onboarding.state!.stores, saved);
  });

  testWidgets('Skip refers to apps only, never the chosen stores', (
    tester,
  ) async {
    tester.platformDispatcher.localeTestValue = const Locale('de', 'DE');
    addTearDown(tester.platformDispatcher.clearLocaleTestValue);
    final o = await pumpFirstStart(tester, storeApps: true);
    await tapFirst(tester, 'start-go');
    await tapFirst(tester, 'first-options');
    await tapFirst(tester, 'onboarding-store-REWE');
    await tapFirst(tester, 'onboarding-store-own');
    await tester.enterText(firstKey('store-new-field'), 'By the park');
    await tester.pumpAndSettle();
    await tapFirst(tester, 'first-options-done');
    await tapFirst(tester, 'store-app-skip');
    final saved = o.onboarding.state!.stores;
    expect(saved.map((s) => s.name), ['REWE', 'By the park']);
    expect(saved.every((s) => s.chain == null), isTrue);
  });

  testWidgets('stores are optional and changes apply only on Done', (
    tester,
  ) async {
    final o = await pumpFirstStart(tester);
    await tapFirst(tester, 'start-go');
    final original = o.onboarding.state;
    await tapFirst(tester, 'first-options');
    await tester.enterText(firstKey('onboarding-name-field'), '   ');
    await tapFirst(tester, 'onboarding-store-Lidl');
    await tapFirst(tester, 'first-options-done');
    expect(firstKey('first-options-done'), findsOneWidget);
    expect(o.onboarding.state, original);
    await tester.enterText(firstKey('onboarding-name-field'), 'House');
    await tapFirst(tester, 'first-options-cancel');
    expect(o.onboarding.state, original);
    await tapFirst(tester, 'first-add-Salt');
    await tapFirst(tester, 'first-field');
    await tester.enterText(firstKey('onboarding-need-field'), ' salt  ');
    await tester.pumpAndSettle();
    await tapFirst(tester, 'first-choice-0');
    expect(o.onboarding.state?.items.single.text, 'Salt');
    await tester.tap(
      find.descendant(
        of: firstKey('onboarding-need-item-Salt'),
        matching: find.byType(IconButton),
      ),
    );
    await tester.pumpAndSettle();
    expect(firstKey('first-add-Salt'), findsOneWidget);
    expect(o.onboarding.state!.items, isEmpty);
  });

  testWidgets('keyboard selection, closing, and submitting before next frame', (
    tester,
  ) async {
    final o = await pumpFirstStart(tester);
    await tapFirst(tester, 'start-go');
    await tapFirst(tester, 'first-field');
    await tester.sendKeyEvent(LogicalKeyboardKey.escape);
    await tester.pumpAndSettle();
    expect(o.onboarding.state?.items, isEmpty);
    await tapFirst(tester, 'first-field');
    await tester.enterText(firstKey('onboarding-need-field'), '2 bananas');
    await tester.pumpAndSettle();
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
    await tester.pumpAndSettle();
    await tester.testTextInput.receiveAction(TextInputAction.done);
    await tester.pumpAndSettle();
    expect(o.onboarding.state?.items.single.text, '2 Banana bread');
    await tapFirst(tester, 'first-field');
    tester.testTextInput.enterText('Vitamin B12');
    await tester.testTextInput.receiveAction(TextInputAction.done);
    await tester.pumpAndSettle();
    expect(o.onboarding.state?.items.last.text, 'Vitamin B12');
  });

  testWidgets(
    'a failed item write retries the existing list with the same id',
    (tester) async {
      final o = await pumpFirstStart(
        tester,
        session: const NeedsHousehold('peter', independent: true),
        draft: const OnboardingDraft(step: OnboardingStep.who),
      );
      await tapFirst(tester, 'first-add-Toothpaste');
      final before = o.onboarding.state!.items.single;
      o.backend.fail = HouseholdProblem.offline;
      await tapFirst(tester, 'onboarding-private-list');
      expect(firstKey('onboarding-setup-problem'), findsOneWidget);
      expect(o.onboarding.state?.items.single, before);
      await shoot('retry');
      await tapFirst(tester, 'onboarding-setup-retry');
      expect(o.session.creates, hasLength(1));
      expect(o.backend.items['home'], [before]);
      expect(o.onboarding.state, isNull);
    },
  );

  testWidgets('the existing account route does not start a new draft', (
    tester,
  ) async {
    final o = await pumpFirstStart(tester);
    await tapFirst(tester, 'start-log-in');
    await shoot('login');
    expect(o.onboarding.state, isNull);
    expect(firstKey('login-new'), findsOneWidget);
  });

  testWidgets('the household model keeps its questions and skips', (
    tester,
  ) async {
    final o = await pumpFirstStart(tester, independent: false);
    await tapFirst(tester, 'start-go');
    expect(firstKey('first-field'), findsNothing);
    await tapFirst(tester, 'onboarding-kind-family');
    await tapFirst(tester, 'onboarding-next');
    expect(o.onboarding.state?.step, OnboardingStep.name);
    await tapFirst(tester, 'onboarding-next');
    expect(o.onboarding.state?.step, OnboardingStep.stores);
    await tapFirst(tester, 'onboarding-skip');
    expect(o.onboarding.state?.step, OnboardingStep.need);
    expect(firstKey('first-options'), findsNothing);
    await tapFirst(tester, 'first-add-Milk');
    await tapFirst(tester, 'onboarding-next');
    expect(o.onboarding.state?.step, OnboardingStep.account);
    expect(o.onboarding.state?.privateList, isFalse);
  });

  testWidgets('an independent list without Market keeps its original steps', (
    tester,
  ) async {
    final o = await pumpFirstStart(tester, market: false);
    await tapFirst(tester, 'start-go');
    expect(firstKey('first-field'), findsNothing);
    await tapFirst(tester, 'onboarding-private-list');
    expect(o.onboarding.state?.step, OnboardingStep.name);
  });

  for (final (label, size, scale, top, keyboard) in [
    ('small', const Size(320, 568), 1.0, 20.0, 260.0),
    ('wide', const Size(1180, 820), 1.0, 0.0, 0.0),
    ('landscape', const Size(780, 358), 1.0, 0.0, 220.0),
    ('shallow', const Size(640, 320), 1.0, 0.0, 222.0),
    ('large', const Size(320, 568), 2.0, 20.0, 231.0),
    ('largest', const Size(358, 780), 3.1, 47.0, 300.0),
  ]) {
    testWidgets('a first list fits $label in German with the keyboard up', (
      tester,
    ) async {
      final o = await pumpFirstStart(
        tester,
        size: size,
        scale: scale,
        locale: _de,
        top: top,
        bottom: top > 20 ? 34 : 0,
        palette: MarketPalette.berry,
        brightness: Brightness.dark,
      );
      await shoot('$label-welcome');
      if (scale == 1) {
        expect(firstKey('start-go').hitTestable(), findsOneWidget);
      }
      await tapFirst(tester, 'start-go');
      await shoot('$label-first');
      await tapFirst(tester, 'first-add-Zahnpasta');
      expect(o.onboarding.state?.items.single.text, 'Zahnpasta');
      await tapFirst(tester, 'first-options');
      await shoot('$label-options');
      await tapFirst(tester, 'first-options-cancel');
      await tapFirst(tester, 'first-field');
      tester.view
        ..padding = FakeViewPadding(top: top * 3)
        ..viewInsets = FakeViewPadding(bottom: keyboard * 3);
      await tester.enterText(firstKey('onboarding-need-field'), '3 Äpfel');
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      await shoot('$label-input');
      expect(firstKey('onboarding-need-field').hitTestable(), findsOneWidget);
      await tapFirst(tester, 'first-choice-0');
      tester.view.viewInsets = FakeViewPadding.zero;
      await tester.pumpAndSettle();
      expect(o.onboarding.state?.items.last.text, '3 Äpfel');
      await tapFirst(tester, 'onboarding-private-list');
      await shoot('$label-account');
      final mail = firstKey('login-email');
      await tester.ensureVisible(mail);
      await tester.pumpAndSettle();
      await tester.enterText(mail, 'first@example.test');
      tester.view.viewInsets = FakeViewPadding(bottom: keyboard * 3);
      await tester.pumpAndSettle();
      await tester.ensureVisible(mail);
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      expect(find.text('first@example.test'), findsOneWidget);
      await shoot('$label-mail');
      tester.view.viewInsets = FakeViewPadding.zero;
      await tester.pumpAndSettle();
      for (final key in ['legal-imprint', 'legal-privacy']) {
        final target = firstKey(key);
        if (target.evaluate().isEmpty) {
          await tester.scrollUntilVisible(
            target,
            130,
            scrollable: find.descendant(
              of: firstKey('onboarding-account'),
              matching: find.byWidgetPredicate(
                (w) => w is Scrollable && w.axisDirection == AxisDirection.down,
              ),
            ),
          );
        }
        await tester.ensureVisible(target);
        await tester.pumpAndSettle();
        expect(target.hitTestable(), findsOneWidget);
      }
      expect(o.onboarding.state?.step, OnboardingStep.account);
    });
  }

  testWidgets('large type keeps the real list actions reachable', (
    tester,
  ) async {
    await pumpFirstList(
      tester,
      locale: _de,
      scale: 2,
      size: const Size(320, 568),
      palette: MarketPalette.tomato,
      brightness: Brightness.dark,
    );
    await shoot('large-empty');
    await tapFirst(tester, 'first-add-Zahnpasta');
    await tapFirst(tester, 'add-sheet-grabber');
    await tester.ensureVisible(checkboxForItem('Zahnpasta'));
    await tester.pumpAndSettle();
    expect(checkboxForItem('Zahnpasta').hitTestable(), findsOneWidget);
  });

  for (final create in [true, false]) {
    testWidgets('a late Market flag keeps form input (create $create)', (
      tester,
    ) async {
      await pumpFirstStart(
        tester,
        market: false,
        draft: create
            ? const OnboardingDraft(
                step: OnboardingStep.account,
                privateList: true,
              )
            : null,
      );
      if (!create) {
        await tapFirst(tester, 'start-log-in');
      }
      final mail = firstKey('login-email');
      final flags = tester.element(mail).read<Flags>();
      const address = 'shopper@example.test';
      await tester.enterText(mail, address);
      for (final enabled in [true, false]) {
        flags.replace({for (final flag in marketFlags) flag: enabled});
        await tester.pumpAndSettle();
        expect(find.text(address), findsOneWidget);
        expect(tester.takeException(), isNull);
      }
    });
  }

  testWidgets('account setup with providers keeps email and legal links', (
    tester,
  ) async {
    await pumpFirstStart(tester, providers: true);
    await tapFirst(tester, 'start-go');
    await tapFirst(tester, 'first-add-Milk');
    await tapFirst(tester, 'onboarding-private-list');
    expect(firstKey('login-email'), findsOneWidget);
    await shoot('providers');
  });

  testWidgets('no household on sign-in keeps new list, join and sign-out', (
    tester,
  ) async {
    final o = await pumpFirstStart(
      tester,
      session: const NeedsHousehold('peter', independent: true),
    );
    expect(firstKey('onboarding-join'), findsOneWidget);
    expect(firstKey('account-delete'), findsOneWidget);
    expect(find.byIcon(Icons.logout), findsOneWidget);
    await shoot('signed-in');
    await tapFirst(tester, 'onboarding-create');
    await shoot('create');
    expect(firstKey('create-household'), findsOneWidget);
    expect(o.session.creates, isEmpty);
    await tester.enterText(firstKey('household-name'), 'Errands');
    await tapFirst(tester, 'onboarding-store-Lidl');
    await tapFirst(tester, 'create-household');
    expect(o.session.creates, [('Errands', 'Lidl')]);
  });

  testWidgets('a signed-in invite keeps its confirmation gate', (tester) async {
    final o = await pumpFirstStart(
      tester,
      session: const NeedsHousehold('peter', independent: true),
    );
    await tapFirst(tester, 'onboarding-join');
    expect(firstKey('invite-code'), findsOneWidget);
    await shoot('accept');
    await tapFirst(tester, 'join-cancel');
    expect(o.session.joins, isEmpty);
    expect(firstKey('onboarding-join'), findsOneWidget);
  });

  testWidgets('an offline draft stays private when the list pilot turns off', (
    tester,
  ) async {
    final o = await pumpFirstStart(tester);
    await tapFirst(tester, 'start-go');
    await tapFirst(tester, 'first-add-Salt');
    await tester.runAsync(() => o.onboarding.saved);
    final draft = OnboardingDraft.fromJson(jsonDecode(o.onboardingStore.json!));
    expect(draft!.privateList, isTrue);
    await tapFirst(tester, 'onboarding-private-list');
    const group = Household(id: 'old', name: 'Group');
    o.session.emit(const InHousehold('peter', group, [group]));
    await tester.pumpAndSettle();
    expect(o.session.creates, isEmpty);
    expect(o.backend.items, isEmpty);
    expect(o.onboarding.state?.items, draft.items);
    expect(firstKey('onboarding-setup-problem'), findsOneWidget);
    expect(find.textContaining('household'), findsNothing);
    expect(find.text('Your list is still on this device.'), findsOneWidget);
  });
}
