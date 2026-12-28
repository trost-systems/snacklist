import 'dart:math' as math;

import 'package:family_groceries/design/look.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:material_ui/material_ui.dart';

/// A flat panel with a rounded contour.
class const HlSticker({
  required final Widget child,

  /// The corners; [cardRadius] when null.
  final BorderRadiusGeometry? borderRadius,

  /// The face; the raised surface when null.
  final Color? color,
  super.key,
}) extends StatelessWidget {
  /// The outline of what a sticker with the default corners holds: its
  /// child's box inside the contour, rounded as the clip is: where the
  /// focus ring of an ink well in it runs, along the inside of the contour.
  static Path innerOutline(Rect rect, double outset) => Path()
    ..addRRect(
      RRect.fromRectAndRadius(
        rect.inflate(outset),
        Radius.circular(math.max(0, cardRadius - HlBorder.width + outset)),
      ),
    );

  @override
  Widget build(BuildContext context) {
    final borderRadius =
        this.borderRadius ??
        const BorderRadius.all(Radius.circular(cardRadius));
    final theme = Theme.of(context);
    final t = SnacklistColors.of(theme.brightness);
    return DecoratedBox(
      decoration: BoxDecoration(
        color: color ?? t.surfaceRaised,
        borderRadius: borderRadius,
        border: Border.all(color: t.border, width: HlBorder.width),
      ),
      child: ClipRRect(
        borderRadius: borderRadius.subtract(
          const BorderRadius.all(Radius.circular(HlBorder.width)),
        ),
        child: child,
      ),
    );
  }
}
