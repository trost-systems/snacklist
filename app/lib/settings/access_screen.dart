import 'dart:async';

import 'package:family_groceries/analytics/analytics.dart';
import 'package:family_groceries/analytics/flags.dart';
import 'package:family_groceries/core/copy_feedback.dart';
import 'package:family_groceries/core/environment.dart';
import 'package:family_groceries/core/legal_links.dart';
import 'package:family_groceries/core/market_preference.dart';
import 'package:family_groceries/core/notices.dart';
import 'package:family_groceries/design/field_border.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_button.dart';
import 'package:family_groceries/design/market_confirm.dart';
import 'package:family_groceries/design/market_feedback.dart';
import 'package:family_groceries/design/market_form.dart';
import 'package:family_groceries/design/market_menu.dart';
import 'package:family_groceries/design/market_selection.dart';
import 'package:family_groceries/design/market_setup.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/purchases/entitlements.dart';
import 'package:family_groceries/purchases/premium_features_card.dart';
import 'package:family_groceries/purchases/purchase_cubit.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:family_groceries/settings/access_cubit.dart';
import 'package:family_groceries/settings/access_repository.dart';
import 'package:family_groceries/settings/app_permissions.dart';
import 'package:family_groceries/settings/chatgpt_listing.dart';
import 'package:family_groceries/settings/integration_lock.dart';
import 'package:family_groceries/settings/market_access.dart';
import 'package:family_groceries/shell/router.dart';
import 'package:family_groceries/siri/siri_channel.dart';
import 'package:family_groceries/siri/siri_phrases.dart';
import 'package:flutter/foundation.dart';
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
    final (
      account,
      household,
    ) = context.select<SessionCubit?, (String?, String?)>(
      (session) => switch (session?.state) {
        InHousehold(:final userId, :final household) => (userId, household.id),
        _ => (null, null),
      },
    );
    // Let headings, empty states and retries read the palette even when
    // this page is opened outside the More shell.
    final market = MarketScope.maybeOf(context) ?? MarketPreference.of(context);
    final page = _Access(
      market: market,
      onIphone: siri != null,
      showChatGpt: showChatGpt,
      showClaude: showClaude,
      claudeUrl: claudeUrl,
    );
    return BlocProvider(
      key: ValueKey((account, household)),
      create: (_) {
        final cubit = AccessCubit(
          repositories?.call(household) ??
              SupabaseAccessRepository(
                Supabase.instance.client,
                household: household,
              ),
          siri: siri,
        );
        unawaited(cubit.load());
        // Job 50: the server's lock switches, read again on every visit.
        unawaited(context.read<IntegrationLockCubit?>()?.refresh());
        return cubit;
      },
      child: MarketSurface(palette: market, child: page),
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
  required final MarketPalette market,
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
        _keyHeading(context, const ValueKey('siri-section'), l10n.siriHeader),
      if (onIphone) _SiriCard(shortcutTokens: shortcutTokens),
      for (final token in siriTokens)
        _TokenTile(
          token: token,
          label: token.id == state.siriHere
              ? l10n.siriThisIphone
              : l10n.siriOtherIphone,
        ),
    ];
    final lock = switch (access) {
      IntegrationsLocked(:final offer) => _PremiumCard(offer: offer),
      _ => null,
    };
    final address = _assistantEndpoint(
      context,
      showChatGpt: showChatGpt ?? chatgptBrandLive,
      showClaude: showClaude ?? state.claudeListing ?? claudeBrandLive,
      claudeUrl: claudeUrl ?? claudeListingUrl,
    );
    final keys = <Widget>[
      ..._mcpSection(
        context,
        state.tokens,
        household: household,
        paused: paused,
        unified: unified,
      ),
      if (apiOffered || apiKeys.isNotEmpty)
        ..._apiSection(
          context,
          apiKeys: apiKeys,
          url: apiUrl,
          offered: apiOffered,
          paused: paused,
          household: household,
          unified: unified,
        ),
    ];
    // The row is gone by the time the server acknowledges a disconnect.
    // Wait for the details sheet to pop and use the owning page's messenger.
    void receipt(ConnectedApp app) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (context.mounted &&
            TickerMode.valuesOf(context).enabled &&
            ModalRoute.isCurrentOf(context) == true) {
          Notices.of(context).showSnackBar(
            marketConfirmation(
              market.of(Theme.of(context).brightness),
              l10n.agentDisconnected(app.name),
            ),
          );
        }
      });
    }

    Widget appTile(ConnectedApp app) => _AppTile(
      app: app,
      paused: paused && app.name != _alexaClientName,
      onDisconnected: receipt,
    );

    // Returning shoppers need the setup instructions independently of
    // the optional first-trip experiment. The grant still requires OAuth.
    final canSetUp =
        !paused && context.watch<Entitlements?>()?.ownPremium is ActivePremium;
    final panel = MarketAccessBody(
      lock: lock,
      voice: siri,
      address: address,
      keys: keys,
      tile: appTile,
      canSetUp: canSetUp,
      showChatGpt: showChatGpt ?? chatgptBrandLive,
    );
    return Align(
      alignment: Alignment.topCenter,
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 640),
        child: panel,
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
    required String failed,
    required VoidCallback retry,
    required Widget Function(T value) tile,
  }) => switch (section) {
    SectionLoading() => const [_loading],
    SectionFailed() => [
      Padding(
        padding: const EdgeInsets.symmetric(horizontal: HlSpace.s4),
        child: MarketRetryLine(
          message: failed,
          retryKey: const ValueKey('access-retry'),
          retry: retry,
        ),
      ),
    ],
    SectionLoaded(value: []) => [_emptyKeys(context, empty)],
    SectionLoaded(:final value) => [for (final v in value) tile(v)],
  };
}

