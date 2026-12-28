import 'package:family_groceries/design/focus_ring.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_selection.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:material_ui/material_ui.dart';

/// The 6b check box for opt-ins: a pointy-top hex like the site's `.hxp`
/// check boxes, 26 px tall, with the 2 px contour. Unchecked it is a raised
/// face on the navy contour; checked it turns lemon, the colour of every
/// picked control (switch, radio), and a navy check draws itself in
/// [HlDuration.short] (at once with reduced motion). The list's mint is for
/// a ticked item, not for a choice.
///
/// Built on [ToggleableStateMixin] like Material's check box: keyboard
/// activation, focus, hover and the checked semantics come from Flutter. Its
/// box is [HlSize.target] square. Under the rounded shape the hex is a rounded
/// square as wide as the hex.
class const HexCheckbox({
  required final bool value,
  required final ValueChanged<bool>? onChanged,
  final bool autofocus = false,
  final Color? outline,
  super.key,
}) extends StatefulWidget {
  /// The hex itself, pointy-top: [height] tall and `0.866 * height` wide.
  static const height = 26.0;

  @override
  State<HexCheckbox> createState() => _HexCheckboxState();
}

class _HexCheckboxState()
    extends State<HexCheckbox>
    with TickerProviderStateMixin, ToggleableStateMixin {
  @override
  ValueChanged<bool?>? get onChanged => switch (widget.onChanged) {
    final changed? => (on) => changed(on!),
    null => null,
  };

  @override
  bool? get value => widget.value;

  @override
  bool get tristate => false;

  @override
  void didUpdateWidget(HexCheckbox oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.value != widget.value) {
      animateToValue();
    }
  }

  @override
  Widget build(BuildContext context) {
    final market = marketColors(context);

    return Semantics(
      checked: widget.value,
      child: buildToggleableWithChild(
        autofocus: widget.autofocus,
        mouseCursor: WidgetStateMouseCursor.clickable,
        child: marketCheck(context, this, market),
      ),
    );
  }
}

/// A list row with a [HexCheckbox] at its start, as [CheckboxListTile] has: a
/// tap anywhere on the row flips it, and the row reads as one check box with
/// the title and subtitle as its label. Without [onChanged] the row and the
/// box are disabled.
class const HexCheckboxListTile({
  required final Widget title,
  required final bool value,
  required final ValueChanged<bool>? onChanged,
  final Widget? subtitle,
  final EdgeInsetsGeometry? contentPadding,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) => MergeSemantics(
    child: FocusRingTile(
      child: ListTile(
        contentPadding: contentPadding,
        // The row takes focus and taps; the box only shows the value.
        leading: ExcludeFocus(
          child: HexCheckbox(value: value, onChanged: onChanged),
        ),
        title: title,
        subtitle: subtitle,
        enabled: onChanged != null,
        onTap: switch (onChanged) {
          final changed? => () => changed(!value),
          null => null,
        },
      ),
    ),
  );
}
