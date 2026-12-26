import 'dart:math' as math;

import 'package:family_groceries/analytics/analytics.dart';
import 'package:family_groceries/core/pop_if_current.dart';
import 'package:family_groceries/design/field_border.dart';
import 'package:family_groceries/design/focus_ring.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/design/market_confirm.dart';
import 'package:family_groceries/design/market_form.dart';
import 'package:family_groceries/design/market_menu.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/design/word_wrap.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/foldout_chips.dart' show OptionChip;
import 'package:family_groceries/list/list_cubit.dart';
import 'package:family_groceries/list/model.dart' show Store;
import 'package:family_groceries/log/model.dart';
import 'package:family_groceries/log/store_dot.dart';
import 'package:family_groceries/log/trip_repository.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:intl/intl.dart';
import 'package:material_ui/material_ui.dart';
import 'package:uuid/uuid.dart';

/// What the trip sheet did.
sealed class const TripChange();

/// [trip] was saved; [created] when it is new.
final class const TripSaved(final Trip trip, {required final bool created})
    extends TripChange;

final class const TripDeleted(final String id) extends TripChange;

/// The store chosen in the trip sheet. A new trip without a preset starts
/// [NotPicked]: „Ohne Laden“ is a choice of its own, not the default.
sealed class const StorePick();

final class const NotPicked() extends StorePick;

/// „Ohne Laden“, or in an edit the trip's own store that is gone from the
/// household.
final class const PickedNone() extends StorePick;

final class const PickedStore(final String id) extends StorePick;

/// [storeId] as a preset: a store, or „Ohne Laden“ for null.
StorePick presetStore(String? storeId) =>
    storeId == null ? const PickedNone() : PickedStore(storeId);

/// The longest item name and amount the sheet takes (`save_trip`: names
/// 1..120 characters).
const _maxName = 120;
const _maxQuantity = 40;

/// The most items one trip holds (`save_trip`).
const _maxItems = 200;

/// Opens "Einkauf eintragen", or "Einkauf bearbeiten" for [trip]: the store
/// (the household's, from the list above [context], or none), the day (not
/// after today) and the bought items with an optional amount. A new trip
/// starts at [store], [day] (today by default) and [items], under [id] when
/// given, so another sheet for the same trip writes the same row. Saves and
/// deletes through the [TripRepository] above [context]; a failure is told
/// and keeps the sheet open. Null when the user closes it.
Future<TripChange?> showTripSheet(
  BuildContext context, {
  required TripSource source,
  Trip? trip,
  StorePick store = const NotPicked(),
  DateTime? day,
  List<TripItem> items = const [],
  String? id,
  DateTime Function() clock = DateTime.now,
}) {
  final today = dateOnly(clock());
  Widget sheet() => _TripSheet(
    repository: context.read<TripRepository>(),
    stores: context.read<ListCubit>().state.catalog.stores,
    analytics: context.read<Analytics?>(),
    source: source,
    trip: trip,
    id: trip?.id ?? id ?? const Uuid().v4(),
    store: trip == null ? store : presetStore(trip.storeId),
    day: trip?.day ?? dateOnly(day ?? today),
    items: trip?.items ?? items,
    today: today,
    clock: clock,
  );
  if (MarketScope.maybeOf(context) case final palette?) {
    return showMarketForm<TripChange>(context, sheet(), palette: palette);
  }
  return showModalBottomSheet<TripChange>(
    context: context,
    // Over the whole app, tabs included: the sheet stands on the bottom edge.
    useRootNavigator: true,
    isScrollControlled: true,
    useSafeArea: true,
    sheetAnimationStyle: MediaQuery.disableAnimationsOf(context)
        ? AnimationStyle.noAnimation
        : const AnimationStyle(
            curve: HlEasing.standard,
            reverseCurve: HlEasing.exit,
            duration: HlDuration.medium,
            reverseDuration: HlDuration.short,
          ),
    builder: (_) => sheet(),
  );
}

/// One item row's fields.
class _Row({final String name = '', final String? quantity}) {
  final nameField = TextEditingController(text: name);
  final quantityField = TextEditingController(text: quantity);
  final key = UniqueKey();
  final nameFocus = FocusNode();

