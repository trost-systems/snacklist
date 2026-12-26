import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

import '../list/list_preview.dart';

/// The offline walkthrough can only use positions measured on the phone.
/// Running this suite normally checks those same controls without saving art.
class EntryTour(final WidgetTester tester, final String id) {
  final _bounds = <String, List<double>>{};
  final _dir = Platform.environment['SCREENSHOT_DIR'];

  Future<void> frame(
    String name, [
    Map<String, Finder> buttons = const {},
  ]) async {
    await shoot('$id-$name');
    for (final MapEntry(:key, value: target) in buttons.entries) {
      expect(target.hitTestable(), findsOneWidget, reason: '$name / $key');
      final r = tester.getRect(target);
      expect(r.shortestSide, greaterThanOrEqualTo(48), reason: '$name / $key');
      _bounds[key] = [r.left, r.top - 47, r.width, r.height];
    }
  }

  void save(String suffix) {
    if (_dir case final String dir) {
      File('$dir/$id$suffix.json').writeAsStringSync(jsonEncode(_bounds));
    }
  }

  Future<void> beat(String action, Finder target, {int releaseAt = 3}) async {
    if (_dir != null && Platform.environment['MARKET_FILM'] == id) {
      final finger = await tester.startGesture(tester.getCenter(target));
      for (var i = 0; i < 21; i++) {
        if (i == releaseAt) {
          await finger.up();
        }
        await tester.pump(const Duration(microseconds: 33333));
        await shoot('first-motion-$action-$i');
      }
    } else {
      await tester.tap(target);
    }
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
  }
}
