import 'dart:async';

import 'package:family_groceries/core/market_preference.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_confirm.dart';
import 'package:family_groceries/design/market_setup.dart';
import 'package:family_groceries/design/motion.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/onboarding/draft.dart';
import 'package:family_groceries/onboarding/onboarding_cubit.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:family_groceries/shell/router.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

/// Legacy drafts retain their original progress numbers.
const countedSteps = [
  OnboardingStep.usage,
  OnboardingStep.who,
  OnboardingStep.name,
  OnboardingStep.stores,
  OnboardingStep.need,
  OnboardingStep.account,
];

/// These screens share the animated page. The private-list question
/// follows who and does not change the numbering of legacy drafts.
final transitionSteps = [...countedSteps]
  ..insert(
    countedSteps.indexOf(OnboardingStep.account),
    OnboardingStep.heardAbout,
  );

/// The app bar of [step]: the step its back button returns to (none on the
/// first question), and whether it has the X that leaves the guided start
/// (the invite step has „Später“ instead).
({OnboardingStep? back, bool exit}) _chrome(OnboardingStep step) =>
    switch (step) {
      OnboardingStep.usage || OnboardingStep.who => (back: null, exit: true),
      OnboardingStep.name => (back: OnboardingStep.who, exit: true),
      OnboardingStep.stores => (back: OnboardingStep.name, exit: true),
      OnboardingStep.need => (back: OnboardingStep.stores, exit: true),
      OnboardingStep.heardAbout ||
      OnboardingStep.account => (back: OnboardingStep.who, exit: true),
      // Pages of their own, never in the shell.
      OnboardingStep.join || OnboardingStep.setup => (back: null, exit: true),
    };

/// The counted steps' one page (job 454): the app bar titled with the
/// progress („Schritt 3 von 7“, which always fits the bar), the bar under
/// it, and the step's [body]. Only the body changes between steps: the old
/// one slides out and fades as the new one comes in, from the right going
/// on and from the left going back; reduced motion changes steps at once.
class const OnboardingSteps({
  required final OnboardingStep step,

  /// The screen of a step, an [OnboardingStepLayout].
  required final Widget Function(OnboardingStep) body,
  super.key,
}) extends StatefulWidget {
  @override
  State<OnboardingSteps> createState() => _OnboardingStepsState();
}

