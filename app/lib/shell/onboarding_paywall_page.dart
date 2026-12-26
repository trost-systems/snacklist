import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/market_preference.dart';
import 'package:family_groceries/design/market_setup.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/onboarding/first_trip_view.dart';
import 'package:family_groceries/onboarding/onboarding_cubit.dart';
import 'package:family_groceries/purchases/premium_page_cubit.dart';
import 'package:family_groceries/purchases/premium_screen.dart';
import 'package:family_groceries/session/onboarding_paywall_seen.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:family_groceries/session/social_sign_in.dart';
import 'package:family_groceries/settings/assistant_setup.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

/// The guided start's Premium offer, outside the More tab. Leaving it,
/// or skipping it, clears the offer so the router opens the list.
class const OnboardingPaywallPage({super.key}) extends StatefulWidget {
  @override
  State<OnboardingPaywallPage> createState() => _OnboardingPaywallPageState();
}

class _OnboardingPaywallPageState() extends State<OnboardingPaywallPage> {
  String? _setupFor;

  @override
  Widget build(BuildContext context) {
    final onboarding = context.read<OnboardingCubit>();
    final receipt = onboarding.receipt;
    final session = context.watch<SessionCubit>().state;
    final guided =
        context.select<Flags?, bool>(firstTripEnabled) &&
        (onboarding.firstTrip?.matches(session) ?? false);
    final seen = OnboardingPaywallSeen(
      context.read<SocialSignIn>().auth,
      context.read<OnboardingPaywallCache>(),
    );
    final userId = switch (session) {
      InHousehold(:final userId) => userId,
      _ => null,
    };
    final palette = receipt == null
        ? null
        : MarketPreference.previewOf(context);
    if (_setupFor != null && _setupFor == userId && palette != null && guided) {
      return AssistantSetupPage(
        palette: palette,
        onFinish: () => _leave(context),
      );
    }
    final screen = PremiumScreen(
      key: ValueKey(userId),
      onOnboardingPurchase: palette == null || !guided
          ? null
          : () {
              if (onboarding.offerPaywall && onboarding.receipt == receipt) {
                setState(() => _setupFor = userId);
              }
            },
      entry: PaywallEntry.onboarding,
      hasOnboardingBackButton: palette != null,
      onboardingExample: receipt == null ? null : DinnerRecap(receipt),
      alreadySeen: () =>
          userId == null ? Future.value(false) : seen.seen(userId),
      onShown: () => userId == null ? Future.value() : seen.mark(userId),
      onLeave: () => _leave(context),
    );
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) {
          _leave(context);
        }
      },
      child: palette == null
          ? Scaffold(
              // This route has no app bar. The free exit owns the bottom inset.
              body: SafeArea(bottom: false, child: screen),
            )
          : MarketSetupPage(
              palette: palette,
              title: AppLocalizations.of(context).premiumTitle,
              onBack: () => _leave(context),
              body: screen,
            ),
    );
  }

  void _leave(BuildContext context) {
    context.read<OnboardingCubit>().paywallOfferDone();
  }
}