  void dispose() {
    nameFocus.dispose();
    nameField.dispose();
    quantityField.dispose();
  }
}

class const _TripSheet({
  required final TripRepository repository,
  required final List<Store> stores,
  required final Analytics? analytics,
  required final TripSource source,
  required final Trip? trip,
  required final String id,
  required final StorePick store,
  required final DateTime day,
  required final List<TripItem> items,
  required final DateTime today,
  required final DateTime Function() clock,
}) extends StatefulWidget {
  @override
  State<_TripSheet> createState() => _TripSheetState();
}

class _TripSheetState() extends State<_TripSheet> {
  /// A store that is gone from the household is no choice: an edit shows
  /// it as [_goneName], a preset is not picked. A household without stores
  /// has only „Ohne Laden“.
  late StorePick _pick = switch (widget.store) {
    PickedStore(:final id) when !widget.stores.any((s) => s.id == id) =>
      widget.trip != null ? const PickedNone() : const NotPicked(),
    NotPicked() when widget.stores.isEmpty => const PickedNone(),
    final pick => pick,
  };

  /// Save was tapped before a store was picked: said by the chips.
  var _pickMissing = false;

  String? get _storeId => switch (_pick) {
    PickedStore(:final id) => id,
    NotPicked() || PickedNone() => null,
  };

  void _choose(StorePick pick) => setState(() {
    _pick = pick;
    _pickMissing = false;
  });

  /// The name the trip was saved with when its store is gone. It takes the
  /// place of "Ohne Laden": a save without a store keeps it (`save_trip`).
  late final String? _goneName = switch (widget.trip) {
    Trip(:final storeName?, :final storeId)
        when !widget.stores.any((s) => s.id == storeId) =>
      storeName,
    _ => null,
  };

  /// Minted once per sheet, so a retry after a lost answer writes the row the
  /// first try may have committed (`save_trip` upserts by id). A new trip
  /// counts as created on the sheet's first successful save, the one that
  /// closes it, whatever an earlier try left on the server.
  late final String _id = widget.id;
  late DateTime _day = widget.day;
  late final List<_Row> _rows = [
    for (final item in widget.items)
      _Row(name: item.name, quantity: item.quantity),
    if (widget.items.isEmpty) _Row(),
  ];
  var _busy = false;

  /// Why the last save or delete failed, said above the buttons: a snackbar
  /// would sit on Speichern, right where the next try goes.
  String? _failure;

  final _firstStore = FocusNode();
  final _dateChoice = FocusNode();
  final _storeAnchor = GlobalKey();
  final _failureAnchor = GlobalKey();