class _OnboardingStepsState()
    extends State<OnboardingSteps>
    with SingleTickerProviderStateMixin {
  late final _transition =
      AnimationController(
        vsync: this,
        value: 1,
        animationBehavior: AnimationBehavior.preserve,
      )..addStatusListener((status) {
        if (status == AnimationStatus.completed && _outgoing != null) {
          setState(() => _outgoing = null);
        }
      });

  /// Counts step changes: every visit of a step is a fresh screen, as a new
  /// route was.
  var _visit = 0;
  // A late preview flag may change the chrome during account entry.
  final _layers = GlobalKey();
  ({OnboardingStep step, int visit})? _outgoing;
  var _back = false;

  void _finishTransition() {
    _transition.stop();
    _outgoing = null;
    _transition.value = 1;
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (hlReduceMotion(context) && _outgoing != null) {
      _finishTransition();
    }
  }

  @override
  void didUpdateWidget(OnboardingSteps old) {
    super.didUpdateWidget(old);
    if (old.step == widget.step) {
      return;
    }
    // The keyboard closes as the step leaves, not after (OB-Q1).
    FocusManager.instance.primaryFocus?.unfocus();
    final outgoing = (step: old.step, visit: _visit);
    _visit++;
    _back =
        transitionSteps.indexOf(widget.step) <
        transitionSteps.indexOf(old.step);
    if (hlReduceMotion(context)) {
      _finishTransition();
    } else {
      _outgoing = outgoing;
      _transition.duration = const Duration(milliseconds: 300);
      _transition.forward(from: 0);
    }
  }

  @override
  void dispose() {
    _transition.dispose();
    super.dispose();
  }

  Widget _layer(
    ({OnboardingStep step, int visit}) layer, {
    required bool incoming,
  }) {
    final rtl = Directionality.of(context) == TextDirection.rtl;
    final distance = 28.0 * (_back ? -1 : 1) * (rtl ? -1 : 1);
    final standard = _transition.drive(CurveTween(curve: HlEasing.standard));
    final (Animation<double> opacity, Animation<double> x) = switch (incoming) {
      true => (
        _transition.drive(
          CurveTween(curve: const Interval(0.3, 1, curve: Cubic(0, 0, 0, 1))),
        ),
        standard.drive(Tween<double>(begin: distance, end: 0)),
      ),
      false => (
        _transition.drive(
          Tween<double>(begin: 1, end: 0).chain(
            CurveTween(
              curve: const Interval(0, 0.3, curve: Cubic(0.3, 0, 1, 1)),
            ),
          ),
        ),
        standard.drive(Tween<double>(begin: 0, end: -distance)),
      ),
    };
    // The same widgets in and out, so the outgoing screen keeps its state.
    return KeyedSubtree(
      key: ValueKey(layer),
      child: IgnorePointer(
        ignoring: !incoming,
        // One „Weiter“ for screen readers. A new route scope, as a new page
        // gave: the web focuses the new step's heading, the apps announce
        // the change.
        child: ExcludeSemantics(
          excluding: !incoming,
          child: Semantics(
            scopesRoute: true,
            explicitChildNodes: true,
            child: FadeTransition(
              opacity: opacity,
              alwaysIncludeSemantics: true,
              child: _BodyOffset(x: x, child: widget.body(layer.step)),
            ),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final palette = MarketPreference.of(context);
    final chrome = _chrome(widget.step);
    final exit = chrome.exit;
    final back = chrome.back;
    void goBack() {
      if (back != null) {
        // Before the step changes: the arrow stays on screen, and a focus
        // it still holds when the new step's route scope appears keeps the
        // web from focusing the step's heading.
        FocusManager.instance.primaryFocus?.unfocus();
        final onboarding = context.read<OnboardingCubit>();
        if (onboarding.state?.guestBackup ?? false) {
          onboarding.discard();
        } else {
          onboarding.at(back);
        }
      }
    }

    final layers = Stack(
      key: _layers,
      fit: StackFit.expand,
      children: [
        if (_outgoing case final outgoing?) _layer(outgoing, incoming: false),
        _layer((step: widget.step, visit: _visit), incoming: true),
      ],
    );
    final t = AppLocalizations.of(context);
    final title = switch (widget.step) {
      OnboardingStep.usage => t.analyticsSection,
      OnboardingStep.who => t.flatFirst,
      OnboardingStep.account => t.account,
      OnboardingStep.need => t.listMain,
      _ => onboardingProgressText(context, widget.step),
    };
    return PopScope(
      // Android's back without a step to return to: signed out to the
      // first screen, the route under every step. Signed in, that screen
      // („Schon ein Konto? Anmelden“) is not theirs, and a pop runs no
      // redirect, so back stays on the step.
      canPop: back == null && context.watch<SessionCubit>().state is SignedOut,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) {
          goBack();
        }
      },
      child: MarketSetupPage(
        palette: palette,
        title: title,
        onBack: back == null ? null : goBack,
        leading: exit ? const OnboardingExitButton() : null,
        actions: [if (back != null && exit) const OnboardingExitButton()],
        body: layers,
      ),
    );
  }
}

/// How far a step's body is moved sideways, for [OnboardingStepLayout].
class const _BodyOffset({
  required final Animation<double> x,
  required super.child,
}) extends InheritedWidget {
  @override
  bool updateShouldNotify(_BodyOffset old) => old.x != x;
}

/// A counted step's screen: its [body], which slides between steps, and
/// the [footer] docked under it (the step's buttons), which only fades and
/// stays above the keyboard.
class const OnboardingStepLayout({
  required final Widget body,
  final Widget? footer,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final x =
        context.dependOnInheritedWidgetOfExactType<_BodyOffset>()?.x ??
        const AlwaysStoppedAnimation<double>(0);
    return Column(
      children: [
        Expanded(
          child: AnimatedBuilder(
            animation: x,
            builder: (_, body) =>
                Transform.translate(offset: Offset(x.value, 0), child: body),
            child: body,
          ),
        ),
        if (footer case final footer?)
          SafeArea(
            top: false,
            child: Center(
              child: SizedBox(
                width: 420,
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(24, 12, 24, 24),
                  child: footer,
                ),
              ),
            ),
          ),
      ],
    );
  }
}

/// One counted step's [OnboardingStepLayout]: the step's question as the
/// heading (it wraps) over [children] in one centred list, at most 420
/// wide, and the [footer] docked under it.
class const OnboardingStepPage({
  required final OnboardingStep step,
  required final List<Widget> children,

  /// The question; none where [children] bring their own heading.
  final String? title,
  final Widget? footer,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) => OnboardingStepLayout(
    footer: footer,
    body: Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 420),
        child: ListView(
          key: ValueKey('onboarding-${step.name}'),
          // Clear of the home indicator when no footer is.
          padding:
              EdgeInsets.all(step == OnboardingStep.usage ? HlSpace.s4 : 24)
                  .add(
                    EdgeInsets.only(
                      bottom: footer == null
                          ? MediaQuery.paddingOf(context).bottom
                          : 0,
                    ),
                  ),
          shrinkWrap: true,
          children: [
            if (title case final title?) ...[
              OnboardingHeading(title),
              const SizedBox(height: HlSpace.s3),
            ],
            ...children,
          ],
        ),
      ),
    ),
  );
}

