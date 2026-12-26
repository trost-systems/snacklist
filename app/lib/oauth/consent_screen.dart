import 'dart:async';

import 'package:family_groceries/analytics/analytics.dart';
import 'package:family_groceries/core/market_preference.dart';
import 'package:family_groceries/design/market.dart';
import 'package:family_groceries/design/market_setup.dart';
import 'package:family_groceries/design/tokens.g.dart';
import 'package:family_groceries/l10n/app_localizations.dart';
import 'package:family_groceries/oauth/device_label.dart';
import 'package:family_groceries/oauth/list_permission_page.dart';
import 'package:family_groceries/oauth/user_agent.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:family_groceries/shell/router.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:supabase_flutter/supabase_flutter.dart' as auth show Session;
import 'package:supabase_flutter/supabase_flutter.dart' hide Session;
import 'package:url_launcher/url_launcher.dart';

/// What the authorization server asks the user to approve.
sealed class const ConsentRequest();

/// The user approved this client before; the server already decided.
final class const AlreadyApproved(final Uri redirect) extends ConsentRequest;

@immutable
final class const NeedsConsent({
  required final String clientId,
  required final String clientName,
  required final List<String> scopes,
  final String? clientUri,
  final String? email,

  /// The server switch that names list and store management on this page:
  /// `mcp_lists` for independent lists, `mcp_lists_stores` for the
  /// compatibility catalog (job 420).
  final bool listsStores = false,

  /// Real sharing grants. A connection can start in a different browser
  /// from the one where the person opted into the new picker.
  final List<Household> lists = const [],
  final bool requiresList = false,

  /// Only after the server confirms the expanded grant contract for this
  /// specific OAuth client and account. Do not infer this from feature flags.
  final bool canCreate = false,
}) extends ConsentRequest;

/// How long before expiry a consent call refreshes. [auth.Session.isExpired]
/// already includes gotrue's own margin (30 s); this covers a restored web
/// session whose access token is older than an hour while supabase_flutter's
/// background refresh is still in flight.
const consentRefreshMargin = Duration(seconds: 60);

/// The browser sign-in cannot be refreshed (the refresh token is dead).
/// The consent page sends the user to sign in and back, instead of the
/// expired-request page.
final class const ConsentSignInRequired() implements Exception;

/// Auth accepted the request but the list restriction could not be confirmed.
/// Do not pass the callback to the client or retry the Auth approval.
final class const ConsentGrantFailed() implements Exception;

/// A missing session, one [auth.Session.isExpired] already rejects, or one
/// that expires within [consentRefreshMargin].
@visibleForTesting
bool consentSessionStale(auth.Session? session, DateTime now) {
  if (session == null || session.isExpired) {
    return true;
  }
  final expiresAt = session.expiresAt;
  if (expiresAt == null) {
    return false;
  }
  final expiry = DateTime.fromMillisecondsSinceEpoch(expiresAt * 1000);
  return !expiry.isAfter(now.add(consentRefreshMargin));
}

/// `_fresh`: refreshes [session] when [consentSessionStale] says so, then
/// runs [call]. A refresh that is not a transient network error becomes
/// [ConsentSignInRequired], and [call] does not run.
@visibleForTesting
Future<T> freshConsentSession<T>({
  required auth.Session? session,
  required DateTime now,
  required Future<void> Function() refresh,
  required Future<T> Function() call,
}) async {
  if (consentSessionStale(session, now)) {
    try {
      await refresh();
    } on AuthRetryableFetchException {
      rethrow;
    } on Object {
      throw const ConsentSignInRequired();
    }
  }
  return await call();
}

/// Supabase Auth's OAuth server, as the consent screen needs it. Approve and
/// deny return where to send the browser next.
abstract interface class ConsentApi() {
  Future<ConsentRequest> getDetails(String authorizationId);

  /// Also records [device] for [clientId] (job 80), which Zugänge shows.
  Future<Uri> approve(
    String authorizationId, {
    required String clientId,
    required String device,
    String? listId,
    List<String> listIds = const [],
    String access = 'selected',
  });

