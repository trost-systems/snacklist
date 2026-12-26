import 'dart:async';

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/device_cache.dart';
import 'package:flutter_test/flutter_test.dart';

const marketFlags = {
  marketQuickAddFlag,
  addFeedbackListFlag,
  addSheetCompactFlag,
  addAe2ListPeeksFlag,
  addMatchRowsFlag,
};

/// Hold a single write or read to exercise optimistic, rapid selections.
class PaletteCache({String? name}) extends Fake implements DeviceCache {
  var saved = name;
  Completer<void>? read;
  Completer<void>? write;
  final writes = <String>[];
  final fail = <String>{};

  @override
  Future<String?> listTheme() async {
    await read?.future;
    return saved;
  }

  @override
  Future<void> saveListTheme(String name) async {
    writes.add(name);
    await write?.future;
    if (fail.contains(name)) {
      throw StateError('Storage unavailable');
    }
    saved = name;
  }
}
