import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_menu.dart';
import 'package:family_groceries/design/motion.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/design/word_wrap.dart';
import 'package:flutter/gestures.dart' show DragStartBehavior;
import 'package:material_ui/material_ui.dart';

/// Only the treatment of a selected control changes between these trials.
enum SelectionFill() {
  ink,
  colour,
}

enum MarketToggleKind() {
  checkbox,
  switchTrack,
}

/// A single, full-width action. Use a checkbox for independent choices and
/// a switch for a preference that takes effect immediately. Editable grocery
/// rows have separate targets for the name and checkbox, so don't wrap one.
class const MarketToggleRow({
  required final MarketColors colors,
  required final String label,
  required final bool value,
  required final ValueChanged<bool>? onChanged,
  final SelectionFill fill = SelectionFill.colour,
  final MarketToggleKind kind = MarketToggleKind.checkbox,
  final Widget? illustration,
  final Color? background,
  final Widget? subtitle,
  super.key,
}) extends StatefulWidget {
  @override
  State<MarketToggleRow> createState() => _MarketToggleRowState();
}

class _MarketToggleRowState()
    extends State<MarketToggleRow>
    with TickerProviderStateMixin, ToggleableStateMixin {
  var _dragging = false;

  @override
  bool get value => widget.value;
  @override
  bool get tristate => false;
  @override
  ValueChanged<bool?>? get onChanged => switch (widget.onChanged) {
    final change? => (v) => change(v!),
    null => null,
  };

  @override
  void didUpdateWidget(MarketToggleRow oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.value != value ||
        oldWidget.kind != widget.kind ||
        oldWidget.onChanged != null && !isInteractive) {
      _resetTrack();
    }
  }

  void _resetTrack() {
    _dragging = false;
    animateToValue();
  }

  /// Dragging belongs to the switch. Everywhere else on the row, the same
  /// gesture can still scroll a sheet without changing the preference.
  Widget _switch(Widget indicator) {
    final track = SizedBox(
      height: HlSize.target,
      child: Center(child: indicator),
    );
    if (!isInteractive) {
      return track;
    }
    // After a recognizer wins the gesture, the system cancelling the
    // pointer can produce a drag end. Only a release may change the value.
    return Listener(
      onPointerCancel: (_) => _resetTrack(),
      child: GestureDetector(
        excludeFromSemantics: true,
        behavior: HitTestBehavior.opaque,
        // Include the initial movement in the 22 dp the thumb travels.
        dragStartBehavior: DragStartBehavior.down,
        onHorizontalDragStart: (_) => _dragging = true,
        onHorizontalDragUpdate: (details) {
          if (!_dragging) {
            return;
          }
          final direction = Directionality.of(context) == TextDirection.ltr
              ? 1
              : -1;
          positionController.value +=
              direction * details.primaryDelta! / _travel;
        },
        onHorizontalDragCancel: _resetTrack,
        onHorizontalDragEnd: (_) {
          final next = positionController.value >= .5;
          if (_dragging && next != value) {
            widget.onChanged?.call(next);
          }
          // A controlled value can be declined or changed externally.
          _resetTrack();
        },
        child: track,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final switchTrack = widget.kind == MarketToggleKind.switchTrack;
    final indicator = _indicator(
      context,
      this,
      widget.colors,
      widget.fill,
      switchTrack ? _Kind.track : _Kind.check,
    );
    return Semantics(
      container: switchTrack,
      toggled: switchTrack ? value : null,
      checked: switchTrack ? null : value,
      child: buildToggleableWithChild(
        mouseCursor: WidgetStateMouseCursor.clickable,
        child: _row(
          context,
          this,
          widget.colors,
          widget.label,
          switchTrack ? _switch(indicator) : indicator,
          illustration: widget.illustration,
          background: widget.background,
          subtitle: widget.subtitle,
        ),
      ),
    );
  }
}

/// One exclusive choice. Flutter's RadioGroup owns selection, Tab, arrow
/// navigation and platform-specific radio announcements for the entire row.
class const MarketRadioRow<T>({
  required final MarketColors colors,
  required final String label,
  required final T value,
  final Widget? subtitle,
  final Widget? sign,
  final SelectionFill fill = SelectionFill.colour,
  final bool enabled = true,
  super.key,
}) extends StatefulWidget {
  @override
  State<MarketRadioRow<T>> createState() => _MarketRadioRowState<T>();
}

class _MarketRadioRowState<T>() extends State<MarketRadioRow<T>> {
  final _focus = FocusNode();

  @override
  void dispose() {
    _focus.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final group = RadioGroup.maybeOf<T>(context);
    return RawRadio<T>(
      value: widget.value,
      mouseCursor: WidgetStateMouseCursor.clickable,
      toggleable: false,
      focusNode: _focus,
      autofocus: false,
      groupRegistry: group,
      enabled: widget.enabled && group != null,
      builder: (context, state) => _row(
        context,
        state,
        widget.colors,
        widget.label,
        _indicator(context, state, widget.colors, widget.fill, _Kind.dot),
        sign: widget.sign,
        subtitle: widget.subtitle,
      ),
    );
  }
}

Widget _row(
  BuildContext context,
  ToggleableStateMixin state,
  MarketColors c,
  String label,
  Widget indicator, {
  Widget? illustration,
  Color? background,
  Widget? subtitle,
  Widget? sign,
}) {
  final radius = marketCorners(
    MarketTokens.smallRound,
    MarketTokens.smallTight,
  );
  final pressed = state.isInteractive && state.downPosition != null;
  final hover =
      state.isInteractive && state.states.contains(WidgetState.hovered);
  final focused = state.states.contains(WidgetState.focused);
  final labelRow = Padding(
    padding: const EdgeInsets.symmetric(
      horizontal: HlSpace.s3,
      vertical: HlSpace.s2,
    ),
    child: Row(
      spacing: HlSpace.s3,
      children: [
        if (illustration != null &&
            MediaQuery.textScalerOf(context).scale(MarketTokens.body) <= 22)
          ExcludeSemantics(child: illustration),
        Expanded(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            spacing: HlSpace.s1,
            children: [
              HlWordWrapText(
                label,
                style: MarketType.row.copyWith(
                  color: state.isInteractive ? c.text : c.detail,
                ),
              ),
              if (subtitle != null)
                DefaultTextStyle(
                  style: MarketType.detail.copyWith(color: c.detail),
                  child: subtitle,
                ),
            ],
          ),
        ),
        indicator,
      ],
    ),
  );
  // A theme tile contains two surfaces and a persistent selection border.
  // Its focus belongs outside the tile, on the surrounding page.
  final row = DecoratedBox(
    position: DecorationPosition.foreground,
    decoration: BoxDecoration(
      borderRadius: radius,
      border: focused && sign == null
          ? Border.all(color: c.focus, width: HlFocus.ringWidth)
          : sign == null
          ? null
          : state.value == true
          ? Border.all(color: c.text, width: HlFocus.ringWidth)
          : Border.all(color: c.boundary),
    ),
    child: AnimatedContainer(
      // Press and hover can blend within a palette. When the palette
      // changes, replace the paper with its matching text in the same frame.
      key: ValueKey(c),
      duration: hlMotion(
        context,
        pressed ? HlDuration.press : HlDuration.release,
      ),
      curve: pressed ? HlEasing.press : HlEasing.standard,
      constraints: const BoxConstraints(minHeight: HlSize.target),
      clipBehavior: sign == null ? Clip.none : Clip.antiAlias,
      decoration: BoxDecoration(
        borderRadius: radius,
        color: Color.alphaBlend(
          c.text.withValues(
            alpha: pressed
                ? .12
                : hover
                ? .06
                : 0,
          ),
          background ?? c.paper,
        ),
      ),
      child: sign == null
          ? labelRow
          : Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                MarketSign(colors: c, child: sign),
                labelRow,
              ],
            ),
    ),
  );
  if (sign == null) {
    return row;
  }
  return row.withMarketFocus(
    focused,
    radius,
    activeMarketColors(context)?.focus ?? Theme.of(context).colorScheme.primary,
  );
}

