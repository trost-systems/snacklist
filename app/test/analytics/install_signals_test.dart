import 'package:family_groceries/analytics/install_signals.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('the Test Lab setting true is a Test Lab install', () async {
    final signals = await readInstallSignals(
      emulatorOf: () async => false,
      flagsOf: () async => {'testLab': 'true', 'testFlight': false},
    );
    expect(signals.testLab, isTrue);
    expect(signals.testFlight, isFalse);
    expect(signals.emulator, isFalse);
  });

  test(
    'near misses are not Test Lab, and a sandbox receipt is TestFlight',
    () async {
      final signals = await readInstallSignals(
        emulatorOf: () async => true,
        flagsOf: () async => {'testLab': 'TRUE', 'testFlight': true},
      );
      expect(signals.testLab, isFalse);
      expect(signals.testFlight, isTrue);
      expect(signals.emulator, isTrue);
    },
  );

  test('a missing plugin is none of these', () async {
    final signals = await readInstallSignals(
      emulatorOf: () async => throw StateError('no device'),
      flagsOf: () async => throw StateError('no channel'),
    );
    expect(signals.emulator, isFalse);
    expect(signals.testFlight, isFalse);
    expect(signals.testLab, isFalse);
  });
}
