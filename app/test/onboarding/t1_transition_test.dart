import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/onboarding/draft.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../household/harness.dart';
import 'guided_start_test.dart' show answered;

final _l10n = lookupAppLocalizations(const Locale('de'));

final _next = find.byKey(const ValueKey('onboarding-next'));

Rect _chrome(WidgetTester tester) => tester.getRect(find.byType(MarketHeader));

void _expectChromeStill(WidgetTester tester, Rect before, String moment) {
  expect(_chrome(tester), before, reason: 'header at $moment');
}

/// Runs a step change with [act] and checks the chrome stays still, the
/// body slides in from the side [forward] says, and every „Weiter“ sits
/// where it rests on its own step.
Future<void> _change(
  WidgetTester tester, {
  required Future<void> Function() act,
  required String incomingHeading,
  required bool forward,
}) async {
  final before = _chrome(tester);
  final nextBefore = _next.evaluate().isEmpty ? null : tester.getRect(_next);

  await act();
  await tester.pump();
  await tester.pump(const Duration(milliseconds: 150));
  _expectChromeStill(tester, before, 'mid-animation');
  final heading = find.text(incomingHeading);
  final headingMid = tester.getRect(heading).left;
  final nextsMid = [
    for (var i = 0; i < _next.evaluate().length; i++)
      tester.getRect(_next.at(i)),
  ];

  await tester.pumpAndSettle();
  _expectChromeStill(tester, before, 'after');
  final headingAfter = tester.getRect(heading).left;
  if (forward) {
    expect(headingMid, greaterThan(headingAfter), reason: 'in from the right');
  } else {
    expect(headingMid, lessThan(headingAfter), reason: 'in from the left');
  }
  final nextAfter = _next.evaluate().isEmpty ? null : tester.getRect(_next);
  expect(nextsMid, isNotEmpty);
  // The full first-list page slides with its action. The forms dock theirs.
  if (nextAfter == null) {
    expect(nextsMid.single.left, lessThan(nextBefore!.left));
    return;
  }
  for (final rect in nextsMid) {
    expect(
      rect,
      anyOf([?nextBefore, nextAfter].map(equals).toList()),
      reason: 'Weiter mid-animation at its resting place',
    );
  }
}

void main() {
  testWidgets('the header and the docked Weiter stay still; only '
      'the body slides, mirrored going back', (tester) async {
    await pumpOnboarding(
      tester,
      location: '/start/name',
      draft: answered(OnboardingStep.name),
    );
    await _change(
      tester,
      act: () => tester.tap(_next),
      incomingHeading: _l10n.storesStepTitle,
      forward: true,
    );
    await _change(
      tester,
      act: () => tester.tap(find.byType(BackButton)),
      incomingHeading: _l10n.flatNameTitle,
      forward: false,
    );
  });

  testWidgets('need to account keeps the header in place', (tester) async {
    await pumpOnboarding(
      tester,
      location: '/start/need',
      draft: answered(OnboardingStep.need),
      session: const SignedOut(),
    );
    await _change(
      tester,
      act: () => tester.tap(_next),
      incomingHeading: _l10n.accountStepTitle,
      forward: true,
    );
  });

  testWidgets('Weiter closes the keyboard in the frame the step changes', (
    tester,
  ) async {
    await pumpOnboarding(
      tester,
      location: '/start/name',
      draft: answered(OnboardingStep.name),
    );
    final field = find.byKey(const ValueKey('household-name'));
    bool focused() => tester
        .widget<EditableText>(
          find.descendant(of: field, matching: find.byType(EditableText)),
        )
        .focusNode
        .hasFocus;
    await tester.tap(field);
    await tester.pump();
    expect(focused(), isTrue);

    await tester.tap(_next);
    await tester.pump();
    expect(find.text(_l10n.storesStepTitle), findsOneWidget);
    expect(focused(), isFalse);
    await tester.pumpAndSettle();
  });

  for (final (flag, set) in [
    (
      'disableAnimations',
      (WidgetTester tester) =>
          tester.platformDispatcher.accessibilityFeaturesTestValue =
              const FakeAccessibilityFeatures(disableAnimations: true),
    ),
    (
      'reduceMotion',
      (WidgetTester tester) =>
          tester.platformDispatcher.accessibilityFeaturesTestValue =
              const FakeAccessibilityFeatures(reduceMotion: true),
    ),
  ]) {
    testWidgets('$flag: the new step appears at once', (tester) async {
      set(tester);
      addTearDown(
        tester.platformDispatcher.clearAccessibilityFeaturesTestValue,
      );
      await pumpOnboarding(
        tester,
        location: '/start/name',
        draft: answered(OnboardingStep.name),
      );
      final before = _chrome(tester);
      await tester.tap(_next);
      await tester.pump();
      expect(find.text(_l10n.flatNameTitle), findsNothing);
      expect(find.text(_l10n.storesStepTitle), findsOneWidget);
      _expectChromeStill(tester, before, 'at once');
      final settled = tester.getRect(find.text(_l10n.storesStepTitle));
      await tester.pumpAndSettle();
      expect(tester.getRect(find.text(_l10n.storesStepTitle)), settled);
    });

    testWidgets('$flag: enabling it finishes an active transition', (
      tester,
    ) async {
      addTearDown(
        tester.platformDispatcher.clearAccessibilityFeaturesTestValue,
      );
      await pumpOnboarding(
        tester,
        location: '/start/name',
        draft: answered(OnboardingStep.name),
      );
      await tester.tap(_next);
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 100));
      expect(find.text(_l10n.flatNameTitle), findsOneWidget);
      set(tester);
      await tester.pump();
      expect(find.text(_l10n.flatNameTitle), findsNothing);
      expect(find.text(_l10n.storesStepTitle), findsOneWidget);
      final settled = tester.getRect(find.text(_l10n.storesStepTitle));
      await tester.pumpAndSettle();
      expect(tester.getRect(find.text(_l10n.storesStepTitle)), settled);
    });
  }

  testWidgets('during a change screen readers find one Weiter', (tester) async {
    final semantics = tester.ensureSemantics();
    await pumpOnboarding(
      tester,
      location: '/start/name',
      draft: answered(OnboardingStep.name),
    );
    await tester.tap(_next);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 150));
    expect(_next, findsNWidgets(2), reason: 'both steps on screen');
    expect(find.semantics.byLabel(_l10n.onboardingNext), findsOne);
    await tester.pumpAndSettle();
    semantics.dispose();
  });
}
