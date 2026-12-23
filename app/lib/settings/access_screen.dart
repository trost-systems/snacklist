import 'dart:async';

import 'package:family_groceries/analytics/analytics.dart';
import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/environment.dart';
import 'package:family_groceries/core/legal_links.dart';
import 'package:family_groceries/core/notices.dart';
import 'package:family_groceries/core/pop_if_current.dart';
import 'package:family_groceries/design/field_border.dart';
import 'package:family_groceries/design/focus_ring.dart';
import 'package:family_groceries/design/hex_radio.dart';
import 'package:family_groceries/design/section_label.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/purchases/entitlements.dart';
import 'package:family_groceries/purchases/premium_features_card.dart';
import 'package:family_groceries/purchases/purchase_cubit.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:family_groceries/settings/access_cubit.dart';
import 'package:family_groceries/settings/access_repository.dart';
import 'package:family_groceries/settings/chatgpt_listing.dart';
import 'package:family_groceries/settings/integration_lock.dart';
import 'package:family_groceries/shell/router.dart';
import 'package:family_groceries/siri/siri_channel.dart';
import 'package:family_groceries/siri/siri_phrases.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

/// Ways in from outside the app: the MCP endpoint, Siri, personal access
/// tokens, API keys and OAuth-connected apps (`/more/access`). A page of the More
/// tab, which gives it its frame.
class const AccessScreen({
  super.key,

  /// Overrides the Supabase repository for a household (null: the
  /// default), for tests.
  final AccessRepository Function(String? household)? repositories,

  /// Overrides the platform's Siri channel (iOS only), for tests.
  final SiriChannel? siri,

  /// Forces the assistants line in tests. Null follows [chatgptBrandLive].
  /// The line shows only when this and [showClaude] are both true.
  final bool? showChatGpt,

  /// Forces the Claude half of that line in tests. Null follows the server
  /// switch `claude_listing` once it has been read, and [claudeBrandLive]
  /// (off) until then and when the read fails.
  final bool? showClaude,

  /// Forces the Claude listing address in tests. Null follows
  /// [claudeListingUrl], which is empty until a public listing exists.
  final String? claudeUrl,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final siri =
        this.siri ??
        siriChannelFor(web: kIsWeb, platform: defaultTargetPlatform);
    // New tokens and API keys are bound to the household shown (job 169b):
    // a switch makes a new cubit for the new one.
    final household = context.select<SessionCubit?, String?>(
      (session) => switch (session?.state) {
        InHousehold(:final household) => household.id,
        _ => null,
      },
    );
    final independent = context.select<SessionCubit?, bool>(
      (session) => switch (session?.state) {
        InHousehold(:final independent) => independent,
        _ => false,
      },
    );
    return BlocProvider(
      key: ValueKey((household, independent)),
      create: (_) {
        final cubit = AccessCubit(
          repositories?.call(household) ??
              SupabaseAccessRepository(
                Supabase.instance.client,
                household: household,
                independent: independent,
              ),
          siri: siri,
        );
        unawaited(cubit.load());
        // Job 50: the server's lock switches, read again on every visit.
        unawaited(context.read<IntegrationLockCubit?>()?.refresh());
        return cubit;
      },
      child: _Access(
        independent: independent,
        onIphone: siri != null,
        showChatGpt: showChatGpt,
        showClaude: showClaude,
        claudeUrl: claudeUrl,
      ),
    );
  }
}

/// A user-made token named like the old Shortcut recipe's (`Siri` in
/// docs/SIRI_SHORTCUT.md), which native Siri replaces.
bool _isShortcutToken(AccessToken token) =>
    token.kind == AccessKind.pat &&
    RegExp(
      'siri|kurzbefehl|shortcut',
      caseSensitive: false,
    ).hasMatch(token.name);

final _apiDocs = Uri.parse(
  'https://github.com/trost-systems/family-groceries/blob/main/docs/API.md',
);

