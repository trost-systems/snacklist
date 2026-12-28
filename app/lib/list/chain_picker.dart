import 'dart:async';

import 'package:family_groceries/core/pop_if_current.dart';
import 'package:family_groceries/design/field_border.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_form.dart';
import 'package:family_groceries/design/market_menu.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/chain_suggestions.dart';
import 'package:family_groceries/list/model.dart';
import 'package:family_groceries/list/retailer.dart';
import 'package:material_ui/material_ui.dart';

/// Lets the user pick the chain a store is (job 313, SS1): a search over
/// [list], the phone region's chains first, and, for two letters or more,
/// [match]'s chains of every country first (aliases too: „Hofer“ on a
/// German phone finds Hofer · Österreich). Null when closed without one.
Future<Retailer?> showChainPicker(
  BuildContext context, {
  required Future<List<Retailer>> Function() list,
  required Future<List<RetailerMatch>> Function(String name) match,
  Retailer? current,
}) {
  final palette = marketPalette(context);
  final picker = _ChainPicker(list: list, match: match, current: current);

  return showMarketForm<Retailer>(
    context,
    MarketMenuSheet(
      palette: palette,
      title: AppLocalizations.of(context).storeChainPickerTitle,
      closeKey: const ValueKey('chain-picker-close'),
      child: picker,
    ),
  );
}

class const _ChainPicker({
  required final Future<List<Retailer>> Function() list,
  required final Future<List<RetailerMatch>> Function(String name) match,
  required final Retailer? current,
}) extends StatefulWidget {
  @override
  State<_ChainPicker> createState() => _ChainPickerState();
}

class _ChainPickerState() extends State<_ChainPicker> {
  final _search = TextEditingController();
  List<Retailer>? _all;
  var _matched = const <Retailer>[];
  Timer? _wait;
  var _revision = 0;

  @override
  void initState() {
    super.initState();
    unawaited(
      widget.list().then((all) {
        if (mounted) {
          setState(() => _all = all);
        }
      }),
    );
  }

  @override
  void dispose() {
    _wait?.cancel();
    _search.dispose();
    super.dispose();
  }

  void _changed(String text) {
    _wait?.cancel();
    final revision = ++_revision;
    setState(() => _matched = const []);
    final query = text.trim();
    if (query.length < 2) {
      return;
    }
    _wait = Timer(const Duration(milliseconds: 250), () async {
      final rows = await widget.match(query);
      if (mounted && revision == _revision) {
        setState(() => _matched = [for (final m in rows) m.retailer]);
      }
    });
  }

  /// The server's matches, then the chains whose name holds the text.
  List<Retailer> _shown(List<Retailer> all) {
    final query = nameKey(_search.text);
    if (query.isEmpty) {
      return all;
    }
    final seen = <({String chain, String country})>{};
    return [
      for (final r in [
        ..._matched,
        ...all.where((r) => nameKey(r.name).contains(query)),
      ])
        if (seen.add(r.key)) r,
    ];
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);

    final all = _all;
    final shown = all == null ? null : _shown(all);
    final revision = _revision;
    final c = marketColors(context);
    final search = Padding(
      padding: const EdgeInsets.all(HlSpace.s4),
      child: HintNamed(
        controller: _search,
        hint: l10n.storeChainPickerSearch,
        field: TextField(
          autofillHints: null,
          key: const ValueKey('chain-picker-search'),
          controller: _search,
          style: MarketType.row.copyWith(color: c.text),
          autofocus: true,
          textInputAction: TextInputAction.search,
          onChanged: _changed,
          decoration: InputDecoration(
            hintText: l10n.storeChainPickerSearch,
            prefixIcon: const Icon(Icons.search, size: 20),
          ),
        ),
      ),
    );

    // The field stays at the top, unless a landscape keyboard or very
    // large text needs the whole sheet to scroll.
    return InputDecorationTheme(
      data: marketInputs(c),
      child: LayoutBuilder(
        builder: (context, bounds) {
          final pin =
              bounds.maxHeight >
              160 + MediaQuery.textScalerOf(context).scale(52);
          final rows = ListView(
            key: const ValueKey('chain-picker-list'),
            keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
            padding: EdgeInsets.only(
              bottom: HlSpace.s4 + MediaQuery.paddingOf(context).bottom,
            ),
            children: [
              if (!pin) search,
              if (shown == null)
                const Padding(
                  padding: EdgeInsets.all(HlSpace.s5),
                  child: Center(child: CircularProgressIndicator()),
                )
              else if (shown.isEmpty)
                Padding(
                  padding: const EdgeInsets.all(HlSpace.s4),
                  child: Text(
                    l10n.storeChainPickerEmpty,
                    key: const ValueKey('chain-picker-empty'),
                    style: MarketType.row.copyWith(color: c.detail),
                  ),
                )
              else
                for (final r in shown)
                  MarketChainChoice(
                    r,
                    key: ValueKey('chain-pick-${r.chain}-${r.country}'),
                    current: widget.current?.key == r.key,
                    onTap: () {
                      if (revision == _revision) {
                        popIfCurrent(context, r);
                      }
                    },
                  ),
            ],
          );
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (pin) search,
              Expanded(child: rows),
            ],
          );
        },
      ),
    );
  }
}
