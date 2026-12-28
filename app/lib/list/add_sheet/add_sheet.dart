import 'dart:async';

import 'package:family_groceries/core/environment.dart';
import 'package:family_groceries/core/screen_reader.dart';
import 'package:family_groceries/design/focus_ring.dart';
import 'package:family_groceries/design/look.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_feedback.dart';
import 'package:family_groceries/design/motion.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/add_sheet/add_sheet_cubit.dart';
import 'package:family_groceries/list/add_sheet/compact_details.dart';
import 'package:family_groceries/list/add_sheet/market_picker.dart';
import 'package:family_groceries/list/add_sheet/market_suggestion.dart';
import 'package:family_groceries/list/add_sheet/match_rows.dart';
import 'package:family_groceries/list/add_sheet/suggestion.dart';
import 'package:family_groceries/list/list_cubit.dart';
import 'package:family_groceries/list/list_view/item_row.dart'
    show quantityLabel, tickedLabel;
import 'package:family_groceries/list/list_view/shopping_list_view.dart';
import 'package:family_groceries/list/model.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

/// The add bar's height above the tabs; the input never leaves it.
const addBarHeight = 72.0;

const _sheetDuration = HlDuration.medium;

/// A suggestion row's height (its minimum; a larger text scale grows it).
const _rowHeight = 60.0;

const _nameLeading = 1.2;
const _detailSize = 13.0;
const _detailLeading = 1.3;

/// The rows the sheet shows: the suggestions for what is typed, or, before
/// typing, the usuals that are due, then those used lately. Alternatives
/// already on the list are left out; what was typed always stays first.
List<Suggestion> sheetRows(AddSheetState sheet, ListCubit list) {
  if (sheet.text.trim().isEmpty) {
    return [
      for (final usual in list.dueUsuals)
        Suggestion(
          SuggestionSource.due,
          ParsedEntry(name: usual.name, quantity: usual.quantity),
        ),
      for (final usual in list.recentUsuals)
        Suggestion(
          SuggestionSource.recent,
          ParsedEntry(name: usual.name, quantity: usual.quantity),
        ),
    ];
  }
  final onList = {
    for (final item in list.state.items.values)
      if (item.status == ItemStatus.active)
        Suggestion(
          SuggestionSource.typed,
          ParsedEntry(
            name: item.name,
            brand: item.brand,
            properties: item.properties,
          ),
        ).key,
  };
  return [
    for (final row in sheet.suggestions)
      if (row.source == SuggestionSource.typed || !onList.contains(row.key))
        row,
  ];
}

/// Suggestions fill the space above the input. After an add the sheet
/// shrinks to the controls for the new item.
class const AddSheet({
  required final ValueChanged<Suggestion> onTake,

  /// A match row's tap (job 324).
  required final ValueChanged<MatchRow> onMatch,
  required final VoidCallback onClose,

  /// Folds, picks and Undo inside the sheet hand focus back to the input.
  required final VoidCallback onPicked,
  required final Widget Function(Item) savedRow,

  /// Takes the open sheet's height, the add bar not included: the list
  /// behind it keeps its last rows above it.
  final ValueNotifier<double>? extent,
  super.key,
}) extends StatefulWidget {
  @override
  State<AddSheet> createState() => _AddSheetState();
}

class _AddSheetState() extends State<AddSheet> {
  /// The content stays while the sheet shrinks away, then clears.
  var _shown = false;
  Timer? _settle;

  @override
  void dispose() {
    _settle?.cancel();
    super.dispose();
  }

  void _openChanged(bool open, bool still) {
    _settle?.cancel();
    if (open) {
      setState(() => _shown = true);
      return;
    }
    final cubit = context.read<AddSheetCubit>();
    _settle = Timer(
      still ? Duration.zero : _sheetDuration + const Duration(milliseconds: 40),
      () {
        if (mounted) {
          setState(() => _shown = false);
          cubit.settled();
        }
      },
    );
  }

  /// [Environment.addSheetTiming] only: the time from a key to the frame
  /// with its first rows, and to the frame with the server's answer, per
  /// text, and the device's time to make the rows. Logs the text's length,
  /// never the text.
  var _timedText = '';
  var _timedKey = '';
  var _timedRows = const <Suggestion>[];
  var _answerTimed = false;

