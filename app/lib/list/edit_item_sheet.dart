import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/design/market_form.dart';
import 'package:family_groceries/design/market_selection.dart';
import 'package:family_groceries/design/motion.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/add_sheet/compact_details.dart'
    show QuantityGroup;
import 'package:family_groceries/list/chain_suggestions.dart';
import 'package:family_groceries/list/foldout_chips.dart';
import 'package:family_groceries/list/model.dart';
import 'package:family_groceries/list/place_options.dart';
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

/// What the user changed in the edit sheet, never nothing: the item's
/// columns and their "Ich bringe das" (job 169b L).
@immutable
class const ItemEdit({
  final ItemChanges changes = const ItemChanges(),

  /// Null when the user's claim stays as it was.
  final ClaimChange? claim,

  /// Its new place in its store's learned order (job 352); null when it
  /// stays.
  final Placement? place,
}) {
  bool get isEmpty => changes.isEmpty && claim == null && place == null;
}

/// The fields [editSaid] names.
enum _Said() {
  name,
  brand,
  quantity,
  details,
  store,
  category,
}

/// What a screen reader hears once the sheet saved [edit] (job 474): what
/// was set, „Name auf Kosmetiktücher, Menge auf 2 und Laden auf Edeka
/// geändert“, then what was emptied, „Marke entfernt“, in the sheet's order;
/// then a new place, „Neben Milch gesetzt“, and a new list, „Auf die Liste
/// Party verschoben“.
/// Nothing when only the claim changed, whose checkbox said it already.
/// [catalog] is the one after the save, with a store made in the sheet.
List<String> editSaid(
  AppLocalizations l10n,
  ItemEdit edit, {
  required Catalog catalog,
  List<Item>? placeRun,
}) {
  final ItemEdit(:changes, :place) = edit;
  final set = <String>[];
  final removed = <String>[];
  void said(_Said field, SetTo<String?>? change) {
    switch (change) {
      case SetTo(value: final value?):
        set.add(l10n.editSaidSet(field.name, value));
      case SetTo(value: null):
        removed.add(l10n.editSaidField(field.name));
      case null:
    }
  }

  said(_Said.name, switch (changes.name) {
    final name? => SetTo(name),
    null => null,
  });
  said(_Said.brand, changes.brand);
  said(_Said.quantity, changes.quantity);
  said(_Said.details, changes.properties);
  said(_Said.store, switch (changes.storeId) {
    SetTo(value: final id?) => switch (catalog.store(id)) {
      final store? => SetTo(store.name),
      null => null,
    },
    final cleared => cleared,
  });
  said(_Said.category, switch (catalog.categories
      .where((c) => c.id == changes.categoryId)
      .firstOrNull) {
    final category? => SetTo(category.name),
    null => null,
  });
  // Where it went has its own words: „Neben Milch gesetzt“, not „Platz
  // auf neben Milch“ (review 1).
  final placed = switch (place) {
    PlaceFirst() => l10n.editSaidPlaceFirst,
    PlaceAfter(:final anchorId) => switch (placeRun
        ?.where((i) => i.id == anchorId)
        .firstOrNull) {
      final anchor? => l10n.editSaidPlaceNextTo(anchor.name),
      null => null,
    },
    null => null,
  };
  String and(List<String> parts) => parts.length == 1
      ? parts.single
      : l10n.editSaidAnd(
          parts.sublist(0, parts.length - 1).join(', '),
          parts.last,
        );
  return [
    if (set.isNotEmpty) l10n.editSaidChanged(and(set)),
    if (removed.isNotEmpty) l10n.editSaidRemoved(and(removed)),
    ?placed,
  ];
}

/// The user's claim, said or taken back in the edit sheet.
sealed class const ClaimChange();

/// "Ich bringe das", with the amount or none.
final class const Claimed([final String? quantity]) extends ClaimChange;

final class const Unclaimed() extends ClaimChange;

