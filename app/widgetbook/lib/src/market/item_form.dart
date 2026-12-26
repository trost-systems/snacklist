import 'package:family_groceries/design/look.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/claims.dart';
import 'package:family_groceries/list/edit_item_sheet.dart';
import 'package:family_groceries/list/list_view/item_row.dart';
import 'package:family_groceries/list/list_view/leaving_rows.dart';
import 'package:family_groceries/list/list_view/price_views.dart';
import 'package:family_groceries/list/model.dart';
import 'package:family_groceries/list/pricing.dart';
import 'package:family_groceries/list/subtotals.dart';
import 'package:material_ui/material_ui.dart';
import 'package:snacklist_widgetbook/src/fixtures.dart' as fixtures;

/// Use the app's sheet and row. Keep the results in memory for the next edit.
class const MarketItemForm({
  required final MarketPalette palette,
  final bool photo = false,
  final bool shared = false,
  super.key,
}) extends StatefulWidget {
  @override
  State<MarketItemForm> createState() => _MarketItemFormState();
}

class _MarketItemFormState() extends State<MarketItemForm> {
  final _leaving = LeavingRows();
  late var _catalog = widget.shared
      ? Catalog(
          categories: fixtures.catalog.categories,
          stores: fixtures.catalog.stores,
          members: const [Member(id: 'lea', displayName: 'Lea')],
        )
      : fixtures.catalog;
  Item? _saved;
  Claim? _claim;
  late var _editing = !widget.photo && !widget.shared;
  var _pricing = false;
  var _ticked = false;

  @override
  void dispose() {
    _leaving.dispose();
    super.dispose();
  }

  Future<Store> _addStore(String name) async {
    final existing = _catalog.storeNamed(name);
    if (existing != null) {
      return existing;
    }
    final index = _catalog.stores.length;
    final store = Store(id: 'demo-$index', name: name, sortOrder: 10 * index);
    _catalog = _catalog.withStore(store);
    return store;
  }

  void _finish(Item item, ItemEdit? result) => setState(() {
    _editing = false;
    _saved = result?.changes.apply(item) ?? item;
    _claim = switch (result?.claim) {
      Claimed(:final quantity) => Claim(
        itemId: item.id,
        userId: 'me',
        quantity: quantity,
        createdAt: item.createdAt,
      ),
      Unclaimed() => null,
      null => _claim,
    };
  });

  // A reset can remove the story while the tick is still animating.
  void _hide(Item _) {
    if (mounted) {
      setState(() {
        _pricing = false;
        _ticked = true;
      });
    }
  }

  Item _initial(AppLocalizations t) {
    final item = widget.photo
        ? fixtures
              .item('shampoo', 'Shampoo', category: 'drugstore', store: 'dm')
              .copyWith(properties: () => '300 ml')
        : fixtures.item(
            'bananas',
            t.localeName.startsWith('de') ? 'Bananen' : 'Bananas',
            category: 'produce',
            store: 'lidl',
            quantity: '4',
          );
    if (!widget.shared) {
      return item;
    }
    return item.copyWith(
      price: () => Price(
        unitMicros: 35 * microsPerCent,
        basis: PriceBasis.unit,
        per: PricePer.piece,
        currency: _catalog.currency,
        pricedAt: item.createdAt,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final item = _saved ?? _initial(t);
    final others = [
      if (widget.shared)
        Claim(
          itemId: item.id,
          userId: 'lea',
          quantity: '2',
          createdAt: item.createdAt,
        ),
    ];
    final colors = widget.palette.of(Theme.of(context).brightness);
    return MarketSurface(
      palette: widget.palette,
      child: Material(
        color: colors.paper,
        clipBehavior: Clip.antiAlias,
        borderRadius: BorderRadius.vertical(top: Radius.circular(sheetRadius)),
        // Only the open editor needs a height limit. Give the saved row
        // the same natural height it has in the scrolling shopping list.
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (_editing)
              ConstrainedBox(
                constraints: const BoxConstraints(maxHeight: 720),
                child: EditItemSheet(
                  item: item,
                  catalog: _catalog,
                  onCreateStore: _addStore,
                  onClose: (edit) => _finish(item, edit),
                  listId: null,
                  myClaim: _claim,
                  othersBring: claimLine(t, others, _catalog, 'me'),
                  chains: null,
                  hexQuantity: true,
                  categories: false,
                  placeRun: null,
                ),
              )
            else if (_ticked)
              MarketButton(
                colors: colors,
                label: t.undo,
                onPressed: () => setState(() => _ticked = false),
              )
            else
              ItemPhotos(
                images: widget.photo
                    ? const {
                        'shampoo': AssetImage('assets/market/moru-sample.webp'),
                      }
                    : const {},
                child: ItemRow(
                  item: item,
                  category: fixtures.categories
                      .where((c) => c.id == item.categoryId)
                      .firstOrNull,
                  leaving: _leaving,
                  fresh: false,
                  last: true,
                  claims: claimLine(t, [...others, ?_claim], _catalog, 'me'),
                  priceChip: widget.shared
                      ? PriceChip(
                          item: item,
                          now: item.createdAt,
                          onTap: () => setState(() => _pricing = !_pricing),
                        )
                      : null,
                  pricePanel: _pricing
                      ? PricePanel(
                          item: item,
                          currency: _catalog.currency,
                          now: item.createdAt,
                          total: Sum.of(
                            item,
                            currency: _catalog.currency,
                            now: item.createdAt,
                          ).cents,
                          household: [item],
                          onClose: () => setState(() => _pricing = false),
                          onSave: (price, quantity) => setState(() {
                            _saved = SetPrice(
                              item.id,
                              price: price,
                              quantity: quantity,
                            ).apply(item);
                            _pricing = false;
                          }),
                        )
                      : null,
                  onVisible: (_) {},
                  onTickStart: (_) {},
                  onTick: _hide,
                  onDelete: _hide,
                  onEdit: (_) => setState(() {
                    _pricing = false;
                    _editing = true;
                  }),
                ),
              ),
          ],
        ),
      ),
    );
  }
}
