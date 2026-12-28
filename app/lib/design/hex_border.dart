import 'dart:math' as math;

import 'package:family_groceries/design/look.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:flutter/widgets.dart';

/// Rounded outline sized to the shorter side of a control.
class const HexBorder({super.side}) extends OutlinedBorder {
  /// Offset the bounds and corner radius together for strokes and focus.
  Path pathFor(Rect rect, {double outset = 0}) {
    final radius = math.max<double>(0, softRadius(rect.shortestSide) + outset);
    return Path()..addRRect(
      RRect.fromRectAndRadius(rect.inflate(outset), Radius.circular(radius)),
    );
  }

  @override
  EdgeInsetsGeometry get dimensions => EdgeInsets.all(side.strokeInset);

  @override
  Path getOuterPath(Rect rect, {TextDirection? textDirection}) => pathFor(rect);

  @override
  Path getInnerPath(Rect rect, {TextDirection? textDirection}) =>
      pathFor(rect, outset: -side.strokeInset);

  @override
  void paint(Canvas canvas, Rect rect, {TextDirection? textDirection}) {
    if (side.style == BorderStyle.none || side.width == 0) {
      return;
    }
    canvas.drawPath(
      pathFor(rect, outset: side.strokeOffset / 2),
      side.toPaint()..isAntiAlias = true,
    );
  }

  @override
  HexBorder copyWith({BorderSide? side}) => HexBorder(side: side ?? this.side);

  @override
  HexBorder scale(double t) => copyWith(side: side.scale(t));

  @override
  ShapeBorder? lerpFrom(ShapeBorder? a, double t) => a is HexBorder
      ? copyWith(side: BorderSide.lerp(a.side, side, t))
      : super.lerpFrom(a, t);

  @override
  ShapeBorder? lerpTo(ShapeBorder? b, double t) => b is HexBorder
      ? copyWith(side: BorderSide.lerp(side, b.side, t))
      : super.lerpTo(b, t);

  @override
  bool operator ==(Object other) => other is HexBorder && other.side == side;

  @override
  int get hashCode => side.hashCode;
}

/// Shared horizontal padding grows with control height.
double hexTextInset(double height) => HlHex.tip * height + HlSpace.s1;

/// The minimum inset inside the control outline.
const hexLabelClearance = HlBorder.width + HlSpace.s1;

/// Grow the inset with the scaled line height.
double hexLabelInset(TextStyle style, TextScaler scaler) {
  final line = TextPainter(
    text: TextSpan(text: ' ', style: style),
    textScaler: scaler,
    textDirection: TextDirection.ltr,
  )..layout();
  final height = line.height;
  line.dispose();
  return HlHex.tip * height + hexLabelClearance;
}