  void _timeRows(AddSheetState sheet, AddSheetCubit cubit) {
    final text = sheet.text.trim();
    if (text.isEmpty) {
      _timedText = '';
      return;
    }
    final clock = cubit.clock;
    final String step;
    if (text != _timedText) {
      _timedText = text;
      final rank = clock.rank;
      _answerTimed = rank == null;
      step = rank == null ? 'cached' : 'rows rank=${_ms(rank)} ms';
    } else if (sheet.text != _timedKey) {
      // A space: the device's rows again, not the server's answer.
      _timedKey = sheet.text;
      _timedRows = sheet.suggestions;
      return;
    } else if (!_answerTimed && !identical(sheet.suggestions, _timedRows)) {
      _answerTimed = true;
      step = 'answer';
    } else {
      return;
    }
    _timedKey = sheet.text;
    _timedRows = sheet.suggestions;
    final line =
        '[add-sheet timing] stable=${cubit.stableRows ? 'on' : 'off'} '
        'catalog=${cubit.deviceRanked ? 'on' : 'off'} '
        'len=${text.length} $step';
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_timedText == text) {
        debugPrint('$line ${_ms(clock.sinceKey.elapsed)} ms');
      }
    });
  }

  static String _ms(Duration d) => (d.inMicroseconds / 1000).toStringAsFixed(1);

  /// The system back closes the compact sheet, which has no close key. A
  /// field in it that holds the back (a new store's name) takes it first:
  /// this listener runs before the route's own pop.
  Future<bool> _back() async {
    if (ModalRoute.of(context)?.popDisposition ==
        RoutePopDisposition.doNotPop) {
      await Navigator.of(context).maybePop();
      return true;
    }
    widget.onClose();
    return true;
  }

  @override
  Widget build(BuildContext context) {
    final still = hlReduceMotion(context);
    final sheet = context.watch<AddSheetCubit>().state;
    final list = context.watch<ListCubit>().state;
    final open = sheet.open;
    return MultiBlocListener(
      listeners: [
        BlocListener<AddSheetCubit, AddSheetState>(
          listenWhen: (a, b) => a.open != b.open,
          listener: (_, s) => _openChanged(s.open, still),
        ),
        // Every add, compact or not: the compact sheet shows none of its
        // own, and the list behind it is out of the screen reader's reach.
        BlocListener<AddSheetCubit, AddSheetState>(
          listenWhen: (a, b) =>
              b.added is Added && !identical(a.added, b.added),
          listener: (context, s) {
            if (s.added case Added(:final item)) {
              ScreenReader.of(context)
                  .announce(AppLocalizations.of(context).itemAdded(item.name));
            }
          },
        ),
        if (Environment.addSheetTiming)
          BlocListener<AddSheetCubit, AddSheetState>(
            listenWhen: (a, b) =>
                a.text != b.text ||
                a.suggestions != b.suggestions ||
                a.answered != b.answered,
            listener: (context, s) =>
                _timeRows(s, context.read<AddSheetCubit>()),
          ),
      ],
      child: LayoutBuilder(
        builder: (context, constraints) {
          final media = MediaQuery.of(context);
          final frame = ShoppingListView.frameFor(constraints.maxWidth, list);
          // The add bar floats over the list's bottom edge and comes in as
          // the bottom padding; the sheet stands on it.
          final bar = media.padding.bottom;
          final cubit = context.read<AddSheetCubit>();
          final max = constraints.maxHeight - bar - media.padding.top;
          final content = _shown || open
              ? _ReportHeight(
                  to: open && !cubit.fullHeight ? widget.extent : null,
                  child: _Content(
                    maxHeight: max < 0 ? 0 : max,
                    savedRow: widget.savedRow,
                    onTake: widget.onTake,
                    onMatch: widget.onMatch,
                    onClose: widget.onClose,
                    onPicked: widget.onPicked,
                  ),
                )
              : null;
          return Stack(
            children: [
              if (open && Router.maybeOf(context) != null)
                BackButtonListener(
                  onBackButtonPressed: _back,
                  child: const SizedBox.shrink(),
                ),
              // Keep the Market surface's AnimatedSize when the back
              // listener and the positioned load line enter together.
              // Otherwise the new load line inherits the old surface slot.
              PositionedDirectional(
                key: const ValueKey('market-sheet-position'),
                start: frame.side,
                width: frame.columnWidth,
                bottom: bar,
                child: _Surface(open: open, still: still, child: content),
              ),
              // RI2: on the sheet's bottom edge,
              // right above the field the user types in.
              if (open)
                PositionedDirectional(
                  start: frame.side,
                  width: frame.columnWidth,
                  bottom: bar,
                  child: _LoadLine(loading: sheet.fetching),
                ),
            ],
          );
        },
      ),
    );
  }
}

