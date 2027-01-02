import 'package:family_groceries/analytics/analytics.dart';
import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/legal_links.dart';
import 'package:family_groceries/core/market_preference.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/design/market_first.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/design/word_wrap.dart';
import 'package:family_groceries/household/paste_invite.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/onboarding/onboarding_cubit.dart';
import 'package:family_groceries/shell/router.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

/// The first screen signed out (job 168b): the app icon and wordmark, what
/// Snacklist is, „Los geht's“ into the guided start (the usage-data question
/// first, unless this install answered it), „Ich habe schon ein Konto“
/// and „Einladung einfügen“ for a join link copied before the install. With
/// JH2 (job 271) only „Los geht's“ and „Ich habe schon ein Konto“:
/// joining is the name step's. The router moves on once the draft exists.
class const StartScreen({super.key}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);

    final jh2 = context.select<Flags?, bool>(
      (f) => f?.isOn(joinHouseholdJh2Flag) ?? false,
    );
    final onboarding = context.watch<OnboardingCubit>();
    final draft = onboarding.state;
    if (draft?.r2 != null &&
        (draft!.userId == null || r2OwnerMatches(context, draft.userId))) {
      return const R2Screen();
    }
    void begin() {
      if (onboarding.state?.r2 != null) {
        goToSignIn(context);
        return;
      }
      if (r2Enabled(context) && onboarding.state == null) {
        onboarding.startR2();
        return;
      }
      onboarding.start(askUsage: context.read<Analytics>().asksConsent);
    }

    final signIn = jh2 ? l10n.jh2StartHaveAccount : l10n.startLogIn;
    final palette = MarketPreference.of(context);

    return MarketSurface(
      palette: palette,
      child: _MarketStart(
        onStart: begin,
        onSignIn: () => goToSignIn(context),
        signIn: signIn,
        paste: !jh2,
      ),
    );
  }
}

class const _MarketStart({
  required final VoidCallback onStart,
  required final VoidCallback onSignIn,
  required final String signIn,
  required final bool paste,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final c = marketColors(context);
    final viewport = MediaQuery.sizeOf(context);
    final short =
        viewport.height < 500 ||
        (viewport.width <= 430 && viewport.height < viewport.width * 1.94);
    // Keep the story legible as whole words when the reader requests
    // extra-large type. The chosen style still uses the full system scale.
    final headline = switch (MediaQuery.textScalerOf(context)
        .scale(MarketTokens.body)) {
      > 30 => MarketType.section,
      > 19 => MarketType.cover,
      _ => short ? MarketType.cover : MarketType.story,
    };
    final answers = context.read<OnboardingCubit>().answers;
    final content = Padding(
      padding: const EdgeInsets.symmetric(
        horizontal: HlSpace.s5,
        vertical: HlSpace.s3,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Semantics(
            header: true,
            child: HlWordWrapText(
              t.marketLastDrop,
              style: headline.copyWith(color: c.text),
            ),
          ),
          const SizedBox(height: HlSpace.s3),
          HlWordWrapText(
            t.marketRemember,
            style: MarketType.body.copyWith(color: c.detail),
          ),
          const SizedBox(height: HlSpace.s5),
          MarketButton(
            key: const ValueKey('start-go'),
            colors: c,
            label: t.startGo,
            onPressed: onStart,
          ),
          const SizedBox(height: HlSpace.s3),
          MarketButton(
            key: const ValueKey('start-log-in'),
            colors: c,
            label: signIn,
            onPressed: onSignIn,
            role: MarketRole.secondary,
          ),
          if (paste) const Align(child: PasteInvite()),
          const SizedBox(height: HlSpace.s2),
          const LegalFooter(),
          ListenableBuilder(
            listenable: answers,
            builder: (context, _) => answers.granted
                ? TextButton(
                    onPressed: answers.withdraw,
                    child: Text(t.r2Withdraw),
                  )
                : const SizedBox.shrink(),
          ),
        ],
      ),
    );
    final page = Scaffold(
      body: SafeArea(
        top: MediaQuery.sizeOf(context).width > 430,
        child: LayoutBuilder(
          builder: (context, bounds) {
            final wide =
                bounds.maxWidth >= 760 ||
                (bounds.maxWidth >= 540 && bounds.maxWidth > bounds.maxHeight);
            final cover = ClipRRect(
              borderRadius: bounds.maxWidth > 430
                  ? marketCorners(MarketTokens.round, MarketTokens.tight)
                  : BorderRadius.zero,
              child: MarketLastDrop(compact: short),
            );
            return SingleChildScrollView(
              key: const ValueKey('start-screen'),
              child: ConstrainedBox(
                constraints: BoxConstraints(minHeight: bounds.maxHeight),
                child: Align(
                  alignment: bounds.maxWidth > 430
                      ? Alignment.center
                      : Alignment.topCenter,
                  child: ConstrainedBox(
                    constraints: BoxConstraints(maxWidth: wide ? 940 : 430),
                    child: wide
                        ? Padding(
                            padding: EdgeInsets.all(
                              short ? HlSpace.s2 : HlSpace.s5,
                            ),
                            child: Row(
                              spacing: short ? HlSpace.s2 : HlSpace.s6,
                              children: [
                                Expanded(
                                  child: Center(
                                    child: ConstrainedBox(
                                      constraints: BoxConstraints(
                                        maxWidth: short
                                            ? bounds.maxHeight * .86
                                            : double.infinity,
                                      ),
                                      child: cover,
                                    ),
                                  ),
                                ),
                                Expanded(child: content),
                              ],
                            ),
                          )
                        : Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [cover, content],
                          ),
                  ),
                ),
              ),
            );
          },
        ),
      ),
    );
    return MarketPageTop(child: page);
  }
}
