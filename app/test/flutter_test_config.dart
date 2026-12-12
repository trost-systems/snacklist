import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

/// Widget tests run in fake async. The install-signal read asks the device
/// and the `familygroceries/install` channel only after a current analytics
/// yes. An unanswered channel never completes on that clock, so the yes
/// would sit until the wall-clock timeout. These answers are "not an
/// emulator, not TestFlight, not Test Lab", which is what a missing plugin
/// means too.
Future<void> testExecutable(Future<void> Function() testMain) async {
  TestWidgetsFlutterBinding.ensureInitialized();
  TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
    ..setMockMethodCallHandler(
      const MethodChannel('dev.fluttercommunity.plus/device_info'),
      (call) async => const <String, Object?>{'isPhysicalDevice': true},
    )
    ..setMockMethodCallHandler(
      const MethodChannel('familygroceries/install'),
      (call) async => const <String, Object?>{
        'testFlight': false,
        'testLab': 'false',
      },
    );
  await testMain();
}
