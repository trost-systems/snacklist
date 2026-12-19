import 'dart:async';

import 'package:family_groceries/core/network.dart';
import 'package:family_groceries/design/tokens.g.dart';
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
    }
  }

  @override
  void dispose() {
    _lifecycle.dispose();
    unawaited(_network?.cancel());
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return Stack(
      fit: StackFit.expand,
      children: [
        ExcludeFocus(
          excluding: _blocked,
          child: Offstage(offstage: _blocked, child: widget.child),
        ),
        if (_blocked)
          Scaffold(
            key: const ValueKey('update-required'),
            body: SafeArea(
              child: Center(
                child: SingleChildScrollView(
                  padding: const EdgeInsets.all(HlSpace.s5),
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 400),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      spacing: HlSpace.s4,
                      children: [
                        Align(
                          alignment: AlignmentDirectional.centerStart,
                          child: Icon(
                            Icons.system_update_outlined,
                            size: 44,
                            color: Theme.of(context).colorScheme.primary,
                          ),
                        ),
                        Semantics(
                          header: true,
                          child: Text(
                            l10n.updateRequiredTitle,
                            style: HlType.headlineL,
                          ),
                        ),
                        Text(l10n.updateRequiredBody, style: HlType.bodyL),
                        FilledButton(
                          key: const ValueKey('update-store'),
                          onPressed: () => unawaited(_open()),
                          child: Text(l10n.updateStoreAction),
                        ),
                        if (_failed)
                          Semantics(
                            liveRegion: true,
                            child: Text(l10n.lifetimeStoreOffline),
                          ),
                        OutlinedButton(
                          onPressed: () => _check(StoreUpdateTrigger.retry),
                          child: Text(l10n.retry),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),
      ],
    );
  }
}