class const _Access({
  required final bool independent,
  required final bool onIphone,
  required final bool? showChatGpt,
  required final bool? showClaude,
  required final String? claudeUrl,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final state = context.watch<AccessCubit>().state;
    final tokens = switch (state.tokens) {
      SectionLoaded(:final value) => value,
      _ => const <AccessToken>[],
    };
    final siriTokens = [
      for (final t in tokens)
        if (t.kind == AccessKind.siri) t,
    ];
    final shortcutTokens = tokens.where(_isShortcutToken).toList();
    final apiKeys = [
      for (final t in tokens)
        if (t.kind == AccessKind.api) t,
    ];
    // No Flags above (a screen on its own, in tests): off.
    final apiOffered = context.select<Flags?, bool>(
      (flags) => flags?.isOn(publicApiFlag) ?? false,
    );
    final apiUrl =
        context.select<Flags?, bool>(
          (flags) => flags?.isOn(apiSnacklistAppFlag) ?? false,
        )
        ? Environment.proxiedApiUrl
        : Environment.apiUrl;
    // Job 397: with the flag and the server switch on, MCP tokens and API
    // keys share one cap of 20, which the error texts say. The page itself
    // keeps the two sections (job 500).
    final unified =
        context.select<Flags?, bool>(
          (flags) => flags?.isOn(unifiedKeysFlag) ?? false,
        ) &&
        (state.unified ?? false);
    final access = _accessOf(context);
    final paused = access is IntegrationsLocked;
    // The household new keys act in and the listed ones belong to (job 169b).
    final household = context.select<SessionCubit?, String?>(
      (session) => switch (session?.state) {
        InHousehold(:final household, :final households) =>
          household.pickerLabel(l10n, households),
        _ => null,
      },
    );
    final siri = [
      if (onIphone || siriTokens.isNotEmpty)
        HlSectionLabel(
          l10n.siriHeader,
          padding: const EdgeInsets.fromLTRB(16, 24, 16, 8),
        ),
      if (onIphone) _SiriCard(shortcutTokens: shortcutTokens),
      for (final token in siriTokens)
        _TokenTile(
          token: token,
          label: token.id == state.siriHere
              ? l10n.siriThisIphone
              : l10n.siriOtherIphone,
        ),
    ];
    final connections = <Widget>[
      ...siri,
      HlSectionLabel(
        l10n.connectedApps,
        padding: const EdgeInsets.fromLTRB(16, 24, 16, 8),
      ),
      ..._section(
        context,
        state.apps,
        empty: l10n.noConnectedApps,
        tile: (app) =>
            _AppTile(app: app, paused: paused && app.name != _alexaClientName),
      ),
    ];
    return Align(
      alignment: Alignment.topCenter,
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 640),
        child: ListView(
          key: const ValueKey('access-screen'),
          // Clear of the floating tab pill.
          padding: EdgeInsets.only(
            top: 8,
            bottom: 8 + MediaQuery.paddingOf(context).bottom,
          ),
          children: [
            if (access case IntegrationsLocked(:final offer))
              _PremiumCard(offer: offer),
            if (independent) ...[
              HlSectionLabel(
                l10n.agentConnect,
                padding: const EdgeInsets.fromLTRB(16, 24, 16, 8),
              ),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: Text(l10n.agentInstructions),
              ),
              ..._assistantEndpoint(
                context,
                showChatGpt: showChatGpt ?? chatgptBrandLive,
                showClaude:
                    showClaude ?? state.claudeListing ?? claudeBrandLive,
                claudeUrl: claudeUrl ?? claudeListingUrl,
              ),
              ...connections,
              HlSectionLabel(
                l10n.agentAdvanced,
                padding: const EdgeInsets.fromLTRB(16, 24, 16, 0),
              ),
            ],
            ..._mcpSection(
              context,
              independent: independent,
              state.tokens,
              household: household,
              paused: paused,
              unified: unified,
              showChatGpt: showChatGpt ?? chatgptBrandLive,
              showClaude: showClaude ?? state.claudeListing ?? claudeBrandLive,
              claudeUrl: claudeUrl ?? claudeListingUrl,
            ),
            if (apiOffered || apiKeys.isNotEmpty)
              ..._apiSection(
                context,
                independent: independent,
                apiKeys: apiKeys,
                url: apiUrl,
                offered: apiOffered,
                paused: paused,
                household: household,
                unified: unified,
              ),
            if (!independent) ...connections,
          ],
        ),
      ),
    );
  }

  /// Job 50: whether to show the lock. The app follows the server switch
  /// alone, so it explains every refusal the server makes (job 328 review
  /// 0). Without the app-wide cubit (a screen on its own), never.
  static IntegrationAccess _accessOf(BuildContext context) {
    final server = context.watch<IntegrationLockCubit?>()?.state;
    if (server == null) {
      return const IntegrationsOpen();
    }
    return integrationAccess(
      server: server,
      // Watched: a purchase by any member arrives over Realtime and hides
      // the card within one sync.
      entitlements: context.watch<Entitlements>(),
      noSale: context.read<PurchaseCubit>().state.noSale,
    );
  }

  static List<Widget> _section<T>(
    BuildContext context,
    Section<List<T>> section, {
    required String empty,
    required Widget Function(T value) tile,
  }) => switch (section) {
    SectionLoading() => const [_loading],
    SectionFailed(:final message) => [
      ListTile(title: Text(AppLocalizations.of(context).genericError(message))),
    ],
    SectionLoaded(value: []) => [ListTile(title: Text(empty))],
    SectionLoaded(:final value) => [for (final v in value) tile(v)],
  };
}