  Future<Uri> deny(String authorizationId);
}

class SupabaseConsentApi(
  final SupabaseClient _client, {

  /// Clock for the expiry window. Tests pass a fixed one; production uses
  /// [DateTime.now]. [auth.Session.isExpired] keeps gotrue's own clock.
  final DateTime Function()? now,

  /// Defaults to `auth.refreshSession`. Tests record or fail it.
  final Future<void> Function()? refreshSession,

  /// Defaults to the client's current session.
  final auth.Session? Function()? session,
}) implements ConsentApi {
  GoTrueOAuthApi get _oauth => _client.auth.oauth;

  auth.Session? _current() => (session ?? () => _client.auth.currentSession)();

  DateTime _clock() => (now ?? DateTime.now)();

  Future<void> _refresh() async {
    final refresh = refreshSession;
    if (refresh != null) {
      await refresh();
    } else {
      await _client.auth.refreshSession();
    }
  }

  Future<T> _fresh<T>(Future<T> Function() call) => freshConsentSession(
    session: _current(),
    now: _clock(),
    refresh: _refresh,
    call: call,
  );

  @override
  Future<ConsentRequest> getDetails(String authorizationId) => _fresh(() async {
    final (listsStores, mcpLists, details, lists) = await (
      _switch('mcp_lists_stores'),
      _switch('mcp_lists'),
      _oauth.getAuthorizationDetails(authorizationId),
      _grantChoices(),
    ).wait;
    final independent = lists != null;
    return switch (details) {
      OAuthAuthorizationRedirectResponse(:final redirectUrl) => AlreadyApproved(
        Uri.parse(redirectUrl),
      ),
      OAuthAuthorizationDetailsResponse(
        :final client,
        :final user,
        :final scope,
      ) =>
        NeedsConsent(
          clientId: client.clientId,
          clientName: client.clientName ?? client.clientId,
          clientUri: client.clientUri,
          email: user.email,
          listsStores: independent ? mcpLists : listsStores,
          lists: lists ?? const [],
          requiresList: independent,
          canCreate:
              mcpLists &&
              independent &&
              lists.isNotEmpty &&
              await _canCreate(client.clientId),
          scopes: (scope ?? '').split(' ').where((s) => s.isNotEmpty).toList(),
        ),
    };
  });

  Future<bool> _canCreate(String clientId) async {
    try {
      return await _client.rpc<bool>(
        'agent_creation_available',
        params: {'p_client': clientId},
      );
    } on PostgrestException {
      return false;
    }
  }

  Future<List<Household>?> _grantChoices() async {
    try {
      final rows = await _client.rpc<List<dynamic>?>('my_list_grants');
      if (rows == null) {
        return null;
      }
      final choices = [
        for (final row in rows.whereType<Map<String, dynamic>>())
          if (Household.fromJson(row) case final h? when h.independent) h,
      ];
      // Never offer "all" after silently dropping a malformed membership.
      return choices.length == rows.length ? choices : const [];
    } on PostgrestException catch (e) {
      // Only a backend from before this API can omit the grant check.
      if (e.code == 'PGRST202') {
        return null;
      }
      rethrow;
    }
  }

  /// False when the switch cannot be read: the page then promises less.
  Future<bool> _switch(String name) async {
    try {
      return await _client.rpc<bool>(name);
    } on Object catch (e) {
      debugPrint('oauth consent: $name: $e');
      return false;
    }
  }

  @override
  Future<Uri> approve(
    String authorizationId, {
    required String clientId,
    required String device,
    String? listId,
    List<String> listIds = const [],
    String access = 'selected',
  }) => _fresh(() async {
    if ((listId != null && listIds.isNotEmpty) ||
        (listIds.isEmpty && access != 'selected') ||
        !AgentListAccess.values.any((mode) => mode.name == access) ||
        listIds.length > 20 ||
        listIds.toSet().length != listIds.length ||
        listIds.any((id) => id.isEmpty)) {
      throw const AuthException('invalid list grant');
    }
    final redirect = _redirect(
      await _oauth.approveAuthorization(authorizationId),
    );
    try {
      if (listIds.isNotEmpty) {
        await _client.rpc<void>(
          'grant_agent_lists',
          params: {
            'p_client': clientId,
            'p_lists': listIds,
            'p_access': access,
          },
        );
      } else if (listId != null) {
        await _client.rpc<void>(
          'grant_agent_list',
          params: {'p_client': clientId, 'p_list': listId},
        );
      }
    } on Object {
      throw const ConsentGrantFailed();
    }
    try {
      await _client.rpc<void>(
        'record_oauth_device',
        params: {'p_client': clientId, 'p_device': device},
      );
    } on Object catch (e) {
      // The connection works without its label; Zugänge then shows none.
      debugPrint('oauth consent: no device label: $e');
    }
    return redirect;
  });

  @override
  Future<Uri> deny(String authorizationId) => _fresh(
    () async => _redirect(await _oauth.denyAuthorization(authorizationId)),
  );

  static Uri _redirect(OAuthConsentResponse response) => switch (response) {
    OAuthConsentResponse(:final String redirectUrl) => Uri.parse(redirectUrl),
    _ => throw const AuthException('no redirect_url'),
  };
}

