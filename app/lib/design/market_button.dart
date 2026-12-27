import 'package:family_groceries/design/focus_ring.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/motion.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/design/word_wrap.dart';
import 'package:material_ui/material_ui.dart';

/// Market uses primary-only depth. Keep [MarketDepth.all] for the
/// original comparison in Widgetbook.
enum MarketDepth() {
  primary,
  all,
}

enum MarketRole() {
  primary,
  secondary,
  destructive,
}

/// Keep Material's hit testing, keyboard activation, disabled state and
/// semantics. Move the face and its content together inside that fixed target.
class const MarketButton({
  required final MarketColors colors,
  required final String label,
  required final VoidCallback? onPressed,
  final MarketDepth depth = MarketDepth.primary,
  final MarketRole role = MarketRole.primary,
  final IconData? icon,
  final String? busyLabel,

  /// For repeated short actions, include the object the action affects.
  final String? semanticsLabel,
  super.key,
}) extends StatelessWidget {
  /// Split long words at a syllable in bounded forms. The interactive key
  /// and spoken name must stay the same as the unconstrained button.
  MarketButton fitWidth(BuildContext context, double width) {
    final display = hyphenateToFit(
      label,
      MarketType.action,
      MediaQuery.textScalerOf(context),
      width - 2 * (HlSpace.s3 + HlBorder.width),
      Directionality.of(context),
    );
    if (display == label || icon != null) {
      return this;
    }
    return MarketButton(
      key: key,
      colors: colors,
      label: display,
      semanticsLabel: semanticsLabel ?? label,
      onPressed: onPressed,
      depth: depth,
      role: role,
      busyLabel: busyLabel,
    );
  }

  @override
  Widget build(BuildContext context) {
    final busy = busyLabel != null;
    final disabled = !busy && onPressed == null;
    final small = icon != null;
    final primary = role == MarketRole.primary;
    final edge = primary ? colors.actionEdge : colors.text;
    final raised =
        primary || (role == MarketRole.secondary && depth == MarketDepth.all);
    final ink = disabled
        ? colors.detail
        : switch (role) {
            MarketRole.primary => colors.onAction,
            MarketRole.secondary => colors.text,
            MarketRole.destructive => colors.error,
          };
    final shape = marketCorners(
      small ? MarketTokens.smallRound : MarketTokens.round,
      small ? MarketTokens.smallTight : MarketTokens.tight,
    );
    final outlined =
        primary || raised || small || role == MarketRole.destructive;
    final surface = primary && !disabled ? colors.action : colors.paper;
    final content = switch (icon) {
      final glyph? => Icon(
        glyph,
        size: 23,
        semanticLabel: semanticsLabel ?? label,
      ),
      null => Text(
        label,
        semanticsLabel: semanticsLabel,
        textAlign: TextAlign.center,
      ),
    };
    return TextButton(
      onPressed: busy ? null : onPressed,
      clipBehavior: Clip.none,
      style: ButtonStyle(
        tapTargetSize: MaterialTapTargetSize.shrinkWrap,
        visualDensity: VisualDensity.standard,
        minimumSize: WidgetStatePropertyAll(
          Size(HlSize.target, small ? HlSize.target : 54),
        ),
        foregroundColor: WidgetStatePropertyAll(ink),
        iconColor: WidgetStatePropertyAll(ink),
        textStyle: const WidgetStatePropertyAll(MarketType.action),
        backgroundColor: const WidgetStatePropertyAll(Colors.transparent),
        overlayColor: const WidgetStatePropertyAll(Colors.transparent),
        splashFactory: NoSplash.splashFactory,
        shape: WidgetStatePropertyAll(
          RoundedRectangleBorder(borderRadius: shape),
        ),
        side: const WidgetStatePropertyAll(BorderSide.none),
        animationDuration: Duration.zero,
        padding: WidgetStatePropertyAll(
          EdgeInsets.symmetric(
            horizontal: small ? 0 : HlSpace.s3,
            vertical: HlSpace.s2,
          ),
        ),
        backgroundBuilder: (context, states, child) {
          final pressed = states.contains(WidgetState.pressed);
          final hover = states.contains(WidgetState.hovered);
          final focused = showsFocusRing(states);
          final travel = raised && !disabled ? HlDepth.edge : 0.0;
          final dy = pressed || busy
              ? travel
              : hover && raised
              ? -HlDepth.lift
              : 0.0;
          final face = Color.alphaBlend(
            ink.withValues(
              alpha: !raised && pressed
                  ? 0.14
                  : hover
                  ? 0.07
                  : 0,
            ),
            surface,
          );
          return Stack(
            fit: StackFit.passthrough,
            clipBehavior: Clip.none,
            children: [
              Positioned.fill(
                top: travel,
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    color: travel > 0 ? edge : null,
                    borderRadius: shape,
                  ),
                ),
              ),
              TweenAnimationBuilder<double>(
                duration: hlMotion(
                  context,
                  pressed ? HlDuration.press : HlDuration.release,
                ),
                curve: pressed ? HlEasing.press : HlEasing.standard,
                tween: Tween(end: dy),
                builder: (context, offset, content) => Transform.translate(
                  offset: Offset(0, offset),
                  child: content,
                ),
                child: Padding(
                  padding: EdgeInsets.only(bottom: travel),
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      borderRadius: shape,
                      color: face,
                      border: outlined
                          ? Border.all(
                              color: disabled
                                  ? colors.divider
                                  : role == MarketRole.destructive
                                  ? colors.error
                                  : edge,
                              width: HlBorder.width,
                            )
                          : null,
                    ),
                    child: child,
                  ),
                ),
              ),
            ],
          ).withMarketFocus(focused, shape, colors.focus);
        },
      ),
      child: !busy
          ? content
          : Semantics(
              liveRegion: true,
              label: busyLabel,
              excludeSemantics: true,
              child: Stack(
                alignment: Alignment.center,
                children: [
                  Opacity(opacity: 0, child: content),
                  SizedBox.square(
                    dimension: 20,
                    child: CircularProgressIndicator(
                      strokeWidth: 2.5,
                      color: ink,
                      value: hlReduceMotion(context) ? 0.75 : null,
                    ),
                  ),
                ],
              ),
            ),
    );
  }
}