/// What the user changed; null when they cancel, dismiss, or save without
/// a change. [myClaim] is the user's own claim on the item, if any;
/// [othersBring] says who else brings it.
Future<ItemEdit?> showEditItemSheet(
  BuildContext context, {
  required Item item,
  required Catalog catalog,
  required Future<Store?> Function(String name) onCreateStore,
  Claim? myClaim,
  String? othersBring,

  /// A new store's chain, offered and asked as in the add sheet (job 313,
  /// flag open-store-app); null without the flag.
  StoreChains? chains,

  /// The category chip; off with flag `hide-categories`.
  bool categories = true,

  /// The learned order (job 352): the item's section, its open items in walk
  /// order, the item among them. The place chip („Neben …“) then stands
  /// where the category chip would; null without it.
  List<Item>? placeRun,
}) {
  // The root navigator is outside the list. Carry its current preview
  // palette across once, so a flag refresh cannot reset an open draft.
  final palette = marketPalette(context);
  final sheet = EditItemSheet(
    onClose: Navigator.of(context, rootNavigator: true).pop,
    item: item,
    catalog: catalog,
    onCreateStore: onCreateStore,
    myClaim: myClaim,
    othersBring: othersBring,
    chains: chains,
    categories: categories,
    placeRun: placeRun,
  );
  return showModalBottomSheet<ItemEdit>(
    context: context,
    // Over the whole app, tabs included: the sheet stands on the bottom edge.
    useRootNavigator: true,
    isScrollControlled: true,
    useSafeArea: true,
    sheetAnimationStyle: hlReduceMotion(context)
        ? AnimationStyle.noAnimation
        : const AnimationStyle(
            curve: HlEasing.standard,
            reverseCurve: HlEasing.exit,
            duration: HlDuration.medium,
            reverseDuration: HlDuration.short,
          ),
    backgroundColor: marketColors(context).paper,
    // Clip the coloured sign to the same corners as the add sheet.
    clipBehavior: Clip.antiAlias,
    builder: (_) => MarketSurface(palette: palette, child: sheet),
  );
}

/// The draft shared by the modal route and the interactive catalogue.
/// A null result means cancellation or a save with no changes.
class const EditItemSheet({
  required final ValueChanged<ItemEdit?> onClose,
  required final Item item,
  required final Catalog catalog,
  required final Future<Store?> Function(String name) onCreateStore,
  required final Claim? myClaim,
  required final String? othersBring,
  required final StoreChains? chains,
  required final bool categories,
  required final List<Item>? placeRun,
  super.key,
}) extends StatefulWidget {
  @override
  State<EditItemSheet> createState() => _EditItemSheetState();
}

class _EditItemSheetState() extends State<EditItemSheet> {
  final _claimRow = GlobalKey();
  late final _name = TextEditingController(text: widget.item.name);
  late final _brand = TextEditingController(text: widget.item.brand);
  late final _quantity = TextEditingController(text: widget.item.quantity);
  late final _properties = TextEditingController(text: widget.item.properties);
  late final _claimAmount = TextEditingController(
    text: widget.myClaim?.quantity,
  );
  late var _claiming = widget.myClaim != null;

  /// A store that is gone from the catalog shows, and compares, as none.
  late final String? _originalStore = widget.catalog
      .store(widget.item.storeId ?? '')
      ?.id;
  late String? _storeId = _originalStore;
  late String? _categoryId = widget.item.categoryId;

  late final Placement? _placedAt = switch (widget.placeRun) {
    final run? => placementIn(run, widget.item.id),
    null => null,
  };

  /// The place picked in the sheet; null while it stays.
  Placement? _place;

  /// The catalog as opened, plus the stores made in the sheet.
  late Catalog _catalog = widget.catalog;

  Future<Store?> _createStore(String name) async {
    final store = await widget.onCreateStore(name);
    if (store != null && mounted && _catalog.store(store.id) == null) {
      setState(() => _catalog = _catalog.withStore(store));
    }
    return store;
  }

  /// The chains passed in, with a linked store made here added to the sheet's
  /// catalog like [_createStore]'s.
  late final StoreChains? _chains = switch (widget.chains) {
    final chains? => StoreChains(
      match: chains.match,
      addLinked: (name, retailer) async {
        final store = await chains.addLinked(name, retailer);
        if (store != null && mounted && _catalog.store(store.id) == null) {
          setState(() => _catalog = _catalog.withStore(store));
        }
        return store;
      },
      link: chains.link,
      decline: chains.decline,
    ),
    null => null,
  };

  @override
  void dispose() {
    _name.dispose();
    _brand.dispose();
    _quantity.dispose();
    _properties.dispose();
    _claimAmount.dispose();
    super.dispose();
  }

  /// What differs from the item, trimmed; an empty field is null.
  ItemChanges _changes() {
    final item = widget.item;
    SetTo<String?>? changed(String? now, String? before) =>
        now == before ? null : SetTo(now);
    final name = _name.text.trim();
    return ItemChanges(
      name: name == item.name ? null : name,
      quantity: changed(fieldValue(_quantity.text), item.quantity),
      brand: changed(fieldValue(_brand.text), item.brand),
      properties: changed(fieldValue(_properties.text), item.properties),
      categoryId: _categoryId == item.categoryId ? null : _categoryId,
      storeId: changed(_storeId, _originalStore),
    );
  }