const _loading = Padding(
  padding: EdgeInsets.all(16),
  child: Center(child: CircularProgressIndicator()),
);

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
  _ => l10n.accessKeyChangeFailed,
};

Future<bool> _confirm(
  BuildContext context, {
  required String title,
  required String body,
  required String action,
}) async {
  final l10n = AppLocalizations.of(context);
  final c = marketColors(context);
  final confirmed = await showDialog<bool>(
    context: context,
    builder: (dialog) => MarketConfirm(
      colors: c,
      question: title,
      explanation: body,
      confirm: action,
      cancel: l10n.cancel,
      destructive: true,
    ),
  );
  return confirmed ?? false;
}

/// Runs [action] on a credential of [kind], showing a failure as a snack
/// bar.
Future<bool> _attempt(
  BuildContext context,
  Future<void> Function() action, {
  AccessKind kind = AccessKind.pat,
  bool unified = false,
  String? failure,
}) async {
  final l10n = AppLocalizations.of(context);
  final messenger = Notices.of(context);
  final c = marketColors(context);
  try {
    await action();
    return true;
  } on Object catch (e) {
    final error = failure ?? _errorText(l10n, e, kind, unified: unified);
    messenger.showSnackBar(marketRejection(c, error));
    return false;
  }
}

/// An MCP key. With the shared keys on ([unified]) the user picks what it may
/// do, read only by default: the server makes every `pat` key read-and-write
/// (`create_personal_access_token`, `authenticate_key`), so a read-only one
/// is an `api` key with `{read}`, which MCP takes and holds to its scopes
/// while `unified_keys` is on. It is then listed under API, by its kind.
Future<void> _createToken(BuildContext context, {required bool unified}) async {
  final cubit = context.read<AccessCubit>();
  final ApiScopes scopes;
  final String name;
  if (unified) {
    final picked = await showDialog<(String, ApiScopes)>(
      context: context,
      builder: (_) => const _ApiKeyDialog(mcp: true),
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
  required bool unified,
}) async {
  final cubit = context.read<AccessCubit>();
  final picked = await showDialog<(String, ApiScopes)>(
    context: context,
    builder: (_) => const _ApiKeyDialog(),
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

class const _SiriCard({required final List<AccessToken> shortcutTokens})
    extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final c = marketColors(context);
    void phrases() {
      unawaited(showMarketForm<void>(context, const _SiriPhrases()));
    }

    const key = ValueKey('siri-card');
    const action = ValueKey('siri-phrases');
    final content = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: HlSpace.s2,
      children: [
        Text(l10n.siriSayHint, style: MarketType.row.copyWith(color: c.text)),
        const _SiriTip(),
        for (final token in shortcutTokens)
          Padding(
            key: const ValueKey('siri-legacy-hint'),
            padding: const EdgeInsets.only(top: 8),
            child: Text(l10n.siriOldShortcutHint(token.name)),
          ),
        Align(
          alignment: Alignment.centerRight,
          child: MarketAction(
            key: action,
            label: l10n.siriShowPhrases,
            onPressed: phrases,
          ),
        ),
      ],
    );

    return Padding(
      key: key,
      padding: const EdgeInsets.symmetric(horizontal: HlSpace.s4),
      child: content,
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
class const _SiriPhrases() extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final english = (l10n.siriPhrasesEnglish, siriPhrases.en);
    final german = (l10n.siriPhrasesGerman, siriPhrases.de);
    final languages = l10n.localeName == 'en'
        ? [english, german]
        : [german, english];
    final c = marketColors(context);
    final content = SingleChildScrollView(
      padding: const EdgeInsets.all(HlSpace.s4),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: HlSpace.s2,
        children: [
          for (final (language, phrases) in languages) ...[
            MarketSectionTitle(language, inset: false),
            for (final phrase in phrases)
              Text(
                l10n.siriPhrase(phrase),
                style: MarketType.row.copyWith(color: c.text),
              ),
          ],
        ],
      ),
    );

    return MarketMenuSheet(
      title: l10n.siriPhrasesTitle,
      closeKey: const ValueKey('siri-phrases-close'),
      palette: marketPalette(context),
      child: SafeArea(top: false, child: content),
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
    final c = marketColors(context);
    final key = token.kind == AccessKind.api
        ? const ValueKey('api-key-tile')
        : null;
    final icon = switch (token.kind) {
      AccessKind.pat => Icons.key,
      AccessKind.siri => Icons.mic_none,
      AccessKind.api => Icons.api,
    };
    final details = [
      l10n.tokenHint(token.hint),
      if (token.scopes case final scopes? when token.kind == AccessKind.api)
        _scopesLabel(l10n, scopes),
      l10n.createdOn(token.createdAt),
      if (lastUsed == null) l10n.neverUsed else l10n.lastUsedOn(lastUsed),
    ].join(' · ');
    final revoke = IconButton(
      tooltip: l10n.revokeToken(label),
      style: marketMenuIcon(c, quiet: true),
      icon: Icon(Icons.delete_outline, color: c.error),
      onPressed: () => unawaited(_revoke(context)),
    );

    return MarketMenuRow(
      key: key,
      label: label,
      icon: icon,
      detail: details,
      extra: paused
          ? Text(
              l10n.integrationPaused,
              key: const ValueKey('access-paused'),
              style: MarketType.row.copyWith(color: c.pending),
            )
          : null,
      action: revoke,
      stackActionAtLargeText: true,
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
    _Endpoint(url: Environment.mcpUrl, description: l10n.accessKeysMcpBody),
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

/// Keep the URL selectable as written, even when it wraps. Copy always
/// uses the same address that is displayed, including the proxy flag.
class const _Endpoint({
  required final String url,
  required final String description,
  super.key,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final c = marketColors(context);
    final copy = IconButton(
      tooltip: AppLocalizations.of(context).copy,
      style: marketMenuIcon(c),
      icon: const Icon(Icons.copy),
      onPressed: () => unawaited(copyWithNotice(context, url)),
    );
    final address = SelectionArea(
      child: Text(url, style: MarketType.row.copyWith(color: c.text)),
    );

    return Padding(
      padding: const EdgeInsets.symmetric(
        horizontal: HlSpace.s4,
        vertical: HlSpace.s2,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: HlSpace.s2,
        children: [
          MarketActionLine(label: address, action: copy),
          Text(description, style: MarketType.detail.copyWith(color: c.detail)),
        ],
      ),
    );
  }
}

Widget _emptyKeys(BuildContext context, String text) {
  final c = marketColors(context);

  return Padding(
    padding: const EdgeInsets.symmetric(
      horizontal: HlSpace.s4,
      vertical: HlSpace.s2,
    ),
    child: Text(text, style: MarketType.detail.copyWith(color: c.detail)),
  );
}

Widget _keyHeading(BuildContext context, Key key, String title) =>
    MarketSectionTitle(title, key: key);

Widget _keyButton(
  BuildContext context, {
  required Key key,
  required String text,
  required VoidCallback create,
}) => MarketAction(key: key, label: text, icon: Icons.add, onPressed: create);

/// The MCP server's URL and the MCP tokens of [household], the one open
/// now. Rows of the page's list, so screen readers get the heading and each
/// row on their own.
List<Widget> _mcpSection(
  BuildContext context,
  Section<List<AccessToken>> tokens, {
  required String? household,
  required bool paused,
  required bool unified,
}) {
  final l10n = AppLocalizations.of(context);
  return [
    _keyHeading(context, const ValueKey('mcp-section'), l10n.mcpServer),
    if (household != null) _HouseholdLine(household),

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
      failed: l10n.accessKeyReadFailed,
      retry: () => unawaited(context.read<AccessCubit>().refreshTokens()),
      tile: (token) =>
          _TokenTile(token: token, label: token.name, paused: paused),
    ),
    Padding(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
      child: Align(
        alignment: Alignment.centerLeft,
        child: _keyButton(
          context,
          key: const ValueKey('access-token-create'),
          text: l10n.createToken,
          create: () => unawaited(_createToken(context, unified: unified)),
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
  required List<AccessToken> apiKeys,
  required String url,
  required bool offered,
  required bool paused,
  required String? household,
  required bool unified,
}) {
  final l10n = AppLocalizations.of(context);
  return [
    _keyHeading(context, const ValueKey('api-section'), l10n.apiHeader),
    if (household != null) _HouseholdLine(household),
    if (offered) ...[
      _Endpoint(
        key: const ValueKey('api-url'),
        url: url,
        description: l10n.accessKeysApiBody,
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
    if (offered && apiKeys.isEmpty) _emptyKeys(context, l10n.noApiKeys),
    if (offered)
      Padding(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
        child: Align(
          alignment: Alignment.centerLeft,
          child: _keyButton(
            context,
            key: const ValueKey('api-create'),
            text: l10n.createApiKey,
            create: () => unawaited(_createApiKey(context, unified: unified)),
          ),
        ),
      ),
  ];
}

/// The household a section's keys belong to, at its top (job 500).
class const _HouseholdLine(final String household) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return Padding(
      key: const ValueKey('access-keys-household'),
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 4),
      child: Row(
        spacing: 8,
        children: [
          Icon(
            Icons.list_alt,
            size: MediaQuery.textScalerOf(context).scale(20),
          ),
          Expanded(
            child: Text(
              l10n.accessList(household),
              style: Theme.of(context).textTheme.titleSmall,
            ),
          ),
        ],
      ),
    );
  }
}

/// A connected app: where it was approved and when it was connected and
/// last active (job 80). A tap opens [AppPermissions].
class const _AppTile({
  required final ConnectedApp app,
  required final ValueChanged<ConnectedApp>? onDisconnected,
  final bool paused = false,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final palette = marketPalette(context);
    final cubit = context.read<AccessCubit>();
    Future<bool> remove(BuildContext source, ConnectedApp target) async {
      final done = await _disconnectApp(source, target);
      if (done && !cubit.isClosed) {
        onDisconnected?.call(target);
      }
      return done;
    }

    void disconnect() => unawaited(remove(context, app));
    void review() {
      showModalBottomSheet<void>(
        context: context,
        useRootNavigator: true,
        showDragHandle: false,
        isScrollControlled: true,
        useSafeArea: true,
        backgroundColor: marketColors(context).paper,
        builder: (_) {
          final details = AppPermissions(
            onDisconnect: remove,
            app: app,
            paused: paused,
            listsStores: cubit.state.listsStores,
          );
          return BlocProvider.value(
            value: cubit,
            child: MarketAppSheet(palette: palette, child: details),
          );
        },
      );
    }

    final others = switch (cubit.state.apps) {
      SectionLoaded(:final value) => value.any(
        (candidate) =>
            candidate.name == app.name && candidate.clientId != app.clientId,
      ),
      _ => false,
    };
    return MarketAppRow(
      app: app,
      showOrigin: others,
      paused: paused,
      review: review,
      disconnect: disconnect,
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
    body: app.grantedLists == null
        ? l10n.disconnectBody
        : l10n.agentDisconnectBody,
    action: l10n.disconnect,
  );
  if (!confirmed || !context.mounted || cubit.isClosed) {
    return false;
  }
  return await _attempt(
    context,
    () => cubit.disconnect(app.clientId),
    failure: l10n.agentDisconnectFailed,
  );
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
    final c = marketColors(context);
    void openPremium() => context.go(
      Uri(
        path: premiumPath,
        queryParameters: {'from': 'integrations'},
      ).toString(),
    );
    return Padding(
      key: const ValueKey('integration-premium'),
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 4),
      child: PremiumFeaturesCard(
        title: l10n.integrationPremiumTitle,
        titleStyle: MarketType.section.copyWith(color: c.text),
        body: l10n.integrationPremiumBody,
        footer: switch (offer) {
          LockOffer.buy => SizedBox(
            width: double.infinity,
            child: MarketButton(
              key: const ValueKey('integration-buy'),
              colors: c,
              label: l10n.integrationPremiumBuy,
              onPressed: openPremium,
            ),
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
    final content = LabeledField(
      label: l10n.tokenName,
      field: TextField(
        autofillHints: null,
        controller: _name,
        autofocus: true,
        maxLength: 60,
        decoration: InputDecoration(hintText: l10n.tokenNameHint),
        onSubmitted: (_) => _submit(),
      ),
    );
    final colors = marketColors(context);

    return MarketDecision(
      colors: colors,
      question: l10n.createToken,
      confirm: l10n.create,
      cancel: l10n.cancel,
      onConfirm: _submit,
      onCancel: () => Navigator.of(context).pop(),
      confirmAfterContent: true,
      child: MarketSetupForm(child: content),
    );
  }
}

/// A new key's name and what it may do; pops both. [mcp]: an MCP-Server
/// key, titled and hinted as one.
class const _ApiKeyDialog({final bool mcp = false}) extends StatefulWidget {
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
    final colors = marketColors(context);
    final content = Column(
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
                MarketRadioRow<ApiScopes>(
                  key: ValueKey(switch (scopes) {
                    ApiScopes.read => 'api-scope-read',
                    ApiScopes.readWrite => 'api-scope-write',
                  }),
                  colors: colors,
                  value: scopes,
                  label: _scopesLabel(l10n, scopes),
                  subtitle: Text(switch (scopes) {
                    ApiScopes.read => l10n.listKeyReadBody,
                    ApiScopes.readWrite => l10n.listKeyReadWriteBody,
                  }),
                ),
            ],
          ),
        ),
      ],
    );
    final title = widget.mcp ? l10n.createToken : l10n.createApiKey;

    return MarketDecision(
      colors: colors,
      question: title,
      confirm: l10n.create,
      cancel: l10n.cancel,
      onConfirm: _submit,
      onCancel: () => Navigator.of(context).pop(),
      confirmAfterContent: true,
      child: MarketSetupForm(child: content),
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
    final content = Column(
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
              onPressed: () => unawaited(copyWithNotice(context, token.token)),
            ),
          ],
        ),
      ],
    );
    final colors = marketColors(context);

    return Dialog(
      backgroundColor: colors.paper,
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(HlSpace.s5),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(title, style: MarketType.sheet.copyWith(color: colors.text)),
            const SizedBox(height: HlSpace.s4),
            content,
            const SizedBox(height: HlSpace.s4),
            MarketButton(
              colors: colors,
              label: l10n.done,
              onPressed: () => Navigator.of(context).pop(),
            ),
          ],
        ),
      ),
    );
  }
}
