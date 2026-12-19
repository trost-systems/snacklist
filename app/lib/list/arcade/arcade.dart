import 'dart:async';
import 'dart:math' as math;

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/arcade/board.dart';
import 'package:family_groceries/list/arcade/game.dart';
import 'package:family_groceries/list/list_cubit.dart';
import 'package:family_groceries/list/list_names.dart';
import 'package:family_groceries/list/list_view/item_icon.dart';
import 'package:family_groceries/list/list_view/item_row.dart';
import 'package:family_groceries/list/list_view/sections.dart';
import 'package:family_groceries/list/model.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

/// Open over the list without creating another list scope or shopping session.
Future<void> openArcade(BuildContext context) async {
  final list = context.read<ListCubit>();
  final listId = list.state.shownList?.id;
  final learned = context.read<Flags?>()?.isOn(learnedOrderFlag) ?? false;
  final navigator = Navigator.of(context, rootNavigator: true);
  final route = MaterialPageRoute<void>(
    fullscreenDialog: true,
    builder: (_) => BlocProvider.value(
      value: list,
      child: _Arcade(learned: learned),
    ),
  );
  // A deep link, a deleted list or signing out can retire this list mid-round.
  void leave() {
    if (route.isActive) {
      navigator.removeRoute(route);
    }
  }

  final subscription = list.stream.listen((state) {
    if (state.shownList?.id != listId) {
      leave();
    }
  }, onDone: leave);
  // Keep the preference for the whole visit, including game changes. The
  // rest of Snacklist leaves rotation up to the device.
  try {
    unawaited(_orient(true));
    await navigator.push(route);
  } finally {
    unawaited(_orient(false));
    await subscription.cancel();
  }
}

// UIKit must request a return to the original orientation separately from
// lifting the lock. Other platforms can use Flutter's orientation API.
Future<void> _orient(bool active) async {
  try {
    if (!kIsWeb && defaultTargetPlatform == TargetPlatform.iOS) {
      await const MethodChannel('familygroceries/arcade_orientation')
          .invokeMethod<void>('setActive', active);
      return;
    }
    await SystemChrome.setPreferredOrientations(
      active
          ? const [
              DeviceOrientation.landscapeLeft,
              DeviceOrientation.landscapeRight,
            ]
          : const [],
    );
  } on PlatformException {
    // The device declined the request.
  } on MissingPluginException {
    // The embedding has no orientation API.
  }
}

class const _Arcade({required final bool learned}) extends StatefulWidget {
  @override
  State<_Arcade> createState() => _ArcadeState();
}

// Keep the identity and what the shopper saw, even when the list is reordered.
bool _matches(Item? now, Item item) =>
    now != null &&
    now.id == item.id &&
    now.listId == item.listId &&
    now.name == item.name &&
    now.quantity == item.quantity &&
    now.brand == item.brand &&
    now.properties == item.properties &&
    now.storeId == item.storeId;

class _ArcadeState() extends State<_Arcade> {
  ArcadeGame? _game;
  Item? _selected;
  Item? _last;
  var _miss = false;

  void _select(Item? item) => setState(() {
    _miss = false;
    _selected = item;
  });

  void _score(Item item) {
    final list = context.read<ListCubit>();
    final now = list.state.items[item.id];
    if (ModalRoute.isCurrentOf(context) != true ||
        list.isClosed ||
        !_matches(now, item) ||
        now?.status != ItemStatus.active) {
      return;
    }
    list.tick(item.id);
    setState(() {
      _last = list.state.items[item.id];
      _selected = null;
      _miss = false;
    });
  }

  void _undo(Item last) {
    final list = context.read<ListCubit>();
    final now = list.state.items[last.id];
    if (list.isClosed ||
        !_matches(now, last) ||
        now?.status != ItemStatus.bought ||
        now?.boughtAt != last.boughtAt) {
      return;
    }
    list.untick(last.id);
    setState(() {
      _last = null;
      _miss = false;
    });
  }

  void _menu() => setState(() {
    _game = null;
    _selected = null;
    _miss = false;
  });