/// The sheet's background, sized to its content. Only the surface's size
/// animates: the content is laid out once at its own height and is clipped
/// while the surface catches up, so its rows don't reflow every frame.
class const _Surface({
  required final bool open,
  required final bool still,
  required final Widget? child,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final content = child;
    final market = marketColors(context);
    // Market: grow and shrink from the field (bottomCenter). topCenter pins
    // the sheet to the top of the stack while AnimatedSize runs and shoves
    // the add bar out of the viewport on a full-height open.
    const fromField = Alignment.bottomCenter;
    final sized = switch (content) {
      null => const SizedBox(width: double.infinity),
      // Closing: no height of its own, so the surface shrinks while the
      // content keeps hanging from its top edge (or the field, on Market).
      // Keep that parent in the tree while Market is open too. Adding
      // Align only on close would rebuild the opacity at zero immediately.
      _ => Align(
        alignment: fromField,
        heightFactor: open ? 1 : 0,
        child: IgnorePointer(
          ignoring: !open,
          child: ExcludeSemantics(excluding: !open, child: content),
        ),
      ),
    };
    return DecoratedBox(
      key: const ValueKey('add-sheet-surface'),
      decoration: BoxDecoration(
        color: market.paper,
        borderRadius: const BorderRadius.vertical(
          top: Radius.circular(sheetRadius),
        ),
      ),
      child: ClipRRect(
        borderRadius: const BorderRadius.vertical(
          top: Radius.circular(sheetRadius),
        ),
        // Reduced motion: the surface takes its size at once.
        child: still
            ? sized
            : AnimatedSize(
                duration: _sheetDuration,
                curve: open ? HlEasing.standard : HlEasing.exit,
                // Keep the new controls by the field as the sheet retreats.
                alignment: fromField,
                child: sized,
              ),
      ),
    );
  }
}

class const _Content({
  required final Widget Function(Item) savedRow,
  required final double maxHeight,
  required final ValueChanged<Suggestion> onTake,
  required final ValueChanged<MatchRow> onMatch,
  required final VoidCallback onClose,
  required final VoidCallback onPicked,
}) extends StatefulWidget {
  @override
  State<_Content> createState() => _ContentState();
}

class _ContentState() extends State<_Content> {
  /// The rows as last built, and those held while a finger is down on one
  /// of them (flag `input-stable-rows`): a row never changes under a
  /// finger, and its tap adds what was shown when it went down. A finger on
  /// a chip or a note holds nothing.
  var _built = const <Suggestion>[];
  List<Suggestion>? _held;
  List<Item> _saved = const [];
  List<Item>? _heldSaved;
  final _pointers = <int>{};

  void _down(PointerDownEvent event) {
    if (context.read<AddSheetCubit>().stableRows) {
      _pointers.add(event.pointer);
      _held ??= _built;
      _heldSaved ??= _saved;
    }
  }

