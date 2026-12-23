import 'package:family_groceries/design/tokens.g.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'list_preview.dart';

void main() {
  final preview = ListPreview();

  Finder field() => find.byKey(const ValueKey('add-item-field'));
  Finder bar() => find.byKey(const ValueKey('add-bar-hex'));
  Finder surface() => find.byKey(const ValueKey('add-sheet-surface'));

  testWidgets('Market suggestions grow from the field; the bar stays in view', (
    tester,
  ) async {
    await preview.pumpList(
      tester,
      market: true,
      keyboard: 280,
      returning: true,
    );
    final screen =
        Offset.zero &
        (tester.view.physicalSize / tester.view.devicePixelRatio);
    final before = tester.getRect(bar());
    expect(screen.overlaps(before), isTrue);

    await tester.tap(field());
    // Mid-open: AnimatedSize is still growing. The bar must not leave the
    // viewport or jump away from the keyboard edge.
    await tester.pump(const Duration(milliseconds: 80));
    final midBar = tester.getRect(bar());
    final midSheet = tester.getRect(surface());
    expect(screen.overlaps(midBar), isTrue, reason: 'bar mid-open');
    expect(midBar.bottom, closeTo(before.bottom, 1));
    expect(midSheet.bottom, lessThanOrEqualTo(midBar.top + 1));

    await tester.pumpAndSettle();
    final openBar = tester.getRect(bar());
    final openSheet = tester.getRect(surface());
    expect(screen.overlaps(openBar), isTrue, reason: 'bar fully open');
    expect(openBar.bottom, closeTo(before.bottom, 1));
    expect(openSheet.height, greaterThan(HlSize.target));
    expect(openSheet.bottom, lessThanOrEqualTo(openBar.top + 1));
    expect(tester.takeException(), isNull);
  });
}