const _loading = Padding(
  padding: EdgeInsets.all(16),
  child: Center(child: CircularProgressIndicator()),
);

void _copy(BuildContext context, String text) {
  unawaited(Clipboard.setData(ClipboardData(text: text)));
  Notices.of(
    context,
  ).showSnackBar(SnackBar(content: Text(AppLocalizations.of(context).copied)));
}

String _errorText(
  AppLocalizations l10n,
  Object error,
  AccessKind kind, {
  required bool unified,
}) => switch ((error, kind)) {
  (AccessError(code: 'too_many_tokens'), _) when unified =>
    l10n.tooManyAccessKeys,
  (AccessError(code: 'session_required'), _) when unified =>
    l10n.accessKeySessionRequired,
  (AccessError(code: 'too_many_tokens'), AccessKind.api) => l10n.tooManyApiKeys,
  (AccessError(code: 'too_many_tokens'), _) => l10n.tooManyTokens,
  (AccessError(code: 'session_required'), AccessKind.api) =>
    l10n.apiKeySessionRequired,
  (AccessError(code: 'api_disabled'), AccessKind.api) => l10n.apiDisabled,
  (AccessError(:final code), _) => l10n.genericError(code),
  _ => l10n.genericError('$error'),
};

Future<bool> _confirm(
  BuildContext context, {
  required String title,
  required String body,
  required String action,
}) async {
  final l10n = AppLocalizations.of(context);
  final confirmed = await showDialog<bool>(
    context: context,
    builder: (dialog) => AlertDialog(
      title: Text(title),
      content: Text(body),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(dialog).pop(false),
          child: Text(l10n.cancel),
        ),
        FilledButton(
          onPressed: () => Navigator.of(dialog).pop(true),
          child: Text(action),
        ),
      ],
    ),
  );
  return confirmed ?? false;
}

/// Runs [action] on a credential of [kind], showing a failure as a snack
/// bar.
Future<void> _attempt(
  BuildContext context,
  Future<void> Function() action, {
  AccessKind kind = AccessKind.pat,
  bool unified = false,
}) async {
  final l10n = AppLocalizations.of(context);
  final messenger = Notices.of(context);
  try {
    await action();
  } on Object catch (e) {
    messenger.showSnackBar(
      SnackBar(content: Text(_errorText(l10n, e, kind, unified: unified))),
    );
  }
}

/// An MCP key. With the shared keys on ([unified]) the user picks what it may
/// do, read only by default: the server makes every `pat` key read-and-write
/// (`create_personal_access_token`, `authenticate_key`), so a read-only one
/// is an `api` key with `{read}`, which MCP takes and holds to its scopes
/// while `unified_keys` is on. It is then listed under API, by its kind.
Future<void> _createToken(
  BuildContext context, {
  required bool unified,
  required bool independent,
}) async {
  final cubit = context.read<AccessCubit>();
  final ApiScopes scopes;
  final String name;
  if (unified) {
    final picked = await showDialog<(String, ApiScopes)>(
      context: context,
      builder: (_) => _ApiKeyDialog(mcp: true, independent: independent),
    );
    if (picked == null) {
      return;
    }
    (name, scopes) = picked;
  } else {
    final named = await showDialog<String>(
      context: context,
      builder: (_) => const _NameDialog(),
    );
    if (named == null) {
      return;
    }
    (name, scopes) = (named, ApiScopes.readWrite);
  }
  if (!context.mounted) {
    return;
  }
  await _attempt(context, unified: unified, () async {
    final token = switch (scopes) {
      ApiScopes.readWrite => await cubit.create(name),
      ApiScopes.read => await cubit.createApi(name, scopes),
    };
    if (context.mounted) {
      context.read<Analytics?>()?.track('assistant_connected');
      await showDialog<void>(
        context: context,
        barrierDismissible: false,
        builder: (_) => _NewTokenDialog(token: token, kind: AccessKind.pat),
      );
    }
  });
}

