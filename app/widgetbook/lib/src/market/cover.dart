import 'package:family_groceries/design/word_wrap.dart';
import 'package:material_ui/material_ui.dart';
import 'package:snacklist_widgetbook/src/market/palette.g.dart';

/// Shared shop sign for the Market editor and selection studies.
class const MarketCover({
  required final MarketPalette palette,
  required final MarketColors colors,
  required final String title,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final scaler = MediaQuery.textScalerOf(context);
    final compact = scaler.scale(MarketTokens.body) > 22;
    final useItemSize = scaler.scale(MarketTokens.title) > 70;
    return ColoredBox(
      color: colors.cover,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 10, 10, 4),
            child: Row(
              children: [
                Expanded(
                  child: Semantics(
                    header: true,
                    child: HlWordWrapText(
                      title,
                      style: MarketType.cover.copyWith(
                        color: colors.onCover,
                        fontSize: useItemSize ? MarketTokens.item : null,
                      ),
                    ),
                  ),
                ),
                if (!compact)
                  Image.asset(
                    'assets/market/${palette.name}.png',
                    width: 116,
                    height: 94,
                    excludeFromSemantics: true,
                  ),
              ],
            ),
          ),
          SizedBox(
            height: 9,
            width: double.infinity,
            child: CustomPaint(painter: _Awning(colors.paper)),
          ),
        ],
      ),
    );
  }
}

/// Scale the last scallop along with the first so neither ends in a sliver.
class const _Awning(final Color color) extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final count = (size.width / (size.height * 2)).round().clamp(1, 200);
    final step = size.width / count;
    final paint = Paint()..color = color;
    for (var i = 0; i < count; i++) {
      canvas.drawOval(Rect.fromLTWH(i * step, 0, step, size.height * 2), paint);
    }
  }

  @override
  bool shouldRepaint(_Awning oldDelegate) => oldDelegate.color != color;
}
