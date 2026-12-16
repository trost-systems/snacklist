import 'package:flutter/foundation.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

/// `user_metadata` key: the guided start's Premium offer was shown once.
/// Per account, so a second device does not show it again. Not a locale
/// and not an OIDC claim.
const onboardingPaywallSeenKey = 'onboarding_paywall_seen';

/// The device's copy of [onboardingPaywallSeenKey], used when the account
/// write does not get through (offline).
abstract interface class OnboardingPaywallCache() {
  Future<bool> onboardingPaywallSeen(String userId);

  Future<void> saveOnboardingPaywallSeen(String userId);
}

/// Whether [metadata] already records that the offer was shown.
bool onboardingPaywallSeenIn(Map<String, dynamic>? metadata) =>
    metadata?[onboardingPaywallSeenKey] == true;

/// Reads and writes the seen flag: the account first, then the device
/// cache when the account write failed.
class OnboardingPaywallSeen(
  final GoTrueClient _auth,
  final OnboardingPaywallCache _cache,
) {
  Future<bool> seen(String userId) async =>
      onboardingPaywallSeenIn(_auth.currentUser?.userMetadata) ||
      await _cache.onboardingPaywallSeen(userId);

  /// The device cache is written first, so this phone remembers the offer
  /// even when the account update fails.
  Future<void> mark(String userId) async {
    await _cache.saveOnboardingPaywallSeen(userId);
    final user = _auth.currentUser;
    if (user == null || onboardingPaywallSeenIn(user.userMetadata)) {
      return;
    }
    try {
      await _auth.updateUser(
        UserAttributes(data: const {onboardingPaywallSeenKey: true}),
      );
    } on Object catch (e) {
      debugPrint('onboarding paywall not saved: ${e.runtimeType}');
    }
  }
}
