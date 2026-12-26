import 'dart:async';

import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_setup.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/market_stores.dart';
import 'package:family_groceries/list/model.dart';
import 'package:family_groceries/list/name_dialog.dart';
import 'package:family_groceries/list/store_app_step.dart';
import 'package:material_ui/material_ui.dart';

/// Exercise the numbered buttons, drag, add and rename against an in-memory
/// catalogue. The full account and destructive path stay in the app tour.
class const MarketStoresStudy({required final MarketPalette palette, super.key})
    extends StatefulWidget {
  @override
  State<MarketStoresStudy> createState() => _MarketStoresStudyState();
}

class _MarketStoresStudyState() extends State<MarketStoresStudy> {
  late List<Store> _stops;
  String? _language;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final language = Localizations.localeOf(context).languageCode;
    if (_language != language) {
      _language = language;
      _reset();
    }
  }

  void _reset() {
    final de = _language == 'de';
    _stops = [
      Store(
        id: 'corner',
        name: de ? 'Supermarkt' : 'Corner shop',
        sortOrder: 10,
      ),
      Store(id: 'bakery', name: de ? 'Bäckerei' : 'Bakery', sortOrder: 20),
      Store(id: 'chemist', name: de ? 'Drogerie' : 'Chemist', sortOrder: 30),
    ];
  }

  Future<void> _name([Store? store]) {
    final t = AppLocalizations.of(context);
    return showNameDialog(
      context,
      palette: widget.palette,
      title: store == null ? t.storeAdd : t.marketStoreRename,
      label: t.storeNameHint,
      initial: store?.name ?? '',
      maxLength: maxStoreNameLength,
      confirm: store == null ? t.marketAppNext : t.save,
      validate: (name) => switch (Catalog(stores: _stops).storeNamed(name)) {
        final match? when match.id != store?.id => t.storeNameTaken(match.name),
        _ => null,
      },
      save: (name) async {
        final apps = store == null
            ? await chooseStoreApps(context, [
                (name: name, suggestion: null),
              ], palette: widget.palette)
            : null;
        if (!mounted || store == null && apps == null) {
          return false;
        }
        setState(() {
          if (store == null) {
            _stops.add(
              Store(
                id: 'local-${_stops.length}',
                name: name,
                retailer: apps?[name],
                sortOrder: _stops.last.sortOrder + 10,
              ),
            );
          } else {
            final index = _stops.indexWhere((s) => s.id == store.id);
            _stops[index] = store.copyWith(name: name);
          }
        });
        return true;
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    return MarketSetupPage(
      title: t.storesTitle,
      palette: widget.palette,
      leading: IconButton(
        key: const ValueKey('stores-study-reset'),
        tooltip: _language == 'de' ? 'Beispiel zurücksetzen' : 'Reset example',
        onPressed: () => setState(_reset),
        icon: const Icon(Icons.restart_alt),
      ),
      body: MarketStoreList(
        stores: _stops,
        counts: const {'corner': 2, 'bakery': 1, 'chemist': 1},
        shared: true,
        save: (ids) async => setState(() {
          _stops = Catalog(stores: _stops).withStoreOrder(ids).stores.toList();
        }),
        open: (store) => unawaited(_name(store)),
        add: () => unawaited(_name()),
      ),
    );
  }
}
