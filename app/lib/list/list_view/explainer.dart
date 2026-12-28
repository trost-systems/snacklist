import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_first.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';

/// Show starters for a fresh list and a completion message after shopping.
class const EmptyList({
  final ValueChanged<String>? pick,
  final bool completed = false,
  super.key,
}) extends StatelessWidget {
  static const _textWidth = 240.0;

  @override
  Widget build(BuildContext context) {
    final market = marketColors(context);
    if (completed || pick != null) {
      return Padding(
        key: const ValueKey('list-empty'),
        padding: const EdgeInsets.symmetric(
          horizontal: HlSpace.s1,
          vertical: HlSpace.s5,
        ),
        child: switch (pick) {
          final choose? when !completed => MarketStarters(
            signature: true,
            onPick: choose,
          ),
          _ => Semantics(
            header: true,
            child: Text(
              AppLocalizations.of(context).marketCaughtUp,
              key: const ValueKey('list-caught-up'),
              textAlign: TextAlign.center,
              style: MarketType.section.copyWith(color: market.text),
            ),
          ),
        },
      );
    }
    return Padding(
      key: const ValueKey('list-empty'),
      padding: const EdgeInsets.symmetric(
        horizontal: HlSpace.s6,
        vertical: HlSpace.s7,
      ),
      child: Column(
        spacing: HlSpace.s4,
        children: [
          const MarketSignature(key: ValueKey('list-empty-mark')),
          ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: _textWidth),
            child: Text(
              AppLocalizations.of(context).emptyList,
              textAlign: TextAlign.center,
              style: MarketType.section.copyWith(color: market.text),
            ),
          ),
        ],
      ),
    );
  }
}
