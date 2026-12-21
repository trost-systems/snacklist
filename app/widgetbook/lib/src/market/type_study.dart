import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/design/word_wrap.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';
import 'package:snacklist_widgetbook/src/market/cover.dart';
import 'package:snacklist_widgetbook/src/market/palette.g.dart';

// Keep each quantity with its unit. Semantics gets the unmodified label.
String _variant(String detail) {
  final parts = detail.split(' · ');
  final amount = parts.last.replaceAll(' ', '\u00a0');
  final kind = parts.first.replaceAll(' %', '\u00a0%');
  return '$kind · $amount';
}

/// Reading proof for the Market scale. Preserve a variant and amount even
/// when long names or larger text take the space normally used for artwork.
class const MarketTypeStudy({required final MarketPalette palette, super.key})
    extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final de = AppLocalizations.of(context).localeName.startsWith('de');
    final c = palette.of(Theme.of(context).brightness);
    final showArt =
        MediaQuery.textScalerOf(context).scale(MarketTokens.body) <= 22;
    final products = [
      (
        'milk',
        de ? 'Hafermilch' : 'Oat milk',
        de ? 'Barista · 2 × 1 l' : 'Barista · 2 × 1 L',
      ),
      (
        'salt',
        de ? 'Meersalz mit Jod' : 'Iodised sea salt',
        de ? 'Fein · 250 g' : 'Fine · 250 g',
      ),
      (
        'yogurt',
        de ? 'Griechischer Joghurt' : 'Greek yogurt',
        de ? '10 % Fett · 500 g' : '10% fat · 500 g',
      ),
    ];
    return Material(
      color: c.paper,
      borderRadius: BorderRadius.circular(20),
      clipBehavior: Clip.antiAlias,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          MarketCover(
            title: de ? 'Einkauf' : 'Groceries',
            palette: palette,
            colors: c,
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(
              HlSpace.s4,
              HlSpace.s3,
              HlSpace.s4,
              HlSpace.s4,
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Semantics(
                  header: true,
                  child: HlWordWrapText(
                    de ? 'Von Anna hinzugefügt' : 'Added by Anna',
                    style: MarketType.section.copyWith(color: c.text),
                  ),
                ),
                const SizedBox(height: HlSpace.s1),
                for (final (art, name, detail) in products) ...[
                  if (art != products.first.$1)
                    Divider(color: c.divider, height: 1),
                  Semantics(
                    container: true,
                    excludeSemantics: true,
                    label: '$name, $detail',
                    child: Padding(
                      padding: const EdgeInsets.symmetric(vertical: HlSpace.s3),
                      child: Row(
                        spacing: HlSpace.s3,
                        children: [
                          if (showArt) MarketProduct(art),
                          Expanded(
                            child: Column(
                              spacing: 2,
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                HlWordWrapText(
                                  name,
                                  style: MarketType.row.copyWith(color: c.text),
                                ),
                                HlWordWrapText(
                                  _variant(detail),
                                  style: MarketType.detail.copyWith(
                                    color: c.detail,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}
