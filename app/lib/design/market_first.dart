import 'dart:math' as math;

import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';

/// Use the same four examples before sign-in and on a fresh list. Each
/// button is an explicit add. Seeing one never creates an item.
List<String> firstGroceries(AppLocalizations l10n) => [
  l10n.marketStarterOil,
  l10n.marketStarterMilk,
  l10n.marketStarterSalt,
  l10n.marketStarterPaste,
];

/// The cover is always a light colour, even on a dark sheet. Keep the
/// wordmark in the clear area to the left of the bottle. The illustration
/// bleeds to the edge of its own panel on a wide screen too.
class const MarketLastDrop({final bool compact = false, super.key})
    extends StatelessWidget {
  @override
  Widget build(BuildContext context) => MarketSign(
    colors: marketColors(context),
    child: LayoutBuilder(
      builder: (context, size) {
        final width = size.maxWidth;
        final mark = width * .45;
        return Semantics(
          label: AppLocalizations.of(context).appTitle,
          image: true,
          excludeSemantics: true,
          child: Stack(
            children: [
              Padding(
                padding: const EdgeInsets.only(bottom: HlSpace.s4),
                child: Image.asset(
                  'assets/market/last-drop.png',
                  width: width,
                  height: width * (compact ? .86 : .95),
                  alignment: Alignment.bottomCenter,
                  fit: BoxFit.cover,
                ),
              ),
              Positioned(
                top: math.max(
                  width * .09,
                  MediaQuery.paddingOf(context).top + HlSpace.s2,
                ),
                left: width * .05,
                width: mark,
                child: Image.asset(
                  'assets/market/sprig-full.png',
                  height: mark * 40 / 144,
                  fit: BoxFit.contain,
                ),
              ),
            ],
          ),
        );
      },
    ),
  );
}

/// On a phone, use two equal columns while both labels fit. At large
/// text sizes keep the icon, full name and touch target in a single row.
class const MarketStarters({
  required final ValueChanged<String> onPick,
  final bool signature = false,
  final bool compact = false,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final c = marketColors(context);
    final examples = firstGroceries(t);
    final style = MarketType.row.copyWith(color: c.text);
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 410),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (signature) ...[
              const MarketSignature(key: ValueKey('list-empty-mark')),
              const SizedBox(height: HlSpace.s5),
            ],
            Semantics(
              header: true,
              child: Text(
                t.marketRunningLow,
                textAlign: TextAlign.center,
                style: MarketType.sheet.copyWith(color: c.text),
              ),
            ),
            if (!compact) ...[
              const SizedBox(height: HlSpace.s1),
              Text(
                t.marketPickFirst,
                textAlign: TextAlign.center,
                style: MarketType.body.copyWith(color: c.detail),
              ),
            ],
            SizedBox(height: compact ? HlSpace.s2 : HlSpace.s4),
            LayoutBuilder(
              builder: (context, bounds) {
                final scaler = MediaQuery.textScalerOf(context);
                var longest = 0.0;
                for (final name in examples) {
                  final painter = TextPainter(
                    text: TextSpan(text: name, style: style),
                    textDirection: Directionality.of(context),
                    textScaler: scaler,
                  )..layout();
                  longest = math.max(longest, painter.width);
                  painter.dispose();
                }
                const gap = HlSpace.s2;
                final half = (bounds.maxWidth - gap) / 2;
                final snug = longest + 58 > half;
                final w = longest + 46 <= half ? half : bounds.maxWidth;
                return Wrap(
                  spacing: gap,
                  runSpacing: gap,
                  children: [
                    for (final name in examples)
                      SizedBox(
                        width: w,
                        child: TextButton(
                          key: ValueKey('first-add-$name'),
                          style: marketControl(c).copyWith(
                            padding: WidgetStatePropertyAll(
                              EdgeInsets.symmetric(
                                horizontal: snug ? HlSpace.s1 : HlSpace.s2,
                                vertical: HlSpace.s2,
                              ),
                            ),
                            minimumSize: const WidgetStatePropertyAll(
                              Size(0, 60),
                            ),
                          ),
                          onPressed: () => onPick(name),
                          child: Row(
                            spacing: snug ? HlSpace.s1 : gap,
                            children: [
                              MarketProduct(name),
                              Expanded(
                                child: Text(
                                  name,
                                  semanticsLabel: t.marketFirstAdd(name),
                                  style: style,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                  ],
                );
              },
            ),
          ],
        ),
      ),
    );
  }
}