Future<void> _createApiKey(
  BuildContext context, {
  required bool independent,
  required bool unified,
}) async {
  final cubit = context.read<AccessCubit>();
  final picked = await showDialog<(String, ApiScopes)>(
    context: context,
    builder: (_) => _ApiKeyDialog(independent: independent),
  );
  if (picked == null || !context.mounted) {
    return;
  }
  final (name, scopes) = picked;
  await _attempt(context, kind: AccessKind.api, unified: unified, () async {
    final token = await cubit.createApi(name, scopes);
    if (context.mounted) {
      context.read<Analytics?>()?.track('assistant_connected');
      await showDialog<void>(
        context: context,
        barrierDismissible: false,
        builder: (_) => _NewTokenDialog(token: token, kind: AccessKind.api),
      );
    }
  });
}

String _scopesLabel(AppLocalizations l10n, ApiScopes scopes) =>
    switch (scopes) {
      ApiScopes.read => l10n.apiScopeRead,
      ApiScopes.readWrite => l10n.apiScopeReadWrite,
    };

/// The list's category label, for a settings group: 11 px heavy caps,
/// 0.12 em tracking, muted, and a hairline rule after it.

class const _SiriCard({required final List<AccessToken> shortcutTokens})
    extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return Card(
      key: const ValueKey('siri-card'),
      margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(l10n.siriSayHint),
            const _SiriTip(),
            for (final token in shortcutTokens)
              Padding(
                key: const ValueKey('siri-legacy-hint'),
                padding: const EdgeInsets.only(top: 8),
                child: Text(l10n.siriOldShortcutHint(token.name)),
              ),
            Align(
              alignment: Alignment.centerRight,
              child: TextButton(
                key: const ValueKey('siri-phrases'),
                onPressed: () => showDialog<void>(
                  context: context,
                  builder: (_) => const _SiriPhrasesDialog(),
                ),
                child: Text(l10n.siriShowPhrases),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Apple's tip for the add shortcut: one tap opens Shortcuts.
/// Off iOS it takes no space. The view type matches `SiriTipChannel.viewType`.
class const _SiriTip() extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    if (kIsWeb || defaultTargetPlatform != TargetPlatform.iOS) {
      return const SizedBox.shrink();
    }
    return const SizedBox(
      key: ValueKey('siri-tip'),
      height: 180,
      width: double.infinity,
      child: UiKitView(viewType: siriTipViewType),
    );
  }
}

/// Both languages: Siri listens in the iPhone's, not the app's.
class const _SiriPhrasesDialog() extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final english = (l10n.siriPhrasesEnglish, siriPhrases.en);
    final german = (l10n.siriPhrasesGerman, siriPhrases.de);
    final languages = l10n.localeName == 'en'
        ? [english, german]
        : [german, english];
    return AlertDialog(
      title: Text(l10n.siriPhrasesTitle),
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            for (final (language, phrases) in languages) ...[
              Padding(
                padding: const EdgeInsets.only(top: 8, bottom: 4),
                child: Text(
                  language,
                  style: Theme.of(context).textTheme.titleSmall,
                ),
              ),
              for (final phrase in phrases) Text(l10n.siriPhrase(phrase)),
            ],
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: Text(l10n.close),
        ),
      ],
    );
  }
}

