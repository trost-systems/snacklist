import 'dart:convert';

import 'package:family_groceries/analytics/analytics.dart';
import 'package:family_groceries/analytics/events.dart' show JoinMethod;
import 'package:family_groceries/core/anonymous_marker_io.dart'
    if (dart.library.js_interop) 'package:family_groceries/core/anonymous_marker_web.dart'
    as marker;
import 'package:family_groceries/household/pending_invite.dart';
import 'package:family_groceries/list/catalog/catalog_loader.dart';
import 'package:family_groceries/list/item_icons_remote.dart';
import 'package:family_groceries/list/list_cache.dart';
import 'package:family_groceries/list/model.dart';
import 'package:family_groceries/onboarding/onboarding_cubit.dart';
import 'package:family_groceries/push/push_registration.dart';
import 'package:family_groceries/review/review_counters.dart';
import 'package:family_groceries/session/onboarding_paywall_seen.dart';
import 'package:family_groceries/session/session_cubit.dart';
import 'package:family_groceries/session/your_name.dart';
import 'package:family_groceries/tips/usage_log.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:shared_preferences_linux/shared_preferences_linux.dart';

/// What an offline start needs, in shared preferences: each user's
/// households, the one shown, and one list snapshot and seen mark per user
/// and household. A cache: a
/// value that cannot be read counts as missing, and a failed write is
/// dropped unless it is a consent withdrawal.
class DeviceCache(final SharedPreferencesAsync _prefs)
    implements
        SessionCache,
        AnalyticsStore,
        PendingInviteStore,
        HintStore,
        ItemIconsStore,
        CatalogStore,
        ReviewStore,
        OnboardingStore,
        OnboardingPaywallCache,
        NamePostponements,
        PushStore,
        PendingOffStore {
  /// On Linux, supabase_flutter's legacy SharedPreferences and
  /// SharedPreferencesAsync each rewrite the whole file from their own copy,
  /// so sharing shared_preferences.json loses the session. The other
  /// platforms ignore Linux options and keep their default store.
  factory onDevice() => DeviceCache(
    SharedPreferencesAsync(
      options: const SharedPreferencesLinuxOptions(fileName: 'device_cache'),
    ),
  );

  // The working list and optional answers have independent lifetimes.
  Future<String?> guestList() => _prefs.getString('guest.list');
  Future<void> saveGuestList(String value) =>
      _prefs.setString('guest.list', value);
  Future<String?> guestSuggestions() => _prefs.getString('guest.suggestions');
  Future<void> saveGuestSuggestions(String? value) => value == null
      ? _prefs.remove('guest.suggestions')
      : _prefs.setString('guest.suggestions', value);

  static const _householdPrefix = 'household.';

  /// A store update may wait. A pending edit must stay available, including
  /// edits in another list or account. Never erase a cache to pass this check.
  Future<bool> hasPendingListWrites() async {
    try {
      final keys = await _prefs.getKeys();
      for (final key in keys.where((key) => key.startsWith(_listPrefix))) {
        final raw = await _prefs.getString(key);
        if (raw == null) {
          return true;
        }
        final json = jsonDecode(raw) as Map<String, Object?>;
        if (ListSnapshot.fromJson(json).pending.isNotEmpty) {
          return true;
        }
      }
      return false;
    } on Object {
      return true;
    }
  }

  static const _listPrefix = 'list.';
  static const _seenPrefix = 'seen.';
  static const _prefsPrefix = 'listprefs.';

  /// The app language picked under More's Einstellungen; absent follows the
  /// device. Kept across sign-outs: it belongs to the device, not the
  /// account.
  static const _languageKey = 'language';

  /// The theme picked under More's Einstellungen, `light` or `dark`; absent
  /// follows the device. Kept across sign-outs like the language.
  static const _themeKey = 'theme';

  /// Keep this device preference outside the list snapshot namespace.
  /// Sign-out clears snapshots and the update gate parses every one.
  static const _listThemeKey = 'market.palette';

  /// Analytics (job 19): the install id, the consent decision and the
  /// version of the consent text it was given under, the install id
  /// `first_open` went out for, and the flags served without consent (JSON
  /// `{key: bool}`, job 257). Kept across sign-outs: the decision is per
  /// install, not per account. [_internalKey] is the internal-install mark
  /// builds before job 337 kept, deleted at start. [_testerGroupsKey] is
  /// the last user's tester groups (`{user, groups}`, job 337), for an
  /// offline start; deleted at sign-out.
  static const _anonymousInstallKey = 'analytics.anonymous_install_id';
  static const _installIdKey = 'analytics.install_id';
  static const _consentKey = 'analytics.consent';
  static const _withdrawnKey = 'analytics.withdrawn';
  Object? _pendingWithdrawal;
  var _consentWrites = Future<void>.value();
  static const _consentVersionKey = 'analytics.consent_text_version';
  static const _firstOpenKey = 'analytics.first_open';
  static const _internalKey = 'analytics.internal';
  static const _sharedFlagsKey = 'analytics.shared_flags';
  static const _testerGroupsKey = 'analytics.tester_groups';

  /// The invite link the user opened and has not answered yet (job 22):
  /// `{code, at}`. Not under [forget]'s prefixes: a signed-out start (which
  /// forgets) must keep the link that is about to be signed in for.
  static const _pendingInviteKey = 'invite.pending';

  /// The List tab's dismissed tips per user (job 80), a JSON list of tip
  /// ids: read once into [_hintsPrefix]'s log.
  static const _tipsPrefix = 'tips.';

  /// The hints' usage log per user (job 168b, `UsageLog`): signal counts,
  /// active days, each hint's showings and X. Not under [forget]'s
  /// prefixes: the user's own "hide this" holds after signing in again.
  static const _hintsPrefix = 'hints.';

  /// The remote item icon table's last check (job 147): `{checked_at,
  /// body, etag}` in one value, so a cut-off write leaves the old check.
  /// Not under [forget]'s prefixes: it belongs to the device.
  static const _itemIconsKey = 'itemicons.cache';

  /// The catalog's last check (job 274): `{checked_at, base, body}` in one
  /// value, like [_itemIconsKey]. Not under [forget]'s prefixes: the
  /// catalog is global, not the user's.
  static const _catalogKey = 'catalog.delta';

  /// The store rating prompt's counters (job 155), one JSON value. Not
  /// under [forget]'s prefixes: they count this install's use.
  static const _reviewKey = 'review.state';

  /// The guided start's draft (job 168b), one JSON value per device: it is
  /// written before there is a user. Not under [forget]'s prefixes: a
  /// signed-out start (which forgets) resumes it.
  static const _onboardingKey = 'onboarding.draft';

  /// The household kinds a user picked after the first one (job 168b), a
  /// JSON list per user, for when a user can have several households.

  /// The guided start's paywall, per user, when the account write failed.
  static const _paywallSeenPrefix = 'onboarding.paywall_seen.';

  /// The household removals each user was told about on this device (Legal
  /// N-114), a JSON list of keys. Not under [forget]'s prefixes: signing in
  /// again tells none twice.
  static const _toldRemovalsPrefix = 'removals.told.';

  /// Whether a shake opens feedback (job 267), `false` once switched off
  /// under Einstellungen; absent is on. Kept across sign-outs: it belongs
  /// to the device.
  static const _shakeKey = 'feedback.shake';

  /// What this device keeps about push (job 376): a [PushDevice] name,
  /// absent for [PushDevice.off]. Not under [forget]'s prefixes: a token
  /// or installation left after a sign-out must outlive it until deleted.
  /// An unknown name reads as [PushDevice.off] (an older build).
  static const _pushKey = 'push.device';

  /// A household-add off the server has not taken yet, `user id TAB language`
  /// (Legal N-439). Outside [forget]'s prefixes: it must outlive the
  /// sign-out that follows, to be sent when that account is back.
  static const _pendingOffKey = 'push.pendingOff';
  static const _pendingShoppingDayClearKey = 'push.pendingShoppingDayClear';

  /// Clear legacy trip state on sign-out, including any snooze timestamps.
  static const _tripPrefix = 'trip.';

  /// The users who tapped „Jetzt nicht“ on the name step (job 297), one
  /// `true` per user. Not under [forget]'s prefixes: the step asks once per
  /// device, also after signing in again.
  static const _namePostponedPrefix = 'name.postponed.';

  static String _householdKey(String userId) => '$_householdPrefix$userId';

  static String _listKey(String userId, String householdId) =>
      '$_listPrefix$userId.$householdId';

  static String _seenKey(String userId, String householdId) =>
      '$_seenPrefix$userId.$householdId';

  static String _prefsKey(String userId, String householdId) =>
      '$_prefsPrefix$userId.$householdId';

  /// `de`, `en`, or null for the device's language.
  Future<String?> language() async {
    try {
      return await _prefs.getString(_languageKey);
    } on Object {
      return null;
    }
  }

  Future<void> saveLanguage(String? code) => _write(
    () => code == null
        ? _prefs.remove(_languageKey)
        : _prefs.setString(_languageKey, code),
  );

  /// `light`, `dark`, or null for the device's setting.
  Future<String?> theme() => _readString(_themeKey);

  Future<String?> listTheme() => _readString(_listThemeKey);

  /// Let the picker restore the previous colour and report a failed write.
  Future<void> saveListTheme(String name) =>
      _prefs.setString(_listThemeKey, name);

  Future<void> saveTheme(String? name) => _write(
    () => name == null
        ? _prefs.remove(_themeKey)
        : _prefs.setString(_themeKey, name),
  );

  static const _collapsedKey = 'startListsCollapsed';

  // Snapshot before the first list read or settings change. A list can be
  // disposed and reopened during the same app session.
  late final _collapsedAtLaunch = startListsCollapsed();
  final _expanded = <String, Set<String>>{};

  Future<bool> startListsCollapsed() async {
    try {
      return await _prefs.getBool(_collapsedKey) ?? false;
    } on Object {
      return false;
    }
  }

  Future<void> saveStartListsCollapsed({required bool on}) async {
    await _collapsedAtLaunch;
    await _prefs.setBool(_collapsedKey, on);
  }

  /// Whether a shake opens feedback; on unless switched off.
  Future<bool> shakeToFeedback() async {
    try {
      return await _prefs.getBool(_shakeKey) ?? true;
    } on Object {
      return true;
    }
  }

  Future<void> saveShakeToFeedback({required bool on}) =>
      _write(() => _prefs.setBool(_shakeKey, on));

  @override
  Future<({String userId, String language})?> pendingOff() async {
    try {
      final parts = (await _prefs.getString(_pendingOffKey))?.split('\t');
      return switch (parts) {
        [final userId, final language] => (userId: userId, language: language),
        _ => null,
      };
    } on Object {
      return null;
    }
  }

  @override
  Future<void> savePendingOff(({String userId, String language})? off) =>
      _write(
        () => off == null
            ? _prefs.remove(_pendingOffKey)
            : _prefs.setString(
                _pendingOffKey,
                '${off.userId}\t${off.language}',
              ),
      );

  /// A clear of the shopping-day reminder the server has not taken yet, with
  /// its account and language (Legal N-439, as [pendingOff]).
  Future<({String userId, String language})?> pendingShoppingDayClear() async {
    try {
      final parts = (await _prefs.getString(_pendingShoppingDayClearKey))
          ?.split('\t');
      return switch (parts) {
        [final userId, final language] => (userId: userId, language: language),
        _ => null,
      };
    } on Object {
      return null;
    }
  }

  Future<void> savePendingShoppingDayClear(
    ({String userId, String language})? clear,
  ) => _write(
    () => clear == null
        ? _prefs.remove(_pendingShoppingDayClearKey)
        : _prefs.setString(
            _pendingShoppingDayClearKey,
            '${clear.userId}\t${clear.language}',
          ),
  );

  @override
  Future<PushDevice> pushDevice() async {
    try {
      final name = await _prefs.getString(_pushKey);
      return PushDevice.values.where((d) => d.name == name).firstOrNull ??
          PushDevice.off;
    } on Object {
      return PushDevice.off;
    }
  }

  @override
  Future<void> savePushDevice(PushDevice device) => _write(
    () => device == PushDevice.off
        ? _prefs.remove(_pushKey)
        : _prefs.setString(_pushKey, device.name),
  );

  @override
  Future<String?> installId() => _readString(_installIdKey);

  @override
  Future<void> saveInstallId(String id) =>
      _write(() => _prefs.setString(_installIdKey, id));

  @override
  Future<String?> anonymousInstallId() => _readString(_anonymousInstallKey);

  @override
  bool stillAnonymous(String id) => marker.matches(_anonymousInstallKey, id);

  @override
  bool stillConsenting(String id, String version) =>
      _pendingWithdrawal == null &&
      marker.matches(_withdrawnKey, null) &&
      marker.matches(_consentKey, true) &&
      marker.matches(_consentVersionKey, version) &&
      marker.matches(_installIdKey, id);

  @override
  Stream<void> get referralChanges => marker.changes(const {
    _anonymousInstallKey,
    _withdrawnKey,
    _consentKey,
    _consentVersionKey,
    _installIdKey,
  });

  @override
  Future<void> saveAnonymousInstallId(String? id) async {
    if (id != null) {
      await _write(() => _prefs.setString(_anonymousInstallKey, id));
      return;
    }
    // Identification depends on this removal. Unlike ordinary cache writes,
    // a failed or silently ignored delete must reach the caller.
    await _prefs.remove(_anonymousInstallKey);
    if (await _prefs.containsKey(_anonymousInstallKey)) {
      throw StateError('Anonymous install marker still present');
    }
  }

  @override
  Future<void> forgetInstallId() async {
    for (final key in [_anonymousInstallKey, _installIdKey, _firstOpenKey]) {
      await _write(() => _prefs.remove(key));
    }
  }

  @override
  Future<bool?> consent() async {
    try {
      if (_pendingWithdrawal != null ||
          await _prefs.containsKey(_withdrawnKey)) {
        return false;
      }
      return await _prefs.getBool(_consentKey);
    } on Object {
      return null;
    }
  }

  @override
  Future<String?> consentTextVersion() => _readString(_consentVersionKey);

  @override
  Future<void> saveConsent({
    required bool granted,
    required String textVersion,
  }) {
    // Block reads immediately, even behind a slow grant. Only this
    // withdrawal or a later successful decision may lift the block.
    if (!granted) {
      _pendingWithdrawal = Object();
    }
    final pending = _pendingWithdrawal;
    return _queueConsentWrite(() async {
      if (granted) {
        try {
          await _prefs.setBool(_consentKey, true);
          await _prefs.setString(_consentVersionKey, textVersion);
          await _prefs.remove(_withdrawnKey);
        } on Object {
          return;
        }
      } else {
        await _withdraw(textVersion);
      }
      if (identical(pending, _pendingWithdrawal)) {
        _pendingWithdrawal = null;
      }
    });
  }

  Future<void> _queueConsentWrite(Future<void> Function() write) {
    final result = _consentWrites.then((_) => write());
    // Propagate failures to the caller without blocking later decisions.
    _consentWrites = result.catchError((Object _) {});
    return result;
  }

  Future<void> _withdraw(String textVersion) async {
    try {
      await _prefs.setBool(_consentKey, false);
      if (await _prefs.getBool(_consentKey) != false) {
        throw StateError('Withdrawal was not saved');
      }
    } on Object {
      // A stale current-version yes must not survive a failed write.
      // Try a different key and type, then invalidate the old answer.
      try {
        await _prefs.setString(_withdrawnKey, textVersion);
        if (!await _prefs.containsKey(_withdrawnKey)) {
          throw StateError('Withdrawal marker was not saved');
        }
      } on Object {
        await _prefs.remove(_consentKey);
        if (await _prefs.containsKey(_consentKey)) {
          throw StateError('Could not invalidate consent');
        }
      }
    }
    await _write(() => _prefs.setString(_consentVersionKey, textVersion));
  }

  @override
  Future<void> forgetConsent() => _queueConsentWrite(
    () => _write(() async {
      await _prefs.remove(_consentKey);
      await _prefs.remove(_consentVersionKey);
      await _prefs.remove(_withdrawnKey);
    }),
  );

  @override
  Future<bool> legacyReferrerRead() async =>
      await _prefs.getBool('invite.referrer_read') ?? false;

  @override
  Future<String?> firstOpenSentFor() => _readString(_firstOpenKey);

  @override
  Future<void> saveFirstOpenSentFor(String installId) =>
      _write(() => _prefs.setString(_firstOpenKey, installId));

  @override
  Future<void> forgetInternalInstallMark() =>
      _write(() => _prefs.remove(_internalKey));

  @override
  Future<Set<String>?> testerGroups(String userId) async {
    try {
      return switch (jsonDecode(
        await _prefs.getString(_testerGroupsKey) ?? '',
      )) {
        {'user': final String user, 'groups': final List<Object?> groups}
            when user == userId =>
          {...groups.whereType<String>()},
        _ => null,
      };
    } on Object {
      return null;
    }
  }

  @override
  Future<void> saveTesterGroups(String userId, Set<String> groups) => _write(
    () => _prefs.setString(
      _testerGroupsKey,
      jsonEncode({'user': userId, 'groups': groups.toList()..sort()}),
    ),
  );

  @override
  Future<void> forgetTesterGroups() =>
      _write(() => _prefs.remove(_testerGroupsKey));

  @override
  Future<Map<String, bool>> sharedFlags() async {
    try {
      return switch (jsonDecode(
        await _prefs.getString(_sharedFlagsKey) ?? '',
      )) {
        final Map<String, Object?> values => {
          for (final MapEntry(:key, :value) in values.entries)
            if (value is bool) key: value,
        },
        _ => const {},
      };
    } on Object {
      return const {};
    }
  }

  @override
  Future<void> saveSharedFlags(Map<String, bool> values) =>
      _write(() => _prefs.setString(_sharedFlagsKey, jsonEncode(values)));

  @override
  Future<KeptInvite?> pendingInvite() async =>
      switch (await _readString(_pendingInviteKey)) {
        final json? => _parsePendingInvite(json),
        null => null,
      };

  static KeptInvite? _parsePendingInvite(String json) {
    try {
      return switch (jsonDecode(json)) {
        {'code': final String code, 'at': final String at} &&
            final Map<String, Object?> kept =>
          (
            code: code,
            at: DateTime.parse(at),
            // Kept before job 169b W2: from a link.
            via:
                JoinMethod.values
                    .where((m) => m.name == kept['via'])
                    .firstOrNull ??
                JoinMethod.link,
          ),
        _ => null,
      };
    } on FormatException {
      return null;
    }
  }

  @override
  Future<void> savePendingInvite(KeptInvite? invite) => _write(
    () => switch (invite) {
      (:final code, :final at, :final via) => _prefs.setString(
        _pendingInviteKey,
        jsonEncode({
          'code': code,
          'at': at.toUtc().toIso8601String(),
          'via': via.name,
        }),
      ),
      null => _prefs.remove(_pendingInviteKey),
    },
  );

  /// The log, or job 80's dismissed tips as `{"dismissed": [ids]}` for a
  /// user who has none yet.
  @override
  Future<String?> hintLog(String userId) async {
    if (await _readString('$_hintsPrefix$userId') case final log?) {
      return log;
    }
    try {
      return switch (jsonDecode(
        await _prefs.getString('$_tipsPrefix$userId') ?? '',
      )) {
        final List<Object?> ids => jsonEncode({'dismissed': ids}),
        _ => null,
      };
    } on Object {
      return null;
    }
  }

  @override
  Future<void> saveHintLog(String userId, String json) =>
      _write(() => _prefs.setString('$_hintsPrefix$userId', json));

  @override
  Future<CachedItemIcons?> cachedItemIcons() async {
    try {
      return switch (jsonDecode(await _prefs.getString(_itemIconsKey) ?? '')) {
        {
          'checked_at': final String checkedAt,
          'body': final String? body,
          'etag': final String? etag,
        } =>
          CachedItemIcons(
            checkedAt: DateTime.parse(checkedAt),
            body: body,
            etag: etag,
          ),
        _ => null,
      };
    } on Object {
      return null;
    }
  }

  @override
  Future<void> saveCachedItemIcons(CachedItemIcons cached) => _write(
    () => _prefs.setString(
      _itemIconsKey,
      jsonEncode({
        'checked_at': cached.checkedAt.toUtc().toIso8601String(),
        'body': cached.body,
        'etag': cached.etag,
      }),
    ),
  );

  @override
  Future<CachedCatalogDelta?> cachedCatalogDelta() async {
    try {
      return switch (jsonDecode(await _prefs.getString(_catalogKey) ?? '')) {
        {
          'checked_at': final String checkedAt,
          'base': final String base,
          'body': final String? body,
        } =>
          CachedCatalogDelta(
            checkedAt: DateTime.parse(checkedAt),
            base: base,
            body: body,
          ),
        _ => null,
      };
    } on Object {
      return null;
    }
  }

  @override
  Future<void> saveCachedCatalogDelta(CachedCatalogDelta cached) => _write(
    () => _prefs.setString(
      _catalogKey,
      jsonEncode({
        'checked_at': cached.checkedAt.toUtc().toIso8601String(),
        'base': cached.base,
        'body': cached.body,
      }),
    ),
  );

  @override
  Future<String?> reviewState() => _readString(_reviewKey);

  @override
  Future<void> saveReviewState(String json) =>
      _write(() => _prefs.setString(_reviewKey, json));

  @override
  Future<String?> onboardingDraft() => _readString(_onboardingKey);

  @override
  Future<void> saveOnboardingDraft(String? json) => _write(
    () => json == null
        ? _prefs.remove(_onboardingKey)
        : _prefs.setString(_onboardingKey, json),
  );

  @override
  Future<bool> onboardingPaywallSeen(String userId) async =>
      await _readString('$_paywallSeenPrefix$userId') == '1';

  @override
  Future<void> saveOnboardingPaywallSeen(String userId) =>
      _write(() => _prefs.setString('$_paywallSeenPrefix$userId', '1'));

  Future<String?> _readString(String key) async {
    try {
      return await _prefs.getString(key);
    } on Object {
      return null;
    }
  }

  ListCache list(String userId, String householdId) =>
      _PrefsListCache(this, userId, householdId);

  /// The user's households and the one shown, as `{shown, households}`;
  /// a value from before job 169b is the one household, `{id, name}`.
  @override
  Future<({List<Household> households, String? shown})?> householdsOf(
    String userId,
  ) async {
    try {
      final json = await _prefs.getString(_householdKey(userId));
      return switch (json == null ? null : jsonDecode(json)) {
        {'households': final List<Object?> rows} && final value => (
          households: [
            for (final row in rows.whereType<Map<String, Object?>>())
              ?Household.fromJson(row),
          ],
          shown: switch (value['shown']) {
            final String id => id,
            _ => null,
          },
        ),
        final Map<String, Object?> one => switch (Household.fromJson(one)) {
          final household? => (households: [household], shown: household.id),
          null => null,
        },
        _ => null,
      };
    } on Object {
      return null;
    }
  }

  @override
  Future<void> remember(
    String userId, {
    required List<Household> households,
    String? shown,
  }) => _write(() async {
    final key = _householdKey(userId);
    if (households.isEmpty) {
      await _prefs.remove(key);
    } else {
      await _prefs.setString(
        key,
        jsonEncode({
          'shown': shown,
          'households': [for (final h in households) h.toJson()],
        }),
      );
    }
    final keep = {
      for (final h in households) ...[
        _listKey(userId, h.id),
        _seenKey(userId, h.id),
        _prefsKey(userId, h.id),
      ],
    };
    await _removeWhere(
      (k) =>
          (k.startsWith('$_listPrefix$userId.') ||
              k.startsWith('$_seenPrefix$userId.') ||
              k.startsWith('$_prefsPrefix$userId.')) &&
          !keep.contains(k),
    );
  });

  @override
  Future<void> forget() {
    _expanded.clear();
    return _write(
      () => _removeWhere(
        (k) =>
            k.startsWith(_householdPrefix) ||
            k.startsWith(_listPrefix) ||
            k.startsWith(_seenPrefix) ||
            k.startsWith(_prefsPrefix) ||
            k.startsWith(_tripPrefix),
      ),
    );
  }

  @override
  Future<bool> postponedNameFor(String userId) async {
    try {
      return await _prefs.getBool('$_namePostponedPrefix$userId') ?? false;
    } on Object {
      return false;
    }
  }

  @override
  Future<void> savePostponedName(String userId) =>
      _write(() => _prefs.setBool('$_namePostponedPrefix$userId', true));

  @override
  Future<Set<String>> toldRemovals(String userId) async {
    try {
      return switch (jsonDecode(
        await _prefs.getString('$_toldRemovalsPrefix$userId') ?? '[]',
      )) {
        final List<Object?> keys => keys.whereType<String>().toSet(),
        _ => const {},
      };
    } on Object {
      return const {};
    }
  }

  @override
  Future<void> rememberToldRemovals(String userId, Set<String> keys) => _write(
    () => keys.isEmpty
        ? _prefs.remove('$_toldRemovalsPrefix$userId')
        : _prefs.setString(
            '$_toldRemovalsPrefix$userId',
            jsonEncode([...keys]),
          ),
  );

  Future<void> _removeWhere(bool Function(String key) test) async {
    final keys = (await _prefs.getKeys()).where(test).toSet();
    if (keys.isNotEmpty) {
      await _prefs.clear(allowList: keys);
    }
  }

  Future<void> _write(Future<void> Function() write) async {
    try {
      await write();
    } on Object {
      // A cache write that fails only costs the next offline start.
    }
  }
}

