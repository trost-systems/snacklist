import 'dart:math' as math;

import 'package:family_groceries/design/focus_ring.dart';
import 'package:family_groceries/design/hex_border.dart';
import 'package:family_groceries/design/hex_radio.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_selection.dart';
import 'package:family_groceries/design/motion.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/design/word_wrap.dart';
import 'package:material_ui/material_ui.dart';

/// One option of a [HexSegmented]: the [value] it picks, its [label] and
/// optionally an [icon] before it. [key] goes on the segment.
class const HexSegment<T>({
  required final T value,
  required final String label,
  final IconData? icon,
  final Key? key,
});

/// The 6b segmented control: all options at once in one horizontal hex track
/// with the 2 px contour, the picked one under a honey hex that slides to
/// the next pick in [HlDuration.medium] on the standard curve (it jumps with
/// reduced motion). One tap picks; nothing cycles.
///
/// Built on [RadioGroup] and [RawRadio] like `HexRadio`: each segment is a
/// radio button (checked, in a mutually exclusive group, 48 dp tall) with
/// its label, Space and Enter pick, the arrow keys move the pick and the
/// focused segment gets the focus ring. [label] names the group for screen
/// readers. Without [onChanged] the control is disabled.
///
/// When a label does not fit its share of the track at the full text size,
/// with [stackWhenTight] the options stack instead, one [HexRadioTile] each,
/// with labels that wrap at the full size; without it every label shrinks
/// by the same factor.
class const HexSegmented<T>({
  required final List<HexSegment<T>> segments,
  required final T value,
  required final ValueChanged<T>? onChanged,
  final String? label,
  final MarketColors? colors,

  /// Whether the options stack when a label does not fit; without it the
  /// labels shrink to fit the track, for a toolbar with no room to grow.
  final bool stackWhenTight = false,
  super.key,
}) extends StatelessWidget {
  /// Between the track's contour and the indicator's: the contour and 2 px.
  static const _gap = HlBorder.width + 2;
  static const _iconSize = 18.0;
  static const _iconGap = HlSpace.s2;

  @override
  Widget build(BuildContext context) {
    assert(segments.isNotEmpty, 'a segmented control needs options');
    final t = SnacklistColors.of(Theme.of(context).brightness);
    final enabled = onChanged != null;
    final c = colors;
    ShapeBorder outline(Color line, {bool track = false}) {
      final side = BorderSide(color: line, width: HlBorder.width);
      if (c == null) {
        return HexBorder(side: side);
      }
      return RoundedRectangleBorder(
        side: side,
        borderRadius: track
            ? marketCorners(MarketTokens.round, MarketTokens.tight)
            : _selectionRadius(),
      );
    }

    final picked = segments.indexWhere((s) => s.value == value);
    // The indicator's sides sit [_gap] from the track's.
    final along = c == null ? HexBorder.alongFor(_gap) : _gap;
    // On dark paper an unselected label is light. A light selection
    // sliding underneath it would make it unreadable until the slide ends.
    final slide = c != null && Theme.of(context).brightness == Brightness.dark
        ? Duration.zero
        : hlMotion(context, HlDuration.medium);
    final scaler = MediaQuery.textScalerOf(context);
    // The picked weight, the widest a label gets.
    final style = DefaultTextStyle.of(context).style.merge(
      Theme.of(context).textTheme.labelLarge!
          .copyWith(fontWeight: FontWeight.w800),
    );
    final inset = c == null ? hexLabelInset(style, scaler) : HlSpace.s2;
    double labelWidth(HexSegment<T> segment) {
      final text = TextPainter(
        text: TextSpan(text: segment.label, style: style),
        textScaler: scaler,
        maxLines: 1,
        textDirection: Directionality.of(context),
      )..layout();
      final width = text.width;
      text.dispose();
      return width;
    }

    final labels = segments.map(labelWidth).toList();
    final widestLabel = labels.reduce(math.max);
    final widest = [
      for (final (i, segment) in segments.indexed)
        labels[i] + (segment.icon == null ? 0 : _iconSize + _iconGap),
    ].reduce(math.max);
    return Semantics(
      container: true,
      label: label,
      child: RadioGroup<T>(
        groupValue: value,
        onChanged: (picked) {
          if (picked != null) {
            onChanged?.call(picked);
          }
        },
        child: LayoutBuilder(
          builder: (context, constraints) {
            final share = (constraints.maxWidth - 2 * along) / segments.length;
            final tight = widestLabel + 2 * inset > share;
            if (tight && stackWhenTight) {
              return ListTileTheme.merge(
                contentPadding: EdgeInsets.zero,
                child: Column(
                  children: [
                    for (final segment in segments)
                      if (c != null)
                        MarketRadioRow<T>(
                          key: segment.key,
                          colors: c,
                          label: segment.label,
                          value: segment.value,
                          enabled: enabled,
                        )
                      else
                        HexRadioTile<T>(
                          key: segment.key,
                          value: segment.value,
                          enabled: enabled,
                          title: HlWordWrapText(segment.label),
                        ),
                  ],
                ),
              );
            }
            return SizedBox(
              height: HlSize.target,
              child: Stack(
                children: [
                  Positioned.fill(
                    child: DecoratedBox(
                      decoration: ShapeDecoration(
                        color: c?.field ?? t.surfaceSunken,
                        shape: outline(
                          enabled
                              ? c?.boundary ?? t.border
                              : c?.divider ?? t.divider,
                          track: true,
                        ),
                      ),
                    ),
                  ),
                  Positioned.fill(
                    child: Padding(
                      padding: EdgeInsets.symmetric(
                        horizontal: along,
                        vertical: _gap,
                      ),
                      child: AnimatedAlign(
                        // A brightness change can interrupt a running slide.
                        key: ValueKey(c),
                        duration: slide,
                        curve: HlEasing.standard,
                        alignment: Alignment(
                          segments.length == 1
                              ? 0
                              : -1 + 2 * picked / (segments.length - 1),
                          0,
                        ),
                        child: FractionallySizedBox(
                          widthFactor: 1 / segments.length,
                          heightFactor: 1,
                          child: DecoratedBox(
                            decoration: ShapeDecoration(
                              color: enabled
                                  ? c?.selection ?? t.honey
                                  : c?.highlight ?? t.honeySoft,
                              shape: outline(
                                enabled
                                    ? c?.selectionEdge ?? t.edge
                                    : c?.divider ?? t.divider,
                              ),
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                  Positioned.fill(
                    child: Padding(
                      padding: EdgeInsets.symmetric(horizontal: along),
                      child: Row(
                        children: [
                          for (final segment in segments)
                            Expanded(
                              child: _Segment<T>(
                                key: segment.key,
                                colors: c,
                                segment: segment,
                                picked: segment.value == value,
                                enabled: enabled,
                                slide: slide,
                                inset: inset,
                                labelWidth: tight ? widestLabel : null,
                                icon: widest + 2 * inset <= share,
                              ),
                            ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            );
          },
        ),
      ),
    );
  }
}

BorderRadius _selectionRadius() =>
    marketCorners(MarketTokens.smallRound, MarketTokens.smallTight);

class const _Segment<T>({
  required final MarketColors? colors,
  required final HexSegment<T> segment,
  required final bool picked,
  required final bool enabled,
  required final Duration slide,

  /// Room between the label and the segment's tips.
  required final double inset,

  /// The widest label's width when it does not fit: every label then
  /// shrinks by the same factor. Null when they fit.
  required final double? labelWidth,

  /// Whether the segment shows its icon: all of them or none.
  required final bool icon,
  super.key,
}) extends StatefulWidget {
  @override
  State<_Segment<T>> createState() => _SegmentState<T>();
}

class _SegmentState<T>() extends State<_Segment<T>> {
  final _focus = FocusNode();

  @override
  void dispose() {
    _focus.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final t = SnacklistColors.of(Theme.of(context).brightness);
    final registry = RadioGroup.maybeOf<T>(context);
    final (segment, picked, enabled, slide) = (
      widget.segment,
      widget.picked,
      widget.enabled,
      widget.slide,
    );
    final c = widget.colors;
    final color = !enabled
        ? c?.detail ?? t.textMuted
        : picked
        ? c?.onSelection ?? t.onHoney
        : c?.text ?? t.text;
    return MergeSemantics(
      child: RawRadio<T>(
        value: segment.value,
        mouseCursor: WidgetStateMouseCursor.clickable,
        toggleable: false,
        focusNode: _focus,
        autofocus: false,
        groupRegistry: registry,
        enabled: enabled && registry != null,
        builder: (context, state) {
          state.positionController.duration = Duration.zero;
          state.reactionController.duration = hlMotion(
            context,
            HlDuration.press,
          );
          final focused = state.states.contains(WidgetState.focused);
          return CustomPaint(
            // On the honey indicator the ring takes its contour along.
            foregroundPainter: focused
                ? HexFocusRingPainter(
                    c == null
                        ? focusRingColor(t, honey: picked ? 1 : 0)
                        : picked
                        ? c.focusOnCover
                        : c.focus,
                    radius: c == null ? null : _selectionRadius(),
                    contour: picked ? HlBorder.width : 0,
                    inset: HexSegmented._gap,
                  )
                : null,
            child: Center(
              child: TweenAnimationBuilder<Color?>(
                // A theme swap changes the track and its ink together.
                key: ValueKey(c),
                tween: ColorTween(end: color),
                duration: slide,
                builder: (context, color, _) => IconTheme.merge(
                  data: IconThemeData(
                    color: color,
                    size: HexSegmented._iconSize,
                  ),
                  child: DefaultTextStyle.merge(
                    style: Theme.of(context).textTheme.labelLarge!.copyWith(
                      color: color,
                      fontWeight: picked ? FontWeight.w800 : FontWeight.w600,
                    ),
                    child: Padding(
                      padding: EdgeInsets.symmetric(horizontal: widget.inset),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        spacing: HexSegmented._iconGap,
                        children: [
                          if (segment.icon case final icon? when widget.icon)
                            Icon(icon),
                          Flexible(
                            child: FittedBox(
                              fit: BoxFit.scaleDown,
                              child: SizedBox(
                                width: widget.labelWidth,
                                child: Text(
                                  segment.label,
                                  maxLines: 1,
                                  softWrap: false,
                                  textAlign: TextAlign.center,
                                ),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}
