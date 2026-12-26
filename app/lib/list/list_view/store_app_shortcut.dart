import 'dart:async';

import 'package:family_groceries/analytics/analytics.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/word_wrap.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/list/list_cubit.dart';
import 'package:family_groceries/list/model.dart';
import 'package:family_groceries/list/retailer.dart';
import 'package:family_groceries/list/store_app.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

typedef StoreAppShortcutBuilder = Widget Function(
  VoidCallback open,
  Widget? failure,
);

/// Both list shortcuts retry in place. A failed launch must leave the
/// last tick's Undo available. Keep all destinations in [openStoreApp].
Widget storeAppShortcut(
  BuildContext context, {
  required Store store,
  required RetailerApp app,
  required StoreAppSource source,
  required StoreAppShortcutBuilder builder,
}) {
  Future<StoreAppOutcome?> open() {
    if (source == StoreAppSource.header) {
      context.read<ListCubit>().closeStoreAppTip();
    }
    return openStoreApp(
      store,
      opener: context.read<StoreAppOpener>(),
      analytics: context.read<Analytics?>(),
      source: source,
    );
  }

  if (activeMarketColors(context) == null) {
    return builder(() => unawaited(open()), null);
  }
  return _Shortcut(
    // Changing the selected app retires a pending result and its message.
    key: ValueKey((store.id, store.retailer?.key, app.android)),
    app: app,
    open: open,
    builder: builder,
  );
}

class const _Shortcut({
  required final RetailerApp app,
  required final Future<StoreAppOutcome?> Function() open,
  required final StoreAppShortcutBuilder builder,
  super.key,
}) extends StatefulWidget {
  @override
  State<_Shortcut> createState() => _ShortcutState();
}

class _ShortcutState() extends State<_Shortcut> {
  var _opening = false;
  var _failures = 0;

  Future<void> _open() async {
    if (!mounted || _opening) {
      return;
    }
    _opening = true;
    try {
      final result = await widget.open();
      if (mounted && (result == null || _failures > 0)) {
        setState(() => _failures = result == null ? _failures + 1 : 0);
      }
    } finally {
      _opening = false;
    }
  }

  @override
  Widget build(BuildContext context) => widget.builder(
    () => unawaited(_open()),
    _failures == 0
        ? null
        : Semantics(
            // The same failure after a retry is a new announcement.
            key: ValueKey(_failures),
            container: true,
            liveRegion: true,
            child: HlWordWrapText(
              AppLocalizations.of(context).storeAppOpenFailed(widget.app.name),
              style: MarketType.detail.copyWith(
                color: marketColors(context).error,
              ),
            ),
          ),
  );
}
