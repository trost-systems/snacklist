part of 'board.dart';

void _stroke(Canvas canvas, List<Offset> points, Color color, double width) {
  canvas.drawPath(
    Path()..addPolygon(points, false),
    Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = width
      ..strokeJoin = StrokeJoin.round
      ..strokeCap = StrokeCap.round,
  );
}

class const _Shooter(
  final Flight flight,
  final Offset position,
  final bool flying,
  final double time,
) extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    if (!flying || flight.loop) {
      final dot = Paint()..color = const Color(0xfffff3b6);
      for (var i = 1; i <= 32; i++) {
        canvas.drawCircle(
          flight.at(flight.loop ? .85 * i / 32 : i / 20),
          2.3,
          dot,
        );
      }
    }
    const ink = Color(0xff431d2e);
    const orange = Color(0xffffa83b);
    if (flight.loop) {
      canvas
        ..save()
        ..translate(position.dx, position.dy)
        ..rotate(.45 + time * 18);
      const arc = [
        Offset(-22, 12),
        Offset(-6, -11),
        Offset(3, -12),
        Offset(22, 12),
      ];
      _stroke(canvas, arc, ink, 18);
      _stroke(canvas, arc, orange, 14);
      _stroke(canvas, arc, _gold, 9);
      canvas.restore();
    } else {
      const fork = [
        Offset(55, 142),
        Offset(64, 175),
        Offset(76, 186),
        Offset(76, 231),
        Offset(76, 186),
        Offset(90, 175),
        Offset(97, 142),
      ];
      _stroke(canvas, fork, ink, 18);
      _stroke(canvas, fork, const Color(0xffad5e2e), 14);
      _stroke(canvas, fork, orange, 7);
      final rubber = [
        const Offset(55, 143),
        if (flying) Flight.fork else position,
        const Offset(97, 143),
      ];
      _stroke(canvas, rubber, ink, 8);
      _stroke(canvas, rubber, const Color(0xffff8c84), 4);
      canvas
        ..drawCircle(position, 17, Paint()..color = ink)
        ..drawCircle(position, 15, Paint()..color = const Color(0xfffa444a))
        ..drawCircle(
          position - const Offset(6, 5),
          4,
          Paint()..color = Colors.white,
        );
      _stroke(
        canvas,
        [
          position - const Offset(7, 18),
          position - const Offset(0, 13),
          position + const Offset(7, -20),
        ],
        const Color(0xff99db48),
        5,
      );
    }
  }

  @override
  bool shouldRepaint(_Shooter oldDelegate) => true;
}

class const _Half(final int side) extends CustomClipper<Rect> {
  @override
  Rect getClip(Size size) => Rect.fromLTWH(
    side < 0 ? 0 : size.width / 2,
    0,
    size.width / 2,
    size.height,
  );
  @override
  bool shouldReclip(_Half oldClipper) => side != oldClipper.side;
}

class const _Cut(final Offset from, final Offset to, final bool guide)
    extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    if (guide) {
      for (var i = 0; i < 16; i++) {
        canvas.drawCircle(
          Offset.lerp(from, to, i / 15)!,
          2.5,
          Paint()..color = Colors.white,
        );
      }
    } else {
      _stroke(canvas, [from, to], _gold, 5);
    }
  }

  @override
  bool shouldRepaint(_Cut oldDelegate) => true;
}

class const _Glass(final double level) extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final cup = RRect.fromRectAndRadius(
      Offset.zero & size,
      const Radius.circular(15),
    );
    canvas
      ..save()
      ..clipRRect(cup)
      ..drawColor(const Color(0xff24435a), BlendMode.src);
    final fill = Rect.fromLTRB(
      0,
      (1 - level) * size.height,
      size.width,
      size.height,
    );
    canvas.drawRect(fill, Paint()..color = const Color(0xffffb039));
    final zone = Rect.fromLTWH(
      0,
      0,
      size.width,
      size.height * (1 - 540 / 1260),
    );
    canvas.drawRect(zone, Paint()..color = const Color(0x6062ed83));
    _stroke(
      canvas,
      [zone.bottomLeft, zone.bottomRight],
      const Color(0xff92ffac),
      5,
    );
    canvas
      ..restore()
      ..drawRRect(
        cup,
        Paint()
          ..color = const Color(0xffdbedff)
          ..style = PaintingStyle.stroke
          ..strokeWidth = 6,
      );
  }

  @override
  bool shouldRepaint(_Glass oldDelegate) => level != oldDelegate.level;
}
