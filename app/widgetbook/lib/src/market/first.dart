import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/design/market_first.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';
import 'package:snacklist_widgetbook/src/market/app_art.dart';

/// Two reusable parts for a first-use panel. Exercise the real chooser
/// without a shopping account or a persistent onboarding draft.
class const MarketFirstStudy({required final MarketPalette palette, super.key})
    extends StatefulWidget {
  @override
  State<MarketFirstStudy> createState() => _MarketFirstStudyState();
}

class _MarketFirstStudyState() extends State<MarketFirstStudy> {
  final _art = MarketAppArt();
  int? _item;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final c = widget.palette.of(Theme.of(context).brightness);
    final names = firstGroceries(t);
    return DefaultAssetBundle(
      bundle: _art,
      child: MarketSurface(
        palette: widget.palette,
        child: Material(
          color: c.paper,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const MarketLastDrop(),
              Padding(
                padding: const EdgeInsets.all(HlSpace.s4),
                child: switch (_item) {
                  null => MarketStarters(
                    compact: true,
                    onPick: (name) =>
                        setState(() => _item = names.indexOf(name)),
                  ),
                  final i => Column(
                    mainAxisSize: MainAxisSize.min,
                    spacing: HlSpace.s3,
                    children: [
                      MarketProduct(names[i]),
                      Semantics(
                        liveRegion: true,
                        child: Text(
                          names[i],
                          textAlign: TextAlign.center,
                          style: MarketType.item.copyWith(color: c.text),
                        ),
                      ),
                      MarketButton(
                        key: const ValueKey('first-study-undo'),
                        colors: c,
                        label: t.undo,
                        onPressed: () => setState(() => _item = null),
                      ),
                    ],
                  ),
                },
              ),
            ],
          ),
        ),
      ),
    );
  }
}