  @override
  Widget build(BuildContext context) => BlocConsumer<ListCubit, ListState>(
    listener: (context, state) {
      final items = state.items;
      final selected = _selected;
      if (selected != null &&
          (!_matches(items[selected.id], selected) ||
              items[selected.id]?.status != ItemStatus.active)) {
        _selected = null;
        _miss = false;
      }
      // The server replaces the provisional boughtAt with its own clock.
      // Accept that acknowledgement once, only from this shopper. A later
      // re-add or a different household member's tick retires our Undo.
      final last = _last;
      if (last == null) {
        return;
      }
      final now = items[last.id];
      if (now == null ||
          !_matches(now, last) ||
          now.status != ItemStatus.bought ||
          (now.boughtBy != null &&
              now.boughtBy != context.read<ListCubit>().userId) ||
          (now.boughtAt != last.boughtAt &&
              (last.boughtBy != null || now.boughtBy == null))) {
        _last = null;
      } else {
        _last = now;
      }
    },
    builder: _contents,
  );

  Widget _contents(BuildContext context, ListState state) {
    final l = AppLocalizations.of(context);
    final items = state.items;
    final open = [
      for (final section in sectionsOf(
        items.values,
        state.catalog,
        learned: widget.learned && state.prefs.learnedOrder,
      ))
        for (final block in section.blocks) ...block.items,
    ];
    final last = _last;
    final game = _game;
    final list = state.shownList;
    final size = MediaQuery.sizeOf(context);
    final wide = size.width >= 540 && size.width > size.height;
    final info = Row(
      children: [
        Expanded(
          child: Text(
            list == null ? l.listMain : listName(list, l),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: Theme.of(context).textTheme.titleMedium,
          ),
        ),
        Text(
          l.arcadeRemaining(open.length),
          style: Theme.of(context).textTheme.bodyMedium,
        ),
      ],
    );
    final undo = last == null
        ? null
        : Row(
            children: [
              Expanded(
                child: Semantics(
                  liveRegion: true,
                  child: Text(
                    l.itemTickedUndo(last.name),
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
              ),
              Flexible(
                child: TextButton.icon(
                  onPressed: () => _undo(last),
                  icon: wide ? null : const Icon(Icons.undo),
                  label: FittedBox(fit: BoxFit.scaleDown, child: Text(l.undo)),
                ),
              ),
            ],
          );
    final back = IconButton(
      tooltip: l.arcade,
      onPressed: _menu,
      icon: const Icon(Icons.arrow_back),
    );
    final cart = IconButton(
      key: const ValueKey('arcade-list'),
      tooltip: l.arcadeList,
      onPressed: () => Navigator.of(context).pop(),
      icon: const Icon(Icons.shopping_cart_outlined),
    );
    final playingWide = wide && game != null;
    final empty = Text(
      l.arcadeEmpty,
      textAlign: TextAlign.center,
      style: Theme.of(context).textTheme.headlineSmall,
    );
    final target = _selected;
    final board = game == null || open.isEmpty
        ? null
        : ArcadeBoard(
            key: ValueKey((game, target?.id)),
            game: game,
            items: open,
            target: target,
            onChoose: _select,
            onWin: _score,
            onMiss: () => setState(() => _miss = true),
            immersive: wide,
          );
    final guide = game == null
        ? const SizedBox.shrink()
        : SingleChildScrollView(
            child: Semantics(
              liveRegion: true,
              child: Text(
                _miss
                    ? l.arcadeMiss
                    : target == null && game != ArcadeGame.magnets
                    ? l.arcadeChoose
                    : game.guide(l),
                style: Theme.of(context).textTheme.bodyMedium
                    ?.copyWith(fontWeight: FontWeight.w600),
              ),
            ),
          );
    final choices = _choices(open, target, state, l);
    return PopScope(
      canPop: game == null,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop && game != null) {
          _menu();
        }
      },
      child: Scaffold(
        appBar: playingWide
            ? null
            : AppBar(
                leading: game == null ? null : back,
                title: wide
                    ? Row(
                        children: [
                          Text(l.arcade),
                          const SizedBox(width: 28),
                          Expanded(child: info),
                        ],
                      )
                    : Text(
                        game?.title(l) ?? l.arcade,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                actions: [if (game != null) cart],
              ),
        body: playingWide
            ? _LandscapeGame(
                game: game,
                back: back,
                cart: cart,
                info: info,
                board: board,
                guide: guide,
                choices: choices,
                undo: undo,
              )
            : SafeArea(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(16, 4, 16, 12),
                  child: Column(
                    children: [
                      if (!wide) ...[info, const SizedBox(height: 12)],
                      Expanded(
                        child: open.isEmpty
                            ? Center(child: empty)
                            : board == null
                            ? _Menu(
                                wide: wide,
                                onChoose: (value) =>
                                    setState(() => _game = value),
                              )
                            : _play(board, guide, choices),
                      ),
                      ?undo,
                    ],
                  ),
                ),
              ),
      ),
    );
  }

