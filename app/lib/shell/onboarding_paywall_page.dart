import 'package:family_groceries/onboarding/onboarding_cubit.dart';
import 'package:family_groceries/purchases/premium_page_cubit.dart';
import 'package:family_groceries/purchases/premium_screen.dart';
import 'package:family_groceries/session/onboarding_paywall_seen.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:family_groceries/session/social_sign_in.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

/// The guided start's Premium offer, outside the More tab. Leaving it,
/// or skipping it, clears the offer so the router opens the list.
class const OnboardingPaywallPage({super.key}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final seen = OnboardingPaywallSeen(
      context.read<SocialSignIn>().auth,
      context.read<OnboardingPaywallCache>(),
    );
    final userId = switch (context.read<SessionCubit>().state) {
      InHousehold(:final userId) => userId,
      _ => null,
    };
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) {
          _leave(context);
        }
      },
      child: Scaffold(
        // The More tab's Premium page sits under an app bar, which keeps
        // the hero below the status bar and the notch. This route has no
        // bar. The bottom inset stays with the exit to the list.
        body: SafeArea(
          bottom: false,
          child: PremiumScreen(
            entry: PaywallEntry.onboarding,
            alreadySeen: () =>
                userId == null ? Future.value(false) : seen.seen(userId),
            onShown: () => userId == null ? Future.value() : seen.mark(userId),
            onLeave: () => _leave(context),
          ),
        ),
      ),
    );
  }

  void _leave(BuildContext context) {
    context.read<OnboardingCubit>().paywallOfferDone();
  }
}
