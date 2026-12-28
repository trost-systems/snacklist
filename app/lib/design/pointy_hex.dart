import 'package:family_groceries/design/hex_border.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:material_ui/material_ui.dart';

/// A rounded square centred in a fixed badge slot.
class const PointyHex({
  required final Color face,

  /// The contour; the navy edge when null.
  final Color? contour,

  /// The height of the slot.
  final double size = 32,
  final Widget? child,
  super.key,
}) extends StatelessWidget {
  /// Width of the badge relative to the slot height.
  static const aspect = 0.866;

  @override
  Widget build(BuildContext context) {
    final t = SnacklistColors.of(Theme.of(context).brightness);
    final width = size * aspect;
    final shape = Container(
      width: width,
      height: width,
      alignment: Alignment.center,
      decoration: ShapeDecoration(
        color: face,
        shape: HexBorder(
          side: BorderSide(color: contour ?? t.edge, width: HlBorder.width),
        ),
      ),
      child: child,
    );

    return SizedBox(
      width: width,
      height: size,
      child: Center(child: shape),
    );
  }
}