class const _TokenTile({
  required final AccessToken token,

  /// The token's name, or what a Siri credential is called.
  required final String label,

  /// The household is locked (job 50): the token stays, unused for now.
  final bool paused = false,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final lastUsed = token.lastUsedAt;
    return ListTile(
      key: token.kind == AccessKind.api ? const ValueKey('api-key-tile') : null,
      leading: Icon(switch (token.kind) {
        AccessKind.pat => Icons.key,
        AccessKind.siri => Icons.mic_none,
        AccessKind.api => Icons.api,
      }),
      title: Text(label),
      subtitle: _Subtitle(
        [
          l10n.tokenHint(token.hint),
          // An MCP token is always read-and-write.
          if (token.scopes case final scopes? when token.kind == AccessKind.api)
            _scopesLabel(l10n, scopes),
          l10n.createdOn(token.createdAt),
          if (lastUsed == null) l10n.neverUsed else l10n.lastUsedOn(lastUsed),
        ].join(' · '),
        paused: paused,
      ),
      trailing: IconButton(
        tooltip: l10n.revokeToken(label),
        icon: const Icon(Icons.delete_outline),
        onPressed: () => unawaited(_revoke(context)),
      ),
    );
  }

  Future<void> _revoke(BuildContext context) async {
    final l10n = AppLocalizations.of(context);
    final cubit = context.read<AccessCubit>();
    final (title, body) = switch (token.kind) {
      AccessKind.pat => (l10n.revokeTokenTitle, l10n.revokeTokenBody),
      AccessKind.siri => (l10n.revokeSiriTitle, l10n.revokeSiriBody),
      AccessKind.api => (l10n.revokeApiKeyTitle, l10n.revokeApiKeyBody),
    };
    final confirmed = await _confirm(
      context,
      title: title,
      body: body,
      action: l10n.revoke,
    );
    if (confirmed && context.mounted) {
      await _attempt(context, () => cubit.revoke(token.id));
    }
  }
}

/// The OAuth client Alexa links with (docs/ALEXA.md). Alexa stays free
/// (Legal Review N-27), so its connection never shows as paused. The grant
/// carries no redirect URIs, so its name is all the app can go by.
const _alexaClientName = 'Amazon Alexa';

