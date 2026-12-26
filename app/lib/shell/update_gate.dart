import 'dart:async';

import 'package:family_groceries/core/market_preference.dart';
import 'package:family_groceries/core/network.dart';
import 'package:family_groceries/design/focus_ring.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_setup.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/design/word_wrap.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/more/store_updates.dart';
import 'package:material_ui/material_ui.dart';

/// Keep the router and sync services alive while covering the UI. No
/// sign-out, database reset or replacement of a list's local state.
class const UpdateGate({
  required final StoreUpdates updates,
  required final NetworkWatch? network,
  required final Widget child,
  super.key,
}) extends StatefulWidget {
  @override
  State<UpdateGate> createState() => _UpdateGateState();
}

class _UpdateGateState() extends State<UpdateGate> {
  late final AppLifecycleListener _lifecycle;
  StreamSubscription<Network>? _network;
  final _actions = GlobalKey();
  var _blocked = false;
  var _failed = false;
  var _generation = 0;
  Network? _link;

  @override
  void initState() {
    super.initState();
    _lifecycle = AppLifecycleListener(onResume: _check);
    _network = widget.network?.watch().listen((status) {
      final previous = _link;
      _link = status;
      if (status == Network.down) {
        ++_generation;
        if (_blocked) {
          setState(() => _blocked = false);
        }
      } else if (previous == Network.down) {
        _check();
      }
    });
    _check();
  }

  void _check([StoreUpdateTrigger trigger = StoreUpdateTrigger.automatic]) {
    if (_link != Network.down) {
      unawaited(_refresh(++_generation, trigger));
    }
  }

  Future<void> _refresh(int epoch, StoreUpdateTrigger trigger) async {
    final block = await widget.updates.refresh(trigger);
    if (!mounted || epoch != _generation || _blocked == block) {
      return;
    }
    if (block) {
      FocusManager.instance.primaryFocus?.unfocus();
    }
    setState(() {
      _blocked = block;
      _failed = false;
    });
  }

  Future<void> _open() async {
    final opened = await widget.updates.launch();
    if (mounted) {
      setState(() => _failed = !opened);
      if (!opened) {
        // At large type the new message can be below the scroll fold.
        // Show it with the store action and retry, without stealing focus.
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (_actions.currentContext case final actions?) {
            Scrollable.ensureVisible(actions, alignment: .5);
          }
        });
      }
    }
  }

  @override
  void dispose() {
    _lifecycle.dispose();
    unawaited(_network?.cancel());
    super.dispose();
  }

  // The gate sits outside the Navigator. Keep a focus scope below the
  // app's shortcuts while the Navigator is offstage and when it returns.
  @override
  Widget build(BuildContext context) => FocusScope(
    child: Stack(
      fit: StackFit.expand,
      children: [
        ExcludeFocus(
          excluding: _blocked,
          child: Offstage(offstage: _blocked, child: widget.child),
        ),
        if (_blocked)
          FocusTraversalGroup(
            key: const ValueKey('update-required'),
            policy: ReadingOrderTraversalPolicy(
              requestFocusCallback: revealFocus,
            ),
            child: _required(context),
          ),
      ],
    ),
  );

  Widget _required(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final palette = MarketPreference.previewOf(context);
    final c = palette?.of(theme.brightness);
    final compact = MarketSign.compact(context);
    final reading = switch ((c, compact)) {
      (null, false) => HlType.bodyL,
      (null, true) => theme.textTheme.bodyMedium?.copyWith(
        height: HlType.caption.height,
      ),
      (final colors?, _) =>
        (compact ? MarketType.detail : MarketType.body).copyWith(
          color: colors.text,
        ),
    };
    final gap = compact ? HlSpace.s3 : HlSpace.s4;
    final body = SafeArea(
      top: c == null,
      child: Align(
        alignment: c == null ? Alignment.center : Alignment.topCenter,
        child: SingleChildScrollView(
          padding: EdgeInsets.all(compact ? HlSpace.s4 : HlSpace.s5),
          child: ConstrainedBox(
            constraints: BoxConstraints(
              maxWidth: c == null ? 400 : 520 - 2 * HlSpace.s5,
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              spacing: gap,
              children: [
                if (c == null) ...[
                  if (!compact)
                    Align(
                      alignment: AlignmentDirectional.centerStart,
                      child: Icon(
                        Icons.system_update_outlined,
                        size: 44,
                        color: theme.colorScheme.primary,
                      ),
                    ),
                  Semantics(
                    header: true,
                    child: Text(
                      l10n.updateRequiredTitle,
                      style: compact ? HlType.title : HlType.headlineL,
                    ),
                  ),
                ],
                HlWordWrapText(l10n.updateRequiredBody, style: reading),
                Column(
                  key: _actions,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  spacing: gap,
                  children: [
                    setupAction(
                      key: const ValueKey('update-store'),
                      label: l10n.updateStoreAction,
                      onPressed: () => unawaited(_open()),
                    ),
                    if (_failed)
                      Semantics(
                        liveRegion: true,
                        child: HlWordWrapText(
                          l10n.lifetimeStoreOffline,
                          style: c == null
                              ? theme.textTheme.bodyMedium?.copyWith(
                                  color: theme.colorScheme.error,
                                )
                              : MarketType.detail.copyWith(color: c.error),
                        ),
                      ),
                    OutlinedButton(
                      onPressed: () => _check(StoreUpdateTrigger.retry),
                      child: Text(l10n.retry),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
    return palette == null
        ? Scaffold(body: body)
        : MarketSetupPage(
            palette: palette,
            title: l10n.updateRequiredTitle,
            showCharacter: false,
            leading: compact
                ? null
                : SizedBox.square(
                    dimension: HlSize.target,
                    child: Icon(
                      Icons.system_update_outlined,
                      color: palette.of(theme.brightness).onCover,
                    ),
                  ),
            body: body,
          );
  }
}
