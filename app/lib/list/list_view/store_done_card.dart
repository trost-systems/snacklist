import 'dart:async';

import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/screen_reader.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_menu.dart';
import 'package:family_groceries/design/motion.dart';
import 'package:family_groceries/design/sticker.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/design/word_wrap.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/add_sheet/add_sheet_cubit.dart';
import 'package:family_groceries/list/list_cubit.dart';
import 'package:family_groceries/list/list_view/store_app_shortcut.dart';
import 'package:family_groceries/list/model.dart';
import 'package:family_groceries/list/retailer.dart';
import 'package:family_groceries/list/store_app.dart';
import 'package:family_groceries/list/store_done.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

/// The card at the list's top after the user ticked a linked store's last
/// open item (job 399, SC1): the store's header and its app key are gone,
/// the card brings the key back ([storeDoneCard] says when). Flag
/// `open-store-app`; none behind the add sheet.
class const StoreDoneCard({super.key}) extends StatefulWidget {
  @override
  State<StoreDoneCard> createState() => _StoreDoneCardState();
}

class _StoreDoneCardState() extends State<StoreDoneCard> {
  Timer? _expiry;
  StoreDone? _timed;

  /// The store whose card shows, so a screen reader hears of one once as it
  /// comes: not on a rebuild, nor when the server's answer to the tick moves
  /// the card's time (job 474, review 1). Null before the first build, which
  /// shows a card from before (a restart) without a word.
  String? _shown;
  var _built = false;

  /// Says a card that just came, „Lidl ist erledigt. Lidl Plus öffnen“, and
  /// sends the focus to it: after the tick it would otherwise go back to
  /// the top of the screen (job 474). Behind the add sheet it is said once it
  /// shows.
  void _tell(StoreDone? done, {required bool hidden}) {
    final app = done?.store.app;
    if (done == null || app == null) {
      _shown = null;
    } else if (!hidden) {
      if (_built && done.store.id != _shown) {
        final l10n = AppLocalizations.of(context);
        ScreenReader.of(context)
          ..announce(l10n.storeDoneTitle(done.store.name))
          ..announce(l10n.storeAppOpen(app.name))
          ..moveFocus(const [storeDoneSemanticsId]);
      }
      _shown = done.store.id;
    }
    _built = true;
  }

  late final AppLifecycleListener _lifecycle;

  @override
  void initState() {
    super.initState();
    _lifecycle = AppLifecycleListener(
      onStateChange: (state) {
        if (state
            case AppLifecycleState.paused ||
                AppLifecycleState.hidden ||
                AppLifecycleState.detached) {
          if (mounted) {
            setState(() {});
          }
        }
      },
    );
  }

  @override
  void dispose() {
    _lifecycle.dispose();
    _expiry?.cancel();
    super.dispose();
  }

  /// Builds again when [done]'s card has run out.
  void _expireAt(StoreDone? done, DateTime now) {
    if (done == _timed) {
      return;
    }
    _timed = done;
    _expiry?.cancel();
    _expiry = done == null
        ? null
        : Timer(done.at.add(storeDoneShowFor).difference(now), () {
            if (mounted) {
              setState(() {});
            }
          });
  }

  @override
  Widget build(BuildContext context) {
    final on = context.select<Flags?, bool>(
      (f) => f?.isOn(openStoreAppFlag) ?? false,
    );
    final behindSheet = context.select<AddSheetCubit?, bool>(
      (c) => c?.state.open ?? false,
    );
    final cubit = context.watch<ListCubit>();
    final done = on ? cubit.storeDone() : null;
    _expireAt(done, cubit.now);
    final shown = behindSheet ? null : done;
    _tell(done, hidden: behindSheet);
    // A changed store must never leave the old and new Market actions
    // on screen together. Keep the existing cross-fade elsewhere.
    final switcher = HlFadeSwitch(
      alignment: Alignment.topCenter,
      fadeInOnly: activeMarketColors(context) != null,
      child: switch ((shown, shown?.store.app)) {
        (final done?, final app?) => Padding(
          key: ValueKey('store-done-${done.store.id}'),
          padding: const EdgeInsets.symmetric(
            horizontal: HlSpace.s3,
            vertical: HlSpace.s2,
          ),
          child: storeAppShortcut(
            context,
            store: done.store,
            app: app,
            source: StoreAppSource.card,
            builder: (open, failure) => StoreDoneView(
              store: done.store,
              app: app,
              onOpen: open,
              failure: failure,
              onDismiss: () => cubit.dismissStoreDone(done),
            ),
          ),
        ),
        _ => const SizedBox(width: double.infinity),
      },
    );
    final resize = hlMotion(context, HlDuration.medium);
    // A zero-length AnimatedSize finishes inside its own layout and asserts
    // when the card changes height with reduced motion.
    return resize == Duration.zero
        ? switcher
        : AnimatedSize(
            duration: resize,
            curve: HlEasing.standard,
            alignment: Alignment.topCenter,
            child: switcher,
          );
  }
}