/// Count the private flow separately from older guided drafts.
String onboardingProgressText(BuildContext context, OnboardingStep step) {
  final t = AppLocalizations.of(context);
  if (step == OnboardingStep.heardAbout) {
    final position =
        context.watch<OnboardingCubit>().state?.heardAboutPosition ?? 2;
    final account = context.watch<SessionCubit>().state is SignedOut;
    return t.onboardingProgress(position, position + (account ? 1 : 0));
  }
  return t.onboardingProgress(
    countedSteps.indexOf(step) + 1,
    countedSteps.length,
  );
}

/// A step’s question, the page heading.
class const OnboardingHeading(final String text, {super.key})
    extends StatelessWidget {
  @override
  Widget build(BuildContext context) => Semantics(
    header: true,
    child: Text(
      text,
      style:
          (MarketSign.compact(context) ? MarketType.section : MarketType.sheet)
              .copyWith(color: marketColors(context).text),
    ),
  );
}

/// What the leave dialog chose.
enum _Leave() {
  signIn,
  signOut,
  discard,
}

/// The X on every step of the guided start: leave it to sign in instead
/// (signed out; the progress stays on the device), sign out (signed in),
/// or drop the progress.
class const OnboardingExitButton({super.key}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) => IconButton(
    key: const ValueKey('onboarding-exit'),
    style: marketControl(marketColors(context), onCover: true, title: true)
        .copyWith(
          minimumSize: const WidgetStatePropertyAll(Size.square(HlSize.target)),
        ),
    tooltip: AppLocalizations.of(context).onboardingExit,
    icon: const Icon(Icons.close),
    onPressed: () => unawaited(_leave(context)),
  );

  Future<void> _leave(BuildContext context) async {
    final l10n = AppLocalizations.of(context);
    final session = context.read<SessionCubit>();
    final onboarding = context.read<OnboardingCubit>();
    final signedIn = session.state is! SignedOut;
    final choice = await showDialog<_Leave>(
      context: context,
      builder: (dialog) {
        final c = marketColors(dialog);

        return MarketDecision(
          key: const ValueKey('onboarding-exit-dialog'),
          colors: c,
          question: l10n.onboardingExitTitle,
          confirm: l10n.onboardingExitStay,
          cancel: l10n.onboardingExitDiscard,
          extra: signedIn ? l10n.signOut : l10n.onboardingExitLogIn,
          confirmKey: const ValueKey('onboarding-exit-stay'),
          cancelKey: const ValueKey('onboarding-exit-discard'),
          extraKey: ValueKey(
            signedIn ? 'onboarding-exit-sign-out' : 'onboarding-exit-sign-in',
          ),
          cancelDestructive: true,
          onConfirm: () => Navigator.pop(dialog),
          onCancel: () => Navigator.pop(dialog, _Leave.discard),
          onExtra: () =>
              Navigator.pop(dialog, signedIn ? _Leave.signOut : _Leave.signIn),
          child: Text(l10n.onboardingExitBody),
        );
      },
    );
    if (!context.mounted) {
      return;
    }
    switch (choice) {
      case _Leave.signIn:
        if (onboarding.state?.step == OnboardingStep.heardAbout) {
          onboarding.at(OnboardingStep.account);
        }
        goToSignIn(context);
      case _Leave.signOut:
        if (onboarding.state?.step == OnboardingStep.heardAbout) {
          onboarding.at(OnboardingStep.who);
        }
        await session.signOut();
      case _Leave.discard:
        onboarding.discard();
      case null:
        break;
    }
  }
}
