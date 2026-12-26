import 'dart:async';

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/notices.dart';
import 'package:family_groceries/core/screen_reader.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/sticker.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/add_sheet/add_sheet_cubit.dart';
import 'package:family_groceries/list/chain_question.dart';
import 'package:family_groceries/list/list_cubit.dart';
import 'package:family_groceries/list/list_repository.dart';
import 'package:family_groceries/list/model.dart';
import 'package:family_groceries/list/retailer.dart';
import 'package:flutter/foundation.dart' show listEquals;
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

/// The card that asks about the household’s existing stores
/// and their chain (job 313, SS5), one store at a time with progress
/// („1 / 3“): only unlinked, unanswered stores whose exact match has an
/// app. Flag `open-store-app`; none offline or behind the add sheet.
/// In the Market preview it lives below the store controls.
class const ChainCard({
  final bool inStores = false,
  final Map<String, String> skipped = const {},
  super.key,
}) extends StatefulWidget {
  /// How long the stores stay unchanged before the questions are asked
  /// again: a reload or a burst of realtime events asks once.
  static const settle = Duration(milliseconds: 500);

  @override
  State<ChainCard> createState() => _ChainCardState();
}

class _ChainCardState() extends State<ChainCard> {
  var _questions = const <StoreQuestion>[];
  var _names = const <String, String>{};
  var _revision = 0;

  /// Stores answered while the card showed, for its progress.
  final _answered = <String>{};
  var _asked = false;
  Timer? _settle;

  @override
  void dispose() {
    _settle?.cancel();
    super.dispose();
  }

  void _askSoon() {
    _settle?.cancel();
    final revision = ++_revision;
    _settle = Timer(ChainCard.settle, () => unawaited(_ask(revision)));
  }

  Future<void> _ask(int revision) async {
    final cubit = context.read<ListCubit>();
    final names = {
      for (final store in cubit.state.catalog.stores) store.id: store.name,
    };
    final questions = await cubit.retailerQuestions();
    if (!mounted || revision != _revision) {
      return;
    }
    setState(() {
      _names = names;
      _questions = questions;
      if (questions.isEmpty) {
        _answered.clear();
      }
    });
  }

  Future<void> _answer(Store store, Retailer? chain) async {
    final storeId = store.id;
    final cubit = context.read<ListCubit>();
    final current = cubit.state.catalog.store(storeId);
    if (current == null ||
        current.name != store.name ||
        current.retailer != null ||
        current.retailerAnswered) {
      return;
    }
    setState(() => _answered.add(storeId));
    final saved = chain == null
        ? await cubit.declineStore(storeId)
        : await cubit.linkStore(storeId, chain);
    if (!mounted) {
      return;
    }
    if (saved && chain != null) {
      ScreenReader.of(context)
          .announce(AppLocalizations.of(context).migrateDone);
    }
    setState(() {
      if (saved) {
        _questions = [..._questions.where((q) => q.storeId != storeId)];
      } else {
        // A refresh may already have cleared the last pending answer.
        _answered.remove(storeId);
      }
    });
  }

  /// What a change to the stores can change about the questions.
  static List<Object?> _storesKey(ListState state) => [
    for (final s in state.catalog.stores) ...[
      s.id,
      s.name,
      s.retailer?.key,
      s.retailerAnswered,
    ],
  ];

  @override
  Widget build(BuildContext context) {
    final on = context.select<Flags?, bool>(
      (f) => f?.isOn(openStoreAppFlag) ?? false,
    );
    final offline = context.select<ListCubit, bool>(
      (c) => c.state.connection == ConnectionStatus.offline,
    );
    final behindSheet = context.select<AddSheetCubit?, bool>(
      (c) => c?.state.open ?? false,
    );
    if (on && !_asked) {
      _asked = true;
      _askSoon();
    }
    final catalog = context.select<ListCubit, Catalog>((c) => c.state.catalog);
    final open = [
      for (final q in _questions)
        if (catalog.store(q.storeId) case final store?
            when store.retailer == null &&
                !store.retailerAnswered &&
                widget.skipped[store.id] != store.name &&
                _names[store.id] == store.name)
          (store, q.chains),
    ];
    final listener = BlocListener<ListCubit, ListState>(
      listenWhen: (before, after) =>
          on &&
          (!listEquals(_storesKey(before), _storesKey(after)) ||
              (before.connection != ConnectionStatus.online &&
                  after.connection == ConnectionStatus.online)),
      listener: (context, state) => _askSoon(),
      child: switch (open) {
        [(final store, final chains), ...]
            when on && !offline && !behindSheet =>
          _Card(
            key: ValueKey('chain-card-${store.id}'),
            store: store,
            chains: chains,
            index: _answered.length + 1,
            total: _answered.length + open.length,
            onAnswer: (chain) => unawaited(_answer(store, chain)),
            colors: widget.inStores ? marketColors(context) : null,
          ),
        _ => const SizedBox.shrink(),
      },
    );
    return listener;
  }
}

class const _Card({
  required final Store store,
  required final MarketColors? colors,
  required final List<Retailer> chains,
  required final int index,
  required final int total,
  required final ValueChanged<Retailer?> onAnswer,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final c = colors;
    final progress = Semantics(
      container: true,
      label: l10n.chainCardProgressLabel(index, total),
      excludeSemantics: true,
      child: Text(
        l10n.chainCardProgress(index, total),
        key: const ValueKey('chain-card-progress'),
        style: TextStyle(
          fontSize: 13,
          fontWeight: FontWeight.w600,
          color:
              c?.detail ??
              SnacklistColors.of(Theme.of(context).brightness).textMuted,
          fontFeatures: const [FontFeature.tabularFigures()],
        ),
      ),
    );
    final question = Semantics(
      container: true,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: HlSpace.s1,
        children: [
          if (c == null || total > 1) progress,
          ChainQuestion(
            storeName: store.name,
            chains: chains,
            existing: true,
            onAnswer: onAnswer,
            colors: c,
          ),
        ],
      ),
    );
    if (c != null) {
      final section = Padding(
        padding: const EdgeInsets.symmetric(horizontal: HlSpace.s2),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: HlSpace.s3,
          children: [
            Divider(color: c.boundary, height: 1),
            question,
          ],
        ),
      );
      // Saving a plain name can open a match dialog before the lookup
      // finishes. Keep its question out of the page behind the dialog.
      final popups = Popups.maybeOf(context);
      if (popups == null) {
        return section;
      }
      return ListenableBuilder(
        listenable: popups,
        builder: (_, _) => popups.open ? const SizedBox.shrink() : section,
      );
    }
    return Padding(
      padding: const EdgeInsets.symmetric(
        horizontal: HlSpace.s3,
        vertical: HlSpace.s2,
      ),
      child: HlSticker(
        depth: StickerDepth.s,
        child: Padding(
          padding: const EdgeInsets.all(HlSpace.s3),
          child: question,
        ),
      ),
    );
  }
}