class _PrefsListCache(
  final DeviceCache _device,
  final String _userId,
  final String _householdId,
) implements ListCache {
  @override
  Future<ListSnapshot?> load() =>
      _read(DeviceCache._listKey(_userId, _householdId), ListSnapshot.fromJson);

  @override
  Future<void> save(ListSnapshot snapshot) =>
      _store(DeviceCache._listKey(_userId, _householdId), snapshot.encode);

  @override
  Future<SeenMark?> loadSeen() =>
      _read(DeviceCache._seenKey(_userId, _householdId), SeenMark.fromJson);

  @override
  Future<void> saveSeen(SeenMark mark) => _store(
    DeviceCache._seenKey(_userId, _householdId),
    () => jsonEncode(mark.toJson()),
  );

  @override
  Future<ListPrefs?> loadPrefs() async {
    final key = DeviceCache._prefsKey(_userId, _householdId);
    final prefs = await _read(key, ListPrefs.fromJson);
    if (!await _device._collapsedAtLaunch) {
      return prefs;
    }
    return (prefs ?? const ListPrefs()).copyWith(
      expandedThisSession: _device._expanded[key] ?? const {},
    );
  }

  @override
  Future<void> savePrefs(ListPrefs prefs) {
    final key = DeviceCache._prefsKey(_userId, _householdId);
    if (prefs.expandedThisSession case final expanded?) {
      _device._expanded[key] = expanded;
    }
    return _store(key, () => jsonEncode(prefs.toJson()));
  }

  Future<T?> _read<T>(
    String key,
    T Function(Map<String, Object?>) parse,
  ) async {
    try {
      final json = await _device._prefs.getString(key);
      return json == null
          ? null
          : parse(jsonDecode(json) as Map<String, Object?>);
    } on Object {
      return null;
    }
  }

  /// Skipped once the user signed out or left the household, so a list
  /// closing late cannot write its state back. A household switched away
  /// from keeps its list.
  Future<void> _store(String key, String Function() json) =>
      _device._write(() async {
        final cached = await _device.householdsOf(_userId);
        if (cached?.households.any((h) => h.id == _householdId) ?? false) {
          await _device._prefs.setString(key, json());
        }
      });
}
