import 'dart:async';
import 'dart:typed_data';
import 'dart:ui' as ui;
import 'dart:ui' show Tristate;

import 'package:family_groceries/core/localizations.dart';
import 'package:family_groceries/core/theme.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/feedback/annotator.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:flutter/services.dart' show LogicalKeyboardKey;
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../design/fonts.dart';

Finder key(String k) => find.byKey(ValueKey(k));

/// A plain white screen to mark up.
void blank(Canvas canvas, Size size) => canvas.drawRect(
  Offset.zero & size,
  Paint()..color = const Color(0xFFFFFFFF),
);

/// The colours of [checkered]'s squares: a list entry nobody should see.
const secret = [Color(0xFFE6194B), Color(0xFF3CB44B)];

/// The side of [checkered]'s squares, in screen pixels.
const square = 20.0;

/// A screen of red and green squares, so every pixel is known.
void checkered(Canvas canvas, Size size) {
  for (var x = 0; x * square < size.width; x++) {
    for (var y = 0; y * square < size.height; y++) {
      canvas.drawRect(
        Rect.fromLTWH(x * square, y * square, square, square),
        Paint()..color = secret[(x + y) % 2],
      );
    }
  }
}

/// The colour [checkered] paints at [p].
Color checkeredAt(Offset p) =>
    secret[((p.dx ~/ square) + (p.dy ~/ square)) % 2];

Future<ui.Image> paintScreen(
  WidgetTester tester,
  Size size,
  void Function(Canvas, Size) paint,
) async => (await tester.runAsync(() {
  final recorder = ui.PictureRecorder();
  paint(Canvas(recorder), size);
  return recorder.endRecording().toImage(
    size.width.round(),
    size.height.round(),
  );
}))!;

/// The RGBA pixels of [png].
Future<({int width, int height, ByteData pixels})> decode(
  WidgetTester tester,
  Uint8List png,
) async => (await tester.runAsync(() async {
  final codec = await ui.instantiateImageCodec(png);
  final frame = (await codec.getNextFrame()).image;
  final data = await frame.toByteData();
  return (width: frame.width, height: frame.height, pixels: data!);
}))!;

/// Pumps the annotator over a page with [brightness] and opens it on the
/// screen [screen] paints, white by default; the value its route pops with
/// lands in the record.
Future<({Future<Uint8List?> result, Size size})> open(
  WidgetTester tester, {
  Brightness brightness = Brightness.light,
  Locale locale = const Locale('de'),
  Size size = const Size(390, 844),
  MarketPalette? palette,
  void Function(Canvas, Size) screen = blank,

  /// Opened for a report (job 281).
  bool forReport = false,
}) async {
  tester.view
    ..devicePixelRatio = 1
    ..physicalSize = size;
  addTearDown(tester.view.reset);
  final image = await paintScreen(tester, size, screen);
  late Future<Uint8List?> result;
  await tester.pumpWidget(
    MaterialApp(
      theme: appTheme(brightness),
      locale: locale,
      localizationsDelegates: appLocalizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      home: MarketScope(
        palette: palette,
        child: Builder(
          builder: (context) => Scaffold(
            body: Center(
              child: TextButton(
                key: const ValueKey('go'),
                onPressed: () => result = annotateScreenshot(
                  context,
                  image,
                  forReport: forReport,
                ),
                child: const SizedBox.square(dimension: 48),
              ),
            ),
          ),
        ),
      ),
    ),
  );
  await tester.tap(key('go'));
  await tester.pumpAndSettle();
  return (result: result, size: size);
}

/// [fraction] of the way across the screenshot as it shows, scaled down.
Offset at(WidgetTester tester, Offset fraction) {
  final shown = tester.getRect(key('annotator-canvas'));
  return shown.topLeft +
      Offset(shown.width * fraction.dx, shown.height * fraction.dy);
}

Future<void> drag(WidgetTester tester, List<Offset> fractions) async {
  final gesture = await tester.startGesture(at(tester, fractions.first));
  for (final f in fractions.skip(1)) {
    await gesture.moveTo(at(tester, f));
    await tester.pump(const Duration(milliseconds: 16));
  }
  await gesture.up();
  await tester.pump();
}