/// The card's `Semantics.identifier`, where the focus goes as it comes.
const storeDoneSemanticsId = 'store-done';

/// The card names the completed store. Market also shows the name of the
/// selected app on the button. Only that button and the X are tappable.
class const StoreDoneView({
  required final Store store,
  required final RetailerApp app,
  required final VoidCallback onOpen,
  required final VoidCallback onDismiss,
  final Widget? failure,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    if (activeMarketColors(context) case final c?) {
      // Put both controls above a long name at large type. The Undo
      // notice can cover the lower part of the list after the last tick.
      final compact = MarketSign.compact(context);
      final title = HlWordWrapText(
        l10n.storeDoneTitle(store.name),
        key: const ValueKey('store-done-title'),
        style: (compact ? MarketType.detail : MarketType.section).copyWith(
          color: c.text,
        ),
      );
      final action = MarketAction(
        key: const ValueKey('store-done-open'),
        label: failure == null ? l10n.storeAppOpen(app.name) : l10n.marketRetry,
        semanticsLabel: failure == null
            ? null
            : '${l10n.marketRetry} · ${l10n.storeAppOpen(app.name)}',
        onPressed: onOpen,
      );
      final close = IconButton(
        key: const ValueKey('store-done-close'),
        style: marketMenuIcon(c, quiet: true),
        onPressed: onDismiss,
        tooltip: l10n.close,
        icon: const Icon(Icons.close),
      );
      final heading = Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: HlSpace.s1,
        children: compact ? [?failure, title] : [title, ?failure],
      );
      return Semantics(
        container: true,
        identifier: storeDoneSemanticsId,
        child: DecoratedBox(
          decoration: BoxDecoration(
            color: c.field,
            border: Border.all(color: c.boundary),
            borderRadius: marketCorners(MarketTokens.round, MarketTokens.tight),
          ),
          child: Padding(
            padding: EdgeInsetsDirectional.fromSTEB(
              HlSpace.s3,
              compact ? HlSpace.s2 : HlSpace.s1,
              0,
              HlSpace.s3,
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              spacing: compact ? HlSpace.s1 : 0,
              children: [
                Row(
                  crossAxisAlignment: compact || failure != null
                      ? CrossAxisAlignment.start
                      : CrossAxisAlignment.center,
                  children: [
                    Expanded(child: compact ? action : heading),
                    close,
                  ],
                ),
                Padding(
                  padding: const EdgeInsetsDirectional.only(end: HlSpace.s3),
                  child: compact ? heading : action,
                ),
              ],
            ),
          ),
        ),
      );
    }
    final t = SnacklistColors.of(Theme.of(context).brightness);
    return Semantics(
      container: true,
      identifier: storeDoneSemanticsId,
      child: HlSticker(
        depth: StickerDepth.flat,
        child: Padding(
          padding: const EdgeInsetsDirectional.only(
            start: HlSpace.s3,
            top: HlSpace.s1,
            bottom: HlSpace.s1,
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            spacing: HlSpace.s3,
            children: [
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.symmetric(vertical: HlSpace.s3),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    spacing: HlSpace.s2,
                    children: [
                      Text(
                        l10n.storeDoneTitle(store.name),
                        key: const ValueKey('store-done-title'),
                        style: TextStyle(
                          fontSize: 14,
                          height: 1.3,
                          fontWeight: FontWeight.w700,
                          color: t.text,
                        ),
                      ),
                      FilledButton(
                        key: const ValueKey('store-done-open'),
                        onPressed: onOpen,
                        child: Text(
                          l10n.storeDoneOpen,
                          semanticsLabel: l10n.storeAppOpen(app.name),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              IconButton(
                key: const ValueKey('store-done-close'),
                onPressed: onDismiss,
                tooltip: l10n.close,
                constraints: const BoxConstraints.tightFor(
                  width: 48,
                  height: 48,
                ),
                icon: Icon(Icons.close, size: 20, color: t.textMuted),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