List<Widget> _assistantEndpoint(
  BuildContext context, {
  required bool showClaude,
  required bool showChatGpt,
  required String claudeUrl,
}) {
  final l10n = AppLocalizations.of(context);
  return [
    ListTile(
      title: const SelectionArea(child: Text(Environment.mcpUrl)),
      subtitle: Text(l10n.accessKeysMcpBody),
      trailing: IconButton(
        tooltip: l10n.copy,
        icon: const Icon(Icons.copy),
        onPressed: () => _copy(context, Environment.mcpUrl),
      ),
    ),
    // The sentence names both brands, and there is no one-brand sentence,
    // so the line shows only when both rows are live. The Claude button
    // also stays hidden while its address is empty.
    if (showChatGpt && showClaude)
      Padding(
        key: const ValueKey('access-listing'),
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(l10n.accessAssistantsBody),
            Wrap(
              spacing: HlSpace.s2,
              children: [
                if (claudeUrl.isNotEmpty)
                  LegalLink(
                    url: Uri.parse(claudeUrl),
                    builder: (context, open) => TextButton(
                      key: const ValueKey('access-claude'),
                      onPressed: open,
                      child: Text(l10n.accessClaudeLink),
                    ),
                  ),
                LegalLink(
                  url: Uri.parse(chatgptListingUrl),
                  builder: (context, open) => TextButton(
                    key: const ValueKey('access-chatgpt'),
                    onPressed: open,
                    child: Text(l10n.accessChatGptLink),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
  ];
}

/// The MCP server's URL and the MCP tokens of [household], the one open
/// now. Rows of the page's list, so screen readers get the heading and each
/// row on their own.
List<Widget> _mcpSection(
  BuildContext context,
  Section<List<AccessToken>> tokens, {
  required bool independent,
  required String? household,
  required bool paused,
  required bool unified,
  required bool showChatGpt,
  required bool showClaude,
  required String claudeUrl,
}) {
  final l10n = AppLocalizations.of(context);
  return [
    HlSectionLabel(
      key: const ValueKey('mcp-section'),
      l10n.mcpServer,
      padding: const EdgeInsets.fromLTRB(16, 24, 16, 8),
    ),
    if (household != null) _HouseholdLine(household),
    if (!independent)
      ..._assistantEndpoint(
        context,
        showChatGpt: showChatGpt,
        showClaude: showClaude,
        claudeUrl: claudeUrl,
      ),
    ..._Access._section(
      context,
      switch (tokens) {
        SectionLoaded(:final value) => SectionLoaded([
          for (final t in value)
            if (t.kind == AccessKind.pat) t,
        ]),
        final other => other,
      },
      empty: l10n.noTokens,
      tile: (token) =>
          _TokenTile(token: token, label: token.name, paused: paused),
    ),
    Padding(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
      child: Align(
        alignment: Alignment.centerLeft,
        child: FilledButton.tonalIcon(
          key: const ValueKey('access-token-create'),
          icon: const Icon(Icons.add),
          label: Text(l10n.createToken),
          onPressed: () => unawaited(
            _createToken(context, unified: unified, independent: independent),
          ),
        ),
      ),
    ),
  ];
}

/// Job 73: the public REST API. Its keys are listed whenever there are
/// any, so they can always be revoked; the URL, the docs and new keys only
/// while the `public-api` flag is on.
List<Widget> _apiSection(
  BuildContext context, {
  required bool independent,
  required List<AccessToken> apiKeys,
  required String url,
  required bool offered,
  required bool paused,
  required String? household,
  required bool unified,
}) {
  final l10n = AppLocalizations.of(context);
  return [
    HlSectionLabel(
      key: const ValueKey('api-section'),
      l10n.apiHeader,
      padding: const EdgeInsets.fromLTRB(16, 24, 16, 8),
    ),
    if (household != null) _HouseholdLine(household),
    if (offered) ...[
      ListTile(
        key: const ValueKey('api-url'),
        title: SelectionArea(child: Text(url)),
        subtitle: Text(l10n.accessKeysApiBody),
        trailing: IconButton(
          tooltip: l10n.copy,
          icon: const Icon(Icons.copy),
          onPressed: () => _copy(context, url),
        ),
      ),
      Padding(
        padding: const EdgeInsets.symmetric(horizontal: 8),
        child: Align(
          alignment: Alignment.centerLeft,
          child: LegalLink(
            key: const ValueKey('api-docs'),
            url: _apiDocs,
            builder: (context, open) => TextButton.icon(
              icon: const Icon(Icons.open_in_new),
              onPressed: open,
              label: Text(l10n.apiDocs),
            ),
          ),
        ),
      ),
    ],
    for (final apiKey in apiKeys)
      _TokenTile(token: apiKey, label: apiKey.name, paused: paused),
    if (offered && apiKeys.isEmpty) ListTile(title: Text(l10n.noApiKeys)),
    if (offered)
      Padding(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
        child: Align(
          alignment: Alignment.centerLeft,
          child: FilledButton.tonalIcon(
            key: const ValueKey('api-create'),
            icon: const Icon(Icons.add),
            label: Text(l10n.createApiKey),
            onPressed: () => unawaited(
              _createApiKey(
                context,
                unified: unified,
                independent: independent,
              ),
            ),
          ),
        ),
      ),
  ];
}

/// The household a section's keys belong to, at its top (job 500).
class const _HouseholdLine(final String household) extends StatelessWidget {
  @override
  Widget build(BuildContext context) => Padding(
    key: const ValueKey('access-keys-household'),
    padding: const EdgeInsets.fromLTRB(16, 0, 16, 4),
    child: Row(
      spacing: 8,
      children: [
        Icon(
          Icons.home_outlined,
          size: MediaQuery.textScalerOf(context).scale(20),
        ),
        Expanded(
          child: Text(
            AppLocalizations.of(context).accessHousehold(household),
            style: Theme.of(context).textTheme.titleSmall,
          ),
        ),
      ],
    ),
  );
}

/// A connected app: where it was approved and when it was connected and
/// last active (job 80). A tap opens [_AppDetails].
class const _AppTile({
  required final ConnectedApp app,
  final bool paused = false,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final lastUsed = app.lastUsedAt;
    return FocusRingTile(
      key: ValueKey('app-${app.clientId}'),
      child: ListTile(
        leading: const Icon(Icons.smart_toy_outlined),
        title: Text(app.name),
        subtitle: _Subtitle(
          [
            ?app.device,
            l10n.connectedOn(app.grantedAt),
            if (lastUsed != null) l10n.lastActiveOn(lastUsed),
          ].join(' · '),
          paused: paused,
        ),
        onTap: () => showModalBottomSheet<void>(
          context: context,
          // Above the tab bar, like a dialog.
          useRootNavigator: true,
          showDragHandle: true,
          isScrollControlled: true,
          useSafeArea: true,
          builder: (_) => BlocProvider.value(
            value: context.read<AccessCubit>(),
            child: _AppDetails(
              app: app,
              paused: paused,
              listsStores: context.read<AccessCubit>().state.listsStores,
            ),
          ),
        ),
        trailing: IconButton(
          tooltip: l10n.disconnectApp(app.name),
          icon: const Icon(Icons.link_off),
          onPressed: () => unawaited(_disconnectApp(context, app)),
        ),
      ),
    );
  }
}

/// Asks, then disconnects [app]; true once it is gone.
Future<bool> _disconnectApp(BuildContext context, ConnectedApp app) async {
  final l10n = AppLocalizations.of(context);
  final cubit = context.read<AccessCubit>();
  final confirmed = await _confirm(
    context,
    title: l10n.disconnectTitle(app.name),
    body: l10n.disconnectBody,
    action: l10n.disconnect,
  );
  if (!confirmed || !context.mounted) {
    return false;
  }
  var done = false;
  await _attempt(context, () async {
    await cubit.disconnect(app.clientId);
    done = true;
  });
  return done;
}

/// What a connected app may do, in plain words, and the way to disconnect
/// it. The scopes' own names ("Deine Anmeldung bestätigen") said little.
class const _AppDetails({
  required final ConnectedApp app,
  required final bool paused,
  required final bool listsStores,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final muted = theme.textTheme.bodyMedium?.copyWith(
      color: theme.colorScheme.onSurfaceVariant,
    );
    final lastUsed = app.lastUsedAt;
    final can = [
      if (app.grantedLists == null)
        l10n.consentListAccess(app.name, listsStores ? 'on' : 'off')
      else if (app.grantedLists!.isNotEmpty)
        l10n.flatAgentDetails(listsStores ? 'on' : 'off', app.name),
      if (app.listAccess == 'all')
        l10n.agentAllHelp
      else if (app.listAccess == 'create')
        l10n.agentCreateHelp,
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
        padding: const EdgeInsets.fromLTRB(24, 0, 24, 16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(app.name, style: theme.textTheme.titleLarge),
            const SizedBox(height: 4),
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
            if (app.grantedLists case final lists?) ...[
              HlSectionLabel(
                l10n.listsTitle,
                padding: const EdgeInsets.only(top: 24, bottom: 8),
              ),
              if (lists.isEmpty) Text(l10n.flatAgentEmpty),
              for (final name in lists) Text(name),
            ],
            HlSectionLabel(
              l10n.appCanTitle(app.name),
              padding: const EdgeInsets.only(top: 24, bottom: 8),
            ),
            for (final sentence in can)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 4),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Icon(
                      Icons.check,
                      size: 20,
                      color: SnacklistColors.of(theme.brightness).brand,
                    ),
                    const SizedBox(width: 12),
                    Expanded(child: Text(sentence)),
                  ],
                ),
              ),
            const SizedBox(height: 24),
            OutlinedButton.icon(
              key: const ValueKey('app-details-disconnect'),
              style: OutlinedButton.styleFrom(
                foregroundColor: theme.colorScheme.error,
              ),
              icon: const Icon(Icons.link_off),
              label: Text(l10n.disconnectApp(app.name)),
              onPressed: () async {
                if (await _disconnectApp(context, app) && context.mounted) {
                  popIfCurrent(context);
                }
              },
            ),
          ],
        ),
      ),
    );
  }
}

