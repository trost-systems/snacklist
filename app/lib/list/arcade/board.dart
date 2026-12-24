import 'dart:math' as math;

import 'package:family_groceries/design/motion.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/arcade/flight.dart';
import 'package:family_groceries/list/arcade/game.dart';
import 'package:family_groceries/list/list_view/item_icon.dart';
import 'package:family_groceries/list/model.dart';
import 'package:flutter/semantics.dart' show CustomSemanticsAction;
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

part 'scenery.dart';

const _basket = Offset(180, 221);
const _cup = Offset(220, 148);
const _centre = Offset(180, 120);
const _gold = Color(0xffffe24a);

/// Pointer coordinates, guide dots, collisions and artwork share the field's
/// logical pixels even when the tablet puts the grocery picker alongside it.
class const ArcadeBoard({
  required final ArcadeGame game,
  required final List<Item> items,
  required final Item? target,
  required final ValueChanged<Item> onChoose,
  required final ValueChanged<Item> onWin,
  required final VoidCallback onMiss,
  required final bool immersive,
  super.key,
}) extends StatefulWidget {
  @override
  State<ArcadeBoard> createState() => _BoardState();
}

class _BoardState() extends State<ArcadeBoard> with TickerProviderStateMixin {
  late final _animation = AnimationController(
    vsync: this,
    animationBehavior: AnimationBehavior.preserve,
  )..addStatusListener(_finish);
  late final _hook = AnimationController(
    vsync: this,
    duration: const Duration(seconds: 3),
  );
  Duration _start = Duration.zero;
  int? _pointer;
  Offset _from = Offset.zero;
  Offset _point = Offset.zero;
  Item? _locked;
  double? _hookAt;
  double? _contact;
  double _duration = 0;
  var _hit = false;

