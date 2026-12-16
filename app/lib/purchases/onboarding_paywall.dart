import 'package:family_groceries/purchases/entitlements.dart';
import 'package:family_groceries/purchases/premium_page_cubit.dart';

/// What the guided start's paywall should do with what it knows so far.
enum OnboardingPaywallChoice() {
  /// Entitlements or the seen flag are still loading. Do not show the
  /// offer and do not remember it as seen.
  wait,

  /// Show the existing Premium page.
  show,

  /// Leave for the list. Do not remember it as seen.
  skip,
}

/// [ownPremium] is null while unknown. Someone who already has Premium,
/// including a tester's grant, is skipped even when Lifetime could still
/// be offered. Web and a build that sells nothing are [purchasesPossible]
/// false. A seen flag that has not been read yet waits, so a second device
/// is not shown the offer for a frame.
OnboardingPaywallChoice onboardingPaywallChoice({
  required bool purchasesPossible,
  required bool seenReady,
  required bool seen,
  required Premium? ownPremium,
  required Offer offer,
}) {
  if (!purchasesPossible) {
    return OnboardingPaywallChoice.skip;
  }
  if (offer is OfferClosed || offer is OfferUnavailable) {
    return OnboardingPaywallChoice.skip;
  }
  if (ownPremium is ActivePremium) {
    return OnboardingPaywallChoice.skip;
  }
  if (!seenReady) {
    return OnboardingPaywallChoice.wait;
  }
  if (seen) {
    return OnboardingPaywallChoice.skip;
  }
  if (ownPremium == null || offer is! OfferPrices) {
    return OnboardingPaywallChoice.wait;
  }
  return OnboardingPaywallChoice.show;
}
