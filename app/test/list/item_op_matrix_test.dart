import 'package:flutter_test/flutter_test.dart';

import 'item_op_matrix.dart';

void main() {
  for (final mode in Replay.values) {
    group(mode.name, () {
      test('covers every ItemOp', () => checkCoverage(itemOps, mode.name));
      for (final op in itemOps) {
        test('${op.runtimeType}', () => exercise(op, mode));
      }
    });
  }
}