/// A connection's details, below them "paused" while the household is
/// locked (job 50).
class const _Subtitle(final String details, {required final bool paused})
    extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    if (!paused) {
      return Text(details);
    }
    final theme = Theme.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(details),
        Text(
          AppLocalizations.of(context).integrationPaused,
          key: const ValueKey('access-paused'),
          style: theme.textTheme.bodyMedium?.copyWith(
            color: theme.colorScheme.primary,
            fontWeight: FontWeight.w600,
          ),
        ),
      ],
    );
  }
}

/// Job 50: AI assistants are part of Snacklist Premium (Siri and Alexa stay
/// free), for a household known to have none while the server enforces the
/// lock. Nothing is removed; [offer] says how to unlock it.
class const _PremiumCard({required final LockOffer offer})
    extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    return Padding(
      key: const ValueKey('integration-premium'),
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 4),
      child: PremiumFeaturesCard(
        title: l10n.integrationPremiumTitle,
        titleStyle: theme.textTheme.titleMedium,
        body: l10n.integrationPremiumBody,
        footer: switch (offer) {
          LockOffer.buy => FilledButton(
            key: const ValueKey('integration-buy'),
            onPressed: () => context.go(
              Uri(
                path: premiumPath,
                queryParameters: {'from': 'integrations'},
              ).toString(),
            ),
            child: Text(l10n.integrationPremiumBuy),
          ),
          LockOffer.soon => Text(
            l10n.integrationPremiumSoon,
            key: const ValueKey('integration-soon'),
            style: theme.textTheme.titleSmall,
          ),
          LockOffer.inTheApps => Text(
            l10n.premiumWeb,
            key: const ValueKey('integration-in-the-apps'),
          ),
        },
      ),
    );
  }
}

