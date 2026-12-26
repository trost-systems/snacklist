import 'package:family_groceries/design/look.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'list_preview.dart';

void main() {
  setUpAll(loadListFonts);
  setUp(() => appLook = Look.soft);
  tearDown(() => appLook = Look.hex);

  for (final market in [false, true]) {
    for (final (size, keyboard) in const [
      (Size(320, 568), 212.0),
      (Size(358, 780), 280.0),
    ]) {
      for (final scale in [1.5, 2.0]) {
        final look = market ? 'Market' : 'regular';
        testWidgets('$look, ${size.width.toInt()}px, $scale, keyboard', (
          tester,
        ) async {
          const hint = 'Was brauchst du?';
          final fixture = ListPreview();
          await fixture.pumpList(
            tester,
            market: market,
            size: size,
            textScale: scale,
            statusBar: 20,
          );
          final field = find.byKey(const ValueKey('add-item-field'));
          final bar = find.byKey(const ValueKey('add-bar-hex'));
          final initial = tester.getSize(bar);
          final ratio = tester.view.devicePixelRatio;
          expect(tester.getSemantics(field).label, hint);
          await tester.tap(field);
          await tester.pumpAndSettle();
          expect(tester.getSize(bar), initial);
          tester.view
            ..padding = FakeViewPadding(top: 20 * ratio)
            ..viewInsets = FakeViewPadding(bottom: keyboard * ratio);
          await tester.pumpAndSettle();
          final open = tester.getRect(bar);
          expect(open.size, initial);
          expect(open.bottom, lessThanOrEqualTo(size.height - keyboard));
          final prompt = find.descendant(
            of: field,
            matching: find.byWidgetPredicate(
              (widget) => widget is Text && widget.semanticsLabel == hint,
            ),
          );
          final label = tester.getRect(prompt);
          // The visible prompt should keep its full scaled width.
          expect(label.width, closeTo(tester.getSize(prompt).width, 0.01));
          if (size.width == 320 && scale == 2) {
            expect(tester.widget<Text>(prompt).data, 'Artikel');
          }
          expect(open.contains(label.topLeft), isTrue);
          expect(open.contains(label.bottomRight), isTrue);

          await tester.enterText(field, 'Überzug');
          await tester.pumpAndSettle();
          final input = tester
              .state<EditableTextState>(
                find.descendant(of: field, matching: find.byType(EditableText)),
              )
              .renderEditable;
          expect(
            input.size.height,
            greaterThanOrEqualTo(input.preferredLineHeight),
          );
          expect(tester.getSemantics(field).label, hint);
          expect(tester.getRect(bar), open);
          final clear = find.byKey(const ValueKey('add-clear'));
          expect(clear.hitTestable(), findsOneWidget);
          final choice = find.byKey(const ValueKey('suggestion-ueberzug||'));
          expect(choice.hitTestable(), findsOneWidget);
          expect(tester.getRect(choice).bottom, lessThanOrEqualTo(open.top));
          await tester.tap(clear);
          await tester.pumpAndSettle();
          expect(tester.getRect(bar), open);
          expect(tester.getSemantics(field).label, hint);
          await tester.enterText(field, 'Überzug');
          await tester.pumpAndSettle();
          await tester.tap(choice);
          await tester.pumpAndSettle();
          expect(
            fixture.repo.rows.values.where((item) => item.name == 'Überzug'),
            hasLength(1),
          );
        });
      }
    }
  }
}
