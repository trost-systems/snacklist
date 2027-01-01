import 'dart:async';
import 'dart:convert';

import 'package:family_groceries/analytics/analytics.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

import 'fakes.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  const valid =
      'utm_source=x&utm_campaign=founder&utm_medium=organic&'
      'utm_content=w1-founder-x-1';
  const secret = 'private-click-id';
  late NativePostHog native;
  late MemoryAnalyticsStore store;
  late Future<String> Function() reply;
  late int reads;
  late int cancels;
  late bool claimed;
  late List<MethodCall> sends;
  Completer<void>? sending;

  setUp(() {
    native = NativePostHog()..install();
    store = MemoryAnalyticsStore();
    reads = 0;
    cancels = 0;
    claimed = false;
    sends = [];
    sending = null;
    reply = () async => '$valid&gclid=$secret&invite=private';
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(
          const MethodChannel('familygroceries/install_referrer'),
          (call) async {
            if (call.method == 'send') {
              sends.add(call);
              await sending?.future;
              return null;
            }
            if (call.method == 'grant') {
              return null;
            }
            if (call.method == 'current') {
              return true;
            }
            if (call.method == 'cancel' || call.method == 'withdraw') {
              cancels++;
              return null;
            }
            if (claimed) {
              return null;
            }
            claimed = true;
            reads++;
            return await reply();
          },
        );
  });

  Future<Analytics> start([String platform = 'android']) async {
    final analytics = await loadedAnalytics(
      store,
      config: AnalyticsConfig(
        releaseBuild: true,
        householdGroups: false,
        platform: platform,
        appVersion: '1.0.0',
      ),
    );
    addTearDown(analytics.close);
    analytics.setUser(customer);
    await analytics.flush();
    await pumpEventQueue();
    return analytics;
  }

  Future<void> allow(Analytics analytics) async {
    await analytics.decide(granted: true);
    await analytics.flush();
    await pumpEventQueue();
  }

  test('no decision and no leave Play untouched', () async {
    final analytics = await start();
    expect(reads, 0);
    await analytics.decide(granted: false);
    await pumpEventQueue();
    expect(reads, 0);
    expect(store.referrerRead, isFalse);
  });

  test('a previous yes needs a new answer before reading', () async {
    await store.saveConsent(granted: true, textVersion: '2026-12-12');
    final analytics = await start();
    expect(analytics.asksConsent, isTrue);
    expect(cancels, 1);
    expect(reads, 0);
    await allow(analytics);
    expect(reads, 1);
  });

  for (final platform in ['web', 'ios', 'linux', 'macos', 'windows']) {
    test('no Play call on $platform', () async {
      await allow(await start(platform));
      expect(reads, 0);
      expect(store.referrerRead, isFalse);
    });
  }

  test('one sanitized event across opt-out, new yes and restart', () async {
    final analytics = await start();
    await allow(analytics);
    expect(native.names, ['first_open']);
    final request = sends.single.arguments as Map;
    expect(request['endpoint'], 'https://posthog.invalid/batch/');
    final json = utf8.decode(request['body'] as Uint8List);
    expect(json, isNot(contains(secret)));
    final payload = jsonDecode(json) as Map;
    expect(payload['api_key'], 'phc_unit_test');
    final event = (payload['batch'] as List).single as Map;
    expect(event['event'], 'install_attribution');
    expect(event['distinct_id'], store.id);
    final properties = event['properties']! as Map;
    expect(properties['install_id'], store.id);
    expect(properties['utm_source'], 'x');
    expect(properties['utm_medium'], 'organic');
    expect(properties['utm_campaign'], 'founder');
    expect(properties['utm_content'], 'w1-founder-x-1');
    expect(
      properties.keys.toSet().difference(
        (native.events.first['properties']! as Map).keys.toSet(),
      ),
      {'utm_source', 'utm_medium', 'utm_campaign', 'utm_content'},
    );
    expect(native.calls.toString(), isNot(contains(secret)));
    await analytics.decide(granted: false);
    await allow(analytics);
    await analytics.close();
    await start();
    expect(reads, 1);
    expect(sends, hasLength(1));
    expect(native.names, isNot(contains('install_attribution')));
  });

  for (final bad in [
    valid.replaceFirst('organic', 'paid'),
    valid.replaceFirst('w1-', 'w9-'),
    valid.replaceFirst('=x', '=linkedin'),
    valid.replaceFirst('=founder', '=brand'),
    valid.substring(valid.indexOf('&') + 1),
    for (final pair in valid.split('&')) '$valid&$pair',
    '$valid&%75tm_source=x',
  ]) {
    test('rejects $bad', () async {
      reply = () async => bad;
      await allow(await start());
      expect(reads, 1);
      expect(sends, isEmpty);
      expect(native.names, ['first_open']);
    });
  }

  test('legacy read prevents a new request', () async {
    store.referrerRead = true;
    await allow(await start());
    expect(reads, 0);
  });

  for (final change in ['switch', 'sign out', 'withdraw', 'hold']) {
    test('$change during legacy lookup leaves the install eligible', () async {
      final lookup = Completer<bool>();
      store.legacyCheck = lookup.future;
      final analytics = await start();
      await allow(analytics);
      expect(reads, 0);
      switch (change) {
        case 'switch':
          analytics.setUser(const AnalyticsUser(userId: 'other'));
        case 'sign out':
          analytics.setUser(null);
        case 'withdraw':
          await analytics.decide(granted: false);
        case 'hold':
          analytics.holdFirstOpenForGroups();
      }
      expect(cancels, 1);
      // A new account must pass its own check.
      store.legacyCheck = Future.value(true);
      lookup.complete(false);
      await analytics.flush();
      await pumpEventQueue();
      expect(reads, 0);
      store.legacyCheck = null;
      if (change == 'hold') {
        analytics.groupsReady();
      } else if (change == 'withdraw') {
        await allow(analytics);
      } else {
        analytics.setUser(customer);
      }
      await analytics.flush();
      await pumpEventQueue();
      expect(reads, 1);
    });
  }

  test(
    'withdrawal cancels setup before Play reads and allows a later yes',
    () async {
      final connected = Completer<void>();
      final messenger =
          TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
      var requests = 0;
      messenger.setMockMethodCallHandler(
        const MethodChannel('familygroceries/install_referrer'),
        (call) async {
          if (call.method == 'send') {
            sends.add(call);
            return null;
          }
          if (call.method == 'grant') {
            return null;
          }
          if (call.method == 'current') {
            return true;
          }
          if (call.method == 'cancel' || call.method == 'withdraw') {
            cancels++;
            return null;
          }
          requests++;
          final before = cancels;
          await connected.future;
          if (before != cancels) {
            return null;
          }
          reads++;
          return valid;
        },
      );
      final analytics = await start();
      await allow(analytics);
      expect(requests, 1);
      await analytics.decide(granted: false);
      expect(cancels, 1);
      connected.complete();
      await pumpEventQueue();
      expect(reads, 0);
      expect(sends, isEmpty);
      expect(native.names, ['first_open']);
      await allow(analytics);
      expect(reads, 1);
      expect(sends, hasLength(1));
    },
  );

  test('idle engine withdraws after Dart has parsed the value', () async {
    final idle = await start();
    final reader = await start();
    final parsed = Completer<void>();
    final resume = Completer<void>();
    var withdrawn = false;
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(
          const MethodChannel('familygroceries/install_referrer'),
          (call) async {
            switch (call.method) {
              case 'send':
                sends.add(call);
              case 'read':
                return valid;
              case 'current':
                parsed.complete();
                await resume.future;
                return !withdrawn;
              case 'withdraw':
                withdrawn = true;
            }
            return null;
          },
        );
    await allow(reader);
    await parsed.future;
    await idle.decide(granted: false);
    expect(withdrawn, isTrue);
    expect(reader.hasCurrentConsent, isTrue);
    resume.complete();
    await pumpEventQueue();
    expect(sends, isEmpty);
    expect(native.calls.toString(), isNot(contains('install_attribution')));
  });

  test('sign-out cancels a prepared attribution before delivery', () async {
    final pending = Completer<void>();
    sending = pending;
    final analytics = await start();
    await allow(analytics);
    expect(sends, hasLength(1));
    expect(native.names, ['first_open']);
    analytics.setUser(null);
    await pumpEventQueue();
    expect(cancels, 1);
    pending.complete();
    await pumpEventQueue();
    expect(native.names, ['first_open']);
  });

  test('withdrawal during the read discards the result', () async {
    final pending = Completer<String>();
    reply = () => pending.future;
    final analytics = await start();
    await allow(analytics);
    expect(reads, 1);
    await analytics.decide(granted: false);
    expect(cancels, 1);
    pending.complete(valid);
    await pumpEventQueue();
    expect(native.names, ['first_open']);
  });

  test(
    'a channel error containing the referrer is never reported or retried',
    () async {
      final logs = <String?>[];
      final original = debugPrint;
      addTearDown(() => debugPrint = original);
      debugPrint = (message, {wrapWidth}) => logs.add(message);
      reply = () async => throw PlatformException(
        code: 'error',
        message: '$valid&gclid=$secret',
      );
      final analytics = await start();
      await allow(analytics);
      await analytics.close();
      await start();
      expect(reads, 1);
      expect(logs.join(), isNot(contains(secret)));
      expect(native.calls.toString(), isNot(contains(secret)));
      expect(sends, isEmpty);
      expect(native.names, ['first_open']);
    },
  );
}
