import 'package:family_groceries/design/tokens.g.dart';

const cardRadius = HlSoft.lg;
const sheetRadius = HlSoft.xl;

/// The corner radius of a soft shape whose shorter side is [side], nested
/// by size: a badge [HlSoft.xs], a chip [HlSoft.sm], a button or field
/// [HlSoft.md], the tab bar capsule and anything larger [HlSoft.lg].
double softRadius(double side) => switch (side) {
  < 28 => HlSoft.xs,
  < 40 => HlSoft.sm,
  < 60 => HlSoft.md,
  _ => HlSoft.lg,
};
