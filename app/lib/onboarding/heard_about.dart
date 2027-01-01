import 'dart:math';

import 'package:family_groceries/analytics/analytics.dart';
import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/design/word_wrap.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/onboarding/draft.dart';
import 'package:family_groceries/onboarding/onboarding_cubit.dart';
import 'package:family_groceries/onboarding/onboarding_frame.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

/// Shared flags can be available even without consent.
String? heardAboutInstall(BuildContext context) {
  final analytics = context.read<Analytics?>();
  if (analytics == null ||
      !analytics.hasReferralConsent ||
      !analytics.internalNow ||
      !(context.read<Flags?>()?.isOn(heardAboutFlag) ?? false)) {
    return null;
  }
  final uri = GoRouterState.of(context).uri;
  final next = Uri.tryParse(uri.queryParameters['next'] ?? '');
  final session = context.read<SessionCubit>();
  if (session.pendingInvite?.code != null ||
      uri.queryParameters.containsKey('invite') ||
      next?.pathSegments.firstOrNull == 'join') {
    return null;
  }
  return switch (session.state) {
    SignedOut() when analytics.anonymousInstall => analytics.flagInstallId,
    NeedsHousehold(requests: []) => analytics.flagInstallId,
    _ => null,
  };
}

List<(String, String)> heardAboutAnswers(AppLocalizations t, String install) {
  // Fold the complete UUID to a reproducible seed across VM and web.
  final seed = install.codeUnits.fold(0, (a, b) => (31 * a + b) & 0x7fffffff);
  return [
      ('x', t.heardAboutX),
      ('linkedin', t.heardAboutLinkedin),
      ('instagram', t.heardAboutInstagram),
      ('youtube', t.heardAboutYoutube),
      ('tiktok', t.heardAboutTiktok),
      ('friend_family', t.heardAboutFriend),
      ('store_search', t.heardAboutStore),
      ('google_search', t.heardAboutGoogle),
      ('ai', t.heardAboutAi),
      ('forum', t.heardAboutForum),
    ]
    ..shuffle(Random(seed))
    ..add(('other', t.heardAboutOther));
}

class const HeardAboutStep({super.key}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final onboarding = context.read<OnboardingCubit>();
    context
      ..watch<Analytics>()
      ..watch<Flags>()
      ..watch<SessionCubit>();
    void advance([String? source]) {
      if (!context.mounted ||
          onboarding.state?.step != OnboardingStep.heardAbout) {
        return;
      }
      final send = source != null && heardAboutInstall(context) != null;
      onboarding.at(
        context.read<SessionCubit>().state is SignedOut
            ? OnboardingStep.account
            : OnboardingStep.setup,
      );
      if (send) {
        onboarding.analytics?.trackReferral(source);
      }
    }

    final install = heardAboutInstall(context);
    if (install == null) {
      WidgetsBinding.instance.addPostFrameCallback((_) => advance());
      return const SizedBox.shrink();
    }
    final t = AppLocalizations.of(context);
    final c = marketColors(context);
    return OnboardingStepPage(
      step: OnboardingStep.heardAbout,
      footer: SizedBox(
        width: double.infinity,
        child: OutlinedButton(
          key: const ValueKey('onboarding-skip'),
          onPressed: () => advance('skipped'),
          child: HlWordWrapText(t.onboardingSkip, textAlign: TextAlign.center),
        ),
      ),
      children: [
        Semantics(
          header: true,
          child: HlWordWrapText(
            t.heardAboutTitle,
            style:
                (MediaQuery.textScalerOf(context).scale(MarketTokens.body) > 30
                        ? MarketType.action
                        : MarketType.section)
                    .copyWith(color: c.text),
          ),
        ),
        const SizedBox(height: HlSpace.s3),
        HlWordWrapText(
          t.heardAboutReason,
          style: MarketType.detail.copyWith(color: c.text),
        ),
        const SizedBox(height: HlSpace.s4),
        for (final (source, label) in heardAboutAnswers(t, install)) ...[
          OutlinedButton(
            key: ValueKey('heard-about-$source'),
            onPressed: () => advance(source),
            child: Row(
              spacing: HlSpace.s3,
              children: [
                const Icon(Icons.radio_button_unchecked, size: 20),
                Expanded(child: HlWordWrapText(label)),
              ],
            ),
          ),
          const SizedBox(height: HlSpace.s2),
        ],
      ],
    );
  }
}