String scopeLabel(AppLocalizations l10n, String scope) => switch (scope) {
  'openid' => l10n.scopeOpenid,
  'email' => l10n.scopeEmail,
  'profile' => l10n.scopeProfile,
  'phone' => l10n.scopePhone,
  'offline_access' => l10n.scopeOfflineAccess,
  _ => scope,
};

/// Supabase Auth sends the browser here (`/oauth/consent?authorization_id=`)
/// when an MCP client asks to connect.
class const ConsentScreen({
  required final String? authorizationId,
  super.key,

  /// Overrides the Supabase API, for tests.
  final ConsentApi? api,

  /// Overrides leaving the app for the client's redirect, for tests.
  final Future<void> Function(Uri url)? navigate,
}) extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final session = context.watch<SessionCubit>().state;
    if (session is! InHousehold) {
      const loading = Center(child: CircularProgressIndicator());
      final palette =
          MarketScope.maybeOf(context) ?? MarketPreference.previewOf(context);
      if (palette != null) {
        return MarketSetupPage(
          palette: palette,
          title: AppLocalizations.of(context).consentTitle,
          body: loading,
        );
      }
      return const Scaffold(body: loading);
    }
    final client = Supabase.instance.client;
    return ConsentView(
      key: ValueKey((session.userId, authorizationId)),
      authorizationId: authorizationId,
      // Only legacy approvals use the default household.
      household: session.defaultHousehold,
      several: session.households.length > 1,
      api: api ?? SupabaseConsentApi(client),
      refreshSession: () async {
        await client.auth.refreshSession();
      },
      navigate: navigate ?? _openHere,
    );
  }

  static Future<void> _openHere(Uri url) =>
      launchUrl(url, webOnlyWindowName: '_self');
}

class const ConsentView({
  required final String? authorizationId,

  /// The user's default household, the one the client acts in.
  required final Household household,
  required final ConsentApi api,
  required final Future<void> Function(Uri url) navigate,

  /// Refreshes the browser sign-in once after a rejected access token.
  /// A failure sends the user to sign in. Tests omit it to retry only.
  final Future<void> Function()? refreshSession,

  /// The user has several households: the line says it is the default.
  final bool several = false,
  super.key,
}) extends StatefulWidget {
  @override
  State<ConsentView> createState() => _ConsentViewState();
}

sealed class const _Phase();

final class const _Loading() extends _Phase;

final class const _Failed({
  final bool needsList = false,
  final bool grantFailed = false,
}) extends _Phase;

/// The consent call stopped because the user is on the way to sign in.
final class const _Halted() implements Exception;

