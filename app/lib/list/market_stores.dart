import 'dart:async';

import 'package:family_groceries/core/notices.dart';
import 'package:family_groceries/core/pop_if_current.dart';
import 'package:family_groceries/core/screen_reader.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/design/market_feedback.dart';
import 'package:family_groceries/design/market_menu.dart';
import 'package:family_groceries/design/motion.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/design/word_wrap.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/list_view/glide.dart';
import 'package:family_groceries/list/model.dart';
import 'package:flutter/foundation.dart' show listEquals;
import 'package:material_ui/material_ui.dart';

/// The same order a shopper sees on their list, including stores with no
/// active items here. Never infer the count from the quantities or prices.
class const MarketStoreList({
  required final List<Store> stores,
  required final Map<String, int> counts,
  required final bool shared,
  required final Future<void> Function(List<String> ids) save,
  required final ValueChanged<Store> open,
  required final VoidCallback add,
  final Widget? suggestion,
  super.key,
}) extends StatefulWidget {
  @override
  State<MarketStoreList> createState() => _MarketStoreListState();
}

class _MarketStoreListState()
    extends State<MarketStoreList>
    with SingleTickerProviderStateMixin {
  // A drag already carries its neighbours. For a tap move the other rows
  // from their measured positions, then reveal the chosen store in the
  // space they left. Keep the actual order and accessibility tree current.
  late final _slide = AnimationController(vsync: this, value: 1)
    ..addStatusListener((status) {
      if (status == AnimationStatus.completed && mounted) {
        setState(() => _arriving = null);
      }
    });
  late final _glides = Glides()
    ..progress = _slide.drive(CurveTween(curve: HlEasing.standard));
  final _still = Glides();
  late final _reveal = _slide.drive(
    CurveTween(curve: const Interval(.34, .88, curve: HlEasing.standard)),
  );
  ({String id, List<String> order})? _requested;
  String? _arriving;

  @override
  void didUpdateWidget(MarketStoreList oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (_requested case final request?) {
      if (listEquals(request.order, [
        for (final store in widget.stores) store.id,
      ])) {
        _requested = null;
        final duration = hlMotion(context, HlDuration.long);
        if (duration > Duration.zero) {
          _glides.snapshot();
          _arriving = request.id;
          _slide
            ..duration = duration
            ..forward(from: 0);
        }
      }
    }
  }

  @override
  void dispose() {
    _slide.dispose();
    super.dispose();
  }

  List<({String id, String name})>? _drag;
  var _saving = false;

  List<({String id, String name})> get _snapshot => [
    for (final store in widget.stores) (id: store.id, name: store.name),
  ];

  // Preserve other shoppers' changes during a drag or open sheet. A
  // position only has meaning in the order the shopper was looking at.
  Future<void> _move(
    List<({String id, String name})> before,
    int from,
    int to, {
    bool picked = false,
  }) async {
    if (!mounted || _saving || from == to) {
      return;
    }
    final t = AppLocalizations.of(context);
    if (!listEquals(before, _snapshot)) {
      Notices.of(context).showSnackBar(
        marketRejection(marketColors(context), t.marketStoreChanged),
      );
      return;
    }
    final next = [for (final store in before) store.id];
    next.insert(to, next.removeAt(from));
    final reader = ScreenReader.of(context);
    final moved = widget.stores[from];
    // The cubit applies the new order immediately. Do not start a second
    // order write until the first is confirmed or has been rolled back.
    if (picked) {
      _requested = (id: moved.id, order: next);
    }
    setState(() => _saving = true);
    try {
      await widget.save(next);
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (identical(_requested?.order, next)) {
          _requested = null;
        }
        if (mounted &&
            listEquals(next, [for (final store in widget.stores) store.id])) {
          reader.announce(
            '${moved.name}, ${t.marketStorePosition(to + 1, next.length)}',
          );
        }
      });
    } finally {
      if (mounted) {
        setState(() => _saving = false);
      }
    }
  }

  Future<void> _choose(int from) async {
    if (_saving) {
      return;
    }
    final before = _snapshot;
    final others = [...widget.stores];
    final store = others.removeAt(from);
    final palette = marketPalette(context);
    final c = marketColors(context);
    final t = AppLocalizations.of(context);
    final to = await showModalBottomSheet<int>(
      context: context,
      useRootNavigator: true,
      useSafeArea: true,
      isScrollControlled: true,
      showDragHandle: false,
      backgroundColor: c.paper,
      clipBehavior: Clip.antiAlias,
      sheetAnimationStyle: hlReduceMotion(context)
          ? AnimationStyle.noAnimation
          : null,
      builder: (context) => MarketMenuSheet(
        palette: palette,
        title: t.dragStore(store.name),
        closeKey: const ValueKey('store-move-close'),
        child: SafeArea(
          top: false,
          // A move commits and closes. Each position is an action, so
          // keyboard users can explore all choices before pressing Enter.
          child: ListView(
            shrinkWrap: true,
            padding: const EdgeInsets.symmetric(vertical: HlSpace.s3),
            children: [
              for (var i = 0; i <= others.length; i++)
                MarketMenuRow(
                  key: ValueKey('store-position-$i'),
                  selected: i == from,
                  illustration: ExcludeSemantics(
                    child: SizedBox(
                      width: 32,
                      child: Text(
                        '${i + 1}',
                        textAlign: TextAlign.center,
                        style: MarketType.row.copyWith(color: c.detail),
                      ),
                    ),
                  ),
                  label: i == 0
                      ? t.marketStoreFirst
                      : t.marketStoreAfter(others[i - 1].name),
                  onTap: () => popIfCurrent(context, i),
                ),
            ],
          ),
        ),
      ),
    );
    if (to != null) {
      await _move(before, from, to, picked: true);
    }
  }

  Widget _positioned(Store store, Widget child) {
    final arriving = _arriving == store.id;
    return GlideScope(
      key: ValueKey('store-row-${store.id}'),
      glides: arriving ? _still : _glides,
      child: Glide(
        id: store.id,
        child: AbsorbPointer(
          absorbing: _arriving != null,
          child: FadeTransition(
            opacity: arriving ? _reveal : kAlwaysCompleteAnimation,
            alwaysIncludeSemantics: true,
            child: child,
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final c = marketColors(context);
    final palette = marketPalette(context);
    final stores = widget.stores;
    final multiple = stores.length > 1;
    final empty = stores.isEmpty;
    final add = empty
        ? MarketButton(
            key: const ValueKey('store-add'),
            colors: c,
            label: t.storeAdd,
            onPressed: widget.add,
          )
        : MarketAction(
            key: const ValueKey('store-add'),
            label: t.storeAdd,
            icon: Icons.add,
            onPressed: widget.add,
          );
    return ReorderableListView(
      key: const ValueKey('stores-screen'),
      buildDefaultDragHandles: false,
      padding: const EdgeInsets.only(bottom: HlSpace.s5),
      header: Padding(
        padding: const EdgeInsets.fromLTRB(24, HlSpace.s5, 24, HlSpace.s3),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          spacing: HlSpace.s2,
          children: [
            if (empty)
              Image.asset(
                'assets/market/bag.png',
                excludeFromSemantics: true,
                width: 64,
                height: 64,
              ),
            HlWordWrapText(
              empty
                  ? t.storesEmpty
                  : multiple
                  ? t.marketStoreOrder
                  : t.marketStoreFirst,
              key: empty ? const ValueKey('stores-empty') : null,
              style: MarketType.section.copyWith(color: c.text),
            ),
            HlWordWrapText(
              empty
                  ? t.marketStoreIntro
                  : multiple
                  ? t.marketStoreHint
                  : t.marketStoreAssign,
              style: MarketType.body.copyWith(color: c.detail),
            ),
          ],
        ),
      ),
      footer: Padding(
        padding: const EdgeInsets.fromLTRB(
          HlSpace.s4,
          HlSpace.s4,
          HlSpace.s4,
          HlSpace.s2,
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: HlSpace.s4,
          children: [
            add,
            if (widget.shared && multiple)
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: HlSpace.s2),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  spacing: HlSpace.s2,
                  children: [
                    Icon(
                      Icons.people_outline_rounded,
                      color: c.detail,
                      size: 20,
                    ),
                    Expanded(
                      child: Text(
                        t.marketStoreShared,
                        style: MarketType.detail.copyWith(color: c.detail),
                      ),
                    ),
                  ],
                ),
              ),
            ?widget.suggestion,
          ],
        ),
      ),
      onReorderStart: (_) => _drag = _snapshot,
      onReorderItem: (from, to) {
        final before = _drag ?? _snapshot;
        _drag = null;
        unawaited(_move(before, from, to));
      },
      proxyDecorator: (child, _, _) => MarketSurface(
        palette: palette,
        child: Material(
          color: c.highlight,
          shape: RoundedRectangleBorder(
            borderRadius: marketCorners(MarketTokens.round, MarketTokens.tight),
            side: BorderSide(color: c.boundary),
          ),
          child: child,
        ),
      ),
      children: [
        for (final (index, store) in stores.indexed)
          _positioned(
            store,
            MarketMenuRow(
              icon: multiple ? null : Icons.storefront_outlined,
              label: store.name,
              semanticsLabel: multiple
                  ? '${store.name}, '
                        '${t.marketStorePosition(index + 1, stores.length)}'
                  : null,
              detail: t.listItemCount(widget.counts[store.id] ?? 0),
              chevron: true,
              onTap: () => widget.open(store),
              leadingAction: multiple
                  ? _MoveStore(
                      label: t.dragStore(store.name),
                      id: store.id,
                      index: index,
                      onMove: _saving ? null : () => unawaited(_choose(index)),
                    )
                  : null,
            ),
          ),
      ],
    );
  }
}

class const _MoveStore({
  required final String label,
  required final String id,
  required final int index,
  required final VoidCallback? onMove,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final c = marketColors(context);
    return ReorderableDragStartListener(
      index: index,
      enabled: onMove != null,
      child: Tooltip(
        message: label,
        excludeFromSemantics: true,
        child: IconButton(
          key: ValueKey('store-move-$id'),
          style: marketControl(c, expanded: true).copyWith(
            minimumSize: const WidgetStatePropertyAll(Size(58, HlSize.target)),
            padding: const WidgetStatePropertyAll(
              EdgeInsetsDirectional.only(start: HlSpace.s1, end: HlSpace.s3),
            ),
          ),
          onPressed: onMove,
          icon: Semantics(
            label: label,
            excludeSemantics: true,
            child: Row(
              mainAxisSize: MainAxisSize.min,
              spacing: HlSpace.s1,
              children: [
                Icon(Icons.drag_indicator_rounded, size: 20, color: c.detail),
                Text(
                  '${index + 1}',
                  style: MarketType.row.copyWith(color: c.text),
                  textScaler: MediaQuery.textScalerOf(context)
                      .clamp(maxScaleFactor: 1.6),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