  /// The claim as the user left it, if it differs from [EditItemSheet.myClaim].
  ClaimChange? _claim() {
    final amount = _claimAmount.text.trim();
    final quantity = amount.isEmpty ? null : amount;
    return switch ((widget.myClaim, _claiming)) {
      (null, false) => null,
      (_?, false) => const Unclaimed(),
      (final mine?, true) when mine.quantity == quantity => null,
      (_, true) => Claimed(quantity),
    };
  }

  void _save() {
    if (_name.text.trim().isEmpty) {
      return;
    }
    final edit = ItemEdit(
      changes: _changes(),
      claim: _claim(),
      // Placed in its old store's order: a new store gives it its place
      // there.
      place: _storeId == _originalStore && _place != _placedAt ? _place : null,
    );
    widget.onClose(edit.isEmpty ? null : edit);
  }

  /// The place chip and its options, in the item's section as opened; none
  /// once another store is picked.
  ChipFold? _placeFold(AppLocalizations l10n) {
    final run = widget.placeRun;
    final at = _place ?? _placedAt;
    if (run == null || at == null || _storeId != _originalStore) {
      return null;
    }
    final label = placementLabel(l10n, at, run);
    return ChipFold(
      chipKey: const ValueKey('chip-place'),
      icon: Icons.swap_vert,
      label: label,
      semanticsLabel: l10n.chipPlace(label),
      panel: (foldBack) => PlaceOptions(
        others: [
          for (final i in run)
            if (i.id != widget.item.id) i,
        ],
        selected: at,
        onPick: (place) {
          setState(() => _place = place);
          foldBack();
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);

    final media = MediaQuery.of(context);
    final keyboard = media.viewInsets.bottom;
    final market = marketColors(context);
    final gap = keyboard > 0 ? HlSpace.s2 : HlSpace.s3;
    final name = _Field(
      fieldKey: 'edit-name',
      label: l10n.fieldName,
      controller: _name,
      maxLength: 120,
      bold: true,
      onSubmitted: _save,
    );
    final details = _ItemDetailFields(
      brand: _brand,
      quantity: _quantity,
      properties: _properties,
      onSubmitted: _save,
      spacing: gap,
    );
    final pickers = FoldoutChips(
      catalog: _catalog,
      storeId: _storeId,
      categoryId: _categoryId,
      storeLabel: l10n.noStore,
      categoryLabel: l10n.categoryAuto,
      storeChanged: _storeId != _originalStore,
      categoryChanged: _categoryId != widget.item.categoryId,
      onCreateStore: _createStore,
      chains: _chains,
      onStore: (id) => setState(() => _storeId = id),
      onCategory: widget.categories && widget.placeRun == null
          ? (id) => setState(() => _categoryId = id)
          : null,
      fold: _placeFold(l10n),
    );
    final claim = widget.item.status == ItemStatus.active
        ? _ClaimArea(
            key: _claimRow,
            claiming: _claiming,
            amount: _claimAmount,
            othersBring: widget.othersBring,
            onClaiming: (on) {
              setState(() => _claiming = on);
              if (on) {
                WidgetsBinding.instance.addPostFrameCallback((_) {
                  if (_claimRow.currentContext case final row?) {
                    revealMarketChoice(row);
                  }
                });
              }
            },
            onSubmitted: _save,
          )
        : null;
    final Widget body;

    body = ValueListenableBuilder(
      valueListenable: _name,
      builder: (context, value, form) => MarketFormSheet(
        key: const ValueKey('edit-sheet'),
        header: name,
        form: form!,
        cancel: MarketButton(
          key: const ValueKey('edit-cancel'),
          label: l10n.cancel,
          colors: market,
          role: MarketRole.secondary,
          onPressed: () => widget.onClose(null),
        ),
        done: MarketButton(
          key: const ValueKey('edit-done'),
          label: l10n.done,
          colors: market,
          onPressed: value.text.trim().isEmpty ? null : _save,
        ),
      ),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(
          HlSpace.s1,
          HlSpace.s2,
          HlSpace.s1,
          HlSpace.s3,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: gap,
          children: [
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: HlSpace.s3),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                spacing: gap,
                children: [
                  details,
                  pickers,
                  if (claim != null) Divider(height: 1, color: market.divider),
                ],
              ),
            ),
            ?claim,
          ],
        ),
      ),
    );

    return Padding(
      padding: EdgeInsets.only(bottom: keyboard),
      child: Semantics(
        container: true,
        explicitChildNodes: true,
        label: l10n.editSheet,
        child: body,
      ),
    );
  }
}

