import 'package:family_groceries/design/tokens.g.dart';
import 'package:material_ui/material_ui.dart';

/// Decorative placeholder sized to the emoji it replaces.
class const ItemIconFallback({required final double size, super.key})
    extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final t = SnacklistColors.of(Theme.of(context).brightness);
    return ExcludeSemantics(
      child: SizedBox.square(
        dimension: size,
        child: CustomPaint(
          painter: _CellPainter(height: size, face: t.surfaceEdge),
        ),
      ),
    );
  }
}

class const _CellPainter({
  required final double height,
  required final Color face,
}) extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final cell = Rect.fromCenter(
      center: size.center(Offset.zero),
      width: height * 0.866,
      height: height * 0.866,
    );

    canvas.drawRRect(
      RRect.fromRectAndRadius(cell, const Radius.circular(HlSoft.xs)),
      Paint()..color = face,
    );
    return;
  }

  @override
  bool shouldRepaint(_CellPainter oldDelegate) =>
      oldDelegate.height != height || oldDelegate.face != face;
}
