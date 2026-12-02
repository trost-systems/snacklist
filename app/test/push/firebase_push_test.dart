import 'dart:async';

import 'package:family_groceries/push/firebase_push.dart';
import 'package:family_groceries/push/push_plugin.dart';
// ast-grep-ignore: firebase-only-in-firebase-push -- tests FirebasePush itself
import 'package:firebase_core/firebase_core.dart';
// ast-grep-ignore: firebase-only-in-firebase-push -- its core mocks
import 'package:firebase_core_platform_interface/test.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

/// The iOS side of firebase_messaging as the plugin behaves (17.1.0): it asks
/// APNs for the device token only while auto-init is on, and the token comes
/// back a moment later.
class FakeApple() {
  var autoInit = false;
  var pollsUntilApns = 2;

  /// 1 authorized, 0 denied (firebase_messaging's authorizationStatus).
  var authorizationStatus = 1;
  String? apnsToken;
  final calls = <String>[];

  Future<Object?> handle(MethodCall call) async {
    calls.add(call.method);
    switch (call.method) {
      case 'Messaging#setAutoInitEnabled':
        autoInit = (call.arguments as Map)['enabled'] as bool;
        return {'isAutoInitEnabled': autoInit};
      case 'Messaging#getAPNSToken':
        if (autoInit && --pollsUntilApns <= 0) {
          apnsToken = 'apns';
        }
        return {'token': apnsToken};
      case 'Messaging#getToken':
        return {'token': 'fcm'};
      case 'Messaging#deleteToken':
        return null;
      case 'Messaging#requestPermission':
        return {'authorizationStatus': authorizationStatus};
    }
    return null;
  }
}

/// firebase_app_installations 0.5.2 talks to the host over pigeon. A delete
/// that fails leaves the installation in place; getId is what would create
/// a new one, and the app must not call it.
class FakeInstallations() {
  var present = false;
  var offline = false;
  final calls = <String>[];

  static const _delete =
      'dev.flutter.pigeon.firebase_app_installations_platform_interface'
      '.FirebaseAppInstallationsHostApi.delete';
  static const _getId =
      'dev.flutter.pigeon.firebase_app_installations_platform_interface'
      '.FirebaseAppInstallationsHostApi.getId';
  static const _codec = StandardMessageCodec();

  void install() {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
      ..setMockMessageHandler(_delete, (message) async {
        calls.add('delete');
        if (offline) {
          return _codec.encodeMessage(<Object?>[
            'unavailable',
            'offline',
            null,
          ]);
        }
        present = false;
        return _codec.encodeMessage(<Object?>[]);
      })
      ..setMockMessageHandler(_getId, (message) async {
        calls.add('getId');
        present = true;
        return _codec.encodeMessage(<Object?>['fid']);
      });
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setupFirebaseCoreMocks();
  // The plugin's Dart side checks for the APNs token on Apple platforms only.
  final ios = TargetPlatformVariant.only(TargetPlatform.iOS);
  late FakeApple apple;
  late FakeInstallations installations;
  late FirebasePush push;

  setUp(() {
    apple = FakeApple();
    installations = FakeInstallations()..install();
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(
          const MethodChannel('plugins.flutter.io/firebase_messaging'),
          apple.handle,
        );
    push = FirebasePush(
      PushPlatform.ios,
      // The options setupFirebaseCoreMocks answers with.
      const FirebaseOptions(
        apiKey: '123',
        appId: '123',
        messagingSenderId: '123',
        projectId: '123',
      ),
    );
  });

  testWidgets('the token waits for APNs, which needs auto-init on', (
    tester,
  ) async {
    final token = push.token();
    await tester.pump(const Duration(seconds: 2));

    expect(await token, 'fcm');
    expect(
      apple.calls.indexOf('Messaging#getToken'),
      greaterThan(apple.calls.lastIndexOf('Messaging#getAPNSToken')),
    );
  }, variant: ios);

  testWidgets('after a restart with auto-init off, the token is deleted '
      '(the catch-up of an offline sign-out)', (tester) async {
    final deleted = push.deleteToken();
    await tester.pump(const Duration(seconds: 2));
    await deleted;

    expect(apple.calls, contains('Messaging#deleteToken'));
    expect(apple.autoInit, isFalse, reason: 'no new token at the next start');
  }, variant: ios);

  testWidgets('a delete its caller gave up on cannot take the next token', (
    tester,
  ) async {
    apple.pollsUntilApns = 8; // APNs answers after about 3.5 s.
    final abandoned = expectLater(
      push.deleteToken().timeout(const Duration(seconds: 3)),
      throwsA(isA<TimeoutException>()),
    );
    await tester.pump(const Duration(seconds: 3));
    await abandoned;

    final token = push.token();
    await tester.pump(const Duration(seconds: 2));

    expect(await token, 'fcm');
    expect(
      apple.calls.lastIndexOf('Messaging#getToken'),
      greaterThan(apple.calls.lastIndexOf('Messaging#deleteToken')),
    );
    expect(apple.autoInit, isTrue, reason: 'refreshed tokens still arrive');
  }, variant: ios);

  test('constructing it does not touch messaging or installations', () {
    expect(apple.calls, isEmpty);
    expect(installations.calls, isEmpty);
  });

  test('deleteInstallation deletes the installation and does not read a '
      'new id', () async {
    installations.present = true;

    await push.deleteInstallation();

    expect(installations.calls, ['delete']);
    expect(installations.present, isFalse);
  });

  test('an installation delete that fails leaves it in place', () async {
    installations
      ..present = true
      ..offline = true;

    await expectLater(push.deleteInstallation(), throwsA(isA<Exception>()));

    expect(installations.calls, ['delete']);
    expect(installations.present, isTrue);
  });

  testWidgets('a refused prompt deletes the installation', (tester) async {
    apple.authorizationStatus = 0;
    installations.present = true;

    expect(await push.requestPermission(), PushPermission.denied);

    expect(installations.calls, ['delete']);
    expect(installations.present, isFalse);
    expect(
      apple.calls,
      contains('Messaging#requestPermission'),
      reason: 'Firebase was initialized and the prompt was shown',
    );
  }, variant: ios);

  testWidgets('a granted prompt does not delete the installation', (
    tester,
  ) async {
    installations.present = true;

    expect(await push.requestPermission(), PushPermission.granted);

    expect(installations.calls, isEmpty);
    expect(installations.present, isTrue);
  }, variant: ios);

  testWidgets(
    'a refused prompt whose installation delete fails is left to retry',
    (tester) async {
      apple.authorizationStatus = 0;
      installations
        ..present = true
        ..offline = true;

      await expectLater(
        push.requestPermission(),
        throwsA(isA<PushInstallationLeft>()),
      );

      expect(installations.calls, ['delete']);
      expect(installations.present, isTrue);
    },
    variant: ios,
  );
}