  /// Lets go after the pointer's up has reached the rows: the tap
  /// recognizer fires in the arena sweep that follows this listener.
  void _up(PointerEvent event) {
    if (_pointers.remove(event.pointer) && _pointers.isEmpty) {
      scheduleMicrotask(() {
        if (mounted && _pointers.isEmpty && _held != null) {
          setState(() {
            _held = null;
            _heldSaved = null;
          });
        }
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final _Content(:maxHeight, :onTake, :onMatch, :onClose, :onPicked) = widget;
    final l10n = AppLocalizations.of(context);
    final scheme = Theme.of(context).colorScheme;
    final cubit = context.watch<AddSheetCubit>();
    final sheet = cubit.state;
    final list = context.watch<ListCubit>();
    final catalog = list.state.catalog;

    final rows = _held ?? sheetRows(sheet, list);
    _built = rows;
    final rowKeys = _rowKeys(rows, byContent: cubit.stableRows);

    // Right after an add the rows' room shows
    // that item's details, until the next letter.
    final details = cubit.detailsItem;

    // Open matches appear as live rows in the picker.
    _saved =
        _heldSaved ??
        [
          for (final match in sheet.matches)
            if (match is TickRow) match.item,
        ];
    final matchTiles = sheet.matches.whereType<ReaddRow>();
    final notes = <Widget>[
      // A snackbar here would cover the suggestions above the input.
      if (sheet.taken case final TickRow tick)
        _ActionNote(
          key: const ValueKey('match-note'),
          text: l10n.itemTickedUndo(
            tickedLabel(tick.item, list.state.items.values),
          ),
          action: l10n.undo,
          actionKey: const ValueKey('undo-match-tick'),
          // The departing list row already announced the check-off.
          announce: false,
          onFocusChange: (focused) => cubit.focusUndo(tick, focused: focused),
          onAction: () {
            if (cubit.undoTick(tick)) {
              ScreenReader.of(context)
                  .announce(l10n.itemReadded(tick.item.name));
              onPicked();
            }
          },
        )
      else if (sheet.taken case ReaddRow(:final item))
        _MatchNote(
          Icons.replay,
          l10n.addMatchReadded(_withQuantity(item.quantity, item.name)),
        ),
      if (sheet.added case AlreadyOnList(:final item))
        Padding(
          key: const ValueKey('added-note'),
          padding: const EdgeInsets.fromLTRB(24, 6, 12, 6),
          child: Semantics(
            container: true,
            liveRegion: true,
            child: Text(
              l10n.alreadyOnList(item.name),
              style: MarketType.row.copyWith(color: marketColors(context).text),
            ),
          ),
        ),
      if (sheet.merge case final merge?)
        _ActionNote(
          key: const ValueKey('dedupe-merged'),
          text: l10n.dedupeMerged(
            [?merge.result.quantity, merge.result.name].join(' '),
          ),
          action: l10n.undo,
          actionKey: const ValueKey('dedupe-undo'),
          onAction: () {
            context.read<AddSheetCubit>().undoMerge();
            onPicked();
          },
        )
      else if (sheet.hint case final hint?)
        _ActionNote(
          key: const ValueKey('dedupe-hint'),
          text: l10n.alreadyOnList(hint.onList.name),
          action: l10n.dedupeMerge,
          actionKey: const ValueKey('dedupe-merge'),
          onAction: () {
            context.read<AddSheetCubit>().mergeHint();
            onPicked();
          },
        ),
    ];
    // RI1: rows that answer an earlier text may
    // still change until the server's answer for this one lands.
    final stale = sheet.carried && sheet.loading;
    // Job 340: under match rows the first suggestion is the + row.
    final plusRow = sheet.matches.isNotEmpty;
    final firstOpen = sheet.text.trim().isEmpty;
    final suggestions = <Widget>[
      for (final (i, row) in rows.indexed)
        Listener(
          key: rowKeys[i],
          onPointerDown: _down,
          onPointerUp: _up,
          onPointerCancel: _up,
          child: DecoratedBox(
            decoration: BoxDecoration(
              border: i == 0 && !firstOpen && _saved.isEmpty
                  ? null
                  : Border(
                      bottom: BorderSide(color: marketColors(context).divider),
                    ),
            ),
            child: Padding(
              padding: const EdgeInsets.only(bottom: 1),
              child: MarketSuggestion(
                colors: marketColors(context),
                draft: row.source == SuggestionSource.typed,
                entry: row.entry,
                origin:
                    _saved.isNotEmpty && row.source == SuggestionSource.typed
                    ? l10n.suggestionsSeparate
                    : sourceLabel(l10n, row.source),
                store: catalog.store(row.entry.storeId ?? '')?.name,
                separate:
                    _saved.isNotEmpty && row.source == SuggestionSource.typed,
                variantFirst: true,
                selected: i == 0 && !firstOpen && cubit.enterMatch == null,
                navigated: false,
                hint: stale ? l10n.suggestionStale : null,
                onTap: () => onTake(row),
              ),
            ),
          ),
        ),
      if (rows.isEmpty && sheet.added == null && !plusRow)
        Padding(
          key: const ValueKey('add-sheet-empty'),
          padding: const EdgeInsets.fromLTRB(24, 14, 24, 14),
          child: Text(
            l10n.typeToSuggest,
            style: TextStyle(fontSize: 15, color: scheme.onSurfaceVariant),
          ),
        ),
    ];
    final Widget body;
    if (details == null) {
      body = _CompactBody(
        onClose: onClose,
        heading: PickerHeading(onClose: onClose, added: null),
        children: [
          Expanded(
            child: MarketPicker(
              query: sheet.text,
              saved: _saved,
              savedRow: widget.savedRow,
              notes: notes,
              options: [
                for (final match in matchTiles)
                  _MatchTile(
                    key: ValueKey(
                      'match-${match.runtimeType}-${match.item.id}',
                    ),
                    row: match,
                    catalog: catalog,
                    onTap: () => onMatch(match),
                  ),
                ...suggestions,
              ],
            ),
          ),
        ],
      );
    } else {
      body = _CompactBody(
        onClose: onClose,
        heading: maxHeight >= 130
            ? PickerHeading(onClose: onClose, added: details)
            : null,
        children: [
          ...notes,
          // After an add: its chips, as tall as they are. They fit above the
          // keyboard up to 310 % on a 390 px phone and 200 % on a 360 px
          // one; beyond that they scroll rather than overflow.
          Flexible(
            child: SingleChildScrollView(
              padding: const EdgeInsets.only(bottom: HlSpace.s2),
              child: CompactDetails(
                key: ValueKey('added-details-${details.id}'),
                item: details,
                onDone: onPicked,
              ),
            ),
          ),
        ],
      );
    }
    return AnimatedOpacity(
      opacity: sheet.open ? 1 : 0,
      duration: hlMotion(context, HlDuration.short),
      curve: sheet.open ? HlEasing.standard : HlEasing.exit,
      child: ConstrainedBox(
        constraints: BoxConstraints(maxHeight: maxHeight),
        // No name of its own: a named group was a stop "Hinzufügen" in
        // front of the buttons after an add (job 474).
        child: Semantics(
          key: const ValueKey('add-sheet'),
          identifier: 'add-sheet',
          container: true,
          explicitChildNodes: true,
          child: body,
        ),
      ),
    );
  }
}

/// The rows' keys: by position, or, with the flag `input-stable-rows`, by
/// what each row adds, so a row's element follows its content.
List<Key> _rowKeys(List<Suggestion> rows, {required bool byContent}) {
  final seen = <String, int>{};
  return [
    for (final (i, row) in rows.indexed)
      if (!byContent)
        ValueKey('suggestion-$i')
      else
        switch (seen.update(row.key, (n) => n + 1, ifAbsent: () => 0)) {
          0 => ValueKey('suggestion-${row.key}'),
          final n => ValueKey('suggestion-${row.key}#$n'),
        },
  ];
}

/// The compact sheet (job 322): the grab handle
/// over [children], as tall as they are. A tap on the handle or a swipe
/// down closes it; for a screen reader the handle is Schließen.
class const _CompactBody({
  required final VoidCallback onClose,
  required final List<Widget> children,
  final Widget? heading,
}) extends StatefulWidget {
  @override
  State<_CompactBody> createState() => _CompactBodyState();
}

class _CompactBodyState() extends State<_CompactBody> {
  /// How far the current drag went down.
  var _dragged = 0.0;

  static const _closeDistance = 48.0;
  static const _closeVelocity = 700.0;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final onClose = widget.onClose;
    return GestureDetector(
      onVerticalDragStart: (_) => _dragged = 0,
      onVerticalDragUpdate: (d) => _dragged += d.delta.dy,
      onVerticalDragEnd: (d) {
        if (_dragged > _closeDistance ||
            d.velocity.pixelsPerSecond.dy > _closeVelocity) {
          onClose();
        }
      },
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (widget.heading case final heading?)
            heading
          else
            // Exposed like the rows: a tap on a web semantics button node
            // takes the add field's text input with it; this node only taps.
            Semantics(
              container: true,
              button: true,
              label: l10n.close,
              onTap: onClose,
              excludeSemantics: true,
              child: GestureDetector(
                key: const ValueKey('add-sheet-grabber'),
                behavior: HitTestBehavior.opaque,
                onTap: onClose,
                // As slim as it goes: at 200 % on a 360 px phone the chips and
                // an open picker need every pixel above the keyboard.
                child: const SizedBox(
                  height: 12,
                  child: Stack(children: [_GrabHandle(top: 4)]),
                ),
              ),
            ),
          ...widget.children,
        ],
      ),
    );
  }
}