  // With the actions pinned, a failed save can otherwise leave its
  // explanation off screen. Keep the error adjacent to the retry.
  void _reveal(GlobalKey key) {
    if (activeMarketColors(context) != null) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (key.currentContext case final target?) {
          Scrollable.ensureVisible(target);
        }
      });
    }
  }

  @override
  void dispose() {
    _firstStore.dispose();
    _dateChoice.dispose();
    for (final row in _rows) {
      row.dispose();
    }
    super.dispose();
  }

  List<TripItem> _items() => [
    for (final row in _rows)
      if (row.nameField.text.trim() case final name when name.isNotEmpty)
        TripItem(
          name: name,
          quantity: switch (row.quantityField.text.trim()) {
            '' => null,
            final q => q,
          },
        ),
  ];

  void _addRow() {
    setState(() => _rows.add(_Row()));
    if (activeMarketColors(context) != null) {
      _rows.last.nameFocus.requestFocus();
    }
  }

  void _removeRow(_Row row) {
    setState(() => _rows.remove(row));
    // Its fields leave the tree with this frame.
    WidgetsBinding.instance.addPostFrameCallback((_) => row.dispose());
  }

  Future<void> _pickDay() async {
    final first = DateTime(2020);
    final picked = activeMarketColors(context) == null
        ? await showDatePicker(
            context: context,
            initialDate: _day,
            firstDate: first,
            lastDate: widget.today,
          )
        : await showMarketForm<DateTime>(
            context,
            _TripDate(initial: _day, first: first, last: widget.today),
          );
    if (picked != null && mounted) {
      setState(() => _day = dateOnly(picked));
    }
    if (mounted && activeMarketColors(context) != null) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted && (ModalRoute.isCurrentOf(context) ?? false)) {
          revealFocus(_dateChoice);
        }
      });
    }
  }

  Future<void> _save() async {
    final items = _items();
    if (items.isEmpty || _busy) {
      return;
    }
    if (_pick is NotPicked) {
      setState(() => _pickMissing = true);
      if (activeMarketColors(context) != null) {
        _firstStore.requestFocus();
        _reveal(_storeAnchor);
      }
      return;
    }
    final l10n = AppLocalizations.of(context);
    final before = widget.trip;
    final trip = Trip(
      id: _id,
      storeId: _storeId,
      storeName: switch (_storeId) {
        final id? => widget.stores.where((s) => s.id == id).firstOrNull?.name,
        null => _goneName,
      },
      day: _day,
      items: items,
      loggedBy: before?.loggedBy,
      createdAt: before?.createdAt ?? widget.clock(),
    );
    setState(() {
      _busy = true;
      _failure = null;
    });
    try {
      await widget.repository.save(trip);
    } on Object {
      if (mounted) {
        setState(() {
          _busy = false;
          _failure = l10n.tripSaveFailed;
        });
        _reveal(_failureAnchor);
      }
      return;
    }
    if (before == null) {
      widget.analytics?.track('trip_logged', {'source': widget.source.name});
    }
    if (mounted) {
      popIfCurrent(context, TripSaved(trip, created: before == null));
    }
  }

  Future<void> _delete() async {
    final trip = widget.trip;
    if (trip == null || _busy) {
      return;
    }
    final l10n = AppLocalizations.of(context);
    final c = activeMarketColors(context);
    final sure = await showDialog<bool>(
      context: context,
      builder: (context) => c != null
          ? MarketDecision(
              colors: c,
              question: l10n.tripDeleteTitle,
              confirm: l10n.delete,
              cancel: l10n.cancel,
              destructive: true,
              confirmKey: const ValueKey('trip-delete-confirm'),
              onConfirm: () => Navigator.of(context).pop(true),
              onCancel: () => Navigator.of(context).pop(false),
              child: Text(l10n.tripDeleteBody),
            )
          : AlertDialog(
              title: Text(l10n.tripDeleteTitle),
              content: Text(l10n.tripDeleteBody),
              actions: [
                TextButton(
                  onPressed: () => Navigator.of(context).pop(false),
                  child: Text(l10n.cancel),
                ),
                TextButton(
                  key: const ValueKey('trip-delete-confirm'),
                  onPressed: () => Navigator.of(context).pop(true),
                  child: Text(l10n.delete),
                ),
              ],
            ),
    );
    if (sure != true || !mounted) {
      return;
    }
    setState(() {
      _busy = true;
      _failure = null;
    });
    try {
      await widget.repository.delete(trip.id);
    } on Object {
      if (mounted) {
        setState(() {
          _busy = false;
          _failure = l10n.tripDeleteFailed;
        });
        _reveal(_failureAnchor);
      }
      return;
    }
    if (mounted) {
      popIfCurrent(context, TripDeleted(trip.id));
    }
  }

  /// [chips], and alongside them that no store is picked yet after a save, or
  /// while the gone store is picked, that it was deleted.
  Widget _withNote(Widget chips, AppLocalizations l10n, SnacklistColors t) {
    final c = activeMarketColors(context);
    final note = switch (_pick) {
      NotPicked() when _pickMissing => Semantics(
        liveRegion: true,
        child: Text(
          l10n.tripStoreMissing,
          key: const ValueKey('trip-store-missing'),
          style: (c == null ? HlType.caption : MarketType.detail).copyWith(
            color: c?.error ?? t.error,
          ),
        ),
      ),
      PickedNone() when _goneName != null => Text(
        l10n.tripStoreGone,
        key: const ValueKey('trip-store-gone-note'),
        style: (c == null ? HlType.caption : MarketType.detail).copyWith(
          color: c?.detail ?? t.textMuted,
        ),
      ),
      _ => null,
    };
    return note == null
        ? chips
        : Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            spacing: HlSpace.s1,
            children: c == null ? [chips, note] : [note, chips],
          );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final t = SnacklistColors.of(Theme.of(context).brightness);
    final media = MediaQuery.of(context);
    final keyboard = media.viewInsets.bottom;
    final title = widget.trip == null ? l10n.tripAdd : l10n.tripEdit;
    final yesterday = DateTime(
      widget.today.year,
      widget.today.month,
      widget.today.day - 1,
    );
    final otherDay = _day != widget.today && _day != yesterday;
    final locale = Localizations.localeOf(context).toLanguageTag();

    final c = activeMarketColors(context);
    Widget group({required String label, required Widget field, Key? key}) =>
        c == null
        ? LabeledField(label: label, field: field)
        : MarketLabel(key: key, label: label, child: field);

    // Keep a long store name and the chosen date readable, including at
    // large text. The check is independent of the store colour.
    Widget choice({
      required Key key,
      required String label,
      required bool selected,
      required VoidCallback onTap,
      Widget? leading,
      FocusNode? focusNode,
    }) {
      if (c == null) {
        return OptionChip(
          key: key,
          label: label,
          selected: selected,
          onTap: onTap,
          leading: leading,
        );
      }
      // Share the check's space between the two edges of a plain label.
      const marker = 18.0;
      final inset =
          HlSpace.s2 +
          (leading == null && !selected ? (marker + HlSpace.s1) / 2 : 0);
      return MergeSemantics(
        key: key,
        child: Semantics(
          selected: selected,
          inMutuallyExclusiveGroup: true,
          child: TextButton(
            focusNode: focusNode,
            onPressed: onTap,
            style: marketControl(c, selected: selected).copyWith(
              padding: WidgetStatePropertyAll(
                EdgeInsets.symmetric(horizontal: inset, vertical: HlSpace.s2),
              ),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              spacing: HlSpace.s1,
              children: [
                if (selected || leading != null)
                  SizedBox(
                    width: marker,
                    child: selected
                        ? const Icon(Icons.check_rounded, size: marker)
                        : Center(child: leading),
                  ),
                Flexible(child: HlWordWrapText(label)),
              ],
            ),
          ),
        ),
      );
    }

    final fields = <Widget>[
      group(
        label: l10n.tripStore,
        key: _storeAnchor,
        field: _withNote(
          Wrap(
            spacing: 6,
            runSpacing: 6,
            children: [
              for (final (i, store) in widget.stores.indexed)
                choice(
                  key: ValueKey('trip-store-${store.id}'),
                  label: store.name,
                  focusNode: i == 0 ? _firstStore : null,
                  leading: StoreDot(
                    storeColour(
                      t,
                      Theme.of(context).brightness,
                      i % storePaletteSize,
                    ),
                    ring: c?.paper,
                  ),
                  selected: _storeId == store.id,
                  onTap: () => _choose(PickedStore(store.id)),
                ),
              choice(
                key: ValueKey(
                  _goneName == null ? 'trip-store-none' : 'trip-store-gone',
                ),
                label: _goneName ?? l10n.noStore,
                focusNode: widget.stores.isEmpty ? _firstStore : null,
                selected: _pick is PickedNone,
                onTap: () => _choose(const PickedNone()),
              ),
            ],
          ),
          l10n,
          t,
        ),
      ),
      group(
        label: l10n.tripDay,
        field: Wrap(
          spacing: 6,
          runSpacing: 6,
          children: [
            choice(
              key: const ValueKey('trip-day-today'),
              label: l10n.dayToday,
              selected: _day == widget.today,
              onTap: () => setState(() => _day = widget.today),
            ),
            choice(
              key: const ValueKey('trip-day-yesterday'),
              label: l10n.dayYesterday,
              selected: _day == yesterday,
              onTap: () => setState(() => _day = yesterday),
            ),
            choice(
              key: const ValueKey('trip-day-other'),
              focusNode: _dateChoice,
              label: otherDay
                  ? (c == null
                            ? DateFormat.MMMEd(locale)
                            : DateFormat.yMMMEd(locale))
                        .format(_day)
                  : l10n.tripOtherDay,
              leading: const Icon(Icons.event_outlined, size: 18),
              selected: otherDay,
              onTap: _pickDay,
            ),
          ],
        ),
      ),
      Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: HlSpace.s2,
        children: [
          if (c != null)
            Semantics(
              header: true,
              child: Text(
                l10n.tripItems,
                style: MarketType.section.copyWith(color: c.text),
              ),
            )
          else
            Padding(
              padding: const EdgeInsetsDirectional.only(start: hexFieldInset),
              child: Text(
                l10n.tripItems,
                style: LabeledField.labelStyle.copyWith(color: t.textMuted),
              ),
            ),
          for (final (i, row) in _rows.indexed)
            _ItemRow(
              key: row.key,
              index: i,
              row: row,
              onRemove: _rows.length > 1 ? () => _removeRow(row) : null,
              // Speichern waits for a name.
              onChanged: () => setState(() {}),
              onSubmitted: _save,
            ),
          if (_rows.length < _maxItems)
            Align(
              alignment: AlignmentDirectional.centerStart,
              child: c != null
                  ? MarketAction(
                      key: const ValueKey('trip-item-add'),
                      onPressed: _addRow,
                      icon: Icons.add,
                      label: l10n.tripAddItem,
                    )
                  : TextButton.icon(
                      key: const ValueKey('trip-item-add'),
                      onPressed: _addRow,
                      icon: const Icon(Icons.add),
                      label: Text(l10n.tripAddItem),
                    ),
            ),
        ],
      ),
      if (_failure case final failure?)
        Semantics(
          key: c == null ? null : _failureAnchor,
          liveRegion: true,
          child: Text(
            failure,
            key: const ValueKey('trip-failure'),
            style: (c == null ? HlType.caption : MarketType.detail).copyWith(
              color: c?.error ?? t.error,
            ),
          ),
        ),
    ];

    if (c != null) {
      return MarketFormSheet(
        key: const ValueKey('trip-sheet'),
        header: Semantics(namesRoute: true, child: MarketFormTitle(title)),
        form: Padding(
          padding: const EdgeInsets.all(HlSpace.s4),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            spacing: HlSpace.s4,
            children: [
              ...fields,
              if (widget.trip != null)
                MarketAction(
                  key: const ValueKey('trip-delete'),
                  label: l10n.tripDelete,
                  icon: Icons.delete_outline,
                  destructive: true,
                  onPressed: _busy ? null : _delete,
                ),
            ],
          ),
        ),
        cancel: MarketButton(
          key: const ValueKey('trip-cancel'),
          colors: c,
          role: MarketRole.secondary,
          label: l10n.cancel,
          onPressed: () => popIfCurrent(context),
        ),
        done: MarketButton(
          key: const ValueKey('trip-save'),
          colors: c,
          label: l10n.save,
          onPressed: _busy || _items().isEmpty ? null : _save,
          busyLabel: _busy ? l10n.loading : null,
        ),
      );
    }
    return Padding(
      padding: EdgeInsets.only(bottom: keyboard),
      child: Semantics(
        container: true,
        explicitChildNodes: true,
        label: title,
        child: SingleChildScrollView(
          child: Padding(
            padding: EdgeInsets.fromLTRB(
              HlSpace.s4,
              0,
              HlSpace.s4,
              HlSpace.s4 + math.max(0, media.padding.bottom - keyboard),
            ),
            child: Column(
              key: const ValueKey('trip-sheet'),
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              spacing: HlSpace.s4,
              children: [
                SizedBox(
                  height: 16,
                  child: Align(
                    alignment: Alignment.topCenter,
                    child: Container(
                      margin: const EdgeInsets.only(top: 7),
                      width: 32,
                      height: 4,
                      decoration: BoxDecoration(
                        color: t.divider,
                        borderRadius: BorderRadius.circular(HlRadius.full),
                      ),
                    ),
                  ),
                ),
                Semantics(
                  header: true,
                  child: Text(
                    title,
                    style: HlType.title.copyWith(color: t.text),
                  ),
                ),
                ...fields,
                // Large text stacks Speichern over Löschen.
                OverflowBar(
                  alignment: MainAxisAlignment.spaceBetween,
                  overflowAlignment: OverflowBarAlignment.end,
                  overflowDirection: VerticalDirection.up,
                  overflowSpacing: HlSpace.s2,
                  children: [
                    if (widget.trip != null)
                      TextButton.icon(
                        key: const ValueKey('trip-delete'),
                        onPressed: _busy ? null : _delete,
                        icon: const Icon(Icons.delete_outline),
                        label: Text(l10n.tripDelete),
                      )
                    else
                      const SizedBox.shrink(),
                    FilledButton(
                      key: const ValueKey('trip-save'),
                      style: FilledButton.styleFrom(
                        minimumSize: const Size(132, 52),
                      ),
                      onPressed: _busy || _items().isEmpty ? null : _save,
                      child: Text(l10n.save),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// An item's name and its optional amount, and the X that drops the row.
class const _ItemRow({
  required final int index,
  required final _Row row,
  required final VoidCallback? onRemove,
  required final VoidCallback onChanged,
  required final VoidCallback onSubmitted,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final scheme = Theme.of(context).colorScheme;
    InputDecoration hinted(String hint) => InputDecoration(
      hintText: hint,
      hintStyle: TextStyle(
        color: scheme.onSurfaceVariant.withValues(alpha: 0.7),
      ),
      constraints: const BoxConstraints.tightFor(height: HlSize.target),
      contentPadding: const EdgeInsets.symmetric(
        horizontal: HlSpace.s3,
        vertical: HlSpace.s2,
      ),
    );
    final c = activeMarketColors(context);
    // Let long values wrap while the keyboard, return key and accepted
    // input stay the same as for a single-line field.
    final name = TextField(
      autofillHints: null,
      key: ValueKey('trip-item-name-$index'),
      focusNode: row.nameFocus,
      controller: row.nameField,
      textInputAction: TextInputAction.done,
      textCapitalization: TextCapitalization.sentences,
      keyboardType: TextInputType.text,
      maxLines: c == null ? 1 : null,
      inputFormatters: [
        if (c != null) FilteringTextInputFormatter.singleLineFormatter,
        LengthLimitingTextInputFormatter(_maxName),
      ],
      decoration: c == null
          ? hinted(l10n.tripItemName)
          : const InputDecoration(),
      style: c == null ? null : MarketType.row.copyWith(color: c.text),
      onChanged: (_) => onChanged(),
      onSubmitted: (_) => onSubmitted(),
    );
    final quantity = TextField(
      autofillHints: null,
      key: ValueKey('trip-item-quantity-$index'),
      controller: row.quantityField,
      textInputAction: TextInputAction.done,
      keyboardType: TextInputType.text,
      maxLines: c == null ? 1 : null,
      inputFormatters: [
        if (c != null) FilteringTextInputFormatter.singleLineFormatter,
        LengthLimitingTextInputFormatter(_maxQuantity),
      ],
      decoration: c == null
          ? hinted(l10n.itemQuantity)
          : const InputDecoration(),
      style: c == null ? null : MarketType.row.copyWith(color: c.text),
      onSubmitted: (_) => onSubmitted(),
    );
    final remove = onRemove == null
        ? null
        // No tooltip: on the web a showing one moves the sheet's DOM
        // and blurs the field being typed in (job 122).
        : IconButton(
            key: ValueKey('trip-item-remove-$index'),
            onPressed: onRemove,
            style: c == null ? null : marketMenuIcon(c, quiet: true),
            icon: Icon(
              Icons.close,
              semanticLabel: l10n.tripRemoveItem(
                row.nameField.text.trim().isEmpty
                    ? l10n.tripItemName
                    : row.nameField.text.trim(),
              ),
            ),
          );
    if (c != null) {
      final first = MarketLabel(label: l10n.tripItemName, child: name);
      final second = MarketLabel(label: l10n.itemQuantity, child: quantity);
      final stacked = MarketSign.compact(context);
      final line = Row(
        spacing: HlSpace.s2,
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          if (!stacked) Expanded(flex: 5, child: first),
          Expanded(flex: 2, child: second),
          ?remove,
        ],
      );
      return stacked
          ? Column(
              spacing: HlSpace.s2,
              children: [
                if (index != 0) Divider(color: c.divider),
                first,
                line,
              ],
            )
          : line;
    }
    return Row(
      spacing: HlSpace.s2,
      children: [
        Expanded(
          child: HintNamed(
            controller: row.nameField,
            hint: l10n.tripItemName,
            field: name,
          ),
        ),
        SizedBox(
          width: 96,
          child: HintNamed(
            controller: row.quantityField,
            hint: l10n.itemQuantity,
            field: quantity,
          ),
        ),
        SizedBox.square(dimension: HlSize.target, child: remove),
      ],
    );
  }
}

/// Keep the native calendar (including swipe, year choice and keyboard)
/// and typed date validation. The fixed-height dialog crops the days with
/// large text; a scrolling sheet gives all six weeks their full height.
class const _TripDate({
  required final DateTime initial,
  required final DateTime first,
  required final DateTime last,
}) extends StatefulWidget {
  @override
  State<_TripDate> createState() => _TripDateState();
}

class _TripDateState() extends State<_TripDate> {
  final _form = GlobalKey<FormState>();
  final _dateInput = GlobalKey<_TripDateInputState>();
  late DateTime _date = widget.initial;
  var _typing = false;

  bool _applyTyped() {
    final field = _dateInput.currentState;
    if (field == null) {
      return true;
    }
    return field.apply();
  }

  void _confirm() {
    if (_typing && !_applyTyped()) {
      // With a software keyboard up, show the error with its input.
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (_form.currentContext case final field?) {
          Scrollable.ensureVisible(field);
        }
      });
      return;
    }
    popIfCurrent(context, _date);
  }

  @override
  Widget build(BuildContext context) {
    final c = marketColors(context);
    final local = MaterialLocalizations.of(context);
    final locale = Localizations.localeOf(context).toLanguageTag();
    // CalendarDatePicker assumes a fixed landscape dialog and caps the
    // dates at 150%. The scrolling sheet has room for the original scale.
    final scaler = MediaQuery.textScalerOf(context);
    Widget atReadingSize(BuildContext context, Widget cell) => MediaQuery(
      data: MediaQuery.of(context).copyWith(textScaler: scaler),
      child: cell,
    );
    final wide = MediaQuery.orientationOf(context) == Orientation.landscape;
    return MarketFormSheet(
      header: Row(
        children: [
          Expanded(
            child: Semantics(
              namesRoute: true,
              label: _typing ? null : local.datePickerHelpText,
              child: MarketFormTitle(
                _typing
                    ? local.datePickerHelpText
                    : DateFormat.yMMMd(locale).format(_date),
              ),
            ),
          ),
          IconButton(
            key: const ValueKey('trip-date-mode'),
            tooltip: _typing
                ? local.calendarModeButtonLabel
                : local.inputDateModeButtonLabel,
            style: marketControl(c, title: true, onCover: true).copyWith(
              minimumSize: const WidgetStatePropertyAll(
                Size.square(HlSize.target),
              ),
            ),
            onPressed: () {
              if (_typing) {
                _applyTyped();
              }
              setState(() => _typing = !_typing);
            },
            icon: Icon(
              _typing ? Icons.calendar_today_outlined : Icons.edit_outlined,
            ),
          ),
        ],
      ),
      form: _typing
          ? Padding(
              padding: const EdgeInsets.all(HlSpace.s4),
              child: Form(
                key: _form,
                child: InputDecorationTheme(
                  data: marketInputs(c).copyWith(
                    errorMaxLines: 3,
                    errorStyle: MarketType.hint.copyWith(color: c.error),
                  ),
                  child: _TripDateInput(
                    key: _dateInput,
                    initial: _date,
                    first: widget.first,
                    last: widget.last,
                    onSaved: (day) => _date = day,
                    onSubmitted: (day) => popIfCurrent(context, day),
                  ),
                ),
              ),
            )
          : DatePickerTheme(
              data: DatePickerTheme.of(context).copyWith(
                dayStyle: MarketType.hint,
                dayShape: WidgetStatePropertyAll(
                  RoundedRectangleBorder(
                    borderRadius: marketCorners(
                      MarketTokens.smallRound,
                      MarketTokens.smallTight,
                    ),
                  ),
                ),
                weekdayStyle: MarketType.hint,
                toggleButtonTextStyle: MarketType.hint.copyWith(color: c.text),
                subHeaderForegroundColor: c.text,
                yearStyle: MarketType.hint,
              ),
              child: CalendarDatePicker(
                initialDate: _date,
                firstDate: widget.first,
                lastDate: widget.last,
                currentDate: widget.last,
                dayBuilder: wide
                    ? (context, details) =>
                          atReadingSize(context, details.child)
                    : null,
                weekdayBuilder: wide
                    ? (context, details) =>
                          atReadingSize(context, details.child)
                    : null,
                calendarDelegate: MarketSign.compact(context)
                    ? _DateNames(locale)
                    : const GregorianCalendarDelegate(),
                onDateChanged: (day) => setState(() => _date = day),
              ),
            ),
      cancel: MarketButton(
        key: const ValueKey('trip-date-cancel'),
        colors: c,
        role: MarketRole.secondary,
        label: local.cancelButtonLabel,
        onPressed: () => popIfCurrent(context),
      ),
      done: MarketButton(
        key: const ValueKey('trip-date-ok'),
        colors: c,
        label: local.okButtonLabel,
        onPressed: _confirm,
      ),
    );
  }
}

/// Owns the typed date so a keyboard inset cannot restore the last saved day.
/// The Material date field rewrites its controller whenever dependencies
/// change, which happens when the sheet rebuilds.
class const _TripDateInput({
  required final DateTime initial,
  required final DateTime first,
  required final DateTime last,
  required final ValueChanged<DateTime> onSaved,
  required final ValueChanged<DateTime> onSubmitted,
  super.key,
}) extends StatefulWidget {
  @override
  State<_TripDateInput> createState() => _TripDateInputState();
}

class _TripDateInputState() extends State<_TripDateInput> {
  static const _calendar = GregorianCalendarDelegate();
  late final TextEditingController _text;
  var _ready = false;
  String? _error;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_ready) {
      return;
    }
    final local = MaterialLocalizations.of(context);
    _text = TextEditingController(
      text: _calendar.formatCompactDate(widget.initial, local),
    );
    _ready = true;
  }

  @override
  void dispose() {
    if (_ready) {
      _text.dispose();
    }
    super.dispose();
  }

  DateTime? _parse(String? value) {
    final local = MaterialLocalizations.of(context);
    final parsed = _calendar.parseCompactDate(value, local);
    return parsed == null ? null : _calendar.dateOnly(parsed);
  }

  bool _allowed(DateTime? date) =>
      date != null &&
      !date.isBefore(widget.first) &&
      !date.isAfter(widget.last);

  String? _validate(String? value) {
    final local = MaterialLocalizations.of(context);
    final date = _parse(value);
    if (date == null) {
      return local.invalidDateFormatLabel;
    }
    if (!_allowed(date)) {
      return local.dateOutOfRangeLabel;
    }
    return null;
  }

  void _save(String? value) {
    final date = _parse(value);
    if (_allowed(date) && date != null) {
      widget.onSaved(date);
    }
  }

  bool apply() {
    final problem = _validate(_text.text);
    setState(() => _error = problem);
    if (problem != null) {
      return false;
    }
    _save(_text.text);
    return true;
  }

  @override
  Widget build(BuildContext context) {
    final local = MaterialLocalizations.of(context);
    final field = TextField(
      key: const ValueKey('trip-date-input'),
      controller: _text,
      autofocus: true,
      autofillHints: null,
      inputFormatters: _calendar.keyboardInputFormatters(local),
      decoration: InputDecoration(
        hintText: local.dateHelpText,
        errorText: _error,
      ),
      onChanged: (_) {
        if (_error != null) {
          setState(() => _error = null);
        }
      },
      onSubmitted: (value) {
        final problem = _validate(value);
        if (problem != null) {
          setState(() => _error = problem);
          return;
        }
        _save(value);
        final date = _parse(value);
        if (date != null) {
          widget.onSubmitted(date);
        }
      },
    );
    return HintNamed(controller: _text, hint: local.dateHelpText, field: field);
  }
}

/// Reserve space for the year and both month arrows at large text.
class const _DateNames(final String locale) extends GregorianCalendarDelegate {
  @override
  String formatMonthYear(DateTime date, MaterialLocalizations localizations) =>
      DateFormat.yMMM(locale).format(date);
}
