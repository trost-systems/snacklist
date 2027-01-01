import 'package:family_groceries/analytics/analytics.dart';
import 'package:family_groceries/analytics/consent_version.dart';
import 'package:family_groceries/core/device_cache.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:shared_preferences_platform_interface/in_memory_shared_preferences_async.dart';
import 'package:shared_preferences_platform_interface/shared_preferences_async_platform_interface.dart';

import 'fakes.dart';

class _FailWithdrawal extends SharedPreferencesAsync {
  _FailWithdrawal(this.silent);

  final bool silent;

  @override
  Future<void> setBool(String key, bool value) async {
    if (key == 'analytics.consent' && !value) {
      if (silent) {
        return;
      }
      throw StateError('withdrawal write failed');
    }
    await super.setBool(key, value);
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  for (final silent in [true, false]) {
    test(
      'withdrawal overrides a stale yes until a new grant (silent: $silent)',
      () async {
        SharedPreferencesAsyncPlatform.instance =
            InMemorySharedPreferencesAsync.empty();
        final native = NativePostHog()..install();
        final prefs = _FailWithdrawal(silent);
        final cache = DeviceCache(prefs);
        await cache.saveConsent(granted: true, textVersion: consentTextVersion);
        final analytics = Analytics(testClient(), cache, releaseConfig);
        await analytics.load();
        expect(analytics.hasCurrentConsent, isTrue);
        await analytics.decide(granted: false);
        expect(analytics.hasCurrentConsent, isFalse);
        expect(await prefs.getBool('analytics.consent'), isTrue);
        await analytics.close();

        native.calls.clear();
        final restarted = Analytics(
          testClient(),
          DeviceCache(SharedPreferencesAsync()),
          releaseConfig,
        );
        await restarted.load();
        await restarted.flush();
        expect(restarted.state.consent, isFalse);
        expect(native.methods, isNot(contains('setup')));
        await restarted.decide(granted: true);
        expect(await DeviceCache(SharedPreferencesAsync()).consent(), isTrue);
        await restarted.close();
      },
    );
  }
}
