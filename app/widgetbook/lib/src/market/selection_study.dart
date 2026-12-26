import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/design/word_wrap.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';
import 'package:snacklist_widgetbook/src/market/cover.dart';
import 'package:snacklist_widgetbook/src/market/palette.g.dart';
import 'package:snacklist_widgetbook/src/market/selection.dart';

enum _Stop() {
  supermarket,
  cornerShop,
}

/// Assignment choices are independent of whether an item has been bought.
/// The stop and notification setting live only in this Widgetbook example.
class const MarketSelectionStudy({
  required final MarketPalette palette,
  required final SelectionFill fill,
  final bool disabled = false,
  super.key,
}) extends StatefulWidget {
  @override
  State<MarketSelectionStudy> createState() => _MarketSelectionStudyState();
}

class _MarketSelectionStudyState() extends State<MarketSelectionStudy> {
  var _milk = true;
  var _bananas = false;
  var _notify = true;
  _Stop _stop = _Stop.supermarket;

  @override
  Widget build(BuildContext context) {
    final de = AppLocalizations.of(context).localeName.startsWith('de');
    final c = widget.palette.of(Theme.of(context).brightness);
    final fill = widget.fill;
    final enabled = !widget.disabled;
    Widget title(String text) => Padding(
      padding: const EdgeInsets.fromLTRB(
        HlSpace.s3,
        HlSpace.s3,
        HlSpace.s3,
        HlSpace.s1,
      ),
      child: Semantics(
        header: true,
        child: HlWordWrapText(
          text,
          style: MarketType.section.copyWith(color: c.text),
        ),
      ),
    );
    final line = Divider(
      height: HlSpace.s3,
      indent: HlSpace.s3,
      endIndent: HlSpace.s3,
      color: c.divider,
    );
    return Material(
      color: c.paper,
      borderRadius: BorderRadius.circular(20),
      clipBehavior: Clip.antiAlias,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          MarketCover(
            title: de ? 'Kurztrip' : 'Weekend trip',
            palette: widget.palette,
            colors: c,
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(
              HlSpace.s2,
              0,
              HlSpace.s2,
              HlSpace.s2,
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                title(de ? 'Ich bringe mit' : 'I’ll bring'),
                MarketToggleRow(
                  colors: c,
                  fill: fill,
                  label: de ? '2× Hafermilch' : '2× Oat milk',
                  illustration: const MarketProduct('milk'),
                  value: _milk,
                  onChanged: enabled
                      ? (value) => setState(() => _milk = value)
                      : null,
                ),
                MarketToggleRow(
                  colors: c,
                  fill: fill,
                  label: de ? '4× Bananen' : '4× Bananas',
                  illustration: const MarketProduct('banana'),
                  value: _bananas,
                  onChanged: enabled
                      ? (value) => setState(() => _bananas = value)
                      : null,
                ),
                line,
                title(de ? 'Mein Laden' : 'I’ll shop at'),
                RadioGroup<_Stop>(
                  groupValue: _stop,
                  onChanged: (value) {
                    if (enabled && value != null) {
                      setState(() => _stop = value);
                    }
                  },
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      for (final stop in _Stop.values)
                        MarketRadioRow<_Stop>(
                          colors: c,
                          fill: fill,
                          value: stop,
                          enabled: enabled,
                          label: switch (stop) {
                            _Stop.supermarket =>
                              de ? 'Supermarkt' : 'Supermarket',
                            _Stop.cornerShop =>
                              de ? 'Laden um die Ecke' : 'Corner shop',
                          },
                        ),
                    ],
                  ),
                ),
                line,
                MarketToggleRow(
                  colors: c,
                  fill: fill,
                  kind: MarketToggleKind.switchTrack,
                  label: de
                      ? 'Bei neuen Artikeln benachrichtigen'
                      : 'Notify me about new items',
                  value: _notify,
                  onChanged: enabled
                      ? (value) => setState(() => _notify = value)
                      : null,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
