import 'dart:math' as math;
import 'dart:ui' show SemanticsRole;

import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/motion.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:material_ui/material_ui.dart';

/// Equal, stationary tap targets. Only the coloured selection moves. [tab]
/// supplies the shell's regular focus, gesture and semantics handlers.
class const MarketGlide({
  required final MarketColors colors,
  required final List<String> labels,
  required final int selected,
  required final Widget Function(int slot, double offset, bool label) tab,
  super.key,
}) extends StatelessWidget {
  static const height = 56.0;
  static const _inset = HlSpace.s1;
  static const _contour = 1.5;
  static const _icon = 21.0;
  static const _gap = 7.0;
  static const _duration = Duration(milliseconds: 230);
  static const _curve = Cubic(.19, .8, .21, 1);
  static final _corners = marketCorners(
    MarketTokens.round - _inset,
    MarketTokens.smallTight,
  );
  static final _style = MarketType.row.copyWith(
    fontSize: 15,
    height: 1.24,
    fontWeight: FontWeight.w700,
  );

  @override
  Widget build(BuildContext context) => MediaQuery.withClampedTextScaling(
    maxScaleFactor: 2,
    child: LayoutBuilder(
      builder: (context, constraints) {
        final count = labels.length;
        final scale = MediaQuery.textScalerOf(context);
        final direction = Directionality.of(context);
        final widths = [
          for (final label in labels)
            TextPainter.computeWidth(
              text: TextSpan(text: label, style: _style),
              textDirection: direction,
              textScaler: scale,
              maxLines: 1,
            ),
        ];
        final widest = widths.reduce(math.max);
        final desired = math.max<double>(
          278,
          (widest + _icon + _gap + 2 * HlSpace.s3) * count + 2 * _inset,
        );
        final width = constraints.constrainWidth(desired);
        final slot = (width - 2 * _inset) / count;
        // A third destination can make a small phone too narrow. Decide
        // this once for all slots, so a change of tab never moves a label.
        final labelled = widest + _icon + _gap + HlSpace.s2 <= slot;
        return Semantics(
          role: SemanticsRole.tabBar,
          explicitChildNodes: true,
          container: true,
          child: Material(
            color: colors.field,
            animationDuration: Duration.zero,
            shape: RoundedRectangleBorder(
              borderRadius: marketCorners(
                MarketTokens.round,
                MarketTokens.tight,
              ),
              side: BorderSide(color: colors.boundary, width: _contour),
            ),
            clipBehavior: Clip.antiAlias,
            child: SizedBox(
              width: width,
              height: height,
              child: Padding(
                padding: const EdgeInsets.all(_inset),
                child: TweenAnimationBuilder<double>(
                  key: ValueKey(count),
                  duration: hlMotion(context, _duration),
                  curve: _curve,
                  tween: Tween(end: selected.toDouble()),
                  builder: (context, position, indicator) => Stack(
                    fit: StackFit.expand,
                    children: [
                      PositionedDirectional(
                        start: position * slot,
                        top: 0,
                        bottom: 0,
                        width: slot,
                        child: indicator!,
                      ),
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          for (var i = 0; i < count; i++)
                            Expanded(child: tab(i, position - i, labelled)),
                        ],
                      ),
                    ],
                  ),
                  child: DecoratedBox(
                    key: const ValueKey('market-glide-indicator'),
                    decoration: BoxDecoration(
                      color: colors.selection,
                      borderRadius: _corners,
                      border: Border.all(
                        color: colors.onSelection,
                        width: _contour,
                      ),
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

/// [offset] is the signed distance from this slot to the moving face,
/// measured in slots. It is zero when the selection rests on this tab.
class const MarketGlideLabel({
  required final MarketColors colors,
  required final double offset,
  required final String? label,
  required final IconData icon,
  required final IconData selectedIcon,
  required final bool focused,
  required final bool highlighted,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final covered = offset.abs() < .5;
    final ink = covered ? colors.onSelection : colors.boundary;
    final content = Center(
      child: Row(
        mainAxisSize: MainAxisSize.min,
        spacing: MarketGlide._gap,
        children: [
          Icon(
            covered ? selectedIcon : icon,
            size: MarketGlide._icon,
            color: ink,
          ),
          if (label case final text?)
            Text(
              text,
              maxLines: 1,
              style: MarketGlide._style.copyWith(color: ink),
            ),
        ],
      ),
    );
    // A cross-fade would briefly paint light ink on a light face in dark
    // mode. Match the ink to the surface underneath each pixel during the
    // slide. The two resting states need no shader or duplicate labels.
    final split = offset > 0 ? offset : 1 + offset;
    final direction = Directionality.of(context);
    return Container(
      decoration: highlighted && offset.abs() >= 1
          ? BoxDecoration(
              color: colors.highlight,
              borderRadius: MarketGlide._corners,
            )
          : null,
      foregroundDecoration: focused
          ? BoxDecoration(
              borderRadius: MarketGlide._corners,
              border: Border.all(
                color: covered ? colors.focusOnCover : colors.focus,
                width: HlFocus.ringWidth + (covered ? MarketGlide._contour : 0),
              ),
            )
          : null,
      child: offset == 0 || offset.abs() >= 1
          ? content
          : ShaderMask(
              blendMode: BlendMode.srcIn,
              shaderCallback: (bounds) => LinearGradient(
                begin: AlignmentDirectional.centerStart,
                end: AlignmentDirectional.centerEnd,
                colors: offset > 0
                    ? [colors.boundary, colors.onSelection]
                    : [colors.onSelection, colors.boundary],
                stops: [split, split],
              ).createShader(bounds, textDirection: direction),
              child: content,
            ),
    );
  }
}