class const _NameDialog() extends StatefulWidget {
  @override
  State<_NameDialog> createState() => _NameDialogState();
}

class _NameDialogState() extends State<_NameDialog> {
  final _name = TextEditingController();

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  void _submit() => Navigator.of(context).pop(_name.text.trim());

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return AlertDialog(
      scrollable: true,
      title: Text(l10n.createToken),
      content: LabeledField(
        label: l10n.tokenName,
        field: TextField(
          autofillHints: null,
          controller: _name,
          autofocus: true,
          maxLength: 60,
          decoration: InputDecoration(hintText: l10n.tokenNameHint),
          onSubmitted: (_) => _submit(),
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: Text(l10n.cancel),
        ),
        FilledButton(onPressed: _submit, child: Text(l10n.create)),
      ],
    );
  }
}

/// A new key's name and what it may do; pops both. [mcp]: an MCP-Server
/// key, titled and hinted as one.
class const _ApiKeyDialog({
  required final bool independent,
  final bool mcp = false,
}) extends StatefulWidget {
  @override
  State<_ApiKeyDialog> createState() => _ApiKeyDialogState();
}

class _ApiKeyDialogState() extends State<_ApiKeyDialog> {
  final _name = TextEditingController();

  /// Read only unless the user asks for more.
  var _scopes = ApiScopes.read;

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  void _submit() => Navigator.of(context).pop((_name.text.trim(), _scopes));

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return AlertDialog(
      scrollable: true,
      title: Text(widget.mcp ? l10n.createToken : l10n.createApiKey),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          LabeledField(
            label: l10n.tokenName,
            field: TextField(
              autofillHints: null,
              controller: _name,
              autofocus: true,
              maxLength: 60,
              decoration: InputDecoration(
                hintText: widget.mcp ? l10n.tokenNameHint : l10n.apiKeyNameHint,
              ),
              onSubmitted: (_) => _submit(),
            ),
          ),
          RadioGroup<ApiScopes>(
            groupValue: _scopes,
            onChanged: (scopes) => setState(() => _scopes = scopes ?? _scopes),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                for (final scopes in ApiScopes.values)
                  HexRadioTile<ApiScopes>(
                    key: ValueKey(switch (scopes) {
                      ApiScopes.read => 'api-scope-read',
                      ApiScopes.readWrite => 'api-scope-write',
                    }),
                    value: scopes,
                    title: Text(_scopesLabel(l10n, scopes)),
                    subtitle: Text(switch (scopes) {
                      ApiScopes.read =>
                        widget.independent
                            ? l10n.listKeyReadBody
                            : l10n.apiScopeReadBody,
                      ApiScopes.readWrite =>
                        widget.independent
                            ? l10n.listKeyReadWriteBody
                            : l10n.apiScopeReadWriteBody,
                    }),
                  ),
              ],
            ),
          ),
        ],
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: Text(l10n.cancel),
        ),
        FilledButton(onPressed: _submit, child: Text(l10n.create)),
      ],
    );
  }
}

/// The only time the secret is shown.
class const _NewTokenDialog({
  required final NewToken token,

  /// An MCP token or an API key, as the dialog calls it.
  required final AccessKind kind,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final (title, shownOnce) = switch (kind) {
      AccessKind.api => (l10n.apiKeyCreated, l10n.apiKeyShownOnce),
      _ => (l10n.tokenCreated, l10n.tokenShownOnce),
    };
    return AlertDialog(
      title: Text(title),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(shownOnce),
          const SizedBox(height: 16),
          Row(
            children: [
              Expanded(
                child: SelectionArea(
                  child: Text(
                    token.token,
                    style: const TextStyle(fontFamily: 'monospace'),
                  ),
                ),
              ),
              IconButton(
                tooltip: l10n.copy,
                icon: const Icon(Icons.copy),
                onPressed: () => _copy(context, token.token),
              ),
            ],
          ),
        ],
      ),
      actions: [
        FilledButton(
          onPressed: () => Navigator.of(context).pop(),
          child: Text(l10n.done),
        ),
      ],
    );
  }
}
