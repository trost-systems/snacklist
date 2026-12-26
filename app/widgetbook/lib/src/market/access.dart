import 'dart:async';

import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/design/market_confirm.dart';
import 'package:family_groceries/design/market_menu.dart';
import 'package:family_groceries/design/market_setup.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/oauth/list_permission_page.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:family_groceries/settings/access_repository.dart';
import 'package:family_groceries/settings/app_permissions.dart';
import 'package:family_groceries/settings/market_access.dart';
import 'package:material_ui/material_ui.dart';
import 'package:snacklist_widgetbook/src/market/app_art.dart';

/// Exercise the real chooser and permission sheet with an in-memory receipt.
/// There is no client, session, sign-in or network request in this story.
class const MarketAccessStudy({required final MarketPalette palette, super.key})
    extends StatefulWidget {
  @override
  State<MarketAccessStudy> createState() => _MarketAccessStudyState();
}

class _MarketAccessStudyState() extends State<MarketAccessStudy> {
  final _art = MarketAppArt();
  var _choosing = true;
  ListGrant? _grant;

  void _finish(ListGrant? grant) => setState(() {
    _grant = grant;
    _choosing = false;
  });

  Future<bool> _disconnect(BuildContext context, ConnectedApp app) async {
    final t = AppLocalizations.of(context);
    final c = marketColors(context);
    final yes = await showDialog<bool>(
      context: context,
      builder: (_) => MarketConfirm(
        colors: c,
        question: t.disconnectTitle(app.name),
        explanation: t.agentDisconnectBody,
        confirm: t.disconnect,
        cancel: t.cancel,
        destructive: true,
      ),
    );
    if (!mounted || yes != true) {
      return false;
    }
    _finish(null);
    return true;
  }

  void _details(BuildContext context, ConnectedApp app) {
    final lang = Localizations.localeOf(context);
    showModalBottomSheet<void>(
      context: context,
      useRootNavigator: true,
      useSafeArea: true,
      isScrollControlled: true,
      showDragHandle: false,
      backgroundColor: marketColors(context).paper,
      builder: (context) => Localizations.override(
        context: context,
        locale: lang,
        child: DefaultAssetBundle(
          bundle: _art,
          child: MarketAppSheet(
            palette: widget.palette,
            child: AppPermissions(
              app: app,
              paused: false,
              listsStores: true,
              onDisconnect: _disconnect,
            ),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) => DefaultAssetBundle(
    bundle: _art,
    child: MarketSurface(
      palette: widget.palette,
      child: Builder(builder: _page),
    ),
  );

  Widget _page(BuildContext context) {
    final t = AppLocalizations.of(context);
    final de = Localizations.localeOf(context).languageCode == 'de';
    final names = {
      'home': de ? 'Einkauf' : 'Groceries',
      'trip': de ? 'Ausflug' : 'Cabin trip',
      'gifts': de ? 'Geschenke' : 'Gifts',
    };
    final assistant = de ? 'Küchenhilfe' : 'Kitchen assistant';
    const scopes = ['email', 'offline_access'];
    if (_choosing) {
      return ListPermissionPage(
        client: assistant,
        uri: 'https://assistant.example',
        email: 'alex@example.test',
        lists: [
          for (final entry in names.entries)
            Household(
              id: entry.key,
              name: entry.value,
              listId: entry.key,
              isDefault: entry.key == 'home',
              memberCount: entry.key == 'trip' ? 3 : 1,
            ),
        ],
        scopes: scopes,
        deciding: false,
        onAllow: _finish,
        onDeny: () => _finish(null),
      );
    }
    final grant = _grant;
    final app = grant == null
        ? null
        : ConnectedApp(
            clientId: 'demo',
            name: assistant,
            grantedAt: DateTime.utc(2026, 12, 21, 12),
            scopes: scopes,
            grantedLists: [for (final id in grant.ids) ?names[id]],
            listAccess: grant.access.name,
          );
    return MarketSetupPage(
      title: t.accessTitle,
      palette: widget.palette,
      body: ListView(
        children: [
          MarketSectionTitle(t.connectedApps),
          if (app == null)
            Padding(
              padding: const EdgeInsets.all(HlSpace.s5),
              child: Text(t.noConnectedApps),
            )
          else
            MarketAppRow(
              app: app,
              paused: false,
              showOrigin: false,
              review: () => _details(context, app),
              disconnect: () => unawaited(_disconnect(context, app)),
            ),
          Padding(
            padding: const EdgeInsets.all(HlSpace.s4),
            child: MarketButton(
              key: const ValueKey('access-study-reset'),
              colors: marketColors(context),
              label: de ? 'Beispiel neu starten' : 'Restart example',
              role: MarketRole.secondary,
              onPressed: () => setState(() => _choosing = true),
            ),
          ),
        ],
      ),
    );
  }
}
