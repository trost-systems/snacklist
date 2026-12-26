import 'package:family_groceries/core/pop_if_current.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/design/market_menu.dart';
import 'package:family_groceries/design/section_label.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/design/word_wrap.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/settings/access_repository.dart';
import 'package:material_ui/material_ui.dart';

/// What a connected app may do, in plain words, and the way to disconnect
/// it. The scopes' own names ("Deine Anmeldung bestätigen") said little.
class const AppPermissions({
  required final ConnectedApp app,
  required final bool paused,
  required final bool listsStores,
  required final Future<bool> Function(BuildContext, ConnectedApp) onDisconnect,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final c = activeMarketColors(context);
    final muted = c == null
        ? theme.textTheme.bodyMedium?.copyWith(
            color: theme.colorScheme.onSurfaceVariant,
          )
        : MarketType.detail.copyWith(color: c.detail);
    Widget heading(String text) => c == null
        ? HlSectionLabel(
            text,
            padding: const EdgeInsets.only(top: 24, bottom: 8),
          )
        : MarketSectionTitle(text, inset: false);
    Future<void> disconnect() async {
      if (await onDisconnect(context, app) && context.mounted) {
        popIfCurrent(context);
      }
    }

    final lastUsed = app.lastUsedAt;
    final metadata = <Widget>[
      for (final line in [
        ?switch (app.device) {
          final device? => l10n.appDevice(device),
          null => null,
        },
        l10n.connectedOn(app.grantedAt),
        if (lastUsed == null)
          l10n.notActiveYet
        else
          l10n.lastActiveOn(lastUsed),
      ])
        Text(line, style: muted),
    ];
    final access = app.listAccess;
    final unknown =
        access != 'all' && access != 'create' && access != 'selected';
    final can = [
      if (app.grantedLists == null && !unknown)
        l10n.consentListAccess(app.name, listsStores ? 'on' : 'off')
      else if ((app.grantedLists?.isNotEmpty ?? false) ||
          access == 'all' ||
          access == 'create')
        if (listsStores) ...[
          l10n.agentItems,
          l10n.agentManage,
          l10n.agentRecipient(app.name),
        ] else
          l10n.flatAgentDetails('off', app.name),
      for (final scope in app.scopes)
        ?switch (scope) {
          'email' => l10n.appCanEmail,
          'profile' => l10n.appCanProfile,
          'phone' => l10n.appCanPhone,
          'offline_access' => l10n.appCanStay,
          _ => null,
        },
    ];
    return SafeArea(
      child: SingleChildScrollView(
        key: const ValueKey('app-details'),
        padding: EdgeInsets.fromLTRB(24, c == null ? 0 : HlSpace.s4, 24, 16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (c == null)
              Text(app.name, style: theme.textTheme.titleLarge)
            else
              Semantics(
                header: true,
                child: HlWordWrapText(
                  app.name,
                  style: MarketType.sheet.copyWith(color: c.text),
                ),
              ),
            const SizedBox(height: 4),
            if (c == null) ...metadata,
            if (paused)
              Padding(
                padding: const EdgeInsets.only(top: 4),
                child: Text(
                  l10n.integrationPaused,
                  style: theme.textTheme.bodyMedium?.copyWith(
                    color: theme.colorScheme.primary,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            if (unknown) ...[
              const SizedBox(height: HlSpace.s4),
              Text(l10n.agentUnknown),
            ],
            if (app.grantedLists case final lists?) ...[
              heading(switch (access) {
                'all' => l10n.agentAll,
                'create' => l10n.agentCreate,
                'selected' => l10n.agentSelected,
                _ => l10n.listsTitle,
              }),
              if (!unknown) ...[
                Text(switch (access) {
                  'all' when !listsStores => l10n.agentReviewAll,
                  'create' when !listsStores => l10n.agentReviewCreate,
                  'selected' when !listsStores && lists.isNotEmpty =>
                    l10n.agentReviewOnly,
                  'all' => l10n.agentAllHelp,
                  'create' => l10n.agentCreateHelp,
                  _ => lists.isEmpty ? l10n.flatAgentEmpty : l10n.agentOnlyHelp,
                }, style: muted),
                if (lists.isNotEmpty) const SizedBox(height: HlSpace.s3),
              ],
              for (final name in lists)
                if (c == null)
                  Text(name)
                else
                  Padding(
                    padding: const EdgeInsets.only(bottom: HlSpace.s2),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      spacing: HlSpace.s2,
                      children: [
                        Icon(
                          Icons.checklist_rounded,
                          color: c.detail,
                          size: 20,
                        ),
                        Expanded(
                          child: HlWordWrapText(
                            name,
                            style: MarketType.row.copyWith(color: c.text),
                          ),
                        ),
                      ],
                    ),
                  ),
            ],
            heading(l10n.appCanTitle(app.name)),
            for (final sentence in can)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 4),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Icon(
                      Icons.check,
                      size: 20,
                      color:
                          c?.success ??
                          SnacklistColors.of(theme.brightness).brand,
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Text(
                        sentence,
                        style: c == null
                            ? null
                            : MarketType.body.copyWith(color: c.text),
                      ),
                    ),
                  ],
                ),
              ),
            if (c != null) ...[heading(l10n.agentWhenConnected), ...metadata],
            const SizedBox(height: 24),
            if (app.grantedLists != null &&
                (unknown ||
                    access != 'selected' ||
                    app.grantedLists!.isNotEmpty)) ...[
              Text(l10n.agentReconnect, style: muted),
              const SizedBox(height: HlSpace.s3),
            ],
            if (c != null)
              MarketButton(
                key: const ValueKey('app-details-disconnect'),
                colors: c,
                role: MarketRole.destructive,
                label: l10n.disconnectApp(app.name),
                onPressed: disconnect,
              )
            else
              OutlinedButton.icon(
                key: const ValueKey('app-details-disconnect'),
                style: OutlinedButton.styleFrom(
                  foregroundColor: theme.colorScheme.error,
                ),
                icon: const Icon(Icons.link_off),
                label: Text(l10n.disconnectApp(app.name)),
                onPressed: disconnect,
              ),
          ],
        ),
      ),
    );
  }
}
