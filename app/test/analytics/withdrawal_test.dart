import 'dart:async';

import 'package:family_groceries/analytics/analytics.dart';
import 'package:family_groceries/analytics/consent_version.dart';
import 'package:family_groceries/core/device_cache.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:shared_preferences_platform_interface/in_memory_shared_preferences_async.dart';
import 'package:shared_preferences_platform_interface/shared_preferences_async_platform_interface.dart';

import 'fakes.dart';

class _FailWithdrawal(final bool silent) extends SharedPreferencesAsync {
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

class _SlowGrant(super.silent) extends _FailWithdrawal {
  final started = Completer<void>();
  final resume = Completer<void>();

  @override
  Future<void> setString(String key, String value) async {
    if (key == 'analytics.consent_text_version' && !started.isCompleted) {
      started.complete();
      await resume.future;
    }
    await super.setString(key, value);
  }
}

class _FailMarkerRemoval(final bool silent) extends SharedPreferencesAsync {
  @override
  Future<void> remove(String key) async {
    if (key == 'analytics.anonymous_install_id') {
      if (silent) {
        return;
      }
      throw StateError('marker deletion failed');
    }
    await super.remove(key);
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('a slow grant cannot erase a later withdrawal on restart', () async {
    SharedPreferencesAsyncPlatform.instance =
        InMemorySharedPreferencesAsync.empty();
    final prefs = _SlowGrant(false);
    final cache = DeviceCache(prefs);
    final grant = cache.saveConsent(
      granted: true,
      textVersion: consentTextVersion,
    );
    await prefs.started.future;
    final withdrawal = cache.saveConsent(
      granted: false,
      textVersion: consentTextVersion,
    );
    await pumpEventQueue();
    expect(await cache.consent(), isFalse);
    prefs.resume.complete();
    await Future.wait([grant, withdrawal]);
    expect(await prefs.getBool('analytics.consent'), isTrue);
    expect(await DeviceCache(SharedPreferencesAsync()).consent(), isFalse);
  });

  for (final silent in [true, false]) {
    test('startup retries a lone anonymous marker (silent: $silent)', () async {
      SharedPreferencesAsyncPlatform.instance =
          InMemorySharedPreferencesAsync.empty();
      NativePostHog().install();
      final cache = DeviceCache(_FailMarkerRemoval(silent));
      const id = '0b9f8e3c-1d2a-4c5b-8e7f-123456789abc';
      await cache.saveConsent(granted: true, textVersion: consentTextVersion);
      await cache.saveInstallId(id);
      await cache.saveFirstOpenSentFor(id);
      await cache.saveAnonymousInstallId(id);
      final analytics = Analytics(testClient(), cache, releaseConfig);
      await analytics.load();
      await analytics.decide(granted: false);
      await analytics.close();
      expect(await cache.installId(), isNull);
      expect(await cache.firstOpenSentFor(), isNull);
      expect(await cache.anonymousInstallId(), id);

      final next = DeviceCache(SharedPreferencesAsync());
      final restarted = Analytics(testClient(), next, releaseConfig);
      await restarted.load();
      expect(restarted.state.consent, isFalse);
      expect(await next.anonymousInstallId(), isNull);
      await restarted.close();
    });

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
