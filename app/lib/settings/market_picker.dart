import 'package:family_groceries/core/market_preference.dart';
import 'package:family_groceries/core/notices.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_selection.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

/// Each option previews both the sign and the paper in the current mode.
/// Keep the radio group in reading order when large text needs a column.
class const MarketThemePicker({super.key}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final preference = context.watch<MarketPreference>();
    final t = AppLocalizations.of(context);
    final mode = Theme.of(context).brightness;
    final size = MediaQuery.textScalerOf(context).scale(MarketTokens.body);
    return Padding(
      padding: const EdgeInsets.fromLTRB(HlSpace.s4, HlSpace.s2, HlSpace.s4, 0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: HlSpace.s2,
        children: [
          RadioGroup<MarketPalette>(
            groupValue: preference.state,
            onChanged: (value) async {
              if (value == null || value == preference.state) {
                return;
              }
              final saved = await preference.pick(value);
              if (!saved && context.mounted) {
                Notices.of(context)
                    .showSnackBar(SnackBar(content: Text(t.marketThemeError)));
              }
            },
            child: LayoutBuilder(
              builder: (context, constraints) {
                const gap = HlSpace.s3;
                final room = constraints.maxWidth + gap;
                final minimum = 64 + 4.4 * size + gap;
                final columns = room >= 4 * minimum
                    ? 4
                    : room >= 2 * minimum
                    ? 2
                    : 1;
                return Wrap(
                  spacing: gap,
                  runSpacing: gap,
                  children: [
                    for (final palette in MarketPalette.values)
                      SizedBox(
                        width: room / columns - gap,
                        child: MarketRadioRow(
                          key: ValueKey('list-theme-${palette.name}'),
                          value: palette,
                          colors: palette.of(mode),
                          label: switch (palette) {
                            MarketPalette.pickle => t.marketPickle,
                            MarketPalette.berry => t.marketBerry,
                            MarketPalette.lemon => t.marketLemon,
                            MarketPalette.tomato => t.marketTomato,
                          },
                          sign: Padding(
                            padding: const EdgeInsets.only(top: 2, bottom: 8),
                            child: Image.asset(
                              'assets/market/${palette.name}.png',
                              height: 48,
                              fit: BoxFit.contain,
                              excludeFromSemantics: true,
                            ),
                          ),
                        ),
                      ),
                  ],
                );
              },
            ),
          ),
          Text(
            t.marketThemeHint,
            style: MarketType.detail.copyWith(
              color: Theme.of(context).colorScheme.onSurfaceVariant,
            ),
          ),
        ],
      ),
    );
  }
}
