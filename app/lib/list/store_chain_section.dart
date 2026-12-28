import 'dart:async';

import 'package:family_groceries/analytics/analytics.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_menu.dart';
import 'package:family_groceries/design/market_selection.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/chain_picker.dart';
import 'package:family_groceries/list/list_cubit.dart';
import 'package:family_groceries/list/model.dart';
import 'package:family_groceries/list/store_app.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

/// The store screen's chain and app (job 313, flag `open-store-app`): the
/// app card (OS3) when the store's chain has an app, with the choice of
/// app when it has several (SS-Q8, kept per store), and the chain line
/// (SS1): the chain with Ändern and Lösen, or a button to link one.
class const StoreChainSection(final Store store, {super.key})
    extends StatelessWidget {
  Future<void> _pick(BuildContext context) async {
    final cubit = context.read<ListCubit>();
    final picked = await showChainPicker(
      context,
      list: cubit.listRetailers,
      match: cubit.matchRetailers,
      current: store.retailer,
    );
    if (picked != null && picked.key != store.retailer?.key) {
      await cubit.linkStore(store.id, picked);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);

    final cubit = context.read<ListCubit>();
    final retailer = store.retailer;
    final app = store.app;
    final c = marketColors(context);

    if (retailer == null) {
      return MarketMenuRow(
        key: const ValueKey('store-chain-connect'),
        label: l10n.storeChainConnect,
        icon: Icons.link_rounded,
        chevron: true,
        onTap: () => unawaited(_pick(context)),
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        MarketMenuRow(
          key: const ValueKey('store-chain-change'),
          label: l10n.storeChainChangeLabel,
          icon: Icons.storefront_outlined,
          chevron: true,
          extra: Text(
            l10n.storeChainLinked(
              retailer.name,
              l10n.countryName(retailer.country),
            ),
            key: const ValueKey('store-chain'),
            style: MarketType.detail.copyWith(color: c.detail),
          ),
          onTap: () => unawaited(_pick(context)),
        ),
        MarketMenuRow(
          key: const ValueKey('store-chain-unlink'),
          label: l10n.storeChainUnlink,
          semanticsLabel: l10n.storeChainUnlinkLabel,
          icon: Icons.link_off_rounded,
          onTap: () => unawaited(cubit.declineStore(store.id)),
        ),
        if (app != null)
          Column(
            key: const ValueKey('store-app-card'),
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Divider(indent: HlSpace.s5, endIndent: HlSpace.s5),
              MarketMenuRow(
                key: const ValueKey('store-app-open'),
                icon: Icons.open_in_new,
                label: l10n.storeAppOpen(app.name),
                onTap: () => unawaited(_open(context)),
              ),
              if (retailer.apps.length > 1) ...[
                MarketSectionTitle(l10n.storeAppCardChoose),
                RadioGroup<String>(
                  groupValue: app.android,
                  onChanged: (android) {
                    if (android != null && android != app.android) {
                      unawaited(cubit.setStoreApp(store.id, android));
                    }
                  },
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: HlSpace.s3),
                    child: Column(
                      children: [
                        for (final choice in retailer.apps)
                          MarketRadioRow<String>(
                            key: ValueKey('store-app-choice-${choice.android}'),
                            value: choice.android,
                            colors: c,
                            label: choice.name,
                          ),
                      ],
                    ),
                  ),
                ),
              ],
            ],
          ),
      ],
    );
  }

  Future<void> _open(BuildContext context) => openStoreApp(
    store,
    opener: context.read<StoreAppOpener>(),
    analytics: context.read<Analytics?>(),
    source: StoreAppSource.store,
  );
}