/// The value an item's text field stands for: trimmed, an empty field is
/// none. The edit sheet and the add sheet's details read their fields so.
String? fieldValue(String text) => text.trim().isEmpty ? null : text.trim();

class const _ItemDetailFields({
  required final TextEditingController brand,
  required final TextEditingController quantity,
  required final TextEditingController properties,
  required final VoidCallback onSubmitted,
  final double spacing = 10,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    const keyPrefix = 'edit';
    final market = marketColors(context);

    final brandInput = _Field(
      fieldKey: '$keyPrefix-brand',
      label: l10n.fieldBrand,
      hint: l10n.brandNone,
      controller: brand,
      maxLength: 60,
      onSubmitted: onSubmitted,
    );
    final group = QuantityGroup(
      keyPrefix: keyPrefix,
      controller: quantity,
      onStep: () {},
      onSubmitted: onSubmitted,
    );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: spacing,
      children: [
        Wrap(
          alignment: WrapAlignment.spaceBetween,
          crossAxisAlignment: WrapCrossAlignment.center,
          spacing: HlSpace.s2,
          runSpacing: HlSpace.s1,
          children: [
            ExcludeSemantics(
              child: Text(
                l10n.itemQuantity,
                style: MarketType.row.copyWith(color: market.text),
              ),
            ),
            group,
          ],
        ),
        _Field(
          fieldKey: '$keyPrefix-properties',
          label: l10n.fieldProperties,
          hint: l10n.propertiesExample,
          controller: properties,
          maxLength: 120,
          onSubmitted: onSubmitted,
        ),
        brandInput,
      ],
    );
  }
}

/// "Ich bringe das" with who else brings it under it, and once ticked, how
/// much the user brings (optional).
class const _ClaimArea({
  super.key,
  required final bool claiming,
  required final TextEditingController amount,
  required final String? othersBring,
  required final ValueChanged<bool> onClaiming,
  required final VoidCallback onSubmitted,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final market = marketColors(context);
    final others = switch (othersBring) {
      final text? => Text(text, key: const ValueKey('edit-claim-others')),
      null => null,
    };
    final field = _Field(
      fieldKey: 'edit-claim-amount',
      label: l10n.claimAmount,
      hint: l10n.claimAmountHint,
      controller: amount,
      maxLength: 40,
      onSubmitted: onSubmitted,
    );

    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: HlSpace.s2,
      children: [
        MarketToggleRow(
          key: const ValueKey('edit-claim'),
          colors: market,
          value: claiming,
          label: l10n.claimMine,
          subtitle: others,
          onChanged: onClaiming,
        ),
        if (claiming)
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: HlSpace.s3),
            child: field,
          ),
      ],
    );
  }
}

/// A 48 px field with its label above it.
class const _Field({
  required final String fieldKey,
  required final String label,
  required final TextEditingController controller,
  required final int maxLength,
  required final VoidCallback onSubmitted,
  final String? hint,
  final bool bold = false,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final market = marketColors(context);
    final field = TextField(
      autofillHints: null,
      key: ValueKey(fieldKey),
      controller: controller,
      textInputAction: TextInputAction.done,
      textCapitalization: TextCapitalization.sentences,
      inputFormatters: [LengthLimitingTextInputFormatter(maxLength)],
      style: (bold ? MarketType.section : MarketType.row).copyWith(
        color: market.text,
      ),
      decoration: InputDecoration(
        hintText: hint,
        prefixIcon:
            bold &&
                MediaQuery.textScalerOf(context).scale(MarketTokens.body) <= 24
            ? ValueListenableBuilder(
                valueListenable: controller,
                builder: (_, value, _) => Padding(
                  padding: const EdgeInsets.all(HlSpace.s2),
                  child: MarketProduct(
                    value.text,
                    draft: value.text.trim().isEmpty,
                  ),
                ),
              )
            : null,
      ),
      onSubmitted: (_) => onSubmitted(),
    );

    if (!bold) {
      return MarketLabel(label: label, child: field);
    }
    return ValueListenableBuilder(
      valueListenable: controller,
      builder: (context, value, child) => MarketLabel(
        label: label,
        onCover: true,
        message: value.text.trim().isEmpty
            ? AppLocalizations.of(context).editNameRequired
            : null,
        child: child!,
      ),
      child: field,
    );
  }
}
