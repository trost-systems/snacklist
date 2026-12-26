import 'package:family_groceries/design/tokens.g.dart';
import 'package:flutter/widgets.dart';

/// Whether either platform motion preference requests less movement.
bool hlReduceMotion(BuildContext context) =>
    (MediaQuery.maybeDisableAnimationsOf(context) ?? false) ||
    (MediaQuery.maybeReduceMotionOf(context) ?? false);

/// [duration], or none when the platform requests reduced motion.
Duration hlMotion(BuildContext context, Duration duration) =>
    hlReduceMotion(context) ? Duration.zero : duration;

/// Scrolls [position] to [offset] in [HlDuration.short], or jumps there
/// with reduced motion: a scroll animation of zero length fails an assert,
/// and on the release web build throws before it ends (job 231).
Future<void> hlScrollTo(
  BuildContext context,
  ScrollPosition position,
  double offset,
) async {
  final duration = hlMotion(context, HlDuration.short);
  if (duration == Duration.zero) {
    position.jumpTo(offset);
  } else {
    await position.animateTo(
      offset,
      duration: duration,
      curve: HlEasing.standard,
    );
  }
}

/// Cross-fade keyed content. A departing control is no longer an action
/// or focus stop. Use [waitForEntry] when a tap in the same position
/// would confirm the next step before the shopper could read it.
class const HlFadeSwitch({
  required final Widget child,
  final bool waitForEntry = false,

  /// Remove the old step immediately when overlapping instructions or
  /// actions would be confusing. The new child still fades in.
  final bool fadeInOnly = false,

  /// Pin adjacent content to the same edge throughout a change in height.
  final AlignmentGeometry alignment = Alignment.center,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) => AnimatedSwitcher(
    duration: hlMotion(context, HlDuration.short),
    switchInCurve: HlEasing.standard,
    switchOutCurve: HlEasing.exit,
    transitionBuilder: waitForEntry ? _wait : _fade,
    layoutBuilder: (current, previous) => Stack(
      alignment: alignment,
      children: [if (!fadeInOnly) ...previous, ?current],
    ),
    child: child,
  );

  static Widget _wait(Widget child, Animation<double> animation) =>
      _fade(child, animation, wait: true);

  static Widget _fade(
    Widget child,
    Animation<double> animation, {
    bool wait = false,
  }) => AnimatedBuilder(
    animation: animation,
    child: FadeTransition(opacity: animation, child: child),
    builder: (context, content) {
      final leaving = animation.status == AnimationStatus.reverse;
      return IgnorePointer(
        ignoring: leaving || (wait && !animation.isCompleted),
        child: ExcludeSemantics(
          excluding: leaving,
          child: ExcludeFocus(excluding: leaving, child: content!),
        ),
      );
    },
  );
}
