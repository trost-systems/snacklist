import 'package:family_groceries/design/focus_ring.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:material_ui/material_ui.dart';

/// A keyboard and touch link inside a [WidgetSpan]. Its parent span applies
/// the paragraph's text scaling to the whole control, including its ring.
/// Scaling the child text again would turn a 200% link into a 400% link.
class const InlineLink({
  required final String text,
  required final TextStyle? style,
  required final VoidCallback? onTap,
  final Color? color,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) => Semantics(
    link: true,
    child: FocusRingInkWell(
      color: color,
      outline: (rect, outset) => Path()..addRect(rect.inflate(outset)),
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: HlSpace.s1,
          vertical: HlSpace.s1 / 2,
        ),
        child: Text(text, textScaler: TextScaler.noScaling, style: style),
      ),
    ),
  );
}
