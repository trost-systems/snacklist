import 'package:family_groceries/settings/access_repository.dart';
import 'package:family_groceries/siri/siri_channel.dart';
import 'package:flutter/foundation.dart' show immutable;
import 'package:flutter_bloc/flutter_bloc.dart';

/// One independently loaded section of the screen.
sealed class const Section<T>();

final class const SectionLoading<T>() extends Section<T>;

final class const SectionLoaded<T>(final T value) extends Section<T>;

final class const SectionFailed<T>(final String message) extends Section<T>;

@immutable
class const AccessState({
  final Section<List<AccessToken>> tokens = const SectionLoading(),
  final Section<List<ConnectedApp>> apps = const SectionLoading(),
  final bool refreshingApps = false,

  /// The Siri credential in this iPhone's keychain, which the list calls
  /// "this iPhone".
  final String? siriHere,

  /// Job 397: the server makes keys for the MCP server and the API alike.
  /// Null until read, so the screen shows neither layout before it knows
  /// which (vmaint-20261125).
  final bool? unified,

  /// Job 420: the server serves the list and store tools, so a connected
  /// app's list says it may use them.
  final bool listsStores = false,

  /// PR857-S1: the server names Claude on this page. Null until a read
  /// returns, and still null when the read fails, so the screen stays off.
  final bool? claudeListing,
});

class AccessCubit(
  final AccessRepository _repo, {

  /// This iPhone's Siri; null elsewhere.
  final SiriChannel? siri,
}) extends Cubit<AccessState> {
  this : super(const AccessState());

  var _tokensRead = 0;
  var _appsRead = 0;
  var _toolsRead = 0;

  Future<void> load() => Future.wait([
    refreshTokens(),
    refreshApps(),
    _loadSiri(),
    _loadUnified(),
    _loadClaude(),
  ]);

  /// Keeps every field the caller does not set. A later section must not
  /// drop the Claude read that already landed.
  void _emit({
    Section<List<AccessToken>>? tokens,
    Section<List<ConnectedApp>>? apps,
    bool? refreshingApps,
    String? siriHere,
    bool? unified,
    bool setUnified = false,
    bool? listsStores,
    bool? claudeListing,
    bool setClaude = false,
  }) {
    if (isClosed) {
      return;
    }
    emit(
      AccessState(
        tokens: tokens ?? state.tokens,
        apps: apps ?? state.apps,
        refreshingApps: refreshingApps ?? state.refreshingApps,
        siriHere: siriHere ?? state.siriHere,
        unified: setUnified ? unified : state.unified,
        listsStores: listsStores ?? state.listsStores,
        claudeListing: setClaude ? claudeListing : state.claudeListing,
      ),
    );
  }

  /// Throws [AccessError], e.g. `too_many_tokens`.
  Future<NewToken> create(String name) async {
    final token = await _repo.createToken(name);
    await refreshTokens();
    return token;
  }

  /// Throws [AccessError], e.g. `too_many_tokens` or `session_required`.
  Future<NewToken> createApi(String name, ApiScopes scopes) async {
    final token = await _repo.createApiToken(name, scopes);
    await refreshTokens();
    return token;
  }

  Future<void> revoke(String id) async {
    await _repo.revokeToken(id);
    await refreshTokens();
  }

  Future<void> disconnect(String clientId) async {
    await _repo.disconnect(clientId);
    if (!isClosed) {
      await _loadApps();
    }
  }

  Future<void> refreshTokens() async {
    final read = ++_tokensRead;
    // Keep an open retry action in place while resolving the current keys.
    final tokens = await _section(_repo.fetchTokens);
    if (read == _tokensRead) {
      _emit(tokens: tokens);
    }
  }

  /// Approval happens in another app or tab. Refresh just the grants and
  /// their capabilities, without touching key forms or reloading this page.
  Future<void> refreshApps() => Future.wait([_loadApps(), _loadListsStores()]);

  Future<void> _loadApps() async {
    final read = ++_appsRead;
    if (state.apps is! SectionLoading && !state.refreshingApps) {
      _emit(refreshingApps: true);
    }
    final apps = await _section(_repo.fetchApps);
    // A slow response from before a disconnect must never revive the row.
    if (read == _appsRead) {
      _emit(apps: apps, refreshingApps: false);
    }
  }

  Future<void> _loadSiri() async {
    final String? id;
    try {
      id = (await siri?.read())?.id;
    } on Object {
      // No channel or no keychain: every Siri row is another iPhone's.
      return;
    }
    if (id != null) {
      _emit(siriHere: id);
    }
  }

  Future<void> _loadUnified() async {
    _emit(unified: await _repo.unifiedKeys(), setUnified: true);
  }

  Future<void> _loadListsStores() async {
    final read = ++_toolsRead;
    final enabled = await _repo.listsStores();
    if (read == _toolsRead) {
      _emit(listsStores: enabled);
    }
  }

  Future<void> _loadClaude() async {
    final on = await _repo.claudeListing();
    // Null is a failed read: leave it null so the screen stays off.
    if (on != null) {
      _emit(claudeListing: on, setClaude: true);
    }
  }

  static Future<Section<T>> _section<T>(Future<T> Function() fetch) async {
    try {
      return SectionLoaded(await fetch());
    } on Object catch (e) {
      return SectionFailed(e is AccessError ? e.code : '$e');
    }
  }
}