/// Use the same animated mark as a checkbox row without taking over
/// the edit target beside it. The caller supplies semantics and input.
Widget marketCheck(
  BuildContext context,
  ToggleableStateMixin state,
  MarketColors c,
) => Container(
  width: HlSize.target,
  height: HlSize.target,
  alignment: Alignment.center,
  decoration: BoxDecoration(
    borderRadius: marketCorners(
      MarketTokens.smallRound,
      MarketTokens.smallTight,
    ),
    border: state.states.contains(WidgetState.focused)
        ? Border.all(color: c.focus, width: HlFocus.ringWidth)
        : null,
  ),
  child: _indicator(context, state, c, SelectionFill.colour, _Kind.check),
);

enum _Kind() {
  check,
  dot,
  track,
}

const _height = 30.0;
const _width = 52.0;
const _travel = _width - _height;

Widget _indicator(
  BuildContext context,
  ToggleableStateMixin state,
  MarketColors c,
  SelectionFill fill,
  _Kind kind,
) {
  final track = kind == _Kind.track;
  final enabled = state.isInteractive;
  final face = !enabled
      ? c.highlight
      : fill == SelectionFill.ink
      ? c.text
      : c.selection;
  final glyph = !enabled
      ? c.detail
      : fill == SelectionFill.ink
      ? c.paper
      : c.onSelection;
  final duration = hlMotion(
    context,
    track ? HlDuration.medium : HlDuration.short,
  );
  state.positionController.duration = duration;
  state.position
    ..curve = HlEasing.standard
    ..reverseCurve = HlEasing.standard.flipped;
  state.reactionController.duration = hlMotion(context, HlDuration.press);
  return AnimatedBuilder(
    animation: state.positionController,
    builder: (context, child) {
      final position = state.positionController;
      final p = duration == Duration.zero
          ? (state.value! ? 1.0 : 0.0)
          : position.isAnimating
          ? state.position.value
          : position.value;
      return Container(
        width: track ? _width : 24,
        height: track ? _height : 24,
        alignment: AlignmentDirectional(track ? 2 * p - 1 : 0, 0),
        padding: track ? const EdgeInsets.all(3) : null,
        decoration: BoxDecoration(
          color: Color.lerp(c.paper, face, p),
          border: Border.all(
            width: HlBorder.width,
            color: !enabled
                ? c.divider
                : fill == SelectionFill.colour && p >= .5
                ? c.selectionEdge
                : c.text,
          ),
          borderRadius: kind == _Kind.check
              ? marketCorners(MarketTokens.checkRound, MarketTokens.checkTight)
              : BorderRadius.circular(HlRadius.full),
        ),
        child: track
            ? SizedBox.square(
                dimension: 20,
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    color: p < .5 ? (enabled ? c.text : c.detail) : glyph,
                    shape: BoxShape.circle,
                  ),
                ),
              )
            : Transform.scale(scale: p, child: child),
      );
    },
    child: switch (kind) {
      _Kind.check => Icon(Icons.check_rounded, size: 20, color: glyph),
      _Kind.dot => SizedBox.square(
        dimension: 10,
        child: DecoratedBox(
          decoration: BoxDecoration(color: glyph, shape: BoxShape.circle),
        ),
      ),
      _Kind.track => null,
    },
  );
}

/// A named preference section with a switch. Both the single tap and the
/// track drag use the underlying control, including its keyboard semantics.
class const MarketPreferenceToggle({
  required final Key controlKey,
  required final String section,
  required final String label,
  required final bool value,
  required final ValueChanged<bool> onChanged,
  final String? detail,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      MarketSectionTitle(section),
      Padding(
        padding: const EdgeInsets.symmetric(horizontal: HlSpace.s3),
        child: MarketToggleRow(
          key: controlKey,
          colors: marketColors(context),
          kind: MarketToggleKind.switchTrack,
          label: label,
          subtitle: switch (detail) {
            final hint? => HlWordWrapText(hint),
            null => null,
          },
          value: value,
          onChanged: onChanged,
        ),
      ),
    ],
  );
}