/// A rejected access token: `bad_jwt`, or a 401/403 that says the token expired.
bool _tokenRejected(AuthException error) {
  if (error.code == 'bad_jwt') {
    return true;
  }
  final status = error.statusCode;
  if (status != '401' && status != '403') {
    return false;
  }
  final message = error.message.toLowerCase();
  return message.contains('token is expired') ||
      message.contains('token has invalid claims');
}

final class const _Asking(final NeedsConsent request) extends _Phase;

/// The user tapped allow or deny; the server records it.
final class const _Deciding(final NeedsConsent request) extends _Phase;

/// Decided; the browser is on its way to the client. The client's callback
/// can take seconds (Claude's took about 10, docs/MCP.md), and the browser
/// keeps this page up until it answers, so it says the user is done.
final class const _Left({
  required final NeedsConsent? request,
  required final bool approved,
}) extends _Phase;

class _ConsentViewState() extends State<ConsentView> {
  _Phase _phase = const _Loading();

  // Keep the displayed target fixed even if the user's default changes
  // on another device while the consent page is open.
  String? _chosen;
  Household? _target(NeedsConsent request) =>
      request.lists.where((h) => h.listId == _chosen).firstOrNull;

  @override
  void initState() {
    super.initState();
    final id = widget.authorizationId;
    if (id == null || id.isEmpty) {
      _phase = const _Failed();
    } else {
      unawaited(
        _guard(() async {
          final details = await _attempt(() => widget.api.getDetails(id));
          if (!mounted) {
            return;
          }
          switch (details) {
            case AlreadyApproved(:final redirect):
              _show(const _Left(request: null, approved: true));
              await widget.navigate(redirect);
            case final NeedsConsent request:
              final lists = request.lists;
              if ((lists.isEmpty &&
                      (request.requiresList ||
                          widget.household.independent ||
                          request.canCreate)) ||
                  lists.any((list) => list.listId?.isNotEmpty != true) ||
                  lists.map((list) => list.listId).toSet().length !=
                      lists.length ||
                  (request.canCreate &&
                      (!request.listsStores || lists.length > 20))) {
                _show(const _Failed(needsList: true));
                return;
              }
              final only = lists.singleOrNull;
              if (!request.canCreate && only != null && only.captureDefault) {
                _chosen = only.listId;
              }
              _show(_Asking(request));
          }
        }),
      );
    }
  }

  void _show(_Phase phase) {
    if (mounted) {
      setState(() => _phase = phase);
    }
  }

  Future<void> _decide(
    NeedsConsent request, {
    required bool approve,
    ListGrant? grant,
  }) => _guard(() async {
    if (_phase is! _Asking ||
        (approve && request.canCreate != (grant != null))) {
      return;
    }
    _show(_Deciding(request));
    final id = widget.authorizationId!;
    final redirect = await _attempt(
      () => approve
          ? widget.api.approve(
              id,
              clientId: request.clientId,
              listId: grant == null ? _target(request)?.listId : null,
              listIds: grant?.ids ?? const [],
              access: grant?.access.name ?? 'selected',
              device: deviceLabel(
                platform: defaultTargetPlatform,
                userAgent: browserUserAgent(),
              ),
            )
          : widget.api.deny(id),
    );
    if (!mounted) {
      return;
    }
    if (approve) {
      context.read<Analytics?>()?.track('assistant_connected');
    }
    _show(_Left(request: request, approved: approve));
    await widget.navigate(redirect);
  });

  /// One retry after a rejected access token. A dead refresh token, or a
  /// retried call that still needs a sign-in, goes through [goToSignIn]
  /// (this consent URL is `next`) instead of [_Failed]. [_Halted] means
  /// that path already ran.
  Future<T> _attempt<T>(Future<T> Function() call) async {
    try {
      return await call();
    } on ConsentSignInRequired {
      _signIn();
    } on AuthException catch (e) {
      if (!_tokenRejected(e)) {
        rethrow;
      }
      final refresh = widget.refreshSession;
      if (refresh != null) {
        try {
          await refresh();
        } on AuthRetryableFetchException {
          rethrow;
        } on Object {
          _signIn();
        }
      }
      if (!mounted) {
        throw const _Halted();
      }
      try {
        return await call();
      } on ConsentSignInRequired {
        _signIn();
      }
    }
  }