  Widget _play(Widget field, Widget guide, Widget picker) => LayoutBuilder(
    builder: (context, box) {
      final sideBySide =
          box.maxWidth >= 740 || box.maxWidth > box.maxHeight * 1.25;
      final width = sideBySide
          ? math.min(box.maxWidth * .6, (box.maxHeight - 68) * 4 / 3)
          : math.min(box.maxWidth, box.maxHeight * .64);
      final board = SizedBox(
        width: math.max(0, width),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            field,
            const SizedBox(height: 8),
            Flexible(child: guide),
          ],
        ),
      );
      final choices = Expanded(child: picker);
      return sideBySide
          ? Row(children: [board, const SizedBox(width: 18), choices])
          : Column(
              children: [
                ConstrainedBox(
                  constraints: BoxConstraints(maxHeight: box.maxHeight * .68),
                  child: board,
                ),
                const SizedBox(height: 12),
                choices,
              ],
            );
    },
  );

  Widget _choices(
    List<Item> open,
    Item? target,
    ListState state,
    AppLocalizations l,
  ) => ListView.separated(
    itemCount: open.length,
    separatorBuilder: (_, _) => const SizedBox(height: 6),
    itemBuilder: (context, index) {
      final item = open[index];
      final description = [
        ?quantityLabel(item.quantity),
        ?item.brand,
        ?item.properties,
        ?state.catalog.stores
            .where((s) => s.id == item.storeId)
            .firstOrNull
            ?.name,
      ].join(' · ');
      final chosen = target?.id == item.id;
      final t = SnacklistColors.of(Theme.of(context).brightness);
      return Semantics(
        label: l.arcadeSelect(
          [item.name, if (description.isNotEmpty) description].join(', '),
        ),
        button: true,
        selected: chosen,
        onTap: () => _select(item),
        excludeSemantics: true,
        child: Material(
          color: chosen ? t.accentSoft : t.surfaceRaised,
          clipBehavior: Clip.antiAlias,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(14),
            side: BorderSide(
              color: chosen ? t.accent : t.surfaceEdge,
              width: chosen ? 2 : 1,
            ),
          ),
          child: InkWell(
            onTap: () => _select(item),
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 12),
              child: Row(
                children: [
                  ItemIcon(item.name, size: 28),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          item.name,
                          style: Theme.of(context).textTheme.titleMedium,
                        ),
                        if (description.isNotEmpty)
                          Text(
                            description,
                            style: Theme.of(context).textTheme.bodySmall,
                          ),
                      ],
                    ),
                  ),
                  Icon(
                    chosen
                        ? Icons.radio_button_checked
                        : Icons.radio_button_unchecked,
                    color: chosen ? t.accent : t.textMuted,
                  ),
                ],
              ),
            ),
          ),
        ),
      );
    },
  );
}

