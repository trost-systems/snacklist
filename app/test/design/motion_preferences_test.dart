import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/design/motion.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

void main() {
  for (final (disable, reduce) in [
    (false, false),
    (true, false),
    (false, true),
    (true, true),
  ]) {
    testWidgets('motion disable=$disable reduce=$reduce', (tester) async {
      final controller = ScrollController();
      addTearDown(controller.dispose);
      late BuildContext context;
      await tester.pumpWidget(
        MaterialApp(
          home: MediaQuery(
            data: MediaQueryData(
              disableAnimations: disable,
              reduceMotion: reduce,
            ),
            child: Builder(
              builder: (c) {
                context = c;
                return ListView(
                  controller: controller,
                  children: const [SizedBox(height: 2000)],
                );
              },
            ),
          ),
        ),
      );
      expect(hlReduceMotion(context), disable || reduce);
      expect(
        hlMotion(context, const Duration(milliseconds: 200)),
        disable || reduce ? Duration.zero : const Duration(milliseconds: 200),
      );
      final result = hlScrollTo(context, controller.position, 100);
      if (disable || reduce) {
        expect(controller.offset, 100);
      } else {
        await tester.pumpAndSettle();
        expect(controller.offset, 100);
      }
      await result;
      expect(tester.takeException(), isNull);
    });
  }
  testWidgets('reduceMotion alone keeps the busy indicator still', (
    tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        home: MediaQuery(
          data: const MediaQueryData(reduceMotion: true),
          child: Scaffold(
            body: MarketButton(
              colors: MarketPalette.pickle.of(Brightness.light),
              label: 'Save',
              busyLabel: 'Saving',
              onPressed: null,
            ),
          ),
        ),
      ),
    );
    expect(
      tester
          .widget<CircularProgressIndicator>(
            find.byType(CircularProgressIndicator),
          )
          .value,
      0.75,
    );
    await tester.pump(const Duration(seconds: 1));
    expect(tester.hasRunningAnimations, isFalse);
  });
}