/// Taps Fertig and waits for BetterFeedback's capture.
Future<Uint8List?> done(WidgetTester tester, Future<Uint8List?> result) async {
  await tester.tap(key('annotator-done'));
  Uint8List? png;
  var finished = false;
  unawaited(
    result.then((value) {
      png = value;
      finished = true;
    }),
  );
  // BetterFeedback waits, captures (real async) and animates away.
  for (var i = 0; i < 200 && !finished; i++) {
    await tester.runAsync(
      // ast-grep-ignore: no-wall-time-wait-in-tests -- runAsync: engine work
      () => Future<void>.delayed(const Duration(milliseconds: 5)),
    );
    await tester.pump(const Duration(milliseconds: 16));
  }
  expect(finished, isTrue, reason: 'the route popped');
  return png;
}

void main() {
  final tomato = SnacklistColors.of(Brightness.light).tomato;

  bool isTomato(ByteData pixels, int width, Offset p) {
    final i = (p.dy.round() * width + p.dx.round()) * 4;
    final (r, g, b) = (
      pixels.getUint8(i),
      pixels.getUint8(i + 1),
      pixels.getUint8(i + 2),
    );
    return (r - (tomato.r * 255).round()).abs() < 40 &&
        (g - (tomato.g * 255).round()).abs() < 40 &&
        (b - (tomato.b * 255).round()).abs() < 40;
  }

  testWidgets('pen, rectangle and text all end up in the PNG', (tester) async {
    final (:result, :size) = await open(tester);

    // The pen is the first tool: a stroke across the top.
    await drag(tester, const [
      Offset(0.1, 0.1),
      Offset(0.3, 0.1),
      Offset(0.5, 0.1),
    ]);

    await tester.tap(key('annotator-tool-rectangle'));
    await tester.pumpAndSettle();
    await drag(tester, const [
      Offset(0.2, 0.4),
      Offset(0.5, 0.5),
      Offset(0.8, 0.6),
    ]);

    await tester.tap(key('annotator-tool-text'));
    await tester.pumpAndSettle();
    await tester.tapAt(at(tester, const Offset(0.1, 0.8)));
    await tester.pumpAndSettle();
    await tester.enterText(key('annotator-text'), 'Hier hakt es');
    await tester.testTextInput.receiveAction(TextInputAction.done);
    await tester.pumpAndSettle();
    expect(find.text('Hier hakt es'), findsOneWidget);

    final png = await done(tester, result);
    expect(png, isNotNull);
    final (:width, :height, :pixels) = await decode(tester, png!);
    final scale = width / size.width;
    expect(height / size.height, closeTo(scale, 0.01));
    expect(scale, 1.5, reason: 'a phone at 1.5x');
    Offset px(double x, double y) =>
        Offset(x * size.width * scale, y * size.height * scale);
    expect(isTomato(pixels, width, px(0.3, 0.1)), isTrue, reason: 'pen');
    expect(isTomato(pixels, width, px(0.5, 0.4)), isTrue, reason: 'frame');
    expect(
      isTomato(pixels, width, px(0.5, 0.5)),
      isFalse,
      reason: "the frame's inside stays clear",
    );
    var text = false;
    for (var x = 0.1; x < 0.5 && !text; x += 0.004) {
      for (var y = 0.8; y < 0.83 && !text; y += 0.002) {
        text = isTomato(pixels, width, px(x, y));
      }
    }
    expect(text, isTrue, reason: 'the words');
    expect(
      isTomato(pixels, width, px(0.9, 0.3)),
      isFalse,
      reason: 'unmarked stays as it was',
    );
  });

  testWidgets('the field being typed in is a focused text field for screen '
      'readers and the web, where the user tapped, as large as its mark', (
    tester,
  ) async {
    final semantics = tester.ensureSemantics();
    final (:result, size: _) = await open(tester);
    await tester.tap(key('annotator-tool-text'));
    await tester.pumpAndSettle();
    final tapped = at(tester, const Offset(0.2, 0.3));
    await tester.tapAt(tapped);
    await tester.pumpAndSettle();
    // The web build types through this node; inside excluded semantics
    // there is none and typing does nothing (review 0, must-fix 2).
    final node = tester.getSemantics(
      find.descendant(
        of: key('annotator-text'),
        matching: find.byType(EditableText),
      ),
    );
    expect(node.flagsCollection.isTextField, isTrue);
    expect(node.flagsCollection.isFocused, Tristate.isTrue);
    final field = tester.getRect(key('annotator-text'));
    expect(field.topLeft.dx, closeTo(tapped.dx, 1));
    expect(field.topLeft.dy, closeTo(tapped.dy, 1));

    await tester.enterText(key('annotator-text'), 'Hier');
    final typing = tester.getRect(find.text('Hier'));
    await tester.testTextInput.receiveAction(TextInputAction.done);
    await tester.pumpAndSettle();
    expect(
      tester.getRect(find.text('Hier')).height,
      closeTo(typing.height, 1),
      reason: 'typed and committed text show at one scale',
    );
    expect(await done(tester, result), isNotNull);
    semantics.dispose();
  });

  testWidgets('a pen stroke stays in the PNG whatever the user taps before '
      'Fertig', (tester) async {
    // Every control the user can reach but Fertig and the ones that take
    // marks back or close: undo, clear (a bin) and ✕.
    Finder controls() => find
        .descendant(
          of: find.byType(Annotator),
          matching: find.byWidgetPredicate(
            (w) => switch (w) {
              Text(:final data) => data != 'Fertig',
              IconButton(icon: Icon(:final icon)) => ![
                Icons.undo,
                Icons.delete,
                Icons.delete_outline,
                Icons.close,
              ].contains(icon),
              _ => false,
            },
          ),
        )
        .hitTestable();

    var tried = 0;
    for (var i = 0; ; i++) {
      final (:result, :size) = await open(tester);
      final count = controls().evaluate().length;
      if (i >= count) {
        await done(tester, result);
        break;
      }
      await drag(tester, const [
        Offset(0.1, 0.1),
        Offset(0.3, 0.1),
        Offset(0.5, 0.1),
      ]);
      final control = controls().at(i);
      final what = control.evaluate().single.widget;
      await tester.tap(control);
      await tester.pumpAndSettle();
      final png = await done(tester, result);
      final (:width, height: _, :pixels) = await decode(tester, png!);
      final scale = width / size.width;
      expect(
        isTomato(
          pixels,
          width,
          Offset(0.3 * size.width * scale, 0.1 * size.height * scale),
        ),
        isTrue,
        reason: 'the pen stroke after tapping control $i ($what)',
      );
      tried++;
    }
    expect(tried, greaterThanOrEqualTo(3), reason: 'the tools were tapped');
  });

  testWidgets('cover: the covered pixels of the exported PNG are the fill '
      'colour, none of the screenshot under it', (tester) async {
    // One box, dragged open from each of its corners to the opposite one.
    const box = Rect.fromLTRB(0.2, 0.3, 0.7, 0.5);
    final drags = [
      (box.topLeft, box.bottomRight),
      (box.bottomRight, box.topLeft),
      (box.topRight, box.bottomLeft),
      (box.bottomLeft, box.topRight),
    ];
    for (final brightness in Brightness.values) {
      for (final (start, end) in drags) {
        final what = '$brightness, from $start to $end';
        final ink = SnacklistColors.of(brightness).ink;
        final (:result, :size) = await open(
          tester,
          brightness: brightness,
          screen: checkered,
        );
        await tester.tap(key('annotator-tool-cover'));
        await tester.pumpAndSettle();
        // A first move within the touch slop, then on to the far corner.
        await drag(tester, [
          for (final t in const [0.0, 0.03, 0.33, 0.66, 1.0])
            Offset.lerp(start, end, t)!,
        ]);
        final png = await done(tester, result);
        final (:width, :height, :pixels) = await decode(tester, png!);
        final scale = width / size.width;
        Color pixel(int x, int y) {
          final i = (y * width + x) * 4;
          return Color.fromARGB(
            pixels.getUint8(i + 3),
            pixels.getUint8(i),
            pixels.getUint8(i + 1),
            pixels.getUint8(i + 2),
          );
        }

        // The drag's ends land within a pointer pixel of the fractions; one
        // screen pixel in from them, every PNG pixel lies under the cover.
        final covered = Rect.fromLTRB(
          (box.left * size.width + 1) * scale,
          (box.top * size.height + 1) * scale,
          (box.right * size.width - 1) * scale,
          (box.bottom * size.height - 1) * scale,
        );
        var count = 0;
        for (var y = covered.top.ceil(); y < covered.bottom; y++) {
          for (var x = covered.left.ceil(); x < covered.right; x++) {
            final p = pixel(x, y);
            if (p != ink) {
              fail('$what: PNG pixel ($x, $y) is $p, not the cover $ink');
            }
            count++;
          }
        }
        expect(
          count,
          greaterThan(0.9 * covered.width * covered.height),
          reason: '$what: the whole cover was checked',
        );
        // Its edge is hard: the row above its first is the screenshot as it
        // was (as 4 rows up, in the same square), not a blend with the ink.
        final x = ((box.left + box.right) / 2 * size.width * scale).round();
        var top = (box.top * size.height * scale).floor() - 4;
        while (pixel(x, top) != ink) {
          top++;
        }
        for (var x = covered.left.ceil(); x < covered.right; x++) {
          expect(
            pixel(x, top - 1),
            pixel(x, top - 5),
            reason: '$what: PNG pixel ($x, ${top - 1}) above the cover',
          );
        }
        // Outside it the known squares made it into the PNG: what the cover
        // hides was there to hide.
        for (final f in const [Offset(0.1, 0.1), Offset(0.85, 0.7)]) {
          final screen = Offset(f.dx * size.width, f.dy * size.height);
          final centre = Offset(
            (screen.dx ~/ square + 0.5) * square,
            (screen.dy ~/ square + 0.5) * square,
          );
          expect(
            pixel((centre.dx * scale).round(), (centre.dy * scale).round()),
            checkeredAt(centre),
            reason: '$what: the screenshot outside the cover at $f',
          );
        }
      }
    }
  });

  testWidgets('for a report the cover tool comes first and is picked, under '
      "the report's hint: a drag hides what is under it", (tester) async {
    final (:result, :size) = await open(tester, forReport: true);
    expect(
      find.text('Verdecke darauf, was nichts mit der Meldung zu tun hat.'),
      findsOneWidget,
    );
    expect(
      tester.getTopLeft(key('annotator-tool-cover')).dx,
      lessThan(tester.getTopLeft(key('annotator-tool-pen')).dx),
      reason: 'the cover tool comes first',
    );
    await drag(tester, const [
      Offset(0.2, 0.2),
      Offset(0.5, 0.3),
      Offset(0.8, 0.4),
    ]);
    final png = await done(tester, result);
    final (:width, height: _, :pixels) = await decode(tester, png!);
    final scale = width / size.width;
    Color pixel(double x, double y) {
      final i =
          ((y * size.height * scale).round() * width +
              (x * size.width * scale).round()) *
          4;
      return Color.fromARGB(
        pixels.getUint8(i + 3),
        pixels.getUint8(i),
        pixels.getUint8(i + 1),
        pixels.getUint8(i + 2),
      );
    }

    final ink = SnacklistColors.of(Brightness.light).ink;
    expect(pixel(0.5, 0.3), ink, reason: "the box's inside is covered");
    expect(pixel(0.3, 0.25), ink);
    expect(
      pixel(0.9, 0.6),
      const Color(0xFFFFFFFF),
      reason: 'outside it the screen shows',
    );
  });

  testWidgets("feedback's annotator starts with the pen, the cover tool last", (
    tester,
  ) async {
    await open(tester);
    expect(
      find.text('Verdecke darauf, was nichts mit der Meldung zu tun hat.'),
      findsNothing,
    );
    expect(
      tester.getTopLeft(key('annotator-tool-cover')).dx,
      greaterThan(tester.getTopLeft(key('annotator-tool-text')).dx),
    );
  });

  testWidgets('a rectangle dragged up and to the left frames all it was '
      'dragged over', (tester) async {
    final (:result, :size) = await open(tester);
    await tester.tap(key('annotator-tool-rectangle'));
    await tester.pumpAndSettle();
    const start = Offset(0.6, 0.4);
    const end = Offset(0.2, 0.2);
    await drag(tester, [
      for (final t in const [0.0, 0.03, 0.33, 0.66, 1.0])
        Offset.lerp(start, end, t)!,
    ]);
    final png = await done(tester, result);
    final (:width, height: _, :pixels) = await decode(tester, png!);
    final scale = width / size.width;
    Offset px(double x, double y) =>
        Offset(x * size.width * scale, y * size.height * scale);
    for (final (edge, at) in [
      ('top', px(0.4, 0.2)),
      ('bottom', px(0.4, 0.4)),
      ('left', px(0.2, 0.3)),
      ('right', px(0.6, 0.3)),
    ]) {
      expect(isTomato(pixels, width, at), isTrue, reason: '$edge edge');
    }
  });

  testWidgets('undo takes the last rectangle back', (tester) async {
    final (:result, :size) = await open(tester);
    await tester.tap(key('annotator-tool-rectangle'));
    await tester.pumpAndSettle();
    await drag(tester, const [Offset(0.2, 0.2), Offset(0.6, 0.4)]);
    await tester.tap(key('annotator-undo'));
    await tester.pumpAndSettle();
    final png = await done(tester, result);
    final (:width, :height, :pixels) = await decode(tester, png!);
    final scale = width / size.width;
    expect(
      isTomato(
        pixels,
        width,
        Offset(0.4 * size.width * scale, 0.2 * size.height * scale),
      ),
      isFalse,
    );
  });

  testWidgets('✕ gives no picture', (tester) async {
    final (:result, size: _) = await open(tester, brightness: Brightness.dark);
    await tester.tap(key('annotator-close'));
    await tester.pumpAndSettle();
    expect(await result, isNull);
    expect(key('annotator-canvas'), findsNothing);
  });

  testWidgets('back closes like ✕, with no picture', (tester) async {
    final (:result, size: _) = await open(tester);
    await drag(tester, const [Offset(0.1, 0.1), Offset(0.5, 0.1)]);
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    expect(await result, isNull);
    expect(key('annotator-canvas'), findsNothing);
  });

  testWidgets('✕, undo and Fertig are 48 px targets, and at 160 % text the '
      'tools keep one label size', (tester) async {
    // Label widths need the app's own fonts, not the test font's boxes.
    await tester.runAsync(loadAppFonts);
    tester.platformDispatcher.textScaleFactorTestValue = 1.6;
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    await open(tester);
    for (final k in ['annotator-close', 'annotator-undo', 'annotator-done']) {
      final size = tester.getSize(key(k));
      expect(size.width, greaterThanOrEqualTo(48), reason: k);
      expect(size.height, greaterThanOrEqualTo(48), reason: k);
    }
    final labels = [
      for (final word in ['Stift', 'Rechteck', 'Text', 'Verdecken'])
        tester.getRect(find.text(word)).height,
    ];
    expect(labels.toSet(), hasLength(1), reason: 'no label shrinks: $labels');
  }, variant: TargetPlatformVariant.all());

  for (final report in [true, false]) {
    final first = report ? 'cover' : 'pen';
    testWidgets(
      'At 200% the $first tool, hint and actions fit above the home bar',
      (tester) async {
        await tester.runAsync(loadAppFonts);
        tester.platformDispatcher.textScaleFactorTestValue = 2;
        addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
        tester.view
          ..viewPadding = const FakeViewPadding(bottom: 34)
          ..padding = const FakeViewPadding(bottom: 34);
        final semantics = tester.ensureSemantics();
        final brightness = report ? Brightness.light : Brightness.dark;
        final (:result, :size) = await open(
          tester,
          forReport: report,
          size: const Size(320, 568),
          brightness: brightness,
          screen: checkered,
          palette: MarketPalette.berry,
        );
        expect(
          activeMarketColors(tester.element(key('annotator-done'))),
          MarketPalette.berry.of(brightness),
        );
        final canvas = tester.getRect(key('annotator-canvas'));
        expect(canvas.height, greaterThan(size.height * .44));
        for (final name in [
          'close',
          'undo',
          'done',
          'tool-pen',
          'tool-rectangle',
          'tool-text',
          'tool-cover',
        ]) {
          final target = key('annotator-$name');
          final rect = tester.getRect(target);
          expect(rect.top, greaterThanOrEqualTo(canvas.bottom), reason: name);
          expect(
            rect.bottom,
            lessThanOrEqualTo(size.height - 34),
            reason: name,
          );
          expect(rect.shortestSide, greaterThanOrEqualTo(48), reason: name);
        }
        for (final (id, label) in [
          ('pen', 'Stift'),
          ('cover', 'Verdecken'),
          ('rectangle', 'Rechteck'),
          ('text', 'Text'),
        ]) {
          final item = key('annotator-tool-$id');
          expect(item.hitTestable(), findsOneWidget);
          expect(find.bySemanticsLabel(label), findsOneWidget);
          final data = tester.getSemantics(item).getSemanticsData();
          expect(data.flagsCollection.isInMutuallyExclusiveGroup, isTrue);
          expect(
            data.flagsCollection.isChecked,
            id == first ? ui.CheckedState.isTrue : ui.CheckedState.isFalse,
          );
        }
        semantics.dispose();
        final firstIcon = find.descendant(
          of: key('annotator-tool-$first'),
          matching: find.byType(Icon),
        );
        Focus.of(tester.element(firstIcon)).requestFocus();
        await tester.pumpAndSettle();
        await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
        await tester.pumpAndSettle();
        expect(find.text(report ? 'Stift' : 'Rechteck'), findsOneWidget);
        await tester.tap(key('annotator-tool-cover'));
        await tester.pumpAndSettle();
        expect(find.text('Verdecken'), findsOneWidget);
        expect(
          tester.getRect(key('annotator-canvas')),
          canvas,
          reason: 'changing tools keeps the image still',
        );
        await drag(tester, const [Offset(.1, .1), Offset(.3, .3)]);
        await tester.tap(key('annotator-undo'));
        await tester.pumpAndSettle();
        await drag(tester, const [
          Offset(.4, .4),
          Offset(.55, .55),
          Offset(.8, .8),
        ]);
        final png = await done(tester, result);
        final (:width, :height, :pixels) = await decode(tester, png!);
        Color sample(Offset at) {
          final x = (at.dx / size.width * width).round();
          final y = (at.dy / size.height * height).round();
          final i = (y * width + x) * 4;
          return Color.fromARGB(
            pixels.getUint8(i + 3),
            pixels.getUint8(i),
            pixels.getUint8(i + 1),
            pixels.getUint8(i + 2),
          );
        }

        const undone = Offset(70, 110);
        expect(sample(undone), checkeredAt(undone));
        expect(
          sample(const Offset(190, 330)),
          SnacklistColors.of(brightness).ink,
        );
      },
    );
  }

  testWidgets(
    'Covering words hides earlier text and keeps later text in the PNG',
    (tester) async {
      final (:result, size: _) = await open(tester, forReport: true);
      Future<void> label(double y, String word) async {
        await tester.tap(key('annotator-tool-text'));
        await tester.pumpAndSettle();
        await tester.tapAt(at(tester, Offset(.32, y)));
        await tester.pumpAndSettle();
        await tester.enterText(key('annotator-text'), word);
        await tester.testTextInput.receiveAction(TextInputAction.done);
        await tester.pumpAndSettle();
        expect(find.text(word), findsOneWidget);
      }

      await label(.33, 'TEST');
      await tester.tap(key('annotator-tool-cover'));
      await tester.pumpAndSettle();
      await drag(tester, [
        for (final t in const [0.0, 0.03, 0.33, 0.66, 1.0])
          Offset.lerp(const Offset(.15, .21), const Offset(.83, .79), t)!,
      ]);
      await label(.60, 'OK');
      final png = await done(tester, result);
      final (:width, :height, :pixels) = await decode(tester, png!);
      final ink = SnacklistColors.of(Brightness.light).ink;
      int visible(double top, double bottom) {
        var count = 0;
        for (var y = (top * height).round(); y < bottom * height; y++) {
          for (var x = (.25 * width).round(); x < .70 * width; x++) {
            final i = (y * width + x) * 4;
            final color = Color.fromARGB(
              pixels.getUint8(i + 3),
              pixels.getUint8(i),
              pixels.getUint8(i + 1),
              pixels.getUint8(i + 2),
            );
            if (color != ink) {
              count++;
            }
          }
        }
        return count;
      }

      expect(
        visible(.30, .49),
        0,
        reason: 'The cover must hide the earlier label',
      );
      expect(
        visible(.55, .74),
        isPositive,
        reason: 'The later label stays on top',
      );
    },
  );

  testWidgets('one set of tools, every word from the ARB, in English too', (
    tester,
  ) async {
    final semantics = tester.ensureSemantics();
    await open(tester, locale: const Locale('en'));
    for (final word in ['Pen', 'Rectangle', 'Text', 'Cover', 'Done']) {
      expect(find.text(word).hitTestable(), findsOneWidget, reason: word);
      expect(find.bySemanticsLabel(word), findsOneWidget, reason: word);
    }
    // BetterFeedback's own column (its pen modes, undo, bin, colour) is
    // neither in reach nor read out.
    for (final word in ['View', 'Navigate', 'Draw', 'Navigieren', 'Malen']) {
      expect(find.text(word).hitTestable(), findsNothing, reason: word);
      expect(find.bySemanticsLabel(word), findsNothing, reason: word);
    }
    for (final icon in [Icons.undo, Icons.close]) {
      expect(find.byIcon(icon).hitTestable(), findsOneWidget, reason: '$icon');
    }
    expect(find.byIcon(Icons.delete).hitTestable(), findsNothing);
    semantics.dispose();
  });
}