/// The sheet's grab handle, centred over the chips.
class const _GrabHandle({final double top = 7}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) => Positioned(
    top: top,
    left: 0,
    right: 0,
    child: Center(
      child: Container(
        width: 32,
        height: 4,
        decoration: BoxDecoration(
          color: Theme.of(context).colorScheme.outlineVariant,
          borderRadius: BorderRadius.circular(HlRadius.full),
        ),
      ),
    ),
  );
}

/// "10× Eier": a Menge and a name as the list writes them.
String _withQuantity(String? quantity, String name) =>
    [?quantityLabel(quantity), name].join(' ');

/// "Edeka · Weihenstephan · 1,5 %": the item's store, brand and details.
String _matchDetails(Item item, Catalog catalog) => [
  ?catalog.store(item.storeId ?? '')?.name,
  ?item.brand,
  ...splitProperties(item.properties),
].join(' · ');

/// Job 324 (AM2): an item already on the list as
/// what a tap does with it. Merge in accent blue with the Menge it would
/// have, tick off in mint with the name struck through, back on the list in
/// grey with its own Menge; the store, brand and details below. Full width
/// and square (job 340).
class const _MatchTile({
  required final ReaddRow row,
  required final Catalog catalog,
  required final VoidCallback onTap,

  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final scheme = Theme.of(context).colorScheme;
    final t = SnacklistColors.of(Theme.of(context).brightness);
    final item = row.item;
    final action = l10n.readd;
    const icon = Icons.replay;
    final face = scheme.surfaceContainerHighest;
    final ink = scheme.onSurface;
    final text = _withQuantity(item.quantity, item.name);
    final details = _matchDetails(item, catalog);
    return Semantics(
      container: true,
      button: true,
      label: [action, text, if (details.isNotEmpty) details].join(', '),
      excludeSemantics: true,
      onTap: onTap,
      child: Material(
        color: face,
        child: FocusRingInkWell(
          outline: _squareOutline,
          onTap: onTap,
          child: Container(
            constraints: const BoxConstraints(minHeight: _rowHeight),
            padding: const EdgeInsets.fromLTRB(16, 6, 16, 5),
            decoration: BoxDecoration(
              border: Border(bottom: BorderSide(color: scheme.outlineVariant)),
            ),
            child: Row(
              spacing: 12,
              children: [
                Icon(icon, size: 20, color: ink),
                Expanded(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        text,
                        style: TextStyle(
                          fontSize: 16,
                          height: _nameLeading,
                          fontWeight: FontWeight.w700,
                          color: ink,
                        ),
                      ),
                      if (details.isNotEmpty)
                        Text(
                          details,
                          style: TextStyle(
                            fontSize: _detailSize,
                            height: _detailLeading,
                            fontWeight: FontWeight.w500,
                            color: t.textMuted,
                          ),
                        ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// A re-added item, until the next letter.
class const _MatchNote(final IconData icon, final String text)
    extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Padding(
      key: const ValueKey('match-note'),
      padding: const EdgeInsets.fromLTRB(20, 10, 12, 10),
      child: Row(
        spacing: 12,
        children: [
          Icon(icon, size: 20, color: scheme.primary),
          Expanded(
            child: Semantics(
              container: true,
              liveRegion: true,
              child: Text(
                text,
                style: TextStyle(fontSize: 16, color: scheme.onSurface),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// An action above the entry field, for a duplicate or a recent tick.
class const _ActionNote({
  required final String text,
  required final String action,
  required final Key actionKey,
  required final VoidCallback onAction,
  final bool announce = true,
  final ValueChanged<bool>? onFocusChange,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final c = marketColors(context);
    final message = Semantics(
      container: true,
      liveRegion: announce,
      child: Text(text),
    );
    // A web semantics button node takes the text input's connection.
    final button = Semantics(
      container: true,
      button: true,
      label: action,
      excludeSemantics: true,
      onTap: onAction,
      child: TextButton(
        key: actionKey,
        onFocusChange: onFocusChange,
        style: marketControl(c, selected: true),
        onPressed: onAction,
        child: Text(action),
      ),
    );

    return MarketActionNote(colors: c, message: message, action: button);
  }
}

String sourceLabel(AppLocalizations l10n, SuggestionSource source) =>
    switch (source) {
      SuggestionSource.typed => l10n.suggestionTyped,
      SuggestionSource.history => l10n.suggestionHistory,
      SuggestionSource.pack => l10n.suggestionPack,
      SuggestionSource.variant => l10n.suggestionVariant,
      SuggestionSource.size => l10n.suggestionSize,
      SuggestionSource.brand => l10n.suggestionBrand,
      SuggestionSource.catalog => l10n.suggestionCatalog,
      SuggestionSource.due => l10n.suggestionDue,
      SuggestionSource.recent => l10n.suggestionRecent,
    };

/// Eigenschaften are stored joined with ", "; a decimal comma ("1,5 %")
/// stays inside its part.
List<String> splitProperties(String? properties) => [
  for (final part in (properties ?? '').split(RegExp(r',\s+|\s*[·;]\s*')))
    if (part.trim().isNotEmpty) part.trim(),
];

/// How long a request for rows may take before the load line shows: a
/// quick answer never flashes it (RI2).
const loadLineDelay = Duration(milliseconds: 150);

/// RI2: a thin looping line while the server is asked for the rows of
/// what is typed, from [loadLineDelay] on. With reduced motion it stands
/// still.
class const _LoadLine({required final bool loading}) extends StatefulWidget {
  @override
  State<_LoadLine> createState() => _LoadLineState();
}

class _LoadLineState() extends State<_LoadLine> {
  Timer? _delay;
  var _shown = false;

  @override
  void initState() {
    super.initState();
    _follow();
  }

  @override
  void didUpdateWidget(_LoadLine oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.loading != widget.loading) {
      _follow();
    }
  }

  void _follow() {
    _delay?.cancel();
    if (!widget.loading) {
      _shown = false;
      return;
    }
    _delay = Timer(loadLineDelay, () {
      if (mounted) {
        setState(() => _shown = true);
      }
    });
  }

  @override
  void dispose() {
    _delay?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (!_shown) {
      return const SizedBox.shrink();
    }
    final scheme = Theme.of(context).colorScheme;
    final label = AppLocalizations.of(context).suggestionsLoading;
    return KeyedSubtree(
      key: const ValueKey('add-sheet-loading'),
      child: hlReduceMotion(context)
          ? Semantics(
              container: true,
              role: SemanticsRole.loadingSpinner,
              label: label,
              child: SizedBox(
                height: 2,
                child: ColoredBox(color: scheme.primary.withValues(alpha: 0.6)),
              ),
            )
          : LinearProgressIndicator(
              semanticsLabel: label,
              minHeight: 2,
              color: scheme.primary,
              backgroundColor: Colors.transparent,
            ),
    );
  }
}

/// Tells [to] its child's height after each layout that changed it.
class const _ReportHeight({
  required final ValueNotifier<double>? to,
  required super.child,
}) extends SingleChildRenderObjectWidget {
  @override
  RenderObject createRenderObject(BuildContext context) =>
      _RenderReportHeight(to);

  @override
  void updateRenderObject(
    BuildContext context,
    _RenderReportHeight renderObject,
  ) => renderObject.to = to;
}

class _RenderReportHeight(ValueNotifier<double>? to) extends RenderProxyBox {
  var to = to;

  @override
  void performLayout() {
    super.performLayout();
    final notifier = to;
    final height = size.height;
    if (notifier != null && notifier.value != height) {
      // Not during layout: the list behind the sheet builds on it.
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (attached && to == notifier) {
          notifier.value = height;
        }
      });
    }
  }
}

Path _squareOutline(Rect rect, double outset) =>
    Path()..addRect(rect.inflate(outset));
