import 'dart:math' as math;

import 'package:family_groceries/design/hex_border.dart';
import 'package:family_groceries/design/look.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:flutter/painting.dart';
import 'package:flutter_test/flutter_test.dart';

/// Whether [path] is rounded at [rect]'s top-left corner with [radius]:
/// half a pixel inside the arc is in, half a pixel outside is out.
bool _roundedWith(Path path, Rect rect, double radius) {
  final centre = rect.topLeft + Offset(radius, radius);
  const diagonal = Offset(-math.sqrt1_2, -math.sqrt1_2);
  return path.contains(centre + diagonal * (radius - 0.5)) &&
      !path.contains(centre + diagonal * (radius + 0.5));
}

void main() {
  test('a narrow badge keeps finite bounds', () {
    // A store badge squeezed by large text: 18.5 px wide, 53 px tall.
    const rect = Rect.fromLTWH(0, 0, 18.5, 53);
    final bounds = const HexBorder(side: BorderSide())
        .pathFor(rect)
        .getBounds();
    expect(bounds.isFinite, isTrue);
    expect(bounds.width, greaterThan(0));
  });

  test('soft radii nest by size', () {
    expect(softRadius(20), HlSoft.xs);
    expect(softRadius(32), HlSoft.sm);
    expect(softRadius(48), HlSoft.md);
    expect(softRadius(56), HlSoft.md);
    expect(softRadius(64), HlSoft.lg);
  });

  group('rounded outlines', () {
    test('controls use the radius for their size', () {
      for (final rect in const [
        Rect.fromLTWH(0, 0, 120, 48),
        Rect.fromLTWH(10, 10, 20, 26),
        Rect.fromLTWH(0, 0, 300, 64),
      ]) {
        final path = const HexBorder().pathFor(rect);
        final radius = softRadius(rect.shortestSide);
        expect(path.getBounds(), rect, reason: '$rect');
        expect(_roundedWith(path, rect, radius), isTrue, reason: '$rect');
        expect(
          path.contains(Offset(rect.left + 1, rect.center.dy - 6)),
          isTrue,
          reason: '$rect',
        );
      }
    });

    test('an outset grows the rect and the radius alike', () {
      const rect = Rect.fromLTWH(0, 0, 120, 48);
      for (final outset in const [-1.0, 3.5]) {
        final path = const HexBorder().pathFor(rect, outset: outset);
        expect(path.getBounds(), rect.inflate(outset));
        expect(
          _roundedWith(path, rect.inflate(outset), HlSoft.md + outset),
          isTrue,
          reason: '$outset',
        );
      }
    });
  });
}
