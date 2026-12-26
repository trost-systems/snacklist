import 'dart:async';

import 'package:family_groceries/core/pop_if_current.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/design/market_form.dart';
import 'package:family_groceries/design/market_menu.dart';
import 'package:family_groceries/design/market_selection.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/design/word_wrap.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/chain_picker.dart';
import 'package:family_groceries/list/retailer.dart';
import 'package:family_groceries/list/retailer_registry.g.dart';
import 'package:material_ui/material_ui.dart';

/// The name and the chain (if one was explicitly picked) are still a draft.
/// Use the bundled registry even before sign-in. Never infer consent from a
/// suggestion, a prefix or the phone's country.
typedef StoreAppOffer = ({String name, Retailer? suggestion});

List<Retailer> _appsFor(StoreAppOffer offer) => switch (offer.suggestion) {
  final chain? when chain.apps.isNotEmpty => [chain],
  _ => [
    for (final m in matchRegistry(offer.name, phoneRegion()))
      if (m.exact && m.retailer.apps.isNotEmpty) m.retailer,
  ],
};

/// Null means return to naming. An empty map means create *all* the stores
/// without shortcuts. No account, list or retailer is touched in this step.
Future<Map<String, Retailer>?> chooseStoreApps(
  BuildContext context,
  List<StoreAppOffer> offers, {
  required MarketPalette palette,
}) {
  final t = AppLocalizations.of(context);
  FocusManager.instance.primaryFocus?.unfocus();
  return showMarketForm<Map<String, Retailer>>(
    context,
    MarketMenuSheet(
      title: offers.length == 1 ? t.marketAppTitle : t.marketAppsTitle,
      palette: palette,
      closeKey: const ValueKey('store-app-back'),
      child: _Choices(offers),
    ),
    palette: palette,
  );
}

class const _Choices(final List<StoreAppOffer> offers) extends StatefulWidget {
  @override
  State<_Choices> createState() => _ChoicesState();
}

class _ChoicesState() extends State<_Choices> {
  late final _matches = {
    for (final offer in widget.offers) offer.name: _appsFor(offer),
  };
  final _chosen = <String, Retailer>{};

  Future<void> _find(String name) async {
    final available = [
      for (final r in retailerRegistry)
        if (r.apps.isNotEmpty) r,
    ];
    final region = phoneRegion();
    final picked = await showChainPicker(
      context,
      list: () async => [
        ...available.where((r) => r.country == region),
        ...available.where((r) => r.country != region),
      ],
      match: (typed) async => matchRegistry(typed, region, registry: available),
    );
    if (mounted && picked != null) {
      setState(() {
        _matches[name] = [picked];
        _chosen[name] = picked;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final c = marketColors(context);
    final single = widget.offers.length == 1;
    final first = widget.offers.first.name;
    final one = single ? _matches[first]?.singleOrNull : null;
    final hint = switch (one) {
      _? => t.marketAppBenefit,
      null when single => t.marketAppChoose(first),
      _ => t.marketAppSelect,
    };
    const inset = EdgeInsets.symmetric(horizontal: HlSpace.s5);
    return SafeArea(
      top: false,
      child: SingleChildScrollView(
        padding: const EdgeInsets.symmetric(vertical: HlSpace.s4),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: HlSpace.s2,
          children: [
            if (one != null)
              MarketMenuRow(
                icon: Icons.storefront_outlined,
                label: first,
                detail: first == one.name
                    ? t.countryName(one.country)
                    : t.chainWithCountry(one.name, t.countryName(one.country)),
              ),
            Padding(
              padding: inset,
              child: HlWordWrapText(
                hint,
                style: MarketType.body.copyWith(color: c.text),
              ),
            ),
            if (one == null)
              for (final entry in _matches.entries)
                if (entry.value.isEmpty)
                  MarketMenuRow(
                    key: ValueKey('store-app-find-${entry.key}'),
                    icon: Icons.search_rounded,
                    label: single ? t.marketAppFind : entry.key,
                    detail: single ? null : t.marketAppFind,
                    chevron: true,
                    onTap: () => unawaited(_find(entry.key)),
                  )
                else
                  for (final r in entry.value) _option(entry.key, r, single),
            if (single)
              Padding(
                padding: inset,
                child: Text(
                  t.marketAppLater,
                  style: MarketType.detail.copyWith(color: c.detail),
                ),
              ),
            Padding(
              padding: const EdgeInsets.fromLTRB(
                HlSpace.s4,
                HlSpace.s2,
                HlSpace.s4,
                0,
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                spacing: HlSpace.s2,
                children: [
                  if (one != null)
                    MarketButton(
                      key: const ValueKey('store-app-connect'),
                      colors: c,
                      label: t.marketAppConnect(one.apps.first.name),
                      onPressed: () => popIfCurrent(context, {first: one}),
                    )
                  else if (!single)
                    MarketButton(
                      key: const ValueKey('store-app-connect'),
                      colors: c,
                      label: t.marketAppsConnect,
                      onPressed: _chosen.isEmpty
                          ? null
                          : () => popIfCurrent(context, _chosen),
                    ),
                  MarketButton(
                    key: const ValueKey('store-app-skip'),
                    colors: c,
                    label: t.marketAppSkip,
                    role: MarketRole.secondary,
                    onPressed: () =>
                        popIfCurrent(context, const <String, Retailer>{}),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _option(String name, Retailer r, bool single) {
    final t = AppLocalizations.of(context);
    final checked = _chosen[name]?.key == r.key;
    final app = r.apps.first.name;
    final country = t.countryName(r.country);
    final key = ValueKey('store-app-$name-${r.chain}-${r.country}');
    if (single) {
      return MarketMenuRow(
        key: key,
        icon: Icons.link_rounded,
        label: t.marketAppConnect(app),
        detail: r.name == app ? country : t.chainWithCountry(r.name, country),
        onTap: () => popIfCurrent(context, {name: r}),
      );
    }
    final c = marketColors(context);
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: HlSpace.s4),
      child: MarketToggleRow(
        key: key,
        colors: c,
        label: name,
        value: checked,
        subtitle: HlWordWrapText(
          name == app ? country : t.chainWithCountry(app, country),
          style: MarketType.detail.copyWith(color: c.detail),
        ),
        onChanged: (value) => setState(() {
          if (value) {
            _chosen[name] = r;
          } else {
            _chosen.remove(name);
          }
        }),
      ),
    );
  }
}
