import 'dart:math' as math;
import 'dart:ui';

/// The field is always 360 × 270. Only the hit test knows about the ring.
/// Drawing the guide and flying the shot sample the very same curve.
class Flight {
  new sling(Offset pull) : _axis = _stretch(pull), loop = false;

  new loop(Offset drag)
    : _axis = drag * (165 / (76 + drag.distance)),
      loop = true;

  static const fork = Offset(76, 159);
  static const hand = Offset(66, 142);
  static const ring = Offset(280, 140);
  final Offset _axis;
  final bool loop;

  static Offset _stretch(Offset pull) {
    final length = pull.distance;
    if (length <= 48) {
      return pull;
    }
    return pull * ((48 + 24 * (1 - math.exp(-(length - 48) / 24))) / length);
  }

  Offset get pouch => fork + _axis;

  Offset at(double seconds) {
    if (!loop) {
      return fork -
          _axis * (6.35 * seconds) +
          Offset(0, 345 * seconds * seconds);
    }
    final angle = 2 * math.pi * seconds / .85;
    return hand +
        _axis * (1 - math.cos(angle)) +
        Offset(_axis.dy, -_axis.dx) * (.82 * math.sin(angle));
  }

  // Substep independently of the display so a slow frame can't skip a hit.
  ({double end, double? hit}) trace() {
    final limit = loop ? .85 : 1.6;
    for (var n = 0; n < limit * 240; n++) {
      final time = n / 240;
      final position = at(time);
      if ((position - ring).distance <= 42) {
        return (end: loop ? limit : time + .1, hit: time);
      }
      if (!loop &&
          (position.dy > 284 || position.dx < -12 || position.dx > 372)) {
        return (end: time, hit: null);
      }
    }
    return (end: limit, hit: null);
  }
}

bool cutsSticker(Offset start, Offset end) {
  final delta = end - start;
  if (delta.distance < 72) {
    return false;
  }
  const centre = Offset(180, 120);
  final toCentre = centre - start;
  final t =
      (toCentre.dx * delta.dx + toCentre.dy * delta.dy) / delta.distanceSquared;
  return (start + delta * t.clamp(0, 1) - centre).distance < 62;
}
