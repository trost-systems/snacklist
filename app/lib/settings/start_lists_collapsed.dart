import 'dart:async';

import 'package:family_groceries/core/device_cache.dart';
import 'package:family_groceries/core/notices.dart';
import 'package:family_groceries/design/market_selection.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

class const StartListsCollapsed({super.key}) extends StatefulWidget {
  @override
  State<StartListsCollapsed> createState() => _StartListsCollapsedState();
}

class _StartListsCollapsedState() extends State<StartListsCollapsed> {
  late final _cache = context.read<DeviceCache>();
  bool? _on;
  var _saving = false;

  @override
  void initState() {
    super.initState();
    unawaited(_load());
  }

  Future<void> _load() async {
    final on = await _cache.startListsCollapsed();
    if (mounted) {
      setState(() => _on = on);
    }
  }

  Future<void> _change(bool on) async {
    if (_saving) {
      return;
    }
    _saving = true;
    setState(() => _on = on);
    try {
      await _cache.saveStartListsCollapsed(on: on);
    } on Object {
      if (mounted) {
        setState(() => _on = !on);
        Notices.of(context).showSnackBar(
          SnackBar(
            content: Text(AppLocalizations.of(context).catalogSaveFailed),
          ),
        );
      }
    } finally {
      _saving = false;
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    return switch (_on) {
      null => const SizedBox.shrink(),
      final on => MarketPreferenceToggle(
        controlKey: const ValueKey('settings-start-collapsed'),
        section: t.settingsDisplay,
        label: t.startListsCollapsed,
        detail: t.startListsCollapsedDetail,
        value: on,
        onChanged: _change,
      ),
    };
  }
}
