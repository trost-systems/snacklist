import 'package:family_groceries/design/motion.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

/// Retarget from the visible height. AnimatedSize snaps when a new page
/// and its data change the child's size on two consecutive frames.
/// The child still lays out at its final size, including a scroll view's
/// keyboard and text-scale limits. Only the reveal moves.
class const MarketSheetBody({required final Widget child, super.key})
    extends StatefulWidget {
  @override
  State<MarketSheetBody> createState() => _MarketSheetBodyState();
}

class _MarketSheetBodyState()
    extends State<MarketSheetBody>
    with SingleTickerProviderStateMixin {
  late final _animation = AnimationController(vsync: this);

  @override
  void dispose() {
    _animation.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    _animation.duration = hlMotion(context, HlDuration.medium);
    return ClipRect(
      child: _Reveal(animation: _animation, child: widget.child),
    );
  }
}

class const _Reveal({
  required final AnimationController animation,
  required super.child,
}) extends SingleChildRenderObjectWidget {
  @override
  RenderObject createRenderObject(BuildContext context) =>
      _RenderReveal(animation);

  @override
  void updateRenderObject(BuildContext context, _RenderReveal renderObject) {
    renderObject.markNeedsLayout();
  }
}

class _RenderReveal(final AnimationController _animation)
    extends RenderProxyBox {
  double? _target;
  var _from = 0.0;
  var _layingOut = false;

  @override
  void attach(PipelineOwner owner) {
    super.attach(owner);
    _animation.addListener(_tick);
  }

  @override
  void detach() {
    _animation.removeListener(_tick);
    super.detach();
  }

  void _tick() {
    if (!_layingOut) {
      markNeedsLayout();
    }
  }

  @override
  void performLayout() {
    final prior = hasSize ? size.height : null;
    super.performLayout();
    final height = size.height;
    if (_target != height) {
      _from = prior ?? height;
      _target = height;
      if (_from != height && _animation.duration != Duration.zero) {
        _layingOut = true;
        _animation.forward(from: 0);
        _layingOut = false;
      }
    }
    if (_animation.duration != Duration.zero && _animation.isAnimating) {
      final progress = HlEasing.standard.transform(_animation.value);
      size = constraints.constrain(
        Size(size.width, _from + (height - _from) * progress),
      );
    }
  }
}
