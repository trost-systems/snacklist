import 'dart:async';
import 'dart:math' as math;

import 'package:family_groceries/core/pop_if_current.dart';
import 'package:family_groceries/design/focus_ring.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/motion.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:flutter/gestures.dart' show VelocityTracker;
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

const _maxZoom = 6.0;

/// One target between the checkbox and the item name. The owner supplies
/// the image. This control knows nothing about storage, edits or purchases.
class const MarketPhotoButton({
  required final ImageProvider<Object> image,
  required final String name,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final colors = marketColors(context);
    final shape = marketCorners(
      MarketTokens.smallRound,
      MarketTokens.smallTight,
    );
    final label = AppLocalizations.of(context).marketPhotoOpen(name);
    void open() =>
        unawaited(showProductPhoto(context, image: image, name: name));
    return Semantics(
      button: true,
      label: label,
      onTap: open,
      excludeSemantics: true,
      child: FocusRingInkWell(
        outline: (rect, outset) =>
            Path()..addRRect(shape.toRRect(rect.inflate(outset))),
        color: colors.focus,
        onTap: open,
        child: SizedBox.square(
          dimension: HlSize.target,
          child: Stack(
            fit: StackFit.expand,
            children: [
              Padding(
                padding: const EdgeInsets.all(HlSpace.s1),
                child: DecoratedBox(
                  position: DecorationPosition.foreground,
                  decoration: BoxDecoration(
                    borderRadius: shape,
                    border: Border.all(color: colors.text),
                  ),
                  child: ClipRRect(
                    borderRadius: shape,
                    child: Image(
                      image: image,
                      fit: BoxFit.cover,
                      errorBuilder: (_, _, _) => Icon(
                        Icons.broken_image_outlined,
                        color: colors.detail,
                      ),
                    ),
                  ),
                ),
              ),
              PositionedDirectional(
                end: 1,
                bottom: 1,
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    color: colors.paper,
                    borderRadius: marketCorners(7, 3),
                    border: Border.all(color: colors.text),
                  ),
                  child: Padding(
                    padding: const EdgeInsets.all(3),
                    child: Icon(
                      Icons.open_in_full_rounded,
                      color: colors.text,
                      size: 12,
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

Future<void> showProductPhoto(
  BuildContext context, {
  required ImageProvider<Object> image,
  required String name,
}) => showGeneralDialog<void>(
  context: context,
  barrierLabel: AppLocalizations.of(context).close,
  barrierDismissible: true,
  barrierColor: Colors.transparent,
  transitionDuration: hlMotion(context, HlDuration.short),
  pageBuilder: (_, reveal, _) =>
      _Photo(image: image, name: name, reveal: reveal),
);

/// Keep a narrow bottle photo centred on its short axis. InteractiveViewer
/// fills the area below the clock so a pinch can begin in a margin. Its normal
/// pan limits include those margins, which can move the entire label away.
class _PhotoTransform(final GlobalKey picture)
    extends TransformationController {
  Size window = Size.zero;

  @override
  set value(Matrix4 next) {
    if (next.isIdentity()) {
      super.value = next;
      return;
    }
    final raw = picture.currentContext?.size;
    if (raw == null || raw.isEmpty || window.isEmpty) {
      super.value = next;
      return;
    }
    final size = applyBoxFit(BoxFit.contain, raw, window).destination;
    final scale = next.getMaxScaleOnAxis();
    final offset = next.getTranslation();
    double bound(double x, double full, double fitted) {
      final center = full * (1 - scale) / 2;
      final travel = math.max(0, fitted * scale - full) / 2;
      return x.clamp(center - travel, center + travel);
    }

    super.value = next.clone()
      ..setTranslationRaw(
        bound(offset.x, window.width, size.width),
        bound(offset.y, window.height, size.height),
        0,
      );
  }
}

class const _Photo({
  required final Animation<double> reveal,
  required final ImageProvider<Object> image,
  required final String name,
}) extends StatefulWidget {
  @override
  State<_Photo> createState() => _PhotoState();
}

class _PhotoState() extends State<_Photo> with TickerProviderStateMixin {
  final _picture = GlobalKey();
  late final _zoom = _PhotoTransform(_picture);
  late final _pull = AnimationController.unbounded(vsync: this);
  late final _ease = AnimationController(
    vsync: this,
    duration: HlDuration.short,
  )..addListener(_animateScale);
  Matrix4Tween? _path;
  void _animateScale() {
    if (_path case final path?) {
      _zoom.value = path.transform(HlEasing.standard.transform(_ease.value));
    }
  }

  final _pointers = <int>{};
  VelocityTracker? _swipe;
  var _origin = Offset.zero;
  var _tap = Offset.zero;
  bool get _fitted => _zoom.value.getMaxScaleOnAxis() <= 1.001;
  bool get _reduce => hlReduceMotion(context);
  double get _top => marketDeviceAppearance(context) == null
      ? 0
      : MediaQuery.paddingOf(context).top;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final size = EdgeInsets.only(top: _top)
        .deflateSize(MediaQuery.sizeOf(context));
    if (_zoom.window != size) {
      _zoom.window = size;
      _reset();
      _cancel();
    }
  }

  @override
  void dispose() {
    _ease.dispose();
    _zoom.dispose();
    _pull.dispose();
    super.dispose();
  }

  void _close() => popIfCurrent<void>(context);
  void _reset() {
    _ease.stop();
    _zoom.value = Matrix4.identity();
  }

  void _doubleTap() {
    final from = _zoom.value;
    final to = _fitted ? _scaled(2.5, _tap) : Matrix4.identity();
    if (_reduce) {
      _zoom.value = to;
      return;
    }
    _path = Matrix4Tween(begin: from, end: to);
    _ease.forward(from: 0);
  }

  void _magnify(double factor) {
    _ease.stop();
    _zoom.value = _scaled(factor, _zoom.window.center(Offset.zero));
  }

  Matrix4 _scaled(double factor, Offset focus) {
    final scene = _zoom.toScene(focus);
    final scale = (_zoom.value.getMaxScaleOnAxis() * factor).clamp(
      1.0,
      _maxZoom,
    );
    return Matrix4.identity()
      ..translateByDouble(
        focus.dx - scene.dx * scale,
        focus.dy - scene.dy * scale,
        0,
        1,
      )
      ..scaleByDouble(scale, scale, scale, 1);
  }

  void _pan(double x, double y) {
    final previous = _zoom.value.getTranslation();
    _zoom.value = _zoom.value.clone()
      ..setTranslationRaw(previous.x + x, previous.y + y, 0);
  }

  // Observe raw contacts without adding a vertical recognizer that could
  // win against a pinch. A second finger cancels the entire swipe, including
  // the last finger lifting after a pinch back to the original size.
  void _down(PointerDownEvent event) {
    _ease.stop();
    _pointers.add(event.pointer);
    if (_pointers.length != 1 || !_fitted) {
      _cancel();
      return;
    }
    _origin = event.position;
    _swipe = VelocityTracker.withKind(event.kind)
      ..addPosition(event.timeStamp, event.position);
  }

  void _move(PointerMoveEvent event) {
    final swipe = _swipe;
    if (swipe == null) {
      return;
    }
    final delta = event.position - _origin;
    if (!_fitted ||
        delta.dy < -16 ||
        (delta.dx.abs() > 16 && delta.dx.abs() * 1.35 > delta.dy)) {
      _cancel();
      return;
    }
    swipe.addPosition(event.timeStamp, event.position);
    _pull.value = math.max(0, delta.dy);
  }

  void _up(PointerUpEvent event) {
    _pointers.remove(event.pointer);
    final swipe = _swipe;
    if (swipe == null) {
      return;
    }
    swipe.addPosition(event.timeStamp, event.position);
    final threshold = (_zoom.window.height * .15).clamp(72.0, 140.0);
    if (_fitted &&
        (_pull.value >= threshold ||
            _pull.value >= 36 &&
                swipe.getVelocity().pixelsPerSecond.dy >= 700)) {
      _swipe = null;
      _close();
    } else {
      _cancel();
    }
  }

  void _cancel() {
    _swipe = null;
    if (_pull.value > 0) {
      _pull.animateTo(
        0,
        duration: _reduce ? Duration.zero : HlDuration.short,
        curve: HlEasing.standard,
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final light = marketDeviceAppearance(context) == Brightness.light;
    final canvas = light ? Colors.white : Colors.black;
    final top = _top;
    return Material(
      type: MaterialType.transparency,
      child: CallbackShortcuts(
        bindings: {
          const SingleActivator(LogicalKeyboardKey.escape): _close,
          const SingleActivator(LogicalKeyboardKey.equal, shift: true): () =>
              _magnify(1.5),
          const SingleActivator(LogicalKeyboardKey.equal): () => _magnify(1.5),
          const SingleActivator(LogicalKeyboardKey.numpadAdd): () =>
              _magnify(1.5),
          const SingleActivator(LogicalKeyboardKey.minus): () =>
              _magnify(1 / 1.5),
          const SingleActivator(LogicalKeyboardKey.numpadSubtract): () =>
              _magnify(1 / 1.5),
          const SingleActivator(LogicalKeyboardKey.digit0): _reset,
          const SingleActivator(LogicalKeyboardKey.arrowLeft): () =>
              _pan(48, 0),
          const SingleActivator(LogicalKeyboardKey.arrowRight): () =>
              _pan(-48, 0),
          const SingleActivator(LogicalKeyboardKey.arrowUp): () => _pan(0, 48),
          const SingleActivator(LogicalKeyboardKey.arrowDown): () =>
              _pan(0, -48),
        },
        child: Stack(
          fit: StackFit.expand,
          children: [
            Listener(
              onPointerDown: _down,
              onPointerMove: _move,
              onPointerUp: _up,
              onPointerCancel: (event) {
                _pointers.remove(event.pointer);
                _cancel();
              },
              child: AnimatedBuilder(
                animation: _pull,
                builder: (_, child) {
                  final amount = (_pull.value / _zoom.window.height).clamp(
                    0.0,
                    1.0,
                  );
                  return ColoredBox(
                    color: canvas.withValues(alpha: 1 - amount),
                    child: Padding(
                      padding: EdgeInsets.only(top: top),
                      child: Transform.translate(
                        offset: Offset(0, _reduce ? 0 : _pull.value),
                        child: child,
                      ),
                    ),
                  );
                },
                child: GestureDetector(
                  excludeFromSemantics: true,
                  onDoubleTapDown: (event) => _tap = event.localPosition,
                  onDoubleTap: _doubleTap,
                  child: InteractiveViewer(
                    key: const ValueKey('product-viewer'),
                    transformationController: _zoom,
                    maxScale: _maxZoom,
                    child: Semantics(
                      image: true,
                      label: widget.name,
                      hint: t.marketPhotoHint,
                      child: FittedBox(
                        child: Image(
                          key: _picture,
                          image: widget.image,
                          excludeFromSemantics: true,
                          errorBuilder: (_, _, _) => SizedBox.fromSize(
                            size: _zoom.window,
                            child: Center(
                              child: Text(
                                t.marketPhotoError,
                                style: MarketType.body.copyWith(
                                  color: light ? Colors.black : Colors.white,
                                ),
                              ),
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
            // Keep the cross off the underlying list while the route fades.
            FadeTransition(
              opacity: widget.reveal.drive(
                CurveTween(
                  curve: const Interval(.55, 1, curve: Curves.easeOut),
                ),
              ),
              child: SafeArea(
                minimum: const EdgeInsets.all(HlSpace.s3),
                child: Align(
                  alignment: AlignmentDirectional.topEnd,
                  child: IconButton(
                    key: const ValueKey('product-photo-close'),
                    autofocus: true,
                    tooltip: t.close,
                    style: withFocusRing(
                      IconButton.styleFrom(
                        foregroundColor: Colors.white,
                        backgroundColor: Colors.black.withValues(alpha: .72),
                        minimumSize: const Size.square(HlSize.target),
                        visualDensity: VisualDensity.standard,
                      ),
                      Colors.white,
                    ),
                    onPressed: _close,
                    icon: const Icon(Icons.close_rounded),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
