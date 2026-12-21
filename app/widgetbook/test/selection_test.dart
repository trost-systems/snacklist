import 'dart:ui' show CheckedState, SemanticsAction, Tristate;

import 'package:family_groceries/design/tokens.g.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:snacklist_widgetbook/src/market/palette.g.dart';
import 'package:snacklist_widgetbook/src/market/selection.dart';
import 'package:snacklist_widgetbook/src/market/selection_study.dart';

import 'catalog_fonts.dart';
import 'market_capture.dart';

const _notify = 'Notify me about new items';
final _toggles = find.byType(MarketToggleRow);
final _radios = find.byWidgetPredicate((widget) => widget is MarketRadioRow);
final _screen = find.byKey(marketCaptureKey);

Future<void> _pump(
  WidgetTester tester, {
  MarketPalette palette = MarketPalette.pickle,
  SelectionFill fill = SelectionFill.colour,
  Brightness mode = Brightness.light,
  String lang = 'en',
  double width = 358,
  double scale = 1,
  bool reduce = false,
  bool disabled = false,
  Widget? child,
}) => pumpMarket(
  tester,
  mode: mode,
  lang: lang,
  width: width,
  scale: scale,
  reduce: reduce,
  assets: child == null && scale == 1
      ? [palette.name, 'milk', 'banana']
      : const [],
  child:
      child ??
      MarketSelectionStudy(palette: palette, fill: fill, disabled: disabled),
);

Future<void> _capture(WidgetTester tester, String name) =>
    captureMarket(tester, 'SELECTION_OUT', name);

