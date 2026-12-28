import 'package:family_groceries/design/tokens.g.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

/// Keyboard focus adds an inset border without moving the label.
Future<void> expectTabFocusRing(
  WidgetTester tester,
  Finder tab, {
  required Color color,
  required double contour,
}) async {
  final label = find.descendant(of: tab, matching: find.byType(Center)).first;
  final before = tester.getRect(label);
  FocusManager.instance.highlightStrategy =
      FocusHighlightStrategy.alwaysTraditional;
  addTearDown(
    () => FocusManager.instance.highlightStrategy =
        FocusHighlightStrategy.automatic,
  );
  Focus.of(tester.element(label)).requestFocus();
  await tester.pumpAndSettle();
  expect(tester.getRect(label), before, reason: 'focus moved the tab');
  final ring = find.descendant(
    of: tab,
    matching: find.byWidgetPredicate(
      (w) => w is Container && w.foregroundDecoration is BoxDecoration,
    ),
  );
  expect(tester.getRect(ring), tester.getRect(tab));
  final decoration =
      tester.widget<Container>(ring).foregroundDecoration! as BoxDecoration;
  expect(
    decoration.border,
    Border.all(width: HlFocus.ringWidth + contour, color: color),
  );
}