class const _LandscapeGame({
  required final ArcadeGame game,
  required final Widget back,
  required final Widget cart,
  required final Widget info,
  required final Widget? board,
  required final Widget guide,
  required final Widget choices,
  required final Widget? undo,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final size = MediaQuery.sizeOf(context);
    final padding = MediaQuery.paddingOf(context);
    final controls = ((size.width - padding.horizontal) * .34).clamp(
      222.0,
      360.0,
    );
    final l = AppLocalizations.of(context);
    return Row(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Expanded(
          child: DecoratedBox(
            decoration: game.backdrop,
            child: SafeArea(
              right: false,
              child: Center(
                child:
                    board ??
                    Container(
                      padding: const EdgeInsets.all(20),
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(20),
                        color: const Color(0xe6202b48),
                      ),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(
                            Icons.emoji_events_outlined,
                            size: 64,
                            color: game.color,
                          ),
                          Text(
                            l.arcadeEmpty,
                            textAlign: TextAlign.center,
                            style: const TextStyle(
                              fontFamily: HlFont.display,
                              fontSize: 24,
                              fontWeight: FontWeight.w700,
                              color: Colors.white,
                            ),
                          ),
                        ],
                      ),
                    ),
              ),
            ),
          ),
        ),
        SizedBox(
          width: controls + padding.right,
          child: SafeArea(
            left: false,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 10),
              child: Column(
                children: [
                  Row(
                    children: [
                      back,
                      Expanded(
                        child: FittedBox(
                          fit: BoxFit.scaleDown,
                          child: Text(
                            game.title(l),
                            style: TextStyle(
                              color:
                                  Theme.of(context).brightness ==
                                      Brightness.dark
                                  ? game.color
                                  : null,
                              fontFamily: HlFont.display,
                              fontSize: 21,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ),
                      ),
                      cart,
                    ],
                  ),
                  info,
                  const SizedBox(height: 8),
                  if (board != null) ...[
                    ConstrainedBox(
                      constraints: BoxConstraints(maxHeight: size.height * .21),
                      child: Align(
                        alignment: Alignment.centerLeft,
                        heightFactor: 1,
                        child: guide,
                      ),
                    ),
                    const SizedBox(height: 10),
                  ],
                  Expanded(child: choices),
                  ?undo,
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class const _Menu({
  required final bool wide,
  required final ValueChanged<ArcadeGame> onChoose,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(l.arcadeIntro, style: Theme.of(context).textTheme.bodyLarge),
        SizedBox(height: wide ? 10 : 16),
        Expanded(
          child: LayoutBuilder(
            builder: (context, box) {
              const gap = 12.0;
              final columns = wide || box.maxWidth >= 650 ? 3 : 2;
              final width = (box.maxWidth - gap * (columns - 1)) / columns;
              final height = wide
                  ? ((box.maxHeight - gap) / 2).clamp(82.0, 300.0)
                  : (width * .69).clamp(84.0, 216.0) + 52;
              return GridView.count(
                crossAxisCount: columns,
                crossAxisSpacing: gap,
                mainAxisSpacing: gap,
                mainAxisExtent: height,
                children: [
                  for (final game in ArcadeGame.values)
                    Material(
                      color: const Color(0xff202b48),
                      borderRadius: BorderRadius.circular(18),
                      clipBehavior: Clip.antiAlias,
                      child: InkWell(
                        onTap: () => onChoose(game),
                        child: Column(
                          children: [
                            Expanded(
                              child: Ink(
                                decoration: game.backdrop,
                                child: Center(
                                  child: Icon(
                                    game.icon,
                                    size: math.min(54, height * .38),
                                    color: game.color,
                                  ),
                                ),
                              ),
                            ),
                            SizedBox(
                              height: wide ? 36 : 52,
                              child: Padding(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 8,
                                  vertical: 4,
                                ),
                                child: FittedBox(
                                  fit: BoxFit.scaleDown,
                                  child: Text(
                                    game.title(l),
                                    style: TextStyle(
                                      color: game.color,
                                      fontFamily: HlFont.display,
                                      fontSize: 17,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                ],
              );
            },
          ),
        ),
      ],
    );
  }
}