void main() {
  setUpAll(loadCatalogFonts);
  for (final fill in SelectionFill.values) {
    for (final palette in MarketPalette.values) {
      for (final mode in Brightness.values) {
        final id = '${palette.name}-${mode.name}-${fill.name}';
        testWidgets('$id fits all labels and targets', (tester) async {
          for (final (width, scale, lang) in const [
            (358.0, 1.0, 'en'),
            (358.0, 1.0, 'de'),
            (288.0, 1.0, 'de'),
            (320.0, 1.3, 'en'),
            (320.0, 2.0, 'de'),
            (320.0, 3.1, 'de'),
            (320.0, 3.1, 'en'),
          ]) {
            await _pump(
              tester,
              palette: palette,
              fill: fill,
              mode: mode,
              width: width,
              lang: lang,
              scale: scale,
            );
            expect(_toggles, findsNWidgets(3));
            expect(_radios, findsNWidgets(2));
            for (final element in [
              ..._toggles.evaluate(),
              ..._radios.evaluate(),
            ]) {
              expect(element.size!.height, greaterThanOrEqualTo(HlSize.target));
              expect(element.size!.width, greaterThanOrEqualTo(HlSize.target));
            }
            expect(tester.takeException(), isNull);
            if (width == 358 || palette == MarketPalette.pickle && scale == 2) {
              await _capture(tester, '$id-$lang-${scale.toInt()}');
            }
          }
        });
      }
    }
    testWidgets('${fill.name} checks the label and switch once per tap', (
      tester,
    ) async {
      await _pump(tester, fill: fill);
      final milk = _toggles.first;
      final bananas = _toggles.at(1);
      final notify = _toggles.last;
      CheckedState checked(Finder row) =>
          tester.getSemantics(row).flagsCollection.isChecked;
      Tristate reminders() =>
          tester.getSemantics(notify).flagsCollection.isToggled;
      expect(tester.getSemantics(milk).label, '2× Oat milk');
      expect(checked(milk), CheckedState.isTrue);
      expect(checked(bananas), CheckedState.isFalse);
      expect(tester.getSemantics(notify).label, _notify);
      expect(reminders(), Tristate.isTrue);
      await tester.tap(find.text('4× Bananas'));
      await tester.pumpAndSettle();
      expect(checked(milk), CheckedState.isTrue);
      expect(checked(bananas), CheckedState.isTrue);
      await tester.tapAt(
        tester.getRect(milk).centerRight - const Offset(24, 0),
      );
      await tester.pumpAndSettle();
      expect(checked(milk), CheckedState.isFalse);
      expect(checked(bananas), CheckedState.isTrue);
      final radio = _radios.first;
      expect(
        tester.getSemantics(radio).flagsCollection.isInMutuallyExclusiveGroup,
        isTrue,
      );
      expect(checked(radio), CheckedState.isTrue);
      await tester.tap(find.text('Corner shop'));
      await tester.pumpAndSettle();
      expect(checked(radio), CheckedState.isFalse);
      expect(checked(_radios.last), CheckedState.isTrue);
      await tester.tap(find.text(_notify));
      await tester.pumpAndSettle();
      expect(reminders(), Tristate.isFalse);
      final edge = tester.getRect(notify).centerRight - const Offset(38, 0);
      await tester.tapAt(edge);
      await tester.pumpAndSettle();
      expect(reminders(), Tristate.isTrue);
      await tester.dragFrom(edge, const Offset(-72, 0));
      await tester.pumpAndSettle();
      expect(reminders(), Tristate.isFalse);
      await tester.dragFrom(edge, const Offset(72, 0));
      await tester.pumpAndSettle();
      expect(reminders(), Tristate.isTrue);
      await tester.drag(find.text(_notify), const Offset(-72, 0));
      await tester.pumpAndSettle();
      expect(reminders(), Tristate.isTrue);
    });
  }
  final thumb = find.descendant(
    of: _toggles.last,
    matching: find.byWidgetPredicate(
      (w) => w is SizedBox && w.width == 20 && w.height == 20,
    ),
  );

  testWidgets('a drag of one stop toggles, cancellation restores the thumb', (
    tester,
  ) async {
    await _pump(tester);
    final start = tester.getCenter(thumb);
    final finger = await tester.startGesture(start);
    await finger.moveBy(const Offset(-22, 0));
    await tester.pump();
    await finger.cancel();
    await tester.pumpAndSettle();
    expect(tester.getCenter(thumb), start);
    expect(
      tester.getSemantics(_toggles.last).flagsCollection.isToggled,
      Tristate.isTrue,
    );
    await tester.dragFrom(start, const Offset(-22, 0));
    await tester.pumpAndSettle();
    expect(tester.getCenter(thumb).dx, start.dx - 22);
    expect(
      tester.getSemantics(_toggles.last).flagsCollection.isToggled,
      Tristate.isFalse,
    );
  });

  testWidgets('a declined drag settles on the owner’s value', (tester) async {
    final requests = <bool>[];
    await _pump(
      tester,
      child: MarketToggleRow(
        kind: MarketToggleKind.switchTrack,
        colors: MarketPalette.pickle.light,
        label: _notify,
        value: true,
        onChanged: requests.add,
      ),
    );
    final start = tester.getCenter(thumb);
    await tester.dragFrom(start, const Offset(-22, 0));
    await tester.pumpAndSettle();
    expect(requests, [false]);
    expect(tester.getCenter(thumb), start);
    expect(
      tester.getSemantics(_toggles.last).flagsCollection.isToggled,
      Tristate.isTrue,
    );
  });

  for (final reduced in [false, true]) {
    testWidgets('switch travel and fixed targets, reduced $reduced', (
      tester,
    ) async {
      await _pump(tester, reduce: reduced);
      final edge = tester.getCenter(thumb).dx;
      final rect = tester.getRect(_toggles.last);
      await tester.tap(find.text(_notify));
      await tester.pump();
      expect(
        tester.getSemantics(_toggles.last).flagsCollection.isToggled,
        Tristate.isFalse,
      );
      final first = tester.getCenter(thumb).dx;
      expect(first, reduced ? edge - 22 : edge);
      await _capture(tester, 'toggle-$reduced-0');
      for (var i = 1; i <= 5; i++) {
        await tester.pump(const Duration(milliseconds: 52));
        expect(tester.getRect(_toggles.last), rect);
        if (!reduced && i == 1) {
          expect(
            tester.getCenter(thumb).dx,
            inExclusiveRange(edge - 22, edge - 5),
          );
        }
        await _capture(tester, 'toggle-$reduced-$i');
      }
      expect(tester.getCenter(thumb).dx, edge - 22);
    });
  }

  testWidgets('large German labels keep their accessible text and wrap', (
    tester,
  ) async {
    await _pump(tester, width: 320, lang: 'de', scale: 2);
    final row = _toggles.last;
    expect(
      tester.getSemantics(row).label,
      'Bei neuen Artikeln benachrichtigen',
    );
    final label = find.descendant(of: row, matching: find.byType(Text));
    expect(tester.widget<Text>(label).data, contains('-\n'));
    expect(find.byType(Image), findsNothing);
  });

  testWidgets('disabled choices keep values and ignore taps', (tester) async {
    await _pump(tester);
    final size = tester.getSize(_screen);
    await _pump(tester, disabled: true);
    expect(tester.getSize(_screen), size);
    final controls = [
      _toggles.first,
      _toggles.at(1),
      _toggles.last,
      _radios.first,
      _radios.last,
    ];
    for (final row in controls) {
      final before = tester.getSemantics(row).getSemanticsData();
      expect(before.flagsCollection.isEnabled, Tristate.isFalse);
      expect(before.hasAction(SemanticsAction.tap), isFalse);
      await tester.tap(row);
      await tester.pumpAndSettle();
      expect(tester.getSemantics(row).flagsCollection, before.flagsCollection);
    }
    await _capture(tester, 'disabled');
  });
  testWidgets('keyboard focuses whole rows and arrows change one stop', (
    tester,
  ) async {
    await _pump(tester);
    Future<void> key(LogicalKeyboardKey key) async {
      await tester.sendKeyEvent(key);
      await tester.pumpAndSettle();
    }

    bool focused(String label) =>
        Focus.of(tester.element(find.text(label))).hasPrimaryFocus;
    await key(LogicalKeyboardKey.tab);
    expect(focused('2× Oat milk'), isTrue);
    await _capture(tester, 'focus');
    await key(LogicalKeyboardKey.space);
    expect(
      tester.getSemantics(_toggles.first).flagsCollection.isChecked,
      CheckedState.isFalse,
    );
    await key(LogicalKeyboardKey.tab);
    expect(focused('4× Bananas'), isTrue);
    await key(LogicalKeyboardKey.enter);
    expect(
      tester.getSemantics(_toggles.at(1)).flagsCollection.isChecked,
      CheckedState.isTrue,
    );
    await key(LogicalKeyboardKey.tab);
    expect(focused('Supermarket'), isTrue);
    await key(LogicalKeyboardKey.arrowDown);
    expect(focused('Corner shop'), isTrue);
    expect(
      tester.getSemantics(_radios.last).flagsCollection.isChecked,
      CheckedState.isTrue,
    );
    await key(LogicalKeyboardKey.arrowDown);
    expect(focused('Supermarket'), isTrue);
    await key(LogicalKeyboardKey.tab);
    expect(focused(_notify), isTrue);
    await key(LogicalKeyboardKey.space);
    expect(
      tester.getSemantics(_toggles.last).flagsCollection.isToggled,
      Tristate.isFalse,
    );
  });
  testWidgets('hover and press keep the hit area still', (tester) async {
    final previous = FocusManager.instance.highlightStrategy;
    FocusManager.instance.highlightStrategy =
        FocusHighlightStrategy.alwaysTraditional;
    addTearDown(() => FocusManager.instance.highlightStrategy = previous);
    await _pump(tester);
    final row = _toggles.at(1);
    final rect = tester.getRect(row);
    Color? face() {
      final fill = find.descendant(
        of: row,
        matching: find.byType(AnimatedContainer),
      );
      final style = tester.widget<AnimatedContainer>(fill).decoration;
      return (style! as BoxDecoration).color;
    }

    final rest = face();
    final mouse = await tester.createGesture(kind: PointerDeviceKind.mouse);
    await mouse.addPointer(location: Offset.zero);
    await tester.pump();
    await mouse.moveTo(rect.center);
    await tester.pumpAndSettle();
    expect(tester.getRect(row), rect);
    final hovered = face();
    expect(hovered, isNot(rest));
    await _capture(tester, 'hover');
    await mouse.down(rect.center);
    await tester.pump(kPressTimeout);
    await tester.pump(HlDuration.press);
    expect(tester.getRect(row), rect);
    expect(face(), isNot(hovered));
    await _capture(tester, 'press');
    await mouse.cancel();
    await mouse.removePointer();
    await tester.pumpAndSettle();
    expect(
      tester.getSemantics(row).flagsCollection.isChecked,
      CheckedState.isFalse,
    );
  });
}