  ArcadeGame get _game => widget.game;
  bool get _flying => _locked != null && _pointer == null;
  double get _seconds => _animation.value * _duration;
  double get _hookX =>
      _hookAt ?? 180 + 112 * math.sin(2 * math.pi * _hook.value);
  Offset get _drag => _point - _from;
  Flight get _flight => _game == ArcadeGame.loop
      ? Flight.loop(_locked == null ? const Offset(130, 0) : _drag)
      : Flight.sling(_locked == null ? const Offset(-45, 48) : _drag);

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_game == ArcadeGame.hook &&
        widget.target != null &&
        !MediaQuery.disableAnimationsOf(context)) {
      if (!_hook.isAnimating) {
        _hook.repeat();
      }
    } else {
      _hook.reset();
    }
  }

  @override
  void dispose() {
    _animation.dispose();
    _hook.dispose();
    super.dispose();
  }

  List<({Item item, Offset centre})> get _magnets {
    final visible = widget.items.take(6).toList();
    final selected = widget.target;
    if (selected != null && !visible.any((i) => i.id == selected.id)) {
      visible.last = selected;
    }
    return [
      for (final (n, item) in visible.indexed)
        (item: item, centre: Offset(61 + 119.0 * (n % 3), n < 3 ? 42 : 126)),
    ];
  }

  void _down(PointerDownEvent event) {
    if (_locked != null || event.buttons != 1) {
      return;
    }
    final p = event.localPosition;
    var item = widget.target;
    switch (_game) {
      case ArcadeGame.sling:
        if ((p - Flight.fork).distance > 47) {
          return;
        }
      case ArcadeGame.loop:
        if ((p - Flight.hand).distance > 52) {
          return;
        }
      case ArcadeGame.magnets:
        item = _magnets
            .where(
              (s) =>
                  (s.centre.dx - p.dx).abs() < 55 &&
                  (s.centre.dy - p.dy).abs() < 39,
            )
            .firstOrNull
            ?.item;
      case ArcadeGame.pour:
        if ((p.dx - _cup.dx).abs() > 63 || (p.dy - _cup.dy).abs() > 76) {
          return;
        }
      case ArcadeGame.slice:
      case ArcadeGame.hook:
        break;
    }
    if (item == null) {
      return;
    }
    setState(() {
      _pointer = event.pointer;
      _point = _from = p;
      _locked = item;
      _hookAt = _hookX;
      _start = event.timeStamp;
      if (_game == ArcadeGame.pour) {
        _animation.duration = const Duration(milliseconds: 1260);
        _animation.forward(from: 0);
      }
    });
  }

  void _clear() {
    _animation.reset();
    _pointer = null;
    _locked = null;
    _hookAt = null;
    _contact = null;
  }

  void _finish(AnimationStatus status) {
    final item = _locked;
    if (status != AnimationStatus.completed || !_flying || item == null) {
      return;
    }
    setState(_clear);
    if (_hit) {
      widget.onWin(item);
    } else {
      widget.onMiss();
    }
  }

  void _up(PointerUpEvent event) {
    final item = _locked;
    if (_pointer != event.pointer || item == null) {
      return;
    }
    _point = event.localPosition;
    final length = _drag.distance;
    var hit = false;
    var seconds = .26;
    switch (_game) {
      case ArcadeGame.sling:
      case ArcadeGame.loop:
        if (_game == ArcadeGame.loop ? _drag.dx < 24 : length < 13) {
          setState(_clear);
          return;
        }
        final trace = _flight.trace();
        _contact = trace.hit;
        seconds = trace.end;
        hit = trace.hit != null;
      case ArcadeGame.magnets:
        if (length < 16) {
          setState(_clear);
          widget.onChoose(item);
          return;
        }
        hit = length > 28 && (_point - _basket).distance <= 53;
      case ArcadeGame.hook:
        hit = length < 20 && (_hookX - 180).abs() < 64;
        seconds = .72;
      case ArcadeGame.slice:
        hit = cutsSticker(_from, _point);
        seconds = .36;
      case ArcadeGame.pour:
        final held = (event.timeStamp - _start).inMilliseconds;
        hit = length < 85 && held >= 540 && held <= 1290;
        setState(_clear);
        if (hit) {
          widget.onWin(item);
        } else {
          widget.onMiss();
        }
        return;
    }
    setState(() {
      _pointer = null;
      _hit = hit;
      _duration = seconds;
    });
    final duration = hlMotion(
      context,
      Duration(milliseconds: (seconds * 1000).round()),
    );
    if (duration == Duration.zero) {
      _finish(AnimationStatus.completed);
    } else {
      _animation.duration = duration;
      _animation.forward(from: 0);
    }
  }

  void _assist() {
    final item = widget.target;
    if (item != null && _locked == null) {
      widget.onWin(item);
    }
  }

  @override
  Widget build(BuildContext context) {
    final target = widget.target;
    final l = AppLocalizations.of(context);
    return AspectRatio(
      aspectRatio: 4 / 3,
      child: ClipRRect(
        borderRadius: BorderRadius.circular(18),
        child: DecoratedBox(
          decoration: widget.immersive ? const BoxDecoration() : _game.backdrop,
          child: Semantics(
            identifier: 'arcade-field',
            container: true,
            label: _game.title(l),
            customSemanticsActions: target == null
                ? null
                : {
                    CustomSemanticsAction(label: l.arcadeCheck(target.name)):
                        _assist,
                  },
            child: CallbackShortcuts(
              bindings: {
                const SingleActivator(LogicalKeyboardKey.enter): _assist,
              },
              child: Focus(
                child: ExcludeSemantics(
                  child: FittedBox(
                    child: Listener(
                      key: const ValueKey('arcade-field'),
                      behavior: HitTestBehavior.opaque,
                      onPointerDown: _down,
                      onPointerMove: (event) {
                        if (event.pointer == _pointer) {
                          setState(() => _point = event.localPosition);
                        }
                      },
                      onPointerUp: _up,
                      onPointerCancel: (event) {
                        if (event.pointer == _pointer) {
                          setState(_clear);
                        }
                      },
                      child: AnimatedBuilder(
                        animation: Listenable.merge([_animation, _hook]),
                        builder: (_, _) => SizedBox(
                          width: 360,
                          height: 270,
                          child: Stack(children: _scene(target)),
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
    );
  }

  List<Widget> _scene(Item? target) {
    if (_game == ArcadeGame.magnets) {
      return [
        _at(
          _basket,
          Image.asset('assets/arcade/basket.webp', width: 92, height: 84),
        ),
        for (final magnet in _magnets)
          if (magnet.item.id != _locked?.id)
            _token(magnet.item, magnet.centre, size: 45),
        if (_locked case final item?) _token(item, _point, size: 50),
      ];
    }
    if (target == null) {
      return [Center(child: Icon(_game.icon, size: 76, color: _game.color))];
    }
    final progress = _animation.value;
    switch (_game) {
      case ArcadeGame.sling:
      case ArcadeGame.loop:
        final flight = _flight;
        final flying = _flying;
        final pos = flying
            ? flight.at(_seconds)
            : flight.loop
            ? Flight.hand
            : _locked == null
            ? Flight.fork
            : flight.pouch;
        final carrying =
            flight.loop && _contact != null && _seconds >= _contact!;
        return [
          if (!carrying) _token(target, Flight.ring, size: 49, ring: true),
          CustomPaint(
            size: const Size(360, 270),
            painter: _Shooter(flight, pos, flying, _seconds),
          ),
          if (carrying) _token(target, pos, size: 38),
        ];
      case ArcadeGame.hook:
        final depth = 32 + 135 * math.sin(math.pi * progress);
        return [
          _at(
            Offset(_hookX, depth / 2),
            Container(width: 3, height: depth, color: Colors.white),
          ),
          _at(
            Offset(_hookX, depth),
            const Icon(Icons.phishing_outlined, color: Colors.white, size: 50),
          ),
          _token(
            target,
            _flying && _hit && progress > .5
                ? Offset(_hookX, depth + 21)
                : const Offset(180, 184),
            size: 58,
            ring: true,
          ),
        ];
      case ArcadeGame.slice:
        return [
          if (_flying && _hit)
            for (final side in [-1, 1])
              _at(
                _centre +
                    Offset(side * 72 * progress, 50 * progress * progress),
                Transform.rotate(
                  angle: side * progress * .65,
                  child: ClipRect(
                    clipper: _Half(side),
                    child: _food(target, 124),
                  ),
                ),
              ),
          if (!_flying || !_hit) _token(target, _centre, size: 124),
          CustomPaint(
            size: const Size(360, 270),
            painter: _Cut(
              _locked == null ? const Offset(80, 120) : _from,
              _locked == null ? const Offset(280, 120) : _point,
              _locked == null,
            ),
          ),
        ];
      case ArcadeGame.pour:
        return [
          _token(target, const Offset(85, 132), size: 78),
          _at(
            _cup,
            CustomPaint(
              size: const Size(100, 136),
              painter: _Glass(_locked == null ? .18 : progress),
            ),
          ),
        ];
      case ArcadeGame.magnets:
        return [];
    }
  }

  Widget _at(Offset position, Widget child) => Positioned(
    left: position.dx,
    top: position.dy,
    child: FractionalTranslation(
      translation: const Offset(-.5, -.5),
      child: child,
    ),
  );

  Widget _food(Item item, double size) => SizedBox.square(
    dimension: size,
    child: FittedBox(child: ItemIcon(item.name, size: size)),
  );

  Widget _token(
    Item item,
    Offset position, {
    required double size,
    bool ring = false,
  }) {
    final width = size > 80 ? 185.0 : 106.0;
    return Positioned.fill(
      child: Stack(
        children: [
          _at(
            position,
            Container(
              width: ring ? 84 : null,
              height: ring ? 84 : null,
              alignment: ring ? Alignment.center : null,
              decoration: ring
                  ? BoxDecoration(
                      shape: BoxShape.circle,
                      color: const Color(0xba0b1024),
                      border: Border.all(width: 3, color: _gold),
                    )
                  : null,
              child: _food(item, size),
            ),
          ),
          _at(
            Offset(
              position.dx.clamp(width / 2 + 2, 358 - width / 2),
              position.dy + (ring ? 55 : size / 2 + 13),
            ),
            Container(
              constraints: BoxConstraints(maxWidth: width),
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
              decoration: BoxDecoration(
                color: const Color(0xef0b1024),
                borderRadius: BorderRadius.circular(10),
              ),
              child: Text(
                item.name,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  color: Colors.white,
                  fontWeight: FontWeight.w700,
                  fontSize: 13,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