  Never _signIn() {
    _goToSignIn();
    throw const _Halted();
  }

  void _goToSignIn() {
    if (!mounted) {
      return;
    }
    if (GoRouter.maybeOf(context) == null) {
      _show(const _Failed());
      return;
    }
    // Still in the household means the refresh already removed the session
    // and the cubit has not caught up. The sign-in would bounce back to
    // this page. The sign-out that follows keeps this consent URL.
    if (context.read<SessionCubit?>()?.state is InHousehold) {
      return;
    }
    goToSignIn(context);
  }

  Future<void> _guard(Future<void> Function() action) async {
    try {
      await action();
    } on _Halted {
      // Sign-in is already the next page or this request was replaced.
    } on ConsentGrantFailed {
      _show(const _Failed(grantFailed: true));
    } on AuthException catch (e) {
      debugPrint('oauth consent: ${e.message}');
      _show(const _Failed());
    } on Object catch (e) {
      debugPrint('oauth consent: $e');
      _show(const _Failed());
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final active = switch (_phase) {
      _Asking(:final request) || _Deciding(:final request) => request,
      _ => null,
    };
    if (active != null && active.canCreate) {
      return ListPermissionPage(
        client: active.clientName,
        uri: active.clientUri,
        email: active.email,
        lists: active.lists,
        scopes: [for (final scope in active.scopes) scopeLabel(l10n, scope)],
        deciding: _phase is _Deciding,
        onDeny: () => unawaited(_decide(active, approve: false)),
        onAllow: (grant) =>
            unawaited(_decide(active, approve: true, grant: grant)),
      );
    }
    List<Widget> body(BuildContext context) => switch (_phase) {
      _Loading() => const [Center(child: CircularProgressIndicator())],
      _Failed(:final needsList, :final grantFailed) => [
        Text(
          needsList
              ? l10n.flatNoGrant
              : grantFailed
              ? l10n.agentGrantFailed
              : l10n.consentInvalid,
          style: theme.textTheme.bodyMedium,
        ),
        const SizedBox(height: HlSpace.s5),
        if (grantFailed) ...[
          setupAction(
            key: const ValueKey('consent-check-access'),
            label: l10n.accessTitle,
            onPressed: () => context.go(accessPath),
          ),
          const SizedBox(height: HlSpace.s2),
        ],
        OutlinedButton(
          key: const ValueKey('consent-back-to-list'),
          onPressed: () => context.go(listPath),
          child: Text(l10n.consentBackToList),
        ),
      ],
      _Asking(:final request) || _Deciding(:final request) => _details(
        context,
        request,
        deciding: _phase is _Deciding,
      ),
      _Left(:final request, :final approved) => [
        Icon(
          approved ? Icons.check_circle_outline : Icons.block,
          size: 48,
          color: theme.colorScheme.primary,
        ),
        const SizedBox(height: HlSpace.s5),
        Text(
          switch ((request?.clientName, approved)) {
            (final client?, true) => l10n.consentDone(client),
            (null, _) => l10n.consentDoneNoClient,
            (final client?, false) => l10n.consentDeclined(client),
          },
          key: const ValueKey('consent-done'),
          style: theme.textTheme.titleMedium,
          textAlign: TextAlign.center,
        ),
      ],
    };
    final title = switch (_phase) {
      _Failed(needsList: true) => l10n.flatNoGrantTitle,
      _Failed(grantFailed: true) => l10n.agentGrantTitle,
      _Failed() => l10n.consentErrorTitle,
      _Left(approved: true) => l10n.consentConnectedTitle,
      _Left(approved: false) => l10n.consentDeclinedTitle,
      _ => l10n.consentTitle,
    };
    final content = Builder(
      builder: (context) => SingleChildScrollView(
        padding: const EdgeInsets.all(24),
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 480),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: body(context),
            ),
          ),
        ),
      ),
    );
    final palette =
        MarketScope.maybeOf(context) ?? MarketPreference.previewOf(context);
    if (palette != null) {
      return MarketSetupPage(palette: palette, title: title, body: content);
    }
    return Scaffold(
      appBar: AppBar(title: Text(title), automaticallyImplyLeading: false),
      body: content,
    );
  }

  List<Widget> _details(
    BuildContext context,
    NeedsConsent request, {
    required bool deciding,
  }) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final clientUri = request.clientUri;
    final email = request.email;
    final selected = _target(request);
    final lists = request.lists;
    return [
      Text(request.clientName, style: theme.textTheme.headlineSmall),
      if (clientUri != null) Text(clientUri, style: theme.textTheme.bodySmall),
      const SizedBox(height: 16),
      if (email != null) Text(l10n.consentSignedInAs(email)),
      if (lists.isNotEmpty) ...[
        Builder(
          builder: (context) {
            final colors = activeMarketColors(context);
            final picker = DropdownButton<String>(
              key: const ValueKey('agent-list'),
              isExpanded: true,
              elevation: 0,
              itemHeight: colors == null ? kMinInteractiveDimension : null,
              dropdownColor: colors?.field,
              style: colors == null
                  ? null
                  : MarketType.body.copyWith(color: colors.text),
              hint: Text(l10n.flatChooseList),
              value: selected?.listId,
              onChanged: deciding ? null : (id) => setState(() => _chosen = id),
              items: [
                for (final list in lists)
                  DropdownMenuItem(
                    value: list.listId,
                    child: Text(
                      list.pickerLabel(l10n, lists),
                      overflow: colors == null ? TextOverflow.ellipsis : null,
                    ),
                  ),
              ],
            );
            if (colors == null) {
              return picker;
            }
            return Container(
              padding: const EdgeInsets.symmetric(horizontal: HlSpace.s3),
              decoration: BoxDecoration(
                color: colors.field,
                border: Border.all(color: colors.boundary),
                borderRadius: marketCorners(
                  MarketTokens.round,
                  MarketTokens.tight,
                ),
              ),
              child: DropdownButtonHideUnderline(child: picker),
            );
          },
        ),
        if (selected case final target?)
          Text(l10n.flatConsent(target.pickerLabel(l10n, lists))),
      ] else
        Text(
          widget.several
              ? l10n.consentDefaultHousehold(widget.household.name)
              : l10n.consentHousehold(widget.household.name),
        ),
      const SizedBox(height: 16),
      Text(
        l10n.consentWants(request.clientName),
        style: theme.textTheme.titleMedium,
      ),
      for (final permission in [
        if (lists.isNotEmpty)
          l10n.flatAgentDetails(
            request.listsStores ? 'on' : 'off',
            request.clientName,
          )
        else
          l10n.consentListAccess(
            request.clientName,
            request.listsStores ? 'on' : 'off',
          ),
        for (final scope in request.scopes) scopeLabel(l10n, scope),
      ])
        ListTile(
          contentPadding: EdgeInsets.zero,
          leading: const Icon(Icons.check),
          title: Text(permission),
        ),
      const SizedBox(height: 24),
      Wrap(
        alignment: WrapAlignment.end,
        spacing: 8,
        runSpacing: 8,
        children: [
          TextButton(
            onPressed: deciding
                ? null
                : () => unawaited(_decide(request, approve: false)),
            child: Text(l10n.consentDeny),
          ),
          setupAction(
            label: l10n.consentAllow,
            onPressed: deciding || (lists.isNotEmpty && selected == null)
                ? null
                : () => unawaited(_decide(request, approve: true)),
          ),
        ],
      ),
    ];
  }
}
