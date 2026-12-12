import 'package:device_info_plus/device_info_plus.dart';
import 'package:family_groceries/analytics/internal.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

/// What of this install marks it internal or a Play test: an emulator or
/// simulator, a TestFlight build, or a Firebase Test Lab device. Read only
/// after a yes to the current consent text.
@immutable
class const InstallSignals({
  final bool emulator = false,
  final bool testFlight = false,
  final bool testLab = false,
});

/// `familygroceries/install`: Android reads `Settings.System`
/// `firebase.test.lab`; iOS reads whether the receipt is a sandbox receipt.
const installChannel = MethodChannel('familygroceries/install');

/// Reads [InstallSignals]. A missing plugin or a web build is "none of
/// these". [emulatorOf] and [flagsOf] stand in for the device and the
/// channel in tests. Callers read only after a yes to the current consent
/// text, never while consent is no or not yet given.
Future<InstallSignals> readInstallSignals({
  Future<bool> Function()? emulatorOf,
  Future<Map<String, Object?>?> Function()? flagsOf,
}) async {
  if (kIsWeb) {
    return const InstallSignals();
  }
  var emulator = false;
  try {
    emulator = await (emulatorOf ?? _emulator)();
  } on Object {
    emulator = false;
  }
  var testFlight = false;
  var testLab = false;
  try {
    final flags = await (flagsOf ?? _flags)();
    testFlight = flags?['testFlight'] == true;
    testLab = isFirebaseTestLab(flags?['testLab']);
  } on Object {
    testFlight = false;
    testLab = false;
  }
  return InstallSignals(
    emulator: emulator,
    testFlight: testFlight,
    testLab: testLab,
  );
}

Future<bool> _emulator() async {
  final info = DeviceInfoPlugin();
  return switch (defaultTargetPlatform) {
    TargetPlatform.android => !(await info.androidInfo).isPhysicalDevice,
    TargetPlatform.iOS => !(await info.iosInfo).isPhysicalDevice,
    _ => false,
  };
}

Future<Map<String, Object?>?> _flags() =>
    installChannel.invokeMapMethod<String, Object?>('flags');
