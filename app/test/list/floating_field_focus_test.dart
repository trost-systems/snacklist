import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/shell/router.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../more/more_harness.dart';
import 'list_preview.dart';

void main() {
  setUpAll(loadListFonts);
  setUpAll(fakeSupabase);
  for (final (width, scale) in const [(320, 2.0), (358, 1.0)]) {
    testWidgets('Tab stays above the add bar · $width', (tester) async {
      tester.platformDispatcher.textScaleFactorTestValue = scale;
      addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
      await pumpMore(
        tester,
        app: true,
        location: listPath,
        size: width == 320 ? const Size(320, 568) : const Size(358, 780),
        showDebugBanner: false,
        flags: {listDeclutterFlag, hideCategoriesFlag},
        seed: (repo) {
          for (var i = 1; i <= 12; i++) {
            repo.remoteAdd('Olivenöl $i', storeId: 'lidl');
          }
        },
      );
      final field = tester.getTopLeft(find.byType(TextField).first).dy;
      var checked = 0;
      var reverse = 0;
      for (var i = 0; i < 36; i++) {
        await tester.sendKeyEvent(LogicalKeyboardKey.tab);
        await tester.pumpAndSettle();
        final ctx = FocusManager.instance.primaryFocus?.context;
        if (ctx == null ||
            !ctx.mounted ||
            Scrollable.maybeOf(ctx, axis: Axis.vertical) == null) {
          if (checked > 0) {
            break;
          }
          continue;
        }
        final target = find.byElementPredicate((e) => identical(e, ctx));
        final rect = tester.getRect(target);
        expect(
          rect.bottom,
          lessThanOrEqualTo(field),
          reason: 'Tab ${i + 1} moved to $rect behind the floating field',
        );
        expect(target.hitTestable(), findsOneWidget);
        if (checked < 12) {
          checked++;
          if (checked == 12) {
            await tester.sendKeyDownEvent(LogicalKeyboardKey.shiftLeft);
          }
        } else {
          reverse++;
          if (reverse >= 10) {
            break;
          }
        }
      }
      await tester.sendKeyUpEvent(LogicalKeyboardKey.shiftLeft);
      expect(checked, 12);
      expect(reverse, 10);
    });
  }
}
